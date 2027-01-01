"""Games: systems, copies, folders and what can be played."""
import json
import os
import re
import time
import unicodedata
import urllib.error
import urllib.request
import zlib
import urllib.parse
from pathlib import Path

from .core import APP_DIR, CONFIG, POSTER_DIR, log
from .library import _longpath, _walk, clean_title, find_local_poster, item_id

# parts that load after this one; flexmedia/__init__.py hands these over
LATER = {
    "emulators": ("detect_emulators emulator_for_game"),
    "gamepictures": ("GAME_POSTER_DIR _archive_files gamepictures"),
    "artfinder": ("_is_picture"),
}

# Systems hidden from the Games systems view at the user's request
# (2026-12-28, v3.22). Nothing is deleted: the game files stay on
# disk and the scan still finds them - they are only filtered out
# of the library the UI shows. To bring a system back, remove its
# name from this set and relaunch (the app rescans on launch).
HIDDEN_SYSTEMS = set()

# Display order for the Games systems view (v3.25): chronological within
# the classic console generations, so every system sits where it belongs
# and none looks missing. Systems not listed sort after, by name.
SYSTEM_ORDER = [
    "Arcade", "Nintendo Entertainment System", "Game Boy",
    "Sega Genesis", "Super Nintendo", "Sega Game Gear", "Sega Saturn",
    "PlayStation", "Nintendo 64", "Game Boy Color", "Sega Dreamcast",
    "PlayStation 2", "Game Boy Advance", "Nintendo GameCube", "Xbox",
    "Nintendo DS", "PlayStation Portable", "Xbox 360", "Wii",
    "Nintendo 3DS", "PlayStation Vita", "Nintendo Switch",
    "Nintendo Switch 2",
]


_DISC_OWNER = {}  # disc entry id -> merged library entry id (v1.5)


# ---- doubles: the same game listed more than once ------------------
# Only tags that say WHICH COPY this is (region, language, revision, dump,
# beta, re-release) are ignored when comparing names. Any other tag, such
# as a publisher, a hack, a translation or a bonus disc, stays part of the
# name, so different games that share a title are never treated as doubles.
_REGION_WORDS = {
    "usa", "u", "us", "world", "w", "ju", "ue", "jue", "uk", "e", "eu",
    "europe", "j", "jp", "jpn", "japan", "asia", "australia", "canada",
    "brazil", "korea", "germany", "france", "spain", "italy", "sweden",
    "netherlands", "china", "taiwan", "hong kong", "latin america",
    "mexico", "scandinavia", "russia", "unknown", "g", "f", "s", "i", "k"}
_LANG_RE = re.compile(r"(?:[a-z]{2}(?:-[a-z]{2,4})?)(?:[,+](?:[a-z]{2}(?:-[a-z]{2,4})?))*$")
_COPY_TAG_RE = re.compile(
    r"(?:rev ?[0-9a-z.]*|v? ?\d+\.\d[\w.]*|v ?\d[\w.]*|prg ?\d|r\d|re|\d{1,2}[sm]|m\d{1,2}|\d{4,6}|[a-z]{1,2}-?\d{3}|pga\d\d|p\dh|r"
    r"|e-reader|steam version|genesis mini|later|greatest hits|platinum hits|n?dsi enhanced"
    r"|capcom town|capcom classics mini mix|disney classic games|namco museum archives.*"
    r"|(?:possible )?(?:beta|proto|prototype|demo|sample|kiosk|preview|promo)(?:[ -]?\w{1,2}|-[\d.]+)?"
    r"|\d{4}-\d\d(?:-\d\d)?|(?:january|february|march|april|may|june|july"
    r"|august|september|october|november|december)[ ,\d]*"
    r"|alt(?: \d+)?|reprint|sega channel|sega smash pack|steam|gog|eshop|base|nsp|xci"
    r"|(?:wii(?: ?u)? |wii and wii ?u |3ds )?(?:vc|virtual console)(?:[, ].*)?|.*switch online.*"
    r"|.*(?:classic|anniversary|legacy|mega|gems?|jam|retro|cowabunga) collection.*|classic mini.*|gamecube(?: edition)?"
    r"|sgb enhanced|gb compatible|cgb.*|rumble version|nonpdrm|made in \w+|\d+)$")
_COPY_BRACKET_RE = re.compile(
    r"(?:!|[abfhopt]\d*\w?|hm\d+|c|s|m\d*|[0-9a-f]{16}|v[\d.]+|pcs[a-z]\d+|\d[\d.]*|nup"
    r"|usa?|eu|jp|jpn|base|eshop|nonpdrm|nsp|xci)$")
_TAG_RE = re.compile(r"\(([^()]*)\)|\[([^\[\]]*)\]")


def double_key(g):
    """Name used to spot doubles inside one system."""
    stem = str(g.get("rom_stem") or g.get("title") or "")
    if g.get("system") == "Arcade":
        return stem.lower()  # set names are exact; clones differ
    keep = []

    def tag(m):
        raw = m.group(1) if m.group(1) is not None else m.group(2)
        t = raw.strip().lower()
        if m.group(2) is not None:
            known = _COPY_BRACKET_RE.match(t)
        else:
            words = [w.strip() for w in re.split(r"[,/]", t)]
            known = (not t or _LANG_RE.match(t) or _COPY_TAG_RE.match(t)
                     or all(w in _REGION_WORDS or _COPY_TAG_RE.match(w)
                            for w in words))
        if not known:
            keep.append(t)
        return " "

    base = _TAG_RE.sub(tag, stem)
    base = unicodedata.normalize("NFKD", base).replace("&", " and ")
    base = "".join(c for c in base if not unicodedata.combining(c)).lower()
    base = re.sub(r"[^\w+]+", " ", base.replace("'", "")
                  .replace("\u2019", "")).strip()
    # "Zelda, The - X" and "The Zelda - X" are the same name.
    base = re.sub(r"\b(the|a|an)\b", " ", base)
    base = " ".join(base.split())
    if not base:
        return stem.lower()
    return base + "".join(" (%s)" % k for k in sorted(keep))


def _double_rank(g):
    """Highest = the copy to keep: finished, clean, home region, newest."""
    s = str(g.get("rom_stem") or "").lower()
    tags = [a or b for a, b in _TAG_RE.findall(s)]
    words = {w.strip() for t in tags for w in re.split(r"[,/]", t)}
    unfinished = any(re.match(r"(?:possible )?(?:beta|proto|demo|sample|"
                              r"kiosk|preview|promo)", t) for t in tags)
    bad = bool(re.search(r"\[(?:[abfhopt]\d*\w?|hm\d+)\]", s))
    rerelease = any(re.search(r"collection|virtual console|\bvc\b|switch "
                              r"online|sega channel|smash pack|mini|steam|e-reader|"
                              r"capcom town|disney classic|museum", t)
                    for t in tags)
    region = (3 if words & {"usa", "u", "us", "world", "w", "ju", "ue", "jue"}
              else 2 if not words & _REGION_WORDS
              else 1 if words & {"europe", "e", "eu", "uk"} else 0)
    rev = re.search(r"\((?:rev ?|v ?)([0-9a-z.]+)\)", s)
    folder = str(g.get("system_folder") or "").lower()
    emu = str(g.get("emulator") or "").lower()
    return (not unfinished, not bad, region, not rerelease,
            "[!]" in s, bool(emu) and emu in folder,
            [int(x) if x.isdigit() else 0 if not x else ord(x[0]) - 96
             for x in re.split(r"\.", rev.group(1))] if rev else [],
            bool(g.get("label")), int(g.get("size") or 0), str(g.get("path")))


