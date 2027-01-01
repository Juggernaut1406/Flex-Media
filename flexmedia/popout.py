"""The pop-out video window."""
import subprocess
from urllib.parse import urlparse, parse_qs, unquote, urlencode

from .core import APP_DIR, CONFIG, PYTHON312, log
from .server import allowed_path

# ------------------------------------------------------------- pop-out video
POPOUT_PAGE = """<!doctype html><html><head><meta charset=utf-8>
<title>Flex Media Pop-out</title><style>
html,body{margin:0;height:100%;background:#000;overflow:hidden}
video{width:100%;height:100%;display:block;background:#000}
#x{position:fixed;top:10px;right:10px;z-index:9;background:rgba(20,20,24,.75);
color:#fff;border:1px solid rgba(255,255,255,.3);border-radius:99px;
padding:7px 15px;font:700 13px system-ui;cursor:pointer;opacity:0;transition:opacity .2s}
body:hover #x{opacity:1}
</style></head><body>
<button id="x" onclick="window.close()">Close pop-out</button>
<video id="v" autoplay controls playsinline></video>
<script>
const q=new URLSearchParams(location.search);
const path=q.get("path"),t0=parseFloat(q.get("t")||"0"),audio=q.get("audio");
let base=t0;
const v=document.getElementById("v");
let u="/stream?path="+encodeURIComponent(path)+"&t="+t0;
if(audio&&+audio>=0)u+="&audio="+audio;
v.src=u;
function now(){return base+(isFinite(v.currentTime)?v.currentTime:0)}
function save(){
  try{navigator.sendBeacon("/api/progress",new Blob([JSON.stringify(
    {path:path,t:now(),duration:0,kind:"popout",title:path.split(/[\\/]/).pop()})],
    {type:"application/json"}))}catch(e){}
}
setInterval(save,5000);
addEventListener("beforeunload",save);
v.addEventListener("pause",save);
</script></body></html>"""

POPOUT_SRC = r'''import os
import sys
import traceback

HERE = os.path.dirname(os.path.abspath(__file__))
LOG = os.path.join(HERE, "popout.log")


def plog(msg):
    try:
        with open(LOG, "a", encoding="utf-8") as fh:
            fh.write(msg + "\n")
    except Exception:
        pass


try:
    import webview

    url = sys.argv[1] if len(sys.argv) > 1 else "about:blank"
    plog("popout starting: %s" % url)
    storage = os.path.join(HERE, "webview-data-popout")
    os.makedirs(storage, exist_ok=True)
    try:
        win = webview.create_window("Flex Media Pop-out", url, width=680,
                                    height=420, min_size=(320, 200),
                                    resizable=True, on_top=True,
                                    background_color="#000000")
    except TypeError:
        win = webview.create_window("Flex Media Pop-out", url, width=680,
                                    height=420, min_size=(320, 200),
                                    resizable=True,
                                    background_color="#000000")

    def _shown():
        plog("popout window shown")

    def _loaded():
        plog("popout page loaded")

    try:
        win.events.shown += _shown
        win.events.loaded += _loaded
    except Exception:
        pass
    webview.start(gui="edgechromium", private_mode=False,
                  storage_path=storage)
    plog("popout webview exited")
except Exception:
    plog("popout FAILED:\n" + traceback.format_exc())
'''


def open_popout(path, t=0, audio=-1):
    """Open the current video in its own small window showing only the
    video (separate pywebview process, like Ampchor's pop-out)."""
    target = allowed_path(path)
    if not target or not target.is_file():
        return False
    helper = APP_DIR / "popout.pyw"
    try:
        if not helper.exists() or \
                helper.read_text(encoding="utf-8") != POPOUT_SRC:
            helper.write_text(POPOUT_SRC, encoding="utf-8")
    except Exception as exc:
        log("popout helper write failed: %r" % exc)
        return False
    url = "http://127.0.0.1:%d/popout?%s" % (
        CONFIG["port"], urlencode({"path": str(target),
                                   "t": int(t or 0), "audio": audio}))
    try:
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        subprocess.Popen([PYTHON312, str(helper), url],
                         cwd=str(APP_DIR), creationflags=flags)
        log("popout opened: %s" % target)
        return True
    except Exception as exc:
        log("popout failed: %r" % exc)
        return False
