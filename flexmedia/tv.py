"""Live TV made from the library."""
import random
import re
import time
import unicodedata
from pathlib import Path

from . import core
from .core import _state
from .library import SXXEYY_RE
from .video import media_info

# parts that load after this one; flexmedia/__init__.py hands these over
LATER = {
    "archive": ("ia_programs ia_saved"),
}

# ---------------------------------------------------------------- TV mode
def norm_title(text):
    text = unicodedata.normalize("NFKD", text or "")
    text = "".join(c for c in text if not unicodedata.combining(c))
    return text.lower()


def program_for_movie(movie):
    info = media_info(movie["path"])
    return {"title": movie["title"],
            "subtitle": str(movie["year"]) if movie.get("year") else "Movie",
            "path": movie["path"], "poster_id": movie["id"],
            "kind": "movie",
            "duration": info.get("duration") or 6000,
            "vcodec": info.get("vcodec"), "acodec": info.get("acodec")}


def program_for_episode(show, ep):
    info = media_info(ep["path"])
    label = "S%02dE%02d" % (ep.get("season") or 1, ep.get("episode") or 0)
    return {"title": show["title"],
            "subtitle": "%s · %s" % (label, ep.get("title") or ""),
            "path": ep["path"], "poster_id": show["id"],
            "kind": "episode",
            "duration": info.get("duration") or 1500,
            "vcodec": info.get("vcodec"), "acodec": info.get("acodec")}


LANG_SAME = {"en": "eng", "ja": "jpn", "jp": "jpn", "es": "spa", "pt": "por",
             "fr": "fre", "fra": "fre", "de": "ger", "deu": "ger",
             "it": "ita", "ko": "kor", "zh": "chi", "zho": "chi",
             "hi": "hin", "ru": "rus"}


def lang_code(text):
    code = re.split(r"[-_]", str(text or "").strip().lower())[0]
    code = LANG_SAME.get(code, code)
    return "" if code in ("und", "unk", "mis", "zxx") else code


def pick_audio(info, lang, title=""):
    """The track in the language that was asked for (stream index), or
    None. The same kind of track as last time wins, commentary never."""
    lang = lang_code(lang)
    rows = [a for a in (info.get("audio") or [])
            if lang and lang_code(a.get("language")) == lang]
    plain = [a for a in rows if not re.search(
        r"comment", str(a.get("title") or ""), re.I)] or rows
    for a in rows:
        if title and str(a.get("title") or "") == title:
            return a.get("index")
    for a in plain:
        if a.get("default"):
            return a.get("index")
    return plain[0].get("index") if plain else None


_copies = {"key": None, "map": {}}


def better_copies():
    """Episodes that are here twice: {path: the copy with more languages}.
    Only files with the very same name in one show count, and about the
    same length: some copies leave the opening and ending songs out."""
    lib = _state.get("library") or {}
    key = (id(lib), len(core._probe), _state.get("probed"))
    if _copies["key"] == key:
        return _copies["map"]
    out = {}
    for show in lib.get("shows", []):
        names = {}
        for ep in show.get("episodes", []):
            stem = Path(ep["path"]).stem.lower()
            if SXXEYY_RE.search(stem):
                names.setdefault(stem, []).append(ep["path"])
        for paths in names.values():
            if len(paths) < 2:
                continue
            rows = []
            for p in paths:
                info = media_info(p)
                rows.append((len({lang_code(a.get("language")) for a in
                                  info.get("audio") or []} - {""}),
                             info.get("size") or 0,
                             info.get("duration") or 0, p))
            best = max(rows)
            for row in rows:
                if row[3] != best[3] and row[2] and best[2] and \
                        row[0] < best[0] and \
                        abs(row[2] - best[2]) <= .16 * best[2]:
                    out[row[3].lower()] = best[3]
    _copies.update(key=key, map=out)
    return out


