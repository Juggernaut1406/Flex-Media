"""Finds the pictures that are missing."""
import json
import os
import re
import shutil
import subprocess
import threading
import time
import urllib.error
import urllib.request
import urllib.parse
from html import unescape as _html_unescape
from pathlib import Path

from . import posters
from .core import POSTER_DIR, REAL_POSTER_DIR, _state, log
from .games import system_info
from .gamepictures import (
    GAME_POSTER_DIR, _ALT_REPOS, _norm_title, _plain_title, _region_score,
    _switch_cover_cut, _switch_titles, _thumb_index, _thumb_index_cache,
    _thumb_index_lock, auto_art_pipeline, ensure_art_templates, game_boxart,
    note_pick, picked_covers, switch_cover, switch_sleeve,
)
from .video import find_ffmpeg

# ------------------------------------------------- missing art finder
# One button in Settings: console photos (Wikimedia Commons), covers
# (libretro-thumbnails, then Wikipedia) and scanned cartridge labels and
# disc art (Internet Archive). It only fills gaps. A picture is replaced
# only when someone picks another one on a game's own page.
ART_UA = {"User-Agent": "FlexMedia/1.8 (personal media library)"}
LABEL_ITEM = "https://archive.org/download/emuvr-ugc/"
LABEL_PACKS = {  # system -> packs on archive.org, best first
    "3DO Interactive Multiplayer": ["3DO Interactive Multiplayer Discs"],
    "Atari 2600": ["Atari 2600 Labels"], "Atari 5200": ["Atari 5200 Labels"],
    "Atari 7800": ["Atari 7800 Labels"],
    "Atari Jaguar": ["Atari Jaguar Labels"], "Atari Lynx": ["Atari Lynx Labels"],
    "Bandai WonderSwan": ["Bandai WonderSwan Labels"],
    "Bandai WonderSwan Color": ["Bandai WonderSwan Color Labels"],
    "Commodore Amiga CD32": ["Commodore Amiga CD32 Discs"],
    "GCE Vectrex": ["GCE Vectrex Labels"],
    "Game Boy": ["Nintendo Game Boy - Game Boy Color Labels"],
    "Game Boy Color": ["Nintendo Game Boy - Game Boy Color Labels"],
    "Game Boy Advance": ["Nintendo Game Boy Advance Labels"],
    "Mattel Intellivision": ["Mattel Intellivision Labels"],
    "NEC PC Engine": ["NEC PC Engine Labels"],
    "NEC PC Engine SuperGrafx": ["NEC PC Engine SuperGrafx Labels"],
    "NEC PC-FX": ["NEC PC-FX Discs"],
    "NEC TurboGrafx-16": ["NEC TurboGrafx-16 Labels", "NEC PC Engine Labels"],
    "NEC TurboGrafx-CD": ["NEC TurboGrafx-CD Discs", "NEC PC Engine-CD Discs"],
    "Nintendo 3DS": ["Nintendo 3DS Labels"],
    "Nintendo 64": ["Nintendo 64 Labels"],
    "Nintendo DS": ["Nintendo DS Labels"],
    "Nintendo Entertainment System": ["Nintendo Entertainment System Labels"],
    "Nintendo Famicom": ["Nintendo Famicom Labels"],
    "Nintendo GameCube": ["Nintendo GameCube Discs"],
    "Nintendo Virtual Boy": ["Nintendo Virtual Boy Labels"],
    "Wii": ["Nintendo Wii Discs"], "Nintendo Wii U": ["Nintendo Wii U Discs"],
    "Philips CD-i": ["Philips CDi Discs"],
    "PlayStation": ["Sony PlayStation Discs"],
    "PlayStation 2": ["Sony Playstation 2 Discs", "Sony Playstation 2 Disc Scans"],
    "PlayStation 3": ["Sony Playstation 3 Discs"],
    "PlayStation Portable": ["Sony PSP Labels (UMD)"],
    "SNK Neo Geo AES": ["SNK Neo Geo AES Labels"],
    "SNK Neo Geo CD": ["SNK Neo Geo CD Discs"],
    "SNK Neo Geo Pocket": ["SNK Neo Geo Pocket Labels"],
    "SNK Neo Geo Pocket Color": ["SNK Neo Geo Pocket Color Labels"],
    "Sega 32X": ["Sega 32x Labels"],
    "Sega CD": ["Sega CD - Sega Mega-CD Discs", "Sega CD Discs"],
    "Sega Dreamcast": ["Sega Dreamcast Discs", "Sega Dreamcast (USA) Discs"],
    "Sega Game Gear": ["Sega Game Gear Labels"],
    "Sega Genesis": ["Sega Genesis Labels"],
    "Sega Master System": ["Sega Master System Labels"],
    "Sega Saturn": ["Sega Saturn Discs", "Sega Saturn (USA) Discs"],
    "Super Nintendo": ["Super Nintendo Entertainment System Labels"],
    "Xbox": ["Microsoft Xbox Discs"], "Xbox 360": ["Microsoft Xbox 360 Discs"],
}
SYSTEM_PHOTOS = {  # system -> (slug the page asks for, Commons file)
    "3DO Interactive Multiplayer": ("", "3DO-FZ1-Console-Set.png"),
    "Apple II": ("", "Apple IIe.jpg"),
    "Arcade": ("arcade", "Donkey Kong arcade.jpg"),
    "Atari 2600": ("", "Atari-2600-Wood-4Sw-Set.png"),
    "Atari 5200": ("", "Atari-5200-4-Port-wController-L.jpg"),
    "Atari 7800": ("", "Atari-7800-Console-Set.png"),
    "Atari Jaguar": ("", "Atari-Jaguar-Console-Set.png"),
    "Atari Lynx": ("", "Atari-Lynx-I-Handheld.png"),
    "Bandai WonderSwan": ("", "WonderSwan-Black-Left.png"),
    "Bandai WonderSwan Color": ("", "WonderSwan-Color-Blue-Left.jpg"),
    "ColecoVision": ("", "ColecoVision-wController-L.png"),
    "Commodore 64": ("c64", "Commodore-64-Computer-FL.png"),
    "Commodore Amiga": ("amiga", "Amiga500 system.jpg"),
    "Commodore Amiga CD32": ("", "Amiga-CD32-wController-L.png"),
    "GCE Vectrex": ("", "Vectrex-Console-Set.png"),
    "Game Boy": ("gb", "Game-Boy-FL.png"),
    "Game Boy Advance": ("gba", "Nintendo-Game-Boy-Advance-Purple-FL.png"),
    "Game Boy Color": ("gbc", "Nintendo-Game-Boy-Color-FL.png"),
    "MSX": ("", "Sony HitBit HB-10P (White Background).jpg"),
    "MSX2": ("", "Sony HitBit HB-10P (White Background).jpg"),
    "Mattel Intellivision": ("", "Intellivision-Console-Set.png"),
    "NEC PC Engine": ("", "PC-Engine-Console-Set.png"),
    "NEC PC Engine SuperGrafx": ("", "SuperGrafx-Console-Set.png"),
    "NEC PC-FX": ("", "PC-FX-Console-Set.png"),
    "NEC TurboGrafx-16": ("", "TurboGrafx16-Console-Set.png"),
    "NEC TurboGrafx-CD": ("", "TurboGrafx-CD.png"),
    "Nintendo 3DS": ("n3ds", "Nintendo-3DS-AquaOpen.png"),
    "Nintendo 64": ("n64", "N64-Console-Set.png"),
    "Nintendo 64DD": ("", "64DD-Attached.png"),
    "Nintendo DS": ("ds", "Nintendo-DS-Lite-Black-Open.png"),
    "Nintendo Entertainment System": ("nes", "NES-Console-Set.png"),
    "Nintendo Famicom": ("", "Nintendo-Famicom-Console-Set-FL.png"),
    "Nintendo Game & Watch": ("", "Game-and-watch-ball.jpg"),
    "Nintendo GameCube": ("gamecube", "GameCube-Set.jpg"),
    "Nintendo Switch": ("switch", "Nintendo-Switch-wJoyCons-BlRd-Standing-FL.jpg"),
    "Nintendo Virtual Boy": ("", "Virtual-Boy-Set.png"),
    "Wii": ("wii", "Wii-Console.png"),
    "Nintendo Wii U": ("", "Wii U Console and Gamepad.png"),
    "Philips CD-i": ("", "CD-i-910-Console-Set.png"),
    "PlayStation": ("ps1", "PSX-Console-wController.png"),
    "PlayStation 2": ("ps2", "Sony PlayStation 2.png"),
    "PlayStation 3": ("", "PS3-slim-console.png"),
    "PlayStation Portable": ("psp", "Psp-1000.jpg"),
    "PlayStation Vita": ("vita", "PlayStation-Vita-1101-FL.png"),
    "SNK Neo Geo AES": ("", "Neo-Geo-AES-Console-Set.png"),
    "SNK Neo Geo CD": ("", "Neo-Geo-CD-TopLoader-wController-FL.png"),
    "SNK Neo Geo Pocket": ("", "Neo-Geo-Pocket-Anthra-Left.png"),
    "SNK Neo Geo Pocket Color": ("", "Neo-Geo-Pocket-Color-Blue-Left.png"),
    "Sammy Atomiswave": ("", "Atomiswave.jpg"),
    "Sega 32X": ("", "Sega-Genesis-Model2-32X.png"),
    "Sega CD": ("", "Sega-CD-Model2-Set.png"),
    "Sega Dreamcast": ("dreamcast", "Dreamcast-Console-Set.png"),
    "Sega Game Gear": ("gamegear", "Game-Gear-Handheld.jpg"),
    "Sega Genesis": ("genesis", "Sega-Genesis-Mod1-Set.png"),
    "Sega Master System": ("", "Sega-Master-System-Set.png"),
    "Sega Saturn": ("saturn", "Sega-Saturn-Console-Set-Mk1.png"),
    "Super Nintendo": ("snes", "SNES-Mod1-Console-Set.png"),
    "Xbox": ("xbox", "Xbox-Console-wDuke-L.png"),
    "Xbox 360": ("xbox360", "Xbox-360-Pro-wController.png"),
}
# Photos on plain white: the white is made see-through.
_WHITE_PHOTOS = {"3DO-FZ1-Console-Set.png", "Nintendo-3DS-AquaOpen.png",
                 "NES-Console-Set.png"}
