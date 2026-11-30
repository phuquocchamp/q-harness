# q-harness

![q-harness: a marketplace of plugin harnesses that equip Claude Code for real software engineering work](docs/images/q-harness.png)

> A marketplace of plugin harnesses that equip Claude Code for real software engineering work, by [**phuquocchamp**](https://github.com/phuquocchamp)

This repository is a Claude Code plugin **marketplace** named `q-harness`. Each plugin lives in its own folder under `plugins/` and is installed, enabled and versioned on its own. A plugin can ship any mix of components:

| Component | What it adds |
|-----------|--------------|
| Mods | TypeScript running inside Claude Code: panels, guards, bands above the prompt |
| Subagents | Focused workers Claude can hand a task to |
| Skills | Packaged know-how Claude loads when a task calls for it |
| Commands | Slash-command workflows |
| Hooks | Handlers on tool and prompt events |
| MCP servers | External tools and data sources |

## Plugins

|  | Plugin | Version | Components | Description |
|:-:|--------|---------|------------|-------------|
| <img src="docs/images/icons/q-panel.svg" width="32" alt=""> | [`q-panel`](plugins/q-panel/README.md) | 0.4.0 | mod | Draws each Bash call and each file change (Write, Edit, NotebookEdit) as a bordered panel, frames the code blocks in replies with copy and collapse buttons, and shows the git branch and worktree each agent works in. Replaces `q-bash`, `q-git` and `q-files`. |
| <img src="docs/images/icons/q-pilot.svg" width="32" alt=""> | [`q-pilot`](plugins/q-pilot/README.md) | 0.11.0 | mod, skill | Runs browser tasks from a prompt like jev-ultrafast: `/q-pilot task "<what to do>"`, Claude writes the task, Jev picks every step, Playwright executes it, and the q-pilot Dashboard in your own browser shows each decision live, lets you pause or take control, and keeps the history of past runs. When Jev is stuck (a loop, a picker, a CAPTCHA, a DONE nothing checks) a helper model (Haiku by default) answers first, then your session through `pilot_help`, with the browser still open. Settings: `/q-pilot config`. Tests UI features too: `/q-pilot test "<what to check>"` or Claude itself writes a spec with checks, Jev drives, and code grades the checks. Passing tests can be saved as flows that the stop gate replays with no model. Replaces q-e2e. |
| <img src="docs/images/icons/q-graph.svg" width="32" alt=""> | [`q-graph`](plugins/q-graph/README.md) | 0.2.2 | mod | Shows the subagents, teammates and Workflow runs of a session as a live graph: a `q-graph` button above the prompt, an alert when one waits for you, and a pane with the agent tree, what each agent used (tools, skills, MCP servers, rules) and the session's harness, plus a live browser view with collapsible cards and a sidebar of every recent session on the machine, where clicking a node shows its prompt, result, token breakdown and every tool call with input and output. |
| <img src="docs/images/icons/q-advisor.svg" width="32" alt=""> | [`q-advisor`](plugins/q-advisor/README.md) | 0.1.0 | mod | Context advice at turn boundaries: focuses Claude Code's own autocompact on the plan, decisions and changed files, and suggests compacting, clearing for a new task or switching model. Jev (Haiku fallback) makes the judgement calls; it starts in shadow mode. |
| <img src="docs/images/icons/q-engine.svg" width="32" alt=""> | [`q-engine`](plugins/q-engine/README.md) | 0.3.0 | agents, skills, evals | A software engineering team as subagents (`swe-product-manager`, `swe-product-owner`, `swe-architect`, `swe-database`, `swe-engineer`, `swe-debugger`, `swe-reviewer`, `swe-verifier`) that hand work to each other through files, with the `/q-engine:feature`, `/q-engine:reproduce-bug` and `/q-engine:interrogate` workflows, the `swe-core`, `swe-docs`, `swe-commit`, `benchmark-checklist` and `playwright-cli` skills, and a `claude plugin eval` suite. |
| <img src="docs/images/icons/q-explain.svg" width="32" alt=""> | [`q-explain`](plugins/q-explain/README.md) | 0.1.0 | skills, evals | Explains a topic in the form that fits: `ste-writing` (plain controlled English to ASD-STE100 rules), `explain-diagram` (Mermaid, or SVG when the Artifact tool is available), `explain-html` (an interactive explainer page, Artifact or local `.html`) and `explain-video` (a narrated animation, macOS-first). The four route to each other and fall back to local output when optional tools are missing. |
| <img src="docs/images/icons/q-coach.svg" width="32" alt=""> | [`q-coach`](plugins/q-coach/README.md) | 0.2.0 | skill, mod, evals | A prompt and English coach for non-native speakers who code by prompting: `/q-coach:review` reads your own prompts, ranks fixes by impact (goal and done check first, then precise technical terms, then grammar), rewrites real examples in English with explanations in Vietnamese, and keeps a local progress file and glossary. Live tips (`/q-coach-tips`, shadow mode first) underline vague or wrong phrases while you type, hint the precise term, offer it in the typeahead and apply it from a band. |

## Use case 1: Install from GitHub (users)

You only want to use the plugins. Nothing to clone.

**One step**, at the prompt of a Claude Code terminal session:

```text
/plugin install q-panel --marketplace phuquocchamp/q-harness
```

Answer `y` to add the marketplace, then pick a scope (`user`, `project` or `local`).

**Or two steps**, from your shell:

```bash
claude plugin marketplace add phuquocchamp/q-harness   # GitHub shorthand; a git URL also works
claude plugin install q-panel@q-harness                 # -s user|project|local, default user
```

Then run `/reload-plugins` in an open session (or start a new one). Check the result with `claude plugin list` or `/plugin`.

Install more plugins from the same marketplace with `claude plugin install <plugin>@q-harness`.

### Stay up to date and remove

```bash
claude plugin marketplace update q-harness   # fetch the latest marketplace from GitHub
claude plugin update q-panel                  # then restart or /reload-plugins
claude plugin disable q-panel                 # turn off without removing (enable to turn back on)
claude plugin uninstall q-panel               # remove the plugin
claude plugin marketplace remove q-harness   # remove the marketplace
```

## Use case 2: Clone and develop (contributors)

You want to change an existing plugin or add a new one, and try it in a real session.

### 1. Clone and check

```bash
git clone git@github.com:phuquocchamp/q-harness.git   # or https://github.com/phuquocchamp/q-harness.git
cd q-harness
claude plugin validate .                              # marketplace + every plugin must pass
```

Requirements: Claude Code with plugin support (`claude plugin --help` should list `validate`, `test` and `tag`). Node is only needed for the optional type-check (`npx`).

> If you already installed `q-harness` from GitHub (use case 1), remove it first so the GitHub copy and your working copy do not both load:
> `claude plugin uninstall q-panel && claude plugin marketplace remove q-harness`

### 2. Load a plugin while you edit

Pick one of two ways. Both read the files from your working copy.

**A. Load one plugin folder directly (fastest loop).** No install, nothing to clean up:

```bash
claude --plugin-dir ./plugins/q-panel                                  # saving a file reloads the mod
claude --plugin-dir ./plugins/q-panel --plugin-dir ./plugins/<other>   # repeat the flag for several
claude --debug --plugin-dir ./plugins/q-panel                          # also logs skipped hooks / refused trees
```

**B. Add the clone as a local marketplace (tests the real install flow).** Use this to check what a user gets from use case 1:

```bash
claude plugin marketplace add ./           # adds "q-harness" from this folder
claude plugin install q-panel@q-harness     # or pick specific plugins: <plugin>@q-harness
claude plugin list                         # "Read from:" points at your clone
```

Because each marketplace entry's `source` is a relative path (`./plugins/q-panel`), Claude Code reads the plugin straight from your clone. After editing, run `/reload-plugins` in the session. No reinstall or version bump is needed.

Clean up when you are done:

```bash
claude plugin uninstall q-panel
claude plugin marketplace remove q-harness
```

### 3. Test

```bash
claude plugin validate ./plugins/q-panel      # manifest, state contract, what it hooks and calls
claude plugin test ./plugins/q-panel          # run tests/*.test.ts
npx -p typescript tsc -p plugins/q-panel      # optional type-check
```

CI (`.github/workflows/ci.yml`) runs the same validate and test steps for every plugin on each push and pull request.

Then try it by hand: start a session with way A or B, ask Claude to run a Bash command, and check the panel.

### 4. Add a new plugin

1. Create `plugins/<name>/` with `.claude-plugin/plugin.json` and its components. See [Adding a plugin](docs/guides/adding-a-plugin.md), and [Developing a mod](docs/guides/developing-a-mod.md) for a mod.
2. Register it in `.claude-plugin/marketplace.json`:

   ```json
   { "name": "<name>", "source": "./plugins/<name>", "description": "..." }
   ```

3. Run `claude plugin validate .`, load it with way A or B, and add a row to the [Plugins](#plugins) table.

### 5. Release

Write the entry in `plugins/<name>/CHANGELOG.md`, bump every version copy with `node scripts/release.mjs <name> <patch|minor|major>`, merge, then tag the merge commit:

```bash
claude plugin tag plugins/<name> --dry-run   # prints <name>--v<version>
claude plugin tag plugins/<name> --push
```

Merging to main is what reaches users (sources are relative paths), so CI fails a pull request that changes a plugin's shipped files without raising its version. Users pick it up with `claude plugin marketplace update q-harness` and `claude plugin update <name>`. Details in [Marketplace and release](docs/guides/marketplace.md). Enable the local pre-push checks once per clone with `git config core.hooksPath .githooks`.

## Project structure

```
.
├── .claude-plugin/
│   └── marketplace.json          # The marketplace: lists every plugin and its folder
├── .claude/                      # Repo settings: rules/ (docs map, enforcers), skills/ (changelog, release, typescript-best-practices), settings.json (lint hook)
├── .githooks/pre-push            # Local copy of the cheap CI checks (git config core.hooksPath .githooks)
├── .github/workflows/ci.yml      # validate --strict, version and lint checks, bump gate on PRs, plugin and script tests, UI drift check
├── .github/workflows/evals.yml   # claude plugin eval by hand (workflow_dispatch) on Linux, e.g. the needs-git cases
├── shared/ui/q-theme.css         # Design tokens (source of truth); plugins ship generated copies
├── scripts/sync-ui.mjs           # Copies the tokens and icons into each plugin (--check fails on drift)
├── scripts/eval-summary.mjs      # Benchmark verdicts for claude plugin eval results (median, range, never-failing graders)
├── scripts/check-versions.mjs    # plugin.json version == README cells == CHANGELOG; marketplace entry matches
├── scripts/lint-skills.mjs       # name == folder, quoted frontmatter, description and size limits
├── scripts/check-version-bump.mjs # a shipped plugin change raises its version (CI on pull requests)
├── scripts/release.mjs           # bump one plugin everywhere and roll its CHANGELOG (release-lib.mjs holds the logic)
├── plugins/                      # One folder per plugin; only these folders are shipped
│   ├── q-panel/                  # Plugin with a mod
│   │   ├── .claude-plugin/plugin.json
│   │   ├── hooks/hooks.json      # { "modules": ["./register.tsx"] } makes it a mod
│   │   ├── hooks/register.tsx    # every hook, and every helper that takes $
│   │   ├── hooks/lib/*.ts        # pure helpers (no $), imported by register.tsx
│   │   ├── types/index.d.ts
│   │   ├── tests/*.test.ts
│   │   ├── tsconfig.json
│   │   ├── LICENSE               # copy of the root LICENSE (the root file is never installed)
│   │   └── README.md
│   ├── q-graph/                  # Plugin with a mod, laid out like q-panel
│   ├── q-pilot/                  # Mod + skills/ + runner/ (Node CLI: task, explore, replay, Jev record/heal, verify) + examples/demo-app/
│   ├── q-engine/                 # agents/ + skills/ + evals/, no mod; LICENSE + NOTICE for adapted skills
│   ├── q-explain/                # skills/ (ste-writing, explain-diagram, explain-html, explain-video) + evals/; NOTICE
│   ├── q-coach/                  # skills/review (+ scripts/coach.mjs, tested) + mod (hooks/register.tsx + hooks/lib/terms.ts, live tips) + tests/ + evals/; state in ~/.q-coach/
│   └── q-advisor/                # Mod only (hooks/register.tsx + hooks/lib/)
├── docs/
│   ├── guides/                   # How-to guides (see Docs below)
│   ├── images/                   # README banner; icons/ holds every plugin icon (SVG + png/ exports)
│   └── playground/               # Scratch notes
├── LICENSE                       # MIT; each plugin folder carries a copy
└── TODOS.md                      # Ideas for upcoming plugins
```

Files at the repository root (`README.md`, `docs/`, `TODOS.md`, `.claude/`) are never installed. Everything a user receives must be inside the plugin's folder. A plugin can also ship `skills/`, `agents/`, `commands/` and `.mcp.json`; see [Adding a plugin](docs/guides/adding-a-plugin.md).

## Design system

Plugins that serve a UI (the q-graph viewer, the q-pilot inspector) share one token sheet, `shared/ui/q-theme.css`: cool neutrals, one accent, light and dark (`prefers-color-scheme`, or `data-theme` on `<html>`). Every token starts with `--q-`. Because each plugin installs on its own, the sheet is copied into the plugin by `node scripts/sync-ui.mjs`; the copies are generated (do not edit them) and CI runs `node scripts/sync-ui.mjs --check` to fail on drift. Rules: kind colours (`--q-k-*`) mark graph kinds only (main, subagent, teammate, tool, skill, mcp, rule); UI chrome and "running" use `--q-accent`; success, warning and error use `--q-ok`, `--q-warn`, `--q-bad`. Every plugin has an icon in `docs/images/icons/` (dark dotted tile, amber q, one glyph per plugin); the sync script also copies a UI plugin's icon in as its favicon and header mark. Terminal UI uses the host's theme keys instead. Details in [Design system](docs/guides/design-system.md).

## Docs

| Guide | Covers |
|-------|--------|
| [Adding a plugin](docs/guides/adding-a-plugin.md) | Plugin types (mod, skills, agents, commands, MCP), folder layout, registering it in the marketplace |
| [Developing a mod](docs/guides/developing-a-mod.md) | The files a mod needs, loading, type-checking, testing, debugging |
| [Marketplace and release](docs/guides/marketplace.md) | Installing from the local folder or GitHub, publishing, versioning and tagging |
| [Command cheat sheet](docs/guides/commands.md) | Every command, grouped: create, run, check, test, marketplace, install, release |
| [Design system](docs/guides/design-system.md) | The shared `--q-*` tokens, colour rules, the sync script, terminal theme keys |
| [Writing a skill](docs/guides/writing-a-skill.md) | Descriptions as routers, slash-only vs model-invoked, size, evidence, gates, names, attribution, evals |
| [Evals and benchmarking](docs/guides/evals.md) | `claude plugin eval` suites (trigger vs output), grader rules, `scripts/eval-summary.mjs` verdicts, latest q-engine results |
| [Claude Code tools](docs/guides/claude-code-tools.md) | Built-in and MCP tools, skills, when to use each, rules of tool use, permissions |

## License

[MIT](LICENSE). Every plugin folder ships its own copy, because files at the repository root are never installed. A plugin that adapts third-party material lists it in its own `NOTICE` (see [q-engine](plugins/q-engine/NOTICE)); repo-only tooling such as `.claude/skills/` is covered by the root [NOTICE](NOTICE).
