"""Posters, logos and facts for movies and shows."""
import json
import re
import subprocess
import threading
import time
import unicodedata
import urllib.error
import urllib.request
import urllib.parse
from html import unescape as _html_unescape
from pathlib import Path
from urllib.parse import urlparse, parse_qs, unquote, urlencode

from .core import (
    CONFIG, POSTER_DIR, REAL_POSTER_DIR, REAL_POSTER_INDEX, _poster_sem,
    _state, log,
)
from .library import write_status

# ------------------------------------------------------- real poster art
# Proper poster art, cached in posters/real + real-posters.json so it is
# fetched once, not every launch. Sources (free, no key): Wikipedia
# pageimages (pilicense=any) for films, TVMaze for shows. Frame grabs
# are only the last-resort fallback (extras/featurettes with no poster).
POSTER_WIKI_OVERRIDES = {
    "pokemon the first movie mewtwo strikes back": "Pokémon: The First Movie",
    "pokemon the movie": "Pokémon: The Movie 2000",
    "pokemon 3 the movie spell of the unown": "Pokémon 3: The Movie",
    "pokemon 4ever celebi voice of the forest": "Pokémon 4Ever",
    "pokemon heroes latios and latias": "Pokémon Heroes",
    "pokemon jirachi wish maker": "Pokémon: Jirachi—Wish Maker",
    "pokemon giratina and the sky warrior": "Pokémon: Giratina & the Sky Warrior",
    "pokemon the movie black victini and reshiram": "Pokémon the Movie: Black—Victini and Reshiram",
    "pokemon the movie white victini and zekrom": "Pokémon the Movie: White—Victini and Zekrom",
    "pokemon kyurem vs the sword of justice": "Pokémon the Movie: Kyurem vs. the Sword of Justice",
    "pokemon genesect and the legend awakened": "Pokémon the Movie: Genesect and the Legend Awakened",
    "pokemon diancie and the cocoon of destruction": "Pokémon the Movie: Diancie and the Cocoon of Destruction",
    "pokemon hoopa and the clash of ages": "Pokémon the Movie: Hoopa and the Clash of Ages",
    "pokemon volcanion and the mechanical marvel": "Pokémon the Movie: Volcanion and the Mechanical Marvel",
    "pokemon i choose you": "Pokémon the Movie: I Choose You!",
    "pokemon the mastermind of mirage pokemon": "Pokémon: The Mastermind of Mirage Pokémon",
    "dragon ball super super hero": "Dragon Ball Super: Super Hero",
    "dragon ball z - movie 16 - db super broly, mangauk version": "Dragon Ball Super: Broly",
    "dragon ball z - broly the legendary super saiyan": "Dragon Ball Z: Broly – The Legendary Super Saiyan",
    "dragon ball z - broly second coming": "Dragon Ball Z: Broly – Second Coming",
    "dragon ball z bardock - the father of goku": "Dragon Ball Z: Bardock – The Father of Goku",
    "dragon ball z - bardock - the father of goku": "Dragon Ball Z: Bardock – The Father of Goku",
    "dragon ball z - bardock, the father of goku": "Dragon Ball Z: Bardock – The Father of Goku",
    "dragon ball z the history of trunks": "Dragon Ball Z: The History of Trunks",
    "dragon ball - yo son goku and his friends return": "Dragon Ball: Yo! Son Goku and His Friends Return!!",
    "dragon ball z - ova 02 - yo, son goku and his friends return": "Dragon Ball: Yo! Son Goku and His Friends Return!!",
    "dragon ball z - plan to eradicate the saiyans": "Dragon Ball Z Side Story: Plan to Eradicate the Saiyans",
    "dragon ball - episode of bardock": "Dragon Ball: Episode of Bardock",
    "dragon ball gt - a hero's legacy": "Dragon Ball GT: A Hero's Legacy",
    "star wars": "Star Wars (film)",
    "star wars episode i - the phantom menace": "Star Wars: Episode I – The Phantom Menace",
    "star wars episode ii - attack of the clones": "Star Wars: Episode II – Attack of the Clones",
    "star wars episode iii - revenge of the sith": "Star Wars: Episode III – Revenge of the Sith",
    "star wars episode v - the empire strikes back": "The Empire Strikes Back",
    "star wars episode vi - return of the jedi": "Return of the Jedi",
    "my hero academia - world heroes mission": "My Hero Academia: World Heroes' Mission",
    "hajime no ippo - champion of the road": "Hajime no Ippo",
    "hajime no ippo - mashiba vs kimura": "Hajime no Ippo",
    "grappler baki - the ultimate fighter": "Baki the Grappler",
    "lean on me": "Lean on Me (film)",
}
POSTER_TVMAZE_OVERRIDES = {
    "all of dragonball": "Dragon Ball",
    "dragon ball super beerus": "Dragon Ball Super",
    "cyberpunk edgerunners": "Cyberpunk: Edgerunners",
    "pokemon": "Pokémon",
}
_real_poster_index = None
_real_poster_lock = threading.Lock()

def real_poster_path(item):
    return REAL_POSTER_DIR / (item["id"] + ".jpg")

