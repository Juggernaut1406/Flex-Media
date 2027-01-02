"""Emulators: finding, installing and starting them."""
import ctypes
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import tempfile
import threading
import time
import urllib.error
import urllib.request
import webbrowser
import zlib
import urllib.parse
from pathlib import Path
from urllib.parse import urlparse, parse_qs, unquote, urlencode

from .core import APP_DIR, CONFIG, _state, log, save_config, write_whole
from .library import annotate_library
from .games import EMULATOR_NOTES, INDIVIDUAL_EMULATORS, system_info
from .controllers import ra_find

# parts that load after this one; flexmedia/__init__.py hands these over
LATER = {
    "posters": ("_http_json"),
}

# ---- where to get an emulator: the official home of good ones, best first.
# Links were opened and checked on 2026-12-31. [name, address, in a few words, how its files are called]
EMU_GET = {
    "Arcade": [["MAME", "https://www.mamedev.org/", "Runs almost every arcade machine ever made", "mame"], ["FinalBurn Neo", "https://github.com/finalburnneo/FBNeo", "Great for fighting games and Neo Geo", "fbneo|finalburn"], ["Supermodel", "https://github.com/trzy/Supermodel", "For Sega Model 3 machines, like Daytona USA 2", "supermodel"]],
    "Nintendo Entertainment System": [["Mesen", "https://mesen.ca/", "Very accurate and easy to use. Finished: no more updates", "mesen"], ["puNES", "https://github.com/punesemu/puNES", "Accurate, with lots of picture options", "punes"], ["Nestopia UE", "https://github.com/0ldsk00l/nestopia", "Simple and light", "nestopia"]],
    "Super Nintendo": [["Snes9x", "https://www.snes9x.com/", "Quick, simple and plays nearly everything", "snes9x"], ["bsnes", "https://github.com/bsnes-emu/bsnes", "The most faithful to the real console", "bsnes"], ["Super ZSNES", "https://www.zsnes.com/", "New, with improved graphics for some games", "superzsnes|zsnes"]],
    "Nintendo 64": [["RMG (Rosalie's Mupen GUI)", "https://github.com/Rosalie241/RMG", "The easiest good one for this console", "rmg"], ["ares", "https://ares-emu.net/", "Accurate, and plays many other systems too", "ares"], ["gopher64", "https://github.com/gopher64/gopher64", "Modern and simple, with online play", "gopher64"], ["Project64", "https://www.pj64-emu.com/", "The classic one", "project64|pj64"]],
    "Nintendo GameCube": [["Dolphin", "https://dolphin-emu.org/", "The one to have, for GameCube and Wii", "dolphin"]],
    "Wii": [["Dolphin", "https://dolphin-emu.org/", "The one to have, for GameCube and Wii", "dolphin"]],
    "Nintendo Wii U": [["Cemu", "https://cemu.info/", "The one to have for Wii U", "cemu"]],
    "Nintendo Switch": [["Eden", "https://eden-emu.dev/", "Updated often. Needs a strong PC", "eden"], ["Ryubing (Ryujinx)", "https://git.ryujinx.app/ryubing/ryujinx", "Steady and simple to set up", "ryujinx|ryubing"], ["Lichii", "https://github.com/zortos293/Lichii", "New, and runs Switch 2 games as well", "lichii"]],
    "Nintendo Switch 2": [["Lichii", "https://github.com/zortos293/Lichii", "New and changing fast: expect some games not to work", "lichii"]],
    "Game Boy": [["mGBA", "https://mgba.io/", "Plays Game Boy, Color and Advance", "mgba"], ["SameBoy", "https://sameboy.github.io/", "The most faithful for Game Boy and Color", "sameboy"]],
    "Game Boy Color": [["mGBA", "https://mgba.io/", "Plays Game Boy, Color and Advance", "mgba"], ["SameBoy", "https://sameboy.github.io/", "The most faithful for Game Boy and Color", "sameboy"]],
    "Game Boy Advance": [["mGBA", "https://mgba.io/", "The one to have: quick and accurate", "mgba"]],
    "Nintendo DS": [["melonDS", "https://melonds.kuribo64.net/", "The best choice today, with online play", "melonds"], ["DeSmuME", "https://github.com/TASEmulators/desmume", "Older, with handy extras", "desmume"]],
    "Nintendo 3DS": [["Azahar", "https://azahar-emu.org/", "Carries on from Citra", "azahar"]],
    "PlayStation": [["DuckStation", "https://www.duckstation.org/", "The one to have: sharp picture, easy setup", "duckstation"], ["Mednafen", "https://mednafen.github.io/", "Very accurate, but has no menus", "mednafen"]],
    "PlayStation 2": [["PCSX2", "https://pcsx2.net/", "The one to have for PS2", "pcsx2"]],
    "PlayStation 3": [["RPCS3", "https://rpcs3.net/", "The one to have for PS3. Needs a strong PC", "rpcs3"]],
    "PlayStation 4": [["shadPS4", "https://shadps4.net/", "Still early: a growing number of games work", "shadps4"]],
    "PlayStation Portable": [["PPSSPP", "https://www.ppsspp.org/", "The one to have for PSP", "ppsspp"]],
    "PlayStation Vita": [["Vita3K", "https://vita3k.org/", "The only one for Vita. Not every game works yet", "vita3k"]],
    "Xbox": [["xemu", "https://xemu.app/", "The proven choice for the original Xbox", "xemu"], ["xbased", "https://xbased-emu.com/", "New and fast, and needs less setting up", "xbased"], ["Cxbx-Reloaded", "https://github.com/Cxbx-Reloaded/Cxbx-Reloaded", "Works for some games only", "cxbx"]],
    "Xbox 360": [["Xenia Canary", "https://xenia.jp/", "The one to have for Xbox 360", "xenia_canary|xenia canary|xenia"], ["Xenia Manager", "https://xenia-manager.github.io/", "Sets Xenia up for you and keeps it updated", "xeniamanager|xenia_manager"]],
    "Sega Genesis": [["ares", "https://ares-emu.net/", "Accurate, and plays most Sega systems", "ares"], ["BlastEm", "https://www.retrodev.com/blastem/", "Small, fast and very accurate", "blastem"]],
    "Sega Master System": [["ares", "https://ares-emu.net/", "Accurate, and plays most Sega systems", "ares"]],
    "Sega Game Gear": [["ares", "https://ares-emu.net/", "Accurate, and plays most Sega systems", "ares"]],
    "Sega CD": [["ares", "https://ares-emu.net/", "Accurate, and plays most Sega systems", "ares"]],
    "Sega 32X": [["ares", "https://ares-emu.net/", "Accurate, and plays most Sega systems", "ares"]],
    "Sega Saturn": [["Ymir", "https://github.com/ymir-emu/Ymir", "New, simple and improving quickly", "ymir"], ["Mednafen", "https://mednafen.github.io/", "Very accurate, but has no menus", "mednafen"]],
    "Sega Dreamcast": [["Flycast", "https://github.com/flyinghead/flycast", "The one to have, with arcade games too", "flycast"], ["redream", "https://redream.io/", "The easiest to set up", "redream"], ["Deecy", "https://github.com/Senryoku/Deecy", "New and still growing", "deecy"]],
    "Atari 2600": [["Stella", "https://stella-emu.github.io/", "The one to have for the 2600", "stella"]],
    "NEC TurboGrafx-16": [["ares", "https://ares-emu.net/", "Accurate, and plays many other systems too", "ares"], ["Mednafen", "https://mednafen.github.io/", "Very accurate, but has no menus", "mednafen"]],
    "Neo Geo": [["FinalBurn Neo", "https://github.com/finalburnneo/FBNeo", "Great for Neo Geo and fighting games", "fbneo|finalburn"], ["MAME", "https://www.mamedev.org/", "Runs almost every arcade machine ever made", "mame"]],
    "Commodore 64": [["VICE", "https://vice-emu.sourceforge.io/", "The one to have for Commodore computers", "x64sc|vice"]],
    "Amiga": [["WinUAE", "https://www.winuae.net/", "The one to have for Amiga", "winuae"]],
    "MS-DOS": [["DOSBox Staging", "https://www.dosbox-staging.org/", "Old PC games, with modern extras", "dosbox"]],
    "Point-and-click adventures": [["ScummVM", "https://www.scummvm.org/", "Classic adventure games", "scummvm"]],
    "Pinball": [["Visual Pinball", "https://github.com/vpinball/vpinball", "Real pinball tables, remade", "vpinball"]],
    "Many systems in one": [["RetroArch", "https://www.retroarch.com/", "One program for dozens of systems", "retroarch"], ["BizHawk", "https://github.com/TASEmulators/BizHawk", "Many systems, with tools for speedrunners", "emuhawk|bizhawk"]],
}
_emu_seen = {"at": 0, "names": []}


