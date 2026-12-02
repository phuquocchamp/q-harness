---
name: explain-video
description: 'Use when the user says "explainer video", "animated explanation with narration", "make a video that explains X", "math animation video", "narrated animation", "Manim video", or wants a long-form (1-10 min) 16:9 landscape teaching video on a technical or math topic. Makes a narrated explainer in a math-animation style (dark background, geometric shapes that build up step by step, calm voice-over) with a Python animation library and text-to-speech. Asks before any install and gets script approval before render. Do NOT use for 9:16 vertical short reels (use code-motion-explainer if installed), for an interactive page (use q-explain:explain-html), for a static diagram (use q-explain:explain-diagram), or for plain-English rewriting (use q-explain:ste-writing).'
---

# Explain with a narrated animation video

Style: dark background, smooth geometric animation, math and diagrams that build up step by step, calm voice-over. One idea in each scene. The motion IS the explanation.

**macOS-first.** The default voice is macOS `say`. On Linux or Windows the pipeline works only with an ElevenLabs key (see Step 2). Tell the user this at the start if they are not on macOS.

## Requirements

| Need | Check | Notes |
|---|---|---|
| python3 | `python3 --version` | 3.9 or newer |
| ffmpeg and ffprobe | `which ffmpeg ffprobe` | `brew install ffmpeg` |
| Manim Community | `python3 -c "import manim"` (or in `.venv`) | Needs cairo, pango, pkg-config |
| A TTS engine | macOS `say`, or `ELEVENLABS_API_KEY` in the environment | `say` is free and offline; the key gives better voices |
| LaTeX (optional) | `which latex` | Only for `MathTex`. Without it, use `Text` |

The bundled files are in this skill's folder:
- `${CLAUDE_SKILL_DIR}/scripts/narrate.py`: TTS for each sentence, scene durations, caption timings, concatenated narration, and an .srt file.
- `${CLAUDE_SKILL_DIR}/templates/scene_template.py`: a Manim scene that pads each scene to its audio length.

## Pipeline

```
script.json ──► narrate.py ──► audio/<id>.mp3 + durations.json
                                       │
scene.py (Manim, reads durations) ──► video (silent, 1920x1080)
                                       │
               ffmpeg mux ─────────────► final.mp4 (+ captions.srt)
```

Work in a project folder: the user's chosen folder, or the scratchpad directory.

## Gates (do not skip)

1. **Ask before any install.** Say what you will install and why, then wait for a yes.
2. **Ask separately for MacTeX.** It is large (about 4 GB). A yes to Manim is not a yes to MacTeX.
3. **Script approval before render.** Show the user `script.json` and wait for an OK. Text is cheap to change; renders are slow.
4. **Preview before final.** Render with `-ql` first and check it. Render `-qh` only after the preview is correct.

## Step 0: Preflight

```bash
python3 --version; which ffmpeg ffprobe say; python3 -c "import manim" 2>&1; echo "ELEVENLABS=${ELEVENLABS_API_KEY:+set}"
```

If something is missing, tell the user what you will install and ASK first (gate 1):
```bash
brew install ffmpeg cairo pango pkg-config        # system libs
python3 -m venv .venv && .venv/bin/pip install manim
```
Optional LaTeX (gate 2, separate question): `brew install --cask mactex-no-gui`.

## Step 1: Write the script

Create `script.json`: a list of scenes. Each scene has an `id` and the narration `text`.

```json
[
  {"id": "01_hook", "text": "Why does a hash map find a key so fast? ..."},
  {"id": "02_buckets", "text": "..."}
]
```

Rules:
- 4-10 scenes. 15-60 seconds of speech in each scene (about 150 words per minute).
- Start with a question (the hook). End with a one-line recap.
- Narration in soft STE: short sentences, active voice. TTS reads short sentences better. See `q-explain:ste-writing`.
- Ground the content. Read the code or docs first. No invented facts.
- Show the script to the user and get an OK (gate 3).

## Step 2: Narrate

```bash
python3 "${CLAUDE_SKILL_DIR}/scripts/narrate.py" script.json --out audio
```
- If `ELEVENLABS_API_KEY` is set in the environment, the script uses ElevenLabs with the `eleven_v4` model by default (`ELEVENLABS_VOICE_ID` and `ELEVENLABS_MODEL_ID` are optional; set `ELEVENLABS_MODEL_ID` only to override the model). Never put a key in a file or on a command line.
- Otherwise it uses macOS `say` (free, offline, robotic). `--voice Samantha` picks a voice (`say -v '?'` lists them); `--rate` sets words per minute.
- It speaks one sentence at a time and pads each sentence with silence, so that it lasts at least 1 second for each 3 words. This keeps the captions readable with any voice speed.
- Output: `audio/<id>.mp3`, `audio/durations.json` (seconds per scene, measured with ffprobe), and `audio/captions.json` (sentence timings).

## Step 3: Animate

```bash
cp "${CLAUDE_SKILL_DIR}/templates/scene_template.py" scene.py
```
Write one `scene_<id>` method for each scene id. The template reads `audio/durations.json` and pads each scene to its audio length, so sync never depends on guessed times.

Preview first (gate 4), then the final:
```bash
.venv/bin/manim -ql scene.py Explainer      # preview, fast
.venv/bin/manim -qh scene.py Explainer      # 1080p final
```

Look:
- Background `#0f0f0f`. Palette: blue `#58C4DD`, yellow `#FFFF00`, teal `#5CD0B3`, red `#FC6255`.
- Use `Create`, `Write`, `Transform`, `ReplacementTransform`, `Indicate`, `FadeIn`, `FadeOut`.
- Build up: add one element at a time. Transform old shapes into new ones instead of a cut.
- Keep text on screen short. The voice carries the words; the screen carries the shapes.

## Step 4: Mux and captions

```bash
python3 "${CLAUDE_SKILL_DIR}/scripts/narrate.py" script.json --out audio --concat-only --srt captions.srt
ffmpeg -y -i media/videos/scene/1080p60/Explainer.mp4 -i audio/narration.mp3 \
  -c:v copy -c:a aac -shortest final.mp4
```
`--srt` writes one caption for each sentence from `audio/captions.json`, and prints a `WARN` line for each caption that breaks the caption rule below. To burn captions into the video, add `-vf subtitles=captions.srt` and drop `-c:v copy` (needs a re-encode).

## Step 5: Check and deliver (acceptance)

- Audio and visuals are in sync at each scene start.
- No text goes off the frame.
- **Caption rule:** each caption stays on screen for at least 1 second for each 3 new words. `narrate.py --srt` must print no `WARN` lines. If it does, `audio/captions.json` was edited or is stale: narrate again.
- `ffprobe final.mp4` shows one video and one audio stream and the expected length.
- Give the user the absolute path of `final.mp4` (and `captions.srt`).