def build_channels():
    """Cable-style channels from the user's own library. No holiday channel."""
    lib = _state.get("library") or {}
    movies = lib.get("movies", [])
    # an episode that is here twice airs from the copy with more languages
    twice = better_copies()
    shows = [dict(s, episodes=[e for e in s.get("episodes", [])
                               if e["path"].lower() not in twice])
             for s in lib.get("shows", [])]
    all_eps = [program_for_episode(s, e)
               for s in shows for e in s.get("episodes", [])]
    extras = {m["path"] for m in movies if str(
        m.get("collection") or "").endswith("Extras")}
    movie_progs = [program_for_movie(m) for m in movies
                   if m["path"] not in extras]

    def eps_matching(words):
        return [program_for_episode(s, e) for s in shows
                if any(w in norm_title(s["title"]) for w in words)
                for e in s.get("episodes", [])]

    def movies_matching(words):
        return [program_for_movie(m) for m in movies
                if m["path"] not in extras
                and any(w in norm_title(m["title"]) for w in words)]

    channels = []

    def add(number, name, pool, mode, saved=""):
        if pool:
            channels.append({"number": number, "name": name, "saved": saved,
                             "pool": pool, "mode": mode})

    add(2, "Flex TV", all_eps, "shuffle")
    add(3, "Movies", movie_progs, "shuffle")
    add(4, "Dragon Ball",
        eps_matching(["dragon ball"]) + movies_matching(["dragon ball"]),
        "shuffle")
    add(5, "Pokemon",
        eps_matching(["pokemon"]) + movies_matching(["pokemon"]), "shuffle")
    add(6, "Star Wars", movies_matching(["star wars"]), "shuffle")
    add(7, "Late Night",
        eps_matching(["invincible", "rick and morty", "boondocks"]),
        "shuffle")
    add(8, "Anime Mix",
        eps_matching(["dragon ball", "pokemon", "hajime", "my hero",
                      "animatrix", "naruto", "one piece", "bleach",
                      "cyberpunk"]), "shuffle")
    number = 10
    for show in sorted(shows, key=lambda s: -len(s.get("episodes", []))):
        pool = [program_for_episode(show, e)
                for e in show.get("episodes", [])]
        add(number, show["title"], pool, "marathon")
        number += 1
    # Themed channels, made from whatever is in the library.
    def themed(name, wants):
        pool = [p for s in shows if wants(s)
                for p in (program_for_episode(s, e)
                          for e in s.get("episodes", []))]
        pool += [program_for_movie(m) for m in movies if wants(m)
                 and not str(m.get("collection") or "").endswith("Extras")]
        paths = {p["path"] for p in pool}
        if len(paths) < 6:
            return
        for c in channels:          # nearly the same as one we have? skip
            other = {p["path"] for p in c["pool"]}
            if len(paths & other) > .8 * len(paths | other):
                return
        nonlocal theme
        add(theme, name, pool, "shuffle")
        theme += 1
    theme = max(60, number)
    has = lambda g: lambda i: g in (i.get("genres") or [])
    for name, genre in (("Laugh Track", "Comedy"), ("Far Out", "Sci-Fi & Fantasy"),
                        ("Big Action", "Action & Adventure"),
                        ("Toon Block", "Animation"), ("Anime Express", "Anime"),
                        ("Family Room", "Family"), ("Crime Time", "Crime"),
                        ("Drama Club", "Drama"), ("Scream Screen", "Horror"),
                        ("True Stories", "Documentary"), ("Date Night", "Romance"),
                        ("Edge of Your Seat", "Thriller")):
        themed(name, has(genre))
    for name, first in (("The 80s", 1980), ("The 90s", 1990),
                        ("The 2000s", 2000), ("The 2010s", 2010),
                        ("Fresh Picks", 2020)):
        themed(name, lambda i, f=first: f <= int(
            i.get("year") or i.get("era_year") or 0) < f + 10)
    for label in sorted({str(i.get("network") or i.get("studio") or "")
                         for i in shows + movies} - {""}):
        if sum((s.get("network") or s.get("studio")) == label
               for s in shows) >= 2:
            themed(label + " Block", lambda i, n=label:
                   (i.get("network") or i.get("studio")) == n)
    for label in sorted({str(m.get("collection") or "") for m in movies} - {""}):
        if sum(m.get("collection") == label for m in movies) >= 5:
            films = [program_for_movie(m) for m in movies
                     if m.get("collection") == label]
            if not any({p["path"] for p in films} == {p["path"] for p in c["pool"]}
                       for c in channels):
                add(theme, label, films, "shuffle")
                theme += 1
    number = max(number, theme)
    # Titles saved from the Internet Archive: films share one channel,
    # every show gets its own.
    kept = [r for r in ia_saved() if r.get("tv", True)]
    films = [r for r in kept if r.get("kind") == "movie" and not r.get("search")]
    add(9, "Saved Movies", [p for r in films for p in ia_programs(r)],
        "shuffle", "|".join(r["id"] for r in films))
    # What was found with the same search shares one channel, named after the search.
    groups = {}
    for r in kept:
        if r.get("search"):
            groups.setdefault(r["search"].casefold(), []).append(r)
        elif r.get("kind") != "movie":
            groups[r["id"] + "|"] = [r]
    for rows in sorted(groups.values(), key=lambda g: min(r["channel"] for r in g)):
        first = min(r["channel"] for r in rows)
        add(max(first, number), rows[0].get("search") or rows[0]["title"],
            [p for r in rows for p in ia_programs(r)],
            "marathon" if len(rows) == 1 else "shuffle",
            "|".join(r["id"] for r in rows))
        number = max(first, number) + 1
    channels.sort(key=lambda c: c["number"])
    return channels