def load_real_poster_index():
    global _real_poster_index
    if _real_poster_index is None:
        try:
            _real_poster_index = json.loads(
                REAL_POSTER_INDEX.read_text(encoding="utf-8"))
        except Exception:
            _real_poster_index = {}
    return _real_poster_index

def save_real_poster_index():
    try:
        REAL_POSTER_INDEX.write_text(
            json.dumps(load_real_poster_index(), indent=1), encoding="utf-8")
    except Exception:
        pass

def _http_json(url, data=None, headers=None, timeout=15):
    hdrs = {"User-Agent": "TommyFlexMedia/2.4 (personal media library; "
                          "poster fetch, polite rate)"}
    hdrs.update(headers or {})
    req = urllib.request.Request(url, data=data, headers=hdrs)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8", "ignore"))

def _wiki_poster(article):
    q = urlencode({"action": "query", "prop": "pageimages", "format": "json",
                   "pithumbsize": 1200, "pilicense": "any",
                   "titles": article, "redirects": 1})
    data = _http_json("https://en.wikipedia.org/w/api.php?" + q)
    for page in (data.get("query", {}).get("pages", {}) or {}).values():
        thumb = (page.get("thumbnail") or {}).get("source")
        if thumb:
            return thumb.split("?")[0], page.get("title", article)
    return None, None

def _tvmaze_poster(name):
    q = urlencode({"q": name})
    try:
        data = _http_json("https://api.tvmaze.com/singlesearch/shows?" + q)
    except Exception:
        return None, None
    image = (data.get("image") or {}).get("original") or \
        (data.get("image") or {}).get("medium")
    return (image, data.get("name")) if image else (None, None)

# Search terms where the file title will not match database titles.
POSTER_SEARCH_OVERRIDES = {
    "dragon ball - goku and the fire brigade": "Dragon Ball Goku no Shouboutai",
    "dragon ball - goku's fire brigade": "Dragon Ball Goku no Shouboutai",
    "dragon ball - goku and traffic safety": "Dragon Ball Goku no Koutsuu Anzen",
    "dragon ball - goku's traffic safety": "Dragon Ball Goku no Koutsuu Anzen",
    "pokemon the movie": "Pokemon the Movie 2000 The Power of One",
    "pokemon 3 the movie spell of the unown": "Pokemon 3 The Movie Spell of the Unown",
    "grappler baki - the ultimate fighter": "Grappler Baki The Ultimate Fighter",
    "dragon ball z - plan to eradicate the saiyans part 1": "Dragon Ball Z Plan to Eradicate the Saiyans",
    "dragon ball z - plan to eradicate the saiyans part 2": "Dragon Ball Z Plan to Eradicate the Saiyans",
    "dragon ball z - special 01 - bardock, the father of goku": "Dragon Ball Z Bardock The Father of Goku",
    "dragon ball z - special 05 - a hero's legacy": "Dragon Ball GT A Hero's Legacy",
    "dragon ball z - special 06 - the history of trunks": "Dragon Ball Z The History of Trunks",
}
# Exact database titles accepted for specials with no own poster entry.
POSTER_ACCEPT_TITLES = {
    "dragon ball - goku and the fire brigade": {"dragon ball specials"},
    "dragon ball - goku's fire brigade": {"dragon ball specials"},
    "dragon ball - goku and traffic safety": {"dragon ball specials"},
    "dragon ball - goku's traffic safety": {"dragon ball specials"},
}

def poster_search_term(item):
    key = item.get("title", "").lower()
    if key in POSTER_SEARCH_OVERRIDES:
        return POSTER_SEARCH_OVERRIDES[key]
    term = item["title"].replace(" - ", " ")
    term = re.sub(r"\bMovie \d+\b", "", term)
    return re.sub(r"\s+", " ", term).strip()

def poster_worth_trying(item):
    """Featurettes/trailers/interviews have no real poster; don't burn
    requests on them. Specials/OVAs and every real film/show: try."""
    if item.get("kind") == "show":
        return True
    if item.get("collection") != "Dragon Ball Extras":
        return True
    t = item.get("title", "").lower()
    return any(k in t for k in ("special 01", "special 05", "special 06",
                                "episode of bardock", "plan to eradicate",
                                "yo, son goku", "yo son goku",
                                "hero's legacy", "history of trunks",
                                "bardock"))

def _tokens(text):
    stop = {"the", "a", "an", "of", "and", "film", "movie"}
    return {t for t in re.findall(r"[a-z0-9]+", unicodedata.normalize(
        "NFKD", (text or "").lower()).encode("ascii", "ignore").decode())
        if t not in stop}

def _title_similar(title, matched):
    if not matched:
        return False
    a, b = _tokens(title), _tokens(matched)
    if not a or not b:
        return False
    return len(a & b) / min(len(a), len(b)) >= 0.5

def _sim(a, b):
    ta, tb = _tokens(a), _tokens(b)
    if not ta or not tb:
        return 0.0
    return len(ta & tb) / min(len(ta), len(tb))

class PosterRateLimited(Exception):
    pass