_label_index_cache = {}
_art_job = {"running": False, "stop": False, "step": "", "done": 0, "total": 0,
            "covers": 0, "labels": 0, "systems": 0, "error": "", "finished": False}
_art_job_lock = threading.Lock()


def _art_get(url, timeout=40, tries=3):
    """Bytes at url. Waits and retries when a site says to slow down."""
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(
                    url, headers=ART_UA), timeout=timeout) as resp:
                return resp.read()
        except urllib.error.HTTPError as exc:
            if exc.code not in (429, 500, 502, 503, 504) or attempt == tries - 1:
                raise
            try:
                wait = int(exc.headers.get("Retry-After") or 0)
            except ValueError:
                wait = 0
            time.sleep(min(30, max(wait, 4 * (attempt + 1))))


def _is_picture(data):
    return len(data) > 3000 and (data[:8] == b"\x89PNG\r\n\x1a\n"
                                 or data[:2] == b"\xff\xd8")


def _save_picture(data, out, width=900, key_white=False):
    """Write a downloaded picture, made smaller when it is needlessly big."""
    if not _is_picture(data):
        return False
    out.parent.mkdir(parents=True, exist_ok=True)
    tmp = out.with_name(out.name + ".tmp")
    tmp.write_bytes(data)
    ffmpeg = find_ffmpeg()
    if ffmpeg and (key_white or len(data) > 400000):
        small = out.with_name(out.stem + ".small.png")
        vf = "scale='min(%d,iw)':-2:flags=lanczos" % width
        if key_white:
            vf += ",format=rgba,colorkey=white:0.035:0.03"
        try:
            subprocess.run([ffmpeg, "-y", "-v", "error", "-i", str(tmp),
                            "-vf", vf, "-frames:v", "1", str(small)],
                           timeout=60, stdout=subprocess.DEVNULL,
                           stderr=subprocess.DEVNULL,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
            if small.is_file() and small.stat().st_size > 3000 and (
                    key_white or small.stat().st_size < len(data)):
                small.replace(tmp)
        except Exception:
            pass
        try:
            small.unlink()
        except OSError:
            pass
    tmp.replace(out)
    return True


def _label_key(name):
    return "".join(w for w in _norm_title(name).split() if w != "the")


def _label_index(pack):
    """{"names": {file: path in pack}, "keys": {title key: [file]}} or None."""
    if pack in _label_index_cache:
        return _label_index_cache[pack]
    cache = POSTER_DIR / "labels" / ("_index_%s.json" % re.sub(
        r"[^A-Za-z0-9]+", "_", pack))
    paths = []
    try:
        if time.time() - cache.stat().st_mtime < 30 * 86400:
            paths = json.loads(cache.read_text(encoding="utf-8"))
    except Exception:
        pass
    if not paths:
        try:
            page = _art_get(LABEL_ITEM + urllib.parse.quote(pack + ".rar")
                            + "/", 90).decode("utf-8", "replace")
            mark = urllib.parse.quote(pack + ".rar") + "/"
            for href in re.findall(r'href="([^"]+)"', page):
                path = urllib.parse.unquote(_html_unescape(
                    href.split(mark, 1)[-1])) if mark in href else ""
                if re.search(r"\.(png|jpe?g)$", path, re.I):
                    paths.append(path)
            if not paths:
                raise ValueError("empty listing")
            cache.parent.mkdir(parents=True, exist_ok=True)
            cache.write_text(json.dumps(paths), encoding="utf-8")
        except Exception as exc:
            log("label list %s failed: %r" % (pack, exc))
            return None
    idx = {"names": {}, "keys": {}}
    for path in paths:
        fn = path.rsplit("/", 1)[-1]
        idx["names"][fn] = path
        idx["keys"].setdefault(_label_key(fn.rsplit(".", 1)[0]), []).append(fn)
    _label_index_cache[pack] = idx
    return idx


def _disc_no(name):
    m = re.search(r"\(?(?:disc|disk|cd)\s*(\d+)\)?", name or "", re.I)
    return int(m.group(1)) if m else 0


def find_label(system, stem, title="", disc=0):
    """(pack, file) of the scan for a game, or None. Titles must agree:
    a wrong label is worse than the plain one the app draws itself."""
    import difflib
    keys = [k for k in dict.fromkeys((_label_key(stem), _label_key(title))) if k]
    disc = disc or _disc_no(stem)
    for loose in (False, True):
        for pack in LABEL_PACKS.get(system, []):
            idx = _label_index(pack)
            if not idx:
                continue
            files = [f for k in keys for f in idx["keys"].get(k, [])]
            if loose and not files and keys and len(keys[0]) > 7:
                near = difflib.get_close_matches(keys[0], idx["keys"], 1, 0.93)
                if near and re.findall(r"\d+", near[0]) == re.findall(r"\d+", keys[0]):
                    files = idx["keys"][near[0]]
            files = [f for f in files if _disc_no(f) in (0, disc or 1)]
            if files:
                return pack, max(files, key=lambda f: (
                    _region_score(f, stem) + 5 * (_disc_no(f) == disc), f))
    return None


# Scans filed under each other's name in the collection.
LABEL_MIXUPS = {
    "Resident Evil - Code - Veronica (USA) (Disc 1).png":
        "Resident Evil - Code - Veronica (USA) (Disc 2).png",
    "Resident Evil - Code - Veronica (USA) (Disc 2).png":
        "Resident Evil - Code - Veronica (USA) (Disc 1).png"}


def label_url(pack, name):
    idx = _label_index(pack)
    name = LABEL_MIXUPS.get(name, name)
    path = idx["names"].get(name) if idx else None
    return path and (LABEL_ITEM + urllib.parse.quote(pack + ".rar") + "/"
                     + urllib.parse.quote(path, safe=""))


def wiki_covers(query, system):
    """[(article, picture url)] of game covers on Wikipedia."""
    url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
        "action": "query", "format": "json", "generator": "search",
        "gsrsearch": "%s %s video game" % (_plain_title(query), system),
        "gsrlimit": 6, "prop": "pageimages|description", "piprop": "thumbnail",
        "pithumbsize": 500, "pilicense": "any"})
    pages = (json.loads(_art_get(url, 15, 1)).get("query") or {}).get("pages") or {}
    out = []
    for p in sorted(pages.values(), key=lambda p: p.get("index", 99)):
        src = (p.get("thumbnail") or {}).get("source") or ""
        if "game" not in (p.get("description") or "").lower() or not src \
                or ".svg" in src.lower():
            continue
        out.append((p["title"], src))
    return out


