"""Playing video: looking inside files, converting, subtitles."""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
from pathlib import Path

from . import core
from .core import (
    APP_DIR, PROBE_PATH, RESOURCE_DIR, _probe_lock, _state, log, write_whole,
)
from .library import write_status

# parts that load after this one; flexmedia/__init__.py hands these over
LATER = {
    "archive": ("ia_stream_url"),
}

# ---------------------------------------------------------------- posters
def find_ffmpeg():
    exe = "ffmpeg.exe" if os.name == "nt" else "ffmpeg"
    for cand in (RESOURCE_DIR / exe, RESOURCE_DIR / "bin" / exe,
                 APP_DIR / exe, APP_DIR / "bin" / exe):
        if cand.exists():
            return str(cand)
    return shutil.which("ffmpeg")


# ---------------------------------------------------------------- probing
def load_probe_cache():
    try:
        if PROBE_PATH.exists():
            data = json.loads(PROBE_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                core._probe = data
    except Exception as exc:
        log("probe cache load failed: %r" % exc)
    log("probe cache entries=%d" % len(core._probe))


def save_probe_cache():
    try:
        with _probe_lock:
            snapshot = dict(core._probe)
        write_whole(PROBE_PATH, json.dumps(snapshot))
    except Exception as exc:
        log("probe cache save failed: %r" % exc)


def ffprobe_path():
    ffmpeg = _state.get("ffmpeg")
    if not ffmpeg:
        return None
    cand = Path(ffmpeg).with_name("ffprobe.exe" if os.name == "nt" else "ffprobe")
    if cand.exists():
        return str(cand)
    return shutil.which("ffprobe")


_probe_new = [0]


def probe_one(path, ffprobe):
    try:
        st = Path(path).stat()
    except Exception:
        return
    key = str(path).lower()
    with _probe_lock:
        cached = core._probe.get(key)
    if cached and cached.get("size") == st.st_size \
            and cached.get("mtime") == int(st.st_mtime) \
            and ("audio" in cached or cached.get("error")):
        return      # older notes had no languages: those are read once more
    try:
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        out = subprocess.run(
            [ffprobe, "-v", "error", "-show_entries",
             "format=duration:stream=index,codec_type,codec_name,pix_fmt"
             ":stream_tags=language,title:stream_disposition=default,forced",
             "-of", "json", str(path)],
            timeout=30, creationflags=flags,
            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
        data = json.loads(out.stdout or b"{}")
        duration = float((data.get("format") or {}).get("duration") or 0)
        vcodec = acodec = None
        pix_fmt = ""
        audio, subtitles = [], []
        for stream in data.get("streams") or []:
            tags = stream.get("tags") or {}
            disp = stream.get("disposition") or {}
            label_bits = [tags.get("language"), tags.get("title"),
                          stream.get("codec_name")]
            track = {"index": stream.get("index"),
                     "codec": stream.get("codec_name"),
                     "language": tags.get("language") or "",
                     "title": tags.get("title") or "",
                     "label": " · ".join(b for b in label_bits if b),
                     "default": bool(disp.get("default")),
                     "forced": bool(disp.get("forced"))}
            if stream.get("codec_type") == "video" and not vcodec:
                vcodec = stream.get("codec_name")
                pix_fmt = stream.get("pix_fmt") or ""
            elif stream.get("codec_type") == "audio":
                if not acodec:
                    acodec = stream.get("codec_name")
                audio.append(track)
            elif stream.get("codec_type") == "subtitle":
                track["text"] = stream.get("codec_name") in (
                    "subrip", "ass", "ssa", "mov_text", "webvtt", "text")
                subtitles.append(track)
        entry = {"duration": duration, "vcodec": vcodec, "acodec": acodec,
                 "pix_fmt": pix_fmt,
                 "audio": audio, "subtitles": subtitles,
                 "size": st.st_size, "mtime": int(st.st_mtime)}
    except Exception as exc:
        entry = {"duration": 0, "vcodec": None, "acodec": None,
                 "size": st.st_size, "mtime": int(st.st_mtime),
                 "error": str(exc)[:120]}
    with _probe_lock:
        core._probe[key] = entry
        _probe_new[0] += 1


def probe_library():
    """Background ffprobe pass so the TV schedule uses real runtimes
    and streaming knows each file's codecs. Cached in probe.json."""
    ffprobe = ffprobe_path()
    lib = _state.get("library")
    if not ffprobe or not lib:
        log("probing skipped ffprobe=%s library=%s" % (ffprobe, bool(lib)))
        return
    # Round-robin across shows so every channel gets real durations
    # early instead of one huge show hogging the queue.
    queues = [[e["path"] for e in s.get("episodes", [])]
              for s in lib.get("shows", [])]
    queues.append([m["path"] for m in lib.get("movies", [])])
    paths = []
    while any(queues):
        for q in queues:
            if q:
                paths.append(q.pop(0))
    _state["probe_total"] = len(paths)
    _state["probed"] = 0
    log("probing %d videos with %s" % (len(paths), ffprobe))
    index = [0]
    index_lock = threading.Lock()

    def worker():
        while True:
            with index_lock:
                i = index[0]
                index[0] += 1
            if i >= len(paths):
                return
            probe_one(paths[i], ffprobe)
            _state["probed"] += 1
            if _state["probed"] % 200 == 0 and _probe_new[0]:
                _probe_new[0] = 0
                save_probe_cache()
                write_status()

    threads = [threading.Thread(target=worker, daemon=True)
               for _ in range(6)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    if _probe_new[0]:
        _probe_new[0] = 0
        save_probe_cache()
    write_status()
    log("probing done %d/%d" % (_state["probed"], _state["probe_total"]))


def media_info(path):
    with _probe_lock:
        return dict(core._probe.get(str(path).lower()) or {})


# ---------------------------------------------------------------- streaming
PROGRESS_PATH = APP_DIR / "progress.json"
SUBTITLE_DIR = APP_DIR / "subtitles"
_progress = None
_progress_lock = threading.Lock()
_nvenc = None

def load_progress():
    global _progress
    if _progress is None:
        try:
            _progress = json.loads(PROGRESS_PATH.read_text(encoding="utf-8"))
            if not isinstance(_progress, dict):
                _progress = {}
        except Exception:
            _progress = {}
    return _progress

def save_progress_entry(path, entry):
    with _progress_lock:
        prog = load_progress()
        dur = entry.get("duration") or 0
        finished = dur and entry.get("t", 0) > max(dur - 20, dur * 0.96)
        if entry.get("t", 0) < 5 or finished:
            prog.pop(str(path).lower(), None)
        else:
            prog[str(path).lower()] = dict(entry, updated=int(time.time()))
        try:
            write_whole(PROGRESS_PATH, json.dumps(prog, indent=1))
        except Exception:
            pass
    return load_progress()

def media_info_detailed(path):
    """Probe one file now if the cached probe has no track list."""
    info = media_info(path)
    if "audio" not in info:
        ffprobe = ffprobe_path()
        if ffprobe:
            with _probe_lock:
                core._probe.pop(str(path).lower(), None)
            probe_one(path, ffprobe)
            save_probe_cache()
            info = media_info(path)
    return info

# what the window plays by itself, without converting
DIRECT_FILES = {".mp4": "video/mp4", ".m4v": "video/mp4",
                ".webm": "video/webm", ".mkv": "video/x-matroska"}
DIRECT_VIDEO = ("h264", "vp8", "vp9")
DIRECT_AUDIO = ("aac", "mp3", "opus", "vorbis", "flac")


def plays_directly(path, audio_index=None, far=False):
    """Can the window play this file just as it is? Then the picture and the
    sound come from one file with its own clock and can't drift apart, and
    the PC has nothing to convert. Everything else goes to stream_command.
    audio_index: the track that is wanted; the window only ever plays the
    first one. far: a phone or FireStick, which knows fewer kinds of files."""
    ext = Path(path).suffix.lower()
    if ext not in DIRECT_FILES or far and ext == ".mkv":
        return False
    info = media_info_detailed(path)
    if "pix_fmt" not in info:       # noted before this was asked: look again
        ffprobe = ffprobe_path()
        if not ffprobe:
            return False
        with _probe_lock:
            core._probe.pop(str(path).lower(), None)
        probe_one(path, ffprobe)
        save_probe_cache()
        info = media_info(path)
    if info.get("vcodec") not in DIRECT_VIDEO \
            or info.get("pix_fmt") not in ("yuv420p", "yuvj420p"):
        return False
    audio = info.get("audio") or []
    if audio:
        first = audio[0]
        if first.get("codec") not in DIRECT_AUDIO:
            return False
        if audio_index is not None and first.get("index") != int(audio_index):
            return False
        if any(a.get("default") for a in audio) and not first.get("default"):
            return False
    if far:
        try:
            rate = os.path.getsize(path) * 8 / (info.get("duration") or 1)
        except OSError:
            return False
        return rate < 20000000
    return True


def detect_nvenc():
    global _nvenc
    if _nvenc is None:
        _nvenc = False
        ffmpeg = _state.get("ffmpeg")
        if ffmpeg:
            try:
                flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
                out = subprocess.run([ffmpeg, "-hide_banner", "-encoders"],
                                     timeout=15, creationflags=flags,
                                     stdout=subprocess.PIPE,
                                     stderr=subprocess.DEVNULL)
                _nvenc = b"h264_nvenc" in (out.stdout or b"")
            except Exception:
                _nvenc = False
        log("nvenc h264 encoder: %s" % _nvenc)
    return _nvenc

def stream_command(path, offset, transcode, audio_index=None, soft=False,
                   preview=False):
    """ffmpeg pipe -> fragmented MP4 the WebView2 player can play.
    H.264 is stream-copied (just remuxed); HEVC/VP9/AV1 and friends
    are transcoded (NVENC when present) because WebView2 stutters or
    shows black on copied HEVC. Audio track is selectable."""
    ffmpeg = _state.get("ffmpeg")
    if not ffmpeg:
        return None
    info = media_info(path)
    # Sync: keep the file's own PTS (genpts/edit-lists shifted anime
    # audio against video). igndts trusts PTS; mux delay/preload 0.
    cmd = [ffmpeg, "-hide_banner", "-loglevel", "error",
           "-fflags", "+igndts"]
    if offset and offset > 1:
        cmd += ["-ss", "%.1f" % offset]
    if ia_stream_url(path):     # over the internet: ride out hiccups
        # The Archive sometimes leaves a connection hanging: try again soon.
        cmd += ["-reconnect", "1", "-reconnect_streamed", "1",
                "-reconnect_on_network_error", "1",
                "-reconnect_delay_max", "2", "-rw_timeout", "12000000"]
    cmd += ["-i", str(path), "-map", "0:v:0"]
    if preview:
        pass  # hover preview is muted: no audio track at all
    elif audio_index is not None:
        cmd += ["-map", "0:%d?" % int(audio_index)]
    else:
        cmd += ["-map", "0:a:0?"]
    if preview:
        # Small, cheap hover preview instead of a full-size transcode
        # (repeated hovers were spawning full 1080p NVENC sessions).
        cmd += ["-an", "-c:v", "libx264", "-preset", "veryfast",
                "-crf", "22" if preview == 2 else "28", "-vf",
                "scale='min(%d,iw)':-2" % (1600 if preview == 2 else 720),
                "-pix_fmt", "yuv420p", "-max_muxing_queue_size", "4096",
                "-avoid_negative_ts", "make_zero", "-muxpreload", "0",
                "-muxdelay", "0", "-use_editlist", "0", "-f", "mp4",
                "-movflags", "frag_keyframe+empty_moov+default_base_moof",
                "-frag_duration", "500000", "pipe:1"]
        return cmd
    # Always re-encode video: stream-copy + input seeking starts video
    # at the keyframe before the offset while audio starts exactly at
    # the offset, so Live TV/resume audio was seconds out of sync.
    # Transcoding makes the seek frame-accurate for both streams.
    need_transcode = True
    if need_transcode:
        if detect_nvenc() and not soft:
            cmd += ["-c:v", "h264_nvenc", "-preset", "p4",
                    "-cq", "19", "-b:v", "0", "-fps_mode", "passthrough",
                    # 4K files stay 4K when the graphics card does the work
                    "-vf", "scale='min(3840,iw)':-2",
                    "-pix_fmt", "yuv420p"]
        else:
            cmd += ["-c:v", "libx264", "-preset", "veryfast",
                    "-crf", "21", "-fps_mode", "passthrough",
                    "-vf", "scale='min(1920,iw)':-2",
                    "-pix_fmt", "yuv420p"]
    else:
        cmd += ["-c:v", "copy"]
    audio_codec = info.get("acodec")
    if audio_index is not None:
        for track in info.get("audio") or []:
            if track.get("index") == int(audio_index):
                audio_codec = track.get("codec")
    # Never stream-copy audio: copied AAC priming/edit-list offsets
    # drifted against copied video. Re-encode anchored to PTS zero
    # with async resampling so lips and voices stay locked.
    cmd += ["-af", "aresample=async=1000",
            "-c:a", "aac", "-b:a", "192k", "-ac", "2"]
    cmd += ["-max_muxing_queue_size", "4096",
            "-avoid_negative_ts", "make_zero", "-muxpreload", "0",
            "-muxdelay", "0", "-use_editlist", "0",
            "-max_interleave_delta", "0", "-f", "mp4",
            "-movflags", "frag_keyframe+empty_moov+default_base_moof",
            "-frag_duration", "500000", "pipe:1"]
    return cmd

def subtitle_vtt(path, stream_index):
    """Extract a text subtitle track to cached WebVTT."""
    ffmpeg = _state.get("ffmpeg")
    if not ffmpeg:
        return None
    key = hashlib.sha1(("%s|%s" % (str(path).lower(), stream_index))
                       .encode("utf-8", "ignore")).hexdigest()[:20]
    out = SUBTITLE_DIR / (key + ".vtt")
    if out.exists() and out.stat().st_size > 50:
        return out
    SUBTITLE_DIR.mkdir(parents=True, exist_ok=True)
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    try:
        subprocess.run([ffmpeg, "-hide_banner", "-loglevel", "error",
                        "-i", str(path), "-map", "0:%d" % int(stream_index),
                        "-c:s", "webvtt", "-f", "webvtt", str(out)],
                       timeout=120, creationflags=flags,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception as exc:
        log("subtitle extract failed %s: %r" % (path, exc))
        return None
    return out if out.exists() and out.stat().st_size > 50 else None


SUBTITLE_EXTS = {".srt", ".ass", ".ssa", ".vtt", ".sub"}
HI_RE = re.compile(r"\b(sdh|hi|cc)\b|hearing|deaf|closed.?caption", re.I)

def sidecar_subtitles(path):
    """Subtitle files sitting next to the video (same name, .srt etc)."""
    p = Path(path)
    out = []
    try:
        siblings = list(p.parent.iterdir())
    except Exception:
        return out
    for f in sorted(siblings, key=lambda x: x.name.lower()):
        if not f.is_file() or f.suffix.lower() not in SUBTITLE_EXTS:
            continue
        if not f.name.lower().startswith(p.stem.lower()):
            continue
        rest = f.name[len(p.stem):-len(f.suffix)].strip(" .-_")
        bits = [b for b in re.split(r"[ .-_]+", rest) if b]
        hi = bool(HI_RE.search(rest))
        forced = "forced" in rest.lower()
        lang = bits[0] if bits and len(bits[0]) <= 3 else ""
        label = "Sidecar · " + f.suffix[1:].upper()
        if lang:
            label = lang + " · " + label
        if rest and not lang:
            label += " · " + rest
        out.append({"path": str(f), "label": label, "hi": hi,
                    "forced": forced})
    return out

def subtitle_sidecar_vtt(sidecar_path):
    ffmpeg = _state.get("ffmpeg")
    src = Path(sidecar_path)
    if src.suffix.lower() == ".vtt":
        return src if src.exists() else None
    if not ffmpeg:
        return None
    key = hashlib.sha1(("side|%s" % str(src).lower())
                       .encode("utf-8", "ignore")).hexdigest()[:20]
    out = SUBTITLE_DIR / (key + ".vtt")
    if out.exists() and out.stat().st_size > 50:
        return out
    SUBTITLE_DIR.mkdir(parents=True, exist_ok=True)
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    try:
        subprocess.run([ffmpeg, "-hide_banner", "-loglevel", "error",
                        "-i", str(src), "-c:s", "webvtt", "-f", "webvtt",
                        str(out)], timeout=60, creationflags=flags,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception as exc:
        log("sidecar subtitle convert failed %s: %r" % (src, exc))
        return None
    return out if out.exists() and out.stat().st_size > 50 else None



# ------------------------------------------------ generated subtitles
# Local Whisper (faster-whisper) for files with no subtitle track.
# First use installs faster-whisper into a private venv under the app
# folder and downloads the "small" model; progress is reported so the
# player can show it. GPU (CUDA float16) when usable, else CPU int8.
GEN_SUB_DIR = SUBTITLE_DIR / "generated"
WHISPER_ENV = APP_DIR / "whisper-env"
WHISPER_MODEL = "small"
_gen_jobs = {}
_gen_lock = threading.Lock()

def generated_subtitle_path(path):
    key = hashlib.sha1(("gen|%s" % str(path).lower())
                       .encode("utf-8", "ignore")).hexdigest()[:20]
    return GEN_SUB_DIR / (key + ".vtt")

def generated_subtitle_ready(path):
    out = generated_subtitle_path(path)
    return out if out.exists() and out.stat().st_size > 50 else None

def _gen_set(path, **kw):
    with _gen_lock:
        job = _gen_jobs.setdefault(str(path).lower(), {})
        job.update(kw)
        job["updated"] = int(time.time())
    return job

def gen_job_status(path):
    ready = generated_subtitle_ready(path)
    with _gen_lock:
        job = dict(_gen_jobs.get(str(path).lower()) or {})
    if ready and job.get("state") != "running":
        return {"state": "ready", "progress": 100,
                "stage": "Generated subtitles ready"}
    if not job:
        return {"state": "ready" if ready else "none",
                "progress": 100 if ready else 0, "stage": ""}
    return job

def _whisper_python():
    cand = WHISPER_ENV / "Scripts" / "python.exe"
    return cand if cand.exists() else None

def _ensure_whisper(job_path):
    """Install faster-whisper into APP_DIR/whisper-env if needed."""
    py = _whisper_python()
    flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    if py:
        try:
            r = subprocess.run([str(py), "-c", "import faster_whisper"],
                               timeout=60, creationflags=flags,
                               stdout=subprocess.DEVNULL,
                               stderr=subprocess.DEVNULL)
            if r.returncode == 0:
                return py
        except Exception:
            pass
    _gen_set(job_path, state="running", progress=2,
             stage="Setting up local Whisper (first time only)…")
    base_py = Path(sys.executable)
    # pythonw has no console; venv creation wants python.exe beside it.
    if base_py.name.lower() == "pythonw.exe":
        alt = base_py.with_name("python.exe")
        if alt.exists():
            base_py = alt
    subprocess.run([str(base_py), "-m", "venv", str(WHISPER_ENV)],
                   timeout=600, creationflags=flags,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    py = _whisper_python()
    if not py:
        raise RuntimeError("could not create Whisper environment")
    _gen_set(job_path, progress=5,
             stage="Downloading Whisper engine (first time only)…")
    r = subprocess.run([str(py), "-m", "pip", "install", "--quiet",
                        "--disable-pip-version-check", "faster-whisper"],
                       timeout=1800, creationflags=flags,
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if r.returncode != 0:
        raise RuntimeError("Whisper install failed (pip exit %d)"
                           % r.returncode)
    return py

_WHISPER_RUNNER = r"""
import json, sys
wav, out_vtt, duration = sys.argv[1], sys.argv[2], float(sys.argv[3] or 0)
def ts(t):
    h=int(t//3600); m=int((t%3600)//60); s=t%60
    return "%02d:%02d:%06.3f" % (h,m,s)
from faster_whisper import WhisperModel
model=None; used=""
for device, compute in (("cuda","float16"), ("cpu","int8")):
    try:
        model = WhisperModel("small", device=device,
                             compute_type=compute)
        used = device; break
    except Exception as e:
        print(json.dumps({"stage":"%s unavailable (%s), trying next"
                          % (device, type(e).__name__)}), flush=True)
if model is None:
    print(json.dumps({"error":"Whisper model failed to load"}), flush=True)
    sys.exit(2)
print(json.dumps({"stage":"Transcribing on %s…" % used,
                  "progress":12}), flush=True)
segments, info = model.transcribe(wav, beam_size=5, vad_filter=True,
                                  language="en")
segments = list(segments)
if not any((seg.text or "").strip() for seg in segments):
    print(json.dumps({"stage":"Retrying without voice filter…"}), flush=True)
    segments, info = model.transcribe(wav, beam_size=5, vad_filter=False,
                                      language="en")
    segments = list(segments)
lines=["WEBVTT",""]
count=0
for seg in segments:
    text=(seg.text or "").strip()
    if not text:
        continue
    lines += ["%s --> %s" % (ts(seg.start), ts(max(seg.end, seg.start+0.4))),
              text, ""]
    count+=1
    if duration>0:
        pct=min(97, 12+int(85*seg.end/duration))
        print(json.dumps({"progress":pct}), flush=True)
open(out_vtt,"w",encoding="utf-8").write("\n".join(lines))
print(json.dumps({"done":True,"cues":count,"device":used,
                  "language":getattr(info,"language","")}), flush=True)
"""

def _run_generate_subtitles(path):
    try:
        ffmpeg = _state.get("ffmpeg")
        if not ffmpeg:
            raise RuntimeError("ffmpeg not found")
        info = media_info_detailed(path)
        duration = float(info.get("duration") or 0)
        py = _ensure_whisper(path)
        GEN_SUB_DIR.mkdir(parents=True, exist_ok=True)
        out = generated_subtitle_path(path)
        wav = GEN_SUB_DIR / (out.stem + ".wav")
        runner = GEN_SUB_DIR / "whisper_runner.py"
        runner.write_text(_WHISPER_RUNNER, encoding="utf-8")
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
        _gen_set(path, state="running", progress=8,
                 stage="Extracting audio…")
        r = subprocess.run([ffmpeg, "-hide_banner", "-loglevel", "error",
                            "-y", "-i", str(path), "-vn", "-map", "0:a:0",
                            "-af", "loudnorm=I=-16:TP=-1.5:LRA=11",
                            "-ac", "1", "-ar", "16000", str(wav)],
                           timeout=3600, creationflags=flags,
                           stdout=subprocess.DEVNULL,
                           stderr=subprocess.DEVNULL)
        if r.returncode != 0 or not wav.exists():
            raise RuntimeError("audio extraction failed")
        _gen_set(path, progress=10,
                 stage="Loading Whisper model (first run downloads it)…")
        proc = subprocess.Popen(
            [str(py), str(runner), str(wav), str(out), str(duration)],
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
            creationflags=flags, text=True, encoding="utf-8",
            errors="replace")
        done = False
        for line in proc.stdout:
            line = line.strip()
            if not line.startswith("{"):
                continue
            try:
                msg = json.loads(line)
            except Exception:
                continue
            if msg.get("error"):
                raise RuntimeError(msg["error"])
            if msg.get("done"):
                done = True
                _gen_set(path, cues=msg.get("cues"),
                         device=msg.get("device"),
                         language=msg.get("language"))
            kw = {}
            if "progress" in msg:
                kw["progress"] = msg["progress"]
            if msg.get("stage"):
                kw["stage"] = msg["stage"]
            if kw:
                _gen_set(path, state="running", **kw)
        proc.wait(timeout=60)
        try:
            wav.unlink()
        except Exception:
            pass
        if not done or not generated_subtitle_ready(path):
            raise RuntimeError("transcription produced no subtitles")
        _gen_set(path, state="ready", progress=100,
                 stage="Generated subtitles ready")
        log("generated subtitles ready: %s" % path)
    except Exception as exc:
        log("generate subtitles failed %s: %r" % (path, exc))
        _gen_set(path, state="error", stage=str(exc)[:300])

def start_generate_subtitles(path):
    if generated_subtitle_ready(path):
        return gen_job_status(path)
    with _gen_lock:
        job = _gen_jobs.get(str(path).lower()) or {}
        if job.get("state") == "running":
            return dict(job)
    _gen_set(path, state="running", progress=1, stage="Starting…")
    threading.Thread(target=_run_generate_subtitles, args=(path,),
                     daemon=True).start()
    return gen_job_status(path)
