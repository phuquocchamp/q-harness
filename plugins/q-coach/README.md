<img src="../../docs/images/icons/q-coach.svg" width="72" alt="" align="right">

# q-coach

> Part of [q-harness](../../README.md), a collection of Claude Code plugins by [**phuquocchamp**](https://github.com/phuquocchamp)

**A prompt and English coach for people who code by prompting in their second language.** `/q-coach:review` reads the prompts you typed in this workspace, finds the habits that cost you extra turns, and shows each one with your own prompts rewritten. Fixes are ranked by their effect on the result: a missing goal or done check first, then the precise technical term, and grammar last.

**Version** 0.1.0 · **Author** phuquocchamp · **License** MIT

## What it ships

| Skill | What it does |
|-------|--------------|
| `/q-coach:review [today\|week\|N\|file:PATH] [lang=vi\|en] [all]` | Reviews your prompts from the last week (default), today, the last N, or a file. Reports the top 3 habits with before/after rewrites, words to learn, a one-line grammar note and your progress since the last review. `lang=vi` (default) explains in Vietnamese and gives every suggested phrasing in English; `lang=en` is English only. `all` also reads sub-folders of the workspace. |

It runs only when you type it (`disable-model-invocation`), so it never competes with your work skills.

## What it checks

| Issue | Impact | Example fix |
|-------|--------|-------------|
| No goal | high | "look at the login" → "Find why login returns 500 for new users" |
| No done check | high | "fix the login" → "… The login test passes and I can log in as demo@local" |
| Missing constraint | high/medium | add scope, files, what must not change |
| Ambiguous reference | medium | "this file", "that bug" → name it |
| Vague verb | medium | "improve", "clean up" → say what better means |
| Wrong term | medium | "call the API once after typing stops" → *debounce* |
| Grammar | always low | one line, the most frequent pattern |

Short replies inside a conversation ("yes", "continue") are counted, not graded.

## Your data

- Prompts are read from `~/.claude/projects/<workspace>/*.jsonl`, for the current workspace only. Tool output, commands and system text are skipped.
- Keys, tokens, passwords and emails are redacted before the model sees the prompts.
- State lives in `~/.q-coach/`: `progress.json` (counts per review) and `glossary.md` (terms you are learning, with spaced repetition). The skill asks before it creates the folder. Nothing leaves your machine except the normal Claude session.

## Evals

`evals/` holds 6 output cases with fixture prompts (`file:prompts.txt`): a missing done check ranked above grammar, `debounce` suggested for a long description, a clear prompt with only grammar errors kept low, ambiguous references flagged, a conversation reply not graded, and a secret never echoed.

```bash
claude plugin eval plugins/q-coach --tag output --ablation none --runs 3 -j 3 \
  --trust-plugin --scaffold --allow-tools "Bash(node:*)" \
  --model sonnet --judge-model sonnet --max-cost-usd 3 --threshold 0 --json coach.json
node scripts/eval-summary.mjs coach.json --markdown
```

The cases run one arm: without the plugin the slash command does not exist. See [docs/guides/evals.md](../../docs/guides/evals.md).

## Roadmap

An in-flow tip after each turn (a rate-limited band like q-advisor, shadow mode first) is phase 2; see [TODOS.md](TODOS.md).
