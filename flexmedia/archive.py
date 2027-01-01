"""Internet Archive."""
import json
import math
import re
import subprocess
import threading
import time
import unicodedata
import urllib.error
import urllib.request
import urllib.parse
from urllib.parse import urlparse, parse_qs, unquote, urlencode

from .core import APP_DIR, IA_DOWNLOAD_PREFIX, log, write_whole
from .posters import _http_json

# ------------------------------------------------------- internet archive
IA_VIDEO_EXTS = (".mp4", ".m4v", ".mkv", ".webm", ".ogv", ".avi", ".mov",
                 ".mpg", ".mpeg")
IA_AUDIO_EXTS = (".mp3", ".m4a", ".ogg", ".oga", ".opus", ".flac", ".wav", ".aac")


def ia_search(query, media="video"):
    """Search the Internet Archive for streamable video items."""
    q = (query or "").strip()
    if not q:
        return {"ok": False, "error": "Type something to search for."}
    media_type = "audio" if media == "audio" else "movies"

    def run_query(query):
        params = urlencode({"q": query, "output": "json", "rows": 60,
                            "page": 1})
        params += "&fl[]=identifier&fl[]=title&fl[]=year&fl[]=description"
        return _http_json(
            "https://archive.org/advancedsearch.php?" + params, timeout=15)
    try:
        # Title matches first (far better ranking); fall back to a
        # anywhere-in-the-text search when the title search is empty.
        data = run_query("title:(%s) AND mediatype:%s" % (q, media_type))
        if not ((data.get("response") or {}).get("docs")):
            data = run_query("(%s) AND mediatype:%s" % (q, media_type))
    except Exception as exc:
        log("IA search failed: %r" % exc)
        return {"ok": False,
                "error": "Could not reach the Internet Archive. Check "
                         "your internet connection and try again."}
    docs = ((data.get("response") or {}).get("docs")) or []
    results = []
    for doc in docs:
        ident = doc.get("identifier")
        if not ident:
            continue
        desc = doc.get("description") or ""
        if isinstance(desc, list):
            desc = desc[0] if desc else ""
        results.append({
            "id": ident,
            "title": str(doc.get("title") or ident),
            "year": str(doc.get("year") or ""),
            "description": str(desc)[:600],
            "thumb": "https://archive.org/services/img/" + ident})
    return {"ok": True, "results": results,
            "total": (data.get("response") or {}).get("numFound",
                                                      len(results))}


# --- sorting real movies and episodes from everything else ---------------
IA_JUNK_TITLE = re.compile(
    r"\b(trailers?|teasers?|commercials?|promos?|bumpers?|adverts?|ads|"
    r"openings?|endings?|intros?|outros?|credits|clips?|scenes?|bloopers|"
    r"outtakes|interviews?|reviews?|reactions?|analysis|podcasts?|vlogs?|"
    r"news|newscast|vhs tapes?|blank tapes?|recordings?|sales presentation|"
    r"gameplay|game ?play|longplay|walkthrough|playthrough|speedruns?|"
    r"let'?s play|video ?game|amvs?|music videos?|soundtracks?|osts?|"
    r"karaoke|tributes?|parody|parodies|ytp|poop|memes?|screensaver|"
    r"menus?|previews?|sneak peek|behind the scenes|making of|tutorials?|"
    r"how to|unboxing|toys?|read ?along|audio only|playlists?|showcase|"
    r"yapping|live ?streams?|twitch|horror games?|softlock|spooktober|"
    r"worst to best|adults only|xxx|porn\w*|"
    r"lectures?|seminars?|webinars?|conference|sermons?|"
    r"cam|camrip|hdcam|telesync|hdts)\b", re.I)
IA_JUNK_COLLECTIONS = {
    "vhsnews", "vhscommercials", "vhsmisc", "movie_trailers",
    "movie_trailers_unsorted", "gamevideos", "game_trailers", "speed_runs",
    "video_blender", "television_inbox", "tvnews", "tvarchive",
    "adviews", "classic_tv_commercials", "vlogs", "podcasts", "youtubecrawl"}
