# Writing a skill

Rules for skills and agents in q-harness, distilled from the Claude Code docs, Anthropic's skill-creator, obra/superpowers, pstack and this repo's own evals. `node scripts/lint-skills.mjs` enforces the mechanical ones.

## 1. The description is the router

Only `name` and `description` are always in context. The model picks a skill from them alone.

- Lead with the user's own trigger words and say **when** to use it: "Use when the user says … or after …".
- Say what it is for in one clause. Never summarize the steps: the model follows the summary instead of the body.
- Route siblings away: "Do NOT use for X (use Y)".
- At most 1024 characters. Quote the value when it contains `: ` or ` #`, or the file is invalid YAML and never loads.

Evidence: `swe-core` said only what it was ("Behavioral guidelines to reduce common LLM coding mistakes") and loaded 0 times in 10 trigger evals. With "Load before you write, change, fix, refactor or review code … Use whenever …" it loaded 9 times in 10, and the near-miss cases still stayed out. See [evals.md](evals.md).

## 2. Model-invoked or slash-only

Every model-invoked skill adds a description that competes for routing. Default to slash-only for workflows the user starts on purpose:

```yaml
disable-model-invocation: true
```

q-engine's `feature`, `reproduce-bug`, `benchmark-checklist` and `interrogate` are slash-only. Model-invoked skills are knowledge the model should pull in by itself (`swe-core`, `swe-commit`, `swe-docs`, `playwright-cli`). pstack goes further: 57 of its 58 skills are slash-only.

A description is not a guarantee. In the output evals, `swe-core` never loaded during "fix this file" tasks. When an agent must follow a skill, preload it in the agent's frontmatter (`skills: q-engine:swe-core`).

## 3. Small body, detail on demand

- Keep SKILL.md under 500 lines as a table of contents. Put detail in `references/` (one level deep), deterministic steps in `scripts/` (run, not read), templates in `assets/`.
- Refer to bundled files with `${CLAUDE_SKILL_DIR}/…`, never an absolute path from your machine.
- Put judgement in the skill and arithmetic in a tested script (version math, drift checks, parsing).

## 4. Ground truth and evidence

- Read the code before you explain, draw or document it. Use real names.
- Only a run counts as proof. A self-report, "it compiles" or cached output does not. A result you could not check is NOT TESTABLE, never a pass.
- A check you have never seen fail proves nothing. Never weaken a check to get green.

## 5. Gates

Local, reversible steps run without asking. Show the exact change and get a yes before anything outward-facing or costly: push, tag, publish, a paid API call, a slow render, an install.

## 6. Names, attribution, versions

- One name everywhere: the skill's `name` equals its folder, an agent's `name` equals its file. A rename is a breaking change.
- Adapted third-party text needs a `NOTICE` block in its plugin: source, URL, upstream commit, license, `Modified:` line. CC-BY-SA and CC BY-NC-ND sources are ideas only.
- Any shipped change to a skill raises the plugin version and gets a CHANGELOG line (see the `release` skill).

## 7. Measure it

Add trigger cases (should fire, and near-misses that must not) and, where it matters, an output case with and without the plugin. Run them before and after a description change. See [evals.md](evals.md).
