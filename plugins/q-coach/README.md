<img src="../../docs/images/icons/q-coach.svg" width="72" alt="" align="right">

# q-coach

> Part of [q-harness](../../README.md), a collection of Claude Code plugins by [**phuquocchamp**](https://github.com/phuquocchamp)

**A prompt and English coach for people who code by prompting in their second language.** `/q-coach:review` reads the prompts you typed in this workspace, finds the habits that cost you extra turns, and shows each one with your own prompts rewritten. Fixes are ranked by their effect on the result: a missing goal or done check first, then the precise technical term, and grammar last.

**Version** 0.2.0 · **Author** phuquocchamp · **License** MIT

## What it ships

| Skill or command | What it does |
|-------|--------------|
| `/q-coach:review [today\|week\|N\|file:PATH] [lang=vi\|en] [all]` | Reviews your prompts from the last week (default), today, the last N, or a file. Reports the top 3 habits with before/after rewrites, words to learn, a one-line grammar note and your progress since the last review. `lang=vi` (default) explains in Vietnamese and gives every suggested phrasing in English; `lang=en` is English only. `all` also reads sub-folders of the workspace. |

| `/q-coach-tips [on\|shadow\|off\|stats\|mute <rule>\|unmute <rule>\|reset]` | Live tips while you type (the mod). `stats` (default) shows the mode, the counts per rule and the project terms. |

The review runs only when you type it (`disable-model-invocation`), so it never competes with your work skills.

## Live tips (mod)

While you type, q-coach underlines a phrase that has a more precise form and draws the fix as a dim hint after it. The top tip also shows in a band above the prompt, framed in the color of its kind (precise term, vague verb, grammar, spelling):

```
    install   q-coach: Tab replaces "consider to install"
╭──────────────────────────────────────────────────────────────────────────────────────────╮
│ ✎ precise term  consider to install → install  "Consider" only means…  [ Apply ] [ Wrong tip ] │
╰──────────────────────────────────────────────────────────────────────────────────────────╯
❯ please consider to install → install
```

- **Tab** applies the fix right after you type the last word of the phrase: q-coach offers it as a typeahead row, and taking that row replaces the whole phrase (`please consider to install` → `please install `).
- **Apply** rewrites the phrase, only if it is still in the draft. **Wrong tip** mutes that rule for good (`/q-coach-tips unmute <rule>`). In the terminal, ctrl+x tab moves the focus to the band.
- Typing `handle`, `improve` or `enhance` adds precise verbs to the typeahead; a known typo adds its fix.
- Rules: `consider-to`, `debounce`, `not-merged` (terms); `handle-it`, `improve-it` (vague verbs, no Apply: only you know the target); `phase`, `lets` (grammar); `typo` (spelling). Each rule has tests for normal English it must not flag ("error handling", "consider using", "rephrase this"). Code in backticks, URLs and paths are never checked.
- Everything is local rule matching on your machine: no model call, no store write on a keystroke, and the prompt you send is never changed unasked.
- **Shadow mode is the default.** It shows nothing and counts what each sent prompt still holds. Turn tips on with `/q-coach-tips on` or the `tips` option.
- Counts per rule (seen in a sent prompt, shown, applied, wrong) and muted rules live in the mod's own store, not in `~/.q-coach/`.
- Subagent task prompts (`agent.spawn`) are read, never rewritten, for identifiers in backticks: the project's own vocabulary, listed by `/q-coach-tips stats`.

## Tests

```bash
claude plugin validate ./plugins/q-coach
claude plugin test ./plugins/q-coach        # rules, false positives, the mod on a fake host
npx -p typescript tsc -p plugins/q-coach    # after the mod has loaded once
node --test plugins/q-coach/skills/review/scripts/*.test.mjs
```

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

Next: a structure tip after each turn (no goal, no done check) judged by a cheap model, and feeding the tips' counts into `/q-coach:review`; see [TODOS.md](TODOS.md).