def _download_poster(item, url, source, matched):
    req = urllib.request.Request(url, headers={
        "User-Agent": "TommyFlexMedia/2.4 (personal media library; "
                      "poster fetch, polite rate)"})
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = resp.read()
    except urllib.error.HTTPError as exc:
        if exc.code == 429:
            raise PosterRateLimited(url)
        raise
    # Real image bytes only (jpeg/png/webp), never an HTML error page.
    if len(data) > 3000 and (data[:3] == b"\xff\xd8\xff"
                             or data[:8] == b"\x89PNG\r\n\x1a\n"
                             or data[:4] == b"RIFF"):
        REAL_POSTER_DIR.mkdir(parents=True, exist_ok=True)
        real_poster_path(item).write_bytes(data)
        return {"source": source, "matched": matched, "url": url,
                "bytes": len(data), "fetched_at": int(time.time())}
    return None

def _pick_poster(item, query, candidates):
    """Best candidate by title similarity; strict, so a wrong poster
    is worse than a frame grab. Returns (url, matched) or (None, None)."""
    accept = POSTER_ACCEPT_TITLES.get(item.get("title", "").lower(), set())
    best = None
    for cand in candidates:
        if not cand.get("url"):
            continue
        titles = [cand.get("title") or "", cand.get("alt") or ""]
        sim = max(_sim(item["title"], t) for t in titles)
        sim = max(sim, max(_sim(query, t) for t in titles))
        fmt = str(cand.get("format") or "").lower()
        bonus = 0.06 if fmt in ("movie", "special", "ova", "ona") else 0.0
        exact_accept = any(t.lower() in accept for t in titles)
        year = cand.get("year")
        try:
            year = int(str(year)[:4]) if year else None
        except Exception:
            year = None
        if item.get("year") and year and abs(item["year"] - year) > 1 \
                and sim < 0.95 and not exact_accept:
            continue
        score = sim + bonus + (1.0 if exact_accept else 0.0)
        if best is None or score > best[0]:
            best = (score, sim, cand, exact_accept)
    if not best:
        return None, None
    _score, sim, cand, exact_accept = best
    trusted = item["title"].lower() in POSTER_SEARCH_OVERRIDES
    if exact_accept or sim >= 0.72 or (trusted and sim >= 0.55):
        return cand["url"], cand.get("title")
    return None, None

def _kitsu_poster(item, query):
    q = urlencode({"filter[text]": query, "page[limit]": 6})
    data = _http_json("https://kitsu.io/api/edge/anime?" + q,
                      headers={"Accept": "application/vnd.api+json"},
                      timeout=15)
    cands = []
    for entry in data.get("data") or []:
        attrs = entry.get("attributes") or {}
        img = (attrs.get("posterImage") or {}).get("large") or \
            (attrs.get("posterImage") or {}).get("original")
        titles = attrs.get("titles") or {}
        cands.append({"title": titles.get("en") or attrs.get("canonicalTitle"),
                      "alt": attrs.get("canonicalTitle"),
                      "format": attrs.get("subtype"),
                      "year": (attrs.get("startDate") or "")[:4],
                      "url": img})
    return _pick_poster(item, query, cands)

def _anilist_poster(item, query):
    gql = {"query": "query($s:String){Page(perPage:6){media(search:$s,"
                    "type:ANIME,sort:SEARCH_MATCH){title{romaji english} "
                    "format seasonYear coverImage{extraLarge large}}}}",
           "variables": {"s": query}}
    data = _http_json("https://graphql.anilist.co",
                      data=json.dumps(gql).encode("utf-8"),
                      headers={"Content-Type": "application/json",
                               "Accept": "application/json"}, timeout=12)
    cands = []
    for entry in ((data.get("data") or {}).get("Page") or {}).get("media") or []:
        titles = entry.get("title") or {}
        img = (entry.get("coverImage") or {}).get("extraLarge") or \
            (entry.get("coverImage") or {}).get("large")
        cands.append({"title": titles.get("english") or titles.get("romaji"),
                      "alt": titles.get("romaji"),
                      "format": entry.get("format"),
                      "year": entry.get("seasonYear"), "url": img})
    return _pick_poster(item, query, cands)

def _jikan_poster(item, query):
    q = urlencode({"q": query, "limit": 6})
    data = _http_json("https://api.jikan.moe/v4/anime?" + q, timeout=12)
    cands = []
    for entry in data.get("data") or []:
        jpg = (entry.get("images") or {}).get("jpg") or {}
        cands.append({"title": entry.get("title_english") or entry.get("title"),
                      "alt": entry.get("title"), "format": entry.get("type"),
                      "year": entry.get("year"),
                      "url": jpg.get("large_image_url") or jpg.get("image_url")})
    return _pick_poster(item, query, cands)

def _itunes_poster(item, query):
    q = urlencode({"term": query, "media": "movie", "limit": 6})
    data = _http_json("https://itunes.apple.com/search?" + q, timeout=15)
    cands = []
    for entry in data.get("results") or []:
        art = entry.get("artworkUrl100") or ""
        url = re.sub(r"/\d+x\d+bb\.", "/1200x1800bb.", art) if art else None
        cands.append({"title": entry.get("trackName"), "alt": None,
                      "format": "movie",
                      "year": (entry.get("releaseDate") or "")[:4],
                      "url": url})
    return _pick_poster(item, query, cands)

