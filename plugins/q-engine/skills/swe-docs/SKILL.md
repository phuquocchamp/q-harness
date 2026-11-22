---
name: swe-docs
description: "Audit a project's markdown docs against the code and fix or flag what went stale. Use after a feature, refactor, rename or schema change lands, before opening a PR, or when the user says update docs, docs outdated, check the README, sync docs. Fixes facts in place and lists product decisions as suggestions. Do NOT use to write new docs from scratch or to explain code (use explain skills)."
---

# Docs sync

Docs drift silently because code moves faster. Map what changed to the docs that describe it, check each claim against the code, then fix in place or report a suggestion.

## 1. Find what changed

Find the base branch the way swe-reviewer does, then list the changes:

```sh
base=$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null || echo main)
git diff --name-only "$(git merge-base "$base" HEAD)"...HEAD
git status --short
```

With no branch work (an audit on the default branch), check every row of the docs map.

## 2. Map changes to docs

1. **Project map first.** Look for a docs map in the project's instructions: a "Docs map" section in `CLAUDE.md` or `AGENTS.md`, or a table in `.claude/rules/*.md`. Each row says which docs to check when some code changes. Use it as given.
2. **Otherwise derive one.** For each changed path, `grep -rl` the markdown files (`*.md`, skipping `node_modules/` and build output) for the file name, exported names, CLI commands, env var names and script names that changed. Every hit is a doc to check. Also check the README sections that list components (install, usage, project structure, configuration).

## 3. Check each claim against the code

Read the doc section, then verify each concrete claim (names, lists, paths, commands, flags, env vars, defaults, versions, counts) with `grep`, `ls` or by running the command's `--help`. A claim is stale when the code no longer says it. Only code, config and schemas count as evidence. Other docs do not.

## 4. Fix or suggest

- **Factual drift** (a renamed function, a missing list item, a wrong path, default or version): fix it in place.
- **Product or contract decisions** (positioning, roadmap status, open design questions): do not decide. List them as suggestions.
- Edit the outdated section in place. Never append an "Update" section. Restructure when the old shape no longer fits.
- Delete a doc only when nothing current depends on it. Grep for inbound links first and fix them.
- Keep one home per fact: when the project has a commands doc, other docs link to it instead of copying command blocks.
- Diagrams: if a script generates them, edit the script and rerun it. If a new diagram would help, hand it to `q-explain:explain-diagram` when that plugin is installed.
- If the project has a check for docs (for example a version or link checker), run it after your edits.

## 5. Report

End with a short list: files edited (one line each, what changed), docs deleted, and suggestions that need the user's decision. Do not commit unless asked.
