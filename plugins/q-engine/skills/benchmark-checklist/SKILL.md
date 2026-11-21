---
name: benchmark-checklist
description: "Vet a measured number (a speedup, a regression, an eval score or pass rate) before you report or act on it: limiter, tuning, limits, errors, repeatability, relevance, and whether the work happened. Use when you run a benchmark, compare eval runs, or report a difference you measured."
argument-hint: <the claim you expect to make, e.g. "export is 30% faster at p50">
disable-model-invocation: true
---

# Benchmark checklist

Use this when you produce a number: a PR's before and after, a regression claim, a library or config choice, or an eval score (`claude plugin eval`, a with-skill vs without-skill delta). Answer each question with evidence from a run, not a guess about the code.

For a quick ballpark the user asked for, one run is enough. Still check questions 4 and 7, and say that it is one run. Skip the rest unless that run looks wrong. A choice between options is never a ballpark.

## Before you run anything

- Write down the claim you expect to make, in the words you would ship ("export is 30% faster at p50 on the 60k-row dataset", "swe-core raises the surgical-fix score from 0.6 to 0.9"). The questions test that sentence.
- Read the measurement script or eval case. Note what it times, counts, grades, and ignores.
- Check the load average with `uptime` and the core count (`nproc` on Linux, `sysctl -n hw.ncpu` on macOS). If the machine is busy, find out what is running. If you cannot stop it, interleave the sides so both see the same noise, and say so in the report.

## The questions

1. **Why not double?** Name the limiter. Profile in a run you do not report, because profilers and tracers slow the work down. Use CPU per process (`top`; `pidstat` on Linux, `ps -o %cpu` on macOS), a runtime profiler (`node --cpu-prof`, `py-spy`, `perf` on Linux, Instruments on macOS), I/O wait, and syscall counts (`strace -c` on Linux, `dtruss` on macOS), then map the hot spot to source. Watch the load generator too: if it saturates first, you measured the load generator. If a change did not move the number, the limiter explains why, so find it before you call the change useless.
2. **Was it tuned?** Run every side the way production runs it: release builds, production flags and env, batching and transaction settings, connection pools, caches as warm or cold as production sees them, and the same versions and data. For evals: the same model, judge model, max turns and tool grants on both arms. If one side runs on defaults, you compared configurations, not implementations. Tune it and measure again before you pick a winner. If you cannot tune it, do not pick a winner from that run.
3. **Did it break limits?** Do the arithmetic. Compare bytes per second with disk and network bandwidth, operations per second times cost per operation with your cores, and the time saved with the time the changed piece took. Removing a piece that takes 10% of the run can make the run at most about 11% faster. A result past a limit measured something other than the work, such as a cache, a no-op, or a bug.
4. **Did it error?** Count failures and non-success responses, and check that outputs are correct, not just present. Rejections are often fast, and timeouts and retries are slow. For evals, count runs that ended on an error, a timeout, a scaffold failure or the turn limit: they score 0 for a reason unrelated to the skill. If the script does not count errors, add the count.
5. **Does it reproduce?** Run each side at least 5 times, alternating where you can so warmup, caches, rate limits and drift favor neither. Report the median and range. A gap smaller than the run-to-run variation is no measurable difference. When the call is close, use a rank-sum test or the harness's own statistics.
6. **Does it matter?** Next to any micro result, measure the end-to-end path a user waits on, with realistic data sizes and concurrency, and report the micro result as a share of the whole. A helper that takes 1% of a request can make the request at most 1% faster, however fast the helper gets.
7. **Did it even happen?** Confirm the work ran inside the timed region: the request reached the server, the rows were written, the code used the result. For evals, confirm the skill actually loaded in the with-arm (a `tool_used: Skill` indicator) and that a grader can fail: a grader that passes in both arms does not measure the skill.

## Report

- Lead with the verdict: better, worse, no measurable difference, or inconclusive.
- Give the number with its unit, the run count, the range, and the limiter. For example, "p50 41 ms → 33 ms, median of 7 runs per side, range 32 to 35 ms after, bound by JSON parsing on one core", or "surgical-fix 0.62 → 0.95, 5 runs per arm, ranges 0.40-0.80 and 0.90-1.00".
- Call the verdict inconclusive when you claim a difference but cannot name the limiter, when a side ran untuned, or when you could not check questions 4 and 7. Name the gap.
- Keep a PR body to one primary number. Put the runs, range, and limiter evidence in a linked artifact or notes file.