def _wiki_posters_batch(articles):
    """One API request for up to 20 articles. Returns {article: (url, title)}."""
    q = urlencode({"action": "query", "prop": "pageimages", "format": "json",
                   "pithumbsize": 1200, "pilicense": "any",
                   "titles": "|".join(articles), "redirects": 1})
    try:
        data = _http_json("https://en.wikipedia.org/w/api.php?" + q)
    except urllib.error.HTTPError as exc:
        if exc.code == 429:
            raise PosterRateLimited("wikipedia batch")
        raise
    out = {}
    query = data.get("query", {})
    alias = {}
    for entry in query.get("normalized", []) + query.get("redirects", []):
        alias[entry.get("to")] = entry.get("from")
    for page in (query.get("pages", {}) or {}).values():
        thumb = (page.get("thumbnail") or {}).get("source")
        if not thumb:
            continue
        title = page.get("title")
        asked = alias.get(title, title)
        out[asked] = (thumb.split("?")[0], title)
        out[title] = (thumb.split("?")[0], title)
    return out

def candidate_article(item):
    key = item.get("title", "").lower()
    if key in POSTER_WIKI_OVERRIDES:
        return POSTER_WIKI_OVERRIDES[key], True
    return item["title"].replace(" - ", ": ", 1), False

def update_poster_counts():
    lib = _state.get("library") or {}
    items = lib.get("movies", []) + lib.get("shows", [])
    real = sum(1 for i in items
               if real_poster_path(i).exists()
               and real_poster_path(i).stat().st_size > 3000)
    _state["real_posters"] = real
    _state["poster_total"] = len(items)
    _state["poster_fallback"] = len(items) - real
    return real, len(items)

def _picture_width(data):
    """Width in pixels of a JPEG or PNG, 0 for anything else."""
    try:
        if data[:8] == b"\x89PNG\r\n\x1a\n":
            return int.from_bytes(data[16:20], "big")
        i = 2
        while data[:2] == b"\xff\xd8" and i < len(data) - 9:
            if data[i] != 0xff:
                i += 1
            elif data[i + 1] in (0xc0, 0xc1, 0xc2):
                return int.from_bytes(data[i + 7:i + 9], "big")
            elif data[i + 1] == 0xff:
                i += 1
            else:
                i += 2 + int.from_bytes(data[i + 2:i + 4], "big")
    except Exception:
        pass
    return 0


def sharpen_real_posters():
    """Kitsu's usual poster is 550 pixels wide. Where its original is bigger,
    use that instead; checked once, and the old one stays otherwise."""
    lib = _state.get("library")
    if not lib:
        return
    index = load_real_poster_index()
    got, done = {}, 0
    for item in lib.get("movies", []) + lib.get("shows", []):
        entry = index.get(item["id"]) or {}
        url, out = entry.get("url") or "", real_poster_path(item)
        if entry.get("hd_tried") or "media.kitsu" not in url \
                or "/large." not in url or not out.is_file():
            continue
        big = url.replace("/large.", "/original.")
        try:
            if big not in got:
                req = urllib.request.Request(big, headers={
                    "User-Agent": "FlexMedia (personal media library)"})
                with urllib.request.urlopen(req, timeout=30) as resp:
                    got[big] = resp.read(12_000_000)
                time.sleep(0.4)
            data = got[big]
        except urllib.error.HTTPError as exc:
            if exc.code in (429, 503):
                break
            entry["hd_tried"] = int(time.time())
            continue
        except Exception:
            break  # offline: try again next start
        entry["hd_tried"] = int(time.time())
        # Kitsu's "original" is often the smaller one: count the pixels
        if _picture_width(data) > _picture_width(out.read_bytes()):
            tmp = out.with_suffix(".tmp")
            tmp.write_bytes(data)
            tmp.replace(out)
            entry["url"], entry["bytes"] = big, len(data)
            done += 1
    if got:
        save_real_poster_index()
        log("sharper posters: %d" % done)


