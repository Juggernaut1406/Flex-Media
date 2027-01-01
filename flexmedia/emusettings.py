"""The emulators' own settings and buttons, changed from inside the app.

Every emulator keeps its settings in a text file of its own kind. Only the
lines somebody changes here are touched. Before the first change the file is
copied to "emulator-backups", and that copy can be put back.
"""

import json
import os
import re
import shutil
import threading
import time
from pathlib import Path

from .core import APP_DIR, _state, log
from .controllers import RMG_PAD, _busy, _documents, _read_ini
from .emulators import emulator_for_game

BACKUPS = APP_DIR / "emulator-backups"
_LOCK = threading.Lock()
# never shown, never written: accounts and the like
_SECRET = re.compile(r"token|passw|secret|username|user_name|login|api_?key|"
                     r"geometry|windowstate|web_api|hosturl|ispuser", re.I)

# ---- reading and writing one line of a settings file
# ini: [section] and key=value; toml: the same with "text" and # remarks;
# flat: key=value with no sections; mame: key and value with spaces between;
# ra: key = "value"; yml: key: value; bml: names inside names, by indent


def _lines(fmt, text):
    """(section, key, value, start, end, remark) for every setting."""
    sec, at, nest = "", 0, []
    note = ""
    for line in text.splitlines(True):
        body = line.rstrip("\r\n").lstrip("\ufeff")
        pad = len(line.rstrip("\r\n")) - len(body)
        here, at = at + pad, at + len(line)
        s = body.strip()
        if not s:
            note = ""
            continue
        if fmt == "bml":
            m = re.match(r"( *)([^\s:=]+)(: ?(.*))?$", body)
            if not m:
                continue
            deep = len(m[1]) // 2
            nest = nest[:deep] + [m[2]]
            if m[3] is not None:
                yield ("/".join(nest[:-1]), m[2], m[4] or "",
                       here + m.start(4), here + m.end(4), "")
            continue
        if s[0] in "#;":
            if "possible values:" in s:
                note = s.split("possible values:", 1)[1].strip()
            elif s[0] == "#" and fmt == "ini":
                note = (note + " " + s[1:].strip()).strip()
            continue
        m = re.match(r"\[([^\[\]]+)\]\s*$", s)
        if m and fmt in ("ini", "toml"):
            sec, note = m[1], ""
            continue
        if fmt == "mame":
            m = re.match(r"(\S+)(\s+)(.*?)\s*$", body)
        elif fmt == "yml":
            m = re.match(r"([\w.-]+)(:[ ]?)(.*?)\s*$", body)
        else:
            m = re.match(r"\s*([^=\s][^=]*?)(\s*=[ \t]*)(.*?)\s*$", body)
        if not m:
            continue
        val, a, b, say = m[3], here + m.start(3), here + m.end(3), note
        if fmt == "toml":
            q = re.match(r"""("[^"]*"|'[^']*'|[^#]*?)\s*(#.*)?$""", val)
            if q:
                say, b = (q[2] or "").lstrip("# ").strip(), a + q.end(1)
                val = q[1]
        if fmt == "ra" and val[:1] == '"' and val[-1:] == '"' and len(val) > 1:
            val, a, b = val[1:-1], a + 1, b - 1
        yield sec, m[1], val, a, b, say
        note = ""


def _plain(fmt, val):
    """A value without the quotes its file wants round it."""
    if fmt == "toml" and len(val) > 1 and val[0] in "\"'" and val[-1] == val[0]:
        return val[1:-1]
    return val


def read_all(fmt, text):
    return {(s, k): _plain(fmt, v) for s, k, v, _a, _b, _n in _lines(fmt, text)}


def put(fmt, text, sec, key, val):
    """The text with one setting changed, or added when it is not there."""
    val = str(val)
    if "\n" in val or "\r" in val:
        raise ValueError("That value cannot be used")
    nl = "\r\n" if "\r\n" in text else "\n"
    for s, k, old, a, b, _n in _lines(fmt, text):
        if s == sec and k == key:
            if fmt == "toml" and old[:1] in ("'", '"'):
                val = old[0] + val + old[0]
            if fmt == "bml" and not old and text[a - 1:a] == ":":
                val = " " + val
            return text[:a] + val + text[b:]
    if fmt == "toml" and not re.match(r"(-?\d+(\.\d+)?|true|false|\[.*\])$",
                                      val):
        val = "'%s'" % val
    line = {"mame": "%s %s", "ra": '%s = "%s"', "yml": "%s: %s",
            "flat": "%s=%s"}.get(fmt, "%s = %s") % (key, val)
    if fmt == "bml":
        raise ValueError("This emulator has no such setting yet. "
                         "Open it once, then try again")
    if fmt in ("ini", "toml"):
        tight = re.search(r"(?m)^[^\[#;=\r\n]+=[^ ]", text) and not \
            re.search(r"(?m)^[^\[#;=\r\n]+ = ", text)
        if tight:
            line = "%s=%s" % (key, val)
        m = re.search(r"(?m)^([ \t]*)\[%s\][ \t]*\r?$" % re.escape(sec), text)
        if m:
            at = m.end()
            at += text[at:at + 1] == "\n"
            if text[at - 1:at] != "\n":
                text, at = text + nl, len(text) + len(nl)
            return text[:at] + m[1] + line + nl + text[at:]
        line = "[%s]%s%s" % (sec, nl, line)
    return text + ("" if not text or text.endswith("\n") else nl) + line + nl


# ---- which emulator this is, and where its files are
def _first(*paths):
    return next((p for p in paths if p.is_file()), None)


def emu_kind(exe):
    """(kind, {name: file}) for an emulator whose files are known."""
    exe = Path(exe)
    low, here = exe.name.lower(), exe.parent
    roam = Path(os.environ.get("APPDATA") or here)
    local = Path(os.environ.get("LOCALAPPDATA") or here)
    docs = _documents()

    def got(kind, **files):
        files = {k: v for k, v in files.items() if v}
        return (kind, files) if "main" in files else None
    if "duckstation" in low:
        return got("duck", main=_first(here / "settings.ini") if (
            here / "portable.txt").exists() else _first(
            local / "DuckStation" / "settings.ini",
            docs / "DuckStation" / "settings.ini", here / "settings.ini"))
    if "pcsx2" in low:
        mine = any((here / n).exists() for n in ("portable.ini",
                                                 "portable.txt"))
        return got("pcsx2", main=_first(
            *([here / "inis" / "PCSX2.ini"] if mine else []),
            docs / "PCSX2" / "inis" / "PCSX2.ini"))
    if "dolphin" in low:
        for base in ([here / "User" / "Config"] if (
                here / "portable.txt").exists() else []) + [
                roam / "Dolphin Emulator" / "Config",
                docs / "Dolphin Emulator" / "Config"]:
            if (base / "Dolphin.ini").is_file():
                gfx = base / "GFX.ini"
                return got("dolphin", main=base / "Dolphin.ini",
                           gfx=gfx, pad=_first(base / "GCPadNew.ini"),
                           wii=_first(base / "WiimoteNew.ini"))
        return None
    if "ppsspp" in low:
        for base in (here / "memstick", docs / "PPSSPP"):
            f = base / "PSP" / "SYSTEM" / "ppsspp.ini"
            if f.is_file():
                return got("ppsspp", main=f, pad=_first(
                    f.with_name("controls.ini")))
        return None
    if low.startswith("flycast"):
        return got("flycast", main=_first(here / "emu.cfg",
                                          roam / "flycast" / "emu.cfg"))
    if low.startswith(("azahar", "lime3ds", "citra")):
        for n in ("Azahar", "Lime3DS", "Citra"):
            if n.lower()[:5] == low[:5]:
                return got("azahar", main=_first(
                    here / "user" / "config" / "qt-config.ini",
                    roam / n / "config" / "qt-config.ini"))
    for prefix, folder in (("lichii", "lichii"), ("fritchii", "fritchii"),
                           ("eglantine", "eden"), ("eden", "eden"),
                           ("citron", "citron"), ("yuzu", "yuzu"),
                           ("suyu", "suyu"), ("sudachi", "sudachi")):
        if low.startswith(prefix):
            return got("yuzu", main=_first(
                here / "user" / "config" / "qt-config.ini",
                roam / folder / "config" / "qt-config.ini"))
    if low.startswith("mgba"):
        base = here if (here / "portable.ini").exists() else roam / "mGBA"
        return got("mgba", main=_first(base / "config.ini"),
                   qt=base / "qt.ini")
    if low.startswith("desmume"):
        return got("desmume", main=_first(here / "desmume.ini"))
    if low.startswith("punes"):
        base = next((b for b in (here, docs / "puNES", roam / "puNES")
                     if (b / "puNES.cfg").is_file()), here)
        return got("punes", main=_first(base / "puNES.cfg"))
    if low.startswith("rmg"):
        return got("rmg", main=_first(here / "Config" / "mupen64plus.cfg",
                                      roam / "RMG" / "mupen64plus.cfg"))
    if low.startswith("ares"):
        return got("ares", main=_first(here / "settings.bml",
                                       local / "ares" / "settings.bml"))
    if low.startswith("ymir"):
        return got("ymir", main=_first(
            here / "Ymir.toml", roam / "StrikerX3" / "Ymir" / "Ymir.toml"))
    if low.startswith("xenia"):
        return got("xenia", main=_first(
            here / "xenia-canary.config.toml", here / "xenia.config.toml",
            docs / "Xenia" / "xenia-canary.config.toml",
            docs / "Xenia" / "xenia.config.toml"))
    if low.startswith("xemu"):
        return got("xemu", main=_first(here / "xemu.toml",
                                       roam / "xemu" / "xemu" / "xemu.toml"))
    if low.startswith("xbased"):
        return got("xbased", main=_first(here / "xbased.ini"))
    if low.startswith("vita3k"):
        return got("vita", main=_first(here / "config.yml",
                                       roam / "Vita3K" / "config.yml"))
    if low.startswith("mame"):
        return got("mame", main=_first(here / "mame.ini",
                                       here / "ini" / "mame.ini"),
                   pad=_first(here / "cfg" / "default.cfg"))
    if low.startswith("retroarch"):
        return got("retroarch", main=_first(
            here / "retroarch.cfg", roam / "RetroArch" / "retroarch.cfg"))
    return None


