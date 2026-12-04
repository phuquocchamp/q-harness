# Contributing

Change a plugin or add one, and try it in a real session. For every command on one page, see the [command cheat sheet](commands.md).

## 1. Clone and check

```bash
git clone git@github.com:phuquocchamp/q-harness.git
cd q-harness
git config core.hooksPath .githooks   # local pre-push checks, once per clone
claude plugin validate .              # marketplace + every plugin must pass
```

You need Claude Code with plugin support (`claude plugin --help` lists `validate`, `test` and `tag`). Node is only needed for the scripts and the optional type-check.

If you installed q-harness from GitHub before, remove it first so the two copies do not both load:
`claude plugin uninstall q-panel && claude plugin marketplace remove q-harness`

## 2. Load a plugin while you edit

**A. One folder, no install (fastest).**

```bash
claude --plugin-dir ./plugins/q-panel                                  # saving a file reloads the mod
claude --plugin-dir ./plugins/q-panel --plugin-dir ./plugins/<other>   # several plugins
claude --debug --plugin-dir ./plugins/q-panel                          # also logs skipped hooks
```

**B. The clone as a local marketplace (tests what a user gets).**

```bash
claude plugin marketplace add ./
claude plugin install q-panel@q-harness
```

Entries use relative paths, so Claude Code reads straight from your clone: edit, then `/reload-plugins`. Clean up with `claude plugin uninstall q-panel && claude plugin marketplace remove q-harness`.

## 3. Test

```bash
claude plugin validate ./plugins/q-panel
claude plugin test ./plugins/q-panel          # tests/*.test.ts
npx -p typescript tsc -p plugins/q-panel      # optional type-check
```

CI runs the same steps for every plugin. The checks behind each repo rule are listed in [`.claude/rules/enforcers.md`](../../.claude/rules/enforcers.md).

## 4. Add a plugin

1. Create `plugins/<name>/` with `.claude-plugin/plugin.json`. See [Adding a plugin](adding-a-plugin.md) and, for a mod, [Developing a mod](developing-a-mod.md).
2. Register it in `.claude-plugin/marketplace.json`: `{ "name": "<name>", "source": "./plugins/<name>", "description": "..." }`.
3. Add an icon in `docs/images/icons/` and a row to the root README table.

## 5. Release

```bash
node scripts/release.mjs <name> <patch|minor|major>   # after writing the CHANGELOG entry
# merge, then tag the merge commit:
claude plugin tag plugins/<name> --push
```

Merging to main is what reaches users, so CI fails a pull request that changes a plugin's shipped files without raising its version. Details in [Marketplace and release](marketplace.md).

## Project structure

```
.
├── .claude-plugin/marketplace.json   # lists every plugin and its folder
├── .claude/                          # repo rules, repo-only skills, lint hook
├── .githooks/pre-push                # local copy of the cheap CI checks
├── .github/workflows/                # ci.yml (validate, versions, lint, tests, UI drift), evals.yml (by hand)
├── shared/ui/                        # q-theme.css tokens, q-kit.css components, Geist fonts; plugins ship generated copies
├── scripts/
│   ├── sync-ui.mjs                   # copy tokens, kit, fonts and icons into plugins (--check fails on drift)
│   ├── check-versions.mjs            # plugin.json == README cells == CHANGELOG
│   ├── check-version-bump.mjs        # a shipped change raises the version
│   ├── lint-skills.mjs               # names, frontmatter, size limits
│   ├── eval-summary.mjs              # verdicts for claude plugin eval results
│   └── release.mjs                   # bump one plugin everywhere, roll its CHANGELOG
├── plugins/<name>/                   # one folder per plugin; only these are shipped
│   ├── .claude-plugin/plugin.json
│   ├── hooks/                        # a mod: hooks.json, register.tsx, lib/*.ts
│   ├── skills/ agents/ commands/     # optional components
│   ├── tests/ evals/
│   ├── docs/reference.md             # full details, for plugins whose README links to it
│   ├── LICENSE                       # copy of the root LICENSE
│   └── README.md
├── docs/guides/                      # how-to guides
├── docs/images/                      # banner and plugin icons
└── TODOS.md
```

Files at the repository root are never installed: everything a user receives must be inside the plugin folder.
