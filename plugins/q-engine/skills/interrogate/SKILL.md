---
name: interrogate
description: "Adversarial review of a change or design: 2-3 swe-reviewer agents try to break it, the main session reruns every finding, and only findings proven by a run survive. Use for \"interrogate\", \"adversarial review\", \"challenge this\", \"stress test this code\", \"find blind spots\" or \"tear this apart\". Reports findings; does not apply fixes."
argument-hint: "[files, commit range or PR; default: branch diff plus working tree]"
disable-model-invocation: true
---

## Request

$ARGUMENTS

## Frame

1. **Scope:** what the user names. Otherwise the branch diff from its merge base with the base
   branch (`git symbolic-ref --short refs/remotes/origin/HEAD`, falling back to `main`, then
   `master`), through the working tree.
2. **Intent:** before anything else, restate in your own words what the change is meant to do
   and what problem it solves, from the user's message, the commits and the PR description.
   Show it to the user. If the intent is unclear, ask before spawning anyone.
3. **Uncommitted work:** a worktree starts from `HEAD`, so save the uncommitted part of the scope
   as a patch outside the repository (`git diff HEAD --binary > <scratch>/scope.patch`) and list
   the untracked files in scope (`git status --short`). Each adversary applies the patch and
   copies those files from the main tree before it starts.

## Fan out

Spawn 2-3 `q-engine:swe-reviewer` agents in one message so they run in parallel. Give each one
`isolation: "worktree"` when it is available, and vary them with the Agent tool's `model` and
`effort` parameters (for example `opus`, `sonnet`, and `sonnet` with `effort: "higher"`), so
they do not share the same blind spots.

The original pstack skill judges with models from several vendors. Here all adversaries are
Claude models, so cross-vendor judging collapses to same-vendor models with different sizes and
effort. Treat agreement between them as weaker evidence than agreement across vendors.

Give each adversary the scope, the patch path, the intent, and this brief:

> Break this change. Apply the patch and copy the listed untracked files first, if given. Prove
> each finding with a run against the real code: a failing test, a repro script, or command
> output that shows the wrong behavior. For a design or plan, run a prototype or probe the
> current tree. You may write throwaway repro files inside your own worktree only; do not edit
> source files. Report each finding with a title, the exact command, the output it printed, and
> the output the intent requires, plus your worktree's absolute path and each repro file's path.
> Leave out anything you did not run. That covers style, naming, structure, and risks that need a
> future change to matter. No findings is a valid result.

## Verify

You, not the adversaries, decide what survives:

1. Rerun every finding's command yourself, in the adversary's worktree or in the main tree with
   the same repro file.
2. Keep a finding only when the output shows the failure and the failure breaks the intent. Drop
   the rest: no command, a command that does not reproduce, or a failure the intent does not
   care about.
3. Merge findings that share a root cause, and list every adversary that found it.

Adversaries find different failures, so the result keeps every verified finding, not one
adversary's list.

## Output

- **Intent:** the restatement.
- **Findings:** for each verified finding, the command, its output (verbatim), how it breaks the
  intent, and the adversaries that found it. Say "no verified findings" when none survive.
- **Dropped:** for each adversary, the count of dropped findings and the reason (not run, did not
  reproduce, does not break the intent).

Do not apply fixes. Offer to hand verified findings to `q-engine:swe-debugger` or
`q-engine:swe-engineer`. Worktrees with changes stay on disk; tell the user where they are.
