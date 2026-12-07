# Changelog

All notable changes to this plugin are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Entries before the first git tag were back-filled from commit history, so they have no compare links.

## [Unreleased]

## [0.4.0] - 2026-12-07

### Added
- Rules loaded into every session by a SessionStart hook: code-changes, comments (don't trust comments), git, testing, writing (no em dash, en dash, ` -- ` or middle dot).

## [0.3.0] - 2026-11-22

### Added
- Skill benchmark-checklist (`/q-engine:benchmark-checklist`): vets a measured number or eval delta before you report it. Adapted from pstack.
- An eval suite under evals/ (trigger and output cases) for `claude plugin eval`.
- Skill swe-docs: audits docs against the code from the project's docs map, fixes facts, lists decisions as suggestions.
- Skill interrogate (`/q-engine:interrogate`): reviewers on different models, and only findings whose command reruns survive. Adapted from pstack.
- feature and reproduce-bug: a kickoff contract at the top of every agent prompt and a fixed reply contract; reproduce-bug pastes the reproduction output verbatim.

### Changed
- Skill swe-core: the description says when to load it. Trigger evals went from 0/10 to 9/10. A comments keep-list.
- Every agent preloads swe-core.
- Agent swe-verifier: forbidden proxies, INCONCLUSIVE is never a pass, health check before driving, cleanup keeps the evidence, NOT TESTABLE names the attempted command and the missing prerequisite.
- Agent swe-debugger: after two failed fixes, test the shared premise; red-flag list for symptom patches; the repro must fail for the intended reason first.
- Agent swe-reviewer: the project's rules are part of the bar; findings state how far their evidence got; a Cleared list; stale docs are a finding.
- Agent swe-architect: data shape first, two candidate shapes, idempotency and concurrency checks.

## [0.2.0] - 2026-10-15

### Added
- Eight engineering subagents (product manager, product owner, architect, database, engineer, debugger, reviewer, verifier), the `/q-engine:feature` and `/q-engine:reproduce-bug` workflows, and the swe-core, swe-commit and playwright-cli skills.