def fetch_real_posters(force=False):
    """Multi-source real posters, cached once: duplicate-title reuse,
    Kitsu, AniList, Jikan (MAL), iTunes, TVMaze for shows, and slow
    batched Wikipedia last. A 429 backs off that one source only;
    the rest keep going. Frame grabs stay the Extras fallback."""
    lib = _state.get("library")
    if not lib:
        return
    with _real_poster_lock:
        index = load_real_poster_index()
        items = lib.get("movies", []) + lib.get("shows", [])
        for item in items:
            entry = index.get(item["id"]) or {}
            if entry.get("matched") and not _title_similar(
                    item["title"], entry["matched"]) and \
                    item["title"].lower() not in POSTER_WIKI_OVERRIDES and \
                    item["title"].lower() not in POSTER_TVMAZE_OVERRIDES and \
                    entry["matched"].lower() not in POSTER_ACCEPT_TITLES.get(
                        item["title"].lower(), set()):
                log("dropping wrong poster match %s -> %s"
                    % (item["title"], entry["matched"]))
                try:
                    real_poster_path(item).unlink()
                except Exception:
                    pass
                index.pop(item["id"], None)
        # Duplicate titles share one real poster (History of Trunks x2...).
        by_title = {}
        for item in items:
            out = real_poster_path(item)
            if out.exists() and out.stat().st_size > 3000:
                by_title.setdefault(item["title"].lower(), item)
        todo = []
        for item in items:
            out = real_poster_path(item)
            if out.exists() and out.stat().st_size > 3000:
                item["poster_kind"] = "real"
            elif not poster_worth_trying(item):
                item["poster_kind"] = "fallback"
            elif item["title"].lower() in by_title:
                src = by_title[item["title"].lower()]
                try:
                    REAL_POSTER_DIR.mkdir(parents=True, exist_ok=True)
                    out.write_bytes(real_poster_path(src).read_bytes())
                    index[item["id"]] = dict(
                        index.get(src["id"]) or {}, title=item["title"],
                        source="duplicate-title")
                    item["poster_kind"] = "real"
                    log("poster %s <- duplicate title copy" % item["title"])
                except Exception:
                    todo.append(item)
            else:
                prior = index.get(item["id"]) or {}
                if not force and prior.get("failed_at") and \
                        time.time() - prior["failed_at"] < 300:
                    item["poster_kind"] = "fallback"
                else:
                    todo.append(item)
        save_real_poster_index()
        update_poster_counts()
        write_status()
        if not todo:
            real, total = update_poster_counts()
            log("real posters %d/%d (fallback frame grabs %d)"
                % (real, total, total - real))
            return
        log("poster fetch: %d missing (force=%s)" % (len(todo), force))
        blocked = set()  # sources that 429'd this run
        remaining = []
        for item in todo:
            query = poster_search_term(item)
            if item.get("kind") == "show":
                sources = [("tvmaze", lambda it, q: _tvmaze_poster(
                    POSTER_TVMAZE_OVERRIDES.get(it["title"].lower(),
                                                it["title"]))),
                           ("kitsu", _kitsu_poster),
                           ("anilist", _anilist_poster)]
            elif item.get("collection") in ("Star Wars", "Standalone Movies") \
                    and "pokemon" not in item["title"].lower() \
                    and "dragon ball" not in item["title"].lower() \
                    and "baki" not in item["title"].lower() \
                    and "final fantasy" not in item["title"].lower():
                sources = [("itunes", _itunes_poster),
                           ("kitsu", _kitsu_poster)]
            else:
                sources = [("kitsu", _kitsu_poster),
                           ("anilist", _anilist_poster),
                           ("jikan", _jikan_poster),
                           ("itunes", _itunes_poster)]
            result = None
            tried = []
            for name, fn in sources:
                if name in blocked:
                    continue
                try:
                    url, matched = fn(item, query)
                except urllib.error.HTTPError as exc:
                    tried.append("%s:HTTP%s" % (name, exc.code))
                    if exc.code == 429:
                        blocked.add(name)
                        log("poster source %s rate-limited; backing off "
                            "that source only" % name)
                    time.sleep(1.0)
                    continue
                except Exception as exc:
                    tried.append("%s:%s" % (name, type(exc).__name__))
                    time.sleep(0.6)
                    continue
                time.sleep(1.1 if name == "jikan" else 0.7)
                if not url:
                    tried.append(name + ":no-match")
                    continue
                try:
                    result = _download_poster(item, url, name, matched)
                except PosterRateLimited:
                    blocked.add(name)
                    tried.append(name + ":download-429")
                    continue
                except Exception as exc:
                    tried.append("%s:download-%s" % (name, type(exc).__name__))
                    continue
                if result:
                    break
                tried.append(name + ":bad-image")
            if result:
                index[item["id"]] = dict(result, title=item["title"])
                item["poster_kind"] = "real"
                log("poster %s <- %s (%s)" % (item["title"],
                                              result["source"],
                                              result["matched"]))
            else:
                remaining.append((item, tried))
            save_real_poster_index()
            update_poster_counts()
            write_status()
        # Wikipedia last, batched + slow, only for what is left.
        if remaining and "wiki" not in blocked:
            by_article = {}
            for item, _tried in remaining:
                article, trusted = candidate_article(item)
                by_article.setdefault(article, []).append((item, trusted))
            articles = list(by_article)
            found = {}
            try:
                for i in range(0, len(articles), 20):
                    found.update(_wiki_posters_batch(articles[i:i + 20]))
                    time.sleep(5.0)  # stay well under Wikipedia limits
            except PosterRateLimited:
                blocked.add("wiki")
                log("poster source wiki rate-limited; backing off "
                    "that source only")
            except Exception as exc:
                log("wiki poster batch failed: %r" % exc)
            still = []
            for item, tried in remaining:
                article, trusted = candidate_article(item)
                hit = found.get(article)
                result = None
                if hit and (trusted or _title_similar(item["title"], hit[1])):
                    try:
                        result = _download_poster(item, hit[0], "wiki", hit[1])
                        time.sleep(2.0)
                    except PosterRateLimited:
                        blocked.add("wiki")
                    except Exception:
                        pass
                if result:
                    index[item["id"]] = dict(result, title=item["title"])
                    item["poster_kind"] = "real"
                    log("poster %s <- wiki (%s)" % (item["title"], hit[1]))
                else:
                    still.append((item, tried + ["wiki:no-match"]))
                save_real_poster_index()
                update_poster_counts()
                write_status()
            remaining = still
        for item, tried in remaining:
            index[item["id"]] = {"title": item["title"],
                                 "failed_at": int(time.time()),
                                 "tried": tried}
            item["poster_kind"] = "fallback"
            log("poster MISS %s tried %s" % (item["title"], ",".join(tried)))
        save_real_poster_index()
        real, total = update_poster_counts()
        log("real posters %d/%d (fallback frame grabs %d)"
            % (real, total, total - real))
        write_status()