def channel_order(channel, day_key):
    pool = list(channel["pool"])
    seed = "%s|%s" % (channel["name"], day_key)
    rng = random.Random(seed)
    if channel["mode"] == "shuffle":
        rng.shuffle(pool)
    elif pool:  # marathon: episodes in order, daily starting point
        start = rng.randrange(len(pool))
        pool = pool[start:] + pool[:start]
    return pool


def schedule_window(channel, window_start, window_end, now):
    """Deterministic broadcast schedule: the same channel/day always
    shows the same program at the same clock time, so tuning in joins
    mid-program like real TV. Anchored at local midnight."""
    day_key = time.strftime("%Y-%m-%d", time.localtime(window_start))
    pool = channel_order(channel, day_key)
    if not pool:
        return []
    total = sum(max(60, p["duration"]) for p in pool)
    midnight = time.mktime(time.strptime(day_key, "%Y-%m-%d"))
    position = (window_start - midnight) % total
    # Find the program containing window_start.
    idx = 0
    acc = 0
    for i, prog in enumerate(pool):
        dur = max(60, prog["duration"])
        if acc + dur > position:
            idx = i
            break
        acc += dur
    cursor = window_start - (position - acc)
    programs = []
    guard = 0
    while cursor < window_end and guard < 500:
        prog = pool[idx % len(pool)]
        dur = max(60, prog["duration"])
        entry = dict(prog)
        entry["start"] = cursor
        entry["end"] = cursor + dur
        entry["duration"] = dur
        entry["is_now"] = cursor <= now < cursor + dur
        entry["offset"] = max(0, now - cursor) if entry["is_now"] else 0
        programs.append(entry)
        cursor += dur
        idx += 1
        guard += 1
    return programs


CHANNEL_COLORS = ("#c62828", "#1565c0", "#2e7d32", "#ef6c00", "#6a1b9a",
                  "#00838f", "#ad1457", "#f9a825", "#4e342e", "#283593",
                  "#558b2f", "#d84315", "#37474f", "#00695c", "#9e9d24")


def _channel_color(number):
    return CHANNEL_COLORS[number * 4 % len(CHANNEL_COLORS)]


def tv_guide(begin=0, hours=0):
    """What is on. Without arguments: now and the next hours. begin/hours
    pick what the guide shows; "now" and "next" are always the live ones."""
    now = time.time()
    live = (int(now // 900) * 900 - 900, int(now // 900) * 900 + 3 * 3600)
    hours = min(6, max(1, hours)) if hours else 0
    view = live
    if hours:
        first = begin if begin > now else int((now - 600) // 300) * 300
        first = min(first, now + 26 * 3600)
        view = (first, first + hours * 3600)
    channels = []
    for channel in build_channels():
        programs = schedule_window(channel, live[0], live[1], now)
        now_prog = next((p for p in programs if p["is_now"]), None)
        idx = programs.index(now_prog) if now_prog in programs else -1
        channels.append({
            "number": channel["number"], "name": channel["name"],
            "saved": channel["saved"], "color": _channel_color(channel["number"]),
            "programs": programs if view == live else
            schedule_window(channel, view[0], view[1], now), "now": now_prog,
            "next": programs[idx + 1] if 0 <= idx + 1 < len(programs) else None,
        })
    return {"now": now, "window_start": view[0], "window_end": view[1],
            "channels": channels,
            "probed": _state["probed"], "probe_total": _state["probe_total"]}


def tv_find(words="", number=None):
    """The next 24 hours: one channel's list, or every program that fits."""
    now = time.time()
    end = now + 24 * 3600
    want = norm_title(words).split()
    rows = []
    every = [(c["number"], str(c["number"]), c["name"],
              _channel_color(c["number"]),
              lambda c=c: schedule_window(c, now, end, now))
             for c in build_channels()]
    for num, label, name, color, get in every:
        if number is not None and num != number:
            continue
        for p in get():
            if p.get("kind") == "break":
                continue
            text = norm_title("%s %s %s" % (p["title"], p.get("subtitle")
                                            or "", name))
            if want and not all(w in text for w in want):
                continue
            rows.append({"number": num, "label": label, "channel": name,
                         "color": color, "title": p["title"],
                         "subtitle": p.get("subtitle") or "",
                         "start": p["start"], "end": p["end"],
                         "is_now": p["start"] <= now < p["end"]})
    rows.sort(key=lambda r: r["start"])
    return {"ok": True, "rows": rows[:120], "total": len(rows)}
