#!/usr/bin/env python3
"""Generate narration audio for each scene, measure durations, and time captions.

Usage:
  narrate.py script.json --out audio [--voice Samantha] [--rate 170]
             [--concat-only] [--srt captions.srt]

script.json: [{"id": "01_hook", "text": "..."}, ...]

Engine:
  - ElevenLabs if ELEVENLABS_API_KEY is set (voice id from ELEVENLABS_VOICE_ID,
    default "21m00Tcm4TlvDq8ikWAM"; model from ELEVENLABS_MODEL_ID, default
    "eleven_v4").
  - Otherwise macOS `say` -> ffmpeg -> mp3.

Each scene is spoken one sentence at a time. Every sentence clip is padded with
silence so that it lasts at least 1 second for each 3 words (the caption rule)
plus a short gap. This makes the captions meet the rule with any voice speed.

Outputs: <out>/<id>.mp3, <out>/durations.json (seconds per scene),
<out>/captions.json (sentence timings), <out>/narration.mp3 (concatenated),
and with --srt a caption file. Stdlib only. Needs ffmpeg and ffprobe on PATH.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path

WORDS_PER_SECOND = 3  # caption rule: at least 1 s for each 3 new words
GAP = 0.25            # silence after each sentence, in seconds


def run(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def duration(path: Path) -> float:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration",
         "-of", "default=nw=1:nk=1", str(path)],
        check=True, capture_output=True, text=True).stdout.strip()
    return float(out)


def sentences(text: str) -> list[str]:
    return [p for p in re.split(r"(?<=[.!?])\s+", text.strip()) if p]


def tts_elevenlabs(text: str, dest: Path, key: str):
    voice = os.environ.get("ELEVENLABS_VOICE_ID", "21m00Tcm4TlvDq8ikWAM")
    model = os.environ.get("ELEVENLABS_MODEL_ID", "eleven_v4")
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice}",
        data=json.dumps({"text": text, "model_id": model}).encode(),
        headers={"xi-api-key": key, "Content-Type": "application/json",
                 "Accept": "audio/mpeg"},
        method="POST")
    with urllib.request.urlopen(req, timeout=120) as r:
        dest.write_bytes(r.read())


def tts_say(text: str, dest: Path, voice: str | None, rate: int | None):
    if not shutil.which("say"):
        sys.exit("No TTS engine: set ELEVENLABS_API_KEY, or run on macOS (uses `say`).")
    with tempfile.TemporaryDirectory() as td:
        aiff = Path(td) / "a.aiff"
        cmd = ["say", "-o", str(aiff)]
        if voice:
            cmd += ["-v", voice]
        if rate:
            cmd += ["-r", str(rate)]
        run(cmd + [text])
        run(["ffmpeg", "-y", "-i", str(aiff), "-ar", "44100", "-ac", "1", str(dest)])


def concat_files(files: list[Path], dest: Path, workdir: Path):
    lst = workdir / f"{dest.stem}.concat.txt"
    lst.write_text("".join(f"file '{f.resolve()}'\n" for f in files))
    run(["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", str(lst),
         "-ar", "44100", "-ac", "1", "-c:a", "libmp3lame", "-b:a", "192k", str(dest)])
    lst.unlink()


def narrate_scene(scene, out: Path, tts) -> list[list]:
    """Speak one scene sentence by sentence. Returns [[start, end, text], ...]."""
    segments, clips, t = [], [], 0.0
    with tempfile.TemporaryDirectory() as td:
        td = Path(td)
        for i, part in enumerate(sentences(scene["text"])):
            raw, padded = td / f"{i}.raw.wav", td / f"{i}.wav"
            tts(part, raw)
            spoken = duration(raw)
            target = max(spoken + GAP, len(part.split()) / WORDS_PER_SECOND)
            run(["ffmpeg", "-y", "-i", str(raw), "-ar", "44100", "-ac", "1",
                 "-af", f"apad=whole_dur={target:.3f}", str(padded)])
            segments.append([round(t, 3), round(t + target, 3), part])
            clips.append(padded)
            t += target
        concat_files(clips, out / f"{scene['id']}.mp3", td)
    return segments


def ts(sec: float) -> str:
    ms = int(round(sec * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


def write_srt(ids, durations, captions, dest: Path) -> int:
    """Write an .srt from sentence timings. Returns the number of captions that
    break the caption rule (expected 0)."""
    lines, n, t0, too_fast = [], 0, 0.0, 0
    for sid in ids:
        for start, end, text in captions[sid]:
            words = len(text.split())
            if end - start < words / WORDS_PER_SECOND - 0.01:
                too_fast += 1
                print(f"WARN {sid}: {words} words in {end - start:.1f}s: \"{text[:40]}\"")
            n += 1
            end_abs = t0 + min(end, durations[sid])  # no overlap with the next scene
            lines.append(f"{n}\n{ts(t0 + start)} --> {ts(end_abs)}\n{text}\n")
        t0 += durations[sid]
    dest.write_text("\n".join(lines))
    return too_fast


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("script")
    ap.add_argument("--out", default="audio")
    ap.add_argument("--voice", default=None, help="macOS say voice, e.g. Samantha")
    ap.add_argument("--rate", type=int, default=None, help="macOS say words per minute")
    ap.add_argument("--concat-only", action="store_true")
    ap.add_argument("--srt", default=None, help="write captions to this .srt file")
    a = ap.parse_args()

    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            sys.exit(f"{tool} not found on PATH")

    scenes = json.loads(Path(a.script).read_text())
    out = Path(a.out)
    out.mkdir(parents=True, exist_ok=True)
    ids = [s["id"] for s in scenes]

    if not a.concat_only:
        key = os.environ.get("ELEVENLABS_API_KEY")
        if key:
            print("engine: elevenlabs")
            tts = lambda text, dest: tts_elevenlabs(text, dest, key)  # noqa: E731
        else:
            print("engine: say")
            tts = lambda text, dest: tts_say(text, dest, a.voice, a.rate)  # noqa: E731
        durations, captions = {}, {}
        for s in scenes:
            captions[s["id"]] = narrate_scene(s, out, tts)
            durations[s["id"]] = round(duration(out / f"{s['id']}.mp3"), 3)
            print(f"  {s['id']}: {durations[s['id']]}s")
        (out / "durations.json").write_text(json.dumps(durations, indent=2))
        (out / "captions.json").write_text(json.dumps(captions, indent=2))

    concat_files([out / f"{i}.mp3" for i in ids], out / "narration.mp3", out)
    if a.srt:
        durations = json.loads((out / "durations.json").read_text())
        captions = json.loads((out / "captions.json").read_text())
        bad = write_srt(ids, durations, captions, Path(a.srt))
        print(f"captions -> {a.srt}" + (f" ({bad} too fast)" if bad else ""))
    print(f"total: {round(duration(out / 'narration.mp3'), 2)}s -> {out / 'narration.mp3'}")


if __name__ == "__main__":
    main()