IA_GOOD_COLLECTIONS = {
    "feature_films", "moviesandfilms", "television", "classic_tv",
    "classic_tv_1950s", "classic_tv_1960s", "classic_tv_1970s",
    "classic_tv_1980s", "classic_tv_1990s", "animationandcartoons",
    "classic_cartoons", "anime", "film_noir", "scifi_horror", "comedy_films",
    "silent_films", "film_scifi", "vhstvshows"}
IA_SHOW_WORDS = re.compile(
    r"\b(seasons?|series|episodes?|eps?|complete|sagas?|temporadas?|"
    r"capitulos?|cartoons|collection|box ?set|anthology|s\d{1,2})\b", re.I)
IA_COPY_WORDS = set(
    "the a full movie film hd fhd uhd 4k 1080p 720p 480p 360p dvd bluray "
    "blu ray brrip bdrip webrip x264 h264 x265 hevc english eng restored "
    "remastered version versions ipod and flash video public domain".split())
IA_EP_MARK = re.compile(
    r"(s\d{1,2}[ ._-]*e\d{1,3}|\b\d{1,2}x\d{1,3}\b|"
    r"\b(?:episode|ep|part|chapter|capitulo|cap)[ ._-]*#?\d{1,4}\b)", re.I)
_ia_meta = {}          # item id -> (time, facts)
_ia_meta_lock = threading.Lock()
_ia_docs = {}          # search -> (time, items), so a second look is instant
_ia_jobs = {}          # item id -> running check
_ia_pool = None
_ia_round = 0


def _ia_seconds(value):
    """'5752.8' or '1:35:06' -> seconds."""
    try:
        total = 0.0
        for part in str(value or "").strip().split(":"):
            total = total * 60 + float(part or 0)
        return total
    except ValueError:
        return 0.0


def _ia_first(value):
    if isinstance(value, list):
        value = value[0] if value else ""
    return str(value or "")


def _ia_natural(text):
    return [int(p) if p.isdigit() else p
            for p in re.split(r"(\d+)", text.lower())]


def _ia_stem(name):
    stem = re.sub(r"\.[a-z0-9]{2,4}$", "", name, flags=re.I)
    return re.sub(r"(\.ia|_ia|[ _.-]\d{2,4}kb|_edit|_small|_archive)$", "", stem,
                  flags=re.I).lower()


def ia_videos(data):
    """One entry per real video in an item: the Archive keeps several
    copies of each (original, small MP4, Ogg); the best one to stream wins."""
    ident = _ia_first((data.get("metadata") or {}).get("identifier"))
    groups = {}
    for entry in data.get("files") or []:
        name = entry.get("name") or ""
        low = name.lower()
        if not low.endswith(IA_VIDEO_EXTS) or low.endswith("_thumbs.mp4") \
                or "storyboard" in low or \
                str(entry.get("private") or "").lower() == "true":
            continue
        try:
            size = int(entry.get("size") or 0)
        except (TypeError, ValueError):
            size = 0
        original = entry.get("original")
        key = _ia_stem(original if isinstance(original, str) and
                       original.lower().endswith(IA_VIDEO_EXTS) else name)
        score = (0 if low.endswith(".mp4") else 1 if low.endswith(".m4v")
                 else 3 if low.endswith(".ogv") else 2, 0 if size else 1,
                 0 if low.endswith((".ia.mp4", "_512kb.mp4")) else 1)
        groups.setdefault(key, []).append(
            (score, name, size, _ia_seconds(entry.get("length"))))
    # Raw DVD pieces only count when there is nothing better.
    whole = {k: g for k, g in groups.items() if not re.search(
        r"(^|/)(video_ts|vts_\d\d_\d)$", k)}
    out = []
    for copies in (whole or groups).values():
        copies.sort()
        name = copies[0][1]
        base = name.rsplit("/", 1)[-1]
        folder = name.rsplit("/", 1)[0] if "/" in name else ""
        title = re.sub(r"\.[a-z0-9]{2,4}$", "", base, flags=re.I)
        title = re.sub(r"(\.ia|_ia|_512kb)$", "", title, flags=re.I)
        title = re.sub(r"\s+", " ", title.replace("_", " ")).strip()
        mark = re.search(r"s(\d{1,2})[ ._-]*e(\d{1,3})", base, re.I) or \
            re.search(r"\b(\d{1,2})x(\d{2,3})\b", base, re.I)
        where = re.search(r"season[ ._-]*(\d{1,2})", folder + " " + base, re.I)
        out.append({
            "name": name, "title": title, "size": copies[0][2],
            "length": int(max(c[3] for c in copies)),
            "season": int(mark.group(1)) if mark else
            int(where.group(1)) if where else None,
            "episode": int(mark.group(2)) if mark else None,
            "url": IA_DOWNLOAD_PREFIX + ident + "/" +
            urllib.parse.quote(name)})
    out.sort(key=lambda v: (v["season"] is None, v["season"] or 0,
                            v["episode"] is None, v["episode"] or 0,
                            _ia_natural(v["name"])))
    return out