META_DIR = POSTER_DIR / "meta"
_meta_lock = threading.Lock()


def _meta_get(url, data=None):
    try:
        headers = {"User-Agent": "FlexMedia/1.4 metadata",
                   "Accept": "application/json"}
        if data is not None:
            headers["Content-Type"] = "application/json"
        req = urllib.request.Request(url, data=data, headers=headers)
        with urllib.request.urlopen(req, timeout=20) as resp:
            return json.loads(resp.read().decode("utf-8", "replace"))
    except Exception:
        return None


def _meta_norm(s):
    return re.sub(r"[^a-z0-9]+", " ", (s or "").lower()).strip()


def _meta_match(want, got):
    a, b = _meta_norm(want), _meta_norm(got)
    if not a or not b:
        return False
    return a == b or (len(a) >= 4 and (a in b or b in a))


def _meta_strip(html_text):
    return re.sub(r"\s+", " ", _html_unescape(
        re.sub(r"<[^>]+>", " ", html_text or ""))).strip()


def _meta_tvmaze(item):
    q = urllib.parse.quote(item.get("title") or "")
    res = _meta_get("https://api.tvmaze.com/search/shows?q=" + q)
    if not res:
        return None
    best = None
    for row in res:
        show = row.get("show") or {}
        if _meta_match(item.get("title"), show.get("name")):
            best = show
            break
    if not best:
        return None
    runtime = best.get("runtime") or best.get("averageRuntime")
    out = {"provider": "TVMaze",
           "synopsis": _meta_strip(best.get("summary"))[:1200],
           "genres": best.get("genres") or [],
           "year": int((best.get("premiered") or "0")[:4] or 0) or None,
           "runtime": (str(runtime) + " min") if runtime else None}
    rating = (best.get("rating") or {}).get("average")
    if rating:
        out.update({"rating": round(float(rating), 1),
                    "rating_src": "TVMaze"})
    cast = _meta_get("https://api.tvmaze.com/shows/%d/cast" % best["id"])
    if cast:
        out["cast"] = [((c.get("person") or {}).get("name") or "")
                       for c in cast[:6]]
        out["cast"] = [c for c in out["cast"] if c]
    return out if (out.get("synopsis") or out.get("rating")) else None


def _meta_anilist(item):
    query = ("query($s:String){Media(search:$s,type:ANIME,"
             "sort:SEARCH_MATCH){title{romaji english}description "
             "averageScore duration seasonYear genres "
             "characters(sort:[ROLE,RELEVANCE],perPage:6)"
             "{edges{node{name{full}}}} "
             "staff(sort:[RELEVANCE],perPage:8)"
             "{edges{role node{name{full}}}}}}")
    payload = json.dumps({"query": query,
                          "variables": {"s": item.get("title") or ""}
                          }).encode("utf-8")
    res = _meta_get("https://graphql.anilist.co", data=payload)
    media = ((res or {}).get("data") or {}).get("Media")
    if not media:
        return None
    titles = media.get("title") or {}
    if not (_meta_match(item.get("title"), titles.get("english")) or
            _meta_match(item.get("title"), titles.get("romaji"))):
        return None
    out = {"provider": "AniList",
           "synopsis": _meta_strip(media.get("description"))[:1200],
           "genres": media.get("genres") or [],
           "year": media.get("seasonYear")}
    if media.get("averageScore"):
        out.update({"rating": round(media["averageScore"] / 10.0, 1),
                    "rating_src": "AniList"})
    if media.get("duration"):
        out["runtime"] = str(media["duration"]) + " min"
    out["cast"] = [(((e.get("node") or {}).get("name") or {}).get("full", ""))
                   for e in ((media.get("characters") or {}).get("edges")
                             or [])]
    out["cast"] = [c for c in out["cast"] if c]
    for e in ((media.get("staff") or {}).get("edges") or []):
        if "director" in (e.get("role") or "").lower():
            out["director"] = (((e.get("node") or {}).get("name") or {}
                                ).get("full", ""))
            break
    return out if (out.get("synopsis") or out.get("rating")) else None


