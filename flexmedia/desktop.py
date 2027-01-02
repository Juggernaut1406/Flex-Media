"""The window, the shortcut and starting up."""
import ctypes
import importlib
import json
import os
import site
import struct
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import webbrowser
import zlib
import urllib.parse
from pathlib import Path

from . import core
from .core import (
    APP_DIR, APP_NAME, APP_USER_MODEL_ID, CONFIG, CONFIG_PATH, ICON_PATH,
    INDEX_PATH, MUTEX_NAME, POSTER_DIR, PROGRAM, PYTHON312, VERSION, _state,
    log, save_config,
)
from .library import annotate_library, auto_scan_watcher, do_scan, write_status
from .music import SERVICE_SRC, dawn_release, music_quit
from .video import find_ffmpeg, load_probe_cache
from .server import Handler, LocalServer
from .phone import ensure_pin, lan_ip
from .popout import POPOUT_SRC

# ---------------------------------------------------------------- install
def make_icon():
    """Charcoal rounded tile with a silver play triangle, as PNG-in-ICO."""
    size = 256
    px = bytearray(size * size * 4)
    for y in range(size):
        for x in range(size):
            i = (y * size + x) * 4
            r = 34 + int(26 * (1 - y / size))
            px[i:i + 4] = bytes((r, r, r + 4, 255))
            # play triangle
            cx, cy = x - 88, y - 128
            if 0 <= cx <= 96 and abs(cy) <= 62 - cx * 62 // 96:
                px[i:i + 4] = bytes((232, 234, 240, 255))
            # film-strip holes
            if x < 26 or x > size - 27:
                if (y % 42) < 24 and 8 < (x if x < 26 else size - x) < 20:
                    px[i:i + 4] = bytes((110, 114, 126, 255))
    stride = size * 4
    scanlines = b"".join(b"\x00" + bytes(px[y * stride:(y + 1) * stride])
                         for y in range(size))

    def chunk(tag, data):
        return (struct.pack(">I", len(data)) + tag + data +
                struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))

    png = (b"\x89PNG\r\n\x1a\n"
           + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0))
           + chunk(b"IDAT", zlib.compress(bytes(scanlines), 6))
           + chunk(b"IEND", b""))
    ico = struct.pack("<HHH", 0, 1, 1) + struct.pack(
        "<BBBBHHII", 0, 0, 0, 0, 1, 32, len(png), 6 + 16) + png
    ICON_PATH.write_bytes(ico)


