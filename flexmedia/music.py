"""Music services and the player on the Music page."""
import ctypes
import hashlib
import json
import os
import re
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
import urllib.parse
from pathlib import Path
from urllib.parse import urlparse, parse_qs, unquote, urlencode

from . import core
from .core import APP_DIR, FROZEN, POSTER_DIR, PYTHON312, log, write_whole

# parts that load after this one; flexmedia/__init__.py hands these over
LATER = {
    "posters": ("_http_json"),
}

_MUSIC_ART = re.compile(r"(^|\.)(googleusercontent|ytimg|ggpht)\.com$")


def music_art(url):
    """A cover the Music page shows, handed on so that it can be printed on a cassette."""
    u = urlparse(url)
    if u.scheme != "https" or not _MUSIC_ART.search(u.hostname or "") or u.port not in (None, 443):
        return None
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=15) as resp:
        end = urlparse(resp.geturl())
        if end.scheme != "https" or not _MUSIC_ART.search(end.hostname or ""):
            return None
        kind = (resp.headers.get("Content-Type") or "").split(";")[0].strip().lower()
        if kind not in ("image/jpeg", "image/png", "image/webp"):
            return None
        data = resp.read(6000001)
    return (data, kind) if 0 < len(data) <= 6000000 else None


# ------------------------------------------------------- music services
SERVICE_VIEWS = {
    "youtube": ("YouTube Music", "https://music.youtube.com"),
    "spotify": ("Spotify", "https://open.spotify.com"),
}

SERVICE_SRC = r"""
import os
import sys
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
LOG = os.path.join(HERE, "service-view.log")


def slog(msg):
    try:
        with open(LOG, "a", encoding="utf-8") as fh:
            fh.write(msg + "\n")
    except Exception:
        pass


try:
    import webview

    title = sys.argv[1]
    url = sys.argv[2]
    storage = sys.argv[3]
    os.makedirs(storage, exist_ok=True)
    try:
        from webview.platforms.edgechromium import EdgeChrome

        def load(self, url, old=EdgeChrome.load_url):
            self.webview.CoreWebView2.Settings.AreDefaultContextMenusEnabled = True
            old(self, url)
        EdgeChrome.load_url = load          # right-click, to paste
    except Exception:
        slog("no right-click menu:\n" + traceback.format_exc())
    slog("service view starting: %s -> %s (storage %s)" % (title, url, storage))
    webview.create_window(title, url, width=1180, height=800,
                          min_size=(700, 500), resizable=True,
                          background_color="#101012")
    webview.start(gui="edgechromium", private_mode=False,
                  storage_path=storage)
    slog("service view exited: %s" % title)
except Exception:
    slog("service view FAILED:\n" + traceback.format_exc())
"""


def desktop_app(service):
    """A separate program Flex Media can open, if it is on this PC."""
    if str(service or "").strip().lower() != "dawnfm":
        return None
    if FLEX_MUSIC.is_file():
        return FLEX_MUSIC
    for base in (os.environ.get("LOCALAPPDATA", "") + "\\Programs",
                 os.environ.get("ProgramFiles", "")):
        exe = Path(base) / "Dawn FM" / "dawnfm.exe"
        if base and exe.is_file():
            return exe
    return None


# ------------------------------------------------- Dawn FM inside Music
# Dawn FM (https://github.com/wenujacodes/DawnFM, GPL-3.0, by its own
# authors) stays the separate program it is. Its window is placed inside
# ours, so people get the real thing: its look, sign-ins and settings.
DAWN_REPO = "wenujacodes/DawnFM"
_dawn = {"hwnd": 0, "style": 0, "rect": None, "ours": False, "shown": False,
         "asked": 0.0, "was": False, "get": ""}
_dawn_lock = threading.Lock()


def _dawn_api():
    import ctypes
    from ctypes import wintypes
    u = ctypes.WinDLL("user32", use_last_error=True)
    u.GetWindowLongPtrW.restype = ctypes.c_ssize_t
    u.GetWindowLongPtrW.argtypes = [wintypes.HWND, ctypes.c_int]
    u.SetWindowLongPtrW.restype = ctypes.c_ssize_t
    u.SetWindowLongPtrW.argtypes = [wintypes.HWND, ctypes.c_int,
                                    ctypes.c_ssize_t]
    u.SetParent.argtypes = [wintypes.HWND, wintypes.HWND]
    u.SetParent.restype = wintypes.HWND
    u.SetWindowPos.argtypes = [wintypes.HWND, wintypes.HWND] + \
        [ctypes.c_int] * 4 + [wintypes.UINT]
    return u, ctypes, wintypes