def _meta_jikan(item):
    q = urllib.parse.quote(item.get("title") or "")
    res = _meta_get("https://api.jikan.moe/v4/anime?q=" + q +
                    "&limit=5&order_by=members&sort=desc")
    rows = (res or {}).get("data") or []
    best = None
    for row in rows:
        names = [row.get("title"), row.get("title_english"),
                 row.get("title_japanese")]
        if any(_meta_match(item.get("title"), n) for n in names if n):
            best = row
            break
    if not best:
        return None
    out = {"provider": "MyAnimeList (Jikan)",
           "synopsis": (best.get("synopsis") or "")[:1200],
           "genres": [g.get("name") for g in (best.get("genres") or [])
                      if g.get("name")],
           "year": best.get("year")}
    if best.get("score"):
        out.update({"rating": round(float(best["score"]), 1),
                    "rating_src": "MyAnimeList"})
    if best.get("duration"):
        out["runtime"] = best["duration"]
    studios = [s.get("name") for s in (best.get("studios") or [])
               if s.get("name")]
    if studios:
        out["studio"] = studios[0]
    return out if (out.get("synopsis") or out.get("rating")) else None


def _meta_kitsu(item):
    q = urllib.parse.quote(item.get("title") or "")
    res = _meta_get("https://kitsu.io/api/edge/anime?filter[text]=" + q +
                    "&page[limit]=5")
    rows = (res or {}).get("data") or []
    best = None
    for row in rows:
        attrs = row.get("attributes") or {}
        titles = attrs.get("titles") or {}
        names = list(titles.values()) + [attrs.get("canonicalTitle")]
        if any(_meta_match(item.get("title"), n) for n in names if n):
            best = attrs
            break
    if not best:
        return None
    out = {"provider": "Kitsu",
           "synopsis": (best.get("synopsis") or "")[:1200],
           "genres": [],
           "year": int((best.get("startDate") or "0")[:4] or 0) or None}
    if best.get("averageRating"):
        try:
            out.update({"rating": round(
                float(best["averageRating"]) / 10.0, 1),
                "rating_src": "Kitsu"})
        except Exception:
            pass
    if best.get("episodeLength"):
        out["runtime"] = str(best["episodeLength"]) + " min"
    return out if (out.get("synopsis") or out.get("rating")) else None


def _meta_wikipedia(item):
    q = urllib.parse.quote((item.get("title") or "").replace(" ", "_"))
    res = _meta_get("https://en.wikipedia.org/api/rest_v1/page/summary/"
                    + q)
    if not res or res.get("type") == "disambiguation":
        return None
    extract = (res.get("extract") or "")[:1200]
    if len(extract) < 80:
        return None
    return {"provider": "Wikipedia", "synopsis": extract, "genres": []}


def enrich_metadata():
    """Fetch synopsis/cast/director/runtime/rating for movies and
    shows from free keyless sources, cached per title in posters/meta.
    Ratings are labeled with the source that provided them."""
    if not CONFIG.get("enrich_meta", True):
        return
    if not _meta_lock.acquire(blocking=False):
        return
    try:
        lib = _state.get("library") or {}
        items = [it for it in (lib.get("movies") or []) +
                 (lib.get("shows") or []) if it.get("title")]
        META_DIR.mkdir(parents=True, exist_ok=True)
        done = 0
        for it in items:
            if done >= 250:
                break
            target = META_DIR / (it["id"] + ".json")
            miss = META_DIR / (it["id"] + ".miss")
            if target.is_file():
                continue
            if miss.is_file() and \
                    time.time() - miss.stat().st_mtime < 7 * 86400:
                continue
            providers = ([_meta_tvmaze, _meta_anilist, _meta_jikan,
                          _meta_kitsu, _meta_wikipedia]
                         if it.get("kind") == "show" else
                         [_meta_jikan, _meta_anilist, _meta_kitsu,
                          _meta_wikipedia])
            data = None
            for fn in providers:
                try:
                    data = fn(it)
                except Exception:
                    data = None
                time.sleep(0.35)
                if data:
                    break
            if data:
                data = {k: v for k, v in data.items()
                        if v not in (None, "", [])}
                tmp = target.with_suffix(".tmp")
                tmp.write_text(json.dumps(data, ensure_ascii=False),
                               encoding="utf-8")
                tmp.replace(target)
            else:
                try:
                    miss.write_text("1", encoding="utf-8")
                except Exception:
                    pass
            done += 1
    except Exception:
        pass
    finally:
        _meta_lock.release()


