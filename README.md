# q-harness

![q-harness: a marketplace of plugin harnesses that equip Claude Code for real software engineering work](docs/images/q-harness.png)

> Claude Code plugins for real software engineering work, by [**phuquocchamp**](https://github.com/phuquocchamp)

Each plugin installs on its own. Pick the ones you need.

## Plugins

| Plugin | Version | Type | What it does |
|--------|---------|------|--------------|
| <img src="docs/images/icons/q-panel.svg" width="20" alt=""> [`q-panel`](plugins/q-panel/README.md) | 0.4.0 | mod | Shows each Bash call and file edit as a clear panel, plus the branch and worktree of each agent |
| <img src="docs/images/icons/q-pilot.svg" width="20" alt=""> [`q-pilot`](plugins/q-pilot/README.md) | 0.12.0 | mod, skill | Runs browser tasks and UI tests from a prompt; a live dashboard shows every step |
| <img src="docs/images/icons/q-graph.svg" width="20" alt=""> [`q-graph`](plugins/q-graph/README.md) | 0.3.0 | mod | Draws the subagents, teammates and Workflow runs of a session as a live graph |
| <img src="docs/images/icons/q-advisor.svg" width="20" alt=""> [`q-advisor`](plugins/q-advisor/README.md) | 0.1.0 | mod | Tells you when to compact, clear or switch model, and focuses autocompact |
| <img src="docs/images/icons/q-engine.svg" width="20" alt=""> [`q-engine`](plugins/q-engine/README.md) | 0.4.0 | agents, skills, hooks | A software team as subagents (PM to verifier) with feature and bug workflows |
| <img src="docs/images/icons/q-explain.svg" width="20" alt=""> [`q-explain`](plugins/q-explain/README.md) | 0.1.1 | skills | Explains a topic as plain English, a diagram, an interactive page or a video |
| <img src="docs/images/icons/q-coach.svg" width="20" alt=""> [`q-coach`](plugins/q-coach/README.md) | 0.3.1 | skill, mod | Coaches your prompts and technical English, with live tips while you type |

## Install

In a Claude Code session:

```text
/plugin install q-panel --marketplace phuquocchamp/q-harness
```

Or from your shell:

```bash
claude plugin marketplace add phuquocchamp/q-harness

# one plugin
claude plugin install q-panel@q-harness

# all plugins
for p in q-panel q-pilot q-graph q-advisor q-engine q-explain q-coach; do claude plugin install $p@q-harness; done
```

Then run `/reload-plugins`.

```bash
claude plugin marketplace update q-harness && claude plugin update q-panel   # update
claude plugin uninstall q-panel                                              # remove
```

## Contribute

See [Contributing](docs/guides/contributing.md): clone, load a plugin from disk, test, release.

| Guide | Covers |
|-------|--------|
| [Adding a plugin](docs/guides/adding-a-plugin.md) | Plugin types, folder layout, registering it |
| [Developing a mod](docs/guides/developing-a-mod.md) | Files a mod needs, loading, testing, debugging |
| [Writing a skill](docs/guides/writing-a-skill.md) | Descriptions, size, gates, names, evals |
| [Evals](docs/guides/evals.md) | `claude plugin eval` suites and how to read results |
| [Marketplace and release](docs/guides/marketplace.md) | Publishing, versioning, tagging |
| [Design system](docs/guides/design-system.md) | Shared `--q-*` tokens and icons |
| [Command cheat sheet](docs/guides/commands.md) | Every command on one page |
| [Claude Code tools](docs/guides/claude-code-tools.md) | Built-in and MCP tools, when to use each |

## License

[MIT](LICENSE). Each plugin ships its own copy; adapted third-party material is listed in the plugin's `NOTICE`.
