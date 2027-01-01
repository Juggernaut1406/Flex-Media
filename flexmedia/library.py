"""Movies, shows and the other libraries: reading the folders and describing what is there."""
import copy
import ctypes
import hashlib
import json
import os
import random
import re
import shutil
import threading
import time
import unicodedata
from pathlib import Path

from . import core
from .core import (
    APP_NAME, AUDIO_EXTS, BOOK_EXTS, CONFIG, GALLERY_EXTS, IMAGE_EXTS,
    INDEX_PATH, NEW_LIB_KEYS, POSTER_DIR, POSTER_NAMES, STATUS_PATH,
    TRACK_NUM_RE, VERSION, VIDEO_EXTS, _lock, _state, log, write_whole,
)

# parts that load after this one; flexmedia/__init__.py hands these over
LATER = {
    "games": ("HIDDEN_SYSTEMS SYSTEM_ORDER _DISC_OWNER _QuietFolders "
             "games_left_notes mark_doubles normalize_system note_arcade "
             "note_gb_kinds scan_games"),
    "emulators": ("detect_emulators emulator_for_game emulator_mapping"),
    "gamepictures": ("_fmt_size auto_art_pipeline fetch_game_boxart_bulk "
                    "game_boxart_counts game_video_counts"),
    "video": ("probe_library"),
    "posters": ("META_DIR enrich_metadata fetch_real_posters "
               "pregenerate_posters real_poster_path sharpen_real_posters"),
}

# ---------------------------------------------------------------- scanning
YEAR_RE = re.compile(r"\b(19\d{2}|20[0-3]\d)\b")
SXXEYY_RE = re.compile(r"[Ss](\d{1,2})[ ._-]*[Ee](\d{1,3})")
SEASON_DIR_RE = re.compile(r"season[ ._-]*(\d{1,2})", re.I)
JUNK_RE = re.compile(
    r"\b(1080p|720p|480p|2160p|4k|uhd|bluray|blu-ray|bdrip|brrip|webrip|web-dl|"
    r"hdtv|dvdrip|x264|x265|h264|h265|hevc|aac|ac3|dts|remux|proper|repack|"
    r"extended|unrated|despecialized|edition|hdr|dv|10bit)\b", re.I)


def clean_title(raw):
    """Return (title, year) from a file/folder name."""
    name = Path(raw).stem if "." in Path(raw).name else raw
    year = None
    m = YEAR_RE.search(name)
    if m:
        year = int(m.group(1))
        head = name[:m.start()].strip(" .-_([")
        if len(head) >= 2:
            name = head
    name = re.sub(r"[\[\(][^\]\)]*[\]\)]", " ", name)
    name = name.replace(".", " ").replace("_", " ")
    name = JUNK_RE.sub(" ", name)
    name = re.sub(r"\s+", " ", name).strip(" .-")
    name = re.sub(r"\s*\(TV Series.*$", "", name).strip(" .-(")
    return (name or raw), year


def item_id(path):
    return hashlib.sha1(str(path).lower().encode("utf-8", "ignore")).hexdigest()[:16]


# ------------------------------------------------- collections / metadata
# Original curated mapping for the user's actual library (app-side only;
# nothing on disk is moved or renamed). Genres use the category names
# the user asked for; studio/network = where it came from.
GENRE_ORDER = ["Animation", "Action & Adventure", "Anime",
               "Sci-Fi & Fantasy", "Comedy", "Crime", "Drama", "Family"]
# Top folder under Movies -> collection name shown in the app.
COLLECTION_BY_FOLDER = {
    "dragon ball movies": "Dragon Ball Movies",
    "2a. movies (1989-2018)": "Dragon Ball Movies",
    "dragon ball extras": "Dragon Ball Extras",
    "pokemon movies": "Pokemon Movies",
    "star wars despecialized edition": "Star Wars",
    "my hero academia movies": "My Hero Academia Movies",
    "hajime no ippo movies": "Hajime no Ippo Movies",
}
COLLECTION_ORDER = ["Dragon Ball Movies", "Pokemon Movies", "Star Wars",
                    "My Hero Academia Movies", "Hajime no Ippo Movies",
                    "Dragon Ball Extras", "Standalone Movies"]

def _meta(genres, studio, network=None):
    return {"genres": genres, "studio": studio, "network": network or studio}

def movie_metadata(title, collection):
    t = title.lower()
    if collection.startswith("Dragon Ball") or "dragon ball" in t:
        return _meta(["Animation", "Action & Adventure", "Anime",
                      "Sci-Fi & Fantasy", "Comedy"], "Toei Animation", "Fuji TV")
    if collection == "Pokemon Movies" or t.startswith("pokemon"):
        return _meta(["Animation", "Action & Adventure", "Anime", "Family"],
                     "OLM", "TV Tokyo")
    if collection == "Star Wars" or t.startswith("star wars"):
        return _meta(["Sci-Fi & Fantasy", "Action & Adventure"], "Lucasfilm")
    if collection == "My Hero Academia Movies" or "my hero academia" in t:
        return _meta(["Animation", "Action & Adventure", "Anime",
                      "Sci-Fi & Fantasy"], "Bones", "Nippon TV")
    if collection == "Hajime no Ippo Movies" or "hajime no ippo" in t:
        return _meta(["Animation", "Anime", "Drama", "Action & Adventure"],
                     "Madhouse", "Nippon TV")
    if "goofy" in t:
        return _meta(["Animation", "Comedy", "Family"], "Disney")
    if "final fantasy" in t:
        return _meta(["Animation", "Anime", "Sci-Fi & Fantasy",
                      "Action & Adventure"], "Square Enix")
    if "baki" in t:
        return _meta(["Animation", "Anime", "Action & Adventure", "Drama"],
                     "Group TAC")
    if "lean on me" in t:
        return _meta(["Drama"], "Warner Bros.")
    return _meta([], "Independent")

def show_metadata(title):
    t = title.lower()
    if "dragon" in t or "dragonball" in t:
        return _meta(["Animation", "Action & Adventure", "Anime",
                      "Sci-Fi & Fantasy", "Comedy"], "Toei Animation", "Fuji TV")
    if "pokemon" in t:
        return _meta(["Animation", "Action & Adventure", "Anime", "Family",
                      "Comedy"], "OLM", "TV Tokyo")
    if "animatrix" in t:
        return _meta(["Animation", "Anime", "Sci-Fi & Fantasy",
                      "Action & Adventure"], "Warner Bros. Animation", "Warner Bros.")
    if "my hero academia" in t:
        return _meta(["Animation", "Action & Adventure", "Anime",
                      "Sci-Fi & Fantasy", "Comedy"], "Bones", "Nippon TV")
    if "hajime no ippo" in t:
        return _meta(["Animation", "Anime", "Drama", "Action & Adventure"],
                     "Madhouse", "Nippon TV")
    if "rick and morty" in t:
        return _meta(["Animation", "Comedy", "Sci-Fi & Fantasy"],
                     "Williams Street", "Adult Swim")
    if "invincible" in t:
        return _meta(["Animation", "Action & Adventure", "Drama",
                      "Sci-Fi & Fantasy"], "Skybound", "Prime Video")
    if "cyberpunk" in t:
        return _meta(["Animation", "Anime", "Sci-Fi & Fantasy",
                      "Action & Adventure", "Drama", "Crime"],
                     "Studio Trigger", "Netflix")
    if "boondocks" in t:
        return _meta(["Animation", "Comedy", "Drama", "Crime"],
                     "Sony Pictures", "Adult Swim")
    return _meta(["Animation"], "Independent")

