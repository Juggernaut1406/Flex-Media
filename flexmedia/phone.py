"""Phones and tablets at home: address and PIN."""
import json

from .core import APP_DIR, CONFIG, save_config

def lan_ip():
    try:
        import socket
        sk = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        sk.connect(("8.8.8.8", 80))
        ip = sk.getsockname()[0]
        sk.close()
        return ip
    except Exception:
        return ""

def ensure_pin():
    pin = str(CONFIG.get("lan_pin") or "")
    if not (pin.isdigit() and len(pin) == 6):
        import secrets
        pin = "%06d" % secrets.randbelow(1000000)
        CONFIG["lan_pin"] = pin
        save_config()
    return pin

def ensure_install_token():
    """Random per-install token proving a request came from this app's
    own UI. Generated once, kept in the app config (never published)."""
    tok = str(CONFIG.get("install_token") or "")
    if len(tok) < 32:
        import secrets
        tok = secrets.token_urlsafe(32)
        CONFIG["install_token"] = tok
        save_config()
    return tok

WATCHLIST_PATH = APP_DIR / "watchlist.json"
def load_watchlist():
    try:
        return json.loads(WATCHLIST_PATH.read_text(encoding="utf-8"))
    except Exception:
        return []

PIN_PAGE = """<!doctype html><html><head><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1">
<title>Flex Media</title><style>
body{background:#0b0c0e;color:#f4f5f7;font-family:system-ui,sans-serif;
display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}
.card{background:#15171c;border:1px solid #262a33;border-radius:20px;padding:32px;
width:min(340px,88vw);text-align:center}
input{width:100%;box-sizing:border-box;font-size:28px;letter-spacing:8px;text-align:center;
padding:14px;border-radius:12px;border:1px solid #333945;background:#0e1013;color:#fff}
button{width:100%;margin-top:14px;padding:14px;font-size:17px;font-weight:700;border:0;
border-radius:12px;background:#f4f5f7;color:#111;cursor:pointer}
p{color:#9aa3b2;line-height:1.5}</style></head><body><div class=card>
<h1>Flex Media</h1><p>Enter the 6-digit PIN shown in
Settings &rarr; Phone &amp; FireStick on the PC.</p>
<form method=get action="/"><input name=pin inputmode=numeric maxlength=6
autocomplete=off placeholder="------" autofocus>
<button>Connect</button></form></div></body></html>"""