def ia_kind(title, videos, collections=()):
    """-> (kind, how many, longest seconds); kind is movie, show, episode
    or other. Lengths decide; names settle the close calls."""
    lengths = [v["length"] for v in videos if v["length"]]
    longest = max(lengths or [0])
    films = {round(n / 20) for n in lengths if 3000 <= n <= 5 * 3600}
    eps = [v for v in videos if not v["length"] or 300 <= v["length"] <= 4500]
    known = sorted(v["length"] for v in eps if v["length"])
    if 2 <= len(eps) <= 6 and len(known) == len(eps) and \
            known[-1] - known[0] <= 8:      # one episode in several sizes
        eps, known, videos = eps[:1], known[:1], eps[:1]
    marked = sum(bool(IA_EP_MARK.search(v["title"]) or v["episode"])
                 for v in eps)
    film = films and re.search(r"\b(movie|film)\b", title, re.I) and \
        marked * 2 < len(eps) and not re.search(
            r"\b(movies|films|seasons?|episodes)\b", title, re.I)
    if len(eps) >= 3 and not film:
        distinct = len({round(n) for n in known}) >= 3
        middle = known[len(known) // 2] if known else 0
        steady = distinct and sum(
            abs(n - middle) <= middle * .3 for n in known) >= len(known) * .6
        if marked * 2 >= len(eps) or steady or \
                (distinct and IA_SHOW_WORDS.search(title)):
            return "show", len(eps), longest
    if films:
        if "vhsvault" in collections and not re.search(
                r"\b(movie|film)\b", title, re.I):
            return "other", 0, longest
        return "movie", len(films) if len(films) > 3 else 1, longest
    if len(eps) == 2 and marked == 2:
        return "show", 2, longest
    if eps and len(videos) <= 2 and (marked or IA_EP_MARK.search(title)):
        return "episode", 1, longest
    return "other", 0, longest


def _ia_facts(ident, turn):
    """Open one item's file list and work out what it really is."""
    if turn != _ia_round:      # a newer search took over
        return None
    with _ia_meta_lock:
        hit = _ia_meta.get(ident)
    if hit and time.time() - hit[0] < 86400:
        return hit[1]
    data = _http_json("https://archive.org/metadata/" +
                      urllib.parse.quote(ident), timeout=12)
    meta = data.get("metadata") or {}
    colls = meta.get("collection") or []
    colls = {str(c).lower() for c in
             (colls if isinstance(colls, list) else [colls])}
    locked = data.get("is_dark") or str(
        meta.get("access-restricted-item") or "").lower() == "true"
    videos = [] if locked else ia_videos(data)
    kind, count, longest = ia_kind(
        _ia_first(meta.get("title")) or ident, videos, colls)
    facts = {"kind": kind, "count": count, "length": longest}
    with _ia_meta_lock:
        if len(_ia_meta) > 3000:
            _ia_meta.clear()
        _ia_meta[ident] = (time.time(), facts)
    return facts


def _ia_plain(text):
    text = unicodedata.normalize("NFKD", str(text or "")).lower()
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", " ", text.replace("'", "")).strip()


def _ia_check(idents, wait):
    """Check items a dozen at a time; whatever isn't done in time carries on
    in the background and is ready for the next look."""
    global _ia_pool
    import concurrent.futures
    with _ia_meta_lock:
        if _ia_pool is None:
            _ia_pool = concurrent.futures.ThreadPoolExecutor(max_workers=12)
        now = time.time()
        for ident in idents:
            hit, job = _ia_meta.get(ident), _ia_jobs.get(ident)
            if (hit and now - hit[0] < 86400) or (job and not job.done()):
                continue
            _ia_jobs[ident] = _ia_pool.submit(_ia_facts, ident, _ia_round)
        jobs = [_ia_jobs[i] for i in idents if i in _ia_jobs]
    concurrent.futures.wait(jobs, timeout=wait)
    with _ia_meta_lock:
        facts = {i: _ia_meta[i][1] for i in idents if i in _ia_meta}
        waiting = sum(1 for i in idents
                      if i in _ia_jobs and not _ia_jobs[i].done())
        for ident in [i for i, j in _ia_jobs.items() if j.done()]:
            del _ia_jobs[ident]
    return facts, waiting


def ia_find(query, kind="all", sort="best", again=False):
    """Whole movies and shows with episodes only: gather likely items, leave
    out trailers, clips, news tapes and the like, then check the videos."""
    global _ia_round
    import concurrent.futures
    words = _ia_plain(query).split()
    if not words:
        return {"ok": False, "error": "Type something to search for."}
    base = "title:(%s) AND mediatype:movies" % " AND ".join(
        '"%s"' % w for w in words)
    extra = []
    if kind in ("all", "shows"):
        extra.append("title:(season OR seasons OR series OR episode OR "
                     "episodes OR complete OR saga)")
    if kind in ("all", "movies"):
        extra.append("(collection:(feature_films OR moviesandfilms) OR "
                     "title:(movie OR film OR 1080p OR 720p))")

    def fetch(q, order, rows):
        params = urlencode([("q", q), ("output", "json"), ("rows", rows),
                            ("page", 1), ("sort[]", order)] +
                           [("fl[]", f) for f in (
                               "identifier", "title", "year", "description",
                               "collection", "downloads", "publicdate")])
        data = _http_json("https://archive.org/advancedsearch.php?" + params,
                          timeout=15)
        return (data.get("response") or {}).get("docs") or []

    def gather(first):
        jobs = [(first, "downloads desc", 100)]
        jobs += [(first + " AND " + e, "downloads desc", 60) for e in extra]
        if sort in ("new", "added"):
            jobs.append((first, "publicdate desc", 80))
        found, failed = {}, 0
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            for job in [pool.submit(fetch, *j) for j in jobs]:
                try:
                    for doc in job.result():
                        if doc.get("identifier"):
                            found.setdefault(doc["identifier"], doc)
                except Exception as exc:
                    failed += 1
                    log("IA search failed: %r" % exc)
        if failed == len(jobs):
            raise OSError("no answer from archive.org")
        return found

    key = (" ".join(words), kind, sort)
    if not again:
        _ia_round += 1
    try:
        kept = _ia_docs.get(key)
        docs = kept[1] if kept and time.time() - kept[0] < 900 else \
            gather(base)
        if not docs:    # nothing with that title: look for the topic instead
            docs = gather("(%s) AND mediatype:movies" % " AND ".join(words))
    except Exception:
        return {"ok": False,
                "error": "Could not reach the Internet Archive. Check "
                         "your internet connection and try again."}
    if len(_ia_docs) > 40:
        _ia_docs.clear()
    _ia_docs[key] = (time.time(), docs)
    asked = " ".join(words)
    likely, hidden = [], 0
    for doc in docs.values():
        title = _ia_first(doc.get("title")) or doc["identifier"]
        colls = doc.get("collection") or []
        colls = {str(c).lower() for c in
                 (colls if isinstance(colls, list) else [colls])}
        junk = {m.lower() for m in IA_JUNK_TITLE.findall(title)}
        if any(j not in asked for j in junk) or colls & IA_JUNK_COLLECTIONS:
            hidden += 1
            continue
        plain = _ia_plain(title)
        years = [int(y) for y in re.findall(r"\b(19[0-9]\d|20[0-4]\d)\b",
                                            title)]
        this_year = time.localtime().tm_year
        years = [y for y in years if y <= this_year + 1]
        year = str(years[0]) if years else _ia_first(doc.get("year"))[:4]
        score = math.log10(float(doc.get("downloads") or 0) + 10)
        bare = re.sub(r"\b(19|20)\d\d\b|\bthe\b", " ", plain).split()
        want = [w for w in words if w != "the"] or words
        if bare == want:
            score += 4
        elif bare[:len(want)] == want:
            score += 2
        score -= max(0, len(bare) - len(want)) * .06
        if colls & IA_GOOD_COLLECTIONS:
            score += 1.2
        likely.append((score, doc, title, year))
    order = {"new": lambda r: (r[3] if r[3].isdigit() else "0", r[0]),
             "added": lambda r: (str(r[1].get("publicdate") or ""), r[0])
             }.get(sort, lambda r: r[0])
    likely.sort(key=order, reverse=True)
    skipped = len(likely) - 90
    likely = likely[:90]
    facts, waiting = _ia_check([r[1]["identifier"] for r in likely],
                               3 if again else 5)
    wanted = {"movies": ("movie",), "shows": ("show", "episode")}.get(
        kind, ("movie", "show", "episode"))
    rows = []
    for score, doc, title, year in likely:
        fact = facts.get(doc["identifier"])
        if not fact or fact["kind"] not in wanted:
            hidden += bool(fact)
            continue
        if fact["kind"] == "show":
            score += 1 + min(1.5, math.log10(max(1, fact["count"])))
        elif fact["kind"] == "episode":
            score -= 2
        rows.append((score, doc, title, year, fact))
    rows.sort(key=order, reverse=True)
    # The same film is often uploaded many times: show the best copy once.
    seen, single = {}, []
    for row in rows:
        fact = row[4]
        if fact["kind"] == "movie" and fact["count"] == 1:
            name = " ".join(w for w in _ia_plain(row[2]).split()
                            if w not in IA_COPY_WORDS and
                            not re.fullmatch(r"(19|20)\d\d", w))
            copies = seen.setdefault(name, [])
            if any(abs(n - fact["length"]) < 240 for n in copies):
                hidden += 1
                continue
            copies.append(fact["length"])
        single.append(row)
    rows = single
    results = [{
        "id": doc["identifier"], "title": title, "year": year,
        "kind": fact["kind"], "count": fact["count"],
        "length": fact["length"],
        "added": str(doc.get("publicdate") or "")[:10],
        "description": _ia_first(doc.get("description"))[:600],
        "thumb": "https://archive.org/services/img/" + doc["identifier"]}
        for score, doc, title, year, fact in rows[:60]]
    return {"ok": True, "results": results, "total": len(results),
            "hidden": hidden + max(0, skipped), "waiting": waiting}


def ia_item(identifier, media="video"):
    """List the playable video files of one Internet Archive item."""
    ident = (identifier or "").strip()
    if not ident or not re.match(r"^[A-Za-z0-9_.\-]+$", ident):
        return {"ok": False, "error": "That item id does not look right."}
    try:
        data = _http_json("https://archive.org/metadata/" + ident,
                          timeout=15)
    except Exception as exc:
        log("IA metadata failed: %r" % exc)
        return {"ok": False,
                "error": "Could not reach the Internet Archive. Check "
                         "your internet connection and try again."}
    meta = data.get("metadata") or {}
    files = []
    for entry in data.get("files") or []:
        name = entry.get("name") or ""
        fmt = entry.get("format") or ""
        low = name.lower()
        if low.endswith("_thumbs.mp4") or "storyboard" in low:
            continue
        if media == "audio":
            is_media = low.endswith(IA_AUDIO_EXTS) or any(
                key in fmt.lower() for key in
                ("mp3", "mpeg audio", "ogg", "flac", "audio"))
        else:
            is_media = low.endswith(IA_VIDEO_EXTS) or any(
                key in fmt.lower() for key in
                ("mp4", "mpeg", "matroska", "webm", "ogv", "quicktime"))
        if not is_media:
            continue
        try:
            size = int(entry.get("size") or 0)
        except Exception:
            size = 0
        files.append({"name": name, "format": fmt, "size": size,
                      "url": IA_DOWNLOAD_PREFIX + ident + "/" +
                             urllib.parse.quote(name)})

    def rank(entry):
        low = entry["name"].lower()
        score = 0
        if media == "audio" and low.endswith(".mp3"):
            score -= 4
        if media == "audio" and "_64kb.mp3" in low:
            score += 2
        if low.endswith(".mp4"):
            score -= 4
        if low.endswith("_ia.mp4"):
            score -= 2
        if entry["size"] == 0:
            score += 5
        return (score, low)

    files.sort(key=rank)
    desc = meta.get("description") or ""
    if isinstance(desc, list):
        desc = desc[0] if desc else ""
    desc = re.sub(r"<[^>]+>", " ", str(desc))
    desc = re.sub(r"\s+", " ", desc).strip()
    creator = meta.get("creator") or ""
    if isinstance(creator, list):
        creator = creator[0] if creator else ""
    return {"ok": True, "id": ident,
            "media": "audio" if media == "audio" else "video",
            "title": str(meta.get("title") or ident),
            "year": str(meta.get("date") or meta.get("year") or "")[:4],
            "description": desc[:1500],
            "creator": str(creator),
            "thumb": "https://archive.org/services/img/" + ident,
            "videos": [] if media == "audio" else ia_videos(data),
            "files": files}



IA_SAVED_PATH = APP_DIR / "archive-saved.json"
_ia_saved = None
_ia_saved_lock = threading.Lock()


def ia_saved():
    """Internet Archive titles the user kept, newest first."""
    global _ia_saved
    if _ia_saved is None:
        try:
            rows = json.loads(IA_SAVED_PATH.read_text(encoding="utf-8"))
            _ia_saved = [r for r in rows if isinstance(r, dict) and
                         r.get("id") and isinstance(r.get("videos"), list)]
        except Exception:
            _ia_saved = []
    return _ia_saved


def ia_saved_list():
    return {"ok": True, "saved": [
        {k: v for k, v in r.items() if k != "videos"} for r in ia_saved()]}


def ia_save(ident, on=True, tv=None, search=""):
    """Keep or drop a title, or turn its Live TV channel on or off."""
    global _ia_saved
    ident = str(ident or "").strip()
    row = next((r for r in ia_saved() if r["id"] == ident), None)
    if on and row is None:
        item = ia_item(ident)
        if not item.get("ok"):
            return item
        videos = [{k: v[k] for k in ("title", "url", "length", "season",
                                     "episode")} for v in item["videos"]]
        if not videos:
            return {"ok": False, "error": "That one has no video to save."}
        kind, count, longest = ia_kind(item["title"], videos)
        row = {"id": ident, "title": item["title"], "year": item["year"],
               "kind": kind, "count": count or len(videos),
               "length": longest, "thumb": item["thumb"], "tv": True,
               "videos": videos[:3000]}
        search = " ".join(str(search or "").split())[:60]
        if search:
            row["search"] = search.title() if search == search.lower() else search
    with _ia_saved_lock:
        rows = [r for r in ia_saved() if r["id"] != ident]
        if on:
            row = dict(row)
            if isinstance(tv, bool):
                row["tv"] = tv
            if not row.get("channel"):      # keeps its number from now on
                used = {r.get("channel") for r in rows}
                row["channel"] = next(n for n in range(100, 9999)
                                      if n not in used)
            was = next((i for i, r in enumerate(ia_saved())
                        if r["id"] == ident), 0)
            rows.insert(was, row)
            rows = rows[:500]
        _ia_saved = rows
        write_whole(IA_SAVED_PATH, json.dumps(rows))
    return ia_saved_list()


def first_to_play(makers, flags, gap=5.0, limit=60.0):
    """Archive servers answer in 2 seconds or in 25, at random. Start one
    try; every few seconds without a picture start another beside it, and
    keep whichever plays first. -> (process, its first bytes)"""
    import queue
    ready, procs = queue.Queue(), []

    def start(cmd):
        p = subprocess.Popen(cmd, stdout=subprocess.PIPE,
                             stderr=subprocess.DEVNULL, creationflags=flags)
        procs.append(p)
        threading.Thread(target=lambda: ready.put((p, p.stdout.read1(65536))),
                         daemon=True).start()

    begun, waiting, left, win = time.time(), 0, list(makers), None
    while time.time() - begun < limit and not win:
        if left:
            start(left.pop(0)())
            waiting += 1
        try:
            p, data = ready.get(timeout=gap if left else 2)
            waiting -= 1
            if data:
                win = (p, data)
        except queue.Empty:
            pass
        if not waiting and not left:
            break
    for p in procs:
        if not win or p is not win[0]:
            p.kill()
    if len(procs) > 1:
        log("online video: try %d of %d played after %.1fs" % (
            procs.index(win[0]) + 1 if win else 0, len(procs),
            time.time() - begun))
    return win or (procs[0], b"")


def ia_stream_url(raw):
    """The address, if it is a file on archive.org; otherwise None."""
    raw = str(raw or "")
    if raw.startswith(IA_DOWNLOAD_PREFIX) and \
            re.fullmatch(r"[!-~]+", raw) and "/../" not in raw:
        return raw
    return None


def ia_programs(row):
    """Live TV programs for one saved title."""
    videos = row["videos"]
    longest = max([v.get("length") or 0 for v in videos] or [0])
    if row.get("kind") == "movie":
        if (row.get("count") or 1) > 1:
            videos = [v for v in videos if (v.get("length") or 0) >= 3000]
        else:                       # one film, often in several sizes
            full = [v for v in videos
                    if (v.get("length") or 0) >= longest * .95]
            videos = sorted(full, key=lambda v: not v["url"].lower()
                            .endswith(".mp4"))[:1]
    else:
        videos = [v for v in videos if not v.get("length") or
                  v["length"] >= min(180, longest)]
    out = []
    for v in videos:
        label = "S%02dE%02d \u00b7 " % (v["season"], v["episode"]) \
            if v.get("season") is not None and v.get("episode") is not None \
            else ""
        movie = row.get("kind") == "movie" and (row.get("count") or 1) == 1
        out.append({
            "title": row["title"],
            "subtitle": (row.get("year") or "Movie") if movie
            else label + v["title"],
            "path": v["url"], "poster_id": "", "thumb": row["thumb"],
            "kind": "movie" if movie else "episode",
            "duration": v.get("length") or (6000 if movie else 1500),
            "vcodec": None, "acodec": None})
    return out
