"""Looking for a newer version."""
import re
import subprocess
import threading
import urllib.error
import urllib.request
import urllib.parse
from pathlib import Path

from . import core
from .core import (
    APP_DIR, GITHUB_LATEST_API, GITHUB_REPO, GITHUB_URL, UPDATE_ASSET,
    VERSION, log,
)
from .posters import _http_json
from .server import _leave

# ------------------------------------------------------------- updates
_update_state = {"status": "idle", "pct": 0, "error": "", "path": "",
                 "version": ""}


def _ver_tuple(text):
    parts = []
    for chunk in re.split(r"[^0-9]+", str(text or "")):
        if chunk:
            parts.append(int(chunk))
    while len(parts) < 3:
        parts.append(0)
    return tuple(parts[:3])


def update_current_version():
    return getattr(core, "UPDATE_VERSION", "") or VERSION


def check_for_update():
    """Ask GitHub for the latest release and compare with this build."""
    current = update_current_version()
    try:
        data = _http_json(GITHUB_LATEST_API, timeout=10)
    except Exception as exc:
        log("update check failed: %r" % exc)
        return {"ok": False, "current": current,
                "error": "Could not reach GitHub. Check your internet "
                         "connection and try again."}
    latest = str(data.get("tag_name") or "").lstrip("vV").strip()
    if not latest:
        return {"ok": False, "current": current,
                "error": "GitHub did not report a release version."}
    asset_url, asset_size = "", 0
    for asset in data.get("assets") or []:
        if asset.get("name") == UPDATE_ASSET:
            asset_url = asset.get("browser_download_url") or ""
            asset_size = asset.get("size") or 0
            break
    return {"ok": True, "current": current, "latest": latest,
            "newer": _ver_tuple(latest) > _ver_tuple(current),
            "name": data.get("name") or ("v" + latest),
            "notes": data.get("body") or "",
            "html_url": data.get("html_url") or GITHUB_URL,
            "download_url": asset_url, "size": asset_size}


def _update_download_worker(url, version):
    try:
        _update_state.update(status="downloading", pct=0, error="")
        dest_dir = Path.home() / "Downloads"
        if not dest_dir.is_dir():
            dest_dir = APP_DIR
        dest = dest_dir / UPDATE_ASSET
        tmp = dest_dir / (UPDATE_ASSET + ".part")
        req = urllib.request.Request(
            url, headers={"User-Agent": "TommyFlexMedia/%s (in-app updater)"
                                        % update_current_version()})
        with urllib.request.urlopen(req, timeout=30) as resp, \
                open(tmp, "wb") as fh:
            total = int(resp.headers.get("Content-Length") or 0)
            done = 0
            while True:
                chunk = resp.read(262144)
                if not chunk:
                    break
                fh.write(chunk)
                done += len(chunk)
                if total:
                    _update_state["pct"] = min(99, int(done * 100 / total))
        tmp.replace(dest)
        _update_state.update(status="launching", pct=100,
                             path=str(dest), version=version)
        log("update downloaded: %s" % dest)
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        subprocess.Popen([str(dest)], close_fds=True,
                         creationflags=flags)
        # Give the installer a moment to start, then close so it can
        # replace the app files in place.
        threading.Timer(1.5, _leave).start()
    except Exception as exc:
        log("update download failed: %r" % exc)
        _update_state.update(
            status="error",
            error="The update download failed. You can grab the "
                  "installer from the GitHub page instead.")


def start_update(url, version):
    if _update_state.get("status") in ("downloading", "launching"):
        return {"ok": False, "error": "An update is already running."}
    if not url.startswith("https://github.com/%s/releases/" % GITHUB_REPO):
        return {"ok": False,
                "error": "That download address is not from the "
                         "Flex Media GitHub page."}
    _update_state.update(status="downloading", pct=0, error="")
    threading.Thread(target=_update_download_worker,
                     args=(url, version), daemon=True).start()
    return {"ok": True}
