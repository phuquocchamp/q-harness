# Marketplace and release

This repository is a marketplace named `q-harness`. `.claude-plugin/marketplace.json` lists each plugin and the folder it lives in. For a one-page list of commands, see the [command cheat sheet](commands.md).

## Try the install flow locally

Install from your working copy, the way a user would install from GitHub:

```bash
claude plugin marketplace add ./           # adds "q-harness" from this folder
claude plugin install q-panel@q-harness        # -s user|project|local, default user
claude plugin list                         # shows "Read from:" the folder
```

Because the marketplace is a folder and each entry's `source` is a relative path (`./plugins/q-panel`), Claude Code reads the plugin straight from your working copy, not from a copy. After editing, run `/reload-plugins` in the session. No reinstall or version bump is needed.

When you are done:

```bash
claude plugin uninstall q-panel
claude plugin marketplace remove q-harness
```

## Publish

1. Push the repository to GitHub.
2. Run `claude plugin validate .` and fix any errors.
3. Keep this install line in the README:

```text
/plugin install q-panel --marketplace phuquocchamp/q-harness
```

Users type it at the prompt of a Claude Code terminal session, answer `y` to add the marketplace, and pick a scope. Other sources work too: a git URL or a local path.

## Release a new version

Each plugin is released on its own. The marketplace uses relative sources (`./plugins/<name>`), so **merging to main is the release**: users get what main holds at their next `claude plugin marketplace update`. The tag only marks the commit. Bump on the feature branch, before merge. The repo-local `release` skill (`.claude/skills/release/`) walks through these steps with a confirmation before each outward step.

1. Write the entry under `## [Unreleased]` in `plugins/<name>/CHANGELOG.md` (the `changelog` skill helps pick patch, minor or major).
2. Bump all version copies and roll the CHANGELOG:

   ```bash
   node scripts/release.mjs <name> minor --dry-run   # shows old -> new and the future tag
   node scripts/release.mjs <name> minor             # plugin.json, root README cell, plugin README, CHANGELOG
   ```

3. Run the checks CI runs: `claude plugin validate . --strict`, `node scripts/check-versions.mjs`, `node scripts/lint-skills.mjs`, `node scripts/check-version-bump.mjs origin/main`, `node --test scripts/*.test.mjs`, and `claude plugin test plugins/<name>` for a mod.
4. Commit as `feat(<name>): … (X.Y.Z)`, open the pull request, merge.
5. Tag the merge commit on main:

```bash
claude plugin tag plugins/<name> --dry-run   # prints <name>--v<version>
claude plugin tag plugins/<name> --push      # creates and pushes the tag to origin
```

`claude plugin tag` refuses a dirty working tree, and it checks that `plugin.json` and the marketplace entry agree. Never move a pushed tag; fix forward with the next patch.

Users pick up the new version with:

```bash
claude plugin marketplace update q-harness
claude plugin update <name>               # restart or /reload-plugins to apply
```

## Manage an installed mod

| Task | Command |
|------|---------|
| See what it contains | `claude plugin details <name>` |
| Turn off / on | `claude plugin disable <name>` / `claude plugin enable <name>` |
| Remove | `claude plugin uninstall <name>` (`--keep-data` keeps its saved data) |
| Skip all mods for one session | `claude --safe-mode` |
