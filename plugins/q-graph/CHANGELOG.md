# Changelog

All notable changes to this plugin are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Entries before the first git tag were back-filled from commit history, so they have no compare links.

## [Unreleased]

## [0.3.0] - 2026-12-03

### Added
- Viewer: a System, Light or Dark switch in the sidebar footer, remembered by the browser.

### Changed
- Viewer: the shared q-harness look in the style of shadcn/ui: a sidebar with the q-harness brand and a Tools group, cards, badges and tabs, a jade accent, and blue only for a running agent. The graph canvas is a shade darker than the sidebar, so the cards stand out. The uses under a card start 14px below it instead of touching it.

### Removed
- Viewer: the agent outline under the shown session in the sessions sidebar. The graph already shows those agents.

## [0.2.2] - 2026-11-30

### Changed
- Viewer: the session sidebar opens on the Live filter; All is one click away.

## [0.2.1] - 2026-11-14

### Changed
- Viewer: the uses section comes first, prompt and result folds open by default, and edges are rounded.

## [0.2.0] - 2026-11-12

### Added
- Viewer: a sidebar with every recent session on the machine, collapsible cards and richer node details.

### Removed
- The Timeline view.

## [0.1.3] - 2026-11-11

### Added
- Workflow runs and their phases in the graph and the viewer.

## [0.1.2] - 2026-11-05

### Changed
- A q-graph button above the prompt replaces the roster band.

## [0.1.1] - 2026-10-17

### Changed
- Viewer on the shared q-harness design tokens, with the plugin icon as favicon. Band status colours follow the terminal theme.
- Uses move with their card, and the reset button puts moved cards back.

## [0.1.0] - 2026-10-15

### Added
- Live graph of the session's subagents with a browser viewer and a timeline.
