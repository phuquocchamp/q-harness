<img src="../../docs/images/icons/q-engine.svg" width="72" alt="" align="right">

# q-engine

**A small software team you can delegate to.** Eight subagents, one per role. Each works in its own context, so the reviewer didn't write the code. Work passes between them as files.

**Version** 0.4.0 · Part of [q-harness](../../README.md) · [Full reference](docs/reference.md)

## Agents

| Agent | Use it when |
|-------|-------------|
| `swe-product-manager` | "Is this worth building?" Research, proposal, MVP scope |
| `swe-product-owner` | "What counts as done?" User stories and acceptance criteria |
| `swe-architect` | "What's wrong with this design?" Argues both sides, gives a verdict |
| `swe-database` | Schema, migrations, slow queries |
| `swe-engineer` | Implement a story, a design, or a bug with a known cause |
| `swe-debugger` | A failure with an unknown cause: reproduce, root cause, smallest fix |
| `swe-reviewer` | After any code change. Triggers on its own |
| `swe-verifier` | Before "done": checks each criterion with evidence |

Ask for one by role ("have the architect review this"), or use `@agent-q-engine:swe-architect`.

## Workflows (type them)

| Command | What it does |
|---------|--------------|
| `/q-engine:feature <idea>` | PM → PO → architect → engineer → reviewer → verifier, pausing for your approval after each stage |
| `/q-engine:reproduce-bug <url> <bug>` | Ranks root causes, reproduces the bug in a real browser, proposes a fix |
| `/q-engine:interrogate <claim>` | 2-3 reviewers on different models; keeps only findings that reproduce |
| `/q-engine:benchmark-checklist <claim>` | Vets a measured number before you report it |

Skills Claude loads on its own: `swe-core` (surgical changes, stated assumptions), `swe-docs`, `swe-commit`, `playwright-cli`.

## Rules

A SessionStart hook loads the files in `rules/` into every session, so they hold even when no skill is loaded:

| Rule | What it says |
|------|--------------|
| `code-changes` | Every changed line traces to the request; no extras, no drive-by edits |
| `comments` | Comment only when the code cannot say it; never trust a comment over the code |
| `git` | No commit unless asked, no `git add -A`, no secrets, no `--no-verify`, no rewriting pushed history |
| `testing` | Never weaken a test or criterion to pass; check the real thing |
| `writing` | No em dash, en dash, ` -- ` or middle dot as a separator |

## When it pays off

Subagents cost tokens. Skip them for a typo. Use `swe-reviewer` before a merge, `swe-debugger` for a bug you can't explain, `/q-engine:feature` for a vague idea.

## Install

```text
/plugin install q-engine@q-harness
```

- Browser work needs `npm install -g @playwright/cli@latest`.
- Apps behind a login: set `QE_STORAGE_STATE`, or `QE_APP_USER` and `QE_APP_PASSWORD`.
- Add `.q-engine/` to `.gitignore`.

## Evals and credits

`evals/` holds trigger and output suites; see [Evals](../../docs/guides/evals.md). `playwright-cli`, `swe-core` and `benchmark-checklist` are adapted from open-source work; see [NOTICE](NOTICE).
