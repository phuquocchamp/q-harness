<img src="../../docs/images/icons/q-coach.svg" width="72" alt="" align="right">

# q-coach

**A prompt and English coach for people who code by prompting in their second language.** It finds the habits that cost you extra turns and rewrites your own prompts to show the fix.

**Version** 0.3.0 · Part of [q-harness](../../README.md) · [Full reference](docs/reference.md)

## Review your prompts

```text
/q-coach:review [today|week|N] [lang=vi|en]
```

Reads your prompts in this workspace and reports the top 3 habits with before/after rewrites, words to learn and your progress. Fixes are ranked by effect:

| Issue | Example fix |
|-------|-------------|
| No goal | "look at the login" → "Find why login returns 500 for new users" |
| No done check | "fix the login" → "… The login test passes" |
| Vague verb | "improve it" → say what better means |
| Wrong term | "call the API once after typing stops" → *debounce* |
| Grammar | Last, one line |

`lang=vi` (default) explains in Vietnamese; every suggested phrasing stays in English.

## Live tips while you type

q-coach underlines a phrase with a more precise form (`consider to install` → `install`). **Tab** applies it; **Wrong tip** mutes that rule.

Tips start in **shadow mode** (count only, show nothing). Turn them on with `/q-coach-tips on`; see counts with `/q-coach-tips stats`.

## Install

```text
/plugin install q-coach@q-harness
```

## Your data

Everything stays on your machine. Live tips are local rule matching, with no model call. Reviews redact keys and emails, and progress lives in `~/.q-coach/`.