def wiki_covers_for(games):
    """{game id: picture url}. Many titles per question, because Wikipedia
    makes apps wait that ask about games one by one."""
    ask = {}  # article title -> games
    for g in games:
        t = _plain_title(g.get("rom_stem") or g["title"]).replace("\u2019", "'")
        t = re.sub(r"[\u2122\u00ae|#<>{}_]", " ", t)
        t = re.sub(r"^(.*?), (The|A|An)\b", r"\2 \1", t)
        t = re.sub(r"\s+", " ", t).strip()
        if len(t) < 3:
            continue
        names = {t, t.replace(" - ", ": ")}
        # "LittleBigPlanet PlayStation Vita": the console is part of the name
        system = g.get("system") or ""
        base = t[:-len(system)].strip(" -:") if system else ""
        if len(base) > 2 and t.lower().endswith(" " + system.lower()):
            names = {t, "%s (%s)" % (base, system)}
        for v in names:
            ask.setdefault(v, []).append(g)
            ask.setdefault(v + " (video game)", []).append(g)
    url = "https://en.wikipedia.org/w/api.php?" + urllib.parse.urlencode({
        "action": "query", "format": "json", "redirects": 1,
        "titles": "|".join(ask), "prop": "pageimages|description",
        "piprop": "thumbnail", "pithumbsize": 500, "pilicense": "any",
        "pilimit": 50})
    q = json.loads(_art_get(url)).get("query") or {}
    leads = {}
    for kind in ("normalized", "redirects"):
        for x in q.get(kind) or []:
            leads.setdefault(x["to"], []).append(x["from"])
    out = {}
    for p in (q.get("pages") or {}).values():
        src = (p.get("thumbnail") or {}).get("source") or ""
        about = (p.get("description") or "").lower()
        if "game" not in about or not _wiki_picture_ok(src) or ".svg" in src \
                or re.search(r"series|franchise|character|console|developer|list of",
                             about):
            continue
        names, seen = [p["title"]], set()
        while names:
            n = names.pop()
            if n not in seen:
                seen.add(n)
                names += leads.get(n, [])
                for g in ask.get(n, []):
                    out[g["id"]] = src
    return out


