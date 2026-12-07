# Changelog

All notable changes to this plugin are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Entries before the first git tag were back-filled from commit history, so they have no compare links.

## [Unreleased]

### Changed
- Viewer: by source, a scope's plugins hang under one **plugins** card (`user → plugins → q-engine, …`) instead of each plugin sitting beside the scope's other sources; the card says how many of their pieces this session used, and folds like any other.

### Added
- Viewer: the harness graph shows the session at work like the Workflow graph: a piece in use (a skill, rule or MCP server called in the last moment, a custom agent with a subagent still running) gets the running mark, and a dot runs along every edge from the root to it. A kind node shows its calls next to what was used (`1 used ×5`).

### Fixed
- Viewer: switching Workflow | Harness and back keeps each canvas's pan and zoom, and the harness graph keeps its collapsed and expanded cards, open kinds, filter and selection; the workflow graph no longer jumps back to its first frame.
- Viewer: in the sidebar, code blocks in rendered markdown wrap instead of scrolling sideways, so a skill's long frontmatter `description` shows in full.
- Viewer: one md/raw switch in the sidebar head sets every text block (prompt, result, input, output, a skill's file) instead of a switch on each block; text that does not look like markdown stays raw. A JSON output keeps its own json/raw switch, on a row above the tree. The text uses the box's full width, with no empty strip on the right.

## [0.3.0] - 2026-12-03

### Added
- Viewer: a **Workflow | Harness** switch at the head of the canvas toolbar opens the harness graph: every rule, hook, skill, agent and MCP server by source (project, user, each plugin, connectors) or by kind, drawn left to right with the session graph's cards and edges, from two roots: the project harness (named after the folder; local settings, auto-memory, MCP config and the plugins it enables) and the global user harness (~/.claude and the rest: user plugins, connectors, settings hooks, managed, built-in; no card when empty), a node per kind right of each card opens to its pieces in a column to its right, and a click on a piece shows its file (a rule, a skill's SKILL.md, an agent's .md) in the sidebar, with what this session used marked and which agents used it. In the sidebar a file or output shows in full and the sidebar scrolls, instead of a capped box with its own scrollbar under the md/raw switch.
- The harness card records each piece by name and source (memory file type, skill plugin, agent source, MCP server prefix).
- Viewer: a System, Light or Dark switch in the sidebar footer, remembered by the browser.
- Viewer: a JSON call output (an MCP tool's answer) shows as a foldable, coloured tree, with a `json | raw` switch; an output cut off at 8,000 characters shows its complete part.
- Viewer: collapsing the sessions sidebar leaves an icon rail (folders with live sessions, Needs you, theme, expand) instead of hiding it.

### Changed
- Viewer: the shared q-harness look in the style of shadcn/ui: a sidebar with the q-harness brand and a Tools group, cards, badges and tabs, a jade accent, and blue only for a running agent. The graph canvas is a shade darker than the sidebar, so the cards stand out. The uses under a card start 14px below it and 40px in, so the branch into each one reads as an arrow.

### Removed
- Viewer: the agent outline under the shown session in the sessions sidebar. The graph already shows those agents.
- Viewer: the harness card on top of the session graph; the harness graph shows it instead.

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
