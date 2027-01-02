"""The web page, put together from the files in web/."""

from .core import FROZEN, PROGRAM, RESOURCE_DIR

# ---------------------------------------------------------------- page
# the page is these files, one after the other
WEB = (RESOURCE_DIR if FROZEN else PROGRAM.parent) / "flexmedia" / "web"
FILES = ("top.html", "css/base.css", "style.html", "css/library.css",
        "css/cases.css", "css/player-and-tv.css", "css/cases-real.css",
        "css/comics-and-music.css", "css/themes.css", "css/extras.css", "css/retro.css", "css/consoles.css", "css/console-menus.css", "css/more-consoles.css", "css/music-player.css", "css/moments.css",
        "css/video-store.css", "css/emulator-settings.css",
        "body.html", "js/start.js", "js/sounds.js", "js/console-scene.js",
        "js/solid-3d.js", "js/graphics.js", "js/babylon-3d.js", "js/cartridges.js", "js/boxes.js", "js/arcade.js",
        "js/players.js", "js/icons-and-menu.js", "js/consoles.js", "js/console-menus.js", "js/console-icons.js", "js/player-look.js", "js/more-consoles.js", "js/ps2-menu.js", "js/themed-moments.js", "js/member-card.js", "js/store-day.js", "js/babylon-store.js", "js/store-clerk.js", "js/store-stock.js", "js/video-store.js", "js/featured.js",
        "js/comics.js", "js/guides.js", "js/music-tiles.js", "js/music.js", "js/music-queue.js", "js/music-things.js", "js/boombox.js", "js/library.js",
        "js/archive.js", "js/settings.js", "js/emulator-settings.js", "script-1.html",
        "js/detail-and-player.js", "script-2.html", "js/tv.js", "end.html")
PAGE = "".join((WEB / f).read_text(encoding="utf-8") for f in FILES)