FMT = {"flycast": "ini", "xenia": "toml", "xemu": "toml", "ymir": "toml",
       "ares": "bml", "vita": "yml", "mame": "mame", "retroarch": "ra",
       "xbased": "flat"}
BOOL = {"dolphin": "True False", "ppsspp": "True False", "rmg": "True False",
        "flycast": "yes no", "punes": "yes no", "mame": "1 0",
        "mgba": "1 0", "desmume": "1 0"}

_X = lambda lo, hi, more="": ",".join(
    "%d=%s" % (n, "Original (1x)" if n == 1 else "%dx%s" % (
        n, {4: " \u00b7 good for 1080p"}.get(n, "") if more else ""))
    for n in range(lo, hi + 1))
_ANI = "0=Off,2=2x,4=4x,8=8x,16=16x"

# What is shown first, in plain words. group|name|file:section|key|choices|help
# choices: bool, or low-high for a slider, or value=what to call it,...
PROFILES = {
    "duck": """
Picture|Resolution|GPU|ResolutionScale|1=Original (1x),2=2x,3=3x (720p),4=4x,5=5x (1080p),6=6x (1440p),7=7x,8=8x,9=9x (4K),10=10x,12=12x,16=16x|Higher is sharper and needs a stronger graphics card.
Picture|Shape of the picture|Display|AspectRatio|Auto (Game Native)=As the game wants,4:3=4:3 (old TV),16:9=16:9 (widescreen),Stretch To Fill=Fill the window|
Picture|Widescreen for 3D games|GPU|WidescreenHack|bool|Shows more at the sides in 3D games. Some games look odd with it.
Picture|Steady 3D|GPU|PGXPEnable|bool|Stops the wobble the PlayStation had in 3D.
Picture|Texture smoothing|GPU|TextureFilter|Nearest=Off (sharp pixels),Bilinear=Smooth,BilinearBinAlpha=Smooth (no edges),JINC2=Smoother,JINC2BinAlpha=Smoother (no edges),xBR=xBR (slow),xBRBinAlpha=xBR (no edges)|
Picture|Smooth edges|GPU|Multisamples|1=Off,2=2x,4=4x,8=8x|
Picture|Colors|GPU|DitheringMode|Unscaled=Dots like the original,Scaled=Dots made finer,TrueColor=Smooth (true color)|
Picture|How it is stretched|Display|Scaling|Nearest=Sharp,NearestInteger=Sharp (whole steps),BilinearSmooth=Smooth,BilinearSharp=Smooth but crisp,BilinearInteger=Smooth (whole steps)|
Picture|Cut the black edges|Display|CropMode|None=No,Overscan=Like an old TV,Borders=All borders|
Picture|Drawn with|GPU|Renderer|Automatic=Automatic,Vulkan=Vulkan,D3D12=Direct3D 12,D3D11=Direct3D 11,OpenGL=OpenGL,Software=Software (slow and exact)|
Picture|No tearing (VSync)|Display|VSync|bool|
Screen effects|Effects on|PostProcessing|Enabled|bool|Turns the chosen effect on.
Screen effects|Effect|PostProcessing/Stage1|ShaderName|@duck|Scanlines and old TV looks.
Playing|Start in full screen|Main|StartFullscreen|bool|
Playing|Skip the PlayStation logo|BIOS|PatchFastBoot|bool|
Playing|Rewind|Main|RewindEnable|bool|
Playing|Less delay (frames)|Main|RunaheadFrameCount|0=Off,1=1,2=2,3=3,4=4|
Playing|Console from|Console|Region|Auto=Automatic,NTSC-U=America,NTSC-J=Japan,PAL=Europe|
Playing|Show frames per second|Display|ShowFPS|bool|
Sound|Volume|Audio|OutputVolume|0-100|
Sound|Mute|Audio|OutputMuted|bool|""",
    "pcsx2": """
Picture|Resolution|EmuCore/GS|upscale_multiplier|1=Original (1x),2=2x (720p),3=3x (1080p),4=4x (1440p),5=5x,6=6x (4K),8=8x|Higher is sharper and needs a stronger graphics card.
Picture|Shape of the picture|EmuCore/GS|AspectRatio|Auto 4:3/3:2=As the game wants,4:3=4:3 (old TV),16:9=16:9 (widescreen),Stretch=Fill the window|
Picture|Widescreen patches|EmuCore|EnableWideScreenPatches|bool|Real widescreen for games that have a patch. Use it with 16:9.
Picture|Remove flicker patches|EmuCore|EnableNoInterlacingPatches|bool|
Picture|Texture smoothing|EmuCore/GS|filter|0=Off (sharp pixels),2=Like the PS2,1=Always smooth,3=Smooth (not sprites)|
Picture|Sharper at an angle|EmuCore/GS|MaxAnisotropy|""" + _ANI + """|
Picture|Smooth edges (FXAA)|EmuCore/GS|fxaa|bool|
Picture|Sharpen|EmuCore/GS|CASMode|0=Off,1=Sharpen,2=Sharpen and enlarge|
Picture|How much sharper|EmuCore/GS|CASSharpness|0-100|
Picture|Blending exactness|EmuCore/GS|accurate_blending_unit|0=Lowest (fast),1=Basic,2=Medium,3=High,4=Full,5=Highest (slow)|
Picture|Interlaced games|EmuCore/GS|deinterlace_mode|0=Automatic,1=Leave as it is|
Picture|How it is stretched|EmuCore/GS|linear_present_mode|0=Sharp,1=Smooth,2=Smooth but crisp|
Picture|Drawn with|EmuCore/GS|Renderer|-1=Automatic,14=Vulkan,15=Direct3D 12,3=Direct3D 11,12=OpenGL,13=Software (slow and exact)|
Picture|No tearing (VSync)|EmuCore/GS|VsyncEnable|bool|
Screen effects|Old TV look|EmuCore/GS|TVShader|0=Off,1=Scanlines,2=Diagonal lines,3=Triangles,4=Waves,5=Old TV (Lottes),6=4x smoothing,7=Smart smoothing|
Screen effects|Your own texture packs|EmuCore/GS|LoadTextureReplacements|bool|
Playing|Start in full screen|UI|StartFullscreen|bool|
Playing|Skip the PS2 start-up|EmuCore|EnableFastBoot|bool|
Playing|Emulated speed of the PS2|EmuCore/Speedhacks|EECycleRate|-3=50%,-2=60%,-1=75%,0=Normal (100%),1=130%,2=180%,3=300%|Only change this for a game that needs it.
Playing|Cheats|EmuCore|EnableCheats|bool|
Playing|Show frames per second|EmuCore/GS|OsdShowFPS|bool|
Sound|Volume|SPU2/Output|StandardVolume|0-100|
Sound|Mute|SPU2/Output|OutputMuted|bool|""",
    "dolphin": """
Picture|Resolution|gfx:Settings|InternalResolution|0=Fits the window,1=Original (1x),2=2x (720p),3=3x (1080p),4=4x (1440p),5=5x,6=6x (4K),8=8x|Higher is sharper and needs a stronger graphics card.
Picture|Shape of the picture|gfx:Settings|AspectRatio|0=As the game wants,2=4:3 (old TV),1=16:9 (widescreen),3=Fill the window|
Picture|Widescreen for old games|gfx:Settings|wideScreenHack|bool|Shows more at the sides. Some games look odd with it.
Picture|Smooth edges|gfx:Settings|MSAA|0x00000001=Off,0x00000002=2x,0x00000004=4x,0x00000008=8x|
Picture|Smoothest edges (SSAA)|gfx:Settings|SSAA|bool|Looks best and is very heavy.
Picture|Texture smoothing|gfx:Enhancements|ForceTextureFiltering|0=As the game wants,1=Off (sharp pixels),2=Always smooth|
Picture|Better lighting|gfx:Settings|EnablePixelLighting|bool|
Picture|Turn off fog|gfx:Settings|DisableFog|bool|
Picture|Your own texture packs|gfx:Settings|HiresTextures|bool|
Picture|Drawn with|Core|GFXBackend|Vulkan=Vulkan,D3D12=Direct3D 12,D3D=Direct3D 11,OGL=OpenGL,Software Renderer=Software (very slow)|
Picture|No tearing (VSync)|gfx:Hardware|VSync|bool|
Screen effects|Effect|gfx:Enhancements|PostProcessingShader|@dolphin|
Playing|Start in full screen|Display|Fullscreen|bool|
Playing|Skip the GameCube start-up|Core|SkipIPL|bool|
Playing|Stutter when new things appear|gfx:Settings|ShaderCompilationMode|0=Wait for them,1=No stutter (heavy),2=Mix of both,3=Leave them out for a moment|
Playing|Load shaders before the game starts|gfx:Settings|WaitForShadersBeforeStarting|bool|
Playing|Cheats|Core|EnableCheats|bool|
Playing|Show frames per second|gfx:Settings|ShowFPS|bool|
Sound|Volume|DSP|Volume|0-100|""",
    "ppsspp": """
Picture|Resolution|Graphics|InternalResolution|0=Fits the window,1=Original (1x),2=2x,3=3x,4=4x (1080p),5=5x,6=6x (1440p),8=8x (4K),10=10x|Higher is sharper and needs a stronger graphics card.
Picture|Texture smoothing|Graphics|TextureFiltering|1=As the game wants,2=Off (sharp pixels),3=Always smooth,4=Best quality|
Picture|Sharper at an angle|Graphics|AnisotropyLevel|0=Off,1=2x,2=4x,3=8x,4=16x|
Picture|Smooth edges|Graphics|MultiSampleLevel|0=Off,1=2x,2=4x,3=8x|Needs Vulkan.
Picture|Enlarge textures|Graphics|TexScalingLevel|1=Off,2=2x,3=3x,4=4x,5=5x|Heavy. Best left off for 3D games.
Picture|How textures are enlarged|Graphics|TexScalingType|0=xBRZ,1=Hybrid,2=Bicubic,3=Hybrid and bicubic|
Picture|Your own texture packs|Graphics|ReplaceTextures|bool|
Picture|Fill the window|DisplayLayout.Landscape|DisplayStretch|bool|
Picture|Drawn with|Graphics|GraphicsBackend|3 (VULKAN)=Vulkan,2 (DIRECT3D11)=Direct3D 11,0 (OPENGL)=OpenGL|
Picture|No tearing (VSync)|Graphics|VerticalSync|bool|
Screen effects|Effect|PostShaderList|PostShader1|@ppsspp|
Playing|Start in full screen|Graphics|FullScreen|bool|
Playing|Skip frames to keep up|Graphics|FrameSkip|0=Never,1=1,2=2,3=3|
Playing|Show on the screen|Graphics|iShowStatusFlags|0=Nothing,2=Frames per second,4=Speed,6=Both|
Sound|Sound on|Sound|Enable|bool|
Sound|Volume|Sound|GameVolume|0-10|""",
    "flycast": """
Picture|Resolution|config|rend.Resolution|480=Original (480p),960=2x (960p),1440=3x (1440p),1920=4x,2400=5x,2880=6x,3840=8x|Higher is sharper and needs a stronger graphics card.
Picture|Widescreen for 3D games|config|rend.WideScreen|bool|Shows more at the sides. Some games look odd with it.
Picture|Widescreen cheats|config|rend.WidescreenGameHacks|bool|Real widescreen for games that have a code for it.
Picture|Texture smoothing|config|rend.TextureFiltering|0=As the game wants,1=Off (sharp pixels),2=Always smooth|
Picture|Sharper at an angle|config|rend.AnisotropicFiltering|1=Off,2=2x,4=4x,8=8x,16=16x|
Picture|Enlarge textures|config|rend.TextureUpscale2|1=Off,2=2x,4=4x,6=6x|
Picture|Smooth stretching|config|rend.LinearInterpolation|bool|
Picture|Whole steps only|config|rend.IntegerScale|bool|
Picture|Your own texture packs|config|rend.CustomTextures|bool|
Picture|Cable|config|Dreamcast.Cable|0=VGA (sharpest),2=RGB,3=TV (like the original)|
Picture|Drawn with|config|pvr.rend|4=Vulkan,5=Vulkan (exact see-through),2=Direct3D 11,6=Direct3D 11 (exact see-through),1=Direct3D 9,0=OpenGL,3=OpenGL (exact see-through)|
Picture|No tearing (VSync)|config|rend.vsync|bool|
Playing|Console from|config|Dreamcast.Region|3=As the game wants,1=America,0=Japan,2=Europe|
Playing|Free play in arcade games|config|ForceFreePlay|bool|
Playing|Show frames per second|config|rend.ShowFPS|bool|
Sound|Volume|config|aica.Volume|0-100|""",
    "azahar": """
Picture|Resolution|Renderer|resolution_factor|0=Fits the window,1=Original (1x),2=2x,3=3x,4=4x,5=5x (1080p),6=6x,8=8x,10=10x (4K)|Higher is sharper and needs a stronger graphics card.
Picture|The two screens|Layout|layout_option|0=One above the other,1=One screen,2=Large and small,3=Side by side|
Picture|Swap the screens|Layout|swap_screen|bool|
Picture|Turn the picture|Layout|upright_screen|bool|
Picture|Texture smoothing|Renderer|texture_sampling|0=As the game wants,1=Off (sharp pixels),2=Always smooth|
Picture|Enlarge textures|Renderer|texture_filter|0=Off,1=Anime4K,2=Bicubic,3=ScaleForce,4=xBRZ,5=MMPX|
Picture|Smooth stretching|Layout|filter_mode|bool|
Picture|Whole steps only|Renderer|use_integer_scaling|bool|
Picture|Drawn with|Renderer|graphics_api|2=Vulkan,1=OpenGL,0=Software (very slow)|
Playing|Less stutter|Renderer|async_shader_compilation|bool|Builds shaders while you play. Things can be missing for a moment.
Playing|Speed (percent)|Renderer|frame_limit|50=50%,100=Normal (100%),150=150%,200=200%,0=No limit|""",
    "yuzu": """
Picture|Resolution|Renderer|resolution_setup|@switchres|Higher is sharper and needs a stronger graphics card.
Picture|Shape of the picture|Renderer|aspect_ratio|0=16:9 (as the Switch),1=4:3,2=21:9,3=16:10,4=Fill the window|
Picture|Drawn with|Renderer|backend|1=Vulkan,0=OpenGL|
Picture|Picture exactness|Renderer|gpu_accuracy|0=Normal (fast),1=High,2=Highest (slow)|
Picture|Full screen kind|Renderer|fullscreen_mode|0=Borderless window,1=Real full screen|
Screen effects|Scanline strength|Renderer|crt_scanline_strength|@crt|For the emulators that have an old TV filter.
Playing|Less stutter|Renderer|use_asynchronous_shaders|bool|Things can be missing for a moment.
Playing|Use more of the processor|Core|use_multi_core|bool|
Playing|Hold the normal speed|Core|use_speed_limit|bool|""",
    "mgba": """
Picture|Sharper enlarging|ports.qt|hwaccelVideo|bool|Lets the graphics card draw the game, for the resolution below.
Picture|Resolution|ports.qt|videoScale|1=Original (1x),2=2x,3=3x,4=4x,5=5x,6=6x,8=8x|Helps games that turn or stretch pictures.
Picture|Keep the shape|ports.qt|lockAspectRatio|bool|
Picture|Whole steps only|ports.qt|lockIntegerScaling|bool|
Picture|Smooth stretching|ports.qt|resampleVideo|bool|
Picture|Blend two frames|ports.qt|interframeBlending|bool|Fixes flicker in games that made see-through things by blinking.
Picture|Super Game Boy borders|ports.qt|sgb.borders|bool|
Picture|No tearing (VSync)|ports.qt|videoSync|bool|
Screen effects|Effect|qt:General|shader|@mgba|
Playing|Start in full screen|ports.qt|fullscreen|bool|
Playing|Skip the start-up|ports.qt|skipBios|bool|
Playing|Rewind|ports.qt|rewindEnable|bool|
Playing|Show frames per second|ports.qt|showFps|bool|
Sound|Volume|ports.qt|volume|0-256|""",
    "desmume": """
Picture|Resolution|3D|PrescaleHD|1=Original (1x),2=2x,3=3x,4=4x,5=5x|Higher is sharper and needs a stronger graphics card.
Picture|The two screens|Video|LCDsLayout|0=One above the other,1=Side by side,2=One screen|
Picture|Swap the screens|Video|LCDsSwap|bool|
Picture|Keep the shape|Video|Window Force Ratio|bool|
Picture|Smooth edges|3D|MultisampleSize|0=Off,2=2x,4=4x,8=8x,16=16x|
Picture|Enlarge textures|3D|TextureScalingFactor|1=Off,2=2x,4=4x|
Picture|Smooth textures|3D|TextureSmooth|bool|
Picture|Clean up textures|3D|TextureDeposterize|bool|
Screen effects|Effect|Video|Filter|0=Off,5=Scanlines,6=Smooth,1=HQ2X,2=2xSaI,3=Super 2xSaI,4=Super Eagle|
Playing|Show frames per second|Display|FrameCounter|bool|
Sound|Volume|Sound|Volume|0-100|""",
    "punes": """
Picture|Size of the window|video|size window|#|
Picture|Shape of the pixels|video|pixel aspect ratio|#|8:7 is how the NES looked on a TV.
Picture|Whole steps only|video|use integer scaliung in fullscreen|#|
Picture|Smooth stretching|video|interpolation|#|
Picture|Colors|video|palette|#|
Picture|Cut the edges|video|overscan default|#|
Picture|No tearing (VSync)|video|vsync|#|
Screen effects|Filter|video|filter|#|
Screen effects|Old TV signal|video|ntsc filter format|#|Used when the filter is an NTSC one.
Screen effects|Shader|video|shader|#|
Playing|Start in full screen|video|fullscreen|#|
Playing|More than 8 things in a row|ppu|unlimited sprites|#|Stops the flicker when a lot is going on.
Playing|Console from|system|preferred mode|#|
Playing|Rewind (minutes)|system|rewind minutes|#|
Playing|Fast forward|system|fast forward velocity|#|
Playing|Show frames per second|video|show fps|#|
Sound|Sound|audio|audio|#|""",
    "rmg": """
Picture|Resolution|Video-Parallel|Upscaling|1=Original (1x),2=2x,4=4x (960p),8=8x|Higher is sharper and needs a stronger graphics card.
Picture|Smoothest edges|Video-Parallel|DownScale|0=Off,1=A little,2=More,3=Most|Draws it larger and shrinks it again. Use it with a high resolution.
Picture|Fill a wide window|Video-Parallel|WidescreenStretch|bool|
Picture|Smooth edges like the N64|Video-Parallel|VIAA|bool|
Picture|Smooth stretching like the N64|Video-Parallel|VIBilerp|bool|
Picture|Clean up the N64's dots|Video-Parallel|VIDither|bool|
Picture|No tearing (VSync)|Video-Parallel|VSync|bool|
Playing|Start in full screen|Rosalie's Mupen GUI|AutomaticFullscreen|bool|
Playing|Messages on the screen|Rosalie's Mupen GUI|OnScreenDisplayEnabled|bool|
Sound|Volume|Rosalie's Mupen GUI - Audio Plugin|Volume|0-100|
Sound|Mute|Rosalie's Mupen GUI - Audio Plugin|Muted|bool|""",
    "ares": """
Picture|Nintendo 64 picture|Video|Quality|SD=Original (SD),HD=HD (2x),UHD=UHD (4x)|Only for Nintendo 64 games.
Picture|How it fills the window|Video|Output|Center=As it is,Scale=As large as fits,Stretch=Fill the window|
Picture|Colors like the real screen|Video|ColorEmulation|bool|
Picture|Blend two frames|Video|InterframeBlending|bool|
Picture|Show the TV's hidden edge|Video|Overscan|bool|
Picture|Exact picture (slower)|Video|PixelAccuracy|bool|
Picture|No tearing (VSync)|Video|Blocking|bool|
Screen effects|Effect|Video|Shader|@ares|
Playing|Rewind|General|Rewind|bool|
Playing|Less delay|General|RunAhead|bool|
Playing|Skip the start-up|Boot|Fast|bool|
Sound|Volume|Audio|Volume|0.0=0%,0.25=25%,0.5=50%,0.75=75%,1.0=100%|
Sound|Mute|Audio|Mute|bool|""",
    "ymir": """
Playing|Skip waiting (disc speed)|CDBlock|ReadSpeed|2=Like the Saturn (2x),4=4x,8=8x,16=16x,32=32x|
Playing|Rewind|General|EnableRewindBuffer|bool|
Playing|Show frames per second|GUI|ShowFrameRateOSD|bool|
Sound|Sound|Audio|InterpolationMode|Linear=Like the Saturn,Nearest=Rough|
Sound|Volume|Audio|Volume|0.0=0%,0.2=20%,0.4=40%,0.6=60%,0.8=80%,1.0=100%|
Sound|Mute|Audio|Mute|bool|""",
    "xenia": """
Picture|Resolution, across|GPU|draw_resolution_scale_x|""" + _X(1, 4) + """|Set both to the same number. Above 1x some games show faults.
Picture|Resolution, down|GPU|draw_resolution_scale_y|""" + _X(1, 4) + """|
Picture|Sharper enlarging|Display|postprocess_scaling_and_sharpening|bilinear=Plain,cas=Sharpen (CAS),fsr=Best (FSR)|
Picture|Smooth edges|Display|postprocess_antialiasing|none=Off,fxaa=FXAA,fxaa_extreme=Strongest FXAA|
Picture|Keep the shape|Display|present_letterbox|bool|
Picture|Drawn with|GPU|gpu|any=Automatic,d3d12=Direct3D 12,vulkan=Vulkan|
Picture|No tearing (VSync)|GPU|vsync|bool|
Playing|Most frames per second|GPU|framerate_limit|0=No limit,30=30,60=60,120=120|
Playing|Start in full screen|Display|fullscreen|bool|
Playing|Show frames per second|Display|fps_overlay|bool|
Sound|Mute|APU|mute|bool|""",
    "xemu": """
Picture|Resolution|display.quality|surface_scale|""" + _X(1, 10) + """|Higher is sharper and needs a stronger graphics card.
Picture|Drawn with|display|renderer|VULKAN=Vulkan,OPENGL=OpenGL|
Picture|No tearing (VSync)|display.window|vsync|bool|
Playing|Start in full screen|display.window|fullscreen_on_startup|bool|
Playing|Skip the Xbox start-up|general.misc|skip_boot_anim|bool|""",
    "xbased": """
Picture|Resolution||scale|""" + _X(1, 8) + """|Higher is sharper and needs a stronger graphics card.
Picture|Smooth edges (FXAA)||fxaa|1=On,0=Off|
Picture|Sharper at an angle||aniso|1=Off,2=2x,4=4x,8=8x,16=16x|""",
    "vita": """
Picture|Resolution||resolution-multiplier|""" + _X(1, 8) + """|Higher is sharper and needs a stronger graphics card.
Picture|How it is stretched||screen-filter|Nearest=Sharp,Bilinear=Smooth,Bicubic=Smoother,FXAA=Smooth edges (FXAA),FSR=Best (FSR)|
Picture|Sharper at an angle||anisotropic-filtering|1=Off,2=2x,4=4x,8=8x,16=16x|
Picture|Fill the window||stretch_the_display_area|bool|
Picture|More exact (slower)||high-accuracy|bool|
Picture|Drawn with||backend-renderer|Vulkan=Vulkan,OpenGL=OpenGL|
Picture|No tearing (VSync)||v-sync|bool|
Picture|Your own texture packs||import-textures|bool|
Playing|Start in full screen||boot-apps-full-screen|bool|
Playing|Show how fast it runs||performance-overlay|bool|
Sound|Volume||audio-volume|0-100|""",
    "mame": """
Picture|Sharper enlarging||prescale|""" + _X(1, 8) + """|Arcade games keep their own resolution. This makes the edges crisper.
Picture|Smooth stretching||filter|bool|
Picture|Keep the shape||keepaspect|bool|
Picture|In a window||window|bool|
Picture|Drawn with||video|auto=Automatic,d3d=Direct3D,bgfx=BGFX,opengl=OpenGL|
Picture|No tearing (VSync)||waitvsync|bool|
Picture|Brightness||brightness|0.8=Darker,1.0=Normal,1.2=Brighter,1.4=Brightest|
Screen effects|Real arcade screen (HLSL)||hlsl_enable|bool|Needs Direct3D above.
Screen effects|Scanline strength||scanline_alpha|0.0=Off,0.25=Light,0.5=Medium,0.75=Strong,1.0=Strongest|Needs the real arcade screen on.
Screen effects|Curved glass||cubic_distortion|0.0=Flat,0.05=A little,0.1=More,0.2=Most|Needs the real arcade screen on.
Screen effects|Simple pattern||effect|none=Off,scanlines=Scanlines,aperture1x2rb=Aperture 1,aperture2x4rb=Aperture 2,aperture4x6=Aperture 3|Works without the real arcade screen.
Screen effects|BGFX screen||bgfx_screen_chains|default=Plain,unfiltered=Sharp pixels,crt-geom=Old TV,crt-geom-deluxe=Old TV (best),hlsl=Arcade screen,lcd-grid=Handheld screen|Needs BGFX above.
Playing|Rewind||rewind|bool|
Playing|Cheats||cheat|bool|
Playing|Skip the information screens||skip_gameinfo|bool|
Sound|Volume (decibels)||volume|-24=Very quiet,-12=Quiet,-6=A little quieter,0=Normal|""",
    "retroarch": """
Picture|Shape of the picture||aspect_ratio_index|22=As the game wants,0=4:3 (old TV),1=16:9 (widescreen),23=Your own|
Picture|Whole steps only||video_scale_integer|bool|
Picture|Smooth stretching||video_smooth|bool|
Picture|Cut the edges||video_crop_overscan|bool|
Picture|Drawn with||video_driver|gl=OpenGL,glcore=OpenGL (new),vulkan=Vulkan,d3d11=Direct3D 11,d3d12=Direct3D 12|Some systems only run with one of them.
Picture|No tearing (VSync)||video_vsync|bool|
Screen effects|Effects on||video_shader_enable|bool|
Screen effects|Effect||video_shader|@retroarch|
Playing|Start in full screen||video_fullscreen|bool|
Playing|Less delay (frames)||run_ahead_frames|1=1,2=2,3=3,4=4|Used when the one below is on.
Playing|Less delay||run_ahead_enabled|bool|
Playing|Rewind||rewind_enable|bool|
Playing|Show frames per second||fps_show|bool|
Sound|Mute||audio_mute_enable|bool|
Sound|Volume (decibels)||audio_volume|-24.000000=Very quiet,-12.000000=Quiet,0.000000=Normal,6.000000=Louder|""",
}


