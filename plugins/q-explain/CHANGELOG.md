# Changelog

All notable changes to this plugin are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.1] - 2026-12-02

### Changed

- `narrate.py`: the default ElevenLabs model is now `eleven_v4` (was `eleven_multilingual_v2`); `ELEVENLABS_MODEL_ID` still overrides it.

## [0.1.0] - 2026-11-22

### Added

- `ste-writing` skill: writes or rewrites text to ASD-STE100 Simplified Technical English rules, in soft (default) or strict mode, with our own rules summary and substitution list.
- `explain-diagram` skill: picks a diagram type and an available tool (Mermaid, an inline-SVG Artifact, a local `.html`, or Excalidraw if installed).
- `explain-html` skill: builds one interactive explainer page, as an Artifact when the Artifact tool is available, otherwise one self-contained local `.html` file.
- `explain-video` skill: a macOS-first pipeline for a narrated 16:9 animation video (Manim Community, ffmpeg, macOS `say` or ElevenLabs), with install, script-approval and preview gates.
- `narrate.py`: speaks one sentence at a time and pads each sentence to at least 1 second for each 3 words; `--srt` writes captions from those timings and warns about any caption that breaks the rule.
- Trigger eval suite: 4 should-fire cases and 3 near-miss should-not-fire cases.
