# Changelog

All notable changes to this plugin are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.3.1] - 2026-12-03

### Fixed
- Tab applies the tip again. The typeahead row was drawn unhighlighted beneath the engine's rows, and no row is asked for after a space, so Tab did nothing. The mod now takes the Tab key itself when a phrase with a fix ends at the caret or one space before it; any other Tab goes on to Claude Code.

## [0.3.0] - 2026-11-30

### Added
- Live tips catch new typos: a word that is one swapped, extra or missing letter away from exactly one common coding word is flagged (`referrence` → reference, `pratice` → practice), as the `near-typo` rule. On 102 real prompts all 27 of its flags are real typos (one false positive, `border`, was found and fixed).
- Claude Code prompting rules, from the official best-practices docs: `think-hard` (`think hard` → ultrathink or `/effort high`), `fan-out` (→ "use a workflow" or "use a subagent"), `shouting` (IMPORTANT, CRITICAL: put a must-never-break rule in a hook), `keep-going` ("keep going until done", "don't be lazy": give a check instead).
- Grammar rule `does-are`: "does the test are passing" → "is the test passing".

### Changed
- The dim inline hint shows only while the caret is right after the phrase. Once you type on, the underline and the band stay but the hint goes, so it no longer reads like your own words in the middle of the line or ends up in a terminal copy.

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
