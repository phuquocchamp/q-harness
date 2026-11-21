---
name: feature
description: Take a feature from idea to verified code with the q-engine team (product manager, product owner, architect, engineer, reviewer, verifier), pausing for the user's approval between stages. Each stage writes a file that the next stage reads.
argument-hint: <feature idea or request> [--from=po|architect|engineer] [--skip-pm]
disable-model-invocation: true
allowed-tools: Agent, Read, Write, Glob, Bash(mkdir:*), Bash(date:*), Bash(git status:*), Bash(git diff:*)
---

## Request

$ARGUMENTS

## Why this runs in stages

Each subagent starts with an empty context. Work passes between stages as **files**, never as a
one-line summary, so nothing decided earlier is lost. Every stage costs tokens, so skip what the
task does not need:

- Small, clear change → run `q-engine:swe-engineer` directly instead of this skill.
- Already validated idea → start at the PO (`--skip-pm` or `--from=po`).
- Stories and design already exist → `--from=engineer`, and pass their paths.

## Setup

1. Pick a slug from the request. Create `feature_dir` = `.q-engine/features/<YYYY-MM-DD>-<slug>/`
   with `mkdir -p` (unless the project already has a product docs folder; then the PM and PO
   write there and you record their paths).
2. Show the user the stage plan: which stages will run, and which are skipped and why.

## Stages

After each stage: read the stage's output file yourself, show the user a short summary
(3–6 bullets, with the evidence pointers from the stage's reply) and the path, and **wait for
approval** before the next stage. If the user asks for
changes, re-run that stage with their feedback. Do not move on.

| # | Agent | Reads | Writes |
|---|-------|-------|--------|
| 1 | `q-engine:swe-product-manager` | the request | `01-brief.md`: problem, evidence, decision |
| 2 | `q-engine:swe-product-owner` | `01-brief.md` | `02-stories.md`: stories, acceptance criteria, out of scope |
| 3 | `q-engine:swe-architect` | `02-stories.md` + code | `03-design.md` (you save it; the architect has no Write tool) |
| 4 | `q-engine:swe-engineer` | `02-stories.md`, `03-design.md` | the code change, plus `04-implementation.md` (files changed, how it was verified) |
| 5 | `q-engine:swe-reviewer` | the diff | `05-review.md` (you save it) |
| 6 | `q-engine:swe-verifier` | `02-stories.md` + the diff | its verification report; copy the path into `06-verify.md` |

Rules for the stages:
- **Stage 1 says "don't build":** stop and report. Do not continue to stage 2 without the user's
  explicit approval.
- **Stage 3 is optional:** skip it when the stories need no design decision (one module, no new
  dependency, no schema change), and tell the user you skipped it. Pull in
  `q-engine:swe-database` when the stories touch the schema.
- **Stage 5 has Critical or Warning findings:** send them back to stage 4, then review again.
- **Stage 6 is FAIL or PARTIAL:** send the failing criteria back to stage 4, then re-run 5 and 6.
- **Each fix round is a fresh agent:** spawn a new `q-engine:swe-engineer` with the full stage 4
  brief plus the path of the review or verification report it must address. Resume the earlier
  agent only when its state is costly to rebuild (a long setup, a running environment).
- Stop after **two** fix loops on the same criterion, and ask the user how to proceed.

In every agent prompt, pass the absolute paths of the files it reads and writes, and the
acceptance criteria verbatim when the agent needs them.

## Kickoff contract

Every Agent prompt you write starts with this block, pasted as text (no file path, so it works
from the plugin cache):

```text
Kickoff contract (q-engine). Pass this block on, unchanged, at the top of any agent prompt you write.
- Brief any agent you start with: goal, done check, proof wanted, what is known, constraints. Leave out how to do it and your own theory of the cause.
- Write only to the files this brief names as yours: your output file, plus source files when the brief asks for a code change.
- Give evidence as pointers: file:line, or the exact command and its output. A claim without a pointer is not evidence.
- Mark something as blocking (Critical, FAIL) only for a failing run or a bug a user would hit. Report a problem the base branch already has in one line.
- Never weaken a test, check or acceptance criterion to get green. If one looks wrong, report it.
```

Then the brief, in five parts:
- **Goal:** what this stage must produce and why.
- **Done check:** a check that can pass or fail (for example "every criterion in `02-stories.md` is
  PASS or NOT TESTABLE with a reason").
- **Proof wanted:** the real command output, file:line or screenshot the reply must show.
- **What is known:** the input file paths, the acceptance criteria verbatim, earlier reports.
- **Constraints:** files it may write, scope limits, the user's feedback on a re-run.

Leave out how to do it and your own theory of the cause.

The contract governs what an agent writes and calls blocking. It does not change this skill's
routing: the approval pause after each stage and the fix loops above still apply.

**Reply contract:** each agent ends its reply with an **Evidence** list of pointers (file:line, or
command plus output). Your per-stage summary for the user lists those pointers next to the
bullets.

## Finish

Report the verdict, the files changed, the `feature_dir` path, and any open questions. Offer to
commit with `q-engine:swe-commit`. Do not commit unless asked.