def _shader_list(kind, exe, files):
    """The screen effects this copy really has: [[value, name], ...]"""
    here, out = Path(exe).parent, []

    def nice(s):
        s = re.sub(r"\.\w+$", "", s.replace("\\", "/").split("/")[-1])
        s = s.replace("_", " ").replace("-", " ").strip()
        return s[:1].upper() + s[1:]
    try:
        if kind == "duck":
            base = here / "resources" / "shaders"
            for f in sorted(base.rglob("*")):
                rel = f.relative_to(base).as_posix()
                if f.suffix == ".fx" and rel.startswith("reshade/Shaders/"):
                    out.append([rel[16:-3], nice(rel)])
                elif f.suffix == ".glsl":
                    out.append([rel[:-5], nice(rel)])
        elif kind == "dolphin":
            out = [["", "Off"]] + [[f.stem, nice(f.name)] for f in sorted(
                (here / "Sys" / "Shaders").glob("*.glsl"))
                if "pre_post" not in f.name]
        elif kind == "ppsspp":
            text = _read_ini(here / "assets" / "shaders"
                             / "defaultshaders.ini")
            out = [["Off", "Off"]]
            for part in re.split(r"(?m)^\[", text)[1:]:
                name = re.search(r"(?m)^Name=(.+?)\r?$", part)
                if name and not re.search(r"(?mi)^Type=(Texture|StereoToMono)",
                                          part):
                    out.append([part.split("]")[0], name[1].strip()])
        elif kind == "mgba":
            out = [["", "Off"]] + [[f.as_posix(), nice(f.name)] for f in sorted(
                (here / "shaders").glob("*.shader"))]
        elif kind in ("ares", "retroarch"):
            base = here / ("Shaders" if kind == "ares" else "shaders")
            want = ("crt", "scanlines", "handheld", "ntsc", "interpolation",
                    "sharpen", "vhs", "edge-smoothing", "presets")
            ends = (".slangp",) if kind == "ares" else (".slangp", ".glslp")
            out = [["None" if kind == "ares" else "", "Off"]]
            for top in ([base] if kind == "ares" else [
                    p for p in (base / "shaders_slang", base / "shaders_glsl")
                    if p.is_dir()]):
                for w in want:
                    for f in sorted((top / w).glob("*")) if (
                            top / w).is_dir() else ():
                        if f.suffix in ends:
                            rel = f.relative_to(base).as_posix()
                            out.append([rel if kind == "ares" else str(f),
                                        "%s: %s%s" % (nice(w), nice(f.name),
                                                      " (GLSL)" if f.suffix ==
                                                      ".glslp" else "")])
    except OSError as exc:
        log("emulator effects: %r" % (exc,))
    return out


