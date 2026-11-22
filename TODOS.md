# Q-HARNESS



## Features Suggestion

1. ~~Bash command highlight panel~~: done in q-panel (Bash and file panels, collapsible code blocks in replies)
2. Jev Suggestion Decision: designed in [q-advisor](plugins/q-advisor/README.md)
- Suggest when to change model for tasks
- Suggest for context management:
  - When to start new session
  - When to compact session
  - With the `big plan`, `loop`, `goal` suggest to 
3. ~~Visualize subagents and agent teams~~: q-graph 0.1 (roster band, needs-you alert, graph pane); roadmap in [q-graph](plugins/q-graph/README.md)
4. ~~E2E evidence gate~~: q-pilot 0.1 (flows replayed at turn end with a turn.complete fallback, Jev records and heals, code `verify` decides); it replaced q-e2e 0.1 (Playwright specs, Jev triage, Haiku healer). Follow-ups in [q-pilot TODOS](plugins/q-pilot/TODOS.md)

## Harness backlog (from the skills, marketplace and pstack research, 2026-11-22)

Done on `feature/q-engine-evals-benchmark`: per-plugin CHANGELOGs, version/lint/bump checks in CI and pre-push, release script and skills, swe-docs, interrogate, pstack rules in the swe-* agents, q-explain, evals and `eval-summary.mjs`.

- Add the `ANTHROPIC_API_KEY` repository secret and run `gh workflow run evals.yml -f plugin=q-engine -f tag=needs-git` for `output-commit-discipline`.
- Harder output evals that the no-plugin arm fails (current ones are at ceiling or inside the noise). The swe-core preload itself is confirmed for subagents (swe-engineer, swe-reviewer) but not for `claude --agent` main-thread mode.
- Back-tag current releases (`git tag <name>--vX.Y.Z <sha>`) so changelog compare links work, or start tagging from the next release.
- P2 from pstack: `recall` / `reflect` (reuse q-graph's transcript parsing), `decision-log`, a per-role model rule for q-engine (`model` + `effort` per Agent call).
- `explain-diagram` does not fire on its implicit trigger ("more than about 3 paragraphs"): decide whether to drop that clause or make it explicit, then rerun `output-diagram-flow`.

- q-coach: `output-ambiguous-reference` passes 4/7 after the anti-over-flagging rule; make the reference check sturdier without bringing the over-flagging back. Phase 2 band is in plugins/q-coach/TODOS.md.