def emulators_here():
    """Names of the programs in the folders where emulators are kept."""
    if time.time() - _emu_seen["at"] < 300:
        return _emu_seen["names"]
    homes, names, where = set(), set(), {}
    for v in emulators_installed().values():
        names.add(Path(v["exe"]).stem.lower())
        where[Path(v["exe"]).stem.lower()] = v["exe"]
    try:
        rows = emulator_mapping()
    except Exception:
        rows = []
    for row in rows:
        if row["exists"]:
            names.add(Path(row["exe"]).stem.lower())
            where[Path(row["exe"]).stem.lower()] = str(row["exe"])
            homes.add(Path(row["exe"]).parent.parent)
    try:
        found = detect_emulators(CONFIG["libraries"]["games"])
        if found["retroarch"]:
            names.add("retroarch")
            where["retroarch"] = str(found["retroarch"])
        names.update(found["standalone"])
        where.update({k: str(v) for k, v in found["standalone"].items()})
    except Exception:
        pass
    count = 0
    for home in homes:       # the folder next to each one: other versions, other tries
        try:
            for spot in os.scandir(home):
                count += 1
                if count > 1500:
                    break
                if spot.is_dir():
                    for f in Path(spot.path).glob("*.exe"):
                        names.add(f.stem.lower())
                        where.setdefault(f.stem.lower(), str(f))
                elif spot.name.lower().endswith(".exe"):
                    names.add(Path(spot.name).stem.lower())
                    where.setdefault(Path(spot.name).stem.lower(), spot.path)
        except OSError:
            pass
    _emu_seen.update(at=time.time(), names=sorted(names))
    _emu_seen["names"] = [n for n in _emu_seen["names"] if not re.search(
        r"setup|install|updat|redist|crash|debugger", n)]
    _emu_seen["where"] = {n: where[n] for n in _emu_seen["names"] if n in where}
    return _emu_seen["names"]


def _emu_has(keys, n):
    return any(re.match(r"%s(?![a-z])" % re.escape(k), n) or n.startswith(k + "-") or
               (len(k) > 4 and k in n) for k in keys.split("|"))


def emulators_to_get():
    """For Settings: every system, the good emulators for it, and which are here."""
    here = emulators_here()

    def got(keys):
        return any(_emu_has(keys, n) for n in here)
    return [{"system": s, "list": [{"name": e[0], "about": e[2], "have": got(e[3]), "can": e[0] in EMU_SETUP,
                                    "site": re.sub(r"^https?://(www\.)?|/$", "", e[1])}
                                   for e in rows]} for s, rows in EMU_GET.items()]


def open_emulator_site(system, name):
    """Only addresses from the list above are ever opened."""
    url = next((e[1] for e in EMU_GET.get(str(system), []) if e[0] == name), None)
    if not url:
        return False
    webbrowser.open(url)
    return True


