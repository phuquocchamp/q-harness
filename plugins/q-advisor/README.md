<img src="../../docs/images/icons/q-advisor.svg" width="72" alt="" align="right">

# q-advisor

**Is this still the right model, the right session, and enough room in the context?** q-advisor watches the session and, when it matters, suggests one thing: compact, start fresh, or switch model.

**Version** 0.1.0 · Part of [q-harness](../../README.md) · [Full reference](docs/reference.md) · Starts in **shadow mode** (logs only, shows nothing)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="images/supervision-loop-dark.png">
  <img alt="The supervision loop: the developer prompts the coding agent (System 2); at five checkpoints the agent asks Jev (System 1) a typed question and gets a probability back; only a vague prompt and a moment that needs a decision reach the developer." src="images/supervision-loop-light.png" width="100%">
</picture>

## What you get

- **Focused autocompact**: when Claude Code compacts on its own, it keeps the plan, decisions and changed files.
- **Compact advice** at 60% context when the task is done, 80% when it is not.
- **New-task advice**: suggests `/clear` with a handoff note when your prompt starts something unrelated.
- **Model fit**: suggests `/model` when the task and the model are far apart (Opus for a rename, Haiku for architecture).
- **A band above the prompt** with the advice, an action button and Dismiss.

Rules decide the numbers. TypeSafe's Jev makes the judgement calls (Haiku when there is no Jev key).

## Commands

| Command | What it does |
|---------|--------------|
| `/q-advisor` | Session report and the advice for now |
| `/q-advisor on\|shadow\|off` | Set the mode |
| `/q-advisor compact` | Compact now, keeping the focus |
| `/q-advisor stats` | What it would have advised so far |
| `/q-advisor config [key value]` | Thresholds and options |

## Install

```text
/plugin install q-advisor --marketplace phuquocchamp/q-harness
```

Optional: set `jevApiKey` in `/plugin` (or `TYPESAFE_API_KEY`). Run `/q-advisor on` when the shadow stats look right.

## Good to know

- Where an organization manages Claude Code, focused autocompact does not run. Use `/q-advisor compact`.
- With `jev off`, nothing leaves your machine.
- It only suggests; you decide.