_own_icons = {}


def _keep_own_icon(u, ctypes, wt):
    """Our window keeps our icon: the player's toolkit puts its own on
    whatever window is active, and docked that is ours."""
    send = u.SendMessageTimeoutW
    send.restype = ctypes.c_ssize_t
    send.argtypes = [wt.HWND, wt.UINT, ctypes.c_size_t, ctypes.c_ssize_t,
                     wt.UINT, wt.UINT, ctypes.POINTER(ctypes.c_size_t)]
    top = int(core._window.native.Handle.ToInt64())
    for kind in (0, 1):                 # the title bar's, the taskbar's
        now = ctypes.c_size_t()
        if not send(top, 0x7F, kind, 0, 2, 300, ctypes.byref(now)):
            continue
        if kind not in _own_icons:
            _own_icons[kind] = now.value
        elif now.value != _own_icons[kind]:
            send(top, 0x80, kind, _own_icons[kind], 2, 300,
                 ctypes.byref(now))


def _dawn_procs():
    """Every running dawnfm.exe: (process id, its file, seconds it has run)."""
    import ctypes
    from ctypes import wintypes as wt
    k = ctypes.WinDLL("kernel32")
    k.OpenProcess.restype = wt.HANDLE
    k.OpenProcess.argtypes = [wt.DWORD, wt.BOOL, wt.DWORD]
    k.CloseHandle.argtypes = [wt.HANDLE]
    k.QueryFullProcessImageNameW.argtypes = [
        wt.HANDLE, wt.DWORD, wt.LPWSTR, ctypes.POINTER(wt.DWORD)]
    k.GetProcessTimes.argtypes = [wt.HANDLE] + [
        ctypes.POINTER(ctypes.c_uint64)] * 4
    ids = (wt.DWORD * 8192)()
    got = wt.DWORD()
    ctypes.WinDLL("psapi").EnumProcesses(ids, ctypes.sizeof(ids),
                                         ctypes.byref(got))
    out = []
    for pid in ids[:got.value // 4]:
        p = k.OpenProcess(0x1000, False, pid) if pid else None
        if not p:
            continue
        path = ctypes.create_unicode_buffer(600)
        n = wt.DWORD(600)
        if k.QueryFullProcessImageNameW(p, 0, path, ctypes.byref(n)) and \
                path.value.lower().endswith("\\dawnfm.exe"):
            t = [ctypes.c_uint64() for _ in range(4)]
            k.GetProcessTimes(p, *(ctypes.byref(v) for v in t))
            out.append((pid, path.value.lower(),
                        time.time() - (t[0].value / 1e7 - 11644473600)))
        k.CloseHandle(p)
    return out


def _dawn_end(pid):
    import ctypes
    from ctypes import wintypes as wt
    k = ctypes.WinDLL("kernel32")
    k.OpenProcess.restype = wt.HANDLE
    k.TerminateProcess.argtypes = [wt.HANDLE, wt.UINT]
    k.WaitForSingleObject.argtypes = [wt.HANDLE, wt.DWORD]
    k.CloseHandle.argtypes = [wt.HANDLE]
    p = k.OpenProcess(0x100001, False, pid)
    if p:
        k.TerminateProcess(p, 0)
        k.WaitForSingleObject(p, 2000)
        k.CloseHandle(p)


def _dawn_windows():
    """The process ids that still have a Dawn FM window anywhere."""
    u, ctypes, wt = _dawn_api()
    have = set()

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def each(h, _):
        name = ctypes.create_unicode_buffer(64)
        u.GetWindowTextW(h, name, 64)
        if name.value == "Dawn FM":
            pid = wt.DWORD()
            u.GetWindowThreadProcessId(h, ctypes.byref(pid))
            have.add(pid.value)
        return True

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def outer(h, p):
        each(h, p)
        u.EnumChildWindows(h, each, 0)
        return True
    u.EnumWindows(outer, 0)
    return have


def dawn_sweep():
    """Players left running without a window (an older Flex Media that was
    restarted left them behind) are ended: nobody can see or stop them, and
    they hold on to the sign-in."""
    have = _dawn_windows()
    for pid, path, age in _dawn_procs():
        if pid not in have and age > 20:
            log("dawn fm: ended a leftover without a window (%d)" % pid)
            _dawn_end(pid)


def dawn_again():
    """Our player doesn't answer: close it, so the next look starts it anew."""
    with _dawn_lock:
        mine = str(FLEX_MUSIC).lower()
        for pid, path, _ in _dawn_procs():
            if path == mine:
                _dawn_end(pid)
        _dawn.update(hwnd=0, shown=False, asked=0.0)
    log("dawn fm: started again, it did not answer")
    return {"ok": True}


def _dawn_find(plain=False):
    """Dawn FM's own window, if the program is running. With our build here
    that is the one meant; plain=True looks for the ordinary program."""
    mine = str(FLEX_MUSIC).lower() if FLEX_MUSIC.is_file() else ""
    u, ctypes, wt = _dawn_api()
    k = ctypes.WinDLL("kernel32")
    found = []

    @ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def each(h, _):
        name = ctypes.create_unicode_buffer(64)
        u.GetWindowTextW(h, name, 64)
        if name.value == "Dawn FM":
            pid = wt.DWORD()
            u.GetWindowThreadProcessId(h, ctypes.byref(pid))
            p = k.OpenProcess(0x1000, False, pid.value)
            path = ctypes.create_unicode_buffer(600)
            n = wt.DWORD(600)
            if p:
                k.QueryFullProcessImageNameW(p, 0, path, ctypes.byref(n))
                k.CloseHandle(p)
            r = wt.RECT()
            u.GetWindowRect(h, ctypes.byref(r))
            low = path.value.lower()
            if low.endswith("dawnfm.exe") and (
                    r.right - r.left > 200 or plain and u.IsIconic(h)) and \
                    (low != mine if plain else not mine or low == mine):
                found.append(h)
        return True
    u.EnumWindows(each, 0)
    return found[0] if found else 0


def dawn_dock(box, launch=False):
    """Put Dawn FM's window at this place inside ours."""
    exe = desktop_app("dawnfm")
    if not exe:
        return {"state": "missing", "get": _dawn["get"]}
    if core._window is None:
        return {"state": "nowindow"}
    u, ctypes, wt = _dawn_api()
    with _dawn_lock:
        h = _dawn["hwnd"]
        if h and not u.IsWindow(h):
            _dawn.update(hwnd=0, shown=False)
            h = 0
        if not h:
            h = _dawn_find()
            if not h and FLEX_MUSIC.is_file() and _dawn_find(plain=True):
                # Two copies would each renew the same sign-in and end it.
                return {"state": "other"}
            if not h:
                if launch and time.time() - _dawn["asked"] > 15:
                    if FLEX_MUSIC.is_file():
                        dawn_sweep()
                    _dawn.update(asked=time.time(), ours=True)
                    open_desktop_app(exe)
                starting = time.time() - _dawn["asked"] < 15
                return {"state": "starting" if starting else "closed"}
            if not u.IsWindowVisible(h) and not launch and not _dawn["shown"]:
                return {"state": "closed"}
            r = wt.RECT()
            u.GetWindowRect(h, ctypes.byref(r))
            _dawn.update(hwnd=h, style=u.GetWindowLongPtrW(h, -16),
                         rect=(r.left, r.top, r.right - r.left,
                               r.bottom - r.top))
            if u.IsIconic(h) or u.IsZoomed(h):
                u.ShowWindow(h, 9)
                _dawn["style"] = u.GetWindowLongPtrW(h, -16)
            _keep_own_icon(u, ctypes, wt)
        top = int(core._window.native.Handle.ToInt64())
        u.GetParent.restype = wt.HWND
        u.GetParent.argtypes = [wt.HWND]
        if (u.GetParent(h) or 0) != top:
            # Found by the Music page or by us: either way it goes inside our
            # window, never loose on the screen. Our player starts see-through
            # (see its embed.rs) and comes out of hiding here.
            u.ShowWindow(h, 0)
            u.SetPropW.argtypes = [wt.HWND, wt.LPCWSTR, wt.HANDLE]
            u.SetPropW(h, "flex-show", 1)
            u.SetWindowLongPtrW(h, -20, u.GetWindowLongPtrW(h, -20) & ~0x08080080)
            # No frame of its own, and a child of our window.
            u.SetWindowLongPtrW(h, -16, (_dawn["style"] & ~0x90CF0000)
                                | 0x40000000)
            u.SetParent(h, top)
            log("dawn fm: docked")
        if u.IsIconic(h) or u.IsZoomed(h):
            u.ShowWindow(h, 9)
        now = u.GetWindowLongPtrW(h, -16)
        if now & 0x80CF0000 or not now & 0x40000000:
            u.SetWindowLongPtrW(h, -16, (now & ~0x80CF0000) | 0x40000000)
        x, y, w, t = (int(v) for v in box)
        u.SetWindowPos(h, 0, x, y, max(300, w), max(200, t), 0x0010 | 0x0040)
        _dawn["shown"] = True
        _keep_own_icon(u, ctypes, wt)
        return {"state": "ready", "flex": FLEX_MUSIC.is_file(),
                "now": dawn_state() if FLEX_MUSIC.is_file() else {}}


def _music_hush():
    """The moment the player shows a window, it is put away again."""
    u, _, _ = _dawn_api()
    until = time.time() + 12
    while time.time() < until and not _dawn["shown"]:
        h = _dawn_find()
        if h and u.IsWindowVisible(h):
            u.ShowWindow(h, 0)
            return
        time.sleep(.03)


def music_engine(launch=False):
    """Our player, running out of sight: the Music page draws what it tells."""
    if not FLEX_MUSIC.is_file():
        return {"state": "missing"}
    u, ctypes, wt = _dawn_api()
    with _dawn_lock:
        h = _dawn["hwnd"]
        if h and not u.IsWindow(h):
            _dawn.update(hwnd=0, shown=False)
            h = 0
        if not h:
            h = _dawn_find()
            if not h and _dawn_find(plain=True):
                return {"state": "other"}
            if not h:
                if launch and time.time() - _dawn["asked"] > 15:
                    dawn_sweep()
                    _dawn.update(asked=time.time(), ours=True)
                    open_desktop_app(FLEX_MUSIC)
                    threading.Thread(target=_music_hush, daemon=True).start()
                return {"state": "starting" if time.time() -
                        _dawn["asked"] < 15 else "closed"}
            r = wt.RECT()
            u.GetWindowRect(h, ctypes.byref(r))
            _dawn.update(hwnd=h, style=u.GetWindowLongPtrW(h, -16),
                         rect=(r.left, r.top, r.right - r.left,
                               r.bottom - r.top), ours=True)
            pid = wt.DWORD()
            u.GetWindowThreadProcessId(h, ctypes.byref(pid))
            _tie_to_us(pid.value)
        if u.IsWindowVisible(h) and not _dawn["shown"]:
            u.ShowWindow(h, 0)
    return {"state": "ready", "now": dawn_state()}


def music_sheet(name):
    """One of the player's bigger pieces: its open page, or what is up next."""
    p = Path(os.environ.get("YTM_DATA_DIR") or
             Path(os.environ.get("APPDATA", "")) / "DawnFM" / "data")
    return (p / ("flex-%s.json" % name)).read_bytes()


# ----------------------------------------------------------- kept queues
QUEUES_PATH = APP_DIR / "music-queues.json"
_queues_lock = threading.Lock()


def music_lists():
    """The queues kept under a name."""
    try:
        got = json.loads(QUEUES_PATH.read_text(encoding="utf-8"))
        return [q for q in got if isinstance(q, dict) and q.get("id")
                and isinstance(q.get("songs"), list)]
    except FileNotFoundError:
        return []
    except (OSError, ValueError, TypeError) as exc:
        # Never written over by an empty one: put aside, so it can be looked at.
        log("music queues: could not be read (%r)" % exc)
        try:
            os.replace(QUEUES_PATH, QUEUES_PATH.with_suffix(".damaged.json"))
        except OSError:
            pass
        return []


def _queue_songs(songs):
    """Only what the player and the page need of each song."""
    def link(x):
        x = x if isinstance(x, list) and x else [None]
        return [str(x[0] or "")[:200],
                str(x[1])[:200] if len(x) > 1 and x[1] else None]
    out = []
    for s in songs if isinstance(songs, list) else []:
        if not isinstance(s, dict) or not s.get("id") or not s.get("t"):
            continue
        d, al = s.get("d"), s.get("al")
        out.append({"id": str(s["id"])[:200], "t": str(s["t"])[:300],
                    "a": [link(x) for x in (s.get("a") or [])[:12]],
                    "al": link(al) if al else None,
                    "d": int(d) if isinstance(d, (int, float)) else None,
                    "im": str(s["im"])[:900] if s.get("im") else None,
                    "e": bool(s.get("e"))})
    return out[:2000]


def _queue_play(songs, kind, at=0):
    """Hand songs to the player: too many for one line, so through a file."""
    if not songs:
        return {"ok": False, "error": "There are no songs in it yet"}
    folder = Path(os.environ.get("YTM_DATA_DIR") or
                  Path(os.environ.get("APPDATA", "")) / "DawnFM" / "data")
    try:
        write_whole(folder / "flex-load.json", json.dumps(songs))
    except OSError as exc:
        log("music queues: could not hand over (%r)" % exc)
        return {"ok": False, "error": "The music player isn\u2019t ready"}
    line = {"a": "load", "k": kind if kind in ("next", "end") else "now",
            "i": max(0, min(len(songs) - 1, int(at or 0)))}
    if not dawn_send("do " + json.dumps(line)):
        return {"ok": False, "error": "The music player isn\u2019t ready"}
    return {"ok": True}


def music_lists_do(body):
    """Make, change, delete or play a kept queue."""
    act, name = body.get("do"), " ".join(str(body.get("name") or "").split())[:60]
    songs = _queue_songs(body.get("songs"))
    if act == "once":
        return _queue_play(songs, body.get("k"))
    with _queues_lock:
        lists = music_lists()
        one = next((q for q in lists if q["id"] == body.get("id")), None)
        if act == "save" and name:
            lists.insert(0, {"id": "%x" % time.time_ns(), "name": name,
                             "songs": songs})
        elif not one:
            return {"ok": False, "lists": lists,
                    "error": "That queue isn\u2019t there any more"}
        elif act == "play":
            return dict(_queue_play(one["songs"], body.get("k"),
                                    body.get("i")), lists=lists)
        elif act == "add":
            one["songs"] = (one["songs"] + songs)[:2000]
        elif act == "songs" and isinstance(body.get("songs"), list):
            one["songs"] = songs
        elif act == "name" and name:
            one["name"] = name
        elif act == "delete":
            lists.remove(one)
        else:
            return {"ok": False, "lists": lists}
        try:
            write_whole(QUEUES_PATH, json.dumps(lists, ensure_ascii=False))
        except OSError as exc:
            log("music queues: not saved (%r)" % exc)
            return {"ok": False, "lists": music_lists()}
        return {"ok": True, "lists": lists}


def boot_sounds():
    """Consoles whose own start-up sound is here."""
    try:
        return sorted(f.stem for f in (POSTER_DIR / "boot").glob("*.mp3"))
    except OSError:
        return []


def model_dirs():
    """Where 3D models live: this computer's own first (MODEL_DIRS)."""
    return [POSTER_DIR / "models",
            Path(getattr(sys, "_MEIPASS", None) or APP_DIR) / "models"]


def dawn_hide():
    """Another page is open: out of sight, the music plays on."""
    u, _, _ = _dawn_api()
    with _dawn_lock:
        h = _dawn["hwnd"]
        if h and _dawn["shown"] and u.IsWindow(h):
            u.ShowWindow(h, 0)
        _dawn["shown"] = False
    return {"state": "hidden"}


def dawn_release():
    """Give Dawn FM its own window back; close it if we opened it."""
    try:
        u, _, _ = _dawn_api()
        h = _dawn["hwnd"]
        if not h or not u.IsWindow(h):
            return
        u.ShowWindow(h, 0)
        u.SetParent(h, None)
        u.SetWindowLongPtrW(h, -16, _dawn["style"])
        u.SetWindowPos(h, 0, *_dawn["rect"], 0x0020 | 0x0010)
        if _dawn["ours"]:
            u.PostMessageW(h, 0x10, 0, 0)
        else:
            u.ShowWindow(h, 8)
        _dawn.update(hwnd=0, shown=False)
    except Exception as exc:
        log("dawn fm: could not undock (%r)" % exc)


_job = [None]


def _tie_to_us(pid):
    """Windows ends this player when Flex Media ends, however that happens."""
    import ctypes
    from ctypes import wintypes as wt
    k = ctypes.WinDLL("kernel32")
    k.CreateJobObjectW.restype = k.OpenProcess.restype = wt.HANDLE
    k.CreateJobObjectW.argtypes = [ctypes.c_void_p, wt.LPCWSTR]
    k.SetInformationJobObject.argtypes = [wt.HANDLE, ctypes.c_int,
                                          ctypes.c_void_p, wt.DWORD]
    k.AssignProcessToJobObject.argtypes = [wt.HANDLE, wt.HANDLE]
    k.CloseHandle.argtypes = [wt.HANDLE]
    if _job[0] is None:
        job = k.CreateJobObjectW(None, None)
        size = 144 if ctypes.sizeof(ctypes.c_void_p) == 8 else 112
        limits = ctypes.create_string_buffer(size)
        limits[16:20] = (0x2000).to_bytes(4, "little")    # end with the last handle
        if not job or not k.SetInformationJobObject(job, 9, limits, size):
            return
        _job[0] = job
    p = k.OpenProcess(0x0101, False, pid)
    if p:
        k.AssignProcessToJobObject(_job[0], p)
        k.CloseHandle(p)


def music_quit():
    """Flex Media is closing: its player closes too, and the music with it. It
    is asked first, so it can save; then it is ended if it is still there."""
    dawn_release()
    if not FLEX_MUSIC.is_file():
        return
    try:
        mine = str(FLEX_MUSIC).lower()
        u, ctypes, wt = _dawn_api()
        for asked in range(8):
            left = [pid for pid, path, _ in _dawn_procs() if path == mine]
            if not left:
                return
            if not asked:
                h = _dawn_find()
                if h:
                    u.PostMessageW(h, 0x10, 0, 0)
            time.sleep(.15)
        for pid in left:
            _dawn_end(pid)
    except Exception as exc:
        log("music player: could not close it (%r)" % exc)


def dawn_settings():
    """Show Dawn FM's own settings page (its account button opens it)."""
    h = _dawn["hwnd"]
    if not h:
        return {"ok": False}
    began = time.time()
    import clr
    wpf = r"C:\Windows\Microsoft.NET\Framework64\v4.0.30319\WPF"
    if wpf not in sys.path:
        sys.path.append(wpf)
    clr.AddReference("UIAutomationClient")
    clr.AddReference("UIAutomationTypes")
    import System
    from System.Windows.Automation import (AutomationElement, TreeScope,
                                           PropertyCondition, InvokePattern)
    root = AutomationElement.FromHandle(System.IntPtr(int(h)))
    named = lambda n: root.FindFirst(
        TreeScope.Descendants,
        PropertyCondition(AutomationElement.NameProperty, n))
    if named("Sign out") or named("Transfer from Spotify"):
        return {"ok": True}
    b = named("My account") or named("Settings")
    if not b:
        return {"ok": False}
    b.GetCurrentPattern(InvokePattern.Pattern).Invoke()
    log("dawn fm: settings opened in %.1fs" % (time.time() - began))
    return {"ok": True}


def dawn_get():
    """Download Dawn FM's official installer from its own page, check it
    against the fingerprint GitHub lists, and start it."""
    def work():
        try:
            rel = _http_json("https://api.github.com/repos/%s/releases/latest"
                             % DAWN_REPO)
            asset = next(a for a in rel.get("assets") or []
                         if a["name"].endswith("windows-x64-setup.exe")
                         and a["browser_download_url"].startswith(
                             "https://github.com/%s/" % DAWN_REPO))
            want = str(asset.get("digest") or "")
            _dawn["get"] = "Downloading Dawn FM\u2026"
            req = urllib.request.Request(asset["browser_download_url"],
                                         headers={"User-Agent": "FlexMedia"})
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            if not want.startswith("sha256:") or \
                    hashlib.sha256(data).hexdigest() != want[7:]:
                raise ValueError("the download doesn't match")
            dst = APP_DIR / "downloads" / asset["name"]
            dst.parent.mkdir(parents=True, exist_ok=True)
            dst.write_bytes(data)
            _dawn["get"] = "Finish the Dawn FM installer that just opened."
            os.startfile(str(dst))
        except Exception as exc:
            log("dawn fm: download failed (%r)" % exc)
            _dawn["get"] = ("The download didn't work. Check your internet "
                            "and try again.")
    if not _dawn["get"].startswith("Downloading"):
        _dawn["get"] = "Downloading Dawn FM\u2026"
        threading.Thread(target=work, daemon=True).start()
    return {"ok": True}


# Flex Media's own build of Dawn FM: the same player, made to be a page here.
# Its source is https://github.com/wenujacodes/DawnFM with one extra file,
# src/embed.rs (GPL-3.0, like the rest of it).
FLEX_MUSIC = (Path(sys.executable).resolve().parent if FROZEN
              else APP_DIR) / "music-player" / "dawnfm.exe"


def dawn_send(line):
    """One command for our build of Dawn FM, over its local pipe."""
    user = "".join(c if c.isascii() and (c.isalnum() or c in "-_") else "_"
                   for c in os.environ.get("USERNAME", ""))
    data = ("flex " + " ".join(str(line).split()) + "\n").encode("utf-8")
    for _ in range(12):
        try:
            with open("\\\\.\\pipe\\dawnfm-flex-" + user, "wb",
                      buffering=0) as pipe:
                pipe.write(data[:900])
            return True
        except FileNotFoundError:
            return False
        except OSError:
            time.sleep(.04)      # another line is just going through
    return False


def dawn_state():
    """What our build says is on: page, song, playing."""
    try:
        p = Path(os.environ.get("YTM_DATA_DIR") or
                 Path(os.environ.get("APPDATA", "")) / "DawnFM" / "data")
        return json.loads((p / "flex-state.json").read_text(
            encoding="utf-8"))
    except Exception:
        return {}


def open_desktop_app(exe):
    try:
        if exe == FLEX_MUSIC:
            new = exe.with_name("dawnfm-new.exe")
            if new.is_file():        # it came while the old one was playing
                try:
                    os.replace(new, exe)
                    log("music player: the new one is in place")
                except OSError as exc:
                    log("music player: still the old one (%r)" % exc)
            subprocess.Popen([str(exe), "--flex"], cwd=str(exe.parent))
            return True
        os.startfile(str(exe), cwd=str(exe.parent))
        log("opened %s" % exe.name)
        return True
    except OSError as exc:
        log("could not open %s: %r" % (exe.name, exc))
        return False


def open_service_view(service):
    """Open a music service in its own persistent-profile web view.

    Sign-in happens inside the view on the service's own pages; the app
    never sees or stores the user's credentials. Each service gets its
    own WebView2 storage folder so the sign-in sticks between sessions.
    """
    info = SERVICE_VIEWS.get(str(service or "").strip().lower())
    if not info:
        return False
    title, url = info
    helper = APP_DIR / "service_view.pyw"
    try:
        if not helper.exists() or \
                helper.read_text(encoding="utf-8") != SERVICE_SRC:
            helper.write_text(SERVICE_SRC, encoding="utf-8")
    except Exception as exc:
        log("service helper write failed: %r" % exc)
        return False
    storage = APP_DIR / ("webview-data-" +
                         str(service).strip().lower())
    try:
        storage.mkdir(parents=True, exist_ok=True)
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        subprocess.Popen([PYTHON312, str(helper), title, url,
                          str(storage)], cwd=str(APP_DIR),
                         creationflags=flags)
        log("service view opened: %s" % title)
        return True
    except Exception as exc:
        log("service view failed: %r" % exc)
        return False