# What Settings tells about an emulator: in short, what it needs, the PC for it, its files, the price, updates.
_FREE = "Free and open source"
EMU_ABOUT = {
    "MAME": ["Keeps old arcade machines alive by copying the real hardware part by part. It knows thousands of machines, and many old computers and consoles too.", "Game files have to match your MAME version. Some machines also need their own BIOS file.", "Any PC for the classics. 3D machines from the late 90s need a fast one.", ".zip, .7z, .chd", _FREE, "Updated often"],
    "FinalBurn Neo": ["Made for arcade games, above all Capcom, Cave and Neo Geo. Light, quick and loved for fighting games.", "Neo Geo games need the neogeo.zip BIOS next to them.", "Any PC", ".zip, .7z", "Free, for personal use", "Updated often"],
    "Supermodel": ["Plays Sega Model 3 arcade games, the big 3D machines of the late 90s such as Daytona USA 2 and Virtua Fighter 3.", "Nothing extra, just the game files. It starts from Flex Media or a command, as it has no menus.", "A PC with a proper graphics card", ".zip", _FREE, "Updated often"],
    "Mesen": ["Very accurate and friendly. Besides the NES it plays Super Nintendo, Game Boy, Game Boy Advance, PC Engine and Master System.", "Nothing for cartridges. Disk System and some other games need a BIOS.", "Any PC", ".nes, .sfc, .gb, .gbc, .gba", _FREE, "Finished: no more updates"],
    "puNES": ["An accurate NES emulator with lots of picture and sound settings.", "Nothing for cartridges. Famicom Disk games need a BIOS.", "Any PC", ".nes, .fds, .zip", _FREE, "Still updated"],
    "Nestopia UE": ["A light, accurate NES emulator that carries on the original Nestopia.", "Nothing for cartridges. Famicom Disk games need a BIOS.", "Any PC", ".nes, .fds, .zip", _FREE, "Still updated"],
    "Snes9x": ["The everyday choice for Super Nintendo. It has been around for decades and plays nearly everything.", "Nothing extra", "Any PC, even an old one", ".sfc, .smc, .zip", "Free, for personal use", "Still updated"],
    "bsnes": ["Stays as close to a real Super Nintendo as it can, and can sharpen the turning 3D look of games like F-Zero.", "Nothing extra for nearly every game", "Any recent PC", ".sfc, .smc, .zip", _FREE, "Still updated"],
    "Super ZSNES": ["A new Super Nintendo emulator in the spirit of the old ZSNES, drawn by the graphics card with a sharper picture.", "Nothing extra", "A PC with a proper graphics card", ".sfc, .smc", "See its website", "New"],
    "RMG (Rosalie's Mupen GUI)": ["Puts an easy window around Mupen64Plus, a well-known Nintendo 64 emulator. Simple to set up, with online play.", "Nothing extra", "Any recent PC", ".z64, .n64, .v64", _FREE, "Updated often"],
    "ares": ["One accurate program for many consoles: Nintendo 64, Super Nintendo, most Sega systems, TurboGrafx and more.", "Nothing for cartridges. CD systems need their BIOS.", "Any recent PC. Nintendo 64 needs a graphics card with Vulkan.", "Most cartridge files, .cue, .chd", _FREE, "Updated often"],
    "gopher64": ["A newer Nintendo 64 emulator that aims for games to just work, without settings.", "Nothing extra", "A graphics card with Vulkan", ".z64, .n64, .v64", _FREE, "Updated often"],
    "Project64": ["The long-running Nintendo 64 emulator for Windows, with cheats and many add-ons.", "Nothing extra", "Any PC", ".z64, .n64, .v64", _FREE, "See its website"],
    "Dolphin": ["Plays GameCube and Wii games, much sharper than the real consoles did. Works with ordinary controllers, real Wii Remotes and GameCube controllers.", "Nothing extra", "A PC from the last ten years. Faster helps with demanding games.", ".iso, .rvz, .gcm, .wbfs, .ciso", _FREE, "Updated often"],
    "Cemu": ["Plays Wii U games, many of them in higher resolution and smoother than on the console.", "Disc images need their keys file. Installed games do not.", "A good PC with a proper graphics card", ".wua, .wux, .wud, .rpx", _FREE, "Updated often"],
    "Eden": ["A Nintendo Switch emulator that is updated often and made to be fast.", "The keys and firmware from your own Switch", "A strong PC with a good graphics card", ".nsp, .xci", _FREE, "Updated often"],
    "Ryubing (Ryujinx)": ["Carries on Ryujinx, a Nintendo Switch emulator known for being steady and simple to set up.", "The keys and firmware from your own Switch", "A strong PC with a good graphics card", ".nsp, .xci", _FREE, "See its website"],
    "Lichii": ["A new emulator for the Switch and the first tries at Switch 2. Expect some games not to start yet.", "The keys and firmware from your own console", "A very strong PC", ".nsp, .xci", _FREE, "New, changing fast"],
    "mGBA": ["Quick and accurate for Game Boy Advance, and it plays Game Boy and Game Boy Color too.", "Nothing extra. A real BIOS is optional.", "Any PC, even an old one", ".gba, .gbc, .gb, .zip", _FREE, "Still updated"],
    "SameBoy": ["The closest thing to a real Game Boy or Game Boy Color on a PC.", "Nothing extra", "Any PC", ".gb, .gbc", _FREE, "Still updated"],
    "melonDS": ["Plays Nintendo DS games, with local and online wireless play.", "Nothing for DS games. DSi mode needs files from a DSi.", "Any recent PC", ".nds, .zip", _FREE, "Still updated"],
    "DeSmuME": ["The older Nintendo DS emulator, with handy extras like cheats and bigger screens.", "Nothing extra", "Any PC", ".nds, .zip", _FREE, "Still updated"],
    "Azahar": ["Plays Nintendo 3DS games. It carries on from Citra, made by people who worked on it.", "Games must be decrypted", "A good PC with a proper graphics card", ".cci, .cxi, .3ds", _FREE, "Updated often"],
    "DuckStation": ["Plays PlayStation games with a sharper picture and steadier 3D than the real console, and is easy to set up.", "A PlayStation BIOS", "Any PC", ".cue, .bin, .chd, .pbp", "Free, for personal use", "Updated often"],
    "Mednafen": ["A very accurate program for PlayStation, Saturn, TurboGrafx and more. It has no menus: it opens a game straight away.", "A BIOS for PlayStation, Saturn and CD games", "Any recent PC. Saturn needs a fast one.", ".cue, .ccd, .m3u", _FREE, "See its website"],
    "PCSX2": ["Plays most PlayStation 2 games, in high resolution and widescreen if you like.", "A PlayStation 2 BIOS", "A good PC with a proper graphics card", ".iso, .chd, .bin", _FREE, "Updated often"],
    "RPCS3": ["Plays a large part of the PlayStation 3 library, often smoother than the console.", "The PlayStation 3 firmware, which Sony gives away on its website", "A strong PC, above all a fast processor with many cores", "Game folders, .pkg", _FREE, "Updated often"],
    "shadPS4": ["An early PlayStation 4 emulator. A growing number of games can be played.", "Some games need system files from a PlayStation 4", "A strong PC with a good graphics card", "Game folders", _FREE, "Updated often"],
    "PPSSPP": ["Plays PSP games in high definition, on PCs and phones.", "Nothing extra", "Any PC", ".iso, .cso, .chd, .pbp", _FREE, "Updated often"],
    "Vita3K": ["The one emulator for PlayStation Vita. Still growing, so some games do not work yet.", "The Vita firmware, which Sony gives away on its website", "A graphics card with Vulkan", ".vpk, .pkg, .zip", _FREE, "Updated often"],
    "xemu": ["Plays original Xbox games by copying the whole console, start-up included.", "The Xbox boot file, its BIOS and a hard disk image", "A good PC with a proper graphics card", ".iso (Xbox format)", _FREE, "Updated often"],
    "xbased": ["A newer emulator for the original Xbox and Sega Chihiro arcade games, with a menu that looks like the console\u2019s.", "See its website", "A good PC with a proper graphics card", ".iso", _FREE, "New"],
    "Cxbx-Reloaded": ["Runs original Xbox games in its own way, without copying the whole console. It plays fewer games than xemu.", "Nothing extra", "A good PC with a proper graphics card", ".xbe", _FREE, "Still updated"],
    "Xenia Canary": ["The Xbox 360 emulator, in its newest and most complete version.", "Nothing extra", "A strong PC with a good graphics card", ".iso, .xex, .zar, game folders", _FREE, "Updated often"],
    "Xenia Manager": ["Looks after Xenia for you: gets it, keeps it up to date, and holds the settings for each game.", "Nothing extra", "The same strong PC Xenia needs", "The same as Xenia", _FREE, "Updated often"],
    "BlastEm": ["A small, fast and very accurate Genesis emulator.", "Nothing for cartridges. Sega CD games need a BIOS.", "Any PC, even an old one", ".md, .gen, .bin", _FREE, "See its website"],
    "Ymir": ["A new Sega Saturn emulator with a simple window, improving quickly.", "A Saturn BIOS", "A good PC", ".cue, .chd, .ccd, .iso", _FREE, "Updated often"],
    "Flycast": ["Plays Dreamcast games, and the Naomi and Atomiswave arcade machines built from the same parts.", "Nothing for most Dreamcast games. Arcade games need their BIOS.", "Any recent PC", ".gdi, .cdi, .chd", _FREE, "Updated often"],
    "redream": ["The easiest way into Dreamcast games: pick the folder and play.", "Nothing extra", "Any recent PC", ".gdi, .cdi, .chd", "Free, with a paid Premium version", "See its website"],
    "Deecy": ["A small, new Dreamcast emulator.", "See its website", "A recent graphics card", ".gdi, .cdi, .chd", _FREE, "Updated often"],
    "Stella": ["The one to have for the Atari 2600. It plays nearly every game ever made for it.", "Nothing extra", "Any PC", ".a26, .bin, .zip", _FREE, "Updated often"],
    "VICE": ["Becomes a Commodore 64, and the other Commodore home computers of its time.", "Nothing extra", "Any PC", ".d64, .t64, .tap, .prg, .crt", _FREE, "See its website"],
    "WinUAE": ["Becomes an Amiga, from the first A500 to the fast later ones.", "A Kickstart file for most games", "Any PC", ".adf, .ipf, .hdf, .lha", _FREE, "Still updated"],
    "DOSBox Staging": ["Runs old MS-DOS games on today\u2019s Windows, with a better picture, sound and fewer settings than the first DOSBox.", "Nothing extra", "Any PC", "Game folders, .exe, .iso", _FREE, "Updated often"],
    "ScummVM": ["Plays classic point-and-click adventures such as Monkey Island, without the old program they came with.", "The files of the original game", "Any PC", "Game folders", _FREE, "Updated often"],
    "Visual Pinball": ["Builds and plays real pinball tables, remade by fans.", "Many tables also need the sound and score file of the real machine", "A PC with a proper graphics card", ".vpx, .vpt", "Free, for personal use", "Updated often"],
    "RetroArch": ["One program for dozens of systems. Each system runs as a small add-on, called a core, that you get from inside it.", "Some cores need a BIOS", "Any PC. Newer consoles need more.", "Depends on the core", _FREE, "Updated often"],
    "BizHawk": ["Many systems in one, with tools for people who make speedruns.", "A BIOS for disc systems", "Any recent PC", "Most cartridge files, .cue", _FREE, "Still updated"],
}


def _exe_version(path):
    """The version a program gives for itself, or else its folder does."""
    try:
        v, size = ctypes.WinDLL("version"), 0
        size = v.GetFileVersionInfoSizeW(str(path), None)
        if not size:
            raise OSError("no version inside")
        buf = ctypes.create_string_buffer(size)
        v.GetFileVersionInfoW(str(path), 0, size, buf)
        at, n = ctypes.c_void_p(), ctypes.c_uint()

        def ask(key):
            if v.VerQueryValueW(buf, key, ctypes.byref(at), ctypes.byref(n)) and n.value:
                return at.value
        lang = ask("\\VarFileInfo\\Translation")
        if lang:
            a, b = struct.unpack("<HH", ctypes.string_at(lang, 4))
            for name in ("ProductVersion", "FileVersion"):
                got = ask("\\StringFileInfo\\%04x%04x\\%s" % (a, b, name))
                text = ctypes.wstring_at(got).strip() if got else ""
                # "6000.3.6f1" is the version of the game engine it was made with
                if re.search(r"[1-9]", text) and not re.match(r"(20\d\d|6000)\.\d+\.\d+(f\d|\.\d{5})", text):
                    return re.sub(r"^v(?=\d)", "", text.split(" (")[0])[:40]
    except Exception:
        pass
    for folder in list(Path(path).parents)[:3]:   # many name their folder after it
        m = re.search(r"(?<![a-z0-9.])v?(\d{1,4}[a-z]?(?:[.-]\d+){1,3}[a-z]?)(?![0-9a-z])", folder.name, re.I)
        if m:
            return m.group(1)
    return ""


