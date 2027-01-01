"""Names, folders, settings and the log: what every other part builds on."""
import json
import os
import re
import sys
import threading
import time
from pathlib import Path

# the file that is started; the folder it stands in is the home of the program
PROGRAM = next(
    (f for f in (Path(__file__).resolve().parent.parent / n
                 for n in ("app.pyw", "tommyflex_media.py")) if f.is_file()),
    Path(__file__).resolve().parent.parent / "tommyflex_media.py")
APP_NAME = "Flex Media"
DATA_DIR_NAME = "TommyFlex Media"  # internal data-folder name; kept so existing installs keep their settings
FROZEN = bool(getattr(sys, "frozen", False))
RESOURCE_DIR = Path(getattr(sys, "_MEIPASS", PROGRAM.parent))
if FROZEN:
    # Installed build: writable per-user data (config, caches, logs).
    APP_DIR = Path(os.environ.get("LOCALAPPDATA") or Path.home()) / DATA_DIR_NAME
else:
    APP_DIR = PROGRAM.parent
APP_DIR.mkdir(parents=True, exist_ok=True)
POSTER_DIR = APP_DIR / "posters"
REAL_POSTER_DIR = POSTER_DIR / "real"
REAL_POSTER_INDEX = APP_DIR / "real-posters.json"
CONFIG_PATH = APP_DIR / "config.json"
INDEX_PATH = APP_DIR / "index.json"
STATUS_PATH = APP_DIR / "status.json"
PROBE_PATH = APP_DIR / "probe.json"
LOG_PATH = APP_DIR / "app.log"
ICON_PATH = (RESOURCE_DIR / "tommyflex.ico") if FROZEN else (APP_DIR / "tommyflex.ico")
PYTHON312 = sys.executable
DEFAULT_PORT = 8901
VERSION = "1.16"
GITHUB_REPO = "Juggernaut1406/Flex-Media"
GITHUB_URL = "https://github.com/" + GITHUB_REPO
GITHUB_LATEST_API = ("https://api.github.com/repos/" + GITHUB_REPO +
                     "/releases/latest")
UPDATE_ASSET = "Flex-Media-Setup.exe"
IA_DOWNLOAD_PREFIX = "https://archive.org/download/"

MUTEX_NAME = "TommyFlexMediaSingleInstance"
APP_USER_MODEL_ID = "TommyFlex.Media"
_mutex_handle = None
_window = None
_fullscreen = False

SETTINGS_TABS = ["libraries", "emulators", "sections", "tv", "player", "music",
                 "app", "appearance"]

DEFAULT_CONFIG = {
    "theme": "graphite",
    "tv_muted": False,
    "tv_banner_seconds": 5,
    "port": DEFAULT_PORT,
    "window": None,
    "emulators": {},
    "player": {"autoplay_next": True},
    "podcast_subscriptions": [],
    "sections": {'home': True, 'tv': True, 'movies': True, 'shows': True, 'games': True, 'archive': True, 'music': True, 'musicvid': True, 'audiobooks': True, 'podcasts': True, 'books': True, 'gallery': True, 'verticals': True, 'watchlist': True},
    "auto_scan": {"movies": True, "shows": True, "games": True, "music": True, "music_videos": True, "audiobooks": True, "podcasts": True, "books": True, "gallery": True, "verticals": True},
    "lan_enabled": False,
    "lan_pin": "",
    "custom_colors": {"sections": {}, "parts": {}},
    "install_token": "",
    "settings_tab_order": [],
    "auto_art": True,
    "enrich_meta": True,
    "tv_static": True,
    "hide_doubles": True,
    "game_tile_size": 176,
    "libraries": {
        "movies": "",
        "shows": "",
        "games": "",
        "music": "",
        "music_videos": "",
        "audiobooks": "",
        "podcasts": "",
        "books": "",
        "gallery": "",
        "verticals": "",
    },
}
THEMES = ["graphite", "midnight", "crimson", "emerald", "dragon", "teal", "ocean", "forest", "sunset", "monochrome", "light",
          "videostore", "neon", "vhs",
          "dreamcast", "playstation", "gamecube",
          "nes", "snes", "n64", "wii", "switch", "switch2", "gb", "gbc",
          "gba", "ds", "n3ds", "genesis", "gamegear", "saturn", "ps2",
          "psp", "vita", "xbox", "xbox360", "arcade"]  # graphite gray/black is default