_SWITCH = {}


def _switch_sizes(exe):
    """Newer builds have a quarter size at the top of the list, so the
    numbers mean something else there. The program itself tells."""
    exe = Path(exe)
    try:
        key = (str(exe), exe.stat().st_mtime)
        if key not in _SWITCH:
            _SWITCH[key] = b"0.25X" in exe.read_bytes()
        new = _SWITCH[key]
    except OSError:
        new = False
    names = (["0.25x"] if new else []) + ["0.5x", "0.75x", "Original (1x)"] + (
        ["1.25x"] if new else []) + ["1.5x", "2x (4K when docked)", "3x", "4x",
                                     "5x", "6x", "7x", "8x"]
    return [[str(n), v] for n, v in enumerate(names)]


def _choices(kind, spec, exe, files, note):
    """(type, options) for the page."""
    if spec == "bool":
        on, off = BOOL.get(kind, "true false").split()
        return "bool", [[on, "On"], [off, "Off"]]
    m = re.match(r"(\d+)-(\d+)$", spec)
    if m:
        return "range", [int(m[1]), int(m[2])]
    if spec == "@switchres":
        return "pick", _switch_sizes(exe)
    if spec == "@crt":
        return "pick", [["0.000000", "Off"], ["0.500000", "Light"],
                        ["1.000000", "Normal"], ["1.500000", "Strong"]]
    if spec[:1] == "@":
        return "pick", _shader_list(kind, exe, files)
    if spec == "#":  # the file itself says what is allowed
        vals = [v.strip() for v in re.split(r",", note) if v.strip()]
        if sorted(vals) in (["no", "yes"], ["off", "on"]):
            on = "yes" if "yes" in vals else "on"
            return "bool", [[on, "On"], ["no" if on == "yes" else "off",
                                         "Off"]]
        if not vals or any(v[:1] == "[" for v in vals):
            vals = [v for v in vals if v[:1] != "["]
        return "pick", [[v, v[:1].upper() + v[1:]] for v in vals]
    return "pick", [p.split("=", 1) for p in spec.split(",")]


