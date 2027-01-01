"""Phones and tablets at home: address and PIN."""
import hashlib
import hmac
import json
import math
import threading
import time

from .core import APP_DIR, CONFIG, log, save_config, write_whole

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

PHONES_PATH = APP_DIR / "phones.json"
PHONE_COOKIE = "tf_phone"
FREE_TRIES = 5              # wrong PINs before the first wait
FIRST_WAIT = 30             # seconds; doubles with every wrong PIN after that
LONGEST_WAIT = 3600
FORGET_AFTER = 24 * 3600    # wrong tries are forgotten after a quiet day
ALL_TRIES = 60              # wrong PINs in an hour from everywhere together
_guesses = {}               # address -> {"wrong", "until", "last"}
_all_wrong = []             # when each wrong PIN came, from any address
_guess_lock = threading.Lock()
_phones = None
_phones_lock = threading.Lock()


def pin_wait(address):
    """Seconds this address has to wait before it may try a PIN. 0 = go on."""
    now = time.monotonic()
    with _guess_lock:
        return _pin_wait(address, now)


def _pin_wait(address, now):
    row = _guesses.get(address)
    if row and now - row["last"] > FORGET_AFTER:
        del _guesses[address]
        row = None
    wait = row["until"] - now if row else 0
    _all_wrong[:] = [t for t in _all_wrong if now - t < 3600]
    if len(_all_wrong) >= ALL_TRIES:
        wait = max(wait, _all_wrong[-ALL_TRIES] + 3600 - now)
    return max(0, math.ceil(wait))


def try_pin(given, address, this_pc=False):
    """(right, seconds to wait, tries left before the next wait). A PIN that
    comes during a wait is not even looked at, so waiting can't be skipped.
    this_pc: the computer itself, which is never made to wait."""
    right = hmac.compare_digest(str(given).encode("utf-8", "replace"),
                                ensure_pin().encode("ascii"))
    if this_pc:
        return right, 0, FREE_TRIES
    now = time.monotonic()
    with _guess_lock:
        wait = _pin_wait(address, now)
        if wait:
            return False, wait, 0
        if right:
            _guesses.pop(address, None)
            return True, 0, FREE_TRIES
        row = _guesses.setdefault(address, {"wrong": 0, "until": 0.0})
        row["wrong"] += 1
        row["last"] = now
        _all_wrong.append(now)
        over = row["wrong"] - FREE_TRIES
        if over >= 0:
            row["until"] = now + min(LONGEST_WAIT, FIRST_WAIT * 2 ** min(over, 20))
            log("phone access: %s wrong PINs from %s, waiting %d s"
                % (row["wrong"], address, row["until"] - now))
        if len(_guesses) > 2000:
            for old in sorted(_guesses, key=lambda a: _guesses[a]["last"])[:500]:
                del _guesses[old]
        return False, _pin_wait(address, now), max(0, -over)


def _phone_list():
    global _phones
    if _phones is None:
        try:
            _phones = {str(k): float(v) for k, v in json.loads(
                PHONES_PATH.read_text(encoding="utf-8")).items()}
        except Exception:
            _phones = {}
    return _phones


def _phone_mark(key):
    return hashlib.sha256(key.encode("utf-8", "replace")).hexdigest()


def add_phone():
    """A new random key for a phone that gave the right PIN. Only its
    fingerprint is kept here."""
    import secrets
    key = secrets.token_urlsafe(32)
    with _phones_lock:
        phones = _phone_list()
        phones[_phone_mark(key)] = time.time()
        for old in sorted(phones, key=phones.get)[:-50]:
            del phones[old]
        write_whole(PHONES_PATH, json.dumps(phones))
    return key


def phone_known(key):
    if not key:
        return False
    with _phones_lock:
        return _phone_mark(key) in _phone_list()


def forget_phones():
    """With a new PIN every phone has to give it again."""
    with _phones_lock:
        _phone_list().clear()
        write_whole(PHONES_PATH, "{}")


def pin_page(wait=0, left=None):
    """The page that asks for the PIN, and says how long to wait."""
    if wait:
        say = ("Too many wrong tries. You can try again in "
               "<b id=w>%s</b>." % _say_wait(wait))
    elif left is not None:
        say = "That PIN isn't right. %s" % (
            "One more try before you have to wait." if left == 1
            else "%d tries left before you have to wait." % left)
    else:
        say = ("Enter the 6-digit PIN shown in Settings &rarr; "
               "Phone &amp; FireStick on the PC.")
    return PIN_PAGE.replace("<!--say-->", say).replace(
        "<!--off-->", " disabled" if wait else "").replace(
        "<!--secs-->", str(int(wait)))


def _say_wait(s):
    return "%d:%02d" % (s // 60, s % 60) if s >= 60 else "%d seconds" % s


PIN_PAGE = """<!doctype html><html><head><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1">
<title>Flex Media</title><style>
body{background:#0b0c0e;color:#f4f5f7;font-family:system-ui,sans-serif;
display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}
.card{background:#15171c;border:1px solid #262a33;border-radius:20px;padding:32px;
width:min(340px,88vw);text-align:center}
input{width:100%;box-sizing:border-box;font-size:28px;letter-spacing:8px;text-align:center;
padding:14px;border-radius:12px;border:1px solid #333945;background:#0e1013;color:#fff}
input:disabled,button:disabled{opacity:.45;cursor:default}
button{width:100%;margin-top:14px;padding:14px;font-size:17px;font-weight:700;border:0;
border-radius:12px;background:#f4f5f7;color:#111;cursor:pointer}
p{color:#9aa3b2;line-height:1.5}</style></head><body><div class=card>
<h1>Flex Media</h1><p role=status><!--say--></p>
<form method=post action="/pin"><input name=pin inputmode=numeric maxlength=6
autocomplete=off placeholder="------" aria-label="PIN" autofocus<!--off-->>
<button<!--off-->>Connect</button></form></div><script>
(function(){var end=Date.now()+<!--secs-->*1000,w=document.getElementById("w");
if(!w)return;var t=setInterval(function(){var s=Math.ceil((end-Date.now())/1000);
if(s<=0){clearInterval(t);w.parentNode.textContent="You can try again now.";
document.querySelectorAll("input,button").forEach(function(e){e.disabled=false});
document.querySelector("input").focus();return}
w.textContent=s>=60?Math.floor(s/60)+":"+("0"+s%60).slice(-2):s+" seconds"},500)})()
</script></body></html>"""
