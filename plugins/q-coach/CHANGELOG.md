# Changelog

All notable changes to this plugin are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-11-22

### Added
- Skill review (`/q-coach:review [today|week|N|file:PATH] [lang=vi|en] [all]`): reads your own prompts from this workspace's transcripts, redacts secrets, ranks issues by impact (no goal, no done check, missing constraint, ambiguous reference, vague verb, wrong term, then grammar), rewrites real prompts and suggests precise technical terms.
- A local progress file (`~/.q-coach/progress.json`) with rates per 100 prompts compared with the last review, and a spaced-repetition glossary (`~/.q-coach/glossary.md`).
- An eval suite with fixture prompts.