def _same(a, b):
    a, b = str(a).strip(), str(b).strip()
    if a.lower() == b.lower():
        return True
    try:
        return abs(float(a) - float(b)) < 1e-6
    except ValueError:
        return False


# ---- buttons
PHYS = ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "Back", "Start", "LS",
        "RS", "Up", "Down", "Left", "Right"]
_XI = dict(zip(PHYS, "A B X Y LeftShoulder RightShoulder +LeftTrigger "
               "+RightTrigger Back Start LeftStick RightStick DPadUp DPadDown "
               "DPadLeft DPadRight".split()))
_DOL = dict(zip(PHYS, ["`Button A`", "`Button B`", "`Button X`", "`Button Y`",
                       "`Shoulder L`", "`Shoulder R`", "`Trigger L`",
                       "`Trigger R`", "Back", "Start", "`Thumb L`",
                       "`Thumb R`", "`Pad N`", "`Pad S`", "`Pad W`",
                       "`Pad E`"]))
_PPS = dict(zip(PHYS, "96 97 99 100 102 103 4034 4036 109 108 106 107 19 20 "
                "21 22".split()))
_YMI = dict(zip(PHYS, ["Gamepad" + n for n in (
    "A B X Y LeftBumper RightBumper LeftTriggerButton RightTriggerButton "
    "Back Start LeftThumb RightThumb DpadUp DpadDown DpadLeft "
    "DpadRight").split()]))