def collection_for_movie(root, path, title):
    # String-based so it also works on a cached index with Windows paths.
    norm_path = str(path).replace("/", "\\")
    norm_root = str(root).replace("/", "\\").rstrip("\\")
    top = ""
    if norm_path.lower().startswith(norm_root.lower() + "\\"):
        rel = norm_path[len(norm_root) + 1:]
        parts = rel.split("\\")
        top = parts[0].lower() if len(parts) > 1 else ""
    if top in COLLECTION_BY_FOLDER:
        return COLLECTION_BY_FOLDER[top]
    # Franchise fallback by path/title, then standalone.
    t = title.lower()
    if "dragon ball extras" in norm_path.lower():
        return "Dragon Ball Extras"
    if "my hero academia" in t:
        return "My Hero Academia Movies"
    if "hajime no ippo" in t:
        return "Hajime no Ippo Movies"
    if "dragon ball" in t:
        return "Dragon Ball Movies"
    if t.startswith("pokemon"):
        return "Pokemon Movies"
    if t.startswith("star wars"):
        return "Star Wars"
    return "Standalone Movies"


# First-aired years for titles whose files carry no year. Only used to
# choose the shelf case (VHS before 2007), never shown as a fact.
FIRST_AIRED = {
    "dragon ball": 1986, "dragon ball z": 1989, "dragon ball gt": 1996,
    "dragon ball super": 2015, "dragon ball daima": 2024,
    "pokemon": 1997, "pokemon chronicles": 2002, "pokemon origins": 2013,
    "pokemon generations": 2016, "hajime no ippo": 2000,
    "the boondocks": 2005, "rick and morty": 2013,
    "my hero academia": 2016, "invincible": 2021,
    "cyberpunk edgerunners": 2022,
    "dragon ball goku and the fire brigade": 1988,
    "dragon ball goku and traffic safety": 1988,
}


def era_year(item):
    """Year that decides the shelf case: file year, saved info, table."""
    if item.get("year"):
        return item["year"]
    key = unicodedata.normalize("NFKD", item.get("title") or "")
    key = "".join(c for c in key if not unicodedata.combining(c)).lower()
    key = " ".join(re.sub(r"[^a-z0-9]+", " ", key).split())
    if key in FIRST_AIRED:
        return FIRST_AIRED[key]
    try:
        info = json.loads((META_DIR / (item["id"] + ".json"))
                          .read_text(encoding="utf-8"))
        return int(info.get("year") or 0) or None
    except Exception:
        return None


def _film_key(title):
    """What a film is called without the ways people number and punctuate it."""
    if any(ord(c) > 0x2ff and c.isalpha() for c in title):
        return title.lower()
    t = unicodedata.normalize("NFD", title).encode("ascii", "ignore").decode().lower()
    t, own = re.subn(r"\s-\s(?:special|ova|psa|tv special)\s*\d+[a-z]?\s*-\s", " - ", t)
    t = re.sub(r"\(.*?\)", " ", t)
    t = re.sub(r"^dragon ball(?: z| gt| kai)\b", "dragon ball", t)
    words = re.findall(r"[a-z0-9]+", t.replace("'s", ""))
    return " ".join(w for w in words if w not in ("the", "a", "an", "and", "of"))


def merge_same_movies(movies):
    """One film that is there as several files is one movie with versions."""
    rows, out = {}, []
    for m in movies:
        rows.setdefault(_film_key(m["title"]) or m["title"], []).append(m)
    for same in rows.values():
        groups = []
        for m in sorted(same, key=lambda q: (q.get("year") is None, q.get("year") or 0)):
            for g in groups:
                years = [q["year"] for q in g if q.get("year")]
                if not m.get("year") or not years or min(abs(m["year"] - y) for y in years) <= 2:
                    g.append(m)
                    break
            else:
                groups.append([m])
        for g in groups:
            if len(g) == 1:
                out.append(g[0])
                continue
            main = dict(max(g, key=lambda q: q.get("size") or 0))
            # the plainest name, and the year it came out
            main["title"] = min((q["title"] for q in g), key=lambda t: (
                bool(re.search(r"\b(special|ova|psa)\s*\d", t, re.I)), " - " not in t, len(t)))
            years = [q["year"] for q in g if q.get("year")]
            main["year"] = min(years) if years else None
            main["versions"] = sorted((v for q in g for v in q.get("versions") or []),
                                      key=lambda v: -(v.get("size") or 0))
            main["ids"] = sorted({q["id"] for q in g} | {i for q in g for i in q.get("ids") or []})
            main["added"] = max(q.get("added") or 0 for q in g)
            main["local_poster"] = main.get("local_poster") or next(
                (q["local_poster"] for q in g if q.get("local_poster")), None)
            main["meta"] = "%d versions" % len(main["versions"])
            # the cover that any of the copies had
            for folder in ("covers", "real"):
                mine = POSTER_DIR / folder / (main["id"] + ".jpg")
                if not mine.is_file():
                    for i in main["ids"]:
                        there = POSTER_DIR / folder / (i + ".jpg")
                        if there.is_file():
                            try:
                                shutil.copy2(there, mine)
                            except OSError:
                                pass
                            break
            out.append(main)
    out.sort(key=lambda q: q["title"].lower())
    return out


def mark_plain_covers(items):
    """plain: no cover of its own, or only one that another film already has."""
    seen = {}
    for m in items:
        m.pop("plain", None)
        art = POSTER_DIR / "covers" / (m["id"] + ".jpg")
        if not art.is_file():
            art = real_poster_path(m)
        if not art.is_file():
            local = m.get("local_poster")
            art = Path(local) if local else art
        try:
            size = art.stat().st_size
            if size < 3000:
                raise OSError("no picture")
            key = (size, hashlib.md5(art.read_bytes()).hexdigest())
        except OSError:
            if m.get("kind") == "movie":
                m["plain"] = 1
            continue
        if seen.setdefault(key, m["id"]) != m["id"]:
            m["plain"] = 1


_RENT_FONTS = ("seguisb.ttf", "segoeuib.ttf", "arialbd.ttf")