def _exe_icon(path, size=128):
    """A program's own icon as a PNG."""
    u, g = ctypes.WinDLL("user32"), ctypes.WinDLL("gdi32")
    V, I = ctypes.c_void_p, ctypes.c_int
    icon, ident = V(), ctypes.c_uint()
    u.PrivateExtractIconsW.argtypes = [ctypes.c_wchar_p, I, I, I, V, V, ctypes.c_uint, ctypes.c_uint]
    if u.PrivateExtractIconsW(str(path), 0, size, size, ctypes.byref(icon), ctypes.byref(ident), 1, 0) < 1 or not icon:
        return None
    for f, a in ((u.GetDC, [V]), (u.ReleaseDC, [V, V]), (u.DrawIconEx, [V, I, I, V, I, I, ctypes.c_uint, V, ctypes.c_uint]),
                 (u.DestroyIcon, [V]), (g.CreateCompatibleDC, [V]), (g.SelectObject, [V, V]), (g.DeleteObject, [V]),
                 (g.DeleteDC, [V]), (g.CreateDIBSection, [V, V, ctypes.c_uint, V, V, ctypes.c_uint])):
        f.argtypes, f.restype = a, V
    head = struct.pack("<IiiHHIIiiII", 40, size, -size, 1, 32, 0, 0, 0, 0, 0, 0)
    bits, dc = V(), g.CreateCompatibleDC(None)
    bmp = g.CreateDIBSection(dc, head, 0, ctypes.byref(bits), None, 0)
    try:
        if not bmp:
            return None
        old = g.SelectObject(dc, bmp)
        u.DrawIconEx(dc, 0, 0, icon, size, size, 0, None, 3)
        g.GdiFlush()
        raw = bytearray(ctypes.string_at(bits, size * size * 4))
        g.SelectObject(dc, old)
    finally:
        g.DeleteObject(bmp)
        g.DeleteDC(dc)
        u.DestroyIcon(icon)
    if not any(raw[3::4]):               # an old icon without see-through parts
        raw[3::4] = b"\xff" * (size * size)
    for i in range(0, len(raw), 4):
        a = raw[i + 3]
        b_, g_, r_ = raw[i], raw[i + 1], raw[i + 2]
        if 0 < a < 255:
            b_, g_, r_ = (min(255, c * 255 // a) for c in (b_, g_, r_))
        raw[i], raw[i + 1], raw[i + 2] = r_, g_, b_
    rows = b"".join(b"\0" + bytes(raw[y * size * 4:(y + 1) * size * 4]) for y in range(size))

    def part(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))
    return b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) + \
        part(b"IDAT", zlib.compress(rows, 6)) + part(b"IEND", b"")


def _emu_known(text):
    """The entry of our list that a program's name belongs to."""
    low = str(text or "").lower()
    best = ("", None)
    for rows in EMU_GET.values():
        for e in rows:
            for k in [e[0].lower()] + e[3].split("|"):
                if re.search(r"(?<![a-z])%s(?![a-z])" % re.escape(k), low) and len(k) > len(best[0]):
                    best = (k, e)
    return best[1]


def emulator_exe(system="", name=""):
    """Where an emulator is on this PC: the one a system uses, or one by name."""
    rows = emulator_mapping()
    if not name:
        row = next((r for r in rows if r["system"] == system), None)
        return row["exe"] if row and row["exists"] else ""
    entry = next((e for r in EMU_GET.values() for e in r if e[0] == name), None)
    if not entry:
        return ""
    mine = [v["exe"] for v in emulators_installed().values() if v["name"] == name]
    for r in rows:                # the installed one this system plays with, before any other
        if r["system"] == system and r["exe"] in mine:
            return r["exe"]
    for r in sorted(rows, key=lambda r: r["system"] != system):
        if r["exists"] and (_emu_known(Path(r["exe"]).stem) or _emu_known(r["name"]) or [None])[0] == name:
            return r["exe"]
    if mine:
        return mine[0]
    emulators_here()
    for stem, path in sorted(_emu_seen.get("where", {}).items(), key=lambda x: len(x[0])):
        if _emu_has(entry[3], stem):
            return path
    return ""


def emulator_info(system="", name=""):
    row = next((r for r in emulator_mapping() if r["system"] == system), None)
    exe = emulator_exe(system, name)
    entry = next((e for r in EMU_GET.values() for e in r if e[0] == name), None) if name else \
        (_emu_known(Path(exe).stem if exe else "") or _emu_known((row or {}).get("name")))
    if not entry and not row:
        return {"ok": False}
    title = entry[0] if entry else row["name"] or ("RetroArch" if row["source"] == "retroarch" else system)
    if not entry and title == "RetroArch":
        entry = _emu_known("retroarch")
    about = EMU_ABOUT.get(entry[0]) if entry else None
    used = [{"system": r["system"], "count": r["count"]} for r in emulator_mapping()
            if exe and r["exe"] and os.path.normcase(r["exe"]) == os.path.normcase(exe)]
    here = None
    if exe:
        try:
            st = os.stat(exe)
            here = {"path": exe, "version": _exe_version(exe), "day": time.strftime("%B %d, %Y", time.localtime(st.st_mtime)).replace(" 0", " ")}
        except OSError:
            exe = ""
    return {"ok": True, "name": title, "label": (row or {}).get("name") if not name else "",
            "line": entry[2] if entry else "", "system": system, "asked": name,
            "plays": [s for s, rows in EMU_GET.items() if entry and any(e[0] == entry[0] for e in rows)] or [system],
            "site": re.sub(r"^https?://(www\.)?|/$", "", entry[1]) if entry else "",
            "about": dict(zip(("text", "needs", "pc", "files", "price", "updates"), about)) if about else None,
            "installed": [dict({k: v.get(k) for k in ("channel", "version", "day", "exe")}) for v in emulators_installed().values() if v["name"] == title],
            "can_install": title in EMU_SETUP, "can_use": bool((EMU_SETUP.get(title) or (0, 0, 0, None))[3]) and any(e[0] == title for e in EMU_GET.get(system, [])),
            "uses_mine": next((c for n, _, c in [str(((CONFIG.get("emulators") or {}).get(system) or {}).get("installed") or "").partition("|")] if n == title), ""),
            "before": isinstance(((CONFIG.get("emulators") or {}).get(system) or {}).get("before"), dict) or system in INDIVIDUAL_EMULATORS,
            "here": here, "used": used, "note": (row or {}).get("note") or ""}


# ---- installing an emulator, from its maker's own address. For each: where its stable and its nightly
# build are, which file to start, and how a game is handed to it (None: it is used on its own).
def _gh(repo, files, tag="latest"):
    return ("github", repo, files, tag)