# The lettering of a title, kept in posters/logos. One that is not there yet is
# fetched once from the fan wiki that keeps it.
LOGO_FROM = {
    "dbz": ("dragonball", "Dragon Ball Z Logo.png"), "db": ("dragonball", "Dragon Ball logo (Funimation version).png"),
    "dbgt": ("dragonball", "Dragon Ball GT logo.png"), "dbs": ("dragonball", "Dragon Ball Super logo with outline.png"),
    "daima": ("dragonball", "Daima logo.png"), "kai": ("dragonball", "DBZ Kai Overseas Logo.png"),
    "heroes": ("dragonball", "Super Dragon Ball Heroes Logo.png"),
    "superhero": ("dragonball", "Dragon Ball Super - Super Hero English Logo.png"),
    "invincible": ("amazon-invincible", "Invincible logo.png"), "animatrix": ("matrix", "The Animatrix logo.png"),
    "edgerunners": ("logopedia", "Cyberpunk Edgerunners.png"),
    "mha-two": ("logopedia", "My Hero Academia - Two Heroes logo.png"),
    "mha-rising": ("logopedia", "My Hero Academia - Heroes Rising logo.png"),
    "mha-world": ("logopedia", "My Hero Academia - World Heroes' Mission logo.png"),
    "sw1": ("logopedia", "Star-wars-episode-i---the-phantom-menace.png"),
    "sw2": ("logopedia", "Star-wars-episode-ii---attack-of-the-clones.png"),
    "sw3": ("logopedia", "Star-wars-episode-iii---revenge-of-the-sith.png"),
    "sw4": ("logopedia", "Star-wars-episode-iv-alternate-logo.png"),
    "sw6": ("logopedia", "Star-wars-episode-vi---return-of-the-jedi.png"),
    "pk1": ("logopedia", "Pok\u00e9mon The First Movie.png"), "pk3": ("logopedia", "Pokemon-3-the-movie-logo.png"),
    "pk20": ("logopedia", "Pok\u00e9mon the Movie 20 logo.png"), "pkgen": ("pokemon", "Pok\u00e9mon Generations logo.png"),
    "pkchr": ("pokemon", "Pok\u00e9mon Chronicles logo.png"), "ff7": ("finalfantasy", "FFVII logo.png"),
}
_logo_lock = threading.Lock()
_logo_tried = {}


def title_logo(slug):
    if not re.fullmatch(r"[a-z0-9-]{1,30}", slug or ""):
        return None
    out = POSTER_DIR / "logos" / (slug + ".png")
    if out.is_file():
        return out
    if slug not in LOGO_FROM or not CONFIG.get("enrich_meta", True):
        return None
    with _logo_lock:
        if out.is_file():
            return out
        if time.time() - _logo_tried.get(slug, 0) < 3600:
            return None
        _logo_tried[slug] = time.time()
        wiki, name = LOGO_FROM[slug]
        try:
            found = _http_json("https://%s.fandom.com/api.php?%s" % (wiki, urlencode({
                "action": "query", "format": "json", "prop": "imageinfo", "iiprop": "url", "titles": "File:" + name})))
            url = next(p["imageinfo"][0]["url"] for p in found["query"]["pages"].values())
            if urlparse(url).scheme != "https" or not (urlparse(url).hostname or "").endswith((".nocookie.net", ".fandom.com")):
                return None
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=20) as r:
                data = r.read(12_000_000)
            kind = data[:4] == b"\x89PNG" or data[8:12] == b"WEBP"
            if not kind:
                return None
            out.parent.mkdir(parents=True, exist_ok=True)
            tmp = out.with_suffix(".tmp")
            tmp.write_bytes(data)
            tmp.replace(out)
            return out
        except Exception as exc:
            log("logo %s: %r" % (slug, exc))
            return None


def poster_cache_path(item):
    # "-hd": the pictures made before 3.63 were only 400 pixels wide
    return POSTER_DIR / (item["id"] + "-hd.jpg")


def generate_poster(item):
    """Extract a representative frame with ffmpeg. Returns cache path or None."""
    src = item.get("poster_src")
    ffmpeg = _state["ffmpeg"]
    if not src or not ffmpeg or not Path(src).exists():
        return None
    out = poster_cache_path(item)
    if out.exists() and out.stat().st_size > 300:
        return out
    POSTER_DIR.mkdir(parents=True, exist_ok=True)
    tmp = out.with_suffix(".tmp.jpg")
    with _poster_sem:
        if out.exists() and out.stat().st_size > 300:
            return out
        for seek in ("00:03:00", "00:00:45", "00:00:08"):
            try:
                cmd = [ffmpeg, "-hide_banner", "-loglevel", "error", "-ss", seek,
                       "-i", src, "-frames:v", "1", "-vf", "scale='min(1280,iw)':-2:flags=lanczos",
                       "-q:v", "2", "-y", str(tmp)]
                flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
                subprocess.run(cmd, timeout=60, creationflags=flags,
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            except Exception as exc:
                log("poster ffmpeg failed %s: %r" % (item["title"], exc))
                break
            if tmp.exists() and tmp.stat().st_size > 300:
                tmp.replace(out)
                return out
    try:
        if tmp.exists():
            tmp.unlink()
    except Exception:
        pass
    return None


def pregenerate_posters():
    lib = _state["library"]
    if not lib or not _state["ffmpeg"]:
        return
    items = [i for i in lib["movies"] + lib["shows"]
             if not i.get("local_poster")
             and not (real_poster_path(i).exists()
                      and real_poster_path(i).stat().st_size > 3000)]
    todo = [i for i in items if not poster_cache_path(i).exists()]
    _state["posters_total"] = len(items)
    _state["posters_done"] = len(items) - len(todo)
    write_status()
    for item in todo:
        generate_poster(item)
        _state["posters_done"] += 1
        if _state["posters_done"] % 10 == 0:
            write_status()
    write_status()
    log("posters ready %d/%d" % (_state["posters_done"], _state["posters_total"]))
