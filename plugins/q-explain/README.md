<img src="../../docs/images/icons/q-explain.svg" width="72" alt="" align="right">

# q-explain

**Explain things in the form that fits.** Four skills, one per form. Each sends you to a sibling when another form fits better.

**Version** 0.1.0 · Part of [q-harness](../../README.md) · [Full reference](docs/reference.md)

## Skills

| Skill | Output | Ask for it with |
|-------|--------|-----------------|
| `ste-writing` | Plain, controlled English (ASD-STE100) | "explain in STE", "rewrite in plain English", a runbook |
| `explain-diagram` | Mermaid, SVG or Excalidraw diagram | "draw this", "show me the architecture" |
| `explain-html` | An interactive page with steppers and sliders | "make an interactive explainer" |
| `explain-video` | A narrated 16:9 animation (1-10 min) | "make a video that explains X" |

Claude picks the skill from your words, or you name it: `/q-explain:explain-diagram`.

## Install

```text
/plugin install q-explain@q-harness
```

Every external tool is optional; each skill falls back to local output. Only `explain-video` needs setup (macOS-first): `python3`, `ffmpeg`, [Manim](https://www.manim.community/) and a voice (`say`, or `ELEVENLABS_API_KEY`). The skill asks before each install and before it renders.

## Evals and credits

`evals/` holds trigger and output suites; see [Evals](../../docs/guides/evals.md). ASD-STE100 is a specification and trademark of ASD; `ste-writing` summarizes its rules in its own words. See [NOTICE](NOTICE).
