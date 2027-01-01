"""Pictures of games: boxes, cartridges, screenshots and previews."""
import json
import os
import random
import re
import shutil
import struct
import subprocess
import threading
import time
import unicodedata
import urllib.error
import urllib.request
import urllib.parse
from html import unescape as _html_unescape
from pathlib import Path
from urllib.parse import urlparse, parse_qs, unquote, urlencode

from .core import APP_DIR, CONFIG, POSTER_DIR, _state, log, write_whole
from .library import write_status
from .games import (
    ARCADE_VIDEOS, fetch_arcade, known_system, normalize_system,
    note_gb_kinds, system_info,
)

# parts that load after this one; flexmedia/__init__.py hands these over
LATER = {
    "video": ("find_ffmpeg"),
    "posters": ("_http_json"),
    "artfinder": ("_art_get _is_picture"),
}

# ---- the printed sheet of a game box: EmuVR keeps them in Custom/Boxes/<system>/<game>
_sheets = {"at": 0.0, "map": {}}


def _sheet_key(name):
    name = re.sub(r"\s*[\(\[].*?[\)\]]", "", name)
    m = re.match(r"(.*), (the|a|an)\b(.*)", name, re.I)
    if m:
        name = "%s %s%s" % (m.group(2), m.group(1), m.group(3))
    return re.sub(r"[^a-z0-9]+", "", name.lower().replace("&", "and"))


def box_sheet(item):
    """The scan that fits this game, or None."""
    if time.time() - _sheets["at"] > 600:
        found = {}
        home = Path(CONFIG["libraries"]["games"] or "?").parent / "Custom" / "Boxes"
        try:
            folders = sorted((d for d in os.scandir(home) if d.is_dir()),
                             key=lambda d: ("USA" not in d.name, "(" in d.name, d.name))
        except OSError:
            folders = []
        for d in folders:
            if re.search(r"inlay|DS Box|clamshell", d.name, re.I):
                continue
            system = known_system(d.name) or normalize_system(re.sub(r"\s*\(.*", "", d.name))
            row = found.setdefault(system, {})
            for f in os.scandir(d.path):
                stem, ext = os.path.splitext(f.name)
                if ext.lower() in (".jpg", ".jpeg", ".png", ".webp"):
                    row.setdefault(stem.lower(), f.path)
                    if re.search(r"USA|\(U\)|\(US\)|World|^[^(\[]*$", stem):
                        row.setdefault("=" + _sheet_key(stem), f.path)
        row = found.setdefault("", {})  # the tapes: one scan for each movie
        try:
            for f in os.scandir(home.parent / "Cases" / "Video (VHS)"):
                stem, ext = os.path.splitext(f.name)
                if ext.lower() in (".jpg", ".jpeg", ".png", ".webp"):
                    row.setdefault("=" + _sheet_key(re.sub(r" (19|20)\d\d$", "", stem)), f.path)
        except OSError:
            pass
        _sheets.update(at=time.time(), map=found)
    row = _sheets["map"].get("" if item.get("kind") == "movie" else item.get("system"))
    if not row:
        return None
    stem = str(item.get("rom_stem") or "")
    return row.get(stem.lower()) or row.get("=" + _sheet_key(stem)) or row.get("=" + _sheet_key(item.get("title", "")))


def box_sheet_small(item):
    """The same scan, no larger than a box on screen needs. Kept in posters/boxsheets."""
    src = box_sheet(item)
    if not src or not os.path.isfile(src):
        return None
    home = POSTER_DIR / "boxsheets"
    out = home / (item["id"] + ".webp")
    try:
        if out.is_file() and out.stat().st_mtime >= os.path.getmtime(src):
            return out
        from PIL import Image
        home.mkdir(parents=True, exist_ok=True)
        with Image.open(src) as im:
            im = im.convert("RGB")
            im.thumbnail((1700, 1700), Image.LANCZOS)
            tmp = out.with_suffix(".tmp%d" % threading.get_ident())
            im.save(tmp, "WEBP", quality=86, method=3)
        os.replace(tmp, out)
        return out
    except Exception as exc:
        log("box sheet %s: %r" % (item.get("title"), exc))
        return Path(src)

GAME_POSTER_DIR = POSTER_DIR / "games"
_game_poster_sem = threading.Semaphore(10)
_game_preview_sem = threading.Semaphore(4)
_game_boxart_lock = threading.Lock()
_game_boxart_running = False

# --- Game cover matching v3.1 -------------------------------------------
# Old fetcher guessed exact filenames (15 candidates x 3 folders per game)
# and wrote a 7-day "miss" even on transient network failures, so most
# games were poisoned as missing. Now: download each system's thumbnail
# file listing once (cached), match locally by normalized title with
# region preference + careful fuzzy match, map MAME short names to full
# titles via the libretro MAME DAT, and only remember a miss when the
# index loaded fine and truly has no match.
_thumb_index_cache = {}
_thumb_tree_cache = {}
_thumb_index_lock = threading.Lock()
_mame_titles_cache = None
_ALT_REPOS = {
    "Game Boy Color": ["Nintendo - Game Boy"],
    "Game Boy": ["Nintendo - Game Boy Color"],
    "Arcade": ["FBNeo - Arcade Games"],
    "Sega Genesis": ["Sega - Mega Drive - Genesis"],
    "Nintendo GameCube": ["Nintendo - Wii"],
    "Wii": ["Nintendo - GameCube"],
}

def _plain_title(name):
    # trademark signs go first: later steps would turn them into letters ("TM")
    t = re.sub("[\u2122\u00ae\u00a9\u2120]", " ", name or "")
    t = re.sub(r"\s*[\(\[][^\)\]]*[\)\]]", "", t).strip()
    t = re.sub(r"\.(xiso|iso|zip|7z|chd|rvz|wbfs|nsp|xci)$", "", t, flags=re.I)
    return re.sub(r"\s+", " ", t).strip(" -")

def _norm_title(name):
    t = _plain_title(name).lower()
    t = unicodedata.normalize("NFKD", t)
    t = "".join(c for c in t if not unicodedata.combining(c))
    t = t.replace("&", " and ").replace("'", "").replace("\u2019", "")
    t = re.sub(r"[^a-z0-9]+", " ", t)
    t = re.sub(r"\s+", " ", t).strip()
    if t.endswith(" the"):
        t = "the " + t[:-4]
    # roman numerals for sequels, only as standalone tokens
    roman = {"ii": "2", "iii": "3", "iv": "4", "vi": "6", "vii": "7",
             "viii": "8", "ix": "9", "x": "10"}
    toks = t.split()
    if len(toks) > 1:
        toks = [roman.get(w, w) if i > 0 else w for i, w in enumerate(toks)]
    return " ".join(toks)

def _title_keys(name):
    n = _norm_title(name)
    keys = {n, n.replace(" ", "")}
    if n.startswith("the "):
        keys.add(n[4:])
        keys.add(n[4:].replace(" ", ""))
    no_the = " ".join(w for w in n.split() if w != "the")
    keys.add(no_the)
    keys.add(no_the.replace(" ", ""))
    # subtitle dropped: "Game - Subtitle" also keyed as "Game"
    plain = _plain_title(name)
    if " - " in plain:
        keys.add(_norm_title(plain.split(" - ")[0]))
    if ": " in plain:
        keys.add(_norm_title(plain.split(": ")[0]))
    return {k for k in keys if k}

def _region_score(filename, rom_stem):
    f = filename.lower()
    score = 0
    for tag, pts in (("(usa", 50), ("(world", 45), ("(europe", 35),
                     ("(japan", 25), ("(australia", 20), ("(korea", 15),
                     ("(brazil", 12), ("(asia", 10)):
        if tag in f:
            score = max(score, pts)
    rom = (rom_stem or "").lower()
    if "(e)" in rom or "(europe" in rom:
        if "(europe" in f:
            score += 30
    if "(j)" in rom or "(japan" in rom:
        if "(japan" in f:
            score += 30
    for bad in ("beta", "proto", "demo", "sample", "(unl", "pirate",
                "hack", "homebrew", "aftermarket"):
        if bad in f:
            score -= 60
    return score

