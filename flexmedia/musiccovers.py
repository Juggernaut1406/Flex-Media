"""The real covers of albums: front, back, and the disc, tape or record itself.

They come from MusicBrainz and its Cover Art Archive, which keep scans sorted
by what the album was sold on. Each album is looked up once and then kept.
"""
import hashlib
import json
import re
import threading
import time
import unicodedata
import urllib.error
import urllib.request
from urllib.parse import urlencode

from .core import POSTER_DIR, log

HOME = POSTER_DIR / "music-covers"
UA = {"User-Agent": "FlexMedia (personal media library)",
      "Accept": "application/json"}
FORMATS = {
    "cd": ("CD",),
    "tape": ("Cassette",),
    "vinyl": ('12" Vinyl', "Vinyl", '10" Vinyl'),
    "8track": ("8-Track Cartridge", '12" Vinyl', "Vinyl"),
}
_LOCK = threading.Lock()        # one question at a time
_LAST = [0.0]
_BUSY = {}
_BUSY_LOCK = threading.Lock()


def _plain(text):
    """Lower case, no accents, no (Deluxe Edition) and the like."""
    text = unicodedata.normalize("NFKD", str(text or "")).lower()
    text = "".join(c for c in text if not unicodedata.combining(c))
    text = re.sub(r"[\(\[][^)\]]*(edition|remaster|deluxe|version|bonus|"
                  r"expanded|anniversary|explicit|mono|stereo)[^)\]]*[\)\]]",
                  " ", text)
    text = re.sub(r"\s+-\s+(single|ep)$", "", text)
    text = text.replace("&", " and ")
    return re.sub(r"[\W_]+", " ", text).strip()


def _short(text):
    """The title as it is, without (Explicit), (Deluxe Edition) and so on."""
    cut = re.sub(r"\s*[\(\[][^)\]]*[\)\]]\s*$", "", str(text or ""))
    return cut if _plain(cut) == _plain(text) else str(text or "")


def _ask(url, most=2000000):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA),
                                timeout=15) as resp:
        return resp.read(most + 1)[:most]


def _brainz(query, limit=25):
    """MusicBrainz wants no more than one question a second, and turns
    people away when it is busy: then it is asked again a little later."""
    url = "https://musicbrainz.org/ws/2/release/?" + urlencode(
        {"query": query, "fmt": "json", "limit": limit})
    for turn in range(12):
        wait = 1.15 - (time.time() - _LAST[0])
        if wait > 0:
            time.sleep(wait)
        _LAST[0] = time.time()
        try:
            return json.loads(_ask(url)).get("releases") or []
        except urllib.error.HTTPError as exc:
            if exc.code != 503:
                raise
            time.sleep(min(8, 1.5 * 1.35 ** turn))
    raise OSError("busy")


def _quote(text):
    return '"%s"' % re.sub(r'[\\"]', " ", text).strip()


def _fits(rel, title, by):
    if _plain(rel.get("title")) != title:
        return False
    names = _plain(" ".join(c.get("name") or "" for c in
                            rel.get("artist-credit") or []
                            if isinstance(c, dict)))
    return not by or by in names or names in by


def _images(rel_id):
    try:
        got = json.loads(_ask("https://coverartarchive.org/release/" + rel_id))
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            return []
        raise
    return [i for i in got.get("images") or [] if i.get("image")]


def _link(img):
    th = img.get("thumbnails") or {}
    url = th.get("1200") or th.get("large") or th.get("500") or img["image"]
    return re.sub(r"^http:", "https:", url)


def _pick(rels, want):
    """The release that has the most of what is wanted."""
    best, top = None, -1
    for rel in rels[:6]:
        have = {}
        for img in _images(rel["id"]):
            kinds = img.get("types") or []
            if img.get("front") and "front" not in have:
                have["front"] = _link(img)
            # one scan of the whole folded sheet is not a cover
            if kinds == ["Back"] and "back" not in have:
                have["back"] = _link(img)
            if kinds == ["Medium"] and "medium" not in have:
                have["medium"] = _link(img)
        score = 4 * ("front" in have) + 3 * ("medium" in have) \
            + ("back" in have) + .5 * (rel.get("country") in ("US", "XE"))
        if have and score > top:
            best, top = have, score
        if top >= 8 or ("medium" not in want and top >= 4):
            break
    return best or {}


def _find(title, by, fmt):
    t, b = _plain(title), _plain(by)
    core = "release:%s" % _quote(_short(title)) + (
        " AND artist:%s" % _quote(by) if by else "") + " AND status:official"
    out = {}
    names = FORMATS[fmt]
    same = [r for r in _brainz(core + " AND (%s)" % " OR ".join(
        "format:" + _quote(f.replace('"', "")) if '"' not in f
        else 'format:"%s"' % f.replace('"', '\\"') for f in names))
        if _fits(r, t, b)]
    same.sort(key=lambda r: (min([names.index(m.get("format")) for m in
                                  r.get("media") or []
                                  if m.get("format") in names] or [9]),
                             r.get("country") not in ("US", "XW"),
                             r.get("date") or "9"))
    out = _pick(same, ("front", "medium", "back"))
    if fmt == "8track":
        out.pop("medium", None)     # that would be a record's
    if "front" not in out:
        other = [r for r in _brainz(core) if _fits(r, t, b)]
        other.sort(key=lambda r: (r.get("country") not in ("US", "XW"),
                                  r.get("date") or "9"))
        more = _pick(other, ("front",))
        for k in ("front", "back"):
            if k in more and k not in out:
                out[k] = more[k]
    return out


def _save(url, path):
    data = _ask(url, 12000000)
    if data[:3] != b"\xff\xd8\xff" and data[:4] != b"\x89PNG":
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".new")
    tmp.write_bytes(data)
    tmp.replace(path)
    return True


def key_of(title, by, fmt):
    return hashlib.sha1("|".join((_plain(title), _plain(by), fmt))
                        .encode("utf-8")).hexdigest()[:20]


def real_cover(title, by, fmt, wait=True):
    """{"id":…, "front":bool, "back":bool, "medium":bool}, or None when it
    is not known yet and nobody wants to wait."""
    if fmt not in FORMATS or not _plain(title):
        return None
    key = key_of(title, by, fmt)
    note = HOME / (key + ".json")

    def known():
        try:
            got = json.loads(note.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            return None
        # an album without scans may get some later
        if not got.get("front") and time.time() - got.get("at", 0) > 30 * 86400:
            return None
        return got

    got = known()
    if got or not wait:
        return got
    with _BUSY_LOCK:
        mine = _BUSY.setdefault(key, threading.Lock())
    with mine:
        got = known()
        if got:
            return got
        try:
            with _LOCK:
                links = _find(title, by, fmt)
            got = {"id": key, "at": int(time.time())}
            for k in ("front", "back", "medium"):
                got[k] = bool(links.get(k)) and _save(
                    links[k], HOME / ("%s-%s.jpg" % (key, k)))
            HOME.mkdir(parents=True, exist_ok=True)
            note.write_text(json.dumps(got), encoding="utf-8")
            return got
        except Exception as exc:        # no network: ask again another time
            log("album cover not found: %r" % exc)
            return None
        finally:
            with _BUSY_LOCK:
                _BUSY.pop(key, None)


def cover_file(key, what):
    if not re.fullmatch(r"[0-9a-f]{20}", key or "") or \
            what not in ("front", "back", "medium"):
        return None
    path = HOME / ("%s-%s.jpg" % (key, what))
    return path if path.is_file() else None
