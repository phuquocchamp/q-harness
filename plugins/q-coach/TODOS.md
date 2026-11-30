# q-coach TODOS

## Phase 2: in-flow tips
- ~~2a: live tips while typing~~: 0.2.0 (prompt.edit decorations, band with Apply and Wrong tip, typeahead rows; local rules; shadow by default).
- ~~2b: feedback loop~~: 0.2.0 (seen, shown, applied, wrong per rule; Wrong tip mutes).
- ~~2c: project terms from subagent prompts~~: 0.2.0 (agent.spawn, read only; listed in stats). Next: offer them in the typeahead.
- A structure tip at the turn boundary (no goal, no done check), judged by a cheap model (Jev or Haiku) after Claude answers, never on UserPromptSubmit (no added latency); rate-limited, with a snooze.
- ~~Typos beyond a fixed list~~: 0.3.0 (`near-typo`, one edit from a common coding word). Next: let the review skill add the user's frequent misses to the known list.
- Read the user's `~/.q-coach/glossary.md` terms into the live rules, and write applied/wrong back to it (the mod's `$.fs` may be limited to the workspace; check first).
- Measure the shadow counts for a week before suggesting `on` as the default.
- `handle-it` and `improve-it` also match at the end of the draft, so the tip flashes while you are still typing, and they flag short replies ("ok handle it") that the review does not grade. Wait for a pause or skip short drafts.
- After Apply, `$.prompt.fill` with `replace` may move the cursor to the end; keep it where it was.

## Later
- Outcome metric: re-prompt rate ("no, I mean ...") and turns until done, compared with the user's own baseline.
- ~~A "wrong tip" button that feeds a do-not-suggest list~~: 0.2.0 for live tips (mutes the rule).