def _wiki_picture_ok(url):
    p = urllib.parse.urlparse(url or "")
    return p.scheme == "https" and p.hostname in (
        "upload.wikimedia.org", "thumb.wikimedia.org")


def system_slug(system):
    return SYSTEM_PHOTOS.get(system, ("",))[0] or re.sub(
        r"[^a-z0-9]+", "-", system.lower()).strip("-")


def _have_system_art(system):
    return any((POSTER_DIR / "systems" / (system_slug(system) + e)).is_file()
               for e in (".jpg", ".png", ".jpeg", ".webp"))


def _have_cover(g):
    p = GAME_POSTER_DIR / (g["id"] + ".png")
    return bool(g.get("local_poster")) or (p.is_file() and p.stat().st_size > 3000)


def _label_wants(games):
    """[(game, id to save under, file stem, disc)] still without a scan."""
    out = []
    for g in games:
        if g.get("system") not in LABEL_PACKS:
            continue
        discs = g.get("disc_items") or [{"n": 0, "id": g["id"]}]
        for d in discs:
            if not (POSTER_DIR / "labels" / (d["id"] + ".png")).is_file():
                stem = Path(d["path"]).stem if d.get("path") else g.get("rom_stem")
                out.append((g, d["id"], stem or g.get("title") or "",
                            d["n"] if len(discs) > 1 else 0))
    return out