def rental_cover(item):
    """A video store's own case for a film without a cover, its name typed on the label."""
    out = POSTER_DIR / "rental"
    base = POSTER_DIR / "boxsheets" / "rental.webp"
    real = base.is_file()
    f = out / ("%s-%s.jpg" % (item["id"], hashlib.md5(
        ("3|%s|%s|%d" % (item.get("title"), item.get("year"), real)).encode("utf-8", "replace")).hexdigest()[:6]))
    if f.is_file():
        return f
    try:
        from PIL import Image, ImageDraw, ImageFont
        W, H = 550, 1006 if real else 780

        def font(size):
            for n in _RENT_FONTS:
                try:
                    return ImageFont.truetype(n, size)
                except OSError:
                    continue
            return ImageFont.load_default()
        if real:
            with Image.open(base) as im:
                w, h = im.size
                pic = im.convert("RGB").crop((int(w * .3656), int(h * .3297), int(w * .7312), h)).resize((W, H), Image.LANCZOS)
            box = (30, 14, W - 62, 112)
        else:
            pic = Image.new("RGB", (W, H), "#f3ead8")
            d = ImageDraw.Draw(pic)
            rnd = random.Random(7)
            edge = [(40, 190)] + [(x, 176 + rnd.randint(-9, 9)) for x in range(52, W - 44, 11)] + [(W - 40, 186)]
            d.polygon(edge + [(W - 40, H - 40), (40, H - 40)], fill="#0d3a9c")
            d.rectangle((58, 214, W - 58, H - 58), outline="#ffc629", width=5)
            side = Image.new("L", (H - 300, 300), 0)
            sd = ImageDraw.Draw(side)
            sd.text(((H - 300) / 2, 150), "VIDEO", font=font(146), fill=255, anchor="mm")
            side = side.rotate(90, expand=True)
            pic.paste(Image.new("RGB", side.size, "#ffc629"), ((W - side.size[0]) // 2, 212), side)
            d.ellipse((W / 2 - 34, H - 74, W / 2 + 34, H - 6), fill="#f3ead8")
            box = (40, 24, W - 40, 150)
        d = ImageDraw.Draw(pic)
        d.rectangle(box, fill="#fdfcf7", outline="#b9b4a6", width=2)
        name = re.sub(r"Special Features,\s*", "", str(item.get("title") or ""))
        head, _, rest = name.partition(" - ")
        lines = [(head, .30), (rest, .44)] if rest else [(head, .5)]
        bw, bh = box[2] - box[0] - 22, box[3] - box[1]
        y = box[1] + bh * (.24 if rest else .5)
        for text, part in lines:
            size = int(bh * part)
            while size > 15 and font(size).getlength(text) > bw:
                size -= 1
            if font(size).getlength(text) > bw:
                words, cut = text.split(), 1
                while cut < len(words) and font(size).getlength(" ".join(words[:cut + 1])) <= bw:
                    cut += 1
                text = " ".join(words[:cut]) + "\n" + " ".join(words[cut:])
            d.multiline_text(((box[0] + box[2]) / 2, y), text, font=font(size), fill="#14151a",
                             anchor="mm", align="center", spacing=1)
            y += bh * .42
        out.mkdir(parents=True, exist_ok=True)
        tmp = f.with_suffix(".tmp%d" % threading.get_ident())
        pic.save(tmp, "JPEG", quality=90)
        os.replace(tmp, f)
        return f
    except Exception as exc:
        log("rental cover %s: %r" % (item.get("title"), exc))
        return None


def annotate_library(library):
    """Add collection/genre/studio fields (also to a cached index)."""
    if not library:
        return library
    movies_root = (library.get("libraries") or {}).get(
        "movies", CONFIG["libraries"]["movies"])
    library["movies"] = merge_same_movies(library.get("movies") or [])
    for m in library.get("movies", []):
        m["collection"] = collection_for_movie(movies_root, m.get("path", ""),
                                               m.get("title", ""))
        m.update(movie_metadata(m.get("title", ""), m["collection"]))
        m["era_year"] = era_year(m)
        m["cover"] = int((POSTER_DIR / "covers" / (
            str(m.get("id")) + ".jpg")).is_file())
    for sh in library.get("shows", []):
        sh.update(show_metadata(sh.get("title", "")))
        sh["era_year"] = era_year(sh)
    mark_plain_covers(library.get("movies", []))
    mark_plain_covers(library.get("shows", []))
    counts = {}
    for m in library.get("movies", []):
        counts[m["collection"]] = counts.get(m["collection"], 0) + 1
    library["collections"] = [
        {"name": name, "count": counts[name]}
        for name in COLLECTION_ORDER if counts.get(name)]
    library["genres"] = GENRE_ORDER
    systems = {}
    kept_games = []
    for g in library.get("games", []):
        # Old cached index has system folders as games; treat as system.
        system = g.get("system") or normalize_system(g.get("title", ""))
        if system in HIDDEN_SYSTEMS:
            continue  # hidden at the user's request (v3.22); files untouched
        g.setdefault("system", system)
        kept_games.append(g)
        systems[system] = systems.get(system, 0) + 1
        # Cached index may carry stale emulator names; refresh so the
        # individual-emulator mapping shows immediately on launch.
        try:
            emu_name, _cmd = emulator_for_game(g)
            g["emulator"] = emu_name
            g["studio"] = emu_name or "No emulator found"
            g["network"] = system
        except Exception:
            pass
        if (POSTER_DIR / "labels" / (g["id"] + ".png")).is_file():
            g["label"] = 1
        if (POSTER_DIR / "cartcache" / (g["id"] + ".png")).is_file():
            g["cart"] = 1
    # Multi-disc grouping (v1.5): a disc marker may be "(Disc N)" in the
    # file name, a trailing bare "Disc N", or only in the parent folder
    # name. Tags after the marker ("(Disc 1) (Leon)") describe the disc,
    # not the game, so they are stripped from the grouping base.
    _disc_re = re.compile(r"\((?:disc|disk|cd)\s*(\d+)\)", re.I)
    _bare_re = re.compile(r"[\s\-]+(?:disc|disk|cd)\s*(\d+)\s*$", re.I)
    _paren_re = re.compile(r"\([^)]*\)")

    def _disc_base_num(g):
        stem = g.get("rom_stem") or g.get("title") or ""
        _m = _disc_re.search(stem)
        if _m:
            _base = stem[:_m.start()] + _paren_re.sub("", stem[_m.end():])
            return (re.sub(r"\s+", " ", _base).strip(" -").lower(),
                    int(_m.group(1)))
        _folder = Path(g.get("folder") or "").name
        _fm = _disc_re.search(_folder)
        _m = _bare_re.search(stem)
        if _m and _fm:
            # "Game.chd" and "Game Disc 2.chd", each in a "(Disc N)"
            # folder: the folders say they belong together.
            stem = re.sub(r"\s+", " ", stem[:_m.start()]).strip(" -")
        elif _m:
            return (re.sub(r"\s+", " ", stem[:_m.start()]).strip(" -").lower(),
                    int(_m.group(1)))
        if _fm:
            _fbase = (_folder[:_fm.start()] +
                      _paren_re.sub("", _folder[_fm.end():]))
            _fbase = re.sub(r"\s+", " ", _fbase).strip(" -").lower()
            return (stem.lower() + "||" + _fbase, int(_fm.group(1)))
        return None, None

    # Stale disc fields from a previous annotate pass: entries whose
    # whole set is present get recomputed below; an entry whose set is
    # partly absent is an already-collapsed one from a cached index and
    # keeps its fields (and is skipped by the grouping).
    _present_ids = {g["id"] for g in kept_games}
    for g in kept_games:
        _ds = g.get("discset")
        if _ds and all(_sid in _present_ids for _sid in _ds):
            g.pop("discs", None)
            g.pop("discset", None)
            g.pop("disc_items", None)
            g.pop("discnums", None)
    _disc_sets = {}
    for g in kept_games:
        if g.get("discset"):
            continue
        _base, _num = _disc_base_num(g)
        if _base and _num is not None:
            _disc_sets.setdefault(
                (g.get("system"), _base), []).append((_num, g))
    _merged_away = set()
    for _members in _disc_sets.values():
        if len(_members) > 1:
            _members.sort(key=lambda t: t[0])
            _ids = [g["id"] for _n, g in _members]
            for _n, g in _members:
                g["discs"] = len(_members)
                g["discset"] = _ids
            # Collapse the set into ONE library entry (the lowest
            # disc): one case in the grid, opening to a flip-tray of
            # every disc, each with its own art; the detail view gets
            # one launch button per disc. Files are never touched.
            _rep = _members[0][1]
            _rep["discnums"] = [_n for _n, g in _members]
            _rep["disc_items"] = [{"n": _n, "id": g["id"],
                                   "path": g["path"]}
                                  for _n, g in _members]
            try:
                _rep["size"] = sum(int(g.get("size") or 0)
                                   for _n, g in _members)
            except Exception:
                pass
            for _n, g in _members[1:]:
                _merged_away.add(g["id"])
    if _merged_away:
        kept_games = [g for g in kept_games if g["id"] not in _merged_away]
        systems = {}
        for g in kept_games:
            systems[g["system"]] = systems.get(g["system"], 0) + 1
    _DISC_OWNER.clear()
    for g in kept_games:
        for _sid in (g.get("discset") or []):
            _DISC_OWNER[_sid] = g["id"]
    note_arcade(kept_games)
    mark_doubles(kept_games)
    note_gb_kinds(kept_games)
    library["games"] = kept_games
    _order = {name: i for i, name in enumerate(SYSTEM_ORDER)}
    library["game_systems"] = [
        {"name": name, "count": count}
        for name, count in sorted(
            systems.items(),
            key=lambda kv: (_order.get(kv[0], 99), kv[0].lower()))]
    return library


# Pictures per folder, remembered only while a scan is running: a folder
# with 900 games is read once instead of 900 times.
_folder_pics = None


def _pictures_in(folder):
    if _folder_pics is not None and folder in _folder_pics:
        return _folder_pics[folder]
    by_stem = {}
    try:
        with os.scandir(folder) as entries:
            for e in entries:
                stem, ext = os.path.splitext(e.name)
                if ext.lower() in IMAGE_EXTS and e.is_file():
                    by_stem[stem.lower()] = e.path
    except Exception:
        by_stem = {}
    if _folder_pics is not None:
        _folder_pics[folder] = by_stem
    return by_stem


def find_local_poster(folder, stem=None):
    by_stem = _pictures_in(str(folder))
    if stem and stem.lower() in by_stem:
        return by_stem[stem.lower()]
    for want in POSTER_NAMES:
        if want in by_stem:
            return by_stem[want]
    return None


def normalize_library_path(p):
    """Tidy a user-typed library path so any folder on any drive scans:
    strips quotes, expands %VARS% and ~, turns a bare drive letter (D:)
    into a drive root, and drops a trailing backslash except at a root."""
    if not isinstance(p, str):
        return ""
    p = p.strip().strip('"').strip()
    if not p:
        return ""
    p = os.path.expandvars(os.path.expanduser(p))
    if os.name == "nt":
        p = p.replace("/", "\\")
        if re.match(r"^[A-Za-z]:$", p):
            p += "\\"
        elif len(p) > 3:
            p = p.rstrip("\\") or p
    return p


def _longpath(p):
    """Windows long-path prefix so deep trees (>260 chars) still scan."""
    if os.name != "nt":
        return p
    s = str(p)
    if s.startswith("\\\\?\\"):
        return s
    if re.match(r"^[A-Za-z]:\\", s):
        return "\\\\?\\" + s
    if s.startswith("\\\\"):
        return "\\\\?\\UNC\\" + s[2:]
    return s


def _unlongpath(s):
    if isinstance(s, str) and s.startswith("\\\\?\\"):
        body = s[4:]
        if body.startswith("UNC\\"):
            return "\\\\" + body[4:]
        return body
    return s


def _is_link(e):
    if not hasattr(e, "is_junction"):
        return True  # older Python cannot tell: check every folder
    return e.is_symlink() or e.is_junction()


def _walk(root, on_file=None):
    """os.walk replacement for library scanning: descends into
    junction/symlink folders (external and pooled drives often use
    them), skips unreadable folders instead of dying, handles
    >260-char paths, and cannot loop on link cycles."""
    seen = set()
    stack = [(str(root), None)]
    while stack:
        current, real = stack.pop()
        lp = _longpath(current)
        if real is None:
            try:
                real = os.path.realpath(lp)
            except Exception:
                real = lp
        key = real.lower() if os.name == "nt" else real
        if key in seen:
            continue
        seen.add(key)
        try:
            entries = list(os.scandir(lp))
        except Exception as exc:
            log("walk skip %s: %r" % (current, exc))
            continue
        dirnames, filenames, reals = [], [], {}
        for e in entries:
            try:
                if e.is_dir(follow_symlinks=True):
                    if not e.name.startswith("."):
                        dirnames.append(e.name)
                        reals[e.name] = (None if _is_link(e) else
                                         os.path.join(real, e.name))
                elif e.is_file(follow_symlinks=True):
                    filenames.append(e.name)
                    if on_file:
                        on_file(e)
            except Exception:
                continue
        yield _unlongpath(current), dirnames, filenames
        for d in dirnames:
            stack.append((os.path.join(current, d), reals.get(d)))


def walk_videos(root):
    out = []
    for dirpath, dirnames, filenames in _walk(root):
        for fn in filenames:
            p = Path(dirpath) / fn
            if p.suffix.lower() in VIDEO_EXTS:
                try:
                    st = p.stat()
                    size, mtime = st.st_size, int(st.st_mtime)
                except Exception:
                    size, mtime = 0, 0
                if "sample" in fn.lower() and size < 80_000_000:
                    continue
                out.append((str(p), size, mtime))
    return out


def scan_movies(root):
    groups = {}
    for path, size, mtime in walk_videos(root):
        p = Path(path)
        title, year = clean_title(p.name)
        # A year in the parent folder helps when the file name has none.
        if year is None:
            _, year = clean_title(p.parent.name)
        key = (title.lower(), year)
        local = find_local_poster(str(p.parent), p.stem)
        entry = {"path": path, "size": size, "local_poster": local}
        if key not in groups:
            groups[key] = {"id": item_id(path), "kind": "movie", "title": title,
                           "year": year, "path": path, "folder": str(p.parent),
                           "size": size, "added": mtime,
                           "local_poster": local, "versions": [entry]}
        else:
            g = groups[key]
            g["versions"].append(entry)
            g["added"] = max(g.get("added", 0), mtime)
            if size > g["size"]:
                g.update({"id": item_id(path), "path": path, "folder": str(p.parent),
                          "size": size, "local_poster": local or g["local_poster"]})
    movies = sorted(groups.values(), key=lambda m: m["title"].lower())
    for m in movies:
        m["meta"] = ("%d versions" % len(m["versions"])) if len(m["versions"]) > 1 else ""
        m["poster_src"] = m["path"]
    return movies


SEASON_FOLDER_HINTS = ("season", "saga", "arc", "special", "extra", "ova",
                       "toons", "behind the scenes", "deleted scenes",
                       "promos", "panels", "storyboards")

def _is_season_folder(name):
    low = name.lower()
    if any(h in low for h in SEASON_FOLDER_HINTS):
        return True
    if re.match(r"^[a-z]?\d{1,2}[.\s_-]", low):
        return True
    return False

def _direct_videos(folder):
    try:
        return [e for e in os.scandir(folder)
                if e.is_file() and Path(e.name).suffix.lower() in VIDEO_EXTS]
    except Exception:
        return []

def discover_show_folders(root):
    """Respect the folders on disk: a folder that only contains other
    series folders (e.g. All of DragonBall -> Dragon Ball / Z / GT /
    Super / Daima / Kai / Heroes) is a container, not one merged show.
    A folder with episode files, or with season/saga subfolders, is a
    show in its own right."""
    found = []
    def walk(folder, depth):
        try:
            subs = [e for e in os.scandir(folder)
                    if e.is_dir() and not e.name.startswith(".")]
        except Exception:
            return
        sub_with = [e for e in subs if walk_videos(e.path)]
        direct = _direct_videos(folder)
        if depth < 4 and not direct and sub_with:
            series_subs = [e for e in sub_with
                           if not _is_season_folder(e.name)]
            if (len(sub_with) == 1 and series_subs) or \
                    (len(series_subs) >= 2 and
                     len(series_subs) >= len(sub_with) - 1):
                for e in sorted(sub_with, key=lambda x: x.name.lower()):
                    walk(e.path, depth + 1)
                return
        if walk_videos(folder):
            found.append(folder)
    try:
        top = [e for e in os.scandir(root)
               if e.is_dir() and not e.name.startswith(".")]
    except Exception as exc:
        log("shows scan failed: %r" % exc)
        return found
    for entry in sorted(top, key=lambda e: e.name.lower()):
        walk(entry.path, 0)
    return found

def season_label_for(path, show_root):
    """Season = the actual subfolder the episode lives in."""
    p = Path(path)
    try:
        rel = p.relative_to(show_root)
    except Exception:
        rel = p
    parts = rel.parts[:-1]
    if not parts:
        m = SXXEYY_RE.search(p.name)
        return ("Season %d" % int(m.group(1))) if m else "Season 1"
    label = parts[0].strip()
    # "Rick and Morty Season 1 [UNCENSORED]" -> "Season 1"
    m = re.search(r"(season\s*\d{1,2})", label, re.I)
    if m and len(label) > len(m.group(1)) + 6 and "saga" not in label.lower():
        label = m.group(1).title()
    sm = re.search(r"[.\s_-]S(\d{1,2})[.\s_-]", label)
    if sm and ("." in label or len(label) > 24):
        label = "Season %d" % int(sm.group(1))
    label = re.sub(r"^Season\s*0+(\d)", r"Season \1", label, flags=re.I)
    if len(parts) > 1 and any(h in parts[1].lower()
                              for h in ("extra", "behind", "deleted",
                                        "promo", "panel", "storyboard")):
        return "Extras"
    return label

def parse_episode(path, show_root):
    p = Path(path)
    season, episode = 1, None
    m = SXXEYY_RE.search(p.name)
    if m:
        season, episode = int(m.group(1)), int(m.group(2))
    else:
        rel = p.relative_to(show_root) if str(p).startswith(str(show_root)) else p
        for part in rel.parts[:-1]:
            sm = SEASON_DIR_RE.search(part)
            if sm:
                season = int(sm.group(1))
        em = re.search(r"[Ee](\d{1,3})\b", p.stem) or re.match(r"(\d{1,3})\b", p.stem)
        if em:
            episode = int(em.group(1))
    title = p.stem
    m2 = SXXEYY_RE.search(title)
    if m2:
        tail = title[m2.end():].strip(" .-_")
        if tail:
            title = tail
    title = re.sub(r"\s+", " ", title.replace(".", " ").replace("_", " ")).strip()
    return {"season": season, "episode": episode,
            "season_label": season_label_for(path, show_root),
            "title": title or p.stem, "path": path}


def scan_shows(root):
    shows = []
    for folder in discover_show_folders(root):
        videos = walk_videos(folder)
        if not videos:
            continue  # empty folder (e.g. a leftover duplicate) is not a show
        title, year = clean_title(Path(folder).name)
        episodes = [parse_episode(path, folder) for path, _, _ in videos]
        # Order season groups by their folder: numbered seasons/sagas
        # first in number order, named arcs alphabetically, then
        # Specials/Extras last. Episodes keep folder order inside.
        def label_key(label):
            low = label.lower()
            if any(h in low for h in ("special", "extra", "toons", "ova")):
                return (900, low)
            m = re.search(r"(\d{1,2})", label)
            return (int(m.group(1)) if m else 500, low)
        labels = sorted({e["season_label"] for e in episodes}, key=label_key)
        order = {label: i + 1 for i, label in enumerate(labels)}
        for e in episodes:
            e["season"] = order[e["season_label"]]
        episodes.sort(key=lambda e: (e["season"],
                                     e["episode"] if e["episode"] is not None else 9999,
                                     e["path"].lower()))
        first = episodes[0]["path"] if episodes else folder
        shows.append({
            "id": item_id(folder), "kind": "show", "title": title, "year": year,
            "path": folder, "folder": folder,
            "local_poster": find_local_poster(folder),
            "added": max((mt for _, _, mt in videos), default=0),
            "poster_src": first, "episodes": episodes,
            "meta": "%d episodes · %d season%s" % (len(episodes), len(labels),
                                                   "" if len(labels) == 1 else "s"),
        })
    shows.sort(key=lambda x: x["title"].lower())
    return shows


# ------------------------------------------------------- new library types
def _ct(s):
    return clean_title(s)[0]


def _walk_files(root, exts):
    out = []
    if not root:
        return out
    base = Path(root)
    if not base.is_dir():
        return out
    for dirpath, dirnames, filenames in _walk(base):
        for name in filenames:
            p = Path(dirpath) / name
            if p.suffix.lower() in exts:
                out.append(p)
    return out


def _added_ts(p):
    try:
        return int(p.stat().st_mtime)
    except Exception:
        return 0


def scan_music(root):
    tracks = []
    base = Path(root) if root else None
    for p in _walk_files(root, AUDIO_EXTS):
        artist = ""
        try:
            if base and p.parent.parent.parent == base:
                artist = p.parent.parent.name
        except Exception:
            pass
        tracks.append({
            "id": item_id(p), "kind": "music",
            "title": TRACK_NUM_RE.sub("", _ct(p.stem)),
            "album": p.parent.name, "artist": artist,
            "path": str(p), "folder": str(p.parent), "added": _added_ts(p),
            "format": p.suffix.lower().lstrip(".").upper()})
    tracks.sort(key=lambda t: (t["album"].lower(), t["title"].lower()))
    return tracks


def scan_music_videos(root):
    out = []
    for p in _walk_files(root, VIDEO_EXTS):
        artist, title = "", _ct(p.stem)
        if " - " in p.stem:
            a, t = p.stem.split(" - ", 1)
            artist, title = _ct(a), _ct(t)
        out.append({"id": item_id(p), "kind": "music_video", "title": title,
                    "artist": artist, "path": str(p),
                    "folder": str(p.parent), "added": _added_ts(p)})
    out.sort(key=lambda t: (t["artist"].lower(), t["title"].lower()))
    return out


def scan_grouped_audio(root, kind):
    """Audiobooks (chapters) and podcasts (episodes): one item per folder."""
    groups, order = {}, []
    for p in _walk_files(root, AUDIO_EXTS):
        folder = str(p.parent)
        if folder not in groups:
            groups[folder] = {
                "id": item_id(folder), "kind": kind,
                "title": _ct(p.parent.name),
                "folder": folder, "path": str(p), "added": _added_ts(p),
                "parts": []}
            order.append(folder)
        g = groups[folder]
        g["parts"].append({
            "title": TRACK_NUM_RE.sub("", _ct(p.stem)),
            "path": str(p)})
        g["added"] = max(g["added"], _added_ts(p))
    out = []
    for folder in order:
        g = groups[folder]
        parts = sorted(g.pop("parts"), key=lambda x: x["title"].lower())
        if kind == "audiobook":
            g["chapters"] = [{"title": pt["title"], "path": pt["path"],
                              "index": i + 1} for i, pt in enumerate(parts)]
            if g["chapters"]:
                g["path"] = g["chapters"][0]["path"]
        else:
            g["episodes"] = [{"title": pt["title"], "path": pt["path"],
                              "season": 1, "episode": i + 1}
                             for i, pt in enumerate(parts)]
            if g["episodes"]:
                g["path"] = g["episodes"][0]["path"]
        out.append(g)
    out.sort(key=lambda t: t["title"].lower())
    return out


def scan_books(root):
    out = []
    for p in _walk_files(root, BOOK_EXTS):
        try:
            size = _fmt_size(p.stat().st_size)
        except Exception:
            size = ""
        out.append({"id": item_id(p), "kind": "book",
                    "title": _ct(p.stem),
                    "format": p.suffix.lower().lstrip(".").upper(),
                    "path": str(p), "folder": str(p.parent),
                    "added": _added_ts(p), "size": size})
    out.sort(key=lambda t: t["title"].lower())
    return out


def scan_gallery(root):
    out = []
    for p in _walk_files(root, GALLERY_EXTS | VIDEO_EXTS):
        out.append({"id": item_id(p), "kind": "gallery", "title": p.name,
                    "path": str(p), "folder": str(p.parent),
                    "added": _added_ts(p),
                    "is_video": p.suffix.lower() in VIDEO_EXTS})
    out.sort(key=lambda t: -t["added"])
    return out


def scan_verticals(root):
    out = []
    for p in _walk_files(root, VIDEO_EXTS):
        out.append({"id": item_id(p), "kind": "vertical",
                    "title": _ct(p.stem), "path": str(p),
                    "folder": str(p.parent), "added": _added_ts(p)})
    out.sort(key=lambda t: -t["added"])
    return out


def scan_new_libraries(libs):
    return {
        "music": scan_music(libs.get("music")),
        "music_videos": scan_music_videos(libs.get("music_videos")),
        "audiobooks": scan_grouped_audio(libs.get("audiobooks"), "audiobook"),
        "podcasts": scan_grouped_audio(libs.get("podcasts"), "podcast"),
        "books": scan_books(libs.get("books")),
        "gallery": scan_gallery(libs.get("gallery")),
        "verticals": scan_verticals(libs.get("verticals")),
    }



AUTO_SCAN_KEYS = ("movies", "shows", "games") + NEW_LIB_KEYS
_auto_sigs = {}
_look = threading.Event()       # something may have changed: look again
_looked = [0.0]
LOOK_PAUSE = 60                 # seconds between looks when nothing points at a change
SETTLE = 15                     # a copy is done when nothing changed for this long
_watches = {}                   # folder -> handle Windows reports its changes on
_watch_lock = threading.Lock()


def _auto_signature(root):
    """Cheap change signature for one library root: (file count, total
    bytes, newest mtime). None when the folder is missing/unreadable."""
    root = normalize_library_path(root)
    if not root or not os.path.isdir(_longpath(root)):
        return None
    seen = [0, 0, 0.0]

    def add(entry):
        # the folder listing already holds size and date
        st = entry.stat()
        seen[0] += 1
        seen[1] += st.st_size
        seen[2] = max(seen[2], st.st_mtime)

    try:
        for _found in _walk(root, add):
            pass
    except Exception:
        return None
    return (seen[0], seen[1], round(seen[2], 1))


def look_soon():
    """Somebody is using the app: see if the folders changed meanwhile. This is
    what finds new files on USB and network drives. They are only read while
    the app is in use, so they can sleep, and can be taken out at any time."""
    if time.monotonic() - _looked[0] >= LOOK_PAUSE:
        _look.set()


def _inside_this_pc(path):
    """Is this folder on a drive built into the PC? Only those are watched: an
    open watch would keep Windows from letting go of a USB drive."""
    if os.name != "nt" or not re.match(r"[A-Za-z]:", path):
        return False
    k = ctypes.windll.kernel32
    if k.GetDriveTypeW(path[:2] + "\\") != 3:
        return False
    k.CreateFileW.restype = ctypes.c_void_p
    k.CreateFileW.argtypes = [ctypes.c_wchar_p, ctypes.c_uint32, ctypes.c_uint32,
                              ctypes.c_void_p, ctypes.c_uint32, ctypes.c_uint32,
                              ctypes.c_void_p]
    k.CloseHandle.argtypes = [ctypes.c_void_p]
    drive = k.CreateFileW("\\\\.\\" + path[:2], 0, 3, None, 3, 0, None)
    if drive in (None, ctypes.c_void_p(-1).value):
        return False
    try:
        ask, out, n = (ctypes.c_uint32 * 3)(), ctypes.create_string_buffer(1024), ctypes.c_uint32()
        k.DeviceIoControl.argtypes = [ctypes.c_void_p, ctypes.c_uint32,
                                      ctypes.c_void_p, ctypes.c_uint32,
                                      ctypes.c_void_p, ctypes.c_uint32,
                                      ctypes.c_void_p, ctypes.c_void_p]
        if not k.DeviceIoControl(drive, 0x2D1400, ask, 12, out, 1024,
                                 ctypes.byref(n), None):
            return False
        removable, bus = out.raw[10], int.from_bytes(out.raw[28:32], "little")
        return not removable and bus in (3, 8, 10, 11, 17)  # ATA, RAID, SAS, SATA, NVMe
    finally:
        k.CloseHandle(drive)


def _watch(root):
    """Windows says when a file comes, goes or grows below this folder."""
    k = ctypes.windll.kernel32
    k.CreateFileW.restype = ctypes.c_void_p
    k.ReadDirectoryChangesW.argtypes = [
        ctypes.c_void_p, ctypes.c_void_p, ctypes.c_uint32, ctypes.c_int,
        ctypes.c_uint32, ctypes.c_void_p, ctypes.c_void_p, ctypes.c_void_p]
    handle = k.CreateFileW(_longpath(root), 1, 7, None, 3, 0x02000000, None)
    if handle in (None, ctypes.c_void_p(-1).value):
        return
    with _watch_lock:
        if root in _watches:
            k.CloseHandle(ctypes.c_void_p(handle))
            return
        _watches[root] = handle

    def run():
        buf, n = ctypes.create_string_buffer(65536), ctypes.c_uint32()
        while k.ReadDirectoryChangesW(handle, buf, len(buf), True, 0x1 | 0x2 | 0x8,
                                      ctypes.byref(n), None, None):
            _look.set()
        with _watch_lock:       # stopped, or the folder went away
            _watches.pop(root, None)
            k.CloseHandle(ctypes.c_void_p(handle))
    threading.Thread(target=run, daemon=True).start()


def watch_folders():
    """Watch the library folders on built-in drives, and no others."""
    want = set()
    auto = CONFIG.get("auto_scan") or {}
    for key in AUTO_SCAN_KEYS:
        root = normalize_library_path(CONFIG["libraries"].get(key, ""))
        if root and auto.get(key) is not False and os.path.isdir(_longpath(root)):
            want.add(root)
    with _watch_lock:
        k = ctypes.windll.kernel32 if os.name == "nt" else None
        for root, handle in _watches.items():
            if root not in want:
                k.CancelIoEx(ctypes.c_void_p(handle), None)
        new = want - set(_watches)
    for root in new:
        if _inside_this_pc(root):
            _watch(root)


def _changed_section():
    """The first section whose folder is not as it was at the last scan, once
    a copy or download there has finished. None when all is as it was."""
    auto = CONFIG.get("auto_scan") or {}
    for key in AUTO_SCAN_KEYS:
        root = CONFIG["libraries"].get(key, "")
        if not root or auto.get(key) is False:
            continue
        sig = _auto_signature(root)
        if sig is None:             # drive unplugged: the list stays as it is
            _auto_sigs.setdefault(key, None)
            continue
        if sig == _auto_sigs.setdefault(key, sig):
            continue
        for _ in range(40):
            time.sleep(SETTLE)
            now = _auto_signature(root)
            if now == sig:
                break
            sig = now
        if sig is not None and sig != _auto_sigs.get(key):
            return key
    return None


def auto_scan_watcher():
    """Background: when Windows reports a change, or somebody comes back to
    the app, see whether a section with Automatic scan on is different from
    the last scan, and rescan if so. Without a reason it does nothing."""
    while True:
        _look.wait()
        time.sleep(2)           # changes come in bunches
        _look.clear()
        try:
            while _state["scanning"]:
                time.sleep(1)
            if _state["library"] is None:
                continue
            _looked[0] = time.monotonic()
            key = _changed_section()
            if key:
                log("auto-scan: change detected in %s - rescanning" % key)
                do_scan()
            else:
                watch_folders()     # a folder may be back
        except Exception as exc:
            log("auto-scan watcher error: %r" % exc)


def pick_folder():
    """Native folder picker for Settings (desktop window only).
    Returns the picked path or "" when cancelled/unavailable."""
    try:
        win = core._window
        if win is None:
            return ""
        import webview as _wv
        result = {}

        def _ask():
            try:
                picked = win.create_file_dialog(_wv.FOLDER_DIALOG)
                if picked:
                    result["path"] = picked[0]
            except Exception as exc:
                log("folder picker failed: %r" % exc)

        t = threading.Thread(target=_ask, daemon=True)
        t.start()
        t.join(120)
        return result.get("path", "")
    except Exception as exc:
        log("folder picker failed: %r" % exc)
        return ""


def pick_file():
    """Native file picker for Settings -> Emulators (desktop window
    only). Returns the picked path or "" when cancelled/unavailable."""
    try:
        win = core._window
        if win is None:
            return ""
        import webview as _wv
        result = {}

        def _ask():
            try:
                picked = win.create_file_dialog(
                    _wv.OPEN_DIALOG, allow_multiple=False,
                    file_types=("Programs (*.exe)", "All files (*.*)"))
                if picked:
                    result["path"] = picked[0]
            except Exception as exc:
                log("file picker failed: %r" % exc)

        t = threading.Thread(target=_ask, daemon=True)
        t.start()
        t.join(120)
        return result.get("path", "")
    except Exception as exc:
        log("file picker failed: %r" % exc)
        return ""


def do_scan(everywhere=False):
    global _folder_pics
    with _lock:
        if _state["scanning"]:
            return
        _state["scanning"] = True
    started = time.time()
    _folder_pics = {}
    _QuietFolders.everywhere = everywhere
    try:
        libs = CONFIG["libraries"]
        report = {}
        before = _state["library"] or {}

        def _as_before(key, root):
            """What was on a drive that is not there now: its list stays."""
            was = (before.get("scan_report") or {}).get(key) or {}
            if root and was.get("root") == root:
                return copy.deepcopy(before.get(key) or [])
            return []

        def _section(key, fn, root):
            root = normalize_library_path(root)
            try:
                items = fn(root)
                err = None
                if root and not os.path.isdir(_longpath(root)):
                    err = "Folder not found: %s" % root
                    items = _as_before(key, root)
                    if items:
                        err += ". Showing what was there at the last scan."
                report[key] = {"root": root, "count": len(items),
                               "error": err}
                if key == "games" and root and not err:
                    report[key]["notes"] = games_left_notes(len(items))
                return items
            except Exception as exc:
                log("scan section %s failed: %r" % (key, exc))
                report[key] = {"root": root, "count": 0,
                               "error": "Could not read that folder (%s)"
                                        % exc.__class__.__name__}
                items = _as_before(key, root)
                report[key]["count"] = len(items)
                return items

        library = {
            "movies": _section("movies", scan_movies, libs["movies"]),
            "shows": _section("shows", scan_shows, libs["shows"]),
            "games": _section("games", scan_games, libs["games"]),
            "libraries": libs,
            "scanned_at": time.strftime("%Y-%m-%d %H:%M:%S"),
        }
        try:
            _new = scan_new_libraries(libs)
            library.update(_new)
            for _k in NEW_LIB_KEYS:
                _root = normalize_library_path(libs.get(_k, ""))
                _err = None
                if _root and not os.path.isdir(_longpath(_root)):
                    _err = "Folder not found: %s" % _root
                    library[_k] = _new[_k] = _as_before(_k, _root)
                    if _new[_k]:
                        _err += ". Showing what was there at the last scan."
                report[_k] = {"root": _root,
                              "count": len(_new.get(_k, [])),
                              "error": _err}
        except Exception as exc:
            log("new library scan failed: %r" % exc)
            for _k in NEW_LIB_KEYS:
                library.setdefault(_k, [])
                report.setdefault(_k, {"root": libs.get(_k, ""),
                                       "count": 0,
                                       "error": "Scan failed (%s)"
                                                % exc.__class__.__name__})
        library["scan_report"] = report
        with _lock:
            _state["scan_report"] = report
        _folder_pics = None
        annotate_library(library)
        with _lock:
            _state["library"] = library
            _state["scanned_at"] = library["scanned_at"]
        try:
            write_whole(INDEX_PATH, json.dumps(library))
        except Exception:
            pass
        try:
            _sigs = {_ak: _auto_signature(CONFIG["libraries"][_ak])
                     for _ak in AUTO_SCAN_KEYS if CONFIG["libraries"].get(_ak)}
            _auto_sigs.clear()
            _auto_sigs.update(_sigs)
            _looked[0] = time.monotonic()
            watch_folders()
        except Exception:
            pass
        write_status(library)
        log("scan done in %.1fs movies=%d shows=%d games=%d" % (
            time.time() - started, len(library["movies"]),
            len(library["shows"]), len(library["games"])))
        threading.Thread(target=lambda: (fetch_real_posters(), sharpen_real_posters()),
                         daemon=True).start()
        threading.Thread(target=pregenerate_posters, daemon=True).start()
        threading.Thread(target=fetch_game_boxart_bulk, daemon=True).start()
        threading.Thread(target=auto_art_pipeline, daemon=True).start()
        threading.Thread(target=enrich_metadata, daemon=True).start()
        threading.Thread(target=probe_library, daemon=True).start()
    except Exception as exc:
        log("scan error: %r" % exc)
    finally:
        _folder_pics = None
        with _lock:
            _state["scanning"] = False


def write_status(library=None):
    try:
        lib = library or _state["library"] or {}
        animatrix = [s for s in lib.get("shows", []) if "animatrix" in s["title"].lower()]
        star_wars = [m["title"] for m in lib.get("movies", []) if "star wars" in m["title"].lower()]
        status = {
            "app": APP_NAME, "scanned_at": lib.get("scanned_at"),
            "counts": {k: len(lib.get(k, [])) for k in ("movies", "shows", "games") + NEW_LIB_KEYS},
            "episodes_total": sum(len(s.get("episodes", [])) for s in lib.get("shows", [])),
            "animatrix_in_shows": [{"title": s["title"], "episodes": len(s["episodes"])}
                                   for s in animatrix],
            "star_wars_movies": star_wars,
            "collections": lib.get("collections", []),
            "animatrix_in_movies": [m["title"] for m in lib.get("movies", [])
                                    if "animatrix" in m["title"].lower()],
            "movie_versions_total": sum(len(m.get("versions", []))
                                        for m in lib.get("movies", [])),
            "game_systems": lib.get("game_systems", []),
            "emulators": {
                "retroarch": bool(detect_emulators(
                    CONFIG["libraries"]["games"])["retroarch"]),
                "cores": len(detect_emulators(
                    CONFIG["libraries"]["games"])["cores"]),
                "standalone": sorted(detect_emulators(
                    CONFIG["libraries"]["games"])["standalone"]),
            },
            "games_with_emulator": sum(1 for g in lib.get("games", [])
                                       if g.get("emulator")),
            "emulator_mapping": [
                {"system": r["system"], "count": r["count"],
                 "name": r["name"], "exe": r["exe"],
                 "source": r["source"], "exists": r["exists"]}
                for r in emulator_mapping()],
            "show_genres": sorted({g for sh in lib.get("shows", [])
                                   for g in sh.get("genres", [])}),
            "studios_networks": sorted(
                {i.get("studio") for i in lib.get("movies", []) + lib.get("shows", [])}
                | {i.get("network") for i in lib.get("movies", []) + lib.get("shows", [])}
                - {None}),
            "ffmpeg": _state["ffmpeg"],
            "posters_done": _state["posters_done"], "posters_total": _state["posters_total"],
            "real_posters": _state.get("real_posters", 0),
            "poster_total": _state.get("poster_total", 0),
            "poster_fallback": _state.get("poster_fallback", 0),
            "game_boxart": game_boxart_counts(),
            "game_video": game_video_counts(),
            "scan_report": _state.get("scan_report", {}),
            "theme": CONFIG["theme"], "port": CONFIG["port"],
            "version": VERSION, "desktop": True, "pid": os.getpid(),
            "window": CONFIG.get("window"),
            "probed": _state["probed"], "probe_total": _state["probe_total"],
        }
        STATUS_PATH.write_text(json.dumps(status, indent=2), encoding="utf-8")
    except Exception:
        pass


def find_item(item_id_value):
    lib = _state["library"] or {}
    for kind in ("movies", "shows", "games") + NEW_LIB_KEYS:
        for item in lib.get(kind, []):
            if item["id"] == item_id_value or item_id_value in (item.get("ids") or ()):
                return item
    return None