def _fetch_thumb_listing(repo, folder):
    """Filenames in one thumbnail folder, cached 7 days.
    Returns (list, ok). ok=False means network failed (do not poison).
    Sources: thumbnails.libretro.com .index file, then GitHub git trees."""
    slug = re.sub(r"[^A-Za-z0-9]+", "_", repo + "_" + folder)
    cache = GAME_POSTER_DIR / ("_index_" + slug + ".json")
    if cache.exists() and time.time() - cache.stat().st_mtime < 7 * 86400:
        try:
            return json.loads(cache.read_text(encoding="utf-8")), True
        except Exception:
            pass
    names = []
    # 1) RetroArch thumbnail server .index (one filename per line)
    try:
        url = ("https://thumbnails.libretro.com/"
               + urllib.parse.quote(repo) + "/" + folder + "/.index")
        req = urllib.request.Request(
            url, headers={"User-Agent": "TommyFlexMedia/3.2 (personal library)"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            text = resp.read().decode("utf-8", "replace")
        names = [ln.strip() for ln in text.splitlines()
                 if ln.strip().lower().endswith(".png")]
    except Exception as exc:
        log("thumb .index %s/%s failed: %r" % (repo, folder, exc))
    # 2) the same server's folder page
    if not names:
        try:
            req = urllib.request.Request(
                "https://thumbnails.libretro.com/" + urllib.parse.quote(repo)
                + "/" + folder + "/", headers={"User-Agent": "FlexMedia/1.8"})
            with urllib.request.urlopen(req, timeout=60) as resp:
                text = resp.read().decode("utf-8", "replace")
            names = [urllib.parse.unquote(_html_unescape(h)) for h in
                     re.findall(r'href="([^"/]+\.png)"', text, re.I)]
        except Exception as exc:
            log("thumb page %s/%s failed: %r" % (repo, folder, exc))
    # 3) GitHub git trees API (few lookups allowed per hour)
    if not names:
        try:
            data = _thumb_tree_cache.get(repo)
            if data is None:
                repo_slug = repo.replace(" - ", "_-_").replace(" ", "_")
                url = ("https://api.github.com/repos/libretro-thumbnails/"
                       + urllib.parse.quote(repo_slug)
                       + "/git/trees/master?recursive=1")
                req = urllib.request.Request(
                    url, headers={"User-Agent": "TommyFlexMedia/3.2",
                                  "Accept": "application/vnd.github+json"})
                with urllib.request.urlopen(req, timeout=60) as resp:
                    data = json.loads(resp.read().decode("utf-8", "replace"))
                _thumb_tree_cache[repo] = data
            prefix = folder + "/"
            names = [x["path"][len(prefix):] for x in data.get("tree", [])
                     if x.get("path", "").startswith(prefix)
                     and x["path"].lower().endswith(".png")
                     and "/" not in x["path"][len(prefix):]]
            if data.get("truncated"):
                log("thumb tree %s truncated, %d in %s"
                    % (repo, len(names), folder))
        except Exception as exc:
            log("thumb tree %s/%s failed: %r" % (repo, folder, exc))
    if names:
        names = sorted(set(names))
        GAME_POSTER_DIR.mkdir(parents=True, exist_ok=True)
        cache.write_text(json.dumps(names), encoding="utf-8")
        log("thumb index %s/%s: %d files" % (repo, folder, len(names)))
        return names, True
    if cache.exists():
        try:
            return json.loads(cache.read_text(encoding="utf-8")), True
        except Exception:
            pass
    return [], False

def _thumb_index(repo, folder):
    key = (repo, folder)
    with _thumb_index_lock:
        if key in _thumb_index_cache:
            return _thumb_index_cache[key]
        return _build_thumb_index(repo, folder)

def _build_thumb_index(repo, folder):
    key = (repo, folder)
    names, ok = _fetch_thumb_listing(repo, folder)
    by_key = {}
    exact = {}
    for name in names:
        stem = name[:-4]
        exact.setdefault(stem.lower(), []).append(name)
        for k in _title_keys(stem):
            by_key.setdefault(k, []).append(name)
    idx = {"names": names, "ok": ok, "by_key": by_key, "exact": exact}
    _thumb_index_cache[key] = idx
    return idx

_mame_lock = threading.Lock()
def _mame_titles():
    """MAME short rom name -> full title, from libretro-database DAT."""
    global _mame_titles_cache
    if _mame_titles_cache is not None:
        return _mame_titles_cache
    with _mame_lock:
        if _mame_titles_cache is not None:
            return _mame_titles_cache
        return _load_mame_titles()

def _load_mame_titles():
    global _mame_titles_cache
    cache = GAME_POSTER_DIR / "_mame_titles.json"
    titles = {}
    if cache.exists() and time.time() - cache.stat().st_mtime < 30 * 86400:
        try:
            titles = json.loads(cache.read_text(encoding="utf-8"))
        except Exception:
            titles = {}
    if not titles:
        text = ""
        for url in (
            "https://raw.githubusercontent.com/libretro/libretro-database"
            "/master/metadat/mame-split/MAME%202015.dat",
            "https://raw.githubusercontent.com/libretro/libretro-database"
            "/master/metadat/mame-nonmerged/MAME%202000.dat",
            "https://raw.githubusercontent.com/libretro/libretro-database"
            "/master/dat/MAME.dat",
        ):
            try:
                req = urllib.request.Request(
                    url, headers={"User-Agent": "TommyFlexMedia/3.2"})
                with urllib.request.urlopen(req, timeout=60) as resp:
                    text = resp.read().decode("utf-8", "replace")
                if text:
                    break
            except Exception as exc:
                log("mame dat %s failed: %r" % (url, exc))
        try:
            if not text:
                raise ValueError("no MAME DAT downloaded")
            for m in re.finditer(
                    r'game \(\s*name "([^"]+)"[^)]*?rom \( name "?([A-Za-z0-9_\-]+)\.zip',
                    text, flags=re.S):
                titles.setdefault(m.group(2).lower(), m.group(1))
            if titles:
                GAME_POSTER_DIR.mkdir(parents=True, exist_ok=True)
                cache.write_text(json.dumps(titles), encoding="utf-8")
                log("mame titles: %d mapped" % len(titles))
        except Exception as exc:
            log("mame titles fetch failed: %r" % exc)
            if cache.exists():
                try:
                    titles = json.loads(cache.read_text(encoding="utf-8"))
                except Exception:
                    titles = {}
    _mame_titles_cache = titles
    return titles

def _match_thumb(item, folder):
    """Best (repo, filename, index_ok) for a game in one thumb folder."""
    repo, _c, _s = system_info(item.get("system", ""))
    if not repo:
        return None, None, True
    repos = [repo] + [r for r in _ALT_REPOS.get(item.get("system", ""), [])
                      if r != repo]
    rom = item.get("rom_stem") or item.get("title") or ""
    search_names = [rom, item.get("title") or ""]
    if item.get("system") == "Arcade":
        full = _mame_titles().get(rom.strip().lower())
        if full:
            search_names.insert(0, full)
    keys = set()
    for n in search_names:
        keys |= _title_keys(n)
    want_nums = set(re.findall(r"\d+", _norm_title(search_names[0])))
    index_ok = True
    best = None  # (score, repo, filename)
    for r in repos:
        idx = _thumb_index(r, folder)
        if not idx["ok"]:
            index_ok = False
            continue
        cands = {}
        for n in search_names:
            for fn in idx["exact"].get(
                    n.replace("&", "_").strip().lower(), []):
                cands[fn] = 1000
        for k in keys:
            for fn in idx["by_key"].get(k, []):
                # subtitle-dropped keys are weaker evidence
                weak = k in (_norm_title(_plain_title(search_names[0])
                                         .split(" - ")[0]),
                             _norm_title(_plain_title(search_names[0])
                                         .split(": ")[0]))
                base = 700 if weak and k != _norm_title(search_names[0]) else 900
                cands[fn] = max(cands.get(fn, 0), base)
        if not cands:
            # careful fuzzy: shared first token, numbers must match
            want = _norm_title(search_names[0])
            want_toks = set(want.split())
            if len(want_toks) >= 2:
                import difflib
                for fn in idx["names"]:
                    got = _norm_title(fn[:-4])
                    got_toks = set(got.split())
                    if not got_toks or not (want_toks & got_toks):
                        continue
                    if set(re.findall(r"\d+", got)) != want_nums:
                        continue
                    jac = len(want_toks & got_toks) / max(
                        1, len(want_toks | got_toks))
                    if jac < 0.75:
                        continue
                    ratio = difflib.SequenceMatcher(None, want, got).ratio()
                    if ratio >= 0.90:
                        cands[fn] = int(600 * ratio)
        for fn, base in cands.items():
            if set(re.findall(r"\d+", _norm_title(fn[:-4]))) != want_nums \
                    and base < 1000:
                # sequel-number mismatch: only exact rom name may pass
                if _norm_title(fn[:-4]) != _norm_title(search_names[0]):
                    continue
            score = base + _region_score(fn, rom)
            if r != repo:
                score -= 40
            if best is None or score > best[0]:
                best = (score, r, fn)
        if best and best[0] >= 950:
            break
    if best:
        return best[1], best[2], index_ok
    return None, None, index_ok

def _download_thumb(repo, folder, filename, out):
    urls = [
        "https://thumbnails.libretro.com/" + urllib.parse.quote(repo)
        + "/" + folder + "/" + urllib.parse.quote(filename),
        "https://raw.githubusercontent.com/libretro-thumbnails/"
        + urllib.parse.quote(repo.replace(" - ", "_-_").replace(" ", "_"))
        + "/master/" + folder + "/" + urllib.parse.quote(filename),
    ]
    for url in urls:
        try:
            req = urllib.request.Request(
                url, headers={"User-Agent":
                              "TommyFlexMedia/3.1 (personal library)"})
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = resp.read()
            if len(data) > 3000:
                GAME_POSTER_DIR.mkdir(parents=True, exist_ok=True)
                out.write_bytes(data)
                return True
        except Exception:
            continue
    return False

SWITCH_TITLES = "https://www.gametdb.com/switchtdb.txt?LANG=EN"
SWITCH_COVER = "https://art.gametdb.com/switch/%s/%s/%s.jpg"
_switch_lock = threading.Lock()
_switch_list = {}


def _switch_key(name):
    t = unicodedata.normalize("NFKD", name or "").encode("ascii", "ignore")
    t = re.sub(r"['`]", "", t.decode().lower().replace("&", "and"))
    return re.sub(r"[^a-z0-9]", "", re.sub(r"\bthe\b", " ", t))


def _switch_titles():
    """{title key: [GameTDB ids]}, kept on disk for a month."""
    with _switch_lock:
        if _switch_list:
            return _switch_list
        keep = POSTER_DIR / "switch-titles.txt"
        text = ""
        if keep.is_file() and time.time() - keep.stat().st_mtime < 30 * 86400:
            text = keep.read_text(encoding="utf-8", errors="replace")
        elif time.time() - _state.get("switch_titles_failed", 0) > 600:
            try:
                text = _art_get(SWITCH_TITLES, 40, 2).decode("utf-8", "replace")
                if text.count(" = ") < 1000:
                    raise ValueError("not a title list")
                POSTER_DIR.mkdir(parents=True, exist_ok=True)
                keep.write_text(text, encoding="utf-8")
            except Exception as exc:
                log("switch titles: %r" % exc)
                _state["switch_titles_failed"] = time.time()
                text = keep.read_text(encoding="utf-8", errors="replace") \
                    if keep.is_file() else ""
        short = {}
        for line in text.splitlines()[1:]:
            tid, _, name = line.partition(" = ")
            if not re.match(r"[A-Z0-9]{5}$", tid):
                continue
            _switch_list.setdefault(_switch_key(name), []).append(tid)
            head, colon, _ = name.partition(":")
            if colon:
                short.setdefault(_switch_key(head), []).append((len(name), tid, name))
        # "Marvel Ultimate Alliance 3" also finds "...3: The Black Order", but
        # only when every longer title is that same game.
        for key, hits in short.items():
            hits.sort()
            if len(key) > 7 and key not in _switch_list and all(
                    _switch_key(h[2]).startswith(_switch_key(hits[0][2]))
                    for h in hits):
                _switch_list[key] = [hits[0][1]]
        return _switch_list


def switch_cover(item, out):
    """The complete front of a Switch case; every one is the same shape."""
    ids = _switch_titles().get(_switch_key(
        _plain_title(item.get("title") or item.get("rom_stem"))), [])
    for tid in ids[:3]:
        for region in ("US", "EN", "JA"):
            for size in ("coverHQ", "coverM"):
                try:
                    data = _art_get(SWITCH_COVER % (size, region, tid), 40, 2)
                except urllib.error.HTTPError:
                    continue
                except Exception:
                    return False
                if _is_picture(data) and save_case_cover(data, out):
                    return True
    return False


def switch_sleeve(item):
    """Back cover and spine, cut from the sleeve (back, spine, front in one
    picture). Games sold only online have none; asked again after a month."""
    back = POSTER_DIR / "jewel" / (item["id"] + "-back.jpg")
    spine = POSTER_DIR / "jewel" / (item["id"] + "-spine.jpg")
    miss = POSTER_DIR / "jewel" / (item["id"] + ".nosleeve")
    if item.get("system") != "Nintendo Switch" or back.is_file() \
            or miss.exists() and time.time() - miss.stat().st_mtime < 30 * 86400:
        return False
    ffmpeg = find_ffmpeg()
    titles = _switch_titles()
    if not ffmpeg or not titles:
        return False
    back.parent.mkdir(parents=True, exist_ok=True)
    whole = back.with_name(item["id"] + "-sleeve.tmp")
    try:
        for tid in titles.get(_switch_key(_plain_title(
                item.get("title") or item.get("rom_stem"))), [])[:3]:
            for region in ("US", "EN", "JA"):
                for size in ("coverfullM", "coverfullHQ"):
                    try:
                        data = _art_get(SWITCH_COVER % (size, region, tid), 40, 2)
                    except urllib.error.HTTPError:
                        continue
                    if not _is_picture(data):
                        continue
                    whole.write_bytes(data)
                    wh = _image_size(whole)
                    if not wh or not wh[1] or abs(wh[0] / wh[1] - 1.3) > .03:
                        continue
                    subprocess.run(
                        [ffmpeg, "-y", "-v", "error", "-i", str(whole),
                         "-filter_complex", "[0]split[a][b];"
                         "[a]crop=iw*.4751:ih:0:0[x];"
                         "[b]crop=iw*.0497:ih:iw*.4751:0[y]",
                         "-map", "[x]", "-q:v", "3", "-f", "image2", str(back),
                         "-map", "[y]", "-q:v", "3", "-f", "image2", str(spine)],
                        timeout=60, stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                    if back.is_file() and spine.is_file():
                        return True
        miss.write_text("", encoding="utf-8")
    except Exception as exc:
        log("switch sleeve: %r" % exc)
    finally:
        try:
            whole.unlink()
        except OSError:
            pass
    return False


def save_case_cover(data, out):
    """Keep a sharp but small copy (the originals are over 1 MB each)."""
    out.parent.mkdir(parents=True, exist_ok=True)
    big, small = (out.with_name(out.stem + e) for e in (".big.tmp", ".small.jpg"))
    ffmpeg = find_ffmpeg()
    try:
        big.write_bytes(data)
        if ffmpeg:
            subprocess.run([ffmpeg, "-y", "-v", "error", "-i", str(big), "-vf",
                            "scale='min(700,iw)':-2:flags=lanczos", "-frames:v",
                            "1", "-q:v", "2", str(small)], timeout=60,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        (small if small.is_file() and small.stat().st_size > 3000
         else big).replace(out)
        return True
    except Exception as exc:
        log("switch cover: %r" % exc)
        return False
    finally:
        for p in (big, small):
            try:
                p.unlink()
            except OSError:
                pass


PICKS_PATH = APP_DIR / "picked-art.json"
_picks_lock = threading.Lock()


def picked_covers():
    """The games whose cover was chosen by hand: {id: when}."""
    try:
        return dict(json.loads(PICKS_PATH.read_text(encoding="utf-8")))
    except Exception:
        return {}


def note_pick(gid):
    with _picks_lock:
        picks = picked_covers()
        picks[gid] = int(time.time())
        write_whole(PICKS_PATH, json.dumps(picks))


def _switch_cover_cut(g):
    """A saved Switch cover that is not the shape of a Switch case. Pictures
    someone picked themselves are left alone, and it is asked once a month."""
    p = GAME_POSTER_DIR / (g["id"] + ".png")
    tried = GAME_POSTER_DIR / (g["id"] + ".swtry")
    if g.get("system") != "Nintendo Switch" or not p.is_file() \
            or (GAME_POSTER_DIR / (g["id"] + ".png.old")).exists() \
            or g["id"] in picked_covers() \
            or tried.exists() and time.time() - tried.stat().st_mtime < 30 * 86400:
        return False
    size = _image_size(p)
    return bool(size and size[1] and abs(size[0] / size[1] - .618) > .012)


def game_boxart(item):
    """Real box art from libretro-thumbnails, cached; None if unavailable."""
    # Cached art wins even for systems with no libretro repo (Switch,
    # Switch 2): covers fetched from other sources live in the same cache.
    out = GAME_POSTER_DIR / (item["id"] + ".png")
    if out.exists() and out.stat().st_size > 3000:
        return out
    repo, _cores, _sa = system_info(item.get("system", ""))
    if not repo or not item.get("rom_stem"):
        return None
    miss = GAME_POSTER_DIR / (item["id"] + ".miss4")
    if miss.exists() and time.time() - miss.stat().st_mtime < 7 * 86400:
        return None
    with _game_poster_sem:
        if out.exists() and out.stat().st_size > 3000:
            return out
        if item.get("system") == "Nintendo Switch" and switch_cover(item, out):
            switch_sleeve(item)
            return out
        index_ok = True
        # Real box art first; title screen / snap only if no box exists.
        for folder in ("Named_Boxarts", "Named_Titles", "Named_Snaps"):
            r, fn, ok = _match_thumb(item, folder)
            index_ok = index_ok and ok
            if fn and _download_thumb(r, folder, fn, out):
                return out
            if fn:
                index_ok = False  # matched but download failed: retry later
        if item.get("system") == "Arcade" and not _mame_titles():
            index_ok = False  # no name list yet, so this proves nothing
        if index_ok:
            try:
                GAME_POSTER_DIR.mkdir(parents=True, exist_ok=True)
                miss.write_text(str(int(time.time())), encoding="utf-8")
            except Exception:
                pass
    return None

def _thumb_candidates(item):
    """libretro-thumbnails base URL + name candidates for a game."""
    repo, _cores, _sa = system_info(item.get("system", ""))
    if not repo or not item.get("rom_stem"):
        return None, []
    name = item["rom_stem"].replace("&", "_")
    repo_slug = repo.replace(" - ", "_-_").replace(" ", "_")
    base = ("https://raw.githubusercontent.com/libretro-thumbnails/"
            + urllib.parse.quote(repo_slug) + "/master/")
    plain = re.sub(r"\s*[\(\[][^\]\)]*[\)\]]", "", name).strip()
    plain = re.sub(r"\s+", " ", plain)
    titles = [plain]
    if plain.lower().startswith("the "):
        titles.append(plain[4:] + ", The")
    elif plain.lower().endswith(", the"):
        titles.append("The " + plain[:-5])
    if " - " in plain:
        titles.append(plain.replace(" - ", ": "))
    if ": " in plain:
        titles.append(plain.replace(": ", " - "))
    candidates = [name]
    for t in titles:
        candidates += [t + suffix for suffix in
                       (" (USA)", " (USA, Europe)", " (World)",
                        " (Europe)", " (Japan)", " (Europe, USA)",
                        " (USA, Japan)", "")]
    seen = set()
    candidates = [c for c in candidates
                  if c and not (c in seen or seen.add(c))]
    return base, candidates


def game_preview_image(item, kind):
    """Gameplay snap / title screen from libretro-thumbnails
    (Named_Snaps / Named_Titles are stills, not video), cached.
    Returns path or None."""
    folder = {"snap": "Named_Snaps", "title": "Named_Titles",
              "logo": "Named_Logos"}.get(kind)
    if not folder:
        return None
    out = GAME_POSTER_DIR / (item["id"] + "-" + kind + ".png")
    if out.exists() and out.stat().st_size > 3000:
        return out
    miss = GAME_POSTER_DIR / (item["id"] + "-" + kind + ".miss3")
    if miss.exists() and time.time() - miss.stat().st_mtime < 7 * 86400:
        return None
    with _game_preview_sem:
        if out.exists() and out.stat().st_size > 3000:
            return out
        r, fn, ok = _match_thumb(item, folder)
        if fn and _download_thumb(r, folder, fn, out):
            log("game preview %s %s cached" % (kind, item.get("title")))
            return out
        if ok and not fn:
            try:
                GAME_POSTER_DIR.mkdir(parents=True, exist_ok=True)
                miss.write_text(str(int(time.time())), encoding="utf-8")
            except Exception:
                pass
    return None


# --- Real game video previews (archive.org Video Snaps) ----------------
# EmuMovies-style video snaps mirrored on archive.org, one collection per
# system, files named No-Intro/Redump style. ScreenScraper/EmuMovies
# proper need accounts/dev credentials; archive.org is free and direct.
# Videos download on first hover/detail into a local cache and loop
# muted; screenshot previews remain only as fallback.
GAME_VIDEO_DIR = POSTER_DIR / "game-videos"
_game_video_sem = threading.Semaphore(2)
_archive_meta_cache = {}
_archive_lock = threading.Lock()
_ARCHIVE_KNOWN = {
    "Sega Genesis": ["SegaGenesisVideoSnaps", "genesissnaps"],
    "Super Nintendo": ["NintendoSuperNintendoEntertainmentSystemVideosSnaps"],
    "Nintendo 64": ["Nintendo64-HyperSpinVideos"],
    "Sega Dreamcast": ["SegaDreamcastVideoSnaps", "sega-dreamcast-video-snaps"],
    "Game Boy Color": ["gbcsnaps"],
    "Wii": ["nintendo-wii-video-snaps"],
}

def _archive_candidates(system):
    known = list(_ARCHIVE_KNOWN.get(system, []))
    compact = re.sub(r"[^A-Za-z0-9]", "", system)
    guesses = [compact + "VideoSnaps", compact + "VideosSnaps",
               compact + "VideoSnap"]
    # manufacturer-prefixed variants
    for prefix in ("Nintendo", "Sega", "Sony", "Microsoft"):
        if not compact.startswith(prefix):
            guesses.append(prefix + compact + "VideoSnaps")
    out = []
    for c in known + guesses:
        if c not in out:
            out.append(c)
    return out

def _archive_files(identifier):
    """(mp4 filenames, ok) for an archive.org item, cached 7 days."""
    with _archive_lock:
        if identifier in _archive_meta_cache:
            return _archive_meta_cache[identifier]
    cache = GAME_VIDEO_DIR / ("_meta_" + identifier + ".json")
    names = None
    if cache.exists() and time.time() - cache.stat().st_mtime < 7 * 86400:
        try:
            names = json.loads(cache.read_text(encoding="utf-8"))
        except Exception:
            names = None
    ok = True
    if names is None:
        url = "https://archive.org/metadata/" + urllib.parse.quote(identifier)
        try:
            req = urllib.request.Request(
                url, headers={"User-Agent":
                              "TommyFlexMedia/3.2 (personal library)"})
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = json.loads(resp.read().decode("utf-8", "replace"))
            names = [f.get("name", "") for f in data.get("files", [])
                     if f.get("name", "").lower().endswith(".mp4")
                     and "/" not in f.get("name", "")]
            GAME_VIDEO_DIR.mkdir(parents=True, exist_ok=True)
            cache.write_text(json.dumps(names), encoding="utf-8")
            if names:
                log("archive video index %s: %d mp4" % (identifier,
                                                         len(names)))
        except Exception as exc:
            log("archive metadata %s failed: %r" % (identifier, exc))
            names, ok = [], False
            if cache.exists():
                try:
                    names = json.loads(cache.read_text(encoding="utf-8"))
                    ok = True
                except Exception:
                    pass
    result = (names or [], ok)
    with _archive_lock:
        _archive_meta_cache[identifier] = result
    return result

def _discover_archive(system):
    """Identifiers for a system that actually hold many mp4 snaps."""
    cache = GAME_VIDEO_DIR / "_discovery.json"
    found = {}
    if cache.exists():
        try:
            found = json.loads(cache.read_text(encoding="utf-8"))
        except Exception:
            found = {}
    if system in found:
        return found[system]
    hits = []
    for ident in _archive_candidates(system):
        names, ok = _archive_files(ident)
        if ok and len(names) >= 20:
            hits.append(ident)
            if len(hits) >= 2:
                break
    if not hits:
        # archive.org advancedsearch fallback
        q = urllib.parse.urlencode({
            "q": 'title:("%s" AND "video snaps")' % system,
            "fl[]": "identifier", "rows": "10", "output": "json"})
        try:
            req = urllib.request.Request(
                "https://archive.org/advancedsearch.php?" + q,
                headers={"User-Agent": "TommyFlexMedia/3.2"})
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = json.loads(resp.read().decode("utf-8", "replace"))
            for doc in data.get("response", {}).get("docs", []):
                ident = doc.get("identifier")
                if not ident:
                    continue
                names, ok = _archive_files(ident)
                if ok and len(names) >= 20:
                    hits.append(ident)
                    if len(hits) >= 2:
                        break
        except Exception as exc:
            log("archive discovery %s failed: %r" % (system, exc))
    found[system] = hits
    try:
        GAME_VIDEO_DIR.mkdir(parents=True, exist_ok=True)
        cache.write_text(json.dumps(found), encoding="utf-8")
    except Exception:
        pass
    log("archive video collections %s: %s" % (system, hits))
    return hits

def game_video(item):
    """Cached real gameplay video snap for a game, or None."""
    out = GAME_VIDEO_DIR / (item["id"] + ".mp4")
    if out.exists() and out.stat().st_size > 100000:
        return out
    arcade = item.get("system") == "Arcade"
    miss = GAME_VIDEO_DIR / (item["id"] + (".amiss" if arcade else ".miss"))
    if miss.exists() and time.time() - miss.stat().st_mtime < 7 * 86400:
        return None
    system = item.get("system", "")
    rom = item.get("rom_stem") or item.get("title") or ""
    search_names = [rom, item.get("title") or ""]
    if system == "Arcade":
        full = _mame_titles().get(rom.strip().lower())
        if full:
            search_names.insert(0, full)
    keys = set()
    for n in search_names:
        keys |= _title_keys(n)
    want_nums = set(re.findall(r"\d+", _norm_title(search_names[0])))
    best = None  # (score, identifier, filename)
    any_index = False
    for ident in (ARCADE_VIDEOS if system == "Arcade"
                  else _discover_archive(system)):
        names, ok = _archive_files(ident)
        if not ok or not names:
            continue
        any_index = True
        for fn in names:
            stem = re.sub(r"(\.ia)?\.mp4$", "", fn, flags=re.I)
            if stem.lower() == rom.strip().lower():
                score = 1000
            elif _title_keys(stem) & keys:
                if set(re.findall(r"\d+", _norm_title(stem))) != want_nums \
                        and _norm_title(stem) != _norm_title(search_names[0]):
                    continue
                score = 900
            else:
                continue
            score += _region_score(fn, rom)
            if fn.lower().endswith(".ia.mp4"):
                score -= 5
            if best is None or score > best[0]:
                best = (score, ident, fn)
    if not best:
        if any_index:
            try:
                GAME_VIDEO_DIR.mkdir(parents=True, exist_ok=True)
                miss.write_text(str(int(time.time())), encoding="utf-8")
            except Exception:
                pass
        return None
    _score, ident, fn = best
    url = ("https://archive.org/download/" + urllib.parse.quote(ident)
           + "/" + urllib.parse.quote(fn))
    with _game_video_sem:
        if out.exists() and out.stat().st_size > 100000:
            return out
        try:
            req = urllib.request.Request(
                url, headers={"User-Agent":
                              "TommyFlexMedia/3.2 (personal library)"})
            GAME_VIDEO_DIR.mkdir(parents=True, exist_ok=True)
            tmp = out.with_suffix(".tmp.mp4")
            total = 0
            with urllib.request.urlopen(req, timeout=120) as resp, \
                    open(tmp, "wb") as fh:
                while True:
                    chunk = resp.read(262144)
                    if not chunk:
                        break
                    total += len(chunk)
                    if total > 40 * 1024 * 1024:
                        raise ValueError("video snap too large")
                    fh.write(chunk)
            if total > 100000:
                tmp.replace(out)
                log("game video cached %s <- %s/%s (%d bytes)"
                    % (item.get("title"), ident, fn, total))
                return out
            tmp.unlink(missing_ok=True)
        except Exception as exc:
            log("game video download %s failed: %r" % (item.get("title"), exc))
    return None

def _folder_sizes(folder):
    """{file name: size} for one folder, from a single listing."""
    try:
        with os.scandir(folder) as entries:
            return {e.name: e.stat().st_size for e in entries if e.is_file()}
    except Exception:
        return {}


def reel_games(skip=(), count=8):
    """Games for the top of the Games page: another random handful on every
    visit, each from a different system, those with a gameplay clip first."""
    import random
    found = {}
    try:
        found = json.loads((GAME_VIDEO_DIR / "_discovery.json")
                           .read_text(encoding="utf-8"))
    except Exception:
        pass
    here = _folder_sizes(GAME_VIDEO_DIR)
    skip, systems = set(skip), {}
    for g in (_state.get("library") or {}).get("games", []):
        systems.setdefault(g.get("system", ""), []).append(g)
    ready, later = [], []
    for system, games in systems.items():
        fresh = [g for g in games if g["id"] not in skip] or games
        got = [g for g in fresh if here.get(g["id"] + ".mp4", 0) > 100000]
        rest = [g for g in fresh if g["id"] + ".miss" not in here
                and g["id"] + ".amiss" not in here]
        # a clip that is not here yet is fetched when its turn comes
        fetch = system == "Arcade" or found.get(system, True)
        if got and (len(got) > 12 or not fetch or random.random() < .6):
            ready.append(random.choice(got)["id"])
        elif fetch and rest:
            later.append(random.choice(rest)["id"])
    random.shuffle(ready)
    random.shuffle(later)
    out = (ready[:5] + later + ready[5:])[:count]
    if not out:
        every = [g["id"] for games in systems.values() for g in games]
        out = random.sample(every, min(count, len(every)))
    return out


def game_video_counts():
    lib = _state.get("library") or {}
    games = lib.get("games", [])
    sizes = _folder_sizes(GAME_VIDEO_DIR)
    cached = sum(1 for g in games
                 if sizes.get(g["id"] + ".mp4", 0) > 100000)
    return {"video_cached": cached}

def game_preview_images(item):
    """Ordered preview stills for hover/detail: gameplay snap first,
    then title screen, then box art as animated fallback."""
    images = []
    for kind, label in (("snap", "Gameplay"), ("title", "Title screen")):
        if game_preview_image(item, kind):
            images.append({"kind": kind, "label": label,
                           "url": "/gameimg/%s/%s" % (item["id"], kind)})
    cached_box = GAME_POSTER_DIR / (item["id"] + ".png")
    if (cached_box.exists() and cached_box.stat().st_size > 3000) \
            or item.get("local_poster"):
        images.append({"kind": "box", "label": "Box art",
                       "url": "/poster/" + item["id"]})
    return images


GAME_INFO_DIR = POSTER_DIR / "game-info3"
_game_info_sem = threading.Semaphore(3)

def _fmt_size(n):
    try:
        n = float(n or 0)
    except Exception:
        return ""
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024 or unit == "GB":
            return ("%.0f %s" % (n, unit)) if unit in ("B", "KB") else ("%.1f %s" % (n, unit))
        n /= 1024
    return ""

def _rom_tags(item):
    stem = item.get("rom_stem") or ""
    tags = re.findall(r"\(([^)]*)\)|\[([^\]]*)\]", stem)
    flat = [a or b for a, b in tags]
    regions = []
    langs = []
    extras = []
    region_words = ("USA", "Europe", "Japan", "World", "Australia", "Korea",
                    "Brazil", "Asia", "Canada", "France", "Germany", "Spain",
                    "Italy", "Netherlands", "Sweden", "China", "Taiwan")
    for t in flat:
        parts = [x.strip() for x in t.split(",")]
        if any(x in region_words for x in parts):
            regions += [x for x in parts if x in region_words]
        elif re.fullmatch(r"(En|Fr|De|Es|It|Ja|Ko|Zh|Pt|Nl|Sv|Da|Fi|No|Pl|Ru)(,(En|Fr|De|Es|It|Ja|Ko|Zh|Pt|Nl|Sv|Da|Fi|No|Pl|Ru))*", t):
            langs += parts
        elif re.search(r"\b(Rev|Beta|Proto|Demo|Sample|Unl|Hack|Homebrew|v\d)", t, re.I):
            extras.append(t)
    return regions, langs, extras

def _wiki_game_info(item):
    """Wikipedia summary for a game, title-checked. Cached by caller."""
    title = item.get("title") or ""
    system = item.get("system") or ""
    queries = ["%s %s video game" % (title, system), "%s video game" % title, title]
    seen = set()
    for q in queries:
        if q in seen:
            continue
        seen.add(q)
        params = urlencode({
            "action": "query", "format": "json", "generator": "search",
            "gsrsearch": q, "gsrlimit": "6", "prop": "extracts|info|pageprops",
            "exintro": "1", "explaintext": "1", "exchars": "1400",
            "inprop": "url", "redirects": "1"})
        try:
            data = _http_json("https://en.wikipedia.org/w/api.php?" + params, timeout=20)
        except Exception as exc:
            log("game info wiki search failed %s: %r" % (title, exc))
            return None
        pages = list((data.get("query", {}).get("pages", {}) or {}).values())
        pages.sort(key=lambda pg: pg.get("index", 99))
        for pg in pages:
            ptitle = pg.get("title") or ""
            extract = re.sub(r"\s+", " ", pg.get("extract") or "").strip()
            if not extract or len(extract) < 80:
                continue
            first = re.split(r"(?<=[.!?])\s+", extract)[0].lower()
            # Must actually BE a game: "X is a 1992 platform game...",
            # not a film/book "based on the video game franchise".
            if not re.search(r"\b(?:is|was) an? [^.]{0,90}?\b(?:video game|arcade game|computer game|platform game|role-playing game|action game|puzzle game|racing game|sports game|fighting game|shooting game|strategy game|adventure game|simulation game|board game)\b", first):
                continue
            core = re.sub(r"\s*\([^)]*\)\s*$", "", ptitle).strip()
            nt, nc = _norm_title(title), _norm_title(core)
            if not (nt == nc or nt.startswith(nc + " ") or nc.startswith(nt + " ")
                    or _title_keys(title) & _title_keys(core) and
                    abs(len(nt.split()) - len(nc.split())) <= 2):
                continue
            year = None
            m = re.search(r"\((\d{4}) (?:video|arcade) game\)", ptitle)
            if not m:
                m = re.search(r"(?:first )?(?:released|published|launched)[^.]{0,90}?\b(19\d\d|20[0-3]\d)\b", extract, re.I)
            if not m:
                m = re.search(r"\b(?:is|was) a (19\d\d|20[0-3]\d)\b[^.]{0,60}?(?:video|arcade) game", extract, re.I)
            if m:
                year = int(m.group(1))
            # Trim to about three sentences for the About panel.
            sents = re.split(r"(?<=[.!?])\s+(?=[A-Z0-9])", extract)
            about = " ".join(sents[:3]).strip()
            if len(about) > 900:
                about = about[:900].rsplit(" ", 1)[0] + "…"
            return {"about": about, "year": year, "wiki_title": ptitle,
                    "wiki_url": pg.get("fullurl") or
                    ("https://en.wikipedia.org/wiki/" + urllib.parse.quote(ptitle.replace(" ", "_")))}
    return None

def game_info(item):
    """About / release / facts / screenshots for the game detail page.
    No file path: the user asked for game information instead."""
    regions, langs, extras = _rom_tags(item)
    facts = []
    def fact(label, value):
        if value:
            facts.append({"label": label, "value": str(value)})
    info = {"ok": True, "title": item.get("title"), "about": "",
            "year": item.get("year"), "wiki_url": "", "facts": facts,
            "images": game_preview_images(item)}
    cache = GAME_INFO_DIR / (item["id"] + ".json")
    wiki = None
    if cache.exists() and time.time() - cache.stat().st_mtime < 30 * 86400:
        try:
            wiki = json.loads(cache.read_text(encoding="utf-8"))
        except Exception:
            wiki = None
    if wiki is None:
        with _game_info_sem:
            wiki = _wiki_game_info(item) or {}
            try:
                GAME_INFO_DIR.mkdir(parents=True, exist_ok=True)
                cache.write_text(json.dumps(wiki), encoding="utf-8")
            except Exception:
                pass
    if wiki:
        info["about"] = wiki.get("about") or ""
        info["wiki_url"] = wiki.get("wiki_url") or ""
        if wiki.get("year"):
            info["year"] = wiki["year"]
    if not info["about"]:
        bits = ["%s for %s." % (item.get("title") or "This game",
                                item.get("system") or "this system")]
        if regions:
            bits.append("%s version." % " / ".join(dict.fromkeys(regions)))
        if item.get("emulator"):
            bits.append("Plays here through %s." % item["emulator"])
        info["about"] = " ".join(bits)
    fact("Released", info.get("year"))
    fact("System", item.get("system"))
    fact("Region", " / ".join(dict.fromkeys(regions)))
    lang_names = {"En": "English", "Fr": "French", "De": "German",
                  "Es": "Spanish", "It": "Italian", "Ja": "Japanese",
                  "Ko": "Korean", "Zh": "Chinese", "Pt": "Portuguese",
                  "Nl": "Dutch", "Sv": "Swedish", "Da": "Danish",
                  "Fi": "Finnish", "No": "Norwegian", "Pl": "Polish",
                  "Ru": "Russian"}
    fact("Languages", ", ".join(lang_names.get(x, x)
                                for x in dict.fromkeys(langs)))
    fact("Edition", ", ".join(extras))
    fact("Emulator", item.get("emulator") or "No emulator found")
    fact("Format", (item.get("ext") or "").upper())
    fact("Size", _fmt_size(item.get("size")))
    return info


def game_boxart_counts():
    lib = _state.get("library") or {}
    games = lib.get("games", [])
    cached = local = 0
    sizes = _folder_sizes(GAME_POSTER_DIR)
    for g in games:
        if sizes.get(g["id"] + ".png", 0) > 3000:
            cached += 1
        elif g.get("local_poster"):
            local += 1
    by_system = {}
    for g in games:
        e = by_system.setdefault(g.get("system", "?"),
                                {"total": 0, "covered": 0})
        e["total"] += 1
        if sizes.get(g["id"] + ".png", 0) > 3000 or g.get("local_poster"):
            e["covered"] += 1
    return {"games_total": len(games), "boxart_cached": cached,
            "by_system": by_system,
            "boxart_local": local,
            "boxart_covered": cached + local,
            "boxart_missing": len(games) - cached - local,
            "boxart_fetching": _game_boxart_running,
            "boxart_done": _state.get("boxart_done", 0),
            "boxart_todo": _state.get("boxart_todo", 0)}



# ------------------------------------------------- automatic game art
# Built-in artwork pipeline (v1.4): after a scan, for the systems in
# the library, download the real-photo media templates (cartridges
# and case interiors) once from the Flex Media repo, then build
# per-game photo-cartridge composites from the cached cover art with
# ffmpeg's perspective filter. Everything is cached on disk; each
# image downloads exactly once. Cover art itself comes from the
# existing libretro-thumbnails fetcher (also cached, once per game).
TEMPLATE_BASE = ("https://raw.githubusercontent.com/Juggernaut1406/"
                 "Flex-Media/main/templates/v1.5/")
# The same pictures, a fifth of the size. Versions up to 1.16 read the ones
# above by name, so those have to stay where they are.
TEMPLATE_SMALL = TEMPLATE_BASE.replace("/v1.5/", "/v2/")
MEDIA_TEMPLATES = {   # posters/media/<slug>.png -> system name
    "nes": "Nintendo Entertainment System", "snes": "Super Nintendo",
    "n64": "Nintendo 64", "genesis": "Sega Genesis",
    "gg": "Sega Game Gear", "gb": "Game Boy", "gbc": "Game Boy Color",
    "gba": "Game Boy Advance", "switch": "Nintendo Switch",
    "gc": "Nintendo GameCube", "ps1": "PlayStation",
    "ps2": "PlayStation 2", "wii": "Wii",
    "umd": "PlayStation Portable",
}
CASE_TEMPLATES = {    # posters/cases/<name>.jpg -> system name
    "int-ps2-tray": "PlayStation 2", "int-ps2-lid": "PlayStation 2",
    "int-dvd-tray": "Wii", "int-dvd-lid": "Wii",
    "int-jewel-tray": "PlayStation",
    "int-wii-tray": "Wii", "int-wii-lid": "Wii",
    "int-gen-tray": "Sega Genesis", "int-gen-lid": "Sega Genesis",
}
CART_QUADS = {  # label corners (TL, TR, BR, BL), fractions of photo
    "snes": [(0.228, 0.049), (0.789, 0.049), (0.789, 0.415),
             (0.228, 0.415)],
    "nes": [(0.405, 0.025), (0.875, 0.025), (0.875, 0.715),
            (0.405, 0.715)],
    "n64": [(0.284, 0.258), (0.739, 0.262), (0.736, 0.765),
            (0.282, 0.762)],
    "genesis": [(0.12, 0.023), (0.864, 0.023), (0.864, 0.909),
                (0.12, 0.909)],
    "gg": [(0.085, 0.155), (0.915, 0.155), (0.915, 0.765),
           (0.085, 0.765)],
    "gb": [(0.228, 0.344), (0.774, 0.344), (0.774, 0.769),
           (0.228, 0.769)],
    "gbc": [(0.228, 0.344), (0.774, 0.344), (0.774, 0.769),
            (0.228, 0.769)],
    "gba": [(0.155, 0.220), (0.8455, 0.220), (0.8455, 0.787),
            (0.155, 0.787)],
    "switch": [(0.234, 0.312), (0.841, 0.439), (0.713, 0.812),
               (0.082, 0.672)],
}
_art_lock = threading.Lock()


def _picture_type(data):
    """What a picture really is, whatever its file is called. Artwork made
    smaller keeps its .png name."""
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:2] == b"\xff\xd8":
        return "image/jpeg"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    if data[4:12] == b"ftypavif":
        return "image/avif"
    return ""


CASE_ART_DIRS = ("cartcache", "n64casecache", "satcache", "pspcache",
                 "x360cache", "dblcache", "vhscache")


def save_smaller(path, **how):
    """Store one picture smaller under the same name. False leaves it be."""
    import io
    from PIL import Image
    stat = path.stat()
    with Image.open(path) as im:
        im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
    buf = io.BytesIO()
    im.save(buf, **how)
    data = buf.getvalue()
    if len(data) >= stat.st_size or \
            Image.open(io.BytesIO(data)).size != im.size:
        return False
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_bytes(data)
    os.utime(tmp, ns=(stat.st_atime_ns, stat.st_mtime_ns))
    tmp.replace(path)
    return True


def shrink_case_art():
    """Finished case and cartridge pictures are only ever looked at, so new
    ones are stored as AVIF: about a fifth of the size. Needs Pillow."""
    try:
        from PIL import features
        if not features.check("avif"):
            return
    except Exception:
        return
    done = 0
    for sub in CASE_ART_DIRS:
        for path in (POSTER_DIR / sub).glob("*.png"):
            try:
                with open(path, "rb") as fh:
                    if fh.read(8) != b"\x89PNG\r\n\x1a\n":
                        continue
                done += save_smaller(path, format="AVIF", quality=92,
                                     subsampling="4:4:4", speed=6)
            except Exception as exc:
                log("smaller art: %s left as it is (%r)" % (path.name, exc))
    if done:
        log("smaller art: %d new pictures" % done)


def _image_size(path):
    """(width, height) of a PNG, JPEG or WebP without an imaging library."""
    try:
        with open(path, "rb") as fh:
            data = fh.read(65536)
        if data[:8] == b"\x89PNG\r\n\x1a\n":
            w, h = struct.unpack(">II", data[16:24])
            return int(w), int(h)
        if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
            kind = data[12:16]
            if kind == b"VP8X":
                return (int.from_bytes(data[24:27], "little") + 1,
                        int.from_bytes(data[27:30], "little") + 1)
            if kind == b"VP8L":
                bits = int.from_bytes(data[21:25], "little")
                return (bits & 0x3FFF) + 1, (bits >> 14 & 0x3FFF) + 1
            if kind == b"VP8 ":
                w, h = struct.unpack("<HH", data[26:30])
                return w & 0x3FFF, h & 0x3FFF
        if data[:2] == b"\xff\xd8":
            i = 2
            while i + 9 < len(data):
                if data[i] != 0xFF:
                    i += 1
                    continue
                marker = data[i + 1]
                if marker in (0xC0, 0xC1, 0xC2):
                    h, w = struct.unpack(">HH", data[i + 5:i + 9])
                    return int(w), int(h)
                seg = struct.unpack(">H", data[i + 2:i + 4])[0]
                i += 2 + seg
    except Exception:
        pass
    return None


def _homography(src, dst):
    """3x3 homography mapping 4 source points to 4 destination points."""
    rows, rhs = [], []
    for (x, y), (u, v) in zip(src, dst):
        rows.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        rhs.append(u)
        rows.append([0, 0, 0, x, y, 1, -v * x, -v * y])
        rhs.append(v)
    n = 8
    for col in range(n):
        piv = max(range(col, n), key=lambda r: abs(rows[r][col]))
        rows[col], rows[piv] = rows[piv], rows[col]
        rhs[col], rhs[piv] = rhs[piv], rhs[col]
        d = rows[col][col] or 1e-12
        for r in range(n):
            if r != col and rows[r][col]:
                f = rows[r][col] / d
                rows[r] = [a - f * b for a, b in zip(rows[r], rows[col])]
                rhs[r] -= f * rhs[col]
    h = [rhs[i] / (rows[i][i] or 1e-12) for i in range(n)]
    return [[h[0], h[1], h[2]], [h[3], h[4], h[5]], [h[6], h[7], 1.0]]


def _mat_inv3(m):
    a, b, c = m[0]
    d, e, f = m[1]
    g, h, i = m[2]
    A = e * i - f * h
    B = -(d * i - f * g)
    C = d * h - e * g
    det = a * A + b * B + c * C or 1e-12
    return [[A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
            [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
            [C / det, -(a * h - b * g) / det, (a * e - b * d) / det]]


def _mat_apply(m, x, y):
    den = m[2][0] * x + m[2][1] * y + m[2][2] or 1e-12
    return ((m[0][0] * x + m[0][1] * y + m[0][2]) / den,
            (m[1][0] * x + m[1][1] * y + m[1][2]) / den)


def _download_template(url, dst):
    try:
        req = urllib.request.Request(url, headers={
            "User-Agent": "FlexMedia/1.4 artwork"})
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = resp.read()
        if len(data) < 3000:
            return False
        dst.parent.mkdir(parents=True, exist_ok=True)
        tmp = dst.with_suffix(dst.suffix + ".tmp")
        tmp.write_bytes(data)
        tmp.replace(dst)
        return True
    except Exception:
        return False


def art_template(folder, stem):
    """The picture of a cartridge or case that is here: small or original."""
    for ext in (".webp", ".png", ".jpg", ".jpeg"):
        f = POSTER_DIR / folder / (stem + ext)
        if f.is_file():
            return f
    return None


def get_art_template(folder, stem, ext):
    """Fetch it once: the small copy, or the original where there is none."""
    if art_template(folder, stem):
        return
    place = POSTER_DIR / folder
    if not _download_template(TEMPLATE_SMALL + folder + "/" + stem + ".webp",
                              place / (stem + ".webp")):
        _download_template(TEMPLATE_BASE + folder + "/" + stem + ext,
                           place / (stem + ext))


def ensure_art_templates(systems):
    for slug, system in MEDIA_TEMPLATES.items():
        # Game Boy Color carts tint the Game Boy photo, so they need it too.
        if system not in systems and not (
                slug == "gb" and "Game Boy Color" in systems):
            continue
        get_art_template("media", slug, ".png")
    for name, system in CASE_TEMPLATES.items():
        if system not in systems:
            continue
        get_art_template("cases", name, ".jpg")


VHS_QUAD = [(0.698, 0.373), (0.848, 0.373), (0.848, 0.622),
            (0.698, 0.622)]

# Photo-case composite quads (fractions of the template photo).
DBL_INSERT = [(0.510, 0.030), (0.995, 0.030), (0.995, 0.970),
              (0.510, 0.970)]
DBL_LDISC = [(0.0117, 0.0676), (0.4746, 0.0676), (0.4746, 0.9264),
             (0.0117, 0.9264)]
DBL_RDISC = [(0.5394, 0.0946), (0.9414, 0.0946), (0.9414, 0.8885),
             (0.5394, 0.8885)]
N64C_BOOKLET = [(0.140, 0.223), (0.458, 0.224), (0.448, 0.786),
                (0.078, 0.788)]
N64C_LABEL = [(0.640, 0.398), (0.801, 0.401), (0.817, 0.725),
              (0.648, 0.724)]
SAT_MANUAL = [(0.178, 0.203), (0.478, 0.206), (0.477, 0.811),
              (0.178, 0.819)]
SAT_DISC = [(0.542, 0.373), (0.894, 0.373), (0.894, 0.655),
            (0.542, 0.655)]
PSP_MANUAL = [(0.0525, 0.0156), (0.4035, 0.0344), (0.3669, 0.9131),
              (-0.0617, 0.8862)]
PSP_DISC = [(0.5672, 0.3152), (0.8816, 0.3152), (0.8816, 0.6592),
            (0.5672, 0.6592)]
X360_MANUAL = [(0.113, 0.213), (0.458, 0.237), (0.455, 0.812),
               (0.126, 0.833)]
X360_DISC = [(0.5297, 0.2757), (0.8662, 0.2757), (0.8662, 0.7243),
             (0.5297, 0.7243)]


def _build_one_composite(ffmpeg, slug, cover, out):
    return _warp_to_template(
        ffmpeg, art_template("media", slug) or POSTER_DIR / "media" / (slug + ".png"),
        CART_QUADS[slug], cover, out)


def _warp_to_template(ffmpeg, template, quad_fracs, cover, out):
    size = _image_size(template)
    if not size:
        return False
    W, H = size
    M = 100  # transparent margin: keeps the warp's edge smear off-frame
    BW, BH = W + 2 * M, H + 2 * M
    quad = [(x * W + M, y * H + M) for x, y in quad_fracs]
    lw = int(max(quad[1][0] - quad[0][0], quad[2][0] - quad[3][0]))
    lh = int(max(quad[3][1] - quad[0][1], quad[2][1] - quad[1][1]))
    if lw < 40 or lh < 20:
        return False
    lab = [(M, M), (M + lw, M), (M, M + lh), (M + lw, M + lh)]
    dstq = [quad[0], quad[1], quad[3], quad[2]]           # TL TR BL BR
    Hm = _homography(lab, dstq)
    P = [_mat_apply(Hm, x, y)
         for x, y in ((0, 0), (BW, 0), (0, BH), (BW, BH))]
    vf = ("[1:v]scale=%d:%d:force_original_aspect_ratio=increase:"
          "flags=lanczos,crop=%d:%d:(iw-ow)/2:(ih-oh)*0.12,"
          "pad=%d:%d:%d:%d:color=black@0,format=rgba,"
          "perspective=x0=%.1f:y0=%.1f:x1=%.1f:y1=%.1f:x2=%.1f:y2=%.1f:"
          "x3=%.1f:y3=%.1f:interpolation=cubic:sense=destination,"
          "crop=%d:%d:%d:%d[art];"
          "[0:v]format=rgba[base];[base][art]overlay=0:0"
          % (lw, lh, lw, lh, BW, BH, M, M,
             P[0][0], P[0][1], P[1][0], P[1][1],
             P[2][0], P[2][1], P[3][0], P[3][1], W, H, M, M))
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    try:
        subprocess.run([ffmpeg, "-y", "-v", "error", "-i", str(template),
                        "-i", str(cover), "-filter_complex", vf,
                        "-frames:v", "1", str(out)],
                       timeout=60, creationflags=flags,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception:
        return False
    return out.is_file() and out.stat().st_size > 3000


def auto_art_pipeline():
    """Download missing templates and look up what is new for
    the systems in the library. Runs after scans; cached throughout."""
    if not CONFIG.get("auto_art", True):
        return
    if not _art_lock.acquire(blocking=False):
        return
    try:
        lib = _state.get("library") or {}
        games = lib.get("games") or []
        if not games:
            return
        note_gb_kinds(games, read=True)
        fetch_arcade(games)
        ensure_art_templates({g.get("system") for g in games})
        # The page draws every case, box and tape itself now, so there are no
        # ready-made pictures to build; only the clamshell photos are used.
        if any(0 < (it.get("year") or 0) < 2007 for it in
               (lib.get("movies") or []) + (lib.get("shows") or [])):
            for nm in ("vhs-tray", "vhs-lid"):
                get_art_template("cases", nm, ".jpg")
    except Exception:
        pass
    finally:
        _art_lock.release()


def fetch_game_boxart_bulk():
    """Fetch/cache real box art for every game in the background.

    Dedupes identical system+rom names (fetch once, copy), skips
    already-cached/local art, and logs final coverage. Misses are
    remembered for 7 days so restarts stay cheap."""
    global _game_boxart_running
    with _game_boxart_lock:
        if _game_boxart_running:
            return
        _game_boxart_running = True
    try:
        lib = _state.get("library") or {}
        groups = {}
        for g in lib.get("games", []):
            out = GAME_POSTER_DIR / (g["id"] + ".png")
            if out.exists() and out.stat().st_size > 3000:
                continue
            if g.get("local_poster"):
                continue
            repo, _c, _s = system_info(g.get("system", ""))
            if not repo or not g.get("rom_stem"):
                continue
            miss = GAME_POSTER_DIR / (g["id"] + ".miss4")
            if miss.exists() and time.time() - miss.stat().st_mtime < 7 * 86400:
                continue
            groups.setdefault((g.get("system", ""), g["rom_stem"]), []).append(g)
        todo = list(groups.values())
        _state["boxart_todo"] = len(todo)
        _state["boxart_done"] = 0
        log("game box art bulk: %d unique games to fetch" % len(todo))
        write_status()
        import concurrent.futures
        def one(group):
            # Covers only here; snap/title previews fetch on demand so
            # bulk cover fetch is not slowed/throttled 3x.
            art = game_boxart(group[0])
            if art:
                for extra in group[1:]:
                    try:
                        shutil.copyfile(
                            art, GAME_POSTER_DIR / (extra["id"] + ".png"))
                    except Exception:
                        pass
            return bool(art)
        with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
            for _done in pool.map(one, todo):
                _state["boxart_done"] += 1
                if _state["boxart_done"] % 250 == 0:
                    write_status()
        counts = game_boxart_counts()
        log("game box art coverage %d/%d (cached %d, local %d, missing %d)"
            % (counts["boxart_covered"], counts["games_total"],
               counts["boxart_cached"], counts["boxart_local"],
               counts["boxart_missing"]))
        for _sys, _e in sorted(counts.get("by_system", {}).items()):
            log("game covers %-36s %d/%d" % (_sys, _e["covered"],
                                             _e["total"]))
    except Exception as exc:
        log("game box art bulk error: %r" % exc)
    finally:
        with _game_boxart_lock:
            _game_boxart_running = False
        write_status()
