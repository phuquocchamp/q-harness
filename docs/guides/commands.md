# Command cheat sheet

Every command this project uses, grouped by task. Run them from the repository root. Checked against Claude Code 2.1.296 (`claude plugin --help`).

Guides with more context:
- [Adding a plugin](adding-a-plugin.md): plugin types, folder layout, marketplace entry.
- [Developing a mod](developing-a-mod.md): create, load, type-check, test and debug a mod.
- [Marketplace and release](marketplace.md): install from a local or GitHub marketplace, update, tag and remove.

## Create

| Command | What it does |
|---------|--------------|
| *(none)* | There is no scaffold command for plugins in this repo. Create `plugins/<name>/` by hand; see [Adding a plugin](adding-a-plugin.md) and [Developing a mod](developing-a-mod.md#1-create-the-folder). |
| `claude plugin init <name>` | Scaffolds a different kind of plugin (skills, agents, command hooks) in `~/.claude/skills/<name>/`. Do **not** use it for plugins in this repo. |

## Run from disk while developing

| Command | What it does |
|---------|--------------|
| `claude --plugin-dir ./plugins/q-panel` | Starts a session with the mod loaded. Saving a file reloads it. Repeat the flag to load several mods. |
| `claude --debug --plugin-dir ./plugins/q-panel` | Same, and writes every skipped hook and refused tree to the debug log. |
| `/reload-plugins` *(in a session)* | Re-reads installed plugins, including ones installed from a local folder marketplace. |
| `/plugin` *(in a session)* | Shows installed plugins and how many mods are active; enable or disable them here. |

## Check

| Command | What it does |
|---------|--------------|
| `claude plugin validate ./plugins/q-panel` | Checks one mod: manifest, state contract, and lists what it hooks and calls. |
| `claude plugin validate .` | Checks the marketplace: every entry resolves to a valid plugin. |
| `claude plugin validate . --strict` | Treats warnings as errors (exit 1). Use in CI. |
| `claude plugin validate . --json` | Prints the report as JSON. |
| `node scripts/check-versions.mjs` | Fails when a plugin's README cells, CHANGELOG or marketplace entry drift from its `plugin.json`. |
| `node scripts/lint-skills.mjs` | Fails on a skill or agent name that differs from its folder or file, unquoted `: ` in frontmatter, over-long descriptions, SKILL.md over 500 lines. |
| `node scripts/check-version-bump.mjs origin/main` | Fails when a plugin's shipped files changed on this branch without a version bump. |
| `npx -p typescript tsc -p plugins/q-panel` | Type-checks the mod against the types Claude Code generated in `.claude-plugin/types/`. |

## Test

| Command | What it does |
|---------|--------------|
| `claude plugin test ./plugins/q-panel` | Runs every `*.test.ts(x)` under the mod folder. Exits 1 when a test fails. |
| `for d in plugins/*/; do [ -d "$d/tests" ] && { claude plugin test "$d" \|\| exit 1; }; done` | Runs the tests of every plugin that has a `tests/` folder. |
| `claude plugin eval plugins/q-engine --tag trigger --ablation none --runs 5 --trust-plugin --json trigger.json` | Runs the trigger evals: does each skill load when it should, and stay out on near-misses. Costs model tokens; not in CI. |
| `claude plugin eval plugins/q-engine --case 'output-s*' --runs 5 --trust-plugin --scaffold --allow-tools Edit --json output.json` | Runs the output evals with and without the plugin and reports the delta. |
| `node --test plugins/q-coach/skills/review/scripts/*.test.mjs` | Tests q-coach's prompt reader, redaction and progress store. |
| `claude plugin test ./plugins/q-coach` | Tests q-coach's live-tips rules (including phrases that must not be flagged) and the mod against a fake host. |
| `node scripts/eval-summary.mjs trigger.json output.json --markdown` | Median, range and verdict per case; flags graders that never fail. See [Evals and benchmarking](evals.md). |

## Marketplace

| Command | What it does |
|---------|--------------|
| `claude plugin marketplace add ./` | Adds this repository as a marketplace named `q-harness` (from `.claude-plugin/marketplace.json`). |
| `claude plugin marketplace add phuquocchamp/q-harness` | Adds the marketplace from GitHub. |
| `claude plugin marketplace list` | Lists configured marketplaces. |
| `claude plugin marketplace update q-harness` | Re-reads the marketplace from its source. |
| `claude plugin marketplace remove q-harness` | Removes the marketplace. |

## Install and manage

| Command | What it does |
|---------|--------------|
| `/plugin install q-panel --marketplace phuquocchamp/q-harness` *(in a session)* | One-step install for users: adds the marketplace, then installs. |
| `claude plugin install q-panel@q-harness` | Installs from a marketplace that is already added. `-s user\|project\|local` sets the scope. |
| `claude plugin install q-panel --marketplace ./` | Adds the local marketplace and installs in one step. |
| `claude plugin list` | Lists installed plugins and where each is read from. |
| `claude plugin details q-panel` | Shows the plugin's components and projected token cost. |
| `claude plugin disable q-panel` / `enable q-panel` | Turns the mod off or on without uninstalling it. |
| `claude plugin update q-panel` | Updates to the latest version from its marketplace (restart to apply). |
| `claude plugin uninstall q-panel` | Removes the mod. `--keep-data` keeps its saved data. |

## Release

| Command | What it does |
|---------|--------------|
| `node scripts/release.mjs q-panel minor --dry-run` | Shows the bump (`0.3.0 -> 0.4.0`) and the future tag. Without `--dry-run` it writes `plugin.json`, the root README cell, the plugin README and rolls `CHANGELOG.md`. Never commits or tags. |
| `claude plugin tag plugins/q-panel --dry-run` | Shows the tag it would create (`q-panel--v0.2.0`) after checking `plugin.json` and the marketplace entry agree. |
| `claude plugin tag plugins/q-panel --push` | Creates the tag and pushes it to `origin`. |

## Turn mods off

| Command | What it does |
|---------|--------------|
| `claude --safe-mode` | Starts one session with no mods running. |
| `"disableAllHooks": true` in settings | Turns off all hooks, mods included. |
