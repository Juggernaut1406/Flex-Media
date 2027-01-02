"""Icon packs for the menu."""
import ctypes
import random
import re

from .core import APP_DIR, log

# Icon packs people add: icon-packs/<name>/<menu item>.<svg, png, webp or jpg>
ICON_PACKS = APP_DIR / "icon-packs"
ICON_KEYS = [  # the first that fits a file's name wins, so the longer names come first
    ("musicvid", r"music ?vid"), ("audiobooks", r"audio ?book|headphone"), ("podcasts", r"podcast|\bmic"),
    ("vstore", r"store|shop|rental"), ("home", r"home|house"), ("tv", r"live|^tv$|television|channel"), ("shows", r"show|series"),
    ("movies", r"movie|film|clapper|cinema"), ("games", r"game|controller"), ("archive", r"archive"),
    ("music", r"music|song|note"), ("books", r"book|comic|read"), ("gallery", r"gallery|photo|image|picture"),
    ("verticals", r"vertical|phone|short"), ("watchlist", r"watch|bookmark|star|list"), ("settings", r"setting|gear|cog")]


def icon_packs():
    out = []
    if ICON_PACKS.is_dir():
        for d in sorted(ICON_PACKS.iterdir()):
            if d.is_dir() and re.fullmatch(r"[a-z0-9-]{1,40}", d.name):
                icons = {f.stem: "/iconpack/%s/%s?v=%d" % (d.name, f.name, f.stat().st_mtime)
                         for f in d.iterdir() if f.suffix in (".svg", ".png", ".webp", ".jpg")}
                try:
                    name = (d / "name.txt").read_text(encoding="utf-8").strip()[:40]
                except OSError:
                    name = ""
                if icons:
                    out.append({"id": d.name, "name": name or d.name, "icons": icons})
    return out


def icon_pack_picture(name, data):
    """The ending to keep a picture under, or None when it is not a safe picture."""
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return ".png"
    if data[:3] == b"\xff\xd8\xff":
        return ".jpg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    if name.lower().endswith(".svg") and b"<svg" in data[:4000]:
        text = data.decode("utf-8", "ignore")
        if not re.search(r"<\s*(script|foreignobject|iframe|!entity)|\bon\w+\s*=|javascript:", text, re.I):
            return ".svg"
    return None


def icon_pack_add(name, files):
    import base64
    import io
    import zipfile
    name = " ".join(str(name or "").split())[:40] or "My icons"
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:34] or "icons"
    while (ICON_PACKS / slug).exists():
        slug = "%s-%d" % (slug[:34], random.randrange(100, 999))
    got, total = [], 0
    try:
        for f in (files if isinstance(files, list) else [])[:200]:
            data = base64.b64decode(str(f.get("data") or ""))
            if str(f.get("name") or "").lower().endswith(".zip"):
                with zipfile.ZipFile(io.BytesIO(data)) as box:
                    for z in box.infolist()[:2000]:
                        if z.is_dir() or z.file_size > 4_000_000 or z.filename.startswith("__MACOSX"):
                            continue
                        total += z.file_size
                        if total > 60_000_000:
                            break
                        got.append((z.filename.replace("\\", "/").split("/")[-1], box.read(z)))
            else:
                got.append((str(f.get("name") or ""), data))
    except Exception:
        return {"ok": False, "error": "That file could not be opened."}
    use = {}
    for fname, data in got:
        end = icon_pack_picture(fname, data)
        stem = re.sub(r"[-_.]+", " ", fname.rsplit(".", 1)[0].lower()).strip()
        key = next((k for k, rx in ICON_KEYS if re.search(rx, stem)), None)
        if end and key and key not in use:
            use[key] = (end, data)
    if not use:
        return {"ok": False, "error": "No icons in there have a menu name, such as home, movies or games."}
    d = ICON_PACKS / slug
    d.mkdir(parents=True)
    for key, (end, data) in use.items():
        (d / (key + end)).write_bytes(data)
    (d / "name.txt").write_text(name, encoding="utf-8")
    return {"ok": True, "added": slug, "count": len(use), "packs": icon_packs()}


def icon_pack_remove(slug):
    d = ICON_PACKS / str(slug or "")
    if not re.fullmatch(r"[a-z0-9-]{1,40}", str(slug or "")) or not d.is_dir():
        return {"ok": False, "error": "not found"}

    class Op(ctypes.Structure):
        _fields_ = [("hwnd", ctypes.c_void_p), ("wFunc", ctypes.c_uint), ("pFrom", ctypes.c_wchar_p),
                    ("pTo", ctypes.c_wchar_p), ("fFlags", ctypes.c_ushort), ("aborted", ctypes.c_int),
                    ("names", ctypes.c_void_p), ("title", ctypes.c_wchar_p)]
    try:
        # to the Recycle Bin, without a question from Windows
        op = Op(None, 3, str(d.resolve()) + "\0", None, 0x40 | 0x10 | 0x4 | 0x400, 0, None, None)
        ctypes.windll.shell32.SHFileOperationW(ctypes.byref(op))
    except Exception as exc:
        log("icon pack: %r" % (exc,))
    return {"ok": not d.exists(), "packs": icon_packs()}
