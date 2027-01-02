"""The web server the page talks to."""
import ctypes
import hashlib
import json
import os
import re
import struct
import subprocess
import sys
import threading
import time
import webbrowser
import zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs, unquote, urlencode

from . import core
from .core import (
    APP_DIR, APP_NAME, CONFIG, DEFAULT_PORT, GITHUB_URL, NEW_LIB_KEYS,
    POSTER_DIR, PROGRAM, SETTINGS_TABS, THEMES, VERSION, _state, log,
    save_config,
)
from .library import (
    do_scan, find_item, look_soon, normalize_library_path, pick_file,
    pick_folder, rental_cover, write_status,
)
from .games import ARCADE_DIR, _DISC_OWNER, _arcade_rom
from .musiccovers import cover_file, real_cover
from .music import (
    FLEX_MUSIC, _dawn, _dawn_api, _dawn_find, boot_sounds, dawn_again,
    dawn_dock, dawn_get, dawn_hide, dawn_send, dawn_settings, dawn_state,
    desktop_app, model_dirs, music_art, music_engine, music_lists,
    music_lists_do, music_quit, music_sheet,
    open_desktop_app, open_service_view,
)
from .controllers import (
    PADS_LOCK, SDL_ONE_WAY, _busy, _xi, pad_buzz, pad_plan, pad_target,
    pads_apply, pads_now, ra_command, ra_seats,
)
from .emulators import (
    _emu_job, _exe_icon, arcade_check, emulator_builds, emulator_exe,
    emulator_for_game, emulator_info, emulator_install, emulator_mapping,
    emulator_use, emulators_to_get, open_emulator_site,
    emulator_guess,
)
from .emusettings import (
    emu_buttons, emu_for, emu_list, emu_restore, emu_set, emu_settings,
)
from .gamepictures import (
    CART_QUADS, GAME_POSTER_DIR, _picture_type, art_template, box_sheet_small,
    fetch_game_boxart_bulk, game_boxart, game_boxart_counts, game_info,
    game_preview_image, game_preview_images, game_video, reel_games,
)
from .comics import (
    book_cover_bytes, book_text, comic_open, comic_page, comics_info,
    free_comic_files, free_comic_get, free_comics,
)
from .video import (
    DIRECT_FILES, HI_RE, SUBTITLE_EXTS, gen_job_status,
    generated_subtitle_ready, load_progress, media_info, media_info_detailed,
    plays_directly, save_progress_entry, sidecar_subtitles,
    start_generate_subtitles, stream_command, subtitle_sidecar_vtt,
    subtitle_vtt,
)
from .posters import (
    META_DIR, fetch_real_posters, generate_poster, poster_cache_path,
    real_poster_path, title_logo, update_poster_counts,
)
from .artfinder import (
    _art_job, art_missing, art_search, art_use, clear_posters,
    start_missing_art,
)
from .icons import ICON_PACKS, icon_pack_add, icon_pack_remove, icon_packs
from .tv import better_copies, lang_code, pick_audio, tv_find, tv_guide
from .page import PAGE, WEB

# parts that load after this one; flexmedia/__init__.py hands these over
LATER = {
    "updates": ("_update_state check_for_update start_update "
               "update_current_version"),
    "podcasts": ("podcast_episodes podcast_search podcast_subscribe "
                "podcast_unsubscribe"),
    "archive": ("first_to_play ia_find ia_item ia_save ia_saved_list "
               "ia_search ia_stream_url"),
    "phone": ("PHONE_COOKIE WATCHLIST_PATH add_phone ensure_install_token "
             "ensure_pin forget_phones lan_ip load_watchlist phone_known "
             "pin_page pin_wait try_pin"),
    "popout": ("POPOUT_PAGE open_popout"),
}

# ---------------------------------------------------------------- server
def allowed_path(raw):
    if not raw or not isinstance(raw, str):
        return None
    try:
        target = Path(raw).resolve()
    except Exception:
        return None
    for root in CONFIG["libraries"].values():
        if not root:
            continue
        try:
            target.relative_to(Path(root).resolve())
            return target
        except Exception:
            continue
    return None


def take_screenshot():
    """Save a PNG of the primary screen into the app folder (Windows only)."""
    if os.name != "nt":
        return None
    import ctypes
    from ctypes import wintypes
    user32, gdi32 = ctypes.windll.user32, ctypes.windll.gdi32
    width = user32.GetSystemMetrics(0)
    height = user32.GetSystemMetrics(1)
    hdc_screen = user32.GetDC(0)
    hdc_mem = gdi32.CreateCompatibleDC(hdc_screen)
    hbmp = gdi32.CreateCompatibleBitmap(hdc_screen, width, height)
    gdi32.SelectObject(hdc_mem, hbmp)
    gdi32.BitBlt(hdc_mem, 0, 0, width, height, hdc_screen, 0, 0, 0x00CC0020)

    class BITMAPINFOHEADER(ctypes.Structure):
        _fields_ = [("biSize", wintypes.DWORD), ("biWidth", wintypes.LONG),
                    ("biHeight", wintypes.LONG), ("biPlanes", wintypes.WORD),
                    ("biBitCount", wintypes.WORD), ("biCompression", wintypes.DWORD),
                    ("biSizeImage", wintypes.DWORD), ("biXPelsPerMeter", wintypes.LONG),
                    ("biYPelsPerMeter", wintypes.LONG), ("biClrUsed", wintypes.DWORD),
                    ("biClrImportant", wintypes.DWORD)]

    header = BITMAPINFOHEADER()
    header.biSize = ctypes.sizeof(BITMAPINFOHEADER)
    header.biWidth, header.biHeight = width, -height
    header.biPlanes, header.biBitCount = 1, 32
    buf = ctypes.create_string_buffer(width * height * 4)
    gdi32.GetDIBits(hdc_mem, hbmp, 0, height, buf, ctypes.byref(header), 0)
    gdi32.DeleteObject(hbmp)
    gdi32.DeleteDC(hdc_mem)
    user32.ReleaseDC(0, hdc_screen)
    raw = bytearray(buf.raw)
    for i in range(0, len(raw), 4):  # BGRA -> RGBA
        raw[i], raw[i + 2] = raw[i + 2], raw[i]
    stride = width * 4
    scanlines = b"".join(b"\x00" + bytes(raw[y * stride:(y + 1) * stride])
                         for y in range(height))

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data +
                struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    png = (b"\x89PNG\r\n\x1a\n"
           + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0))
           + chunk(b"IDAT", zlib.compress(scanlines, 6))
           + chunk(b"IEND", b""))
    out = APP_DIR / "screenshot.png"
    out.write_bytes(png)
    return str(out)



_fs_saved = {}
def toggle_window_fullscreen(want=None):
    """Native fullscreen through the WinForms form on its GUI thread.
    want=True/False asks for that state; None flips it."""
    if want is not None and bool(want) == bool(core._fullscreen):
        return True
    try:
        form = core._window.native
        from System import Action
        from System.Windows.Forms import FormBorderStyle, FormWindowState
        entering = not core._fullscreen
        def apply():
            try:
                # Set first, so the full-screen size is never remembered
                # as the window's normal size.
                core._fullscreen = entering
                if entering:
                    b = form.Bounds
                    _fs_saved["bounds"] = (b.X, b.Y, b.Width, b.Height)
                    form.FormBorderStyle = getattr(FormBorderStyle, "None")
                    form.WindowState = FormWindowState.Maximized
                else:
                    form.WindowState = FormWindowState.Normal
                    form.FormBorderStyle = FormBorderStyle.Sizable
                    x, y, w, h = _fs_saved.get("bounds", (522, 30, 1306, 1173))
                    form.SetBounds(x, y, w, h)
                log("fullscreen %s" % ("on" if entering else "off"))
            except Exception as exc:
                log("fullscreen apply failed: %r" % exc)
        # BeginInvoke needs a real .NET delegate; a bare Python callable
        # throws, and calling apply() here would touch WinForms from the
        # HTTP thread (the hang/crash). Never fall back cross-thread:
        # return False so the page uses HTML5 fullscreen instead.
        form.BeginInvoke(Action(apply))
        return True
    except Exception as exc:
        log("fullscreen toggle failed: %r" % exc)
        return False

def _leave():
    """End this copy. The music player goes first, but never holds us up."""
    t = threading.Thread(target=music_quit, daemon=True)
    t.start()
    t.join(3)
    time.sleep(.3)
    os._exit(0)


