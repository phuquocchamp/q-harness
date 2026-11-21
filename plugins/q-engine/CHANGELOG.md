# Changelog

All notable changes to this plugin are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Entries before the first git tag were back-filled from commit history, so they have no compare links.

## [Unreleased]

## [0.3.0] - 2026-11-22

### Added
- Skill benchmark-checklist (`/q-engine:benchmark-checklist`): vets a measured number or eval delta before you report it. Adapted from pstack.
- An eval suite under evals/ (trigger and output cases) for `claude plugin eval`.

### Changed
- Skill swe-core: the description says when to load it. Trigger evals went from 0/10 to 9/10.

## [0.2.0] - 2026-10-15

### Added
- Eight engineering subagents (product manager, product owner, architect, database, engineer, debugger, reviewer, verifier), the `/q-engine:feature` and `/q-engine:reproduce-bug` workflows, and the swe-core, swe-commit and playwright-cli skills.