EMU_SETUP = {
    "MAME": (_gh("mamedev/mame", r"^mame\d+b_x64\.exe$"), None, r"^mame\.exe$", ["-rompath", "{folder}", "{name}"]),
    "FinalBurn Neo": (None, _gh("finalburnneo/FBNeo", r"^windows-x86_64\.zip$"), r"^fbneo.*\.exe$", None),
    "Supermodel": (None, _gh("trzy/Supermodel", r"windows\.zip$"), r"^supermodel\.exe$", ["{rom}"]),
    "Mesen": (_gh("SourMesen/Mesen2", r"windows\.zip$"), None, r"^mesen\.exe$", ["{rom}"]),
    "puNES": (_gh("punesemu/puNES", r"x86_64-win-opengl\.zip$"), None, r"^punes.*\.exe$", ["{rom}"]),
    "Nestopia UE": (_gh("0ldsk00l/nestopia", r"windows-x86_64\.zip$"), None, r"^nestopia.*\.exe$", ["{rom}"]),
    "Snes9x": (_gh("snes9xgit/snes9x", r"win32-x64\.zip$"), None, r"^snes9x.*\.exe$", ["{rom}"]),
    "bsnes": (_gh("bsnes-emu/bsnes", r"windows\.zip$"), _gh("bsnes-emu/bsnes", r"windows\.zip$", "nightly"), r"^bsnes\.exe$", ["{rom}"]),
    "Super ZSNES": (("page", "https://zsnes.com/", r"SuperZSNES_v[\d.]+\.zip$"), None, r"^superzsnes\.exe$", ["{rom}"]),
    "RMG (Rosalie's Mupen GUI)": (_gh("Rosalie241/RMG", r"^RMG-Portable-Windows64.*\.zip$"), None, r"^rmg\.exe$", ["{rom}"]),
    "ares": (_gh("ares-emulator/ares", r"^ares-windows-x64\.zip$"), _gh("ares-emulator/ares", r"^ares-windows-x64\.zip$", "nightly"), r"^ares\.exe$", ["{rom}"]),
    "gopher64": (_gh("gopher64/gopher64", r"windows-x86_64\.exe$"), None, r"^gopher64.*\.exe$", ["{rom}"]),
    "Dolphin": (("dolphin", "beta"), ("dolphin", "dev"), r"^dolphin\.exe$", ["-b", "-e", "{rom}"]),
    "Cemu": (_gh("cemu-project/Cemu", r"windows-x64\.zip$"), None, r"^cemu\.exe$", ["-g", "{rom}"]),
    "Eden": (("gitea", "https://git.eden-emu.dev/api/v1/repos/eden-emu/eden/releases?limit=3", r"Eden-Windows-[^/]*-amd64-msvc-standard\.zip$"), None, r"^eden\.exe$", ["-g", "{rom}"]),
    "Lichii": (_gh("zortos293/Lichii", r"^lichii-windows-x86_64\.zip$"), _gh("zortos293/Lichii", r"^lichii-windows-x86_64\.zip$", "nightly"), r"^lichii\.exe$", ["-g", "{rom}"]),
    "mGBA": (_gh("mgba-emu/mgba", r"win64\.7z$"), ("direct", "https://s3.amazonaws.com/mgba/mGBA-build-latest-win64.7z"), r"^mgba\.exe$", ["{rom}"]),
    "SameBoy": (_gh("LIJI32/SameBoy", r"^sameboy_winsdl.*\.zip$"), None, r"^sameboy\.exe$", ["{rom}"]),
    "melonDS": (_gh("melonDS-emu/melonDS", r"windows-x86_64\.zip$"), None, r"^melonds\.exe$", ["{rom}"]),
    "DeSmuME": (_gh("TASEmulators/desmume", r"win64\.zip$"), None, r"^desmume.*\.exe$", ["{rom}"]),
    "Azahar": (_gh("azahar-emu/azahar", r"^azahar-windows-msvc-[^/]*(?<!installer)\.zip$"), _gh("azahar-emu/azahar", r"^azahar-windows-msvc-[^/]*(?<!installer)\.zip$", "newest"), r"^azahar\.exe$", ["{rom}"]),
    "DuckStation": (_gh("stenzek/duckstation", r"^duckstation-windows-x64-release\.zip$"), _gh("stenzek/duckstation", r"^duckstation-windows-x64-release\.zip$", "preview"), r"^duckstation-qt.*\.exe$", ["{rom}"]),
    "Mednafen": (("page", "https://mednafen.github.io/releases/", r"mednafen-[\d.]+-win64\.zip$"), None, r"^mednafen\.exe$", ["{rom}"]),
    "PCSX2": (_gh("PCSX2/pcsx2", r"windows-x64-Qt\.7z$"), _gh("PCSX2/pcsx2", r"windows-x64-Qt\.7z$", "newest"), r"^pcsx2-qt.*\.exe$", ["{rom}"]),
    "RPCS3": (None, _gh("RPCS3/rpcs3-binaries-win", r"win64(_msvc)?\.7z$"), r"^rpcs3\.exe$", ["{rom}"]),
    "shadPS4": (_gh("shadps4-emu/shadPS4", r"^shadps4-win64-sdl.*\.zip$"), _gh("shadps4-emu/shadPS4", r"^shadps4-win64-sdl.*\.zip$", "newest"), r"^shadps4\.exe$", None),
    "PPSSPP": (_gh("hrydgard/ppsspp", r"Windows-x64\.zip$"), None, r"^ppssppwindows64\.exe$", ["{rom}"]),
    "Vita3K": (None, _gh("Vita3K/Vita3K", r"^windows-latest\.zip$"), r"^vita3k\.exe$", ["{rom}"]),
    "xemu": (_gh("xemu-project/xemu", r"^xemu-(?!.*dbg)[^/]*windows-x86_64\.zip$"), _gh("xemu-project/xemu", r"^xemu-(?!.*dbg)[^/]*windows-x86_64\.zip$", "newest"), r"^xemu\.exe$", ["-dvd_path", "{rom}"]),
    "Cxbx-Reloaded": (None, _gh("Cxbx-Reloaded/Cxbx-Reloaded", r"^CxbxReloaded-Release\.zip$", "newest"), r"^cxbx\.exe$", ["{rom}"]),
    "Xenia Canary": (None, _gh("xenia-canary/xenia-canary-releases", r"^xenia_canary_windows\.zip$"), r"^xenia_canary\.exe$", ["{rom}"]),
    "Xenia Manager": (_gh("xenia-manager/xenia-manager", r"^xenia_manager\.zip$"), None, r"^xeniamanager.*\.exe$", None),
    "Ymir": (_gh("ymir-emu/Ymir", r"^ymir-windows-x86_64-{cpu}-.*\.zip$"), _gh("ymir-emu/Ymir", r"^ymir-windows-x86_64-{cpu}-.*\.zip$", "newest"), r"^ymir.*\.exe$", ["{rom}"]),
    "Flycast": (_gh("flyinghead/flycast", r"^flycast-win64.*\.zip$"), None, r"^flycast\.exe$", ["{rom}"]),
    "redream": (("page", "https://redream.io/download", r"x86_64-windows-v[\d.]+\.zip$"), ("page", "https://redream.io/download", r"x86_64-windows-v[\d.]+-\d+-g\w+\.zip$"), r"^redream\.exe$", ["{rom}"]),
    "Deecy": (_gh("Senryoku/Deecy", r"^Deecy-x86_64-windows\.zip$"), None, r"^deecy\.exe$", ["{rom}"]),
    "Stella": (_gh("stella-emu/stella", r"windows\.zip$"), None, r"^stella\.exe$", ["{rom}"]),
    "WinUAE": (("page", "https://www.winuae.net/download/", r"WinUAE\d+_x64\.zip$"), None, r"^winuae.*\.exe$", None),
    "DOSBox Staging": (_gh("dosbox-staging/dosbox-staging", r"windows-x64-[^/]*(?<!setup)\.zip$"), _gh("dosbox-staging/dosbox-staging", r"windows-x64-[^/]*(?<!setup)\.zip$", "dev-latest"), r"^dosbox.*\.exe$", None),
    "ScummVM": (("page", "https://www.scummvm.org/downloads/", r"scummvm-[\d.]+-win32-x86_64\.zip$"), None, r"^scummvm\.exe$", None),
    "RetroArch": (("libretro", "stable"), ("direct", "https://buildbot.libretro.com/nightly/windows/x86_64/RetroArch.7z"), r"^retroarch\.exe$", None),
    "BizHawk": (_gh("TASEmulators/BizHawk", r"win-x64\.zip$"), None, r"^emuhawk\.exe$", ["{rom}"]),
}
EMU_HOME = APP_DIR / "Emulators"
EMU_HERE_PATH = APP_DIR / "emulators-installed.json"
_emu_builds = {}
_emu_job = {"on": False}
_emu_job_lock = threading.Lock()