def mark_doubles(games):
    """Flag every extra copy with the id of the one that stays."""
    groups = {}
    for g in games:
        g.pop("double_of", None)
        g.pop("doubles", None)
        groups.setdefault((g.get("system"), double_key(g)), []).append(g)
    for members in groups.values():
        if len(members) > 1:
            best = max(members, key=_double_rank)
            best["doubles"] = len(members) - 1
            for g in members:
                if g is not best:
                    g["double_of"] = best["id"]


# ---- arcade: MAME files are called "sfiii3"; Arcade Database
# (adb.arcadeitalia.net) knows the real name and has the lit sign (marquee),
# a screenshot and a short gameplay video of most games.
ARCADE_PATH = APP_DIR / "arcade.json"
ARCADE_DIR = POSTER_DIR / "arcade"
ARCADE_SITE = "https://adb.arcadeitalia.net/"
ARCADE_VIDEOS = ("mamearcade-video-snaps", "mame-video-snaps-sq")
_arcade = {}


def _arcade_rom(g):
    return str(g.get("rom_stem") or "").strip().lower()


def _arcade_load():
    if not _arcade and ARCADE_PATH.is_file():
        try:
            _arcade.update(json.loads(ARCADE_PATH.read_text(encoding="utf-8")))
        except Exception:
            pass