def art_missing():
    games = (_state.get("library") or {}).get("games") or []
    return {"covers": sum(not _have_cover(g) for g in games),
            "labels": len(_label_wants(games)),
            "systems": sum(s in SYSTEM_PHOTOS and not _have_system_art(s)
                           for s in {g.get("system") for g in games})}


def fetch_missing_art():
    """The work behind the Settings button. One run at a time."""
    from concurrent.futures import ThreadPoolExecutor
    job = _art_job

    def step(name, todo):
        job.update(step=name, done=0, total=len(todo))
        log("missing art: %s, %d to look for" % (name, len(todo)))

    def each(work, todo, workers):
        def one(x):
            if not job["stop"]:
                try:
                    work(x)
                except Exception as exc:
                    log("missing art: %r" % exc)
            with _art_job_lock:
                job["done"] += 1
        with ThreadPoolExecutor(max_workers=workers) as pool:
            list(pool.map(one, todo))

    def count(kind, n=1):
        with _art_job_lock:
            job[kind] += n

    try:
        games = list((_state.get("library") or {}).get("games") or [])
        games.sort(key=lambda g: bool(g.get("double_of")))
        # 1. console photos, gently: Wikimedia limits quick downloads
        todo = [s for s in sorted({g.get("system") or "" for g in games})
                if s in SYSTEM_PHOTOS and not _have_system_art(s)]
        step("console photos", todo)

        def photo(system):
            name = SYSTEM_PHOTOS[system][1]
            data = _art_get("https://commons.wikimedia.org/wiki/Special:FilePath/"
                            + urllib.parse.quote(name) + "?width=960")
            if _save_picture(data, POSTER_DIR / "systems"
                             / (system_slug(system) + ".png"), 700,
                             name in _WHITE_PHOTOS or (
                                 name.endswith(".jpg") and "arcade" not in name)):
                count("systems")
            time.sleep(1)
        each(photo, todo, 1)
        if not job["stop"]:
            ensure_art_templates({g.get("system") for g in games})

        # a cover list that failed to load earlier gets another chance
        with _thumb_index_lock:
            for key in [k for k, v in _thumb_index_cache.items() if not v["ok"]]:
                del _thumb_index_cache[key]
        # 2. covers; an earlier "nothing found" is looked up again
        todo = [g for g in games if not _have_cover(g)]
        step("covers", todo)
        wiki_todo = []

        def cover(g):
            try:
                (GAME_POSTER_DIR / (g["id"] + ".miss4")).unlink()
            except OSError:
                pass
            if game_boxart(g):
                count("covers")
            else:
                wiki_todo.append(g)
        each(cover, todo, 6)
        # Switch covers that were saved cut off get the complete one
        todo = [g for g in games if _switch_cover_cut(g)]
        step("full Switch covers", todo)

        def full(g):
            if switch_cover(g, GAME_POSTER_DIR / (g["id"] + ".png")):
                count("covers")
            elif _switch_titles():
                (GAME_POSTER_DIR / (g["id"] + ".swtry")).write_text(
                    "", encoding="utf-8")
        each(full, todo, 4)
        todo = [g for g in games if g.get("system") == "Nintendo Switch"
                and not (POSTER_DIR / "jewel" / (g["id"] + "-back.jpg")).is_file()]
        step("Switch case backs", todo)
        each(switch_sleeve, todo, 4)
        # 3. cartridge labels and disc art; one download per picture
        wants = _label_wants(games)
        packs = sorted({p for w in wants for p in LABEL_PACKS[w[0]["system"]]})
        step("label lists", packs)
        each(_label_index, packs, 4)
        groups = {}
        for g, sid, stem, disc in wants:
            if job["stop"]:
                break
            hit = find_label(g["system"], stem, g.get("title") or "", disc)
            if hit:
                groups.setdefault(hit, []).append((g, sid))
        step("labels and disc art", groups)

        def label(hit):
            first = None
            for g, sid in groups[hit]:
                out = POSTER_DIR / "labels" / (sid + ".png")
                if first is None:
                    if not _save_picture(_art_get(label_url(*hit), 60), out):
                        return
                    first = out
                else:
                    shutil.copyfile(first, out)
                g["label"] = 1
                count("labels")
        each(label, list(groups), 4)

        # 4. covers still missing: Wikipedia, one at a time
        def asked(g):
            miss = GAME_POSTER_DIR / (g["id"] + ".misswiki")
            return miss.exists() and time.time() - miss.stat().st_mtime < 30 * 86400
        wiki_todo = [g for g in wiki_todo
                     if g.get("system") != "Arcade" and not asked(g)]
        step("covers on Wikipedia", wiki_todo)
        for i in range(0, len(wiki_todo), 12):
            if job["stop"]:
                break
            part = wiki_todo[i:i + 12]
            try:
                hits = wiki_covers_for(part)
            except Exception as exc:
                log("wikipedia covers: %r" % exc)  # asked again next time
                job["done"] += len(part)
                continue
            for g in part:
                if g["id"] in hits:
                    try:
                        if _save_picture(_art_get(hits[g["id"]]),
                                         GAME_POSTER_DIR / (g["id"] + ".png")):
                            count("covers")
                    except Exception as exc:
                        log("wikipedia cover: %r" % exc)
                    time.sleep(1)
                else:
                    GAME_POSTER_DIR.mkdir(parents=True, exist_ok=True)
                    (GAME_POSTER_DIR / (g["id"] + ".misswiki")).write_text(
                        "", encoding="utf-8")
                job["done"] += 1
            time.sleep(1)
    except Exception as exc:
        job["error"] = "Something went wrong. Check your internet and try again."
        log("missing art failed: %r" % exc)
    finally:
        log("missing art: +%(covers)d covers, +%(labels)d labels, "
            "+%(systems)d console photos" % job)
        job.update(running=False, finished=True, step="")
        threading.Thread(target=auto_art_pipeline, daemon=True).start()


