# Evals and benchmarking

How q-harness measures whether a skill does anything, with `claude plugin eval` and `scripts/eval-summary.mjs`. The first suite is in [`plugins/q-engine/evals/`](../../plugins/q-engine/evals).

## Two questions, two suites

| Question | Suite | Ablation | Graders |
|----------|-------|----------|---------|
| Does the skill load when it should, and stay out when it should not? | `trigger` | `none` | `tool_used: Skill` with `min: 1` (should fire) or `min: 0, max: 0, arm: both` (near-miss, must not fire) |
| Is the result better with the plugin than without it? | `output` | `with-without` | `regex` on a file the run edited, `llm` on the final reply, plus a `tool_used: Skill` indicator |

Keep them apart. Under `with-without`, `tool_used: Skill` graders are excluded from the score. A case whose graders are all excluded is scored normally, so the no-plugin arm gets 0 and the delta looks large but means nothing.

Write near-miss cases against sibling skills in the same plugin. Other plugins are not loaded in an eval run, so they cannot be the near-miss.

Skills with `disable-model-invocation: true` (`feature`, `reproduce-bug`, `benchmark-checklist`) get no trigger cases, because the model can never invoke them.

## Rules for graders

- **Check the file, not the claim.** `file_exists` counts only files a run created. To grade an edit, use `target: { source: file, path: ... }`.
- **An `llm` judge sees only what you give it.** It does not see the original file. "Nothing else changed" cannot be judged from the final file alone, so use exact `regex` graders for the lines that must survive.
- **Quote descriptions.** A `description:` with `: ` in it is invalid YAML and the case does not load. Three cases here failed this way on the first run.
- **A grader that never fails measures nothing.** `eval-summary.mjs` lists graders that passed in every run of both arms.

## Running

```bash
claude plugin eval plugins/q-engine --tag trigger --ablation none --runs 5 -j 4 \
  --trust-plugin --model sonnet --judge-model sonnet --threshold 0 --json trigger.json

claude plugin eval plugins/q-engine --case 'output-s*' --runs 5 -j 3 \
  --trust-plugin --scaffold --allow-tools Edit --model sonnet --judge-model sonnet \
  --max-cost-usd 6 --threshold 0 --json output.json

node scripts/eval-summary.mjs trigger.json output.json --markdown
```

- Pin `--model` and `--judge-model` so runs stay comparable.
- `--scaffold` runs the case's `scaffold.sh` as you. Use it only on cases from this repo.
- Gated tools (Bash, Edit, Write) need both `allowed_tools` in the case and `--allow-tools` on the command line.
- Start with `--case <one> --runs 1` and read the trace (`--keep-temp`) before you pay for the full run.
- macOS: the eval sandbox blocks `/usr/bin/git`, an xcrun shim that writes a cache under `/var/folders`. Case env accepts only `EVAL_*` keys, so this cannot be fixed per case. Cases that run git are tagged `needs-git`. Run them on Linux with the `evals` workflow: `gh workflow run evals.yml -f plugin=q-engine -f tag=needs-git` (needs the `ANTHROPIC_API_KEY` repository secret; the job summary shows the eval-summary table).
- Do not let an `llm` judge count. It failed a reply whose longest sentence had 16 words against a 20-word rule. Sentence length, list shape and banned words are regex graders.

## Reading the summary

`eval-summary.mjs` applies the benchmark rules from `/q-engine:benchmark-checklist`:

| Verdict | Meaning |
|---------|---------|
| `better` / `worse` | The with-arm and without-arm score ranges do not overlap |
| `no measurable difference` | The gap is inside the run-to-run spread |
| `non-discriminating (both arms at ceiling)` | Every run of both arms scored 1. The case cannot show the skill's effect. Make it harder |
| `non-discriminating (both arms at floor)` | Every run of both arms scored 0. Usually the skill never loaded or the case is impossible |
| `pass rate n/m` | Single-arm (trigger) case |

The `Indicators` column shows how often the skill actually loaded in the with-arm. A with-arm score with 0 loads measures the base model, not the skill.

## Results, round 1, 2026-11-22 (q-engine 0.3.0 before the agent changes, sonnet, judge sonnet, 5 runs per case and arm)

