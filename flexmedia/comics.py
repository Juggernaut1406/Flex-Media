"""Comics and books."""
import json
import os
import re
import shutil
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
import urllib.parse
from pathlib import Path
from urllib.parse import urlparse, parse_qs, unquote, urlencode

from .core import CONFIG, POSTER_DIR, _state, log, save_config
from .library import do_scan, item_id, normalize_library_path

# parts that load after this one; flexmedia/__init__.py hands these over
LATER = {
    "desktop": ("main"),
}

# ------------------------------------------------------- comics and books
# Pages come out of the archive with Windows' own tar, which reads CBR (rar),
# CBZ, CB7 and CBT alike. Dates and credits come from the Grand Comics
# Database (comics.org), a free catalogue run by volunteers.
COMIC_EXTS = (".cbr", ".cbz", ".cb7", ".cbt")
COMIC_DIR = POSTER_DIR / "comics"
_PIC_EXTS = (".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".avif")
_comic_lock = threading.Lock()
_comic_busy = {}
_comic_info = {"on": False, "data": None}


def _natural(text):
    return [int(x) if x.isdigit() else x for x in
            re.split(r"(\d+)", str(text).lower().replace("\\", "/"))]


def _tar(args, **kw):
    exe = os.path.join(os.environ.get("SystemRoot", r"C:\Windows"),
                       "System32", "tar.exe")
    return subprocess.run([exe] + args, capture_output=True,
                          creationflags=getattr(subprocess,
                                                "CREATE_NO_WINDOW", 0), **kw)


def _comic_unpack(path, into):
    """Every page of a comic into a folder. zip files need no helper."""
    into.mkdir(parents=True, exist_ok=True)
    import zipfile
    if zipfile.is_zipfile(path):
        with zipfile.ZipFile(path) as zf:
            for i, n in enumerate(zf.namelist()):
                if n.lower().endswith(_PIC_EXTS) and "__MACOSX" not in n:
                    safe = re.sub(r'[<>:"|?*\\/]+', "_", n)[-150:]
                    (into / safe).write_bytes(zf.read(n))
        return
    _tar(["-xf", str(path), "-C", str(into)], timeout=180)


def _pic_size(data):
    """Width and height out of a picture's first bytes."""
    try:
        if data[:8] == b"\x89PNG\r\n\x1a\n":
            return (int.from_bytes(data[16:20], "big"),
                    int.from_bytes(data[20:24], "big"))
        if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
            if data[12:16] == b"VP8X":
                return (int.from_bytes(data[24:27], "little") + 1,
                        int.from_bytes(data[27:30], "little") + 1)
            if data[12:16] == b"VP8 ":
                return (int.from_bytes(data[26:28], "little") & 0x3fff,
                        int.from_bytes(data[28:30], "little") & 0x3fff)
        if data[:2] == b"\xff\xd8":
            i = 2
            while i < len(data) - 9:
                if data[i] != 0xff:
                    i += 1
                    continue
                m = data[i + 1]
                if m in (0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9,
                         0xca, 0xcb, 0xcd, 0xce, 0xcf):
                    return (int.from_bytes(data[i + 7:i + 9], "big"),
                            int.from_bytes(data[i + 5:i + 7], "big"))
                if m == 0xff or 0xd0 <= m <= 0xd9:
                    i += 1 if m == 0xff else 2
                    continue
                i += 2 + int.from_bytes(data[i + 2:i + 4], "big")
    except Exception:
        pass
    return (0, 0)


def _comic_pages(folder):
    out = []
    for p in folder.rglob("*"):
        if p.suffix.lower() in _PIC_EXTS and p.is_file():
            size = p.stat().st_size
            if size > 3000:
                out.append((p, size))
    out.sort(key=lambda x: _natural(x[0].relative_to(folder)))
    # a scanner's own card at the end is not part of the comic
    while len(out) > 4 and re.match(
            r"(z{2,}|zz|.*(scan(ned)?[ _-]?by|minutemen|dcp[ _-]?tag|"
            r"credits?[ _-]?page))", out[-1][0].stem.lower()):
        out.pop()
    return [p for p, _ in out]


def comic_open(path):
    """Unpack a comic (the last few stay ready) and list its pages."""
    key = item_id(path)
    base = COMIC_DIR / "open"
    folder = base / key
    with _comic_lock:
        lock = _comic_busy.setdefault(key, threading.Lock())
    with lock:
        done = folder / "ready"
        if not done.is_file():
            if folder.exists():
                shutil.rmtree(folder, ignore_errors=True)
            _comic_unpack(path, folder)
            if _comic_pages(folder):
                done.write_text("1")
        else:
            os.utime(done)
    pages = _comic_pages(folder)
    # only our own unpacked copies, never the comics themselves
    try:
        olds = sorted((d for d in base.iterdir() if d.is_dir()),
                      key=lambda d: (d / "ready").stat().st_mtime
                      if (d / "ready").is_file() else 0, reverse=True)
        for d in olds[4:]:
            if d.name != key:
                shutil.rmtree(d, ignore_errors=True)
    except OSError:
        pass
    out = []
    for p in pages:
        with open(p, "rb") as f:
            w, h = _pic_size(f.read(262144))
        out.append([w, h])
    return {"ok": bool(out), "id": key, "pages": out}


def comic_page(key, n):
    folder = COMIC_DIR / "open" / re.sub(r"[^0-9a-f]", "", str(key))
    pages = _comic_pages(folder)
    p = pages[int(n)]
    mime = {".png": "image/png", ".webp": "image/webp", ".gif": "image/gif",
            ".bmp": "image/bmp", ".avif": "image/avif"}.get(
                p.suffix.lower(), "image/jpeg")
    return p.read_bytes(), mime


def comic_cover(path):
    """The first page, kept small on this computer for the shelf."""
    key = item_id(path)
    for ext, mime in ((".jpg", "image/jpeg"), (".png", "image/png"),
                      (".webp", "image/webp")):
        f = COMIC_DIR / (key + ext)
        if f.is_file():
            return f.read_bytes(), mime
    import tempfile
    COMIC_DIR.mkdir(parents=True, exist_ok=True)
    data = name = None
    import zipfile
    if zipfile.is_zipfile(path):
        with zipfile.ZipFile(path) as zf:
            names = sorted((n for n in zf.namelist()
                            if n.lower().endswith(_PIC_EXTS)
                            and "__MACOSX" not in n
                            and zf.getinfo(n).file_size > 3000), key=_natural)
            if names:
                name, data = names[0], zf.read(names[0])
    else:
        listed = _tar(["-tf", str(path)], timeout=60).stdout.decode(
            "utf-8", "replace").splitlines()
        names = sorted((n for n in listed if n.lower().endswith(_PIC_EXTS)
                        and "__MACOSX" not in n), key=_natural)
        if names:
            name = names[0]
            with tempfile.TemporaryDirectory() as tmp:
                # brackets mean something to tar: one stands for itself
                want = re.sub(r"([\[\]*?])", "?", name)
                _tar(["-xf", str(path), "-C", tmp, want], timeout=90)
                got = [p for p in Path(tmp).rglob("*") if p.is_file()]
                if not got:
                    _tar(["-xf", str(path), "-C", tmp], timeout=180)
                    got = _comic_pages(Path(tmp))
                if got:
                    data = got[0].read_bytes()
    if not data:
        return None
    ext = os.path.splitext(name)[1].lower().replace(".jpeg", ".jpg")
    try:
        from PIL import Image
        import io
        im = Image.open(io.BytesIO(data)).convert("RGB")
        if im.width > im.height * 1.15:     # a wraparound: its right half
            im = im.crop((im.width // 2, 0, im.width, im.height))
        im.thumbnail((720, 1100), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=88)
        data, ext = buf.getvalue(), ".jpg"
    except Exception:
        pass
    if ext not in (".jpg", ".png", ".webp"):
        ext = ".jpg"
    (COMIC_DIR / (key + ext)).write_bytes(data)
    return data, {".png": "image/png", ".webp": "image/webp"}.get(
        ext, "image/jpeg")


def comic_name(stem):
    """What the file's name tells: series, number, volume, year, title."""
    text = re.sub(r"[_]+", " ", str(stem)).strip()
    year = re.search(r"\((?:[^()]*\D)?((?:19|20)\d\d)\b[^()]*\)", text)
    bare = re.sub(r"\([^()]*\)|\[[^\[\]]*\]", " ", text)
    bare = re.sub(r"^\d\d-(?=[A-Z])", "", re.sub(r"\s+", " ", bare).strip())
    out = {"year": int(year.group(1)) if year else None, "number": "",
           "volume": "", "title": "", "series": bare}
    m = re.match(r"(.+?)\s+v(?:ol\.?\s*)?(\d{1,2})\b\s*(?:-\s*(.+))?$", bare,
                 re.I)
    if m:
        out.update(series=m.group(1), volume=str(int(m.group(2))),
                   title=(m.group(3) or "").strip())
        return out
    m = re.match(r"(.+?)\s+#?(\d{1,4}(?:\.\d)?)\s*(?:\(?of\s+\d+\)?)?"
                 r"(?:\s*-\s*(.+))?$", bare, re.I)
    if m:
        n = m.group(2).lstrip("0") or "0"
        out.update(series=m.group(1).strip(" -"), number=n,
                   title=(m.group(3) or "").strip())
    return out


def _comic_store(save=None):
    f = COMIC_DIR / "details.json"
    if save is not None:
        COMIC_DIR.mkdir(parents=True, exist_ok=True)
        tmp = f.with_suffix(".tmp")
        tmp.write_text(json.dumps(save), encoding="utf-8")
        os.replace(tmp, f)
        return save
    if _comic_info["data"] is None:
        try:
            _comic_info["data"] = json.loads(f.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            _comic_info["data"] = {"series": {}, "books": {}}
    return _comic_info["data"]


def _gcd(url):
    req = urllib.request.Request(url, headers={
        "User-Agent": "FlexMedia (personal media library)",
        "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=25) as r:
        got = json.loads(r.read().decode("utf-8", "replace"))
    time.sleep(2)                   # a volunteer site: no hurry
    return got


def _clean_credit(text):
    text = re.sub(r"\s*[\(\[][^\)\]]*[\)\]]", "", str(text or ""))
    seen = []
    for part in re.split(r"\s*;\s*", text):
        part = part.strip(" ?")
        if part and part.lower() != "none" and part not in seen:
            seen.append(part)
    return ", ".join(seen[:5])


def _comic_fetch(books):
    """Look every comic up once: its date, its makers, what it is about."""
    store = _comic_store()
    todo = []
    for b in books:
        old = store["books"].get(b["id"])
        if old is None or (not old.get("date") and
                           time.time() - old.get("at", 0) > 14 * 86400):
            todo.append((b, comic_name(Path(b["path"]).stem)))
    key = lambda s: re.sub(r"[^a-z0-9]+", " ", s.lower().replace(
        "&", "and")).replace("the ", "").strip()
    fails = 0
    for b, n in todo:
        if fails > 4:
            break
        got = {"at": time.time()}
        try:
            num = n["number"] or n["volume"]
            if n["series"] and num:
                sk = "%s|%s" % (key(n["series"]), n["year"] if not
                                n["number"] else "")
                if sk not in store["series"]:
                    url = ("https://www.comics.org/api/series/name/%s/"
                           "?format=json" % urllib.parse.quote(n["series"]))
                    r = {"results": []}
                    for _ in range(4):
                        more = _gcd(url)
                        r["results"] += more.get("results", [])
                        url = more.get("next")
                        if not url:
                            break
                    store["series"][sk] = [
                        [s["name"], s["country"], s["year_began"],
                         s.get("year_ended"), s["issue_descriptors"],
                         [u.rstrip("/").split("/")[-1].split("?")[0] if
                          "?" not in u else re.search(r"/issue/(\d+)/",
                                                      u).group(1)
                          for u in s["active_issues"]],
                         bool(re.search(
                             r"collect|graphic|trade|hard|perfect|square",
                             "%s %s" % (s.get("publishing_format"),
                                        s.get("binding")), re.I)
                              and "saddle" not in str(
                                  s.get("binding")).lower())]
                        for s in r.get("results", [])
                        if key(s["name"]) == key(n["series"])
                        and s.get("language", "en") == "en"][:30]
                best = None
                for s in store["series"][sk]:
                    descr = [str(d).split(" [")[0].strip() for d in s[4]]
                    if num not in descr or s[6] != bool(
                            n["volume"] and not n["number"]):
                        continue
                    rank = (s[1] == "us") * 4
                    if n["year"]:
                        rank += (s[2] <= n["year"] <= (s[3] or 2100)) * 6
                        rank -= min(3, abs(s[2] - n["year"]) / 10)
                    # single issues come from the long run, books do not
                    rank += (len(descr) > 12) * 2
                    if best is None or rank > best[0]:
                        best = (rank, s[5][descr.index(num)])
                if best:
                    j = _gcd("https://www.comics.org/api/issue/%s/"
                             "?format=json" % best[1])
                    main = sorted((s for s in j.get("story_set", [])
                                   if "story" in str(s.get("type"))),
                                  key=lambda s: -float(
                                      s.get("page_count") or 0))
                    st = main[0] if main else {}
                    got.update(
                        date=j.get("on_sale_date") or j.get("key_date"),
                        shown=j.get("publication_date"),
                        price=str(j.get("price") or "").split(";")[0],
                        pages=int(float(j.get("page_count") or 0)),
                        publisher=re.sub(r"[,.]? Inc\.?$", "", str(
                            j.get("indicia_publisher") or
                            j.get("brand_emblem") or "")),
                        name=j.get("title") or st.get("title") or "",
                        genre=_clean_credit(st.get("genre")),
                        script=_clean_credit(st.get("script")),
                        pencils=_clean_credit(st.get("pencils")),
                        inks=_clean_credit(st.get("inks")),
                        colors=_clean_credit(st.get("colors")),
                        letters=_clean_credit(st.get("letters")),
                        cast=", ".join(re.sub(
                            r"\s*[\(\[][^\)\]]*[\)\]]", "", c).strip()
                            for c in str(st.get("characters") or "").split(
                                ";")[:14]).strip(", "),
                        rating=j.get("rating") or "", gcd=best[1])
            fails = 0
        except Exception as exc:
            fails += 1
            log("comics: %s: %r" % (b["title"], exc))
            if getattr(exc, "code", 0) == 429:
                _comic_info["until"] = time.time() + 3600
                break
            time.sleep(45)
            continue
        store["books"][b["id"]] = got
        _comic_store(store)
    _comic_info["on"] = False


def comics_info():
    """All that is known about the books here; the rest is looked up."""
    lib = _state["library"] or {}
    books = lib.get("books") or []
    store = _comic_store()
    comics = [b for b in books if Path(b["path"]).suffix.lower()
              in COMIC_EXTS]
    if comics and not _comic_info["on"] and time.time() > \
            _comic_info.get("until", 0) and any(
            b["id"] not in store["books"] for b in comics):
        _comic_info["on"] = True
        threading.Thread(target=_comic_fetch, args=(comics,),
                         daemon=True).start()
    out = {}
    for b in books:
        out[b["id"]] = dict(store["books"].get(b["id"]) or {},
                            **{"n": comic_name(Path(b["path"]).stem)})
    return {"ok": True, "busy": _comic_info["on"], "books": out}


# ------------------------------------------------------- free classic comics
# From the Internet Archive: only comics marked as public domain there, from
# 1963 or earlier, and without the characters somebody still owns.
_FREE_NOT = re.compile(
    r"marvel comics|marvel mystery|\bd\.?c\.?\b|batman|superman|wonder woman|action comics|"
    r"detective comics|captain america|sub-?mariner|human torch|disney|"
    r"donald|mickey|uncle scrooge|duck|looney|bugs bunny|archie|peanuts|"
    r"charlie brown|tintin|asterix|spirou|popeye|tarzan|flash gordon|"
    r"strange adventures|mystery in space|house of mystery|green lantern|"
    r"the flash|blackhawk|all.star comics|world.s finest|more fun|"
    r"spider|fantastic four|x-men|hulk|avengers|iron man|daredevil \(|"
    r"justice|fables|star wars|star trek|conan|vampirella|heavy metal|"
    r"thriller picture|classics illustrated|trading|card set|programme|"
    r"pulp|science fiction by|magazine|novel|"
    r"dennis the|\bmad\b|zorro|lone ranger|fan ?zine|manga|\b(19[7-9]|20)\d\d",
    re.I)
_FREE_IS = re.compile(r"comic|#\s?\d|\bno\.?\s?\d|\b0\d\d?\b|\bv\d|"
                      r"fawcett|quality|fiction house|avon|fox feature|"
                      r"harvey|ace |dell |charlton|gleason|western|nemo|"
                      r"durango|hopalong|tom mix|rocky lane|tim holt|"
                      r"buck jones|phantom lady|black terror|young romance",
                      re.I)
_free = {}


def _ia_json(url):
    req = urllib.request.Request(url, headers={
        "User-Agent": "FlexMedia (personal media library)"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def free_comics(query="", page=1):
    words = re.sub(r"[^\w\s'-]", " ", str(query or "")).strip()[:80]
    q = ('mediatype:texts AND collection:comics AND licenseurl:*publicdomain*'
         ' AND (year:[1933 TO 1963] OR title:(Fawcett OR "Fiction House" OR '
         '"Quality Comics" OR Hillman OR "Fox Feature" OR "St. John" OR '
         '"Magazine Enterprises" OR Nedor OR Centaur OR Gleason OR '
         '"golden age" OR "Planet Comics" OR "Durango Kid" OR Hopalong OR '
         '"Tom Mix" OR "Rocky Lane" OR "Rod Cameron" OR "Tim Holt" OR '
         '"Buck Jones" OR "Little Nemo" OR "Black Terror" OR "Blue Beetle" '
         'OR "Phantom Lady" OR "Captain Marvel" OR "Bulletman" OR '
         '"Jungle Comics" OR "Wings Comics" OR "Fight Comics" OR '
         '"Prize Comics" OR "Young Romance" OR "Superworld") OR '
         'subject:("golden age" OR "golden age comics")) AND format:("Comic Book ZIP" OR '
         '"Comic Book RAR")')
    if words:
        w = " AND ".join(words.split()[:8])
        q += " AND (title:(%s) OR subject:(%s) OR description:(%s))" % (
            w, w, w)
    j = _ia_json("https://archive.org/advancedsearch.php?" + urlencode(
        [("q", q), ("rows", 120), ("page", max(1, int(page))),
         ("output", "json"), ("sort[]", "downloads desc"),
         ("fl[]", "identifier"), ("fl[]", "title"), ("fl[]", "year"),
         ("fl[]", "creator"), ("fl[]", "language")]))["response"]
    out = []
    for d in j.get("docs", []):
        title = str(d.get("title") or "")
        lang = str(d.get("language") or "English").lower()
        if _FREE_NOT.search(title) or not _FREE_IS.search(
                title) or not re.search("eng", lang):
            continue
        out.append({"id": d["identifier"], "title": title,
                    "year": d.get("year") or ""})
    return {"ok": True, "items": out,
            "more": j.get("numFound", 0) > int(page) * 120}


def free_comic_files(ident):
    ident = re.sub(r"[^\w.\-]", "", str(ident))
    m = _ia_json("https://archive.org/metadata/" + ident)
    meta = m.get("metadata") or {}
    if "publicdomain" not in str(meta.get("licenseurl") or ""):
        return {"ok": False}
    seen, out = set(), []
    for f in m.get("files") or []:
        stem, ext = os.path.splitext(f.get("name") or "")
        if ext.lower() in (".cbz", ".cbr") and stem not in seen:
            seen.add(stem)
            out.append({"name": f["name"],
                        "mb": round(int(f.get("size") or 0) / 1e6, 1)})
    out.sort(key=lambda f: _natural(f["name"]))
    return {"ok": bool(out), "id": ident, "title": meta.get("title") or ident,
            "year": str(meta.get("year") or meta.get("date") or "")[:4],
            "about": re.sub(r"<[^>]+>", " ", str(
                meta.get("description") or ""))[:900].strip(),
            "files": out[:300]}


def free_comic_get(ident, name, keep=False):
    """Fetch one (it stays for reading); keep=True puts it on your shelf."""
    ident = re.sub(r"[^\w.\-]", "", str(ident))
    name = str(name)
    ext = os.path.splitext(name)[1].lower()
    if ext not in (".cbz", ".cbr"):
        return {"ok": False}
    clean = re.sub(r'[<>:"/\\|?*\x00-\x1f]+', " ", Path(name).stem).strip()
    here = COMIC_DIR / "free" / (ident[:60] + " " + clean[:90] + ext)
    key = str(here)
    if here.is_file():
        if keep:
            root = CONFIG["libraries"].get("books") or str(
                Path.home() / "Documents" / "Flex Media Comics")
            to = Path(normalize_library_path(root)) / "Free classics"
            to.mkdir(parents=True, exist_ok=True)
            dst = to / (clean[:120] + ext)
            if not dst.exists():
                shutil.copy2(here, dst)
            if not CONFIG["libraries"].get("books"):
                CONFIG["libraries"]["books"] = root
                save_config(CONFIG)
            threading.Thread(target=do_scan, daemon=True).start()
            return {"ok": True, "kept": str(dst)}
        return dict(comic_open(here), state="ready")
    st = _free.get(key)
    if st and st.get("error"):
        _free.pop(key, None)
        return {"ok": False}
    if not st:
        _free[key] = st = {"got": 0, "size": 0}

        def work():
            tmp = here.with_suffix(".part")
            try:
                here.parent.mkdir(parents=True, exist_ok=True)
                req = urllib.request.Request(
                    "https://archive.org/download/%s/%s" % (
                        ident, urllib.parse.quote(name)),
                    headers={"User-Agent": "FlexMedia (personal media "
                                           "library)"})
                with urllib.request.urlopen(req, timeout=40) as r, \
                        open(tmp, "wb") as f:
                    st["size"] = int(r.headers.get("Content-Length") or 0)
                    if st["size"] > 900_000_000:
                        raise ValueError("too big")
                    while True:
                        part = r.read(262144)
                        if not part:
                            break
                        f.write(part)
                        st["got"] += len(part)
                os.replace(tmp, here)
                # only our own reading copies: the oldest make room
                for old in sorted((p for p in here.parent.iterdir()
                                   if p.suffix in (".cbz", ".cbr")),
                                  key=lambda p: p.stat().st_mtime)[:-12]:
                    old.unlink()
                _free.pop(key, None)
            except Exception as exc:
                log("free comic: %r" % exc)
                st["error"] = True
                try:
                    tmp.unlink()
                except OSError:
                    pass
        threading.Thread(target=work, daemon=True).start()
    return {"ok": True, "state": "coming", "part": round(
        st["got"] / st["size"], 3) if st["size"] else 0}


def book_text(path):
    """An ordinary book as chapters of plain paragraphs, for the reader."""
    ext = path.suffix.lower()
    from html.parser import HTMLParser

    class Text(HTMLParser):
        def __init__(self):
            super().__init__(convert_charrefs=True)
            self.out, self.now, self.skip = [], "", 0

        def flush(self, kind="p"):
            t = re.sub(r"\s+", " ", self.now).strip()
            if t:
                self.out.append([kind, t])
            self.now = ""

        def handle_starttag(self, tag, attrs):
            if tag in ("script", "style", "head"):
                self.skip += 1
            if tag in ("p", "div", "br", "h1", "h2", "h3", "h4", "li",
                       "section", "blockquote", "tr"):
                self.flush()

        def handle_endtag(self, tag):
            if tag in ("script", "style", "head"):
                self.skip = max(0, self.skip - 1)
            if tag in ("h1", "h2", "h3", "h4"):
                self.flush("h")
            elif tag in ("p", "div", "li", "section", "blockquote", "tr"):
                self.flush()

        def handle_data(self, data):
            if not self.skip:
                self.now += data

    def read(html):
        t = Text()
        t.feed(html)
        t.flush()
        return t.out

    if ext == ".epub":
        import zipfile
        import posixpath
        import xml.etree.ElementTree as ET
        with zipfile.ZipFile(path) as zf:
            box = ET.fromstring(zf.read("META-INF/container.xml"))
            opf = next(e.get("full-path") for e in box.iter()
                       if e.tag.endswith("rootfile"))
            root = ET.fromstring(zf.read(opf))
            files = {e.get("id"): e.get("href") for e in root.iter()
                     if e.tag.endswith("}item")}
            title = next((e.text for e in root.iter()
                          if e.tag.endswith("}title")), path.stem)
            who = next((e.text for e in root.iter()
                        if e.tag.endswith("}creator")), "")
            parts = []
            for ref in root.iter():
                if ref.tag.endswith("}itemref") and ref.get("idref") in files:
                    name = posixpath.normpath(posixpath.join(
                        posixpath.dirname(opf),
                        unquote(files[ref.get("idref")])))
                    try:
                        got = read(zf.read(name).decode("utf-8", "replace"))
                    except KeyError:
                        continue
                    if got:
                        parts.append(got)
        return {"ok": True, "title": title, "by": who, "parts": parts}
    raw = path.read_bytes()[:12_000_000]
    try:
        text = raw.decode("utf-8")
    except UnicodeDecodeError:
        text = raw.decode("cp1252", "replace")
    if ext in (".html", ".htm", ".fb2"):
        return {"ok": True, "title": path.stem, "by": "",
                "parts": [read(text)]}
    paras = [["p", re.sub(r"\s+", " ", p).strip()] for p in
             re.split(r"\n\s*\n", text.replace("\r", "")) if p.strip()]
    return {"ok": True, "title": path.stem, "by": "", "parts": [paras]}


def book_cover_bytes(path):
    """Best-effort cover image embedded in a comic/ebook file.
    Returns (bytes, mime) or None. CBZ and EPUB are zip archives:
    prefer an entry with 'cover' in its name, else the first image."""
    try:
        if path.suffix.lower() in COMIC_EXTS:
            return comic_cover(path)
        if path.suffix.lower() != ".epub":
            return None
        import zipfile
        if not zipfile.is_zipfile(path):
            return None
        img_exts = (".jpg", ".jpeg", ".png", ".webp", ".gif")
        with zipfile.ZipFile(path) as zf:
            names = [n for n in zf.namelist()
                     if n.lower().endswith(img_exts)
                     and "__MACOSX" not in n]
            if not names:
                return None
            pick = None
            for n in names:
                if "cover" in n.lower():
                    pick = n
                    break
            if pick is None:
                pick = sorted(names)[0]
            data = zf.read(pick)
        mime = {".jpg": "image/jpeg", ".jpeg": "image/jpeg",
                ".png": "image/png", ".webp": "image/webp",
                ".gif": "image/gif"}[Path(pick).suffix.lower()]
        return data, mime
    except Exception as exc:
        log("book cover failed: %r" % exc)
        return None
