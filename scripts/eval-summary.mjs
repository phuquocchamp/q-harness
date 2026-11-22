#!/usr/bin/env node
// Summarize a `claude plugin eval --json` result with benchmark rules:
// median and range per arm, and a verdict that refuses to call a gap inside the
// run-to-run spread a difference. Also flags graders that never fail (they measure nothing).
//
// Usage: node scripts/eval-summary.mjs <result.json> [more.json ...] [--markdown]
import { readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

export function median(xs) {
  if (xs.length === 0) return null
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}

export function range(xs) {
  return xs.length ? [Math.min(...xs), Math.max(...xs)] : null
}

// Verdict for a two-arm case. A difference counts only when the ranges do not overlap.
export function verdict(withScores, withoutScores) {
  if (withScores.length === 0) return "no runs"
  if (withoutScores.length === 0) return "single arm"
  if (withScores.every((s) => s === 1) && withoutScores.every((s) => s === 1)) return "non-discriminating (both arms at ceiling)"
  if (withScores.every((s) => s === 0) && withoutScores.every((s) => s === 0)) return "non-discriminating (both arms at floor)"
  const [wLo, wHi] = range(withScores)
  const [bLo, bHi] = range(withoutScores)
  if (wLo > bHi) return "better"
  if (wHi < bLo) return "worse"
  return "no measurable difference"
}

// Graders that passed in every run of every arm cannot fail on this case.
export function neverFailingGraders(caseResult) {
  const runs = Object.values(caseResult.arms ?? {}).flat()
  if (runs.length === 0) return []
  const names = new Set(runs.flatMap((r) => r.graders.map((g) => g.name)))
  return [...names].filter((n) =>
    runs.every((r) => r.graders.filter((g) => g.name === n).every((g) => g.passed)),
  )
}

// Share of with-arm runs where each unscored indicator grader (e.g. "skill fired") passed.
export function indicatorRates(caseResult) {
  const runs = caseResult.arms?.with ?? []
  const out = {}
  for (const r of runs) {
    for (const g of r.graders) {
      if (g.scored !== false) continue
      out[g.name] ??= { passed: 0, total: 0 }
      out[g.name].total++
      if (g.passed) out[g.name].passed++
    }
  }
  return out
}

export function summarizeCase(c) {
  const withRuns = c.arms?.with ?? []
  const withoutRuns = c.arms?.without ?? []
  const w = withRuns.map((r) => r.score)
  const b = withoutRuns.map((r) => r.score)
  const errors = [...withRuns, ...withoutRuns].filter((r) => r.error).length
  return {
    name: c.name,
    runs: { with: w.length, without: b.length },
    with: { median: median(w), range: range(w) },
    without: b.length ? { median: median(b), range: range(b) } : null,
    delta: b.length ? median(w) - median(b) : null,
    verdict: b.length ? verdict(w, b) : `pass rate ${withRuns.filter((r) => r.passed).length}/${withRuns.length}`,
    errors,
    neverFail: b.length ? neverFailingGraders(c) : [],
    indicators: indicatorRates(c),
  }
}

export function summarize(result) {
  if (!result?.cases?.length) throw new Error("no cases in the result file: nothing was evaluated")
  return {
    costUsd: result.costUsd,
    ablation: result.suite?.ablation,
    model: result.suite?.modelOverride,
    judge: result.suite?.judgeModel,
    cases: result.cases.map(summarizeCase),
  }
}

const fmt = (x) => (x == null ? "-" : Number.isInteger(x) ? String(x) : x.toFixed(2))
const fmtR = (r) => (r ? `${fmt(r[0])}-${fmt(r[1])}` : "-")

export function toMarkdown(s) {
  const lines = [
    `ablation ${s.ablation} · model ${s.model ?? "default"} · judge ${s.judge ?? "default"} · cost $${fmt(s.costUsd)}`,
    "",
    "| Case | Runs | With (median, range) | Without (median, range) | Δ | Verdict | Errors | Indicators | Never-failing graders |",
    "|---|---|---|---|---|---|---|---|---|",
  ]
  for (const c of s.cases) {
    const ind = Object.entries(c.indicators).map(([k, v]) => `${k} ${v.passed}/${v.total}`).join(", ") || "-"
    lines.push(
      `| ${c.name} | ${c.runs.with}/${c.runs.without} | ${fmt(c.with.median)} (${fmtR(c.with.range)}) | ${c.without ? `${fmt(c.without.median)} (${fmtR(c.without.range)})` : "-"} | ${fmt(c.delta)} | ${c.verdict} | ${c.errors} | ${ind} | ${c.neverFail.join(", ") || "-"} |`,
    )
  }
  return lines.join("\n")
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const args = process.argv.slice(2)
  const files = args.filter((a) => !a.startsWith("--"))
  if (files.length === 0) {
    console.error("usage: node scripts/eval-summary.mjs <result.json> [...] [--markdown]")
    process.exit(2)
  }
  for (const f of files) {
    const s = summarize(JSON.parse(readFileSync(f, "utf8")))
    console.log(args.includes("--markdown") ? toMarkdown(s) : JSON.stringify(s, null, 2))
  }
}