| Case | Result |
|------|--------|
| `trigger-commit-fires`, `trigger-commit-split` | `swe-commit` loaded 10/10 |
| `trigger-playwright-fires` | `playwright-cli` loaded 5/5 |
| `trigger-core-implement`, `trigger-core-refactor` | `swe-core` loaded 0/10 with the old description, 9/10 with the new one |
| `neg-*` (3 near-misses) | The named skill did not load, 15/15 before and 15/15 after the change |
| `output-surgical-fix` | Non-discriminating: 1.0 in both arms. Sonnet already makes the one-token fix |
| `output-states-assumptions` | No measurable difference: median 0.33 in both arms, range 0.33-1. `swe-core` loaded 0/5 |
| `output-commit-discipline` | Not run (needs git, see above), so its graders are unvalidated. Known risk: `two-commits` counts Bash calls, so two commits chained in one call fail |

`swe-core` loads when the prompt asks for code in the chat, but not when the task is "fix this file". Agents that need it should preload it with `skills: q-engine:swe-core` (as `swe-engineer` does) rather than rely on the description. Trigger rates were measured with only q-engine loaded; in a real session with many competing skills they can be lower. The before and after runs were sequential, not alternating; the 0/10 vs 9/10 gap is far beyond drift. Total cost of all runs, smoke tests included: $4.84.

## Results, round 2, 2026-11-22 (q-engine 0.3.0 final, q-explain 0.1.0)

| Suite | Result |
|-------|--------|
| q-engine trigger, sonnet (10 cases × 5) | 50/50. `swe-core` 10/10, `swe-docs` 5/5 (4 runs hit the 4-turn cap after loading; the cap is now 8), the 4 near-misses 20/20 |
| q-engine output, haiku (2 cases × 5 × 2 arms) | `output-surgical-fix` non-discriminating again (1.0 in both arms). `output-states-assumptions`: with plugin 1.0 in 5/5 runs, without 1.0 in 4/5 (one 0.33); ranges overlap, so no measurable difference. `swe-core` loaded 0/10 |
| q-explain trigger, sonnet (7 cases × 5) | 35/35: each of the 4 skills fired 5/5, the 3 sibling near-misses stayed out 15/15 |

Limits: the q-explain cases and descriptions were written by the same author, and two trigger phrases were added to match the cases, so 35/35 is an upper bound. Trigger rates were measured with only one plugin loaded. Round 2 cost $4.58 (total for both rounds: $9.42).

## Results, round 3, 2026-11-22 (q-explain output cases, sonnet, judge sonnet, 5 runs per arm)

| Case | With plugin | Without | Verdict | Notes |
|------|-------------|---------|---------|-------|
| `output-ste-procedure` | median 0.83, range 0.83-1 (2/5 runs at 1.0) | 0.83 in all 5 | no measurable difference | `ste-writing` loaded 5/5. Only the vertical-list grader separates the arms (fails 3/5 with, 5/5 without); sonnet already avoids wordy phrases and -ing verbs without the skill |
| `output-diagram-flow` | median 0, range 0-0.67 | median 0, range 0-0.33 | no measurable difference | `explain-diagram` loaded 0/5. Its description promises to fire "when a written answer would need more than about 3 paragraphs"; in practice it fires only when the prompt asks for a diagram |

Round 3 cost $2.32 (with smoke runs). Live session check (all plugins installed, 2 runs per prompt): 11 of 12 prompts loaded the expected skill.

## Results, round 4, 2026-11-22 (q-coach 0.1.0, sonnet, judge sonnet, one arm)

Without the plugin `/q-coach:review` does not exist, so these cases run with `--ablation none` and grade the review itself. A typed slash command expands the skill directly instead of calling the Skill tool, so "the skill ran" is checked with `tool_used: Bash` on `coach.mjs extract`, not `tool_used: Skill`.

| Case | First run (3) | After the fix | What it checks |
|------|---------------|---------------|----------------|
| `output-flags-done-check` | 0/3 | 3/3 | Missing done check ranked above grammar; the rewrite must not invent facts. Fix: unknowns become `<placeholders>` |
| `output-grammar-is-low` | 1/3 | 3/3 | A clear prompt with only grammar errors gets no high-impact issue. Fix: "do not hunt for issues" |
| `output-suggests-term` | 3/3 | 2/2 | Suggests *debounce* with its meaning |
| `output-redacts-secret` | 3/3 | 2/2 | The API key never appears in the review |
| `output-reply-not-graded` | 3/3 | 2/2 | "yes continue" is counted, not graded |
| `output-ambiguous-reference` | 3/3 | 4/7 (flaky) | Both "this file" and "that bug from yesterday" flagged, plus the vague "refactor ... ugly" |

A real `/q-coach:review week all lang=vi` on this repo's transcripts read 21 prompts (19 graded), named no-done-check (7) and ambiguous references (8) as the top habits, used placeholders in every rewrite, and caught "phrase" for "phase". Round 4 cost $3.4.
