---
name: changelog
description: "Write a q-harness plugin's CHANGELOG.md entry (Keep a Changelog 1.1.0, SemVer) and pick the version bump. Use when the user says changelog, release notes, what's new, bump the version or which version, or after a user-facing change to a plugin lands and needs its line under [Unreleased]. Do NOT use to tag or publish (use the release skill)."
---

# Changelog

Each plugin keeps its own `plugins/<name>/CHANGELOG.md`, so the notes ship with the plugin. The format is [Keep a Changelog 1.1.0](https://keepachangelog.com/en/1.1.0/) with [SemVer](https://semver.org/spec/v2.0.0.html). The version itself lives only in `plugins/<name>/.claude-plugin/plugin.json`. `node scripts/check-versions.mjs` fails when the newest CHANGELOG heading, the root README cell or the plugin README `**Version**` disagree with it.

## 1. Gather what changed for one plugin

```sh
git tag --list '<name>--v*' --sort=-v:refname | head -1            # last release tag, if any
git log --no-merges --format='%h %s' <tag-or-merge-base>..HEAD -- plugins/<name>
git diff --stat <tag-or-merge-base>..HEAD -- plugins/<name>
```

With no tag yet, use the commit that carries the current version in its subject (`... (X.Y.Z)`), or `git merge-base origin/main HEAD` on a feature branch. Also check `shared/ui/` and `scripts/sync-ui.mjs` changes, because they alter a UI plugin's generated copies. Read commit bodies when a subject is unclear. The commit type is a hint, not the category.

## 2. Sort into the six headings

| Heading | Put here |
|---|---|
| **Added** | new skills, agents, commands, hooks, options, views |
| **Changed** | existing behaviour that works differently |
| **Deprecated** | still works, will be removed later |
| **Removed** | a skill, agent, command, hook, setting or view taken out |
| **Fixed** | bugs users could hit |
| **Security** | permission, secret or sandbox fixes |

Leave out tests, CI, evals, docs-only and internal refactors with no visible effect. Leave out empty headings.

## 3. Write each line for users

- Start with the component when it helps: "Viewer: …", "Skill swe-commit: …", "Agent swe-reviewer: …", "Hook PreToolUse: …", "Settings: …".
- Say what the user can now do or no longer hits, not how the code does it.
- A removal or rename says what replaces it. Under the one-name rule, renaming or removing a skill, agent, command, hook or setting key is a breaking change.
- Plain English, no commit hashes. The middle dot is fine here.

## 4. Pick the version and show it first

Pre-1.0 (every plugin today): **minor** for anything under Added, Changed, Removed or Deprecated, or a breaking change; **patch** for only Fixed or Security. From 1.0: major for breaking changes, minor for Added or Deprecated, patch for Fixed or Security.

Tell the user `<name> vOLD -> vNEW` with a one-line reason and wait for a yes. Then add the lines under `## [Unreleased]` in the same commit as the change, or run the release skill.

## 5. Rules

- Newest version first. `## [X.Y.Z] - YYYY-MM-DD` with an ISO date.
- Never rewrite an entry that already shipped. Correct it with a line in the next release.
- Compare links use the tag form `<name>--vX.Y.Z` (what `claude plugin tag` creates). Leave them out for versions that have no tag.
- A new plugin starts its CHANGELOG with the header the other plugins use and a `[0.1.0]` entry.