_ARE = dict(zip(PHYS, "3/0 3/1 3/2 3/3 3/4 3/5 0/2/Hi 0/5/Hi 3/6 3/7 3/8 3/9 "
                "1/1/Lo 1/1/Hi 1/0/Lo 1/0/Hi".split()))
# SDL's numbers for an Xbox controller: as a joystick, and as a game pad
_JOY = dict(zip(PHYS, "button:0 button:1 button:2 button:3 button:4 button:5 "
                "axis:2 axis:5 button:6 button:7 button:8 button:9 hat:up "
                "hat:down hat:left hat:right".split()))
_PAD = dict(zip(PHYS, "button:0 button:1 button:2 button:3 button:9 button:10 "
                "axis:4 axis:5 button:4 button:6 button:7 button:8 button:11 "
                "button:12 button:13 button:14".split()))
_RMG = {"A": ("0", "a", "0", "0"), "B": ("0", "b", "1", "0"),
        "X": ("0", "x", "2", "0"), "Y": ("0", "y", "3", "0"),
        "Back": ("0", "back", "4", "0"), "Start": ("0", "start", "6", "0"),
        "LS": ("0", "leftstick", "7", "0"),
        "RS": ("0", "rightstick", "8", "0"),
        "LB": ("0", "leftshoulder", "9", "0"),
        "RB": ("0", "rightshoulder", "10", "0"),
        "Up": ("0", "dpup", "11", "0"), "Down": ("0", "dpdown", "12", "0"),
        "Left": ("0", "dpleft", "13", "0"),
        "Right": ("0", "dpright", "14", "0"),
        "LT": ("1", "lefttrigger+", "4", "1"),
        "RT": ("1", "righttrigger+", "5", "1")}
_DES = dict(zip(PHYS, "32776 32777 32778 32779 32780 32781 0 0 32782 32783 "
                "32784 32785 32774 32775 32772 32773".split()))

_SONY = ("Up Down Left Right Triangle Circle Cross Square L1 R1 L2 R2 L3 R3 "
         "Select Start").split()
# the console's buttons: [name in the file, what it is called]
MAPS = {
    "duck": [[n, n] for n in _SONY], "pcsx2": [[n, n] for n in _SONY],
    "gc": [["D-Pad/Up", "Up"], ["D-Pad/Down", "Down"],
           ["D-Pad/Left", "Left"], ["D-Pad/Right", "Right"],
           ["Buttons/A", "A"], ["Buttons/B", "B"], ["Buttons/X", "X"],
           ["Buttons/Y", "Y"], ["Buttons/Z", "Z"], ["Triggers/L", "L"],
           ["Triggers/R", "R"], ["Buttons/Start", "Start"]],
    "wii": [["D-Pad/Up", "Up"], ["D-Pad/Down", "Down"],
            ["D-Pad/Left", "Left"], ["D-Pad/Right", "Right"],
            ["Buttons/A", "A"], ["Buttons/B", "B"], ["Buttons/1", "1"],
            ["Buttons/2", "2"], ["Buttons/-", "Minus"],
            ["Buttons/+", "Plus"], ["Buttons/Home", "Home"]],
    "ppsspp": [["Up", "Up"], ["Down", "Down"], ["Left", "Left"],
               ["Right", "Right"], ["Triangle", "Triangle"],
               ["Circle", "Circle"], ["Cross", "Cross"],
               ["Square", "Square"], ["L", "L"], ["R", "R"],
               ["Select", "Select"], ["Start", "Start"]],
    "yuzu": [["dup", "Up"], ["ddown", "Down"], ["dleft", "Left"],
             ["dright", "Right"], ["a", "A"], ["b", "B"], ["x", "X"],
             ["y", "Y"], ["l", "L"], ["r", "R"], ["zl", "ZL"], ["zr", "ZR"],
             ["minus", "Minus"], ["plus", "Plus"],
             ["lstick", "Left stick press"], ["rstick", "Right stick press"]],
    "azahar": [["up", "Up"], ["down", "Down"], ["left", "Left"],
               ["right", "Right"], ["a", "A"], ["b", "B"], ["x", "X"],
               ["y", "Y"], ["l", "L"], ["r", "R"], ["zl", "ZL"],
               ["zr", "ZR"], ["select", "Select"], ["start", "Start"]],
    "rmg": [["DpadUp", "Up"], ["DpadDown", "Down"], ["DpadLeft", "Left"],
            ["DpadRight", "Right"], ["A", "A"], ["B", "B"],
            ["ZTrigger", "Z"], ["LeftTrigger", "L"], ["RightTrigger", "R"],
            ["CButtonUp", "C up"], ["CButtonDown", "C down"],
            ["CButtonLeft", "C left"], ["CButtonRight", "C right"],
            ["Start", "Start"]],
    "ymir": [["A", "A"], ["B", "B"], ["C", "C"], ["X", "X"], ["Y", "Y"],
             ["Z", "Z"], ["L", "L"], ["R", "R"], ["Start", "Start"]],
    "desmume": [[n, n] for n in ("Up Down Left Right A B X Y L R Select "
                                 "Start").split()],
    "ares": [["Pad.Up", "Up"], ["Pad.Down", "Down"], ["Pad.Left", "Left"],
             ["Pad.Right", "Right"], ["A..South", "Bottom button"], ["B..East", "Right button"],
             ["X..West", "Left button"], ["Y..North", "Top button"],
             ["L-Bumper", "L"], ["R-Bumper", "R"], ["L-Trigger", "L2"],
             ["R-Trigger", "R2"], ["Select", "Select"], ["Start", "Start"]],
}
MAPS["mgba"] = [[n, n] for n in "A B L R Select Start".split()]
MAPS["retroarch"] = [
    ["b", "Bottom button"], ["a", "Right button"], ["y", "Left button"],
    ["x", "Top button"], ["l", "L"], ["r", "R"], ["l2", "L2"], ["r2", "R2"],
    ["l3", "Left stick press"], ["r3", "Right stick press"],
    ["select", "Select"], ["start", "Start"]]
# RetroArch's own numbers for an Xbox controller (its "xinput" way)
_RA = dict(zip(PHYS, "0 1 3 2 4 5 +4 +5 7 6 8 9 h0up h0down h0left "
               "h0right".split()))
_RA_OWN = {"b": "A", "a": "B", "y": "X", "x": "Y", "l": "LB", "r": "RB",
           "l2": "LT", "r2": "RT", "l3": "LS", "r3": "RS", "select": "Back",
           "start": "Start"}
_MAP_FILE = {"gc": "pad", "wii": "wii", "ppsspp": "pad"}


def _find(table, val):
    return next((p for p, v in table.items() if v == val), None)


