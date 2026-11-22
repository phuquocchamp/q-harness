<img src="../../docs/images/icons/q-explain.svg" width="72" alt="" align="right">

# q-explain

> Part of [q-harness](../../README.md), a collection of Claude Code plugins by [**phuquocchamp**](https://github.com/phuquocchamp)

**Explain things in the form that fits.** Some answers read best as short, plain sentences. Some need a diagram, some need a page you can click through, and some need a narrated animation. q-explain gives Claude Code four skills, one per form, and each one sends you to a sibling when another form fits better.

**Version** 0.1.0 · **Author** phuquocchamp · **License** MIT

## What it ships

All four are knowledge skills: Claude loads them from their descriptions, or you can name them (`/q-explain:explain-diagram`).

| Skill | Output | Use it when |
|-------|--------|-------------|
| `ste-writing` | Text written to ASD-STE100 Simplified Technical English rules, soft (default) or strict | "explain in STE", "rewrite this in plain technical English", a runbook, procedure or safety note |
| `explain-diagram` | A static diagram: Mermaid, an inline-SVG Artifact, a local `.html`, or an Excalidraw canvas | "draw this", "show me the architecture", or an answer that would need more than about 3 paragraphs to describe structure |
| `explain-html` | One interactive explainer page with steppers, sliders and toggles: an Artifact, or one self-contained local `.html` file | "make an interactive explainer", "build a page that teaches X" |
| `explain-video` | A 16:9 narrated animation video (`final.mp4` and `captions.srt`), 1-10 minutes | "make a video that explains X", an animated explanation with narration |

## How they route

Each description ends with a "Do NOT use for X (use Y)" line, so a request lands on one skill:

- Static picture → `explain-diagram`. If you need to click, step or change values, it offers `explain-html`.
- Interactive page → `explain-html`. A single static diagram goes back to `explain-diagram`; a data dashboard goes to `dataviz` (if available).
- Narrated landscape video → `explain-video`. A 9:16 vertical reel goes to `code-motion-explainer` (if installed).
- Plain-English rewriting → `ste-writing`. A small typo or grammar fix stays in the main chat.

The other three write their callouts, page prose and narration in soft STE, and point to `q-explain:ste-writing` for the rules.

## Install

```text
/plugin install q-explain@q-harness
```

### Prerequisites

Every external tool is optional. Each skill has a fallback that needs nothing.

- **`ste-writing`**: nothing.
- **`explain-diagram`**: nothing for Mermaid or a local `.html`. Optional: the Artifact tool with the `artifact-diagramming` skill, for a shareable page. Optional: `excalidraw-skill`, for an editable canvas. It runs through `npx`, and the skill asks before the first `npx` command.
- **`explain-html`**: nothing for a local `.html` file. Optional: the Artifact tool for a shareable link, plus `dataviz` for charts.
- **`explain-video`** (macOS-first):
  - `python3` (3.9 or newer), `ffmpeg` and `ffprobe`
  - [Manim Community](https://www.manim.community/) (needs `cairo`, `pango`, `pkg-config`)
  - A TTS engine: macOS `say` (free, offline), or set `ELEVENLABS_API_KEY` in your environment for better voices (`ELEVENLABS_VOICE_ID` and `ELEVENLABS_MODEL_ID` are optional)
  - Optional: MacTeX, only for LaTeX formulas

  The skill asks before each install, and asks separately before MacTeX (about 4 GB). It also waits for you to approve the script before it renders, and checks a low-quality `-ql` preview before the `-qh` final. On Linux or Windows, it works only with the ElevenLabs key.

## Evals

`evals/` holds a `claude plugin eval` suite:

- `trigger`: 4 should-fire cases (one per skill) and 3 near-miss should-not-fire cases between siblings.
- `output`: `output-ste-procedure` (an STE rewrite graded by regexes for wordy phrases, perfect and progressive verbs, sentence length and a vertical list) and `output-diagram-flow` (a multi-party flow explained without asking for a diagram, graded on diagram, labeled arrows and a short notice list).

```bash
claude plugin eval plugins/q-explain --tag trigger --ablation none --runs 5 -j 4 \
  --trust-plugin --model sonnet --judge-model sonnet --threshold 0 --json trigger.json
claude plugin eval plugins/q-explain --tag output --runs 5 -j 3 \
  --trust-plugin --model sonnet --judge-model sonnet --max-cost-usd 3 --threshold 0 --json output.json
node scripts/eval-summary.mjs trigger.json output.json --markdown
```

See [docs/guides/evals.md](../../docs/guides/evals.md) for how to read the results.

## Credits

ASD-STE100 is a specification and trademark of ASD. `ste-writing` summarizes its rules in its own words and does not include the specification or its dictionary. Get the official specification free from [asd-ste100.org](https://www.asd-ste100.org). See [NOTICE](NOTICE).