def _arcade_get(url, timeout=25):
    import gzip
    req = urllib.request.Request(url, headers={"User-Agent": "FlexMedia"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = resp.read(40 * 1024 * 1024)
    return gzip.decompress(data) if data[:2] == b"\x1f\x8b" else data


def note_arcade(games):
    """Real names and which pictures there are, from what is on disk."""
    _arcade_load()
    names = None
    for g in games:
        if g.get("system") != "Arcade":
            continue
        rom = _arcade_rom(g)
        info = _arcade.get(rom) or {}
        title = info.get("title") or ""
        if not title:
            if names is None:
                names = gamepictures._mame_titles_cache or {}
                cache = GAME_POSTER_DIR / "_mame_titles.json"
                if not names and cache.is_file():
                    try:
                        names = json.loads(cache.read_text(encoding="utf-8"))
                    except Exception:
                        names = {}
            title = re.sub(r"\s*[\(\[].*$", "", str(names.get(rom) or ""))
        if title:
            g["title"] = title
        if info.get("year"):
            g["year"] = g.get("year") or (
                int(info["year"]) if str(info["year"]).isdigit() else None)
        g["sign"] = info.get("marquee") or 0
        g["scr"] = info.get("screen") or 0


def fetch_arcade(games):
    """Look up arcade games not asked about before, one at a time."""
    _arcade_load()
    if any(g.get("system") == "Arcade" for g in games):
        _archive_files(ARCADE_VIDEOS[0])   # so the first preview is quick
    fresh = 0
    for g in games:
        rom = _arcade_rom(g)
        if g.get("system") != "Arcade" or not rom or rom in _arcade:
            continue
        if fresh >= 200 or not re.fullmatch(r"[a-z0-9_]{1,24}", rom):
            continue
        try:
            rows = json.loads(_arcade_get(
                ARCADE_SITE + "service_scraper.php?ajax=query_mame&lang=en"
                "&game_name=" + rom)).get("result") or [{}]
        except Exception as exc:
            log("arcade: stopped looking (%r)" % exc)
            break
        row = rows[0]
        info = {"title": row.get("short_title") or "",
                "year": row.get("year") or "",
                "maker": row.get("manufacturer") or "",
                "parent": row.get("cloneof") or ""}
        for kind, key, ext in (("marquee", "marquee", ".jpg"),
                               ("ingame", "screen", ".png")):
            for name in (rom, info["parent"]):
                if not name or info.get(key) or not info["title"]:
                    continue
                try:
                    data = _arcade_get("%smedia/mame/machines/%s/%s"
                                       % (ARCADE_SITE, name, kind))
                    if _is_picture(data):
                        ARCADE_DIR.mkdir(parents=True, exist_ok=True)
                        (ARCADE_DIR / ("%s-%s%s" % (rom, kind, ext))
                         ).write_bytes(data)
                        info[key] = 1
                except urllib.error.HTTPError as exc:
                    if exc.code != 404:      # busy: leave the rest for later
                        info = None
                        break
                except Exception:
                    info = None
                    break
            if info is None:
                break
        if info is None:
            log("arcade: the site is busy, carrying on next time")
            break
        _arcade[rom] = info
        fresh += 1
        if fresh % 25 == 0:
            ARCADE_PATH.write_text(json.dumps(_arcade), encoding="utf-8")
        time.sleep(4)
    if fresh:
        ARCADE_PATH.write_text(json.dumps(_arcade), encoding="utf-8")
        note_arcade(games)
        log("arcade: %d games looked up" % fresh)


GB_KINDS_PATH = APP_DIR / "gb-cartridges.json"
_gb_kinds = {}


def gb_cart_kind(path):
    """"black" (plays on both), "clear" (Color only) or "gray", from the
    byte every Game Boy game carries at 0x143."""
    import zipfile
    exts = (".gb", ".gbc", ".cgb", ".sgb")
    try:
        if str(path).lower().endswith(".zip"):
            with zipfile.ZipFile(path) as box:
                names = [i for i in box.infolist()
                         if i.filename.lower().endswith(exts)]
                with box.open(max(names, key=lambda i: i.file_size)) as fh:
                    head = fh.read(0x150)
        elif str(path).lower().endswith(exts):
            with open(path, "rb") as fh:
                head = fh.read(0x150)
        else:
            return ""
        flag = head[0x143]
        return "clear" if flag & 0xC0 == 0xC0 else \
            "black" if flag & 0x80 else "gray"
    except Exception:
        return ""


def note_gb_kinds(games, read=False):
    """Put the kind on each Game Boy game; read=True opens files not seen
    before (in the background, once per game)."""
    if not _gb_kinds and GB_KINDS_PATH.is_file():
        try:
            _gb_kinds.update(json.loads(
                GB_KINDS_PATH.read_text(encoding="utf-8")))
        except Exception:
            pass
    fresh = 0
    for g in games:
        if g.get("system") not in ("Game Boy", "Game Boy Color"):
            continue
        if read and g["id"] not in _gb_kinds:
            _gb_kinds[g["id"]] = gb_cart_kind(g.get("path") or "")
            fresh += 1
        if _gb_kinds.get(g["id"]):
            g["shell"] = _gb_kinds[g["id"]]
    if fresh:
        GB_KINDS_PATH.write_text(json.dumps(_gb_kinds), encoding="utf-8")
        log("game boy cartridges read: %d" % fresh)


# ------------------------------------------------------------- games
# Recursive scan of the Games folder (excluding Video): each top folder is a
# system, ROMs may sit in subfolders. Custom\UGC is NOT scanned.
ROM_EXTS = {".zip", ".7z", ".nes", ".fds", ".sfc", ".smc", ".n64", ".z64",
            ".v64", ".gb", ".gbc", ".gba", ".nds", ".3ds", ".cia", ".iso",
            ".chd", ".cue", ".gdi", ".cdi", ".nrg", ".mdf", ".adf", ".d64",
            ".t64", ".prg", ".crt", ".tap", ".dsk", ".a26", ".a52", ".a78",
            ".lnx", ".jag", ".ws", ".wsc", ".pce", ".sgx", ".gg", ".sms",
            ".md", ".gen", ".32x", ".gcm", ".rvz", ".wbfs", ".wud", ".wux",
            ".xci", ".nsp", ".nup", ".xbe", ".xex", ".wad", ".vpk", ".pbp", ".cso",
            ".m3u", ".vpx", ".bin", ".img", ".rom", ".smd", ".bs", ".st",
            ".ipf", ".hdf", ".lha", ".adf", ".d81", ".g64", ".nib", ".woz",
            ".po", ".do", ".dsk", ".atr", ".xfd", ".cas", ".col", ".int",
            ".vec", ".ngp", ".ngc", ".o2", ".min", ".sv", ".vb", ".elf",
            ".pkg", ".nsz", ".xcz", ".wia", ".rpx", ".ccd", ".dax", ".cci",
            ".cxi", ".3dsx", ".xiso", ".gcz"}
NON_GAME_FOLDERS = ("video", "custom poster", "poster", "stickers", "music",
                    "tv shows", "videos", "window capture", "vinyl record")

def normalize_system(folder_name):
    name = folder_name.strip()
    name = re.sub(r"^Saga\b", "Sega", name)
    name = re.sub(r"\s*\([^)]*\)\s*$", "", name).strip()
    name = re.sub(r"\s*\([^)]*\)\s*$", "", name).strip()
    fixes = {
        "playstation": "PlayStation", "playstation 2": "PlayStation 2",
        "sony playstation": "PlayStation", "sony playstation 2": "PlayStation 2",
        "sony playstation 3": "PlayStation 3", "sony playstation 4": "PlayStation 4",
        "sony playstation 5": "PlayStation 5", "playstation portable": "PlayStation Portable",
        "sony psp": "PlayStation Portable", "playstation vita": "PlayStation Vita",
        "nes": "Nintendo Entertainment System",
        "nintendo entertainment system": "Nintendo Entertainment System",
        "super nintendo entertainment system": "Super Nintendo",
        "nintendo game boy": "Game Boy", "nintendo game boy color": "Game Boy Color",
        "nintendo game boy advance": "Game Boy Advance",
        "microsoft xbox": "Xbox", "microsoft xbox 360": "Xbox 360",
        "microsoft xbox one": "Xbox One", "saga dreamcast": "Sega Dreamcast",
        "dreamcast-naomi-atomiswave": "Sega Dreamcast",
        "sega megadrive": "Sega Genesis", "sega genesis sonic knuckles+": "Sega Genesis",
        "arcade": "Arcade", "mame": "Arcade", "mame vertical": "Arcade",
        "pinball fx": "Pinball", "pinball vpx": "Pinball",
        "switch 2": "Nintendo Switch 2", "nintendo switch 2": "Nintendo Switch 2",
        "switch": "Nintendo Switch",
    }
    if name.lower() in fixes:
        return fixes[name.lower()]
    key = re.sub(r"[^a-z0-9]", "", name.lower())
    if key.startswith("commodore64"):
        return "Commodore 64"
    return SYSTEM_ALIASES.get(key, name)


# Other spellings of each system, so folders named the way RetroArch,
# EmulationStation or No-Intro name them get the same art and animations.
# Compared in lower case with spaces and punctuation removed.
SYSTEM_ALIASES = {alias: system for system, names in {
    "Nintendo Entertainment System": "nes nintendones nintendonintendoentertainmentsystem",
    "Nintendo Famicom": "famicom nintendofamicom fds familycomputer familycomputerdisksystem nintendofamilycomputerdisksystem famicomdisksystem",
    "Super Nintendo": "snes sfc supernes superfamicom supernintendo nintendosnes nintendosuperfamicom supernintendoentertainmentsystem nintendosupernintendoentertainmentsystem",
    "Nintendo 64": "n64 nintendo64 nintendon64 nintendonintendo64",
    "Nintendo 64DD": "n64dd 64dd nintendo64dd nintendonintendo64dd",
    "Game Boy": "gb gameboy nintendogameboy",
    "Game Boy Color": "gbc gameboycolor gameboycolour nintendogameboycolor",
    "Game Boy Advance": "gba gameboyadvance gameboyadvanced nintendogameboyadvance",
    "Nintendo DS": "nds ds nintendods nintendonintendods",
    "Nintendo 3DS": "3ds n3ds nintendo3ds nintendonintendo3ds",
    "Nintendo GameCube": "gc ngc gamecube nintendogamecube",
    "Wii": "wii nintendowii",
    "Nintendo Wii U": "wiiu nintendowiiu",
    "Nintendo Switch": "nsw nintendoswitch nintendonintendoswitch",
    "Nintendo Switch 2": "switch2 nintendoswitch2",
    "Nintendo Virtual Boy": "vb virtualboy nintendovirtualboy",
    "Nintendo Game & Watch": "gw gameandwatch gamewatch nintendogamewatch nintendogameandwatch",
    "Sega Genesis": "genesis megadrive md segagenesis segamegadrive segamegadrivegenesis genesismegadrive megadrivegenesis",
    "Sega Master System": "sms mastersystem segamastersystem segamastersystemmarkiii",
    "Sega Game Gear": "gg gamegear segagamegear",
    "Sega CD": "segacd megacd segamegacd segamegacdsegacd",
    "Sega 32X": "32x sega32x segamegadrive32x",
    "Sega Saturn": "saturn segasaturn",
    "Sega Dreamcast": "dc dreamcast segadreamcast",
    "Sega Naomi": "naomi seganaomi", "Sega Naomi 2": "naomi2 seganaomi2",
    "Sammy Atomiswave": "atomiswave sammyatomiswave",
    "PlayStation": "psx ps1 psone playstation1 sonyplaystation1",
    "PlayStation 2": "ps2 sonyps2", "PlayStation 3": "ps3 sonyps3 playstation3 sonyplaystation3",
    "PlayStation 4": "ps4 playstation4", "PlayStation 5": "ps5 playstation5",
    "PlayStation Portable": "psp sonyplaystationportable",
    "PlayStation Vita": "psv psvita vita sonyplaystationvita sonypsvita",
    "Xbox": "xbox originalxbox", "Xbox 360": "x360 xbox360", "Xbox One": "xbone xboxone",
    "Arcade": "fbneo fba finalburnneo mame2003 mame2003plus cps cps1 cps2 cps3",
    "Atari 2600": "a26 a2600 2600 atari2600 atarivcs",
    "Atari 5200": "a52 a5200 5200 atari5200", "Atari 7800": "a78 a7800 7800 atari7800",
    "Atari Jaguar": "jaguar atarijaguar", "Atari Lynx": "lynx atarilynx",
    "NEC PC Engine": "pce pcengine necpcengine",
    "NEC TurboGrafx-16": "tg16 turbografx turbografx16 necturbografx16 necpcengineturbografx16",
    "NEC TurboGrafx-CD": "tgcd pcecd pcenginecd turbografxcd necturbografxcd necpcenginecd necpcenginecdturbografxcd",
    "NEC PC Engine SuperGrafx": "sgx supergrafx pcenginesupergrafx necpcenginesupergrafx",
    "NEC PC-FX": "pcfx necpcfx",
    "Bandai WonderSwan": "ws wonderswan bandaiwonderswan",
    "Bandai WonderSwan Color": "wsc wonderswancolor bandaiwonderswancolor",
    "SNK Neo Geo AES": "neogeo aes neogeoaes snkneogeo snkneogeoaes",
    "SNK Neo Geo CD": "neogeocd snkneogeocd neocd",
    "SNK Neo Geo Pocket": "ngp neogeopocket snkneogeopocket",
    "SNK Neo Geo Pocket Color": "ngpc neogeopocketcolor snkneogeopocketcolor",
    "Commodore 64": "c64", "Commodore Amiga": "amiga commodoreamiga",
    "Commodore Amiga CD32": "cd32 amigacd32 commodoreamigacd32 commodorecd32",
    "Philips CD-i": "cdi philipscdi",
    "3DO Interactive Multiplayer": "3do panasonic3do the3docompany3do 3dointeractivemultiplayer",
    "ColecoVision": "coleco colecovision colecocolecovision",
    "Mattel Intellivision": "intv intellivision mattelintellivision",
    "GCE Vectrex": "vectrex gcevectrex", "Apple II": "apple2 appleii appleappleii",
    "MSX": "msx msx1 microsoftmsx", "MSX2": "msx2 microsoftmsx2",
    "ScummVM": "scummvm", "PC": "pc dos msdos pcgames",
}.items() for alias in names.split()}

# system -> (libretro box-art repo, retroarch core candidates, standalone)
SYSTEM_MAP = {
    "Nintendo Entertainment System": ("Nintendo - Nintendo Entertainment System", ["nestopia", "mesen", "quicknes"], None),
    "Nintendo Famicom": ("Nintendo - Family Computer Disk System", ["nestopia", "mesen"], None),
    "Super Nintendo": ("Nintendo - Super Nintendo Entertainment System", ["snes9x", "bsnes", "mesen-s"], None),
    "Nintendo 64": ("Nintendo - Nintendo 64", ["mupen64plus_next", "parallel_n64"], None),
    "Nintendo 64DD": ("Nintendo - Nintendo 64DD", ["mupen64plus_next"], None),
    "Game Boy": ("Nintendo - Game Boy", ["gambatte", "mgba", "gearboy"], None),
    "Game Boy Color": ("Nintendo - Game Boy Color", ["gambatte", "mgba"], None),
    "Game Boy Advance": ("Nintendo - Game Boy Advance", ["mgba", "vbam", "vba_next"], None),
    "Nintendo DS": ("Nintendo - Nintendo DS", ["melonds", "desmume", "melondsds"], None),
    "Nintendo 3DS": ("Nintendo - Nintendo 3DS", ["citra", "citra2018"], None),
    "Nintendo GameCube": ("Nintendo - GameCube", ["dolphin"], None),
    "Nintendo Wii": ("Nintendo - Wii", ["dolphin"], None),
    "Wii": ("Nintendo - Wii", ["dolphin"], None),
    "Nintendo Wii U": ("Nintendo - Wii U", ["cemu"], "cemu"),
    "Nintendo Switch": ("Nintendo - Nintendo Switch", [], None),
    "Nintendo Switch 2": (None, [], None),
    "Nintendo Virtual Boy": ("Nintendo - Virtual Boy", ["mednafen_vb"], None),
    "Sega Genesis": ("Sega - Mega Drive - Genesis", ["genesis_plus_gx", "picodrive"], None),
    "Sega Master System": ("Sega - Master System - Mark III", ["genesis_plus_gx", "gearsystem"], None),
    "Sega Game Gear": ("Sega - Game Gear", ["genesis_plus_gx", "gearsystem"], None),
    "Sega CD": ("Sega - Mega-CD - Sega CD", ["genesis_plus_gx", "picodrive"], None),
    "Sega 32X": ("Sega - 32X", ["picodrive"], None),
    "Sega Saturn": ("Sega - Saturn", ["mednafen_saturn", "kronos", "yabasanshiro", "yabause"], None),
    "Sega Dreamcast": ("Sega - Dreamcast", ["flycast"], "flycast"),
    "Sega Naomi": ("Sega - Naomi", ["flycast"], "flycast"),
    "Sega Naomi 2": ("Sega - Naomi", ["flycast"], "flycast"),
    "Sammy Atomiswave": ("Sammy - Atomiswave", ["flycast"], "flycast"),
    "PlayStation": ("Sony - PlayStation", ["mednafen_psx_hw", "swanstation", "pcsx_rearmed"], "duckstation"),
    "PlayStation 2": ("Sony - PlayStation 2", ["pcsx2"], None),
    "PlayStation 3": ("Sony - PlayStation 3", [], None),
    "PlayStation Portable": ("Sony - PlayStation Portable", ["ppsspp"], None),
    "PlayStation Vita": ("Sony - PlayStation Vita", [], None),
    "Xbox": ("Microsoft - Xbox", ["xemu"], "xemu"),
    "Xbox 360": ("Microsoft - Xbox 360", ["xenia_edge"], "xenia"),
    "Arcade": ("MAME", ["mame", "fbneo", "mame2003_plus"], "mame"),
    "Atari 2600": ("Atari - 2600", ["stella", "stella2014"], None),
    "Atari 5200": ("Atari - 5200", ["atari800"], None),
    "Atari 7800": ("Atari - 7800", ["prosystem"], None),
    "Atari Jaguar": ("Atari - Jaguar", ["virtualjaguar"], None),
    "Atari Lynx": ("Atari - Lynx", ["handy", "mednafen_lynx"], None),
    "NEC PC Engine": ("NEC - PC Engine - TurboGrafx 16", ["mednafen_pce", "mednafen_pce_fast"], None),
    "NEC TurboGrafx-16": ("NEC - PC Engine - TurboGrafx 16", ["mednafen_pce", "mednafen_pce_fast"], None),
    "NEC TurboGrafx-CD": ("NEC - PC Engine CD - TurboGrafx-CD", ["mednafen_pce", "mednafen_pce_fast"], None),
    "NEC PC Engine SuperGrafx": ("NEC - PC Engine SuperGrafx", ["mednafen_supergrafx"], None),
    "NEC PC-FX": ("NEC - PC-FX", ["mednafen_pcfx"], None),
    "Bandai WonderSwan Color": ("Bandai - WonderSwan Color", ["mednafen_wswan"], None),
    "SNK Neo Geo AES": ("SNK - Neo Geo", ["fbneo"], None),
    "Commodore 64": ("Commodore - 64", ["vice_x64sc", "vice_x64"], None),
    "Commodore Amiga": ("Commodore - Amiga", ["puae", "puae2021"], None),
    "Philips CD-i": ("Philips - CD-i", ["cdi2015", "same_cdi"], None),
    "3DO Interactive Multiplayer": ("The 3DO Company - 3DO", ["opera"], None),
    "ColecoVision": ("Coleco - ColecoVision", ["bluemsx", "gearcoleco"], None),
    "Mattel Intellivision": ("Mattel - Intellivision", ["freeintv"], None),
    "GCE Vectrex": ("GCE - Vectrex", ["vecx"], None),
    "Apple II": ("Apple - Apple II", [], None),
    "Pinball": (None, [], "vpinball"),
    "ScummVM": ("ScummVM", ["scummvm"], None),
}
SYSTEM_MAP.update({
    "Bandai WonderSwan": ("Bandai - WonderSwan", ["mednafen_wswan"], None),
    "SNK Neo Geo CD": ("SNK - Neo Geo CD", ["neocd"], None),
    "SNK Neo Geo Pocket": ("SNK - Neo Geo Pocket", ["mednafen_ngp"], None),
    "SNK Neo Geo Pocket Color": ("SNK - Neo Geo Pocket Color", ["mednafen_ngp"], None),
    "Commodore Amiga CD32": ("Commodore - CD32", ["puae"], None),
    "MSX": ("Microsoft - MSX", ["bluemsx", "fmsx"], None),
    "MSX2": ("Microsoft - MSX2", ["bluemsx", "fmsx"], None),
    "Nintendo Game & Watch": ("Handheld Electronic Game", ["gw"], None),
})
# An emulator saved under an older folder spelling keeps working.
for _old, _val in list((CONFIG.get("emulators") or {}).items()):
    CONFIG["emulators"].setdefault(normalize_system(_old), _val)


# Commodore 64 variant folders normalize with suffixes left; map by prefix.
def system_info(system):
    if system in SYSTEM_MAP:
        return SYSTEM_MAP[system]
    for prefix, info in SYSTEM_MAP.items():
        if system.lower().startswith(prefix.lower()):
            return info
    return (None, [], None)

# No emulator paths are baked in. Users set their own emulator per
# system in Settings; RetroArch next to the Games folder is the
# auto-detected fallback.
INDIVIDUAL_EMULATORS = {}
EMULATOR_NOTES = {}

def clean_game_title(filename):
    stem = Path(filename).stem
    title = re.sub(r"\s*[\(\[][^\)\]]*[\)\]]", "", stem).strip()
    title = re.sub(r"\s+", " ", title)
    return title or stem

EXTRA_GAME_ROOTS = []

# PCSX2 launchable disc formats. PS2 CD games ship as .bin + .cue
# pairs, but PCSX2 cannot open the .cue sheet (verified 2026-12-28:
# Bloody Roar 3 .cue -> Startup Error) - it launches the .bin.
# Listing both made doubles, so for PlayStation 2 only the file
# PCSX2 actually launches is listed (.iso DVD, .bin CD, compressed).
PS2_PLAYABLE_EXTS = {".iso", ".bin", ".chd", ".cso", ".zso", ".gz",
                     ".mdf", ".nrg", ".img"}

# Per-system launchable formats (verified in the 2026-12-28 every-system
# launch test). Listing every ROM_EXTS hit made doubles/junk:
# - PlayStation .bin+.cue pairs listed twice (DuckStation wants .cue;
#   an orphan .bin with no .cue still lists, see scan_games).
# - GameCube extracted-mod folders (.bin/.adf innards) listed as games.
# - Switch 2 folder holds an emulator .zip next to the .nup games.
# - Dreamcast .bin track files next to .chd/.gdi images.
SYSTEM_PLAYABLE_EXTS = {
    "PlayStation": {".cue", ".chd", ".iso", ".pbp", ".m3u", ".ccd"},
    "PlayStation 2": PS2_PLAYABLE_EXTS,
    "PlayStation 3": {".iso", ".pkg"},
    "Nintendo GameCube": {".iso", ".rvz", ".gcm", ".gcz", ".wbfs", ".ciso",
                          ".wia"},
    "Wii": {".wbfs", ".rvz", ".iso", ".wia", ".gcz", ".ciso", ".wad"},
    "Nintendo Wii": {".wbfs", ".rvz", ".iso", ".wia", ".gcz", ".ciso", ".wad"},
    "Sega Dreamcast": {".chd", ".gdi", ".cdi", ".cue", ".m3u"},
    "Xbox": {".iso", ".xiso"},
    "Xbox 360": {".iso"},
    "Nintendo Switch 2": {".nup", ".xci", ".nsp", ".nsz", ".xcz"},
    "Nintendo Switch": {".nup", ".xci", ".nsp", ".nsz", ".xcz"},
}
# CD systems: the .bin tracks beside a .cue are not separate games.
for _s in ("Sega CD", "NEC TurboGrafx-CD", "NEC PC-FX", "Philips CD-i",
           "3DO Interactive Multiplayer", "SNK Neo Geo CD",
           "Commodore Amiga CD32"):
    SYSTEM_PLAYABLE_EXTS[_s] = {".cue", ".chd", ".iso", ".m3u", ".ccd", ".zip", ".7z"}

# ROM types that belong to exactly one system. Used to put a game that was
# saved in the wrong folder under the system it really runs on.
ROM_HOME = {"nes": "Nintendo Entertainment System", "sfc": "Super Nintendo",
            "smc": "Super Nintendo", "gb": "Game Boy", "gbc": "Game Boy Color",
            "gba": "Game Boy Advance", "nds": "Nintendo DS",
            "z64": "Nintendo 64", "n64": "Nintendo 64", "v64": "Nintendo 64",
            "gg": "Sega Game Gear", "sms": "Sega Master System",
            "smd": "Sega Genesis", "gen": "Sega Genesis",
            "a26": "Atari 2600", "a78": "Atari 7800", "lnx": "Atari Lynx"}
# Systems whose files are near enough alike that the folder decides.
_ROM_FAMILIES = [{"Game Boy", "Game Boy Color"},
                 {"Nintendo Entertainment System", "Nintendo Famicom"},
                 {"Nintendo 64", "Nintendo 64DD"},
                 {"Sega Genesis", "Sega 32X", "Sega CD"},
                 {"Sega Game Gear", "Sega Master System"},
                 {"Atari 2600", "Atari 7800"}]
ZIPCHECK_PATH = APP_DIR / "zipcheck.json"
_WIN_NAME_RE = re.compile(r"windows|win[-_ ]?(?:32|64|x64|x86)|x86_64|setup|installer", re.I)


def _zip_verdict(path, system):
    """System name a zipped game belongs to, or "" for not a game."""
    import zipfile
    with zipfile.ZipFile(path) as z:
        names = [n for n in z.namelist() if not n.endswith("/")]
    exts = {n.rsplit(".", 1)[-1].lower() for n in names if "." in n}
    homes = {ROM_HOME[e] for e in exts if e in ROM_HOME}
    if homes:
        family = next((f for f in _ROM_FAMILIES if system in f), {system})
        return system if homes & family or len(homes) > 1 else homes.pop()
    if exts & {"exe", "dll", "msi", "ugc"}:
        return ""  # a program or an art pack
    if exts and exts <= {"zip", "7z", "rar"} and any(
            _WIN_NAME_RE.search(n) for n in names + [Path(path).name]):
        return ""
    return system


def real_system(path, system, size, mtime, seen):
    """Where a file in a system folder belongs; "" when it is no game."""
    ext = path.suffix.lower().lstrip(".")
    if system == "Arcade":
        # A .chd in a folder named after a set is that set's disk image.
        if ext == "chd" and any((path.parent.parent / (path.parent.name + e))
                                .is_file() for e in (".zip", ".7z")):
            return ""
        return system
    if system not in ROM_HOME.values():
        return system
    if ext in ROM_HOME:
        home = ROM_HOME[ext]
        family = next((f for f in _ROM_FAMILIES if system in f), {system})
        return system if home in family else home
    if ext != "zip":
        return system
    key = str(path)
    old = seen["old"].get(key)
    if old and old[:3] == [size, mtime, system]:
        verdict = old[3]
    else:
        try:
            verdict = _zip_verdict(path, system)
        except Exception:
            return system  # unreadable just now: trust the folder
    seen["new"][key] = [size, mtime, system, verdict]
    return verdict


def xbox_download(p):
    """An Xbox 360 package (arcade game, or a disc game as a download)."""
    if p.suffix or p.parent.name.upper() not in (
            "000D0000", "00007000", "00004000", "00080000"):
        return False
    try:
        with open(p, "rb") as f:
            return f.read(4) in (b"LIVE", b"PIRS", b"CON ")
    except OSError:
        return False


# The insides of an unpacked game or of a program: thousands of folders, never a game.
_NOT_GAMES = {"romfs", "exefs", "node_modules", "site-packages", "__pycache__"}


class _QuietFolders:
    """Remembers big folders without a single game in them (a program kept
    next to the games), so they are not read to the bottom at every start.
    One is looked at again when something in it changes, or on a Rescan."""
    everywhere = False
    path = APP_DIR / "no-games.json"

    def __init__(self, root):
        self.root, self.count, self.games, self.skipped = str(root), {}, set(), {}
        try:
            self.old = json.loads(self.path.read_text(encoding="utf-8"))
        except Exception:
            self.old = {}

    @staticmethod
    def stamp(folder):
        """Changes when something is added, removed or renamed in it or one below."""
        try:
            with os.scandir(_longpath(folder)) as rows:
                return zlib.crc32(repr(sorted((e.name, int(e.stat().st_mtime)) for e in rows)).encode("utf-8", "replace"))
        except OSError:
            return None

    def _top(self, folder):
        rest = str(folder)[len(self.root):].strip("\\/")
        return rest.replace("/", "\\").split("\\")[0] if rest else ""

    def look(self, folder, dirnames):
        top = self._top(folder)
        if top:
            self.count[top] = self.count.get(top, 0) + 1
        elif not self.everywhere:
            for d in list(dirnames):
                full = os.path.join(self.root, d)
                if full in self.old and self.old[full] == self.stamp(full):
                    self.skipped[full] = self.old[full]
                    dirnames.remove(d)

    def found(self, folder):
        self.games.add(self._top(folder))

    def keep(self):
        now = {k: v for k, v in self.old.items() if not k.startswith(self.root + os.sep)}
        now.update(self.skipped)
        for top, n in self.count.items():
            if n > 40 and top not in self.games:
                full = os.path.join(self.root, top)
                now[full] = self.stamp(full)
        if now != self.old:
            try:
                self.path.write_text(json.dumps(now), encoding="utf-8")
            except OSError:
                pass


# ---- where people keep their games -------------------------------------
# A folder named after its console settles it. Otherwise (everything in one
# folder, a folder per game, or sorted by maker first) the file itself says.
_KNOWN_SYSTEMS = set(SYSTEM_MAP) | set(SYSTEM_ALIASES.values())
_FOLDER_NOISE = re.compile(
    r"\b(my|all|the|roms?|romsets?|games?|isos?|discs?|disks?|collection|library|"
    r"sets?|backups?|files|complete|full|usa|english|folder)\b", re.I)
_SIDE_FOLDERS = {"emulators", "emulator", "bios", "saves", "save", "savestates", "states", "screenshots",
                 "cheats", "cores", "manuals", "images", "media", "artwork", "boxart", "themes", "system"}
_OWN_EXT = dict(ROM_HOME, fds="Nintendo Famicom", **{
    "32x": "Sega 32X", "3ds": "Nintendo 3DS", "cia": "Nintendo 3DS", "cci": "Nintendo 3DS", "cxi": "Nintendo 3DS",
    "3dsx": "Nintendo 3DS", "xci": "Nintendo Switch", "nsp": "Nintendo Switch", "nsz": "Nintendo Switch",
    "xcz": "Nintendo Switch", "wbfs": "Wii", "gcm": "Nintendo GameCube", "wud": "Nintendo Wii U",
    "wux": "Nintendo Wii U", "rpx": "Nintendo Wii U", "gdi": "Sega Dreamcast", "cdi": "Sega Dreamcast",
    "cso": "PlayStation Portable", "dax": "PlayStation Portable", "vpk": "PlayStation Vita", "xiso": "Xbox",
    "a52": "Atari 5200", "jag": "Atari Jaguar", "pce": "NEC TurboGrafx-16", "sgx": "NEC PC Engine SuperGrafx",
    "ws": "Bandai WonderSwan", "wsc": "Bandai WonderSwan Color", "ngp": "SNK Neo Geo Pocket",
    "ngc": "SNK Neo Geo Pocket Color", "vb": "Nintendo Virtual Boy", "vec": "GCE Vectrex",
    "col": "ColecoVision", "d64": "Commodore 64", "t64": "Commodore 64", "d81": "Commodore 64",
    "g64": "Commodore 64", "adf": "Commodore Amiga", "ipf": "Commodore Amiga", "woz": "Apple II", "vpx": "Pinball"})
_DISC_ONLY = {"PlayStation", "PlayStation 2", "PlayStation 3", "Nintendo GameCube", "Wii", "Nintendo Wii",
              "Sega Dreamcast", "Xbox", "Xbox 360"}
GAMES_LEFT = {}


def known_system(folder_name):
    """The console a folder is named after, or ""."""
    name = normalize_system(folder_name)
    if name in _KNOWN_SYSTEMS:
        return name
    plain = " ".join(_FOLDER_NOISE.sub(" ", re.sub(r"[\[\]{}_+]", " ", folder_name)).split()).strip(" -")
    name = normalize_system(plain) if plain else ""
    return name if name in _KNOWN_SYSTEMS else ""


class _GamePlace:
    """One folder to look through: its console, or guess=True to go by each file."""
    def __init__(self, name, path, system, skip=(), guess=False):
        self.name, self.path, self.system, self.guess = name, str(path), system, guess
        self.skip = {str(s).lower() for s in skip}


def _side_folder(name):
    low = name.lower()
    return low.startswith(".") or low in _SIDE_FOLDERS or low in _NOT_GAMES or \
        any(low.startswith(p) for p in NON_GAME_FOLDERS)


def _consoles_below(path, depth):
    """Folders named after a console, up to this many levels further down."""
    out = []
    try:
        with os.scandir(_longpath(path)) as rows:
            subs = sorted(e.name for e in rows if e.is_dir())
    except OSError:
        return out
    for n in subs:
        full = os.path.join(str(path), n)
        if _side_folder(n):
            continue
        system = known_system(n)
        if system:
            out.append((n, full, system))
        elif depth > 1:
            out += _consoles_below(full, depth - 1)
    return out


def game_places(root, top):
    dirs = [e for e in sorted(top, key=lambda e: e.name.lower())
            if e.is_dir() and not e.name.startswith(".") and
            not any(e.name.lower().startswith(p) for p in NON_GAME_FOLDERS)]
    off = [e.path for e in top if e.is_dir() and _side_folder(e.name) and not known_system(e.name)]
    named = {e.name: known_system(e.name) for e in dirs}
    here = known_system(os.path.basename(str(root).rstrip("\\/")))
    if here and not any(named.values()):
        # The folder of one console was picked, not the one above it.
        yield _GamePlace(os.path.basename(str(root).rstrip("\\/")), root, here, off)
        return
    for e in dirs:
        if named[e.name]:
            yield _GamePlace(e.name, e.path, named[e.name])
        elif e.name.lower() not in _SIDE_FOLDERS:
            below = _consoles_below(e.path, 3)
            for n, full, system in below:
                yield _GamePlace(n, full, system)
            yield _GamePlace(e.name, e.path, normalize_system(e.name), [b[1] for b in below], True)
    yield _GamePlace(os.path.basename(str(root).rstrip("\\/")) or str(root), root, "",
                     [e.path for e in top if e.is_dir()], True)


def _disc_system(p):
    """Reads the start of a disc image: every console marks its own discs."""
    ext = p.suffix.lower()
    if ext in (".cue", ".m3u", ".ccd"):
        if ext == ".ccd":
            inner = p.with_suffix(".img")
        else:
            text = p.read_bytes()[:20000].decode("utf-8", "ignore").lstrip("\ufeff")
            m = re.search(r'FILE\s+"([^"]+)"', text, re.I) if ext == ".cue" else \
                re.search(r"^\s*([^#\s].*?)\s*$", text, re.M)
            inner = p.parent / m.group(1) if m else p
        return _disc_system(inner) if inner.suffix.lower() not in (".cue", ".m3u", ".ccd") or \
            (ext == ".m3u" and inner.suffix.lower() == ".cue") else None
    with open(_longpath(p), "rb") as f:
        def at(pos, n):
            f.seek(pos)
            return f.read(n)
        head = at(0, 0x200)
        if ext == ".chd":
            tag = at(int.from_bytes(head[48:56], "big"), 4) if head[:8] == b"MComprHD" else b""
            return {b"CHGD": "Sega Dreamcast", b"CHGT": "Sega Dreamcast", b"DVD ": "PlayStation 2"}.get(tag)
        if head[:3] in (b"WIA", b"RVZ"):
            return {1: "Nintendo GameCube", 2: "Wii"}.get(int.from_bytes(head[0x48:0x4c], "big"))
        if head[:4] == b"\x01\xc0\x0b\xb1":
            return "Wii" if head[4] else "Nintendo GameCube"
        if head[:4] == b"CISO" and ext == ".ciso":
            head = at(0x8000, 0x200)
        if head[0x1c:0x20] == b"\xc2\x33\x9f\x3d":
            return "Nintendo GameCube"
        if head[0x18:0x1c] == b"\x5d\x1c\x9e\xa3":
            return "Wii"
        if b"SEGA SEGASATURN" in head[:64]:
            return "Sega Saturn"
        if b"SEGA SEGAKATANA" in head[:64]:
            return "Sega Dreamcast"
        if b"SEGADISCSYSTEM" in head[:64]:
            return "Sega CD"
        if b"\x01\x5a\x5a\x5a\x5a\x5a" in head[:32]:
            return "3DO Interactive Multiplayer"
        for base in (0, 0x18300000, 0xFD90000, 0x2080000):
            m = at(base + 0x10000, 28)
            if m[:20] == b"MICROSOFT*XBOX*MEDIA":
                size = min(int.from_bytes(m[24:28], "little"), 1 << 18)
                names = at(base + int.from_bytes(m[20:24], "little") * 2048, size).lower()
                return "Xbox 360" if b"default.xex" in names else "Xbox"
        for sector, skip in ((2048, 0), (2352, 24), (2352, 16)):
            vol = at(16 * sector + skip, 2048)
            if vol[1:6] != b"CD001":
                continue
            maker = vol[8:40]
            if maker.startswith(b"PSP GAME"):
                return "PlayStation Portable"
            if not maker.startswith(b"PLAYSTATION"):
                return None
            files = at(int.from_bytes(vol[158:162], "little") * sector + skip, 2048)
            i = files.find(b"SYSTEM.CNF")
            if i > 33:
                boot = at(int.from_bytes(files[i - 31:i - 27], "little") * sector + skip, 200)
                return "PlayStation 2" if b"BOOT2" in boot else "PlayStation"
            f.seek(0, 2)
            return "PlayStation 2" if f.tell() > 850_000_000 else "PlayStation"
    return None


def guess_system(p, seen):
    """The console a file is for when its folder does not say. None: can't tell. "": no game."""
    ext = p.suffix.lower().lstrip(".")
    if ext == "md":
        with open(_longpath(p), "rb") as f:
            return "Sega Genesis" if b"\0" in f.read(1024) else ""   # not a readme
    if ext in _OWN_EXT:
        return _OWN_EXT[ext]
    if ext not in ("zip", "iso", "bin", "img", "cue", "m3u", "ccd", "chd", "rvz", "wia", "gcz", "ciso"):
        return None
    st = p.stat()
    key, mark = str(p), [st.st_size, int(st.st_mtime), "?"]
    old = seen["old"].get(key)
    if old and old[:3] == mark:
        found = old[3]
    elif ext == "zip":
        import zipfile
        with zipfile.ZipFile(_longpath(p)) as z:
            inside = {n.rsplit(".", 1)[-1].lower() for n in z.namelist() if "." in n}
        homes = {_OWN_EXT[e] for e in inside if e in _OWN_EXT} | (
            {"Sega Genesis"} if inside == {"md"} else set())
        found = homes.pop() if len(homes) == 1 else \
            "" if inside & {"exe", "dll", "msi", "ugc"} else None
    else:
        found = _disc_system(p)
    seen["new"][key] = mark + [found]
    return found


def games_left_notes(count):
    """What was passed over and what to do about it, in plain words."""
    left, out = GAMES_LEFT, []
    def files(n, one, many):
        return ("1 " + one) if n == 1 else "%s %s" % (format(n, ","), many)
    if left.get("unzip"):
        out.append(files(left["unzip"], "disc game is", "disc games are") +
                   " still zipped. Unzip first, then press Rescan.")
    if left.get("unknown"):
        out.append("Flex Media can't tell which console " + files(left["unknown"], "file is", "files are") +
                   " for. Put them in a folder named after the console, like PS1, Saturn or Arcade.")
    if not count and not out:
        out.append("No console games found here." + (
            " Windows games (.exe and shortcuts) aren't supported." if left.get("windows") else
            " Pick the folder your games are in. Folders named after each console work best, like SNES or PS2."))
    return out


def scan_games(root):
    GAMES_LEFT.clear()
    try:
        _zips = {"old": json.loads(ZIPCHECK_PATH.read_text(encoding="utf-8")),
                 "new": {}}
    except Exception:
        _zips = {"old": {}, "new": {}}
    games = []
    emus = detect_emulators(root)
    try:
        top = list(os.scandir(root))
    except Exception as exc:
        log("games scan failed: %r" % exc)
        return games
    for entry in game_places(root, top):
        system = entry.system
        consumed = []
        for dirpath, dirnames, filenames in _walk(entry.path):
            if any(dirpath == c or dirpath.startswith(c + os.sep)
                   for c in consumed):
                continue  # inside a folder-format game already listed
            dirnames[:] = [d for d in dirnames if d.lower() not in _NOT_GAMES and
                           os.path.join(dirpath, d).lower() not in entry.skip]
            if entry.guess:
                system = entry.system
            dp = Path(dirpath)
            folder_hit = None
            if entry.guess and "PS3_GAME" in dirnames:
                system = "PlayStation 3"
            elif entry.guess and "default.xbe" in filenames:
                system = "Xbox"
            elif entry.guess and "default.xex" in filenames:
                system = "Xbox 360"
            if system == "PlayStation 3":
                eboot = dp / "PS3_GAME" / "USRDIR" / "EBOOT.BIN"
                if eboot.is_file():
                    folder_hit = eboot
            elif system == "Xbox" and "default.xbe" in filenames:
                folder_hit = dp / "default.xbe"
            elif system == "Xbox 360" and "default.xex" in filenames:
                folder_hit = dp / "default.xex"
            if folder_hit is not None:
                # Folder-format game (PS3_GAME dump, Xbox / Xbox 360
                # extracted folder): one library entry for the whole
                # folder, launched through its boot file.
                try:
                    st = folder_hit.stat()
                    size, mtime = st.st_size, int(st.st_mtime)
                except Exception:
                    size, mtime = 0, 0
                game = {
                    "id": item_id(str(folder_hit)), "kind": "game",
                    "title": clean_game_title(dp.name),
                    "year": clean_title(dp.name)[1],
                    "path": str(folder_hit), "folder": str(dp),
                    "system": system, "system_folder": entry.name,
                    "ext": "folder", "size": size, "added": mtime,
                    "is_dir": False,
                    "local_poster": find_local_poster(str(dp), dp.name),
                    "poster_src": None, "rom_stem": dp.name,
                    "meta": system,
                }
                emu_name, _cmd = emulator_for_game(game)
                game["emulator"] = emu_name
                game["network"] = system
                game["studio"] = emu_name or "No emulator found"
                games.append(game)
                consumed.append(dirpath)
                dirnames.clear()
                continue
            for fn in filenames:
                p = Path(dirpath) / fn
                low = p.suffix.lower()
                if entry.guess:
                    system = entry.system
                    if low in (".exe", ".lnk", ".url"):
                        GAMES_LEFT["windows"] = GAMES_LEFT.get("windows", 0) + 1
                    elif low in ROM_EXTS or low == ".ciso":
                        try:
                            found = guess_system(p, _zips)
                        except Exception:
                            found = None
                        if found == "":
                            continue
                        if found:
                            system = found
                        elif low == ".bin" and any(f.lower().endswith((".cue", ".gdi")) for f in filenames):
                            continue   # one track of the disc next to it
                        else:
                            GAMES_LEFT["unknown"] = GAMES_LEFT.get("unknown", 0) + 1
                            if not system:
                                continue
                if low == ".rar" or low in (".zip", ".7z") and system in _DISC_ONLY:
                    GAMES_LEFT["unzip"] = GAMES_LEFT.get("unzip", 0) + 1
                    continue
                playable = SYSTEM_PLAYABLE_EXTS.get(system)
                package = system == "Xbox 360" and xbox_download(p)
                if playable is not None and not package:
                    if p.suffix.lower() not in playable:
                        # Orphan PS1 .bin (no .cue sheet) still lists;
                        # DuckStation can open it directly.
                        if not (system == "PlayStation"
                                and p.suffix.lower() == ".bin"
                                and not p.with_suffix(".cue").exists()):
                            continue
                elif not package and p.suffix.lower() not in ROM_EXTS:
                    continue
                if playable is None and p.suffix.lower() == ".bin" \
                        and p.with_suffix(".cue").exists():
                    continue  # the .cue sheet lists this disc image
                if fn.lower() in ("desktop.ini", "thumbs.db"):
                    continue
                if "PSP_GAME" in p.parts or fn.upper() in (
                        "UMD_DATA.BIN", "EBOOT.BIN", "BOOT.BIN"):
                    continue
                try:
                    st = p.stat()
                    size, mtime = st.st_size, int(st.st_mtime)
                except Exception:
                    size, mtime = 0, 0
                gsystem = system if entry.guess else real_system(p, system, size, mtime, _zips)
                if gsystem != system:
                    log("%s: %s" % ("moved to " + gsystem if gsystem
                                    else "not a game, left out", p))
                if not gsystem:
                    continue
                if package:   # named by the folder it came in
                    fn = p.relative_to(entry.path).parts[0]
                    if re.fullmatch(r"[0-9A-Fa-f]{8}|[0-9A-Fa-f]{16}", fn):
                        fn = p.parent.parent.name
                    fn += ".xbla"
                title = clean_game_title(fn)
                if p.suffix.lower() == ".rpx" \
                        and p.parent.name.lower() == "code":
                    # Wii U folder dump: name the game, not the .rpx
                    title = clean_game_title(p.parent.parent.name)
                _y, year = clean_title(fn)
                game = {
                    "id": item_id(str(p)), "kind": "game", "title": title,
                    "year": year, "path": str(p), "folder": str(p.parent),
                    "system": gsystem, "system_folder": entry.name,
                    "ext": p.suffix.lower().lstrip("."), "size": size,
                    "added": mtime, "is_dir": False,
                    "local_poster": find_local_poster(str(p.parent), p.stem),
                    "poster_src": None, "rom_stem": p.stem,
                    "meta": gsystem,
                }
                if package:
                    stem = Path(fn).stem
                    game.update(digital=True, ext="download", rom_stem=stem,
                                year=clean_title(stem)[1])
                    data = p.with_name(p.name + ".data")
                    if data.is_dir():
                        game["size"] = size + sum(
                            f.stat().st_size for f in data.iterdir())
                emu_name, _cmd = emulator_for_game(game)
                game["emulator"] = emu_name
                game["network"] = gsystem
                game["studio"] = emu_name or "No emulator found"
                games.append(game)
    try:
        if _zips["new"] != _zips["old"]:
            ZIPCHECK_PATH.write_text(json.dumps(_zips["new"]),
                                     encoding="utf-8")
    except Exception:
        pass
    seen_paths = {g["path"].lower() for g in games}
    for extra_root, extra_system in EXTRA_GAME_ROOTS:
        if not os.path.isdir(extra_root):
            continue
        quiet = _QuietFolders(extra_root)
        for dirpath, dirnames, filenames in _walk(extra_root):
            dirnames[:] = [d for d in dirnames if d.lower() not in _NOT_GAMES]
            quiet.look(dirpath, dirnames)
            for fn in filenames:
                p = Path(dirpath) / fn
                playable = SYSTEM_PLAYABLE_EXTS.get(extra_system)
                if playable is not None:
                    if p.suffix.lower() not in playable:
                        continue
                elif p.suffix.lower() not in ROM_EXTS:
                    continue
                quiet.found(dirpath)
                if str(p).lower() in seen_paths:
                    continue
                seen_paths.add(str(p).lower())
                try:
                    st = p.stat()
                    size, mtime = st.st_size, int(st.st_mtime)
                except Exception:
                    size, mtime = 0, 0
                game = {
                    "id": item_id(str(p)), "kind": "game",
                    "title": clean_game_title(fn),
                    "year": clean_title(fn)[1], "path": str(p),
                    "folder": str(p.parent), "system": extra_system,
                    "system_folder": Path(extra_root).name,
                    "ext": p.suffix.lower().lstrip("."), "size": size,
                    "added": mtime, "is_dir": False,
                    "local_poster": find_local_poster(str(p.parent), p.stem),
                    "poster_src": None, "rom_stem": p.stem,
                    "meta": extra_system,
                }
                emu_name, _cmd = emulator_for_game(game)
                game["emulator"] = emu_name
                game["network"] = extra_system
                game["studio"] = emu_name or "No emulator found"
                games.append(game)
        quiet.keep()
    games.sort(key=lambda g: (g["system"].lower(), g["title"].lower()))
    return games
