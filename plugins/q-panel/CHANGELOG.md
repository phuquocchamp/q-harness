# Changelog

All notable changes to this plugin are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and versions follow [Semantic Versioning](https://semver.org/spec/v2.0.0.html).
Entries before the first git tag were back-filled from commit history, so they have no compare links.

## [Unreleased]

## [0.4.0] - 2026-11-25

### Added
- A band above the prompt with the repository name, git branch and worktree of the main session (`esaca-registry ⎇ master`), and a line for each subagent at work with where it runs.
- A `[⎇ branch (worktree name) by agent]` chip on Bash and file panels run by a subagent or outside the main checkout.
- The `where` setting turns both off.

### Changed
- Panel headers put the time and the changed lines in parentheses (`failed (8.4s)`, `done (+5 −1)`) instead of after a middle dot.

## [0.3.0] - 2026-10-15

### Changed
- Code blocks show the copy button only when closed, and a failed copy shows a toast.

## [0.2.0] - 2026-10-13

### Added
- File panels for Write, Edit and NotebookEdit, and collapsible code blocks in replies.

### Removed
- The git, files and guard parts of the former mods.

## [0.1.0] - 2026-10-13

### Added
- One q-panel mod that draws each Bash call as a bordered panel. Replaces q-bash, q-git and q-files.