VIDEO_EXTS = {".mkv", ".mp4", ".avi", ".mov", ".m4v", ".wmv", ".webm", ".ts",
              ".m2ts", ".mts", ".m2v", ".vob", ".mpg", ".mpeg", ".flv", ".ogv", ".3gp",
              ".asf", ".f4v", ".3g2", ".divx", ".rm", ".rmvb"}
IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
POSTER_NAMES = ("poster", "folder", "cover", "boxart", "fanart", "thumb", "default")
AUDIO_EXTS = {".mp3", ".flac", ".m4a", ".m4b", ".aac", ".ogg", ".oga",
              ".opus", ".wav", ".wma", ".aiff", ".aif", ".ape", ".mka",
              ".dsf", ".dff", ".aifc", ".au", ".ra", ".mp2", ".wv",
              ".tta", ".ac3", ".amr"}
BOOK_EXTS = {".epub", ".pdf", ".mobi", ".azw", ".azw3", ".azw4", ".fb2", ".docx",
             ".rtf", ".txt", ".html", ".htm", ".cbz", ".cbr", ".cb7", ".cbt",
             ".djvu", ".chm", ".xps", ".oxps", ".lit", ".opf", ".pdb",
             ".ibooks", ".prc"}
GALLERY_EXTS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif", ".heic",
                ".heif", ".bmp", ".tif", ".tiff", ".cr2", ".cr3", ".nef",
                ".arw", ".raf", ".dng"}
NEW_LIB_KEYS = ("music", "music_videos", "audiobooks", "podcasts",
                "books", "gallery", "verticals")
TRACK_NUM_RE = re.compile(r"^\s*\d{1,3}\s*[-._)]\s*")

_state = {"library": None, "scanning": False, "scanned_at": None,
          "scan_report": {},
          "posters_done": 0, "posters_total": 0, "ffmpeg": None,
          "probed": 0, "probe_total": 0,
          "real_posters": 0, "poster_total": 0, "poster_fallback": 0}
_probe = {}
_probe_lock = threading.Lock()
_lock = threading.Lock()
_poster_sem = threading.Semaphore(3)


def log(msg):
    try:
        if LOG_PATH.exists() and LOG_PATH.stat().st_size > 512_000:
            LOG_PATH.write_text("", encoding="utf-8")
        with LOG_PATH.open("a", encoding="utf-8") as fh:
            fh.write("%s %s\n" % (time.strftime("%Y-%m-%d %H:%M:%S"), msg))
    except Exception:
        pass


