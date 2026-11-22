---
name: swe-core
description: "Load before you write, change, fix, refactor or review code, even a small function. Use whenever the user asks to implement a function or feature, fix a bug, refactor or clean up code, or review a diff. Keeps the change minimal and surgical, states assumptions instead of guessing, and defines a check that proves it works. Do NOT use for questions that need no code, such as explaining a concept or comparing tools."
---

<!-- Adapted from the "Karpathy guidelines" by forrestchang (github.com/forrestchang/andrej-karpathy-skills), MIT License. -->

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

When running as a subagent, you cannot ask mid-run: return the question with your proposed
default instead.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

## 5. Comments

- Write comments only when the code cannot say it: the why, a non-obvious constraint, a workaround.
- Keep them short (one or two lines) and in the language the codebase already uses for comments.
- Worth keeping: why the code is this way rather than what it does, constraints the code cannot
  show (an external API's limits, an ordering requirement), links to the issue or ticket.
- Encode a constraint as a type, a test or a lint rule where you can, so it is enforced instead
  of only described.