def ensure_shortcut():
    if os.name != "nt":
        return
    desktop = Path.home() / "Desktop"
    shortcut = desktop / (APP_NAME + ".lnk")
    try:
        if not ICON_PATH.exists():
            make_icon()
    except Exception as exc:
        log("icon failed: %r" % exc)
    # Rewrite the shortcut once for the desktop-window version so its
    # target/icon are known-good, then leave it alone on later launches.
    marker = APP_DIR / ".desktop-shortcut-v2"
    if shortcut.exists() and marker.exists():
        return
    script = (
        "$s=(New-Object -ComObject WScript.Shell).CreateShortcut('%s');"
        "$s.TargetPath='%s';$s.Arguments='\"%s\"';$s.WorkingDirectory='%s';"
        "$s.IconLocation='%s,0';$s.Description='%s';$s.WindowStyle=1;$s.Save()"
        % (shortcut, PYTHON312, PROGRAM, APP_DIR, ICON_PATH, APP_NAME))
    try:
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        subprocess.run(["powershell", "-NoProfile", "-Command", script],
                       timeout=30, creationflags=flags,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        log("shortcut written: %s exists=%s target=%s app=%s icon=%s"
            % (shortcut, shortcut.exists(), PYTHON312,
               PROGRAM, ICON_PATH))
        if shortcut.exists():
            marker.write_text(VERSION, encoding="utf-8")
    except Exception as exc:
        log("shortcut failed: %r" % exc)



# ---------------------------------------------------------------- desktop
def ping(port, timeout=0.6):
    try:
        with urllib.request.urlopen(
                "http://127.0.0.1:%d/api/ping" % port, timeout=timeout) as resp:
            data = json.loads(resp.read())
            return data if data.get("app") == APP_NAME else None
    except Exception:
        return None


def already_running(port):
    return ping(port) is not None


def focus_existing_window(retries=12):
    """Bring the already-open Flex Media window to the front."""
    if os.name != "nt":
        return False
    try:
        import ctypes
        user32 = ctypes.windll.user32
        for _ in range(retries):
            hwnd = user32.FindWindowW(None, APP_NAME)
            if hwnd:
                if user32.IsIconic(hwnd):
                    user32.ShowWindow(hwnd, 9)  # SW_RESTORE
                user32.SetForegroundWindow(hwnd)
                log("focused existing window hwnd=%s" % hwnd)
                return True
            time.sleep(0.4)
    except Exception as exc:
        log("focus existing failed: %r" % exc)
    return False


def acquire_single_instance(wait_seconds=0):
    """Named mutex: True if this process is the one desktop instance."""
    if os.name != "nt":
        return True
    import ctypes
    kernel32 = ctypes.windll.kernel32
    deadline = time.time() + wait_seconds
    while True:
        handle = kernel32.CreateMutexW(None, False, MUTEX_NAME)
        already = kernel32.GetLastError() == 183  # ERROR_ALREADY_EXISTS
        if handle and not already:
            core._mutex_handle = handle  # keep for the life of the process
            return True
        if handle:
            kernel32.CloseHandle(handle)
        if time.time() >= deadline:
            return False
        time.sleep(0.4)


def ensure_webview():
    """Import pywebview, pip-installing it into Python 3.12 user site
    if it is missing. Returns the module or None."""
    try:
        import webview
        log("pywebview present version=%s" % getattr(webview, "__version__", "?"))
        return webview
    except Exception as exc:
        log("pywebview import failed, installing: %r" % exc)
    python_exe = Path(sys.executable).with_name("python.exe")
    if not python_exe.exists():
        python_exe = Path(sys.executable)
    pip_log = APP_DIR / "pip-install.log"
    try:
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        with pip_log.open("wb") as out:
            result = subprocess.run(
                [str(python_exe), "-m", "pip", "install", "--user",
                 "--disable-pip-version-check", "pywebview"],
                timeout=600, creationflags=flags, stdout=out,
                stderr=subprocess.STDOUT)
        log("pip install pywebview rc=%s (see pip-install.log)"
            % result.returncode)
    except Exception as exc:
        log("pip install pywebview failed: %r" % exc)
        return None
    user_site = site.getusersitepackages()
    if user_site and user_site not in sys.path:
        sys.path.append(user_site)
    importlib.invalidate_caches()
    try:
        import webview
        log("pywebview installed version=%s"
            % getattr(webview, "__version__", "?"))
        return webview
    except Exception as exc:
        log("pywebview still not importable after install: %r" % exc)
        return None


def kill_listener(port):
    """Terminate the process listening on 127.0.0.1:port (Windows)."""
    if os.name != "nt":
        return False
    try:
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        out = subprocess.run(["netstat", "-ano", "-p", "TCP"],
                             timeout=15, creationflags=flags,
                             stdout=subprocess.PIPE,
                             stderr=subprocess.DEVNULL).stdout.decode(
                                 "utf-8", "ignore")
        for line in out.splitlines():
            parts = line.split()
            if len(parts) >= 5 and parts[0] == "TCP" \
                    and parts[1] == "127.0.0.1:%d" % port \
                    and parts[3] == "LISTENING":
                pid = int(parts[4])
                if pid == os.getpid():
                    return False
                log("terminating stale TommyFlex listener pid=%d port=%d"
                    % (pid, port))
                os.kill(pid, 9)
                return True
    except Exception as exc:
        log("kill_listener %d failed: %r" % (port, exc))
    return False


def stop_old_browser_instances():
    """Retire pre-desktop server instances (e.g. the stale 8899/8901
    browser-tab servers) through their own /api/restart endpoint.
    Their restart spawns this new code, which sees the single-instance
    mutex held here, focuses this app and exits - so the old process
    dies and no duplicate is left. Desktop instances are never touched.
    """
    stopped = []
    for port in sorted({8899, 8900, 8901, CONFIG["port"]}):
        info = ping(port)
        if info and not info.get("desktop"):
            try:
                # POST, not GET: the old browser version only has the
                # POST restart endpoint its Restart button uses.
                request = urllib.request.Request(
                    "http://127.0.0.1:%d/api/restart" % port,
                    data=b"{}", headers={"Content-Type": "application/json"},
                    method="POST")
                with urllib.request.urlopen(request, timeout=3) as resp:
                    resp.read()
                stopped.append(port)
                log("asked old browser instance on %d to restart/exit" % port)
            except Exception as exc:
                # The very first 8899 build predates the restart
                # endpoint entirely. Its ping already proved it is
                # Flex Media, so terminate just the process
                # listening on that port.
                log("old instance on %d restart failed: %r; "
                    "terminating its listener" % (port, exc))
                if kill_listener(port):
                    stopped.append(port)
    for port in stopped:
        for _ in range(40):
            if not already_running(port):
                log("old instance on %d is gone" % port)
                break
            time.sleep(0.25)
        else:
            log("old instance on %d still responding after wait" % port)
    return stopped


def virtual_screen():
    """(x, y, width, height) of the whole multi-monitor desktop."""
    if os.name == "nt":
        try:
            import ctypes
            user32 = ctypes.windll.user32
            return (user32.GetSystemMetrics(76), user32.GetSystemMetrics(77),
                    user32.GetSystemMetrics(78), user32.GetSystemMetrics(79))
        except Exception:
            pass
    return (0, 0, 1920, 1080)


def window_geometry():
    """Saved geometry if still on screen, else a windowed spot on the
    second monitor when there is one (where the user put the browser
    window), otherwise the primary monitor. Never fullscreen."""
    vx, vy, vw, vh = virtual_screen()
    saved = CONFIG.get("window")
    try:
        import ctypes
        size = ctypes.windll.user32.GetSystemMetrics
        if saved and saved["width"] >= size(0) and saved["height"] >= size(1):
            saved = None        # left over from full screen
    except Exception:
        pass
    if saved and 700 <= saved["width"] <= vw and 500 <= saved["height"] <= vh:
        cx = saved["x"] + saved["width"] // 2
        cy = saved["y"] + saved["height"] // 2
        if vx <= cx < vx + vw and vy <= cy < vy + vh:
            return saved
    if vw >= 3840:  # two 1440p/1080p monitors side by side
        return {"x": vx + vw // 2 + 60, "y": vy + 60,
                "width": min(1320, vw // 2 - 120),
                "height": min(1180, vh - 140)}
    return {"x": vx + 80, "y": vy + 60,
            "width": min(1280, vw - 160), "height": min(900, vh - 140)}


def allow_right_click():
    """The window's own right-click menu (cut, copy, paste). pywebview has it
    off; the page says where it may open (see start.js)."""
    try:
        from webview.platforms.edgechromium import EdgeChrome
        old = EdgeChrome.load_url

        def load(self, url):
            try:
                self.webview.CoreWebView2.Settings \
                    .AreDefaultContextMenusEnabled = True
            except Exception as exc:
                log("right-click menu failed: %r" % exc)
            old(self, url)
        EdgeChrome.load_url = load
    except Exception as exc:
        log("right-click menu failed: %r" % exc)


def run_desktop_window(webview, url):
    """Open the native window and block until the user closes it."""
    if os.name == "nt":
        try:
            import ctypes
            # Own taskbar identity instead of grouping under Python.
            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(
                APP_USER_MODEL_ID)
        except Exception as exc:
            log("AppUserModelID failed: %r" % exc)
    geo = window_geometry()
    CONFIG["window"] = geo
    log("opening desktop window %s at x=%d y=%d %dx%d"
        % (url, geo["x"], geo["y"], geo["width"], geo["height"]))
    core._window = webview.create_window(
        APP_NAME, url, x=geo["x"], y=geo["y"],
        width=geo["width"], height=geo["height"],
        min_size=(900, 600), resizable=True, fullscreen=False,
        background_color="#101012", text_select=True)

    def on_moved(x, y):
        if core._fullscreen:
            return
        CONFIG["window"] = dict(CONFIG.get("window") or geo, x=int(x), y=int(y))

    def on_resized(width, height):
        if core._fullscreen:
            return
        CONFIG["window"] = dict(CONFIG.get("window") or geo,
                                width=int(width), height=int(height))

    def on_closing():
        dawn_release()
        save_config()
        write_status()
        log("desktop window closing, geometry=%s" % CONFIG.get("window"))

    try:
        core._window.events.moved += on_moved
        core._window.events.resized += on_resized
        core._window.events.closing += on_closing
    except Exception as exc:
        log("window events failed: %r" % exc)
    storage = APP_DIR / "webview-data"
    storage.mkdir(parents=True, exist_ok=True)
    allow_right_click()
    try:
        webview.start(gui="edgechromium", private_mode=False,
                      storage_path=str(storage), icon=str(ICON_PATH))
    except TypeError:
        # Older pywebview without the icon argument.
        webview.start(gui="edgechromium", private_mode=False,
                      storage_path=str(storage))
    t = threading.Thread(target=music_quit, daemon=True)
    t.start()
    t.join(4)
    log("desktop window closed")


def run_helper():
    """The installed app has no separate Python: it opens its extra windows
    (music services, pop-out) by starting itself with the helper's
    name. True when this copy was only that window."""
    if len(sys.argv) < 2:
        return False
    source = {"service_view.pyw": SERVICE_SRC,
              "popout.pyw": POPOUT_SRC}.get(Path(sys.argv[1]).name)
    if source is None:
        return False
    sys.argv = sys.argv[1:]
    exec(compile(source, sys.argv[0], "exec"),
         {"__name__": "__main__", "__file__": sys.argv[0]})
    return True


def main():
    if getattr(sys, "frozen", False) and run_helper():
        return
    # Always run under Python 3.12, even if .pyw is associated elsewhere.
    if os.name == "nt" and "python312" not in sys.executable.lower() \
            and Path(PYTHON312).exists() and not os.environ.get("TF_REEXEC"):
        env = dict(os.environ, TF_REEXEC="1")
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        subprocess.Popen([PYTHON312, str(PROGRAM)]
                         + sys.argv[1:], env=env, creationflags=flags)
        return
    POSTER_DIR.mkdir(parents=True, exist_ok=True)
    if not CONFIG_PATH.exists():
        save_config()
    _state["ffmpeg"] = find_ffmpeg()
    log("starting %s %s pid=%d python=%s ffmpeg=%s"
        % (APP_NAME, VERSION, os.getpid(), sys.executable, _state["ffmpeg"]))

    # Single instance: a restart-spawned copy waits for the old process
    # to release the mutex; a plain re-launch just focuses the window.
    wait = 20 if os.environ.get("TF_RESTART") else 0
    if not acquire_single_instance(wait_seconds=wait):
        log("another desktop instance is running; focusing it")
        focus_existing_window()
        return

    ensure_shortcut()
    if "--no-browser" in sys.argv:
        webview = None  # headless testing: no window, touch nothing else
    else:
        # Make sure the native window can open BEFORE retiring the old
        # browser-tab servers, so the user is never left with nothing.
        webview = ensure_webview()
        stopped = stop_old_browser_instances()
        if stopped:
            log("retired old browser instances on ports %s" % stopped)

    port = CONFIG["port"]
    bind_host = "0.0.0.0" if CONFIG.get("lan_enabled") else "127.0.0.1"
    if CONFIG.get("lan_enabled"):
        ensure_pin()
    server = None
    for candidate in range(port, port + 10):
        try:
            server = LocalServer((bind_host, candidate), Handler)
            port = candidate
            break
        except OSError:
            continue
    if server is None:
        log("no free port near %d" % port)
        return
    if CONFIG["port"] != port:
        CONFIG["port"] = port
        save_config()

    # Serve the cached index instantly when we have one; rescan in background.
    if INDEX_PATH.exists():
        try:
            _state["library"] = annotate_library(
                json.loads(INDEX_PATH.read_text(encoding="utf-8")))
            _state["scanned_at"] = _state["library"].get("scanned_at")
        except Exception:
            _state["library"] = None
    load_probe_cache()

    def first_scan():
        if _state["library"]:        # the window comes first; the list is there already
            time.sleep(5)
        do_scan()
    threading.Thread(target=first_scan, daemon=True).start()
    threading.Thread(target=auto_scan_watcher, daemon=True).start()
    threading.Thread(target=server.serve_forever, daemon=True).start()

    url = "http://127.0.0.1:%d/" % port
    if CONFIG.get("lan_enabled"):
        log("serving %s + LAN http://%s:%d/ (home network only, PIN "
            "required, not internet)" % (url, lan_ip(), port))
    else:
        log("serving %s (127.0.0.1 only, local machine)" % url)
    write_status()
    if "--no-browser" in sys.argv:
        # Headless/server-only mode (testing); no window, no browser.
        try:
            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            pass
        return
    if webview is None:
        # Last-resort fallback so the library still opens somehow.
        log("pywebview unavailable; falling back to browser tab")
        webbrowser.open(url)
        try:
            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            pass
        return
    run_desktop_window(webview, url)
    # Window closed: exit fully so the port and mutex are released and
    # the next shortcut click starts clean.
    save_config()
    os._exit(0)
