#!/usr/bin/env node
// Lint skills, agents and eval cases for mistakes `claude plugin validate` lets through:
//   - an unquoted frontmatter value containing ": " or " #" (invalid YAML; the file silently never loads)
//   - a skill whose frontmatter name differs from its folder (two names for one thing)
//   - names that are not kebab-case or longer than 64 characters
//   - a missing or over-long description (more than 1024 characters)
//   - a SKILL.md over 500 lines (move detail to references/)
// Usage: node scripts/lint-skills.mjs [repoRoot]
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs"
import { join, relative, resolve, basename, dirname } from "node:path"
import { pathToFileURL } from "node:url"

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/
const MAX_LINES = 500
const MAX_DESC = 1024

// Returns { fields, errors } for the leading --- block. Only top-level "key: value" lines are read.
export function parseFrontmatter(text) {
  const lines = text.split("\n")
  if (lines[0].trim() !== "---") return { fields: null, errors: ["no frontmatter (file must start with ---)"] }
  const end = lines.indexOf("---", 1)
  if (end === -1) return { fields: null, errors: ["frontmatter is not closed with ---"] }
  const fields = {}
  const errors = []
  for (const line of lines.slice(1, end)) {
    const m = line.match(/^([A-Za-z_][\w-]*):\s?(.*)$/)
    if (!m) continue
    const [, key, raw] = m
    const v = raw.trim()
    const quoted = /^(["']).*\1$/.test(v)
    const structured = /^[[{|>]/.test(v) || v === ""
    if (!quoted && !structured && (v.includes(": ") || v.includes(" #"))) {
      errors.push(`"${key}" has an unquoted value with ": " or " #", which is invalid YAML. Fix: wrap the value in double quotes.`)
    }
    fields[key] = quoted ? v.slice(1, -1).replace(/\\"/g, '"') : v
  }
  return { fields, errors }
}

export function lintSkill(path, text) {
  const folder = basename(dirname(path))
  const { fields, errors } = parseFrontmatter(text)
  if (!fields) return errors
  const out = [...errors]
  if (!fields.name) out.push(`no name. Fix: add name: ${folder}.`)
  else {
    if (fields.name !== folder) out.push(`name "${fields.name}" differs from folder "${folder}". Fix: use one name for both.`)
    if (!KEBAB.test(fields.name) || fields.name.length > 64) out.push(`name "${fields.name}" must be kebab-case and at most 64 characters.`)
  }
  if (!fields.description) out.push("no description. Fix: say what the skill is for and when to use it.")
  else if (fields.description.length > MAX_DESC) out.push(`description is ${fields.description.length} characters (max ${MAX_DESC}). Fix: shorten it; move detail into the body.`)
  const n = text.split("\n").length
  if (n > MAX_LINES) out.push(`SKILL.md has ${n} lines (max ${MAX_LINES}). Fix: move detail into references/.`)
  return out
}

export function lintAgent(path, text) {
  const file = basename(path, ".md")
  const { fields, errors } = parseFrontmatter(text)
  if (!fields) return errors
  const out = [...errors]
  if (fields.name !== file) out.push(`name "${fields.name}" differs from file "${file}.md". Fix: use one name for both.`)
  if (!fields.description) out.push("no description.")
  return out
}

export function lintEvalCase(path, text) {
  return parseFrontmatter(text).errors
}

function walk(dir, pred, acc = []) {
  if (!existsSync(dir)) return acc
  for (const e of readdirSync(dir)) {
    if (e === "node_modules" || e === "results" || e.startsWith(".")) continue
    const p = join(dir, e)
    if (statSync(p).isDirectory()) walk(p, pred, acc)
    else if (pred(p)) acc.push(p)
  }
  return acc
}

export function lintRepo(root) {
  const targets = [
    ...walk(join(root, "plugins"), (p) => p.endsWith("/SKILL.md") && p.includes("/skills/")).map((p) => [p, lintSkill]),
    ...walk(join(root, ".claude/skills"), (p) => p.endsWith("/SKILL.md")).map((p) => [p, lintSkill]),
    ...walk(join(root, "plugins"), (p) => /\/plugins\/[^/]+\/agents\/[^/]+\.md$/.test(p)).map((p) => [p, lintAgent]),
    ...walk(join(root, "plugins"), (p) => p.endsWith("/prompt.md") && p.includes("/evals/")).map((p) => [p, lintEvalCase]),
  ]
  if (targets.length === 0) return { checked: 0, errors: ["no skills, agents or eval cases found: nothing was linted. Fix: run from the repo root."] }
  const errors = []
  for (const [p, fn] of targets) for (const e of fn(p, readFileSync(p, "utf8"))) errors.push(`${relative(root, p)}: ${e}`)
  return { checked: targets.length, errors }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { checked, errors } = lintRepo(resolve(process.argv[2] ?? "."))
  if (errors.length) {
    for (const e of errors) console.error(`✗ ${e}`)
    process.exit(1)
  }
  console.log(`✔ ${checked} skills, agents and eval cases pass`)
}
