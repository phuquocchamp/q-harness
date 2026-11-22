---
name: release
description: "Release one q-harness plugin: write the changelog, bump the version in plugin.json, the root README and the plugin README, run every check, then merge and tag with claude plugin tag. Use when the user says release, ship, cut a release, bump <plugin>, tag <plugin>, or asks why the version-bump check failed. Do NOT use only to write release notes (use the changelog skill)."
argument-hint: "<plugin> [patch|minor|major]"
---

# Release a plugin

Each plugin under `plugins/` is its own release unit. The marketplace uses relative sources (`./plugins/<name>`), so **pushing main is the release**: users get whatever main holds the next time they run `claude plugin marketplace update q-harness`. A tag `<name>--vX.Y.Z` only marks the commit. That is why the bump happens on the feature branch, before merge, and why CI runs `node scripts/check-version-bump.mjs` on every pull request.

Check the CLI first, because it changes often: `claude plugin tag --help`.

## 0. Preconditions

```sh
git status --short          # clean, apart from docs/videos/ and other unrelated untracked files
git branch --show-current   # a feature branch, not main
```

## 1. Changelog and version (Gate A)

Use the `changelog` skill to write the lines under `## [Unreleased]` in `plugins/<name>/CHANGELOG.md` and pick the level. Show the user `<name> vOLD -> vNEW`, the reason and the entry. Wait for a yes.

## 2. Bump

```sh
node scripts/release.mjs <name> <patch|minor|major> --dry-run   # shows old -> new and the future tag
node scripts/release.mjs <name> <patch|minor|major>             # writes the 3 version cells and rolls the CHANGELOG
```

The script refuses when the target files have uncommitted changes, when `[Unreleased]` is empty, or when the tag already exists. It never commits, tags or pushes.

## 3. Verify

Run what CI runs, and fix every failure before going on:

```sh
claude plugin validate . --strict
node scripts/check-versions.mjs
node scripts/lint-skills.mjs
node scripts/check-version-bump.mjs origin/main
node scripts/sync-ui.mjs --check
node --test scripts/*.test.mjs
[ -d plugins/<name>/tests ] && claude plugin test plugins/<name>
```

If third-party material changed, check that `plugins/<name>/NOTICE` lists it (source, license, `Modified:` line, upstream commit). If skills changed, consider running the plugin's evals (`docs/guides/evals.md`).

Commit as `feat(<name>): <summary> (X.Y.Z)` or `fix(<name>): … (X.Y.Z)`, matching the history.

## 4. Merge (Gate B)

Show the user the branch, the commits and the version, and wait for a yes before you merge to main and push. Merging is the moment users can receive the change.

## 5. Tag (Gate C)

```sh
claude plugin tag plugins/<name> --dry-run     # shows <name>--vX.Y.Z
claude plugin tag plugins/<name> --push        # after a yes; run on main at the merge commit
```

Optionally create a GitHub Release with the CHANGELOG section: `gh release create <name>--vX.Y.Z --notes-file <section>`. Ask first.

## 6. Report

What shipped (plugin, version, tag), what did not and why, and the user commands:

```text
claude plugin marketplace update q-harness
claude plugin update <name>@q-harness
```

Fixes move forward only. Never move or delete a pushed tag. Cut the next patch instead.