def load_config():
    cfg = json.loads(json.dumps(DEFAULT_CONFIG))
    # Test/dev overrides (not used on the user's PC).
    for key, env in (("movies", "TF_MOVIES"), ("shows", "TF_SHOWS"), ("games", "TF_GAMES")):
        if os.environ.get(env):
            cfg["libraries"][key] = os.environ[env]
    if os.environ.get("TF_PORT"):
        cfg["port"] = int(os.environ["TF_PORT"])
    try:
        if CONFIG_PATH.exists():
            saved = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
            if isinstance(saved, dict):
                if saved.get("theme") in THEMES:
                    cfg["theme"] = saved["theme"]
                if isinstance(saved.get("tv_muted"), bool):
                    cfg["tv_muted"] = saved["tv_muted"]
                if isinstance(saved.get("tv_banner_seconds"), (int, float)):
                    cfg["tv_banner_seconds"] = max(2, min(15, int(saved["tv_banner_seconds"])))
                if isinstance(saved.get("port"), int):
                    cfg["port"] = saved["port"]
                win = saved.get("window")
                if isinstance(win, dict) and all(
                        isinstance(win.get(k), (int, float))
                        for k in ("x", "y", "width", "height")):
                    cfg["window"] = {k: int(win[k])
                                      for k in ("x", "y", "width", "height")}
                if isinstance(saved.get("emulators"), dict):
                    cfg["emulators"] = {
                        str(k): v for k, v in saved["emulators"].items()
                        if isinstance(v, dict) and isinstance(v.get("exe"), str)}
                if isinstance(saved.get("lan_enabled"), bool):
                    cfg["lan_enabled"] = saved["lan_enabled"]
                if isinstance(saved.get("lan_pin"), str):
                    cfg["lan_pin"] = saved["lan_pin"]
                if isinstance(saved.get("install_token"), str):
                    cfg["install_token"] = saved["install_token"]
                if isinstance(saved.get("custom_colors"), dict):
                    for _grp in ("sections", "parts"):
                        _vals = saved["custom_colors"].get(_grp)
                        if isinstance(_vals, dict):
                            cfg["custom_colors"][_grp] = {
                                str(k)[:40]: v.strip().lower()
                                for k, v in _vals.items()
                                if isinstance(v, str) and
                                re.fullmatch(r"#[0-9a-fA-F]{6}", v.strip())}
                if isinstance(saved.get("player"), dict):
                    cfg["player"]["autoplay_next"] = bool(
                        saved["player"].get("autoplay_next", True))
                if isinstance(saved.get("podcast_subscriptions"), list):
                    subs = []
                    for entry in saved["podcast_subscriptions"][:100]:
                        if isinstance(entry, dict) and \
                                isinstance(entry.get("feed_url"), str) and \
                                entry["feed_url"].startswith(("http://", "https://")):
                            subs.append({
                                "id": str(entry.get("id") or "")[:80],
                                "title": str(entry.get("title") or "Podcast")[:200],
                                "artist": str(entry.get("artist") or "")[:200],
                                "feed_url": entry["feed_url"][:1000],
                                "artwork": str(entry.get("artwork") or "")[:1000]})
                    cfg["podcast_subscriptions"] = subs
                if isinstance(saved.get("sections"), dict):
                    for _sk in cfg["sections"]:
                        if isinstance(saved["sections"].get(_sk), bool):
                            cfg["sections"][_sk] = saved["sections"][_sk]
                if isinstance(saved.get("auto_scan"), dict):
                    for _ak in cfg["auto_scan"]:
                        if isinstance(saved["auto_scan"].get(_ak), bool):
                            cfg["auto_scan"][_ak] = saved["auto_scan"][_ak]
                if isinstance(saved.get("settings_tab_order"), list):
                    _tabs = [t for t in saved["settings_tab_order"]
                             if t in SETTINGS_TABS]
                    if _tabs:
                        cfg["settings_tab_order"] = _tabs
                if isinstance(saved.get("game_tile_size"), (int, float)):
                    cfg["game_tile_size"] = max(
                        100, min(440, int(saved["game_tile_size"])))
                if isinstance(saved.get("auto_art"), bool):
                    cfg["auto_art"] = saved["auto_art"]
                if isinstance(saved.get("enrich_meta"), bool):
                    cfg["enrich_meta"] = saved["enrich_meta"]
                if isinstance(saved.get("hide_doubles"), bool):
                    cfg["hide_doubles"] = saved["hide_doubles"]
                if isinstance(saved.get("tv_static"), bool):
                    cfg["tv_static"] = saved["tv_static"]
                libs = saved.get("libraries") or {}
                for k in cfg["libraries"]:
                    if isinstance(libs.get(k), str) and libs[k] and not os.environ.get("TF_" + k.upper()):
                        cfg["libraries"][k] = libs[k]
    except Exception as exc:
        log("config load failed: %r" % exc)
    return cfg


CONFIG = load_config()


def write_whole(path, text):
    """Save next to the file first, then swap it in."""
    tmp = path.with_name("%s.%d.tmp" % (path.name, threading.get_ident()))
    try:
        tmp.write_text(text, encoding="utf-8")
        os.replace(tmp, path)
    except OSError:
        tmp.unlink(missing_ok=True)
        path.write_text(text, encoding="utf-8")


def save_config():
    try:
        write_whole(CONFIG_PATH, json.dumps(CONFIG, indent=2))
    except Exception as exc:
        log("config save failed: %r" % exc)