def start_missing_art():
    with _art_job_lock:
        if _art_job["running"]:
            return
        _art_job.update(running=True, stop=False, step="starting", done=0,
                        total=0, covers=0, labels=0, systems=0, error="",
                        finished=False)
    threading.Thread(target=fetch_missing_art, daemon=True).start()


def art_search(item, query):
    """Pictures someone can pick from on a game's own page."""
    words = _norm_title(query).split()
    system, rom = item.get("system", ""), item.get("rom_stem") or ""
    found, trouble = [], False

    def best(names):
        hits = [n for n in names if all(w in _norm_title(
            n.rsplit(".", 1)[0]).split() for w in words)] if words else []
        want = " ".join(words)
        return sorted(hits, key=lambda n: (_norm_title(n.rsplit(".", 1)[0]) != want,
                                           -_region_score(n, rom), n))[:12]
    def libretro(r, folder):
        idx = _thumb_index(r, folder)
        return idx["ok"], [
            {"kind": "cover", "src": r + "/" + folder, "name": n,
             "url": "https://thumbnails.libretro.com/"
                    + urllib.parse.quote(r + "/" + folder + "/" + n)}
            for n in best(idx["names"])]

    def wiki():
        return True, [{"kind": "cover", "src": "wiki", "name": n, "url": u}
                      for n, u in wiki_covers(query, system)[:4]
                      if set(words) & set(_norm_title(n).split())
                      - {"the", "of", "and", "a"}]

    def labels(pack):
        idx = _label_index(pack)
        return bool(idx), [{"kind": "label", "src": pack, "name": n,
                            "url": label_url(pack, n)}
                           for n in (best(idx["names"]) if idx else [])]

    from concurrent.futures import ThreadPoolExecutor
    repo = system_info(system)[0]
    folders = ("Named_Boxarts", "Named_Titles")[:2 if system == "Arcade" else 1]
    with ThreadPoolExecutor(max_workers=6) as pool:
        asks = [pool.submit(libretro, r, f) for r in (
            [repo] + _ALT_REPOS.get(system, [])[:1] if repo else [])
            for f in folders]
        asks.append(pool.submit(wiki))
        asks += [pool.submit(labels, p) for p in LABEL_PACKS.get(system, [])]
        for ask in asks:
            try:
                ok, hits = ask.result()
                found += hits
                trouble = trouble or not ok
            except Exception:
                trouble = True
    return {"ok": True, "found": found, "trouble": trouble}


