"""Podcasts."""
import hashlib
import re
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
import urllib.parse
from html import unescape as _html_unescape
from urllib.parse import urlparse, parse_qs, unquote, urlencode

from .core import CONFIG, VERSION, log, save_config
from .posters import _http_json

# ------------------------------------------------------- podcasts (online)
def _http_text(url, timeout=20):
    req = urllib.request.Request(
        url, headers={"User-Agent": "TommyFlexMedia/%s (podcast feed reader)"
                                  % VERSION})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", "ignore")


def podcast_search(query):
    """Search the iTunes podcast directory (free, no key)."""
    q = (query or "").strip()
    if not q:
        return {"ok": False, "error": "Type something to search for."}
    try:
        data = _http_json("https://itunes.apple.com/search?" + urlencode(
            {"term": q, "media": "podcast", "entity": "podcast",
             "limit": 50}), timeout=15)
    except Exception as exc:
        log("podcast search failed: %r" % exc)
        return {"ok": False,
                "error": "Could not reach the podcast directory. Check "
                         "your internet connection and try again."}
    results = []
    for entry in data.get("results") or []:
        feed = entry.get("feedUrl") or ""
        if not feed:
            continue
        results.append({
            "id": str(entry.get("collectionId") or
                      hashlib.md5(feed.encode("utf-8")).hexdigest()),
            "title": str(entry.get("collectionName") or
                         entry.get("trackName") or "Podcast"),
            "artist": str(entry.get("artistName") or ""),
            "feed_url": feed,
            "artwork": str(entry.get("artworkUrl600") or
                           entry.get("artworkUrl100") or ""),
            "genre": str(entry.get("primaryGenreName") or ""),
            "count": entry.get("trackCount") or 0})
    return {"ok": True, "results": results}


def _xml_local(tag):
    return tag.rsplit("}", 1)[-1] if "}" in tag else tag


def _xml_child_text(elem, names):
    for child in elem:
        if _xml_local(child.tag) in names and child.text:
            return child.text.strip()
    return ""


def _xml_clean(text, limit=900):
    text = re.sub(r"<[^>]+>", " ", str(text or ""))
    return re.sub(r"\s+", " ", _html_unescape(text)).strip()[:limit]


def podcast_episodes(feed_url, artwork=""):
    """Parse a podcast RSS/Atom feed into playable episodes."""
    feed = (feed_url or "").strip()
    if not feed.startswith(("http://", "https://")):
        return {"ok": False, "error": "That feed address does not look right."}
    try:
        raw = _http_text(feed, timeout=20)
        root = ET.fromstring(raw)
    except Exception as exc:
        log("podcast feed failed: %r" % exc)
        return {"ok": False,
                "error": "Could not load that podcast feed. Check your "
                         "internet connection and try again."}
    channel = None
    for elem in root.iter():
        if _xml_local(elem.tag) == "channel":
            channel = elem
            break
    episodes = []
    title = author = description = ""
    art = artwork or ""
    if channel is not None:
        title = _xml_child_text(channel, ("title",))
        author = _xml_child_text(channel, ("author",))
        description = _xml_clean(_xml_child_text(
            channel, ("description", "subtitle", "summary")))
        for child in channel:
            if _xml_local(child.tag) == "image":
                href = child.get("href") or ""
                url_text = _xml_child_text(child, ("url",))
                if href:
                    art = art or href
                if url_text:
                    art = art or url_text
        items = [c for c in channel if _xml_local(c.tag) == "item"]
        for item in items[:200]:
            url = ""
            for child in item:
                if _xml_local(child.tag) == "enclosure":
                    url = child.get("url") or ""
                    break
            if not url:
                continue
            episodes.append({
                "title": _xml_clean(_xml_child_text(item, ("title",)), 300)
                         or "Episode",
                "url": url,
                "date": _xml_child_text(item, ("pubDate", "date",
                                                "published"))[:16],
                "description": _xml_clean(_xml_child_text(
                    item, ("description", "summary"))),
                "duration": _xml_child_text(item, ("duration",))})
    else:
        # Atom feed.
        title = _xml_child_text(root, ("title",))
        author = ""
        for child in root:
            if _xml_local(child.tag) == "author":
                author = _xml_child_text(child, ("name",))
        description = _xml_clean(_xml_child_text(root, ("subtitle",)))
        for entry in root:
            if _xml_local(entry.tag) != "entry":
                continue
            url = ""
            for child in entry:
                if _xml_local(child.tag) == "link" and \
                        child.get("rel") == "enclosure":
                    url = child.get("href") or ""
                    break
            if not url:
                continue
            episodes.append({
                "title": _xml_clean(_xml_child_text(entry, ("title",)), 300)
                         or "Episode",
                "url": url,
                "date": _xml_child_text(entry, ("published", "updated"))[:10],
                "description": _xml_clean(_xml_child_text(
                    entry, ("summary", "content"))),
                "duration": ""})
            if len(episodes) >= 200:
                break
    return {"ok": True, "title": title or "Podcast", "author": author,
            "description": description, "artwork": art,
            "episodes": episodes}


def podcast_subscribe(body):
    feed = str((body or {}).get("feed_url") or "").strip()
    if not feed.startswith(("http://", "https://")):
        return {"ok": False, "error": "That feed address does not look right."}
    subs = CONFIG.setdefault("podcast_subscriptions", [])
    if not any(x.get("feed_url") == feed for x in subs):
        subs.append({
            "id": str((body or {}).get("id") or
                      hashlib.md5(feed.encode("utf-8")).hexdigest())[:80],
            "title": str((body or {}).get("title") or "Podcast")[:200],
            "artist": str((body or {}).get("artist") or "")[:200],
            "feed_url": feed[:1000],
            "artwork": str((body or {}).get("artwork") or "")[:1000]})
        save_config()
    return {"ok": True, "subscriptions": subs}


def podcast_unsubscribe(body):
    feed = str((body or {}).get("feed_url") or "").strip()
    subs = [x for x in CONFIG.get("podcast_subscriptions", [])
            if x.get("feed_url") != feed]
    if len(subs) != len(CONFIG.get("podcast_subscriptions", [])):
        CONFIG["podcast_subscriptions"] = subs
        save_config()
    return {"ok": True, "subscriptions": subs}
