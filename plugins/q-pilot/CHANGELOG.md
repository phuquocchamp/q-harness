# Changelog

All notable changes to this plugin are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Entries before the first git tag were back-filled from commit history, so they have no compare links.

## [Unreleased]

## [0.12.0] - 2026-12-03

### Added
- Dashboard: a System, Light or Dark switch in the sidebar footer.

### Changed
- Dashboard: the shared q-harness look in the style of shadcn/ui: a sidebar with the q-harness brand, a Tools group, the views and the sessions, then cards, badges, tables and alerts, set in Geist served by the dashboard itself.

## [0.11.0] - 2026-11-05

### Added
- Typed fixtures, task plans and a checked expectation for each task.

## [0.10.2] - 2026-10-17

### Fixed
- A DONE whose checks are red is refused once, so Jev finishes the form.

## [0.10.1] - 2026-10-17

### Fixed
- An unsure BLOCKED from the screenshot no longer overrules the text answer.
- The helper reads the whole goal, waits for data requests, and strong checks end a task.

### Removed
- The model evals under evals/.

## [0.10.0] - 2026-10-17

### Added
- The q-pilot Dashboard: sessions, history and live control. The inspector shows each setting's source and saves vision defaults.

## [0.9.0] - 2026-10-15

### Added
- Layered settings per scope, each with its source. Live inspector on the shared q-harness theme.
- Jev steps as Playwright trace groups, and an opt-in Playwright Dashboard.

## [0.8.0] - 2026-10-15

### Changed
- Browser tasks and UI tests from a prompt with a live inspector, vision and Box rescue. Replaces q-e2e.

## Earlier versions

0.1.0 (2026-10-15) introduced replay-first user flow checks with Jev record and heal. Versions before 0.8.0 shipped under the q-e2e plugin, which q-pilot replaced.