def clear_posters():
    """Throw away the posters and covers that can be downloaded again:
    (removed, covers kept). Kept are the ones chosen by hand, and the ones the
    usual search does not find, since nothing would bring those back."""
    removed = 0
    index = posters.load_real_poster_index()
    left = {}
    picks = picked_covers()
    names = {}
    for folder in (REAL_POSTER_DIR, GAME_POSTER_DIR):
        try:
            names[folder] = [e.name for e in os.scandir(folder) if e.is_file()]
        except OSError:
            names[folder] = []
    here = set(names[GAME_POSTER_DIR])
    keep = {n[:-4] for n in here if n.endswith(".png") and (
        n[:-4] in picks or n + ".old" in here
        or n[:-4] + ".miss4" in here or n[:-4] + ".misswiki" in here)}
    for folder, files in names.items():
        for name in files:
            stem = name.split(".")[0]
            if folder == GAME_POSTER_DIR:
                stay = stem in keep
            else:
                row = index.get(stem) or {}
                stay = not row.get("url")
                if stay and row:
                    left[stem] = row
            if stay:
                continue
            try:
                (folder / name).unlink()
                removed += 1
            except OSError:
                pass
    with posters._real_poster_lock:
        posters._real_poster_index = left
    posters.save_real_poster_index()
    return removed, len(keep)


