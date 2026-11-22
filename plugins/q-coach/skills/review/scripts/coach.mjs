#!/usr/bin/env node
// Deterministic helpers for the q-coach review skill. The skill does the judgement; this script
// reads prompts, redacts secrets and keeps the progress file.
//
//   node coach.mjs extract [--cwd DIR] [--days 7] [--limit 200] [--with-children] [--file PATH]
//   node coach.mjs record --counts '{"no-done-check":3,...}' --prompts N [--store DIR] [--date YYYY-MM-DD]
//   node coach.mjs show [--store DIR]
import { readFileSync, readdirSync, existsSync, statSync, mkdirSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { homedir } from "node:os"
import { pathToFileURL } from "node:url"

export const CLASSES = [
  "no-goal",
  "no-done-check",
  "missing-constraint",
  "ambiguous-reference",
  "vague-verb",
  "wrong-term",
  "grammar",
]

// Claude Code stores a workspace's transcripts under ~/.claude/projects/<slug>/,
// where the slug is the absolute path with "/" and "." replaced by "-".
export const slugOf = (cwd) => cwd.replace(/[/.]/g, "-")

const REDACTIONS = [
  [/\bsk-[A-Za-z0-9_-]{16,}/g, "[REDACTED_KEY]"],
  [/\b(ghp|gho|ghs|github_pat)_[A-Za-z0-9_]{16,}/g, "[REDACTED_TOKEN]"],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/g, "[REDACTED_TOKEN]"],
  [/\bAKIA[0-9A-Z]{16}\b/g, "[REDACTED_KEY]"],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g, "[REDACTED_JWT]"],
  [/\b(password|passwd|pwd|secret|token|api[_-]?key)\s*[:=]\s*\S+/gi, "$1=[REDACTED]"],
  [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[REDACTED_EMAIL]"],
  [/\b[A-Fa-f0-9]{40,}\b/g, "[REDACTED_HEX]"],
]

export function redact(text) {
  return REDACTIONS.reduce((t, [re, sub]) => t.replace(re, sub), text)
}

function textOf(content) {
  if (typeof content === "string") return content
  if (Array.isArray(content)) return content.filter((b) => b?.type === "text").map((b) => b.text ?? "").join("\n")
  return ""
}

// A prompt the user typed, or null for tool results, meta records, command output,
// background notifications and interruptions.
export function promptOf(rec) {
  if (rec?.type !== "user" || rec.isMeta || rec.isSidechain || rec.isCompactSummary || !rec.message) return null
  const c = rec.message.content
  if (Array.isArray(c) && c.some((b) => b?.type === "tool_result")) return null
  const text = textOf(c).trim()
  if (!text || text.startsWith("<") || text.startsWith("[Request interrupted")) return null
  // Claude Code writes the summary of a compacted conversation as a user record.
  if (text.startsWith("This session is being continued from a previous conversation")) return null
  return text
}

export function promptsFromJsonl(jsonl, { since = null, session = null } = {}) {
  const out = []
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue
    let rec
    try {
      rec = JSON.parse(line)
    } catch {
      continue
    }
    const text = promptOf(rec)
    if (!text) continue
    if (since && rec.timestamp && rec.timestamp < since) continue
    out.push({ ts: rec.timestamp ?? null, session, text })
  }
  return out
}

// Split a plain file of prompts: blocks separated by a line with only "---", or blank lines.
export function promptsFromText(text) {
  const blocks = text.includes("\n---\n") ? text.split(/\n---\n/) : text.split(/\n\s*\n/)
  return blocks.map((b) => b.trim()).filter(Boolean).map((t) => ({ ts: null, session: "file", text: t }))
}

export function extract({ cwd, days = 7, limit = 200, withChildren = false, projectsDir = join(homedir(), ".claude/projects"), now = new Date() }) {
  const slug = slugOf(cwd)
  if (!existsSync(projectsDir)) return { workspace: cwd, dirs: [], prompts: [], note: `no ${projectsDir}` }
  const dirs = readdirSync(projectsDir).filter((d) => d === slug || (withChildren && d.startsWith(`${slug}-`)))
  const since = new Date(now.getTime() - days * 86400000).toISOString()
  let prompts = []
  for (const d of dirs) {
    const dir = join(projectsDir, d)
    for (const f of readdirSync(dir).filter((f) => f.endsWith(".jsonl"))) {
      const p = join(dir, f)
      if (statSync(p).mtime.toISOString() < since) continue
      prompts.push(...promptsFromJsonl(readFileSync(p, "utf8"), { since, session: f.replace(/\.jsonl$/, "") }))
    }
  }
  prompts.sort((a, b) => String(b.ts).localeCompare(String(a.ts)))
  const seen = new Set()
  prompts = prompts.filter((p) => (seen.has(p.text) ? false : seen.add(p.text)))
  return { workspace: cwd, dirs, since, prompts: prompts.slice(0, limit).map((p) => ({ ...p, text: redact(p.text) })) }
}

// Progress store: one entry per review with counts per class, oldest first.
export function addEntry(store, entry) {
  const counts = {}
  for (const k of CLASSES) counts[k] = Number(entry.counts?.[k] ?? 0)
  for (const k of Object.keys(entry.counts ?? {})) {
    if (!CLASSES.includes(k)) throw new Error(`unknown class "${k}"; use one of ${CLASSES.join(", ")}`)
  }
  if (!(entry.prompts > 0)) throw new Error("prompts must be a positive count: a review of zero prompts is not recorded")
  return { version: 1, reviews: [...(store?.reviews ?? []), { date: entry.date, prompts: entry.prompts, counts }] }
}

// Rate per 100 prompts for each class, latest vs previous review.
export function compare(store) {
  const r = store?.reviews ?? []
  const rate = (e, k) => (e ? Math.round((e.counts[k] / e.prompts) * 1000) / 10 : null)
  const last = r.at(-1)
  const prev = r.at(-2)
  return CLASSES.map((k) => ({ class: k, now: rate(last, k), before: rate(prev, k) }))
}

function arg(args, name, def) {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : def
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [cmd, ...args] = process.argv.slice(2)
  const store = arg(args, "store", join(homedir(), ".q-coach"))
  const file = join(store, "progress.json")
  if (cmd === "extract") {
    const f = arg(args, "file")
    const result = f
      ? { workspace: null, source: f, prompts: promptsFromText(readFileSync(f, "utf8")).map((p) => ({ ...p, text: redact(p.text) })) }
      : extract({ cwd: arg(args, "cwd", process.cwd()), days: Number(arg(args, "days", 7)), limit: Number(arg(args, "limit", 200)), withChildren: args.includes("--with-children") })
    console.log(JSON.stringify({ ...result, count: result.prompts.length }, null, 2))
  } else if (cmd === "record") {
    const prev = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null
    const next = addEntry(prev, { date: arg(args, "date", new Date().toISOString().slice(0, 10)), prompts: Number(arg(args, "prompts")), counts: JSON.parse(arg(args, "counts", "{}")) })
    mkdirSync(store, { recursive: true })
    writeFileSync(file, `${JSON.stringify(next, null, 2)}\n`)
    console.log(JSON.stringify(compare(next), null, 2))
  } else if (cmd === "show") {
    console.log(JSON.stringify(existsSync(file) ? compare(JSON.parse(readFileSync(file, "utf8"))) : [], null, 2))
  } else {
    console.error("usage: coach.mjs extract|record|show [options]")
    process.exit(2)
  }
}
