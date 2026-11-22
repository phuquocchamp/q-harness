# q-coach TODOS

## Phase 2: in-flow tip
- A mod band at the turn boundary, like q-advisor: one high-impact tip, rate-limited (at most one every N turns), shadow mode first, a snooze command.
- Judged by a cheap model (Jev or Haiku) after Claude answers, never on UserPromptSubmit (no added latency).

## Later
- Outcome metric: re-prompt rate ("no, I mean ...") and turns until done, compared with the user's own baseline.
- A "wrong tip" button that feeds a do-not-suggest list.