def art_use(item, kind, src, name, url):
    """Save a picture picked from art_search. The old one is kept beside
    it as <file>.old."""
    system, gid = item.get("system", ""), item["id"]
    if kind == "label" and src in LABEL_PACKS.get(system, []):
        out = POSTER_DIR / "labels" / (gid + ".png")
        url, aside = label_url(src, name), []
    elif kind == "cover":
        out = GAME_POSTER_DIR / (gid + ".png")
        # scanned box fronts are shown before the cover, so step them aside
        aside = [POSTER_DIR / d / (gid + e) for d, e in (
            ("n64front", ".png"), ("boxfront", ".png"), ("x360front", ".png"),
            ("jewel", "-front.jpg"))]
        if src == "wiki":
            url = url if _wiki_picture_ok(url) else None
        else:
            repo, _, folder = src.rpartition("/")
            repos = [system_info(system)[0]] + _ALT_REPOS.get(system, [])
            url = None
            if repo in repos and folder in ("Named_Boxarts", "Named_Titles") \
                    and name in _thumb_index(repo, folder)["names"]:
                url = ("https://thumbnails.libretro.com/"
                       + urllib.parse.quote(src + "/" + name))
    else:
        url = None
    if not url:
        return {"ok": False, "error": "That picture is not available"}
    try:
        data = _art_get(url, 60)
    except Exception:
        return {"ok": False, "error": "Could not download that picture"}
    if not _is_picture(data):
        return {"ok": False, "error": "That picture is damaged"}
    for old in [out] + aside:
        keep = old.with_name(old.name + ".old")
        if old.is_file():
            if keep.exists():
                old.unlink()
            else:
                old.rename(keep)
    if not _save_picture(data, out):
        return {"ok": False, "error": "Could not save that picture"}
    if kind == "label":
        item["label"] = 1
    else:
        note_pick(gid)
    return {"ok": True}
