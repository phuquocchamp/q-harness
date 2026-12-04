<img src="../../docs/images/icons/q-pilot.svg" width="72" alt="" align="right">

# q-pilot

**Tell it a task, watch it happen in a real browser.** Claude writes the task, Jev (TypeSafe) picks every click, Playwright executes it, and a live dashboard shows each step.

**Version** 0.12.0 · Part of [q-harness](../../README.md) · [Full reference](docs/reference.md)

## Three ways to use it

| Mode | Command | Who decides the result |
|------|---------|------------------------|
| **Task** | `/q-pilot task "find one-way flights from Zurich to London on 20 September"` | Optional checks; otherwise Claude confirms on the page |
| **Test** | `/q-pilot test "buy coffee beans and check the total"` | Code grades the checks Claude wrote before the run. Never Jev. |
| **Saved flow** | `/q-pilot flows save` after a passing test | Replays with no model call at the end of a turn that changed UI files |

Claude also runs a test by itself after it builds or changes UI, so "it works" comes with a run behind it.

## How a run goes

1. Claude writes the task: start URL, goal, the values to type, and checks.
2. Jev picks each step (about 0.3 s a step). Playwright does it.
3. When Jev is stuck (a loop, a picker, a CAPTCHA), a helper model (Haiku) answers first, then your session, with the browser still open.
4. The **dashboard** (`http://127.0.0.1:8767`) shows each decision live. You can Pause, step, Take control or Stop, and review past runs.

## Install

```text
/plugin install q-pilot --marketplace phuquocchamp/q-harness
```

You also need:

- **Playwright**: `npm install -g playwright && npx playwright install chromium` (or the project's own).
- **A TypeSafe API key**: the `jevApiKey` option in `/plugin`, or `TYPESAFE_API_KEY` in your shell.

Add `.q-pilot/runs/` and `.q-pilot/settings.local.json` to `.gitignore`.

## Commands

| Command | What it does |
|---------|--------------|
| `/q-pilot task "<prompt>"` | Run a browser task |
| `/q-pilot test "<prompt>"` | Test a UI feature |
| `/q-pilot dashboard` | Open the dashboard |
| `/q-pilot flows [save\|run\|record\|accept\|export]` | Manage saved flows |
| `/q-pilot config [set\|unset\|explain]` | Settings (`helper`, `vision`, `inspector`, `mode`…) |
| `/q-pilot init` | Write a starter config and flow |

## Good to know

- A task without checks proves nothing: `done` only means Jev said so.
- Secrets (`$env:` values) are never sent to Jev, and runs that type them take no screenshots.
- Travel sites often show a bot wall. q-pilot stops and asks you to solve it. Attaching your own Chrome (`cdpUrl`) helps.
- The page snapshot does not see iframes, shadow roots, canvas or file uploads.