def restart_app():
    """Re-exec as a fresh desktop window; the new copy waits for this
    process (and its single-instance mutex) to go away first."""
    env = dict(os.environ, TF_RESTART="1", TF_WAIT_PORT=str(CONFIG["port"]))
    env.pop("TF_REEXEC", None)
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    subprocess.Popen([sys.executable, str(PROGRAM)],
                     env=env, creationflags=flags)
    threading.Timer(0.8, _leave).start()


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def send_bytes(self, data, ctype, code=200):
        etag = None
        if ctype.startswith("image/"):
            ctype = _picture_type(data) or ctype
        if code == 200 and ctype.startswith("image/"):
            # The window keeps the picture and only asks if it changed.
            etag = '"%s"' % hashlib.sha1(data).hexdigest()
            if self.headers.get("If-None-Match") == etag:
                code, data = 304, b""
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        if code != 304:
            self.send_header("Content-Length", str(len(data)))
        if etag:
            self.send_header("ETag", etag)
        self.send_header("Cache-Control",
                         "private, no-cache" if etag else "no-store")
        if getattr(self, "_retry_after", 0):
            self.send_header("Retry-After", str(self._retry_after))
        cookies = getattr(self, "_set_cookie", None)
        if cookies:
            if isinstance(cookies, str):
                cookies = [cookies]
            for _cookie in cookies:
                self.send_header("Set-Cookie", _cookie)
        self.end_headers()
        self.wfile.write(data)

    def send_kept(self, path, ctype):
        """A big file that hardly ever changes: the window keeps it."""
        st = path.stat()
        etag = '"%x-%x"' % (st.st_mtime_ns, st.st_size)
        same = self.headers.get("If-None-Match") == etag
        data = b"" if same else path.read_bytes()
        self.send_response(304 if same else 200)
        self.send_header("Content-Type", ctype)
        if not same:
            self.send_header("Content-Length", str(len(data)))
        self.send_header("ETag", etag)
        self.send_header("Cache-Control", "private, no-cache")
        self.end_headers()
        self.wfile.write(data)

    def send_json(self, obj, code=200):
        self.send_bytes(json.dumps(obj).encode("utf-8"), "application/json", code)

    def read_json(self):
        try:
            length = int(self.headers.get("Content-Length") or 0)
            return json.loads(self.rfile.read(length) or b"{}")
        except Exception:
            return {}

    def is_loopback(self):
        return self.client_address[0] in ("127.0.0.1", "::1")

    def _cookie_value(self, name):
        for part in (self.headers.get("Cookie") or "").split(";"):
            key, _, value = part.strip().partition("=")
            if key == name:
                return value
        return ""

    def _let_phone_in(self):
        # its own random key; the cookie that held the PIN itself goes away
        self._set_cookie = [
            "%s=%s; Path=/; Max-Age=31536000; SameSite=Lax; HttpOnly"
            % (PHONE_COOKIE, add_phone()),
            "tf_pin=; Path=/; Max-Age=0; SameSite=Lax"]

    def try_pin(self, given):
        address = self.client_address[0]
        return try_pin(given, address, this_pc=address == lan_ip())

    def pin_ok(self, parsed):
        """Is this a phone that gave the PIN? Every PIN that comes along
        counts as a try, wherever it is written."""
        self._pin_say = {}
        if phone_known(self._cookie_value(PHONE_COOKIE)):
            return True
        front = parsed.path in ("/", "/index.html")
        given = (parse_qs(parsed.query).get("pin") or [""])[0]
        app = "" if given else self.headers.get("X-TF-PIN", "")
        # up to version 1.16 the cookie held the PIN: good for one visit more
        old = "" if given or app or not front else self._cookie_value("tf_pin")
        if not (given or app or old):
            wait = pin_wait(self.client_address[0])
            if wait and self.client_address[0] != lan_ip():
                self._pin_say = {"wait": wait}
            return False
        right, wait, left = self.try_pin(given or app or old)
        if right:
            if front:
                self._let_phone_in()
            return True
        if old and not wait:
            # a PIN from before: take it back, without calling it a mistake
            self._set_cookie = "tf_pin=; Path=/; Max-Age=0; SameSite=Lax"
        else:
            self._pin_say = {"wait": wait, "left": left}
        return False

    def ask_pin(self, code=401):
        say = getattr(self, "_pin_say", {})
        wait = say.get("wait") or 0
        if wait:
            code, self._retry_after = 429, wait
        self.send_bytes(pin_page(wait, say.get("left")).encode("utf-8"),
                        "text/html; charset=utf-8", code)

    def enter_pin(self):
        """The form on the PIN page. The PIN is in the request itself, never
        in the address, so it stays out of the history and of bookmarks."""
        try:
            length = int(self.headers.get("Content-Length") or 0)
        except ValueError:
            length = -1
        if not 0 <= length <= 1000:
            self.close_connection = True
            self.send_json({"ok": False, "error": "too long"}, 400)
            return
        sent = parse_qs(self.rfile.read(length).decode("utf-8", "replace"))
        given = (sent.get("pin") or [""])[0].strip()
        self._pin_say = {}
        if given and not self.is_loopback():
            right, wait, left = self.try_pin(given)
            if not right:
                self._pin_say = {"wait": wait, "left": left}
                self.ask_pin()
                return
            self._let_phone_in()
        self.go_home()

    def go_home(self):
        self.send_response(303)
        self.send_header("Location", "/")
        self.send_header("Content-Length", "0")
        self.send_header("Cache-Control", "no-store")
        for cookie in getattr(self, "_set_cookie", None) or []:
            self.send_header("Set-Cookie", cookie)
        self.end_headers()

    def _token_cookie(self):
        cookie = ("tf_token=%s; Path=/; SameSite=Strict; HttpOnly"
                  % ensure_install_token())
        existing = getattr(self, "_set_cookie", None)
        self._set_cookie = ([existing] if isinstance(existing, str)
                            else list(existing or [])) + [cookie]

    def _allowed_hosts(self):
        port = CONFIG.get("port", DEFAULT_PORT)
        hosts = {"127.0.0.1:%d" % port, "localhost:%d" % port,
                 "[::1]:%d" % port, "127.0.0.1", "localhost", "[::1]"}
        if CONFIG.get("lan_enabled"):
            ip = lan_ip()
            if ip:
                hosts.add("%s:%d" % (ip, port))
                hosts.add(ip)
        return hosts

    def host_ok(self):
        host = (self.headers.get("Host") or "").strip().lower()
        return host in self._allowed_hosts()

    def origin_ok(self):
        # Browsers send Origin/Referer; a foreign website's value can
        # never be our own origin, so reject the request outright.
        for hdr in ("Origin", "Referer"):
            val = self.headers.get(hdr)
            if val:
                try:
                    netloc = urlparse(val).netloc.lower()
                except Exception:
                    return False
                if netloc not in self._allowed_hosts():
                    return False
        return True

    def token_ok(self):
        tok = ensure_install_token()
        given = self.headers.get("X-TF-Token", "")
        if given and given == tok:
            return True
        cookie = self.headers.get("Cookie", "")
        return ("tf_token=" + tok) in cookie

    def security_gate(self, parsed, sensitive=False):
        """True = proceed. Host check on every request (DNS rebinding),
        Origin/Referer check whenever a browser sends one (CSRF), and
        the per-install token on state-changing requests from this PC.
        LAN clients are covered by the PIN gate in auth_gate instead."""
        # one connection carries many requests: nothing of the last one stays
        self._set_cookie, self._retry_after, self._pin_say = None, 0, {}
        if not self.host_ok():
            self.send_json({"ok": False, "error": "bad host"}, 403)
            return False
        if not self.origin_ok():
            self.send_json({"ok": False, "error": "foreign origin"}, 403)
            return False
        if sensitive and self.is_loopback() and not self.token_ok():
            self.send_json({"ok": False, "error": "app token required"},
                           403)
            return False
        return True

    def auth_gate(self, parsed):
        """True = proceed. Loopback always; LAN needs opt-in + PIN."""
        if self.is_loopback():
            return True
        if not CONFIG.get("lan_enabled"):
            self.send_json({"ok": False, "error": "LAN sync is off"}, 403)
            return False
        front = parsed.path in ("/", "/index.html")
        if self.pin_ok(parsed):
            if front and "pin" in parse_qs(parsed.query):
                self.go_home()      # the same page, without the PIN in sight
                return False
            return True
        if front:
            self.ask_pin()
        elif self._pin_say.get("wait"):
            self._retry_after = self._pin_say["wait"]
            self.send_json({"ok": False, "error": "Too many wrong PINs",
                            "wait": self._pin_say["wait"]}, 429)
        else:
            self.send_json({"ok": False, "error": "PIN required"}, 401)
        return False

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        if not self.security_gate(
                parsed, sensitive=path in ("/api/restart",
                                           "/api/window/fullscreen")):
            return
        if not self.auth_gate(parsed):
            return
        if path in ("/", "/index.html"):
            self._token_cookie()
            self.send_bytes(PAGE.replace(
                "__TF_TOKEN__", ensure_install_token()).replace(
                "__BOOT_SND__", json.dumps(boot_sounds())).replace(
                "__MUSIC_HERE__", "true" if FLEX_MUSIC.is_file()
                else "false").encode("utf-8"),
                "text/html; charset=utf-8")
        elif path == "/popout":
            self.send_bytes(POPOUT_PAGE.encode("utf-8"),
                            "text/html; charset=utf-8")
        elif path == "/api/mediafile":
            target = allowed_path((parse_qs(parsed.query).get("path")
                                   or [None])[0])
            mime = {".jpg": "image/jpeg", ".jpeg": "image/jpeg",
                    ".png": "image/png", ".gif": "image/gif",
                    ".webp": "image/webp", ".avif": "image/avif",
                    ".bmp": "image/bmp"}.get(
                        target.suffix.lower() if target else "",
                        "application/octet-stream")
            if target and target.is_file() and mime.startswith("image/"):
                self.send_bytes(target.read_bytes(), mime)
            else:
                self.send_json({"ok": False, "error": "not an image"}, 400)
        elif path == "/api/bookcover":
            target = allowed_path((parse_qs(parsed.query).get("path")
                                   or [None])[0])
            cover = book_cover_bytes(target) if target else None
            if cover:
                self.send_bytes(cover[0], cover[1])
            else:
                self.send_json({"ok": False, "error": "no cover"}, 404)
        elif path in ("/api/free/list", "/api/free/files", "/api/free/get"):
            q = {k: v[0] for k, v in parse_qs(parsed.query).items()}
            try:
                self.send_json(
                    free_comics(q.get("q", ""), q.get("page", 1))
                    if path.endswith("list") else
                    free_comic_files(q.get("id", ""))
                    if path.endswith("files") else
                    free_comic_get(q.get("id", ""), q.get("name", "")))
            except Exception as exc:
                log("free comics: %r" % exc)
                self.send_json({"ok": False})
        elif path == "/api/comics":
            self.send_json(comics_info())
        elif path in ("/api/comic/open", "/api/book/text"):
            target = allowed_path((parse_qs(parsed.query).get("path")
                                   or [None])[0])
            try:
                self.send_json({"ok": False} if not target else
                               comic_open(target) if path.endswith("open")
                               else book_text(target))
            except Exception as exc:
                log("book: could not open: %r" % exc)
                self.send_json({"ok": False})
        elif path == "/api/comic/page":
            q = parse_qs(parsed.query)
            try:
                self.send_bytes(*comic_page((q.get("id") or [""])[0],
                                            (q.get("n") or ["0"])[0]))
            except Exception:
                self.send_json({"ok": False}, 404)
        elif path == "/api/bookfile":
            target = allowed_path((parse_qs(parsed.query).get("path")
                                   or [None])[0])
            mime = {".pdf": "application/pdf",
                    ".txt": "text/plain; charset=utf-8"}.get(
                        target.suffix.lower() if target else "")
            if target and target.is_file() and mime:
                self.send_bytes(target.read_bytes(), mime)
            else:
                self.send_json({"ok": False, "error": "not readable"}, 400)
        elif path == "/api/look":
            look_soon()
            self.send_json({"ok": True})
        elif path == "/api/play-way":
            # as it is, or converted? Asked before a video starts.
            q = {k: v[0] for k, v in parse_qs(parsed.query).items()}
            target = allowed_path(q.get("path"))
            way = False
            if target and target.is_file():
                try:
                    want = int(q.get("audio") or -1)
                except ValueError:
                    want = -1
                if want < 0 and q.get("lang"):
                    found = pick_audio(media_info_detailed(target), q["lang"],
                                       q.get("ltitle") or "")
                    want = -1 if found is None else found
                way = plays_directly(target, want if want >= 0 else None,
                                     far=not self.is_loopback())
            self.send_json({"ok": True, "direct": way})
        elif path == "/videofile":
            self.serve_file((parse_qs(parsed.query).get("path") or [None])[0])
        elif path == "/api/ping":
            self.send_json({"ok": True, "app": APP_NAME, "desktop": True,
                            "version": VERSION, "pid": os.getpid()})
        elif path == "/api/config":
            self.send_json({"theme": CONFIG["theme"], "themes": THEMES,
                            "libraries": CONFIG["libraries"],
                            "tv_muted": CONFIG.get("tv_muted", False),
                            "tv_banner_seconds": CONFIG.get("tv_banner_seconds", 5),
                            "player": CONFIG.get("player", {}),
                            "sections": CONFIG.get("sections", {}),
                            "auto_scan": CONFIG.get("auto_scan", {}),
                            "custom_colors": CONFIG.get("custom_colors", {}),
                            "settings_tab_order": CONFIG.get(
                                "settings_tab_order", []),
                            "game_tile_size": CONFIG.get(
                                "game_tile_size", 176),
                            "auto_art": bool(CONFIG.get("auto_art", True)),
                            "enrich_meta": bool(CONFIG.get("enrich_meta", True)),
                            "tv_static": bool(CONFIG.get("tv_static", True)),
                            "hide_doubles": bool(CONFIG.get("hide_doubles", True)),
                            "podcast_subscriptions": CONFIG.get("podcast_subscriptions", []),
                            "lan_enabled": bool(CONFIG.get("lan_enabled")),
                            "lan_ip": lan_ip(),
                            "lan_pin": ensure_pin() if self.is_loopback() else "",
                            "port": CONFIG["port"], "version": VERSION})
        elif path == "/api/library":
            # First launch: wait for the background scan instead of
            # returning an empty library.
            for _ in range(120):
                if _state["library"] is not None:
                    break
                if not _state["scanning"]:
                    do_scan()
                    break
                time.sleep(0.25)
            self.send_json(_state["library"] or {"movies": [], "shows": [], "games": [], "music": [], "music_videos": [], "audiobooks": [], "podcasts": [], "books": [], "gallery": [], "verticals": []})
        elif path == "/api/status":
            self.send_json({"scanning": _state["scanning"], "scanned_at": _state["scanned_at"],
                            "scan_report": _state.get("scan_report", {}),
                            "ffmpeg": bool(_state["ffmpeg"]),
                            "posters_done": _state["posters_done"],
                            "posters_total": _state["posters_total"],
                            "real_posters": _state.get("real_posters", 0),
                            "poster_total": _state.get("poster_total", 0),
                            "poster_fallback": _state.get("poster_fallback", 0),
            "game_boxart": game_boxart_counts(),
                            "counts": {k: len((_state["library"] or {}).get(k, []))
                                       for k in ("movies", "shows", "games") + NEW_LIB_KEYS},
                            "game_systems": (_state["library"] or {}).get("game_systems", []),
                            "collections": (_state["library"] or {}).get("collections", []),
                            "version": VERSION})
        elif path == "/api/art/status":
            self.send_json(dict(_art_job, ok=True, missing={} if _art_job["running"]
                                else art_missing()))
        elif path == "/api/pads":
            if not self.is_loopback():
                self.send_json({"ok": False}, 403)
                return
            q = parse_qs(urlparse(self.path).query)
            if q.get("listen"):
                self.send_json({"pads": pads_now(0.12)})
                return
            game = next((g for g in (_state["library"] or {}).get("games", [])
                         if g["id"] == (q.get("id") or [""])[0]), None)
            plan = pad_plan(game) if game and _xi() else None
            can = bool(plan)
            self.send_json({"can": can, "plan": plan,
                            "pads": pads_now() if can else [],
                            "parsec": can and _busy(Path("parsecd.exe"))})
        elif path == "/api/art/search":
            _q = parse_qs(parsed.query)
            _it = find_item((_q.get("id") or [""])[0])
            if not _it or _it.get("kind") != "game":
                self.send_json({"ok": False, "error": "unknown game"}, 404)
            else:
                self.send_json(art_search(_it, (_q.get("q") or [""])[0][:120]))
        elif path == "/api/restart":
            self.send_bytes(b"Restarting Flex Media...", "text/plain")
            restart_app()
        elif path == "/api/window/fullscreen":
            ok = toggle_window_fullscreen()
            self.send_json({"ok": ok, "fullscreen": bool(core._fullscreen)})
        elif path == "/api/update/check":
            self.send_json(check_for_update())
        elif path == "/api/update/status":
            self.send_json(dict(_update_state, ok=True,
                                current=update_current_version()))
        elif path == "/api/ia/search":
            args = {k: v[0] for k, v in parse_qs(parsed.query).items()}
            if args.get("media", "video") == "video" and \
                    args.get("kind") in ("all", "movies", "shows"):
                self.send_json(ia_find(args.get("q", ""), args["kind"],
                                       args.get("sort", "best"),
                                       args.get("again") == "1"))
            else:
                self.send_json(ia_search(args.get("q", ""),
                                         args.get("media", "video")))
        elif path == "/api/ia/item":
            self.send_json(ia_item(
                (parse_qs(parsed.query).get("id") or [""])[0],
                (parse_qs(parsed.query).get("media") or ["video"])[0]))
        elif path == "/api/podcasts/search":
            self.send_json(podcast_search(
                (parse_qs(parsed.query).get("q") or [""])[0]))
        elif path == "/api/podcasts/subscriptions":
            self.send_json({"ok": True, "subscriptions":
                            CONFIG.get("podcast_subscriptions", [])})
        elif path == "/api/podcasts/episodes":
            self.send_json(podcast_episodes(
                (parse_qs(parsed.query).get("feed") or [""])[0],
                (parse_qs(parsed.query).get("art") or [""])[0]))
        elif path == "/api/emulators/builds":
            self.send_json(emulator_builds((parse_qs(parsed.query).get("name") or [""])[0]))
        elif path == "/api/emulators/job":
            self.send_json(dict(_emu_job))
        elif path in ("/api/emulators/info", "/emuicon"):
            q = parse_qs(parsed.query)
            system, name = ((q.get(k) or [""])[0] for k in ("system", "name"))
            if path == "/emuicon":
                exe = emulator_exe(system, name)
                try:
                    png = _exe_icon(exe) if exe else None
                except Exception as exc:
                    png = log("emulator icon: %r" % (exc,))
                if png:
                    self.send_bytes(png, "image/png")
                else:
                    self.send_json({"ok": False}, 404)
            else:
                self.send_json(emulator_info(system, name))
        elif path in ("/api/emusettings", "/api/emusettings/list"):
            if not self.is_loopback():
                self.send_json({"ok": False, "error": "That only works on the PC"}, 403)
                return
            try:
                q = parse_qs(parsed.query)
                self.send_json(emu_list() if path.endswith("/list") else emu_for(q["game"][0])
                               if q.get("game") else emu_settings((q.get("id") or [""])[0]))
            except (OSError, ValueError, KeyError) as exc:
                self.send_json({"ok": False, "error": str(exc)})
        elif path == "/api/emulators/get":
            self.send_json({"ok": True, "systems": emulators_to_get()})
        elif path == "/api/emulators/guess":
            self.send_json(emulator_guess(
                (parse_qs(parsed.query).get("exe") or [""])[0]))
        elif path == "/api/emulators":
            self.send_json({"ok": True, "mapping": emulator_mapping()})
        elif path == "/api/media-info" and ia_stream_url(
                (parse_qs(parsed.query).get("path") or [None])[0]):
            self.send_json({"ok": True, "duration": 0, "audio": [],
                            "subtitles": [], "sidecar_subtitles": [],
                            "generated_subtitles": False, "resume_t": 0,
                            "autoplay_next": True, "online": True})
        elif path == "/api/service/apps":
            self.send_json({"ok": True, "dawnfm": bool(desktop_app("dawnfm"))})
        elif path == "/api/iconpacks":
            self.send_json({"ok": True, "packs": icon_packs()})
        elif path.startswith("/iconpack/"):
            m = re.fullmatch(r"/iconpack/([a-z0-9-]{1,40})/([a-z]{2,12}\.(svg|png|webp|jpg))", path)
            f = ICON_PACKS / m.group(1) / m.group(2) if m else None
            if f and f.is_file():
                self.send_bytes(f.read_bytes(), {"svg": "image/svg+xml", "jpg": "image/jpeg"}.get(
                    m.group(3), "image/" + m.group(3)))
            else:
                self.send_json({"ok": False}, 404)
        elif path == "/api/ia/saved":
            self.send_json(ia_saved_list())
        elif path == "/api/media-info":
            target = allowed_path((parse_qs(parsed.query).get("path")
                                   or [None])[0])
            if not target or not target.is_file():
                self.send_json({"ok": False, "error": "file not in library"}, 400)
                return
            info = media_info_detailed(target)
            prog = load_progress().get(str(target).lower()) or {}
            asked = parse_qs(parsed.query)
            other = better_copies().get(str(target).lower())
            have = {lang_code(a.get("language"))
                    for a in info.get("audio") or []}
            self.send_json({"ok": True, "duration": info.get("duration") or 0,
                            "picked": pick_audio(
                                info, (asked.get("lang") or [""])[0],
                                (asked.get("ltitle") or [""])[0]),
                            "other_copy": {"path": other, "duration": media_info(
                                other).get("duration") or 0, "languages": sorted(
                                {lang_code(a.get("language")) for a in
                                 media_info(other).get("audio") or []}
                                - have - {""})} if other else None,
                            "vcodec": info.get("vcodec"),
                            "acodec": info.get("acodec"),
                            "audio": info.get("audio") or [],
                            "subtitles": [dict(x, hi=bool(HI_RE.search(
                                str(x.get("label") or "") + " " +
                                str(x.get("title") or ""))))
                                for x in (info.get("subtitles") or [])],
                            "sidecar_subtitles": sidecar_subtitles(target),
                            "generated_subtitles": bool(
                                generated_subtitle_ready(target)),
                            "resume_t": prog.get("t") or 0,
                            "autoplay_next": CONFIG.get("player", {})
                            .get("autoplay_next", True)})
        elif path == "/api/progress":
            entries = sorted(load_progress().values(),
                             key=lambda e: -e.get("updated", 0))
            self.send_json({"ok": True, "entries": entries[:24]})
        elif path == "/subtitles":
            query = parse_qs(parsed.query)
            target = allowed_path((query.get("path") or [None])[0])
            sidecar = (query.get("sidecar") or [None])[0]
            vtt = None
            if target and sidecar:
                sp = Path(sidecar)
                # Only a subtitle file sitting next to this video.
                if (sp.parent == target.parent and
                        sp.suffix.lower() in SUBTITLE_EXTS and
                        sp.name.lower().startswith(target.stem.lower())):
                    vtt = subtitle_sidecar_vtt(sp)
            if target and (query.get("generated") or ["0"])[0] == "1":
                vtt = generated_subtitle_ready(target)
            try:
                index = int((query.get("index") or ["-1"])[0])
            except Exception:
                index = -1
            if not vtt and target and index >= 0:
                vtt = subtitle_vtt(target, index)
            if vtt:
                self.send_bytes(vtt.read_bytes(),
                                "text/vtt; charset=utf-8")
            else:
                self.send_json({"ok": False, "error": "no text subtitles"}, 404)
        elif path == "/api/watchlist":
            self.send_json({"ok": True, "watchlist": load_watchlist()})
        elif path == "/api/tv/guide":
            if _state["library"] is None:
                do_scan()
            args = {k: v[0] for k, v in parse_qs(parsed.query).items()}
            try:
                view = float(args.get("from") or 0), int(args.get("hours") or 0)
            except ValueError:
                view = 0, 0
            self.send_json(tv_guide(*view))
        elif path == "/api/tv/find":
            args = {k: v[0] for k, v in parse_qs(parsed.query).items()}
            num = args.get("channel") or ""
            self.send_json(tv_find(args.get("q") or "",
                                   int(num) if num.isdigit() else None))
        elif path == "/api/reel-games":
            self.send_json(reel_games((parse_qs(parsed.query).get("skip")
                                       or [""])[0].split(",")))
        elif path == "/api/game-preview":
            item = find_item((parse_qs(parsed.query).get("id")
                              or [None])[0])
            if not item or item.get("kind") != "game":
                self.send_json({"ok": False, "error": "game not found"}, 404)
            else:
                vid = game_video(item)
                self.send_json({"ok": True, "title": item.get("title"),
                                "video": ("/gamevideo/" + item["id"]
                                          if vid else None),
                                "images": ([] if vid else
                                           game_preview_images(item))})
        elif path == "/api/meta":
            mid = (parse_qs(parsed.query).get("id") or [None])[0]
            mdata = None
            if mid:
                mfile = META_DIR / (mid + ".json")
                if mfile.is_file():
                    try:
                        mdata = json.loads(
                            mfile.read_text(encoding="utf-8"))
                    except Exception:
                        mdata = None
            if mdata:
                self.send_json(dict(mdata, ok=True))
            else:
                self.send_json({"ok": False})
        elif path == "/api/game-info":
            item = find_item((parse_qs(parsed.query).get("id")
                              or [None])[0])
            if not item or item.get("kind") != "game":
                self.send_json({"ok": False, "error": "game not found"}, 404)
            else:
                self.send_json(game_info(item))
        elif path.startswith("/arcade/"):
            parts = path[len("/arcade/"):].split("/") + ["", ""]
            item = find_item(unquote(parts[1]))
            kind = {"sign": ("marquee", ".jpg"),
                    "screen": ("ingame", ".png")}.get(parts[0])
            rom = _arcade_rom(item) if item else ""
            cand = ARCADE_DIR / ("%s-%s%s" % ((rom,) + kind)) if kind and \
                re.fullmatch(r"[a-z0-9_]{1,24}", rom) else None
            if cand and cand.is_file():
                self.send_bytes(cand.read_bytes(), "image/png")
            else:
                self.send_json({"ok": False, "error": "no picture"}, 404)
        elif path.startswith("/gamevideo/"):
            item = find_item(unquote(path[len("/gamevideo/"):]))
            vid = game_video(item) if item else None
            if vid:
                self.send_bytes(vid.read_bytes(), "video/mp4")
            else:
                self.send_json({"ok": False, "error": "no video preview"},
                               404)
        elif path.startswith("/gameimg/"):
            parts = path[len("/gameimg/"):].split("/")
            item = find_item(unquote(parts[0])) if parts else None
            img = (game_preview_image(item, parts[1])
                   if item and len(parts) > 1 else None)
            if img:
                self.send_bytes(img.read_bytes(), "image/png")
            else:
                self.send_json({"ok": False, "error": "no preview image"},
                               404)
        elif path == "/api/subtitles/generate/status":
            target = allowed_path((parse_qs(parsed.query).get("path")
                                   or [None])[0])
            if not target:
                self.send_json({"ok": False,
                                "error": "file not in library"}, 400)
            else:
                self.send_json(dict(gen_job_status(target), ok=True))
        elif path == "/stream":
            self.serve_stream(parse_qs(parsed.query))
        elif path.startswith("/sysart/"):
            slug = unquote(path[len("/sysart/"):]).split("/")[0]
            art = None
            for ext in (".jpg", ".png", ".jpeg", ".webp"):
                cand = POSTER_DIR / "systems" / (slug + ext)
                if cand.is_file():
                    art = cand
                    break
            if art:
                ctype = {".jpg": "image/jpeg", ".jpeg": "image/jpeg",
                         ".png": "image/png",
                         ".webp": "image/webp"}[art.suffix.lower()]
                self.send_bytes(art.read_bytes(), ctype)
            else:
                self.send_json({"ok": False, "error": "no system art"}, 404)
        elif path == "/api/music":
            try:
                self.send_json(music_engine("launch=1" in self.path))
            except Exception as exc:
                log("music: %r" % exc)
                self.send_json({"state": "error"})
        elif path in ("/api/music/view", "/api/music/queue"):
            try:
                self.send_bytes(music_sheet(path[11:]), "application/json")
            except OSError:
                self.send_json({}, 404)
        elif path == "/api/music/lists":
            self.send_json({"ok": True, "lists": music_lists()})
        elif path == "/api/models":
            # 3D consoles that are here, or that came with the program
            have = sorted({f.stem for d in model_dirs() if d.is_dir()
                           for f in d.glob("*.json")
                           if f.with_suffix(".bin").is_file()})
            self.send_json({"models": have})
        elif path == "/icons.json":
            self.send_kept(WEB / "icons.json", "application/json")
        elif path == "/licenses":
            self.send_kept(WEB / "licenses.txt", "text/plain; charset=utf-8")
        elif path == "/lib/babylon.js":
            self.send_kept(WEB / "lib" / "babylon.js",
                           "text/javascript; charset=utf-8")
        elif path.startswith("/model/"):
            name = re.fullmatch(r"([a-z0-9-]+)\.(json|bin)",
                                unquote(path[7:]).lower())
            piece = next((d / name.group(0) for d in model_dirs()
                          if (d / name.group(0)).is_file()), None) \
                if name else None
            if piece and piece.is_file():
                self.send_bytes(piece.read_bytes(), "application/json"
                                if name.group(2) == "json"
                                else "application/octet-stream")
            else:
                self.send_json({"ok": False}, 404)
        elif path.startswith("/uisnd/"):
            # a console's own menu sounds, when they are here
            parts = [re.sub(r"[^a-z0-9]", "", p) for p in
                     unquote(path[7:]).lower().split("/")][:2]
            folder = POSTER_DIR / "ui-sounds" / (parts[0] or "-")
            if len(parts) == 1:
                self.send_json(sorted(f.stem for f in folder.glob("*.flac"))
                               if folder.is_dir() else [])
            else:
                clip = folder / (parts[1] + ".flac")
                if parts[1] and clip.is_file():
                    self.send_bytes(clip.read_bytes(), "audio/flac")
                else:
                    self.send_json({"ok": False}, 404)
        elif path.startswith("/bootsnd/"):
            slug = re.sub(r"[^a-z0-9-]", "", unquote(path[9:]).lower())
            clip = POSTER_DIR / "boot" / (slug + ".mp3")
            if slug and clip.is_file():
                self.send_bytes(clip.read_bytes(), "audio/mpeg")
            else:
                self.send_json({"ok": False}, 404)
        elif path.startswith("/bootvid/"):
            # a console's own start-up recording, when there is one here
            slug = re.sub(r"[^a-z0-9-]", "", unquote(path[9:]).lower())
            clip = POSTER_DIR / "boot" / (slug + ".mp4")
            if slug and clip.is_file():
                self.send_bytes(clip.read_bytes(), "video/mp4")
            else:
                self.send_json({"ok": False}, 404)
        elif path.startswith("/labelart/"):
            lid = unquote(path[len("/labelart/"):]).split("/")[0]
            cand = POSTER_DIR / "labels" / (lid + ".png")
            if cand.is_file():
                data = cand.read_bytes()
                ctype = "image/jpeg" if data[:2] == b"\xff\xd8" else "image/png"
                self.send_bytes(data, ctype)
            else:
                self.send_json({"ok": False, "error": "no label art"}, 404)
        elif path.startswith("/cartart/"):
            cid = unquote(path[len("/cartart/"):]).split("/")[0]
            cand = POSTER_DIR / "cartcache" / (cid + ".png")
            if cand.is_file():
                data = cand.read_bytes()
                ctype = "image/jpeg" if data[:2] == b"\xff\xd8" else "image/png"
                self.send_bytes(data, ctype)
            else:
                self.send_json({"ok": False, "error": "no cart art"}, 404)
        elif path.startswith("/cartshell/"):
            # Blank cartridge photo; the page lays the label over it.
            slug = unquote(path[len("/cartshell/"):]).split("/")[0]
            cand = art_template("media", slug)
            if slug in CART_QUADS and cand:
                self.send_bytes(cand.read_bytes(), "image/png")
            else:
                self.send_json({"ok": False, "error": "no cart shell"}, 404)
        elif path.startswith("/casephoto/"):
            parts = unquote(path[len("/casephoto/"):]).split("/")
            kind = parts[0] if parts else ""
            pid = parts[1] if len(parts) > 1 else ""
            dirs = {"dbl": "dblcache", "n64case": "n64casecache",
                    "sat": "satcache", "psp": "pspcache",
                    "x360": "x360cache"}
            cand = None
            if kind in dirs and pid:
                cand = POSTER_DIR / dirs[kind] / (pid + ".png")
            if cand is not None and cand.is_file():
                data = cand.read_bytes()
                ctype = "image/jpeg" if data[:2] == b"\xff\xd8" else "image/png"
                self.send_bytes(data, ctype)
            else:
                self.send_json({"ok": False, "error": "no case photo"}, 404)
        elif path.startswith("/jewel/"):
            # PlayStation insert scans: front, back, tray art, booklet page.
            jp = unquote(path[len("/jewel/"):]).split("/")
            jk, jid = (jp + ["", ""])[:2]
            if (jk not in ("front", "back", "tray", "page",
                              "spine")
                    or not find_item(jid)):
                self.send_json({"ok": False, "error": "no insert scan"}, 404)
                return
            cand = POSTER_DIR / "jewel" / ("%s-%s.jpg" % (jid, jk))
            if cand.is_file():
                self.send_bytes(cand.read_bytes(), "image/jpeg")
            elif jk == "front":
                self.serve_poster(jid)
            else:
                self.send_json({"ok": False, "error": "no insert scan"}, 404)
        elif path.startswith("/boxsheet/"):
            it = find_item(unquote(path[len("/boxsheet/"):]).split("/")[0])
            f = (POSTER_DIR / "boxsheets" / "rental.webp") if path.endswith("/rental") else box_sheet_small(it) if it and it.get("kind") in ("game", "movie") else None
            if f and os.path.isfile(f):
                low = str(f).lower()
                self.send_bytes(Path(f).read_bytes(), "image/png" if low.endswith(".png") else
                                "image/webp" if low.endswith(".webp") else "image/jpeg")
            else:
                self.send_json({"ok": False}, 404)
        elif path.startswith("/n64front/"):
            # Complete box front when we have one, else the normal cover.
            nid = unquote(path[len("/n64front/"):]).split("/")[0]
            cand = POSTER_DIR / "n64front" / (nid + ".png")
            if not cand.is_file():
                cand = POSTER_DIR / "boxfront" / (nid + ".png")
            if find_item(nid) and cand.is_file():
                self.send_bytes(cand.read_bytes(), "image/png")
            else:
                self.serve_poster(nid)
        elif path.startswith("/front360/"):
            fid = unquote(path[len("/front360/"):]).split("/")[0]
            cand = POSTER_DIR / "x360front" / (fid + ".png")
            if not cand.is_file():
                cand = GAME_POSTER_DIR / (fid + ".png")
            if cand.is_file():
                data = cand.read_bytes()
                ctype = "image/jpeg" if data[:2] == b"\xff\xd8" else "image/png"
                self.send_bytes(data, ctype)
            else:
                self.send_json({"ok": False, "error": "no front"}, 404)
        elif path.startswith("/vhsart/"):
            vid = unquote(path[len("/vhsart/"):]).split("/")[0]
            art = POSTER_DIR / "vhscache" / (vid + ".png")
            if not art.is_file():
                art = POSTER_DIR / "media" / "vhs.jpg"
            if art.is_file():
                data = art.read_bytes()
                ctype = "image/jpeg" if data[:2] == b"\xff\xd8" else "image/png"
                self.send_bytes(data, ctype)
            else:
                self.send_json({"ok": False, "error": "no vhs art"}, 404)
        elif path.startswith("/caseart/"):
            cname = unquote(path[len("/caseart/"):]).split("/")[0]
            art = None
            for ext in (".jpg", ".png", ".jpeg", ".webp"):
                cand = POSTER_DIR / "cases" / (cname + ext)
                if cand.is_file():
                    art = cand
                    break
            if art:
                data = art.read_bytes()
                ctype = "image/jpeg" if data[:2] == b"\xff\xd8" else "image/png"
                self.send_bytes(data, ctype)
            else:
                self.send_json({"ok": False, "error": "no case art"}, 404)
        elif path.startswith("/cover/"):
            # The original tape or disc cover when there is one.
            cid = unquote(path[len("/cover/"):]).split("/")[0]
            cand = POSTER_DIR / "covers" / (cid + ".jpg")
            whose = find_item(cid)
            rent = rental_cover(whose) if whose and whose.get("plain") else None
            if rent:
                self.send_bytes(rent.read_bytes(), "image/jpeg")
            elif re.fullmatch(r"[0-9a-f]{16}", cid) and cand.is_file():
                self.send_bytes(cand.read_bytes(), "image/jpeg")
            else:
                self.serve_poster(cid)
        elif path == "/api/music/cover":
            q = parse_qs(parsed.query)
            got = real_cover(*[(q.get(k) or [""])[0][:200]
                               for k in ("t", "by", "f")],
                             wait="have" not in q)
            self.send_json(dict(got, ok=True) if got else {"ok": False})
        elif path.startswith("/musiccover/"):
            m = re.fullmatch(r"/musiccover/([0-9a-f]{20})-(front|back|medium)"
                             r"\.jpg", path)
            art = cover_file(*m.groups()) if m else None
            if art:
                data = art.read_bytes()
                self.send_bytes(data, "image/png" if data[:4] == b"\x89PNG"
                                else "image/jpeg")
            else:
                self.send_json({"ok": False}, 404)
        elif path == "/musicart":
            try:
                got = music_art((parse_qs(parsed.query).get("u") or [""])[0])
            except Exception:
                got = None
            if got:
                self.send_bytes(*got)
            else:
                self.send_json({"ok": False}, 404)
        elif path.startswith("/logo/"):
            art = title_logo(unquote(path[len("/logo/"):]))
            if art:
                self.send_bytes(art.read_bytes(), "image/png")
            else:
                self.send_json({"ok": False, "error": "no logo"}, 404)
        elif path.startswith("/wide/"):
            # a still from the film itself; its cover when there is none
            wid = unquote(path[len("/wide/"):]).split("/")[0]
            found = find_item(wid)
            still = generate_poster(found) if found and found.get("kind") in ("movie", "show") else None
            if not still and found:
                p = poster_cache_path(found)
                still = p if p.is_file() else None
            if still:
                self.send_bytes(Path(still).read_bytes(), "image/jpeg")
            else:
                self.serve_poster(wid)
        elif path.startswith("/poster/"):
            self.serve_poster(unquote(path[len("/poster/"):]))
        else:
            self.send_json({"ok": False, "error": "not found"}, 404)

    def serve_poster(self, item_id_value):
        item = find_item(item_id_value)
        if not item:
            # A merged multi-disc set keeps only its first disc as a
            # library entry; art requests for the other discs fall back
            # to the merged entry's art instead of 404ing.
            _owner = _DISC_OWNER.get(item_id_value)
            if _owner and _owner != item_id_value:
                item = find_item(_owner)
            if not item:
                self.send_json({"ok": False}, 404)
                return
        if item.get("kind") == "game":
            art = game_boxart(item)
            if art:
                self.send_bytes(art.read_bytes(), "image/png")
                return
            local = item.get("local_poster")
            if local and Path(local).exists():
                data = Path(local).read_bytes()
                ctype = "image/png" if local.lower().endswith(".png") else "image/jpeg"
                self.send_bytes(data, ctype)
                return
            self.send_json({"ok": False, "error": "no box art"}, 404)
            return
        real = real_poster_path(item)
        if real.exists() and real.stat().st_size > 3000:
            self.send_bytes(real.read_bytes(), "image/jpeg")
            return
        local = item.get("local_poster")
        if local and Path(local).exists():
            data = Path(local).read_bytes()
            ctype = "image/png" if local.lower().endswith(".png") else "image/jpeg"
            self.send_bytes(data, ctype)
            return
        cached = poster_cache_path(item)
        if not (cached.exists() and cached.stat().st_size > 300):
            generate_poster(item)
            if not cached.exists():
                cached = POSTER_DIR / (item["id"] + ".jpg")
        if cached.exists() and cached.stat().st_size > 300:
            self.send_bytes(cached.read_bytes(), "image/jpeg")
        else:
            self.send_json({"ok": False, "error": "no poster"}, 404)

    def serve_file(self, raw):
        """A video just as it is. The player asks for the piece it needs."""
        target = allowed_path(raw)
        kind = DIRECT_FILES.get(target.suffix.lower()) if target else None
        if not kind or not target.is_file():
            self.send_json({"ok": False, "error": "file not in library"}, 400)
            return
        try:
            src = open(target, "rb")
        except OSError:
            self.send_json({"ok": False, "error": "can't be read"}, 404)
            return
        with src:
            size = os.fstat(src.fileno()).st_size
            first, last, code = 0, size - 1, 200
            m = re.fullmatch(r"bytes=(\d*)-(\d*)",
                             (self.headers.get("Range") or "").strip())
            if m and (m.group(1) or m.group(2)):
                if m.group(1):
                    first = int(m.group(1))
                    if m.group(2):
                        last = min(last, int(m.group(2)))
                else:
                    first = max(0, size - int(m.group(2)))
                code = 206
                if first > last:
                    self.send_response(416)
                    self.send_header("Content-Range", "bytes */%d" % size)
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    return
            self.send_response(code)
            self.send_header("Content-Type", kind)
            self.send_header("Accept-Ranges", "bytes")
            self.send_header("Content-Length", str(last - first + 1))
            if code == 206:
                self.send_header("Content-Range",
                                 "bytes %d-%d/%d" % (first, last, size))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            left = last - first + 1
            try:
                src.seek(first)
                while left > 0:
                    chunk = src.read(min(262144, left))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    left -= len(chunk)
            except OSError:
                pass        # the player moved on to another piece
            if left:
                self.close_connection = True

    def serve_stream(self, query):
        raw = (query.get("path") or [None])[0]
        target = ia_stream_url(raw) or allowed_path(raw)
        if not target or not (isinstance(target, str) or target.is_file()):
            self.send_json({"ok": False, "error": "file not in library"}, 400)
            return
        try:
            offset = float((query.get("t") or ["0"])[0])
        except Exception:
            offset = 0
        transcode = (query.get("transcode") or ["0"])[0] == "1"
        soft = (query.get("soft") or ["0"])[0] == "1"
        try:
            audio_index = int((query.get("audio") or ["-1"])[0])
        except Exception:
            audio_index = -1
        preview = {"1": 1, "hd": 2}.get((query.get("preview") or ["0"])[0], 0)
        lang = (query.get("lang") or [""])[0]
        if lang and audio_index < 0 and not preview and \
                not isinstance(target, str):
            found = pick_audio(media_info_detailed(target), lang,
                               (query.get("ltitle") or [""])[0])
            audio_index = -1 if found is None else found
        cmd = stream_command(target, offset, transcode,
                             audio_index if audio_index >= 0 else None,
                             soft=soft, preview=preview)
        if not cmd:
            self.send_json({"ok": False, "error": "ffmpeg not found"}, 500)
            return
        info = media_info(target)
        log("stream %s t=%.0f transcode=%s audio=%s soft=%s vcodec=%s acodec=%s"
            % (target, offset, transcode, audio_index, soft,
               info.get("vcodec"), info.get("acodec")))
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        proc, chunk = None, b""
        if isinstance(target, str):
            proc, chunk = first_to_play(
                [lambda: cmd] * 4, flags)
        else:
            proc = subprocess.Popen(cmd, stdout=subprocess.PIPE,
                                    stderr=subprocess.DEVNULL,
                                    creationflags=flags)
        try:
            if isinstance(target, str) and not chunk:
                self.send_json({"ok": False, "error": "no answer"}, 502)
                return
            self.send_response(200)
            self.send_header("Content-Type", "video/mp4")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Connection", "close")
            self.end_headers()
            if chunk:
                self.wfile.write(chunk)
                self.wfile.flush()
            while True:
                chunk = proc.stdout.read(65536)
                if not chunk:
                    break
                self.wfile.write(chunk)
                self.wfile.flush()
        except (BrokenPipeError, ConnectionResetError, OSError):
            log("stream client disconnected: %s" % Path(target).name)
        finally:
            try:
                proc.kill()
            except Exception:
                pass
            self.close_connection = True

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path
        if not self.security_gate(parsed, sensitive=path != "/pin"):
            return
        if path == "/pin" and (self.is_loopback() or CONFIG.get("lan_enabled")):
            self.enter_pin()
            return
        if not self.auth_gate(parsed):
            return
        body = self.read_json()
        # PC-only actions never run for phone/FireStick clients.
        if not self.is_loopback() and path in (
                "/api/config", "/api/rescan", "/api/play",
                "/api/launch-game", "/api/pads", "/api/open-folder", "/api/restart",
                "/api/screenshot", "/api/posters/clear",
                "/api/subtitles/generate",
                "/api/posters/fetch", "/api/window/fullscreen",
                "/api/art/get", "/api/art/use", "/api/iconpacks",
                "/api/popout", "/api/update/start", "/api/open-github", "/api/emulators/site", "/api/emulators/open", "/api/emulators/install",
                "/api/emulators/use", "/api/emulators/stop",
                "/api/emusettings/set", "/api/emusettings/buttons", "/api/emusettings/restore",
                "/api/podcasts/subscribe", "/api/podcasts/unsubscribe",
                "/api/dawn", "/api/music/lists", "/api/service/open", "/api/pick-folder", "/api/pick-file"):
            self.send_json({"ok": False,
                            "error": "That action only works on the PC"}, 403)
            return
        if path == "/api/pick-folder":
            self.send_json({"ok": True, "path": pick_folder()})
            return
        if path == "/api/pick-file":
            self.send_json({"ok": True, "path": pick_file()})
            return
        if path == "/api/config":
            changed = False
            if body.get("theme") in THEMES:
                CONFIG["theme"] = body["theme"]
                changed = True
            if isinstance(body.get("tv_muted"), bool):
                CONFIG["tv_muted"] = body["tv_muted"]
                changed = True
            if isinstance(body.get("tv_banner_seconds"), (int, float)):
                CONFIG["tv_banner_seconds"] = max(
                    2, min(15, int(body["tv_banner_seconds"])))
                changed = True
            if isinstance(body.get("settings_tab_order"), list):
                _tabs = [t for t in body["settings_tab_order"]
                         if t in SETTINGS_TABS]
                if _tabs:
                    CONFIG["settings_tab_order"] = _tabs
                    changed = True
            if isinstance(body.get("game_tile_size"), (int, float)):
                CONFIG["game_tile_size"] = max(
                    100, min(440, int(body["game_tile_size"])))
                changed = True
            if isinstance(body.get("auto_art"), bool):
                CONFIG["auto_art"] = body["auto_art"]
                changed = True
            if isinstance(body.get("enrich_meta"), bool):
                CONFIG["enrich_meta"] = body["enrich_meta"]
                changed = True
            if isinstance(body.get("hide_doubles"), bool):
                CONFIG["hide_doubles"] = body["hide_doubles"]
                changed = True
            if isinstance(body.get("tv_static"), bool):
                CONFIG["tv_static"] = body["tv_static"]
                changed = True
            if isinstance(body.get("emulators"), dict):
                # what is not named here stays as it is; None takes one out
                had = CONFIG.get("emulators") or {}
                cleaned = {}
                for system, val in body["emulators"].items():
                    if isinstance(val, dict) and isinstance(val.get("exe"), str) \
                            and val["exe"].strip():
                        args = val.get("args")
                        cleaned[str(system)] = {
                            "name": str(val.get("name") or "Custom")[:60],
                            "exe": val["exe"].strip(),
                            "args": [str(a) for a in args][:6]
                            if isinstance(args, list) and args else ["{rom}"]}
                for system, was in (CONFIG.get("emulators") or {}).items():
                    if was.get("installed") and system in cleaned and cleaned[system]["exe"] == was.get("exe"):
                        cleaned[system].update({k: was[k] for k in ("installed", "before") if k in was})
                gone = {s for s, v in body["emulators"].items() if v is None}
                CONFIG["emulators"] = dict(
                    {s: v for s, v in had.items() if s not in gone}, **cleaned)
                changed = True
                # Refresh cached emulator names on games.
                lib = _state.get("library") or {}
                for game in lib.get("games", []):
                    emu_name, _cmd = emulator_for_game(game)
                    game["emulator"] = emu_name
                    game["studio"] = emu_name or "No emulator found"
            if isinstance(body.get("player"), dict):
                CONFIG.setdefault("player", {})["autoplay_next"] = bool(
                    body["player"].get("autoplay_next", True))
                changed = True
            if isinstance(body.get("sections"), dict):
                secs = CONFIG.setdefault("sections", {})
                for _sk, _sv in body["sections"].items():
                    if _sk in secs and isinstance(_sv, bool):
                        secs[_sk] = _sv
                        changed = True
            if isinstance(body.get("custom_colors"), dict):
                cc = CONFIG.setdefault("custom_colors",
                                       {"sections": {}, "parts": {}})
                for _grp in ("sections", "parts"):
                    _vals = body["custom_colors"].get(_grp)
                    if isinstance(_vals, dict):
                        _clean = {}
                        for _ck, _cv in _vals.items():
                            if isinstance(_cv, str) and \
                                    re.fullmatch(r"#[0-9a-fA-F]{6}",
                                                 _cv.strip()):
                                _clean[str(_ck)[:40]] = _cv.strip().lower()
                        cc[_grp] = _clean
                        changed = True
            if isinstance(body.get("auto_scan"), dict):
                autos = CONFIG.setdefault("auto_scan", {})
                for _ak, _av in body["auto_scan"].items():
                    if _ak in autos and isinstance(_av, bool):
                        autos[_ak] = _av
                        changed = True
            if isinstance(body.get("lan_enabled"), bool):
                CONFIG["lan_enabled"] = body["lan_enabled"]
                ensure_pin()
                changed = True
            if body.get("lan_pin_regen"):
                import secrets
                CONFIG["lan_pin"] = "%06d" % secrets.randbelow(1000000)
                forget_phones()
                changed = True
            libs = body.get("libraries")
            if isinstance(libs, dict):
                for key in ("movies", "shows", "games") + NEW_LIB_KEYS:
                    val = libs.get(key)
                    if isinstance(val, str) and \
                            (val.strip() or key in NEW_LIB_KEYS):
                        CONFIG["libraries"][key] = normalize_library_path(val)
                        changed = True
            if changed:
                save_config()
                write_status()
                self.send_json({"ok": True, "theme": CONFIG["theme"],
                                "libraries": CONFIG["libraries"],
                                "tv_muted": CONFIG.get("tv_muted", False),
                                "tv_banner_seconds": CONFIG.get("tv_banner_seconds", 5)})
            else:
                self.send_json({"ok": False, "error": "nothing to save"}, 400)
        elif path == "/api/subtitles/generate":
            target = allowed_path(body.get("path"))
            if not target or not target.is_file():
                self.send_json({"ok": False,
                                "error": "file not in library"}, 400)
                return
            self.send_json(dict(start_generate_subtitles(target),
                                ok=True))
        elif path == "/api/posters/clear":
            removed, kept = clear_posters()
            update_poster_counts()
            write_status()
            self.send_json({"ok": True, "removed": removed, "kept": kept})
        elif path == "/api/art/get":
            if body.get("stop"):
                _art_job["stop"] = True
            else:
                start_missing_art()
            self.send_json({"ok": True})
        elif path == "/api/art/use":
            _it = find_item(str(body.get("id") or ""))
            if not _it or _it.get("kind") != "game":
                self.send_json({"ok": False, "error": "unknown game"}, 404)
            else:
                self.send_json(art_use(_it, body.get("kind"),
                                       str(body.get("src") or ""),
                                       str(body.get("name") or ""),
                                       str(body.get("url") or "")))
        elif path == "/api/posters/fetch":
            threading.Thread(target=fetch_real_posters,
                             kwargs={"force": bool(body.get("force", True))},
                             daemon=True).start()
            threading.Thread(target=fetch_game_boxart_bulk,
                             daemon=True).start()
            self.send_json({"ok": True, "fetching": True})
        elif path == "/api/progress":
            target = allowed_path(body.get("path"))
            if not target:
                self.send_json({"ok": False, "error": "file not in library"}, 400)
                return
            entry = {"path": str(target), "t": float(body.get("t") or 0),
                     "duration": float(body.get("duration") or 0),
                     "id": body.get("id") or "", "kind": body.get("kind") or "",
                     "title": body.get("title") or target.stem,
                     "subtitle": body.get("subtitle") or "",
                     "badge": body.get("badge") or ""}
            save_progress_entry(target, entry)
            self.send_json({"ok": True})
        elif path == "/api/iconpacks":
            self.send_json(icon_pack_remove(body["remove"]) if body.get("remove")
                           else icon_pack_add(body.get("name"), body.get("files")))
        elif path == "/api/ia/saved":
            self.send_json(ia_save(body.get("id"), body.get("on") is not False,
                                   body.get("tv"), body.get("search")))
        elif path == "/api/watchlist":
            items = body.get("watchlist")
            if isinstance(items, list):
                items = [str(x)[:80] for x in items][:500]
                try:
                    WATCHLIST_PATH.write_text(json.dumps(items),
                                              encoding="utf-8")
                except Exception:
                    pass
                self.send_json({"ok": True, "watchlist": items})
            else:
                self.send_json({"ok": False}, 400)
        elif path == "/api/rescan":
            for _ in range(240):    # folders may have changed since it began
                if not _state["scanning"]:
                    break
                time.sleep(.5)
            do_scan(True)        # asked for by hand: look in every folder
            lib = _state["library"] or {}
            self.send_json({"ok": True, "counts": {k: len(lib.get(k, []))
                                                   for k in ("movies", "shows", "games") + NEW_LIB_KEYS}})
        elif path == "/api/play":
            target = allowed_path(body.get("path"))
            if target and target.is_file():
                if body.get("dry_run"):
                    self.send_json({"ok": True, "dry_run": True, "would_open": str(target)})
                    return
                try:
                    os.startfile(str(target))  # default player
                    log("play %s" % target)
                    self.send_json({"ok": True})
                except Exception as exc:
                    self.send_json({"ok": False, "error": str(exc)}, 500)
            else:
                self.send_json({"ok": False, "error": "file not in library"}, 400)
        elif path == "/api/popout":
            ok = open_popout(body.get("path"), body.get("t") or 0,
                             body.get("audio", -1))
            self.send_json({"ok": ok})
        elif path == "/api/window/fullscreen":
            want = body.get("on")
            ok = toggle_window_fullscreen(
                want if isinstance(want, bool) else None)
            self.send_json({"ok": ok, "fullscreen": bool(core._fullscreen)})
        elif path == "/api/pads":
            try:
                pad_buzz(int(body.get("buzz")))
                self.send_json({"ok": True})
            except (TypeError, ValueError):
                self.send_json({"ok": False}, 400)
        elif path == "/api/launch-game":
            lib = _state["library"] or {}
            game = next((g for g in lib.get("games", [])
                         if g["id"] == body.get("id")), None)
            if game is None and body.get("path"):
                game = next((g for g in lib.get("games", [])
                             if g["path"] == body.get("path")), None)
            if game is None:
                self.send_json({"ok": False, "error": "game not in library"}, 400)
                return
            if body.get("path") and game.get("disc_items"):
                # Merged multi-disc entry: launch the requested disc.
                for _di in game["disc_items"]:
                    if _di.get("path") == body.get("path"):
                        game = dict(game)
                        game["path"] = body["path"]
                        break
            if game.get("system") == "Arcade":
                arcade_check(game)
            emu_name, cmd = emulator_for_game(game)
            if not cmd:
                self.send_json({"ok": False,
                                "error": "No emulator found for %s"
                                         % game.get("system", "this system"),
                                "system": game.get("system")})
                return
            pads, env = body.get("pads"), None
            if pads is not None and not body.get("dry_run"):
                good = pads == "own" or (
                    isinstance(pads, list) and 0 < len(pads) < 5
                    and all(type(p) is int and p in range(4) for p in pads)
                    and len(set(pads)) == len(pads))
                target = pad_target(game) if good else None
                plan = pad_plan(game) if good else None
                if plan and pads != "own" and len(pads) > plan["max"]:
                    plan = None
                if plan and pads != "own" and len(pads) > plan["own"]:
                    # more than the own emulator can tell apart
                    if body.get("check") and _busy(Path(ra_seats(game)[0])):
                        self.send_json({"ok": False, "error":
                                        "RetroArch is still open. Close it, "
                                        "then press Play again"})
                        return
                    emu_name, target = "RetroArch", ("tap", Path(), [])
                elif plan and plan["kind"] == "alone":
                    target = ("fixed", Path(cmd[0]), [])
                if not target or not plan:
                    self.send_json({"ok": False, "error":
                                    "Could not set up those controllers"})
                    return
                if body.get("check"):
                    if target[2] and _busy(target[1]):
                        self.send_json({"ok": False, "error":
                                        "%s is still open. Close it, then "
                                        "press Play again" % emu_name})
                    else:
                        self.send_json({"ok": True, "emulator": emu_name})
                    return
                try:
                    with PADS_LOCK:
                        if target[0] == "tap":
                            cmd = ra_command(game, pads)
                        else:
                            cmd = cmd + pads_apply(
                                target, None if pads == "own" else pads,
                                emu_name)
                        if pads != "own" and target[0] in (
                                "ares", "ymir", "flycast", "yuzu", "tap",
                                "retroarch"):
                            env = dict(os.environ, **SDL_ONE_WAY)
                except Exception as exc:
                    log("controllers failed: %r" % exc)
                    self.send_json({"ok": False, "error": str(exc)
                                    if isinstance(exc, RuntimeError) else
                                    "Could not set up those controllers"})
                    return
            if body.get("check"):
                self.send_json({"ok": True, "emulator": emu_name})
                return
            if body.get("dry_run"):
                self.send_json({"ok": True, "dry_run": True,
                                "emulator": emu_name, "command": cmd,
                                "title": game["title"],
                                "system": game.get("system")})
                return
            try:
                flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
                subprocess.Popen(cmd, cwd=str(Path(cmd[0]).parent),
                                 creationflags=flags, env=env)
                log("launch game %s via %s" % (game["title"], emu_name))
                self.send_json({"ok": True, "emulator": emu_name,
                                "title": game["title"]})
            except Exception as exc:
                self.send_json({"ok": False, "error": str(exc)}, 500)
        elif path == "/api/open-folder":
            target = allowed_path(body.get("path"))
            if target and target.exists():
                folder = target if target.is_dir() else target.parent
                try:
                    os.startfile(str(folder))
                    self.send_json({"ok": True})
                except Exception as exc:
                    self.send_json({"ok": False, "error": str(exc)}, 500)
            else:
                self.send_json({"ok": False, "error": "folder not in library"}, 400)
        elif path == "/api/restart":
            self.send_json({"ok": True, "restarting": True})
            restart_app()
        elif path == "/api/free/keep":
            try:
                self.send_json(free_comic_get(
                    body.get("id"), body.get("name"), True))
            except Exception as exc:
                log("free comics: %r" % exc)
                self.send_json({"ok": False})
        elif path == "/api/music/lists":
            self.send_json(music_lists_do(body))
        elif path == "/api/dawn":
            act = body.get("do")
            try:
                if act == "dock":
                    box = [float(body.get(k) or 0) for k in "xywh"]
                    self.send_json(dawn_dock(box, bool(body.get("launch"))))
                elif act == "hide":
                    self.send_json(dawn_hide())
                elif act == "settings":
                    self.send_json({"ok": dawn_send("go settings")}
                                   if FLEX_MUSIC.is_file()
                                   else dawn_settings())
                elif act == "send":
                    line = str(body.get("line") or "")
                    good = re.match(r"(theme|go|search|toggle|next|prev|do)\b",
                                    line)
                    self.send_json({"ok": bool(good) and dawn_send(line)})
                elif act == "state":
                    u = _dawn_api()[0] if _dawn["hwnd"] else None
                    self.send_json({"on": bool(u and u.IsWindow(
                        _dawn["hwnd"])), "now": dawn_state()})
                elif act == "again":
                    self.send_json(dawn_again())
                elif act == "closeother":
                    h = _dawn_find(plain=True)
                    if h:
                        _dawn_api()[0].PostMessageW(h, 0x10, 0, 0)
                    self.send_json({"ok": bool(h)})
                elif act == "get":
                    self.send_json(dawn_get())
                else:
                    self.send_json({"ok": False}, 400)
            except Exception as exc:
                log("dawn fm: %r" % exc)
                self.send_json({"state": "error"})
        elif path == "/api/service/open":
            program = desktop_app(body.get("service"))
            self.send_json({"ok": open_desktop_app(program) if program
                            else open_service_view(body.get("service"))})
        elif path == "/api/podcasts/subscribe":
            self.send_json(podcast_subscribe(body))
        elif path == "/api/podcasts/unsubscribe":
            self.send_json(podcast_unsubscribe(body))
        elif path == "/api/emulators/install":
            self.send_json(emulator_install(str(body.get("name") or ""), str(body.get("channel") or ""), body.get("system")))
        elif path == "/api/emulators/use":
            self.send_json(emulator_use(str(body.get("name") or ""), str(body.get("channel") or ""), str(body.get("system") or "")))
        elif path.startswith("/api/emusettings/"):
            exe, what = str(body.get("id") or ""), path.rsplit("/", 1)[1]
            try:
                if what == "set":
                    self.send_json(emu_set(exe, list(body.get("changes") or [])))
                elif what == "buttons":
                    self.send_json(emu_buttons(exe, str(body.get("pad") or ""), dict(body.get("changes") or {})))
                elif what == "restore":
                    self.send_json(emu_restore(exe))
                else:
                    self.send_json({"ok": False}, 404)
            except (OSError, ValueError, TypeError, KeyError) as exc:
                self.send_json({"ok": False, "error": str(exc)})
        elif path == "/api/emulators/stop":
            _emu_job["stop"] = True
            self.send_json({"ok": True})
        elif path == "/api/emulators/open":
            # only a program Flex Media found itself, never an address from the page
            exe = emulator_exe(str(body.get("system") or ""), str(body.get("name") or ""))
            done = False
            try:
                if exe and body.get("what") == "run":
                    done = bool(subprocess.Popen([exe], cwd=str(Path(exe).parent)))
                elif exe:
                    done = bool(subprocess.Popen('explorer /select,"%s"' % exe))
            except OSError as exc:
                log("emulator: %r" % (exc,))
            self.send_json({"ok": done})
        elif path == "/api/emulators/site":
            self.send_json({"ok": open_emulator_site(body.get("system"), body.get("name"))})
        elif path == "/api/open-github":
            try:
                webbrowser.open(GITHUB_URL)
                self.send_json({"ok": True})
            except Exception as exc:
                self.send_json({"ok": False, "error": str(exc)}, 500)
        elif path == "/api/update/start":
            self.send_json(start_update(str(body.get("url") or ""),
                                        str(body.get("version") or "")))
        elif path == "/api/screenshot":
            try:
                saved = take_screenshot()
                self.send_json({"ok": bool(saved), "path": saved})
            except Exception as exc:
                log("screenshot failed: %r" % exc)
                self.send_json({"ok": False, "error": str(exc)}, 500)
        else:
            self.send_json({"ok": False, "error": "not found"}, 404)


class LocalServer(ThreadingHTTPServer):
    # No SO_REUSEADDR: on Windows that would let this process silently
    # share a port with a stale instance instead of failing to bind.
    allow_reuse_address = False
    daemon_threads = True
    request_queue_size = 64     # a page asks for many things at once