class Buttons:
    """One emulator's buttons for player 1, whatever way it writes them."""

    def __init__(self, kind, text):
        self.kind, self.text = kind, text
        self.fmt = FMT.get(kind, "ini")
        self.got = read_all(self.fmt, text)
        self.why = ""
        k, g = kind, self.got
        if k in ("duck", "pcsx2"):
            self.ok = any(v.startswith("XInput-")
                          for (s, _n), v in g.items() if s == "Pad1")
        elif k in ("gc", "wii"):
            self.sec = "GCPad1" if k == "gc" else "Wiimote1"
            self.ok = g.get((self.sec, "Device"), "").startswith("XInput/")
        elif k == "ppsspp":
            self.ok = any(s.endswith("ControlMapping") for s, _n in g)
        elif k in ("yuzu", "azahar"):
            a = g.get(self._qt("a"), "")
            self.ok = "engine:sdl" in a
            self.table = _PAD if "api:controller" in a else _JOY
            self.seed = a.strip('"')
        elif k == "rmg":
            s = RMG_PAD % 0
            self.ok = g.get((s, "DeviceType")) == "3"
        elif k == "ymir":
            self.ok = ("Input.Port1.ControlPad.Binds", "A") in g
        elif k == "ares":
            a = g.get(("VirtualPad1", "A..South"), "").split(";")[0]
            self.seed = a.rsplit("/", 2)[0] if a.count("/") > 2 else ""
            self.ok = bool(self.seed)
        elif k == "desmume":
            self.ok = ("Controls", "A") in g
        elif k == "mgba":
            self.ok = ("gba.input.SDLB", "keyA") in g
        elif k == "retroarch":
            self.ok = g.get(("", "input_joypad_driver")) == "xinput"
        else:
            self.ok = False

    def _qt(self, n):
        for (s, key) in self.got:
            if s == "Controls" and key == "player_0_button_" + n:
                return s, key
            if s == "Controls" and re.match(
                    r"profiles\\1\\button_%s$" % re.escape(n), key):
                return s, key
        return "Controls", "player_0_button_" + n

    def _sdl(self, val):
        """button:1 / axis:2 / hat:up out of an emulator's own line"""
        m = re.search(r"button:(\d+)", val)
        if m:
            return "button:" + m[1]
        m = re.search(r"direction:(up|down|left|right)", val)
        if m and "hat:" in val:
            return "hat:" + m[1]
        m = re.search(r"axis:(\d+)", val)
        return "axis:" + m[1] if m else ""

    def read(self):
        """{console button: physical button or ""}"""
        k, g, out = self.kind, self.got, {}
        for name, _label in MAPS[k]:
            val = ""
            if k in ("duck", "pcsx2"):
                v = g.get(("Pad1", name), "")
                val = _find(_XI, v.split("/", 1)[1]) if v.startswith(
                    "XInput-") and "/" in v else ""
            elif k in ("gc", "wii"):
                v = g.get((self.sec, name), "") or (
                    g.get((self.sec, name + "-Analog"), ""))
                val = _find(_DOL, v)
            elif k == "ppsspp":
                sec = next(s for s, _n in g if s.endswith("ControlMapping"))
                for part in g.get((sec, name), "").split(","):
                    if part.strip().startswith("20-"):
                        val = val or _find(_PPS, part.strip()[3:])
            elif k in ("yuzu", "azahar"):
                val = _find(self.table, self._sdl(g.get(self._qt(name), "")))
            elif k == "rmg":
                s = RMG_PAD % 0
                val = _find({p: r[:1] + r[2:] for p, r in _RMG.items()},
                            tuple(g.get((s, name + e), "").strip('"') for e in
                                  ("_InputType", "_Data", "_ExtraData")))
            elif k == "ymir":
                for m in re.findall(r"'(\w+)@0'", g.get(
                        ("Input.Port1.ControlPad.Binds", name), "")):
                    val = val or _find(_YMI, m)
            elif k == "ares":
                v = g.get(("VirtualPad1", name), "").split(";")[0]
                val = _find(_ARE, v[len(self.seed) + 1:]) if v.startswith(
                    self.seed + "/") else ""
            elif k == "desmume":
                val = _find(_DES, g.get(("Controls", name), ""))
            elif k == "mgba":
                n = g.get(("gba.input.SDLB", "key" + name), "")
                val = _find(_JOY, "button:" + n)
            elif k == "retroarch":
                b, a = (g.get(("", "input_player1_%s_%s" % (name, e)), "nul")
                        for e in ("btn", "axis"))
                val = _find(_RA, a if a != "nul" else b) if (
                    a, b) != ("nul", "nul") else _RA_OWN[name]
            out[name] = val or ""
        return out

    def set(self, name, phys):
        k = self.kind
        if name not in [n for n, _l in MAPS[k]] or phys not in PHYS:
            raise ValueError("That button is not known")

        def go(sec, key, val):
            self.text = put(self.fmt, self.text, sec, key, val)
        if k in ("duck", "pcsx2"):
            slot = next((m[1] for (s, _n), v in self.got.items()
                         if s == "Pad1" for m in
                         [re.match(r"XInput-(\d+)/", v)] if m), "0")
            go("Pad1", name, "XInput-%s/%s" % (slot, _XI[phys]))
        elif k in ("gc", "wii"):
            go(self.sec, name, _DOL[phys])
            if name.startswith("Triggers/"):
                go(self.sec, name + "-Analog", _DOL[phys])
        elif k == "ppsspp":
            sec = next(s for s, _n in self.got if s.endswith("ControlMapping"))
            rest = [p.strip() for p in self.got.get((sec, name), "").split(",")
                    if p.strip() and not p.strip().startswith("20-")]
            go(sec, name, ",".join(rest + ["20-" + _PPS[phys]]))
        elif k in ("yuzu", "azahar"):
            sec, key = self._qt(name)
            what, n = self.table[phys].split(":")
            keep = [p for p in self.seed.split(",") if p and p.split(":")[0]
                    not in ("button", "hat", "direction", "axis", "threshold",
                            "invert", "name")]
            keep += {"button": ["button:" + n],
                     "hat": ["hat:0", "direction:" + n],
                     "axis": ["axis:" + n, "threshold:0.5"] + (
                         ["direction:+"] if k == "azahar" else ["invert:+"])
                     }[what]
            go(sec, key, '"%s"' % ",".join(
                sorted(keep) if k == "azahar" else keep))
            go(sec, key + "\\default", "false")
        elif k == "rmg":
            for end, val in zip(("_InputType", "_Name", "_Data",
                                 "_ExtraData"), _RMG[phys]):
                go(RMG_PAD % 0, name + end, '"%s"' % val)
        elif k == "ymir":
            sec = "Input.Port1.ControlPad.Binds"
            rest = [p for p in re.findall(r"'([^']+)'", self.got.get(
                (sec, name), "")) if not p.endswith("@0")]
            go(sec, name, "[ %s ]" % ", ".join(
                "'%s'" % p for p in rest + [_YMI[phys] + "@0"]))
        elif k == "ares":
            old = self.got.get(("VirtualPad1", name), "").split(";")
            old = (old + [""] * 3)[:3]
            old[0] = self.seed + "/" + _ARE[phys]
            go("VirtualPad1", name, ";".join(old))
        elif k == "desmume":
            if _DES[phys] == "0":
                raise ValueError("DeSmuME cannot use the triggers. "
                                 "Pick another button")
            go("Controls", name, _DES[phys])
        elif k == "mgba":
            what, n = _JOY[phys].split(":")
            if what != "button":
                raise ValueError("mGBA can only use the round buttons, the "
                                 "bumpers, Back, Start and the stick presses")
            for sec in {s for s, key in self.got if key == "keyA" and
                        re.match(r"gba\.input(\.SDLB$|-profile\.)", s)}:
                go(sec, "key" + name, n)
        elif k == "retroarch":
            v = _RA[phys]
            go("", "input_player1_%s_btn" % name, "nul" if v[0] == "+" else v)
            go("", "input_player1_%s_axis" % name, v if v[0] == "+" else "nul")
        self.got = read_all(self.fmt, self.text)


def _map_kinds(kind, files):
    """Which controllers this emulator has: [[id, name, file]]"""
    if kind == "dolphin":
        return [r for r in (
            ["gc", "GameCube controller", files.get("pad")],
            ["wii", "Wii Remote", files.get("wii")]) if r[2]]
    if kind in MAPS:
        return [[kind, "Controller", files.get(_MAP_FILE.get(kind, "main"))]]
    return []


# ---- backups
def _backup(exe, f):
    """Keep the file as it was the first time, and the last ten changes."""
    folder = BACKUPS / re.sub(r"[^\w.-]+", "_", Path(exe).stem) / re.sub(
        r"[^\w.-]+", "_", f.name)
    folder.mkdir(parents=True, exist_ok=True)
    first = folder / ("first" + f.suffix)
    if not first.exists():
        shutil.copy2(f, first)
        (folder / "from.txt").write_text(str(f), "utf-8")
    kept = sorted(folder.glob("2*" + f.suffix))
    shutil.copy2(f, folder / (time.strftime("%Y-%m-%d %H-%M-%S") + f.suffix))
    for old in kept[:-9]:
        old.unlink()


