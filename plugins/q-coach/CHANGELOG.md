# Changelog

All notable changes to this plugin are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] - 2026-11-23

### Added
- Live tips, a mod: while you type, phrases with a more precise form are underlined and the top one gets a dim hint (`consider to install → install`). A band above the prompt shows the tip with **Apply** (rewrites the phrase only if it is still there) and **Wrong tip** (mutes that rule). Precise verbs and spelling fixes join the typeahead (`handle` → implement, apply, fix). Local rule matching only: no model call and no store write on a keystroke.
- `/q-coach-tips on|shadow|off|stats|mute <rule>|unmute <rule>|reset` and the `tips` option. Shadow is the default: it shows nothing and counts what each sent prompt still holds.
- Tab to apply: right after the last word of a phrase with a fix, a typeahead row offers it, and taking the row with Tab replaces the whole phrase. The band is framed in the color of the tip's kind, with a kind label and the replaced words struck through.
- Feedback counts per rule in the mod's store (seen in a sent prompt, shown, applied, wrong), shown by `/q-coach-tips stats`.
- Subagent task prompts are read (never rewritten) for the project's own terms in backticks; the top ones are listed in the stats.

## [0.1.0] - 2026-11-22

### Added
- Skill review (`/q-coach:review [today|week|N|file:PATH] [lang=vi|en] [all]`): reads your own prompts from this workspace's transcripts, redacts secrets, ranks issues by impact (no goal, no done check, missing constraint, ambiguous reference, vague verb, wrong term, then grammar), rewrites real prompts and suggests precise technical terms.
- A local progress file (`~/.q-coach/progress.json`) with rates per 100 prompts compared with the last review, and a spaced-repetition glossary (`~/.q-coach/glossary.md`).
- An eval suite with fixture prompts.