def _web(url, method="GET", timeout=25):
    if urlparse(url).scheme != "https":
        raise ValueError("not a safe address")
    return urllib.request.urlopen(urllib.request.Request(
        url, method=method, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Accept": "*/*"}), timeout=timeout)


def _emu_find(src):
    """The newest file of one kind of build: address, name, version, day, size, fingerprint."""
    kind = src[0]
    if kind == "github":
        _, repo, want, tag = src
        try:
            fast = ctypes.windll.kernel32.IsProcessorFeaturePresent(40)
        except Exception:
            fast = False
        want = re.compile(want.replace("{cpu}", "AVX2" if fast else "SSE2"), re.I)
        base = "https://api.github.com/repos/%s/releases" % repo
        rows = [r for r in _http_json(base + "?per_page=30") if r.get("prerelease")] if tag == "newest" else \
            [_http_json(base + ("/latest" if tag == "latest" else "/tags/" + tag))]
        for r in rows:
            for a in r.get("assets") or []:
                if want.search(a["name"]):
                    ver = re.sub(r"^(v\.?|release_)(?=\d)", "", r.get("tag_name") or "")
                    if not re.search(r"\d\.\d|\d{3}", ver) or len(ver) > 24:
                        ver = (re.search(r"\d+(?:\.\d+)+(?:-\d+)?(?!\w)", a["name"]) or [""])[0]
                    return {"url": a["browser_download_url"], "file": a["name"], "version": ver,
                            "day": (a.get("updated_at") or r.get("published_at") or "")[:10], "size": a.get("size") or 0,
                            "sum": a.get("digest") or ""}
        return None
    url = ver = day = ""
    if kind == "dolphin":
        j = _http_json("https://dolphin-emu.org/update/latest/%s/" % src[1])
        url = next((a["url"] for a in j.get("artifacts") or [] if a.get("system") == "Windows x64"), "")
        ver, day = j.get("shortrev") or "", (j.get("date") or "")[:10]
    elif kind == "gitea":
        for r in _http_json(src[1]):
            hit = re.search(r"https://[^\s\"')\]]+?" + src[2].rstrip("$") + r"(?![\w.])", json.dumps(r))
            if hit and not r.get("prerelease"):
                url, ver, day = hit[0], (r.get("tag_name") or "").lstrip("v"), (r.get("published_at") or "")[:10]
                break
    elif kind == "page":
        text = _web(src[1]).read(2_000_000).decode("utf-8", "ignore")
        for link in re.findall(r'href="([^"?#]+)', text):
            if re.search(src[2], link, re.I):
                url = urllib.parse.urljoin(src[1], link)
                break
    elif kind == "libretro":
        text = _web("https://buildbot.libretro.com/stable/").read(500_000).decode("utf-8", "ignore")
        all_ = sorted({tuple(map(int, v.split("."))) for v in re.findall(r"/stable/(\d+\.\d+\.\d+)/", text)})
        if all_:
            ver = ".".join(map(str, all_[-1]))
            url = "https://buildbot.libretro.com/stable/%s/windows/x86_64/RetroArch.7z" % ver
    elif kind == "direct":
        url = src[1]
    if not url:
        return None
    name, size = unquote(url.rsplit("/", 1)[-1]), 0
    with _web(url, "HEAD") as r:
        size = int(r.headers.get("Content-Length") or 0)
        if not day and r.headers.get("Last-Modified"):
            import email.utils
            day = email.utils.parsedate_to_datetime(r.headers["Last-Modified"]).strftime("%Y-%m-%d")
    if not ver and kind != "direct":
        ver = (re.search(r"(?<=v)[\d.]+\d(?:-\d+)?|\d+(?:\.\d+)+(?:-\d+)?", name) or [""])[0]
    return {"url": url, "file": name, "version": ver, "day": day, "size": size, "sum": ""}


def emulator_builds(name):
    """What can be installed: stable, nightly or both."""
    setup = EMU_SETUP.get(name)
    if not setup:
        return {"ok": False}
    old = _emu_builds.get(name)
    if not old or time.time() - old["at"] > 1500:
        found, failed = {}, False
        for channel, src in zip(("stable", "nightly"), setup):
            if src:
                try:
                    found[channel] = _emu_find(src)
                except Exception as exc:
                    failed = True
                    log("emulator builds %s: %r" % (name, exc))
        old = _emu_builds[name] = {"at": time.time() if not failed else 0, "rows": found, "failed": failed}
    return {"ok": True, "failed": old["failed"], "rows": [
        dict({k: b[k] for k in ("file", "version", "day", "size")}, channel=c, host=urlparse(b["url"]).hostname)
        for c, b in old["rows"].items() if b], "later": [c for c, b in zip(("stable", "nightly"), setup) if b and not old["rows"].get(c)]}


def emulators_installed():
    try:
        rows = json.loads(EMU_HERE_PATH.read_text(encoding="utf-8"))
        return {k: v for k, v in rows.items() if Path(v["exe"]).is_file()}
    except Exception:
        return {}


def _emu_unpack(file, into):
    """Zip by ourselves; 7z by Windows' own tar, or 7-Zip when it is here."""
    import zipfile
    low = file.name.lower()
    if low.endswith(".zip"):
        with zipfile.ZipFile(file) as box:
            if sum(i.file_size for i in box.infolist()) > 6_000_000_000:
                raise ValueError("too big")
            box.extractall(into)
        return
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    tools = [[os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32", "tar.exe"), "-xf", str(file), "-C", str(into)]]
    for seven in (r"C:\Program Files\7-Zip\7z.exe", r"C:\Program Files (x86)\7-Zip\7z.exe"):
        tools.append([seven, "x", "-y", "-o" + str(into), str(file)])
    if low.startswith("mame") and low.endswith(".exe"):      # MAME's own file unpacks itself
        tools.append([str(file), "-y", "-o" + str(into)])
    for cmd in tools:
        if os.path.isfile(cmd[0]) and subprocess.run(cmd, creationflags=flags, capture_output=True, timeout=900).returncode == 0 \
                and any(into.iterdir()):
            return
    raise ValueError("could not unpack")


def _emu_work(name, channel, build, system):
    job, setup = _emu_job, EMU_SETUP[name]
    part = EMU_HOME / ("_new-%d" % (time.time() * 1000))
    try:
        part.mkdir(parents=True)
        if build["size"] and shutil.disk_usage(EMU_HOME).free < build["size"] * 6:
            raise RuntimeError("There is not enough free space on this drive.")
        file = part / re.sub(r'[<>:"/\\|?*]', "_", build["file"])
        seal, got = hashlib.sha256(), 0
        with _web(build["url"], timeout=40) as r, open(file, "wb") as out:
            total = int(r.headers.get("Content-Length") or build["size"] or 0)
            while True:
                if job.get("stop"):
                    raise RuntimeError("Stopped. Nothing was changed.")
                chunk = r.read(262144)
                if not chunk:
                    break
                got += len(chunk)
                if got > 1_500_000_000:
                    raise RuntimeError("That file is far bigger than it should be.")
                seal.update(chunk)
                out.write(chunk)
                job.update(got=got, total=total)
        if total and got != total:
            raise RuntimeError("The download broke off. Try again.")
        if build["sum"].startswith("sha256:") and build["sum"][7:].lower() != seal.hexdigest():
            raise RuntimeError("The file is not what the maker published, so it was not installed.")
        job.update(step="unpack")
        box = part / "box"
        box.mkdir()
        want = re.compile(setup[2], re.I)
        if want.search(file.name) and not re.match(r"mame", file.name, re.I):
            shutil.move(str(file), str(box / file.name))     # the program is a single file
        else:
            _emu_unpack(file, box)
        exes = sorted((p for p in box.rglob("*.exe") if want.search(p.name)), key=lambda p: (len(p.parts), len(p.name)))
        if not exes:
            raise RuntimeError("The program was not where it should be in that file.")
        home = EMU_HOME / (re.sub(r"\s*\(.*\)|[^\w .-]", "", name).strip() + (" Nightly" if channel == "nightly" else ""))
        job.update(step="place")
        if (home / exes[0].name).exists():
            try:                   # running right now? then leave it as it is
                open(home / exes[0].name, "r+b").close()
            except OSError:
                raise RuntimeError("Close %s first, then try again." % name)
        try:                       # over an older one: its saves and settings stay
            shutil.copytree(exes[0].parent, home, dirs_exist_ok=True)
        except (OSError, shutil.Error):
            raise RuntimeError("Close %s first, then try again." % name if home.exists() else "It could not be put in its folder.")
        exe = str(home / exes[0].name)
        rows = emulators_installed()
        rows[name + "|" + channel] = {"name": name, "channel": channel, "exe": exe, "version": build["version"], "day": build["day"]}
        write_whole(EMU_HERE_PATH, json.dumps(rows))
        _emu_seen["at"] = 0
        used = []
        row = next((r for r in emulator_mapping() if r["system"] == system), None)
        if system and setup[3] and row and not row["exists"]:       # nothing played these games yet
            used = emulator_use(name, channel, system)["used"]
        job.update(step="done", used=used)
        log("emulator installed: %s %s %s" % (name, channel, build["version"]))
    except RuntimeError as exc:
        job.update(step="failed", error=str(exc))
    except Exception as exc:
        log("emulator install %s: %r" % (name, exc))
        job.update(step="failed", error="It could not be installed. Check your internet connection and try again.")
    finally:
        shutil.rmtree(part, ignore_errors=True)
        job["on"] = False


def emulator_install(name, channel, system=""):
    with _emu_job_lock:
        if _emu_job.get("on"):
            return {"ok": False, "error": "%s is being installed. One at a time." % _emu_job.get("name")}
        emulator_builds(name)
        build = ((_emu_builds.get(name) or {}).get("rows") or {}).get(channel)
        if not build:
            return {"ok": False, "error": "That version could not be found just now."}
        _emu_job.clear()
        _emu_job.update(on=True, name=name, channel=channel, step="download", got=0, total=build["size"])
        threading.Thread(target=_emu_work, args=(name, channel, build, str(system or "")), daemon=True).start()
    return {"ok": True}


def emulator_use(name, channel, system):
    """Play a system's games with an installed emulator; without a name, go back to the one before."""
    mine = CONFIG.setdefault("emulators", {})
    now = mine.get(system) or {}
    if name:
        got = emulators_installed().get("%s|%s" % (name, channel))
        args = (EMU_SETUP.get(name) or (0, 0, 0, None))[3]
        plays = any(e[0] == name for e in EMU_GET.get(system, []))
        if not got or not args or not plays:
            return {"ok": False, "used": []}
        key, was = name + "|" + channel, now
        while isinstance(was, dict) and was and was.get("installed") != key:    # used before? then back to it
            was = was.get("before")
        mine[system] = was if isinstance(was, dict) and was else {
            "name": name + (" Nightly" if channel == "nightly" else ""), "exe": got["exe"], "args": args,
            "installed": key, "before": now or "none"}
    elif now.get("installed"):
        if isinstance(now.get("before"), dict):
            mine[system] = now["before"]
        else:
            mine.pop(system)
    else:
        return {"ok": False, "used": []}
    save_config()
    if _state.get("library"):
        annotate_library(_state["library"])
    return {"ok": True, "used": [system] if name else []}


def emulator_guess(exe):
    """Which emulator a program is, by its file name: what to call it, how a
    game is handed to it, and the systems it is good for."""
    low = Path(str(exe or "")).name.lower()
    if not low:
        return {"ok": False}
    for title, (_stable, _nightly, start, args) in EMU_SETUP.items():
        if re.match(start, low):
            return {"ok": True, "known": True, "name": title,
                    "args": args or ["{rom}"],
                    "systems": [s for s, rows in EMU_GET.items()
                                if any(r[0] == title for r in rows)]}
    return {"ok": True, "known": False, "name": Path(str(exe)).stem[:40],
            "args": ["{rom}"], "systems": []}


def emulator_mapping():
    """Effective per-system mapping rows for Settings/status."""
    lib = _state.get("library") or {}
    systems = lib.get("game_systems") or []
    names = [row["name"] for row in systems]
    for name in INDIVIDUAL_EMULATORS:
        if name not in names and name not in ("Nintendo Wii", "Sega Master System",
                                              "Sega CD", "Sega 32X"):
            names.append(name)
    rows = []
    for name in names:
        count = next((r["count"] for r in systems if r["name"] == name), 0)
        override = (CONFIG.get("emulators") or {}).get(name) or {}
        indiv = INDIVIDUAL_EMULATORS.get(name)
        if override.get("exe"):
            disp, exe, args, source = (override.get("name") or "Custom",
                                       override["exe"],
                                       override.get("args") or ["{rom}"],
                                       "custom")
        elif indiv:
            disp, exe, args, source = indiv[0], indiv[1], indiv[2], "individual"
        else:
            disp, exe, args, source = None, None, ["{rom}"], "retroarch"
            _repo, _cores, standalone = system_info(name)
            emus = detect_emulators(CONFIG["libraries"]["games"])
            if standalone and standalone in emus["standalone"]:
                disp = standalone.upper() if standalone == "mame" \
                    else standalone.title()
                exe = emus["standalone"][standalone]
                source = "individual"
            rep = next((g for g in lib.get("games", [])
                        if g.get("system") == name), None)
            if rep and rep.get("emulator") and not disp:
                disp = rep["emulator"]
        rows.append({"system": name, "count": count, "name": disp,
                     "exe": exe, "args": args, "source": source,
                     "exists": bool(exe and Path(exe).exists()),
                     "note": EMULATOR_NOTES.get(name, "")})
    return rows


_emulators = None
def detect_emulators(games_root):
    """Find RetroArch + cores and standalone emulators next to Games."""
    global _emulators
    if _emulators is not None:
        return _emulators
    base = Path(games_root).parent
    found = {"retroarch": None, "cores": {}, "standalone": {}}
    ra = base / "RetroArch" / "retroarch.exe"
    if ra.exists():
        found["retroarch"] = str(ra)
        cores_dir = base / "RetroArch" / "cores"
        try:
            for entry in os.scandir(cores_dir):
                if entry.name.lower().endswith("_libretro.dll"):
                    found["cores"][entry.name[:-len("_libretro.dll")].lower()] = entry.path
        except Exception:
            pass
    emu_dir = base / "Emulators"
    candidates = {
        "duckstation": ["Duckstation/duckstation-qt-x64-ReleaseLTCG.exe"],
        "flycast": ["Flycast/flycast.exe"],
        "cemu": ["Cemu/Cemu.exe"],
        "xenia": ["Xenia/xenia_canary.exe", "Xenia/xenia.exe"],
        "xemu": ["Xemu/xemu.exe"],
        "mame": ["MAME/mame.exe"],
        "vpinball": ["Visual Pinball/VPinballX64.exe", "Visual Pinball/VPinballX.exe"],
        "supermodel": ["SuperModel 3/Supermodel.exe"],
    }
    for name, rels in candidates.items():
        for rel in rels:
            cand = emu_dir / rel
            if cand.exists():
                found["standalone"][name] = str(cand)
                break
    _emulators = found
    log("emulators retroarch=%s cores=%d standalone=%s"
        % (bool(found["retroarch"]), len(found["cores"]),
           sorted(found["standalone"])))
    return found

# ---- arcade games: MAME first, FinalBurn Neo for the ones MAME can't start ----
# A set can be right for one and too old or too new for the other, and MAME
# only looks in its own folders, not where the game was found.
ARCADE_CHECK_PATH = APP_DIR / "arcade-check.json"
# Fighting games: light, medium and heavy punch on X, Y, RB and kick on A, B, RT.
# 517 is FinalBurn Neo's own "Modern" layout; the numbers are RetroArch's buttons.
ARCADE_PADS = {"redearth": {"libretro_device_p%d": 517}, "jojo": {"player%d_btn_r": 8},
               "samsh5fe": {"player%d_btn_y": 0, "player%d_btn_x": 8, "player%d_btn_r": 1,
                            "player%d_btn_b": 9, "player%d_btn_a": 9}}
ARCADE_PADS.update({"warzard": ARCADE_PADS["redearth"], "jojoba": ARCADE_PADS["jojo"],
                    "samsh5sp": ARCADE_PADS["samsh5fe"]})
_arcade_dirs = {"at": 0.0, "dirs": []}
_arcade_lock = threading.Lock()


def _arcade_checks():
    try:
        return json.loads(ARCADE_CHECK_PATH.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def mame_folders(exe, rom):
    """Every folder MAME should look in: the game's, the other arcade games', then its own list."""
    if not _arcade_dirs["dirs"] or time.time() - _arcade_dirs["at"] > 30:   # nothing known yet: look again
        lib = _state.get("library") or {}
        _arcade_dirs.update(at=time.time(), dirs=sorted({
            g["folder"] for g in lib.get("games", []) if g.get("system") == "Arcade"})[:40])
    own = "roms"
    try:
        m = re.search(r"(?m)^rompath[ \t]+(\S.*?)\s*$",
                      (Path(exe).parent / "mame.ini").read_text(encoding="utf-8-sig", errors="replace"))
        own = m.group(1).strip('"') if m else own
    except OSError:
        pass
    here = str(Path(rom).parent)
    return ";".join([here] + [d for d in _arcade_dirs["dirs"] if d != here] + [own])


def _arcade_mark(exe, rom):
    a, b = os.stat(rom), os.stat(exe)
    return [a.st_size, int(a.st_mtime), b.st_size, int(b.st_mtime),
            zlib.crc32(mame_folders(exe, rom).encode("utf-8"))]


def _is_mame(exe):
    return Path(exe).stem.lower().startswith("mame")


def _arcade_mame():
    """The MAME that arcade games are set to start with, or ""."""
    _n, cmd = emulator_for_game({"system": "Arcade", "path": "x.zip"})
    return cmd[0] if cmd and _is_mame(cmd[0]) else ""


def arcade_check(game):
    """Asks MAME once whether it can start this game, and remembers the answer."""
    rom, exe = game["path"], _arcade_mame()
    ra, cores = ra_find()
    if not exe or not ra or "fbneo" not in cores or not Path(rom).is_file():
        return
    with _arcade_lock:
        seen, mark = _arcade_checks(), _arcade_mark(exe, rom)
        if (seen.get(rom) or [None])[0] == mark:
            return
        name, where = Path(rom).stem, mame_folders(exe, rom)
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)

        def ask(*more, wait=25):
            r = subprocess.run([exe, "-rompath", where, *more, name], cwd=str(Path(exe).parent),
                               capture_output=True, timeout=wait, creationflags=flags)
            return r.returncode, (r.stdout + r.stderr).decode("utf-8", "replace")
        try:
            text = ask("-verifyroms")[1]
            fine = bool(re.search(r"is (good|best available)", text))
            if not fine and "No matching systems" not in text:
                # Not complete, but it may start all the same.
                with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
                    fine = ask("-video", "none", "-sound", "none", "-nothrottle", "-seconds_to_run", "1",
                               "-nvram_directory", t, "-cfg_directory", t, "-snapshot_directory", t,
                               "-diff_directory", t)[0] == 0
        except (OSError, subprocess.SubprocessError) as exc:
            log("arcade check %s: %r" % (name, exc))
            return
        seen[rom] = [mark, "mame" if fine else "fbneo"]
        write_whole(ARCADE_CHECK_PATH, json.dumps(seen))
        log("arcade check %s: %s" % (name, seen[rom][1]))


def arcade_command(game, name, cmd):
    """The start line for an arcade game that is set to start with MAME."""
    rom, exe = game["path"], cmd[0]
    row = _arcade_memo(rom)
    if row and row[1] == "fbneo":
        ra, cores = ra_find()
        try:
            same = row[0] == _arcade_mark(exe, rom)
        except OSError:
            same = False
        if same and ra and "fbneo" in cores:
            folder = APP_DIR / "controllers"
            folder.mkdir(exist_ok=True)
            write_whole(folder / "arcade-options.opt", 'fbneo-vertical-mode = "disabled"\n')
            remaps = folder / "remaps"
            pads = ARCADE_PADS.get(Path(rom).stem.lower())
            if pads:
                (remaps / "FinalBurn Neo").mkdir(parents=True, exist_ok=True)
                write_whole(remaps / "FinalBurn Neo" / (Path(rom).stem + ".rmp"), "".join(
                    'input_%s = "%d"\n' % (k % n, v) for n in (1, 2) for k, v in pads.items()))
            write_whole(folder / "arcade.cfg", "\n".join([
                'video_fullscreen = "true"', 'video_windowed_fullscreen = "true"', 'config_save_on_exit = "false"',
                'core_options_path = "%s"' % (folder / "arcade-options.opt"), 'global_core_options = "true"',
                'game_specific_options = "false"', 'video_rotation = "0"'] + ([
                    'input_remapping_directory = "%s"' % remaps, 'auto_remaps_enable = "true"'] if pads else [])) + "\n")
            return "FinalBurn Neo", [ra, "-L", cores["fbneo"], "--appendconfig", str(folder / "arcade.cfg"), "-f", rom]
    if rom in cmd and "-rompath" not in cmd:
        i = cmd.index(rom)
        cmd = cmd[:i] + ["-rompath", mame_folders(exe, rom), Path(rom).stem] + cmd[i + 1:]
    return name, cmd


_arcade_seen = {"mark": None, "rows": {}}


def _arcade_memo(rom):
    try:
        mark = ARCADE_CHECK_PATH.stat().st_mtime_ns
    except OSError:
        return None
    if _arcade_seen["mark"] != mark:
        _arcade_seen.update(mark=mark, rows=_arcade_checks())
    return _arcade_seen["rows"].get(rom)


def emulator_for_game(game):
    """Return (display name, command list) or (None, None).
    the user's individual emulator per system is primary; RetroArch is
    only the fallback where he has none."""
    emus = detect_emulators(CONFIG["libraries"]["games"])
    system = game.get("system", "")
    _repo, cores, standalone = system_info(system)
    rom = game["path"]
    # Disc images: DuckStation wants the .cue sheet next to a .bin.
    # PCSX2 does NOT open .cue (Startup Error: Unable to identify
    # the ISO image type) - it launches the .bin itself, so for
    # PlayStation 2 hand it the .bin, converting a stale .cue entry.
    if system == "PlayStation 2" and rom.lower().endswith(".cue"):
        binf = str(Path(rom).with_suffix(".bin"))
        if Path(binf).exists():
            rom = binf
    elif system != "PlayStation 2" and rom.lower().endswith(".bin"):
        cue = str(Path(rom).with_suffix(".cue"))
        if Path(cue).exists():
            rom = cue
    override = (CONFIG.get("emulators") or {}).get(system) or {}
    indiv = INDIVIDUAL_EMULATORS.get(system)
    chosen = None
    if override.get("exe") and Path(override["exe"]).exists():
        chosen = (override.get("name") or "Custom", override["exe"],
                  override.get("args") or ["{rom}"])
    elif indiv and Path(indiv[1]).exists():
        chosen = indiv
    if chosen:
        disp, exe, args = chosen
        cmd = [exe] + [{"{rom}": rom, "{folder}": str(Path(rom).parent), "{name}": Path(rom).stem}.get(a, a) for a in args]
        if system == "PlayStation 3" and rom.lower().endswith(".pkg") \
                and "rpcs3" in (disp + " " + exe).lower():
            # RPCS3 installs .pkg packages instead of booting them.
            cmd = [exe, "--installpkg", rom]
        if system == "Arcade" and _is_mame(exe):
            return arcade_command(game, disp, cmd)
        return disp, cmd
    # Standalone first for disc systems where it is clearly better.
    if standalone and standalone in emus["standalone"]:
        exe = emus["standalone"][standalone]
        if standalone == "cemu":
            return "Cemu", [exe, "-g", rom]
        if standalone == "mame":
            return arcade_command(game, "MAME", [exe, rom])
        if standalone == "vpinball":
            return "Visual Pinball", [exe, "-play", rom]
        return standalone.title(), [exe, rom]
    if emus["retroarch"]:
        for core in cores:
            if core in emus["cores"]:
                return "RetroArch (%s)" % core, \
                    [emus["retroarch"], "-L", emus["cores"][core], rom]
    return None, None