def _write(exe, f, text):
    if f.is_file():
        _backup(exe, f)
    tmp = f.with_name(f.name + ".flexnew")
    tmp.write_bytes(text.encode("utf-8", "surrogateescape"))
    os.replace(tmp, f)


# ---- what the page asks for
def _emus():
    """The emulators the games here use: {path: {name, systems, count}}"""
    out, seen = {}, {}
    for g in (_state.get("library") or {}).get("games", []):
        key = (g.get("system"), str(g.get("path", "")).rsplit(".", 1)[-1],
               g.get("emulator"))
        if key not in seen:
            try:
                name, cmd = emulator_for_game(g)
            except (OSError, ValueError, KeyError):
                name, cmd = None, None
            seen[key] = (name, str(cmd[0])) if cmd else None
        if not seen[key]:
            continue
        name, exe = seen[key]
        row = out.setdefault(exe, {"name": name, "systems": {}, "exe": exe})
        row["systems"][key[0]] = row["systems"].get(key[0], 0) + 1
    return out


def emu_list():
    rows = []
    for exe, r in _emus().items():
        if not Path(exe).is_file():
            continue
        k = emu_kind(exe)
        name = re.sub(r"^RetroArch .*", "RetroArch", r["name"] or "")
        rows.append({"id": exe, "name": name or Path(exe).stem,
                     "systems": sorted(r["systems"],
                                       key=lambda s: -r["systems"][s]),
                     "count": sum(r["systems"].values()),
                     "known": bool(k and k[0] in PROFILES),
                     "buttons": bool(k and _map_kinds(*k))})
    rows.sort(key=lambda r: (not r["known"], -r["count"]))
    return {"ok": True, "emulators": rows}


def _open(exe):
    """Only an emulator the app already uses can be asked about."""
    row = _emus().get(exe)
    if not row:
        raise ValueError("That emulator is not in use here")
    k = emu_kind(exe)
    if not k:
        raise ValueError("Flex Media cannot read this emulator's settings")
    return row, k[0], k[1]


def _texts(files):
    return {n: (_read_ini(f) if f.is_file() else "") for n, f in files.items()}


def _place(sec):
    """gfx:Settings -> (gfx, Settings)"""
    return sec.split(":", 1) if re.match(r"(gfx|qt):", sec) else ("main", sec)


def emu_settings(exe):
    row, kind, files = _open(exe)
    texts, fmt, rows = _texts(files), FMT.get(kind, "ini"), []
    have = {n: {(s, k): (_plain(fmt, v), note) for s, k, v, _a, _b, note
                in _lines(fmt, t)} for n, t in texts.items()
            if n in ("main", "gfx", "qt")}
    for line in PROFILES.get(kind, "").strip().splitlines():
        group, name, sec, key, spec, hint = (line.split("|") + [""] * 6)[:6]
        where, sec = _place(sec)
        if where not in have:
            continue
        val, note = have[where].get((sec, key), (None, ""))
        typ, opts = _choices(kind, spec, exe, files, note)
        if val is None and (spec in ("#", "@crt") or kind in (
                "ares", "xbased", "vita", "xenia", "ymir")):
            continue  # this version does not have it
        if typ == "pick":
            if not opts:
                continue
            hit = next((o[0] for o in opts if val is not None
                        and _same(o[0], val)), None)
            if hit is not None:
                val = hit
            elif val not in (None, ""):
                opts = [[val, "Yours: " + str(val)]] + opts
        elif typ == "bool" and val is not None:
            val = opts[0][0] if val.lower() == opts[0][0].lower() else \
                opts[1][0]
        rows.append({"group": group, "name": name, "at": where, "sec": sec,
                     "key": key, "type": typ, "options": opts, "value": val,
                     "hint": hint})
    every = []
    for where, got in have.items():
        for (sec, key), (val, note) in got.items():
            if _SECRET.search(key) or _SECRET.search(sec) or len(val) > 300 \
                    or key.endswith("\\default") or re.match(
                        r"recent|last ", key, re.I):
                continue
            every.append([where, sec, key, val, note[:300]])
    first = BACKUPS / re.sub(r"[^\w.-]+", "_", Path(exe).stem)
    pads = []
    for pid, label, f in _map_kinds(kind, files):
        try:
            b = Buttons(pid, _read_ini(f)) if f and f.is_file() else None
        except OSError:
            b = None
        ok = bool(b and b.ok)
        pads.append({"id": pid, "name": label, "ok": ok,
                     "buttons": MAPS[pid], "now": b.read() if ok else {}})
    return {"ok": True, "id": exe, "name": row["name"], "kind": kind,
            "rows": rows, "every": every, "pads": pads,
            "open": _busy(Path(exe)), "backup": first.is_dir(),
            "files": [str(f) for f in files.values()]}


def emu_for(game_id):
    """The settings of the emulator that plays this one game."""
    g = next((g for g in (_state.get("library") or {}).get("games", [])
              if str(g.get("id")) == game_id), None)
    name, cmd = emulator_for_game(g) if g else (None, None)
    if not cmd:
        raise ValueError("No emulator plays this game yet")
    try:
        return emu_settings(str(cmd[0]))
    except ValueError as exc:
        return {"ok": False, "error": str(exc), "name": name}


def _close_first(exe, row):
    if _busy(Path(exe)):
        raise ValueError("%s is open. Close it first, or it will write its "
                         "old settings back" % row["name"])


def emu_set(exe, changes):
    """changes: [{at, sec, key, value}]"""
    with _LOCK:
        row, kind, files = _open(exe)
        _close_first(exe, row)
        texts, fmt, touched = _texts(files), FMT.get(kind, "ini"), set()
        for c in changes[:200]:
            at, sec, key, val = (str(c.get(k, "")) for k in
                                 ("at", "sec", "key", "value"))
            if at not in ("main", "gfx", "qt") or at not in texts or \
                    _SECRET.search(key) or _SECRET.search(sec):
                raise ValueError("That setting cannot be changed here")
            known = (sec, key) in read_all(fmt, texts[at]) or any(
                "|%s|%s|" % ((at + ":" if at != "main" else "") + sec, key)
                in line for line in PROFILES.get(kind, "").splitlines())
            if not known:
                raise ValueError("This emulator has no setting called " + key)
            texts[at] = put(fmt, texts[at], sec, key, val)
            if kind in ("azahar", "yuzu") and "\\" not in key:
                texts[at] = put(fmt, texts[at], sec, key + "\\default",
                                "false")
            if kind == "duck" and key == "ShaderName":
                texts[at] = put(fmt, texts[at], "PostProcessing",
                                "StageCount", "1")
            touched.add(at)
        for at in touched:
            _write(exe, files[at], texts[at])
        log("emulator settings: %s %s" % (Path(exe).name, ", ".join(
            str(c.get("key")) for c in changes)[:200]))
    return emu_settings(exe)


def emu_buttons(exe, pad, changes):
    """changes: {console button: physical button}"""
    with _LOCK:
        row, kind, files = _open(exe)
        _close_first(exe, row)
        f = next((f for pid, _n, f in _map_kinds(kind, files) if pid == pad),
                 None)
        if not f or not f.is_file():
            raise ValueError("This controller cannot be set here")
        b = Buttons(pad, _read_ini(f))
        if not b.ok:
            raise ValueError("Set up a controller in %s once first"
                             % row["name"])
        for name, phys in list(changes.items())[:60]:
            b.set(str(name), str(phys))
        _write(exe, f, b.text)
        log("emulator buttons: %s %s" % (Path(exe).name, ", ".join(changes)))
    return emu_settings(exe)


def emu_restore(exe):
    """Put this emulator's files back to how they were before the first
    change made here. What is there now is kept as a backup too."""
    with _LOCK:
        row, _kind, files = _open(exe)
        _close_first(exe, row)
        done = 0
        base = BACKUPS / re.sub(r"[^\w.-]+", "_", Path(exe).stem)
        for f in set(files.values()):
            first = base / re.sub(r"[^\w.-]+", "_", f.name) / (
                "first" + f.suffix)
            if first.is_file():
                _write(exe, f, _read_ini(first))
                done += 1
        if not done:
            raise ValueError("Nothing has been changed here yet")
        log("emulator settings put back: %s" % Path(exe).name)
    return emu_settings(exe)
