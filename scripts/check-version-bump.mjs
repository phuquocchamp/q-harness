#!/usr/bin/env node
// Fail when a plugin's shipped files changed since <base> but its plugin.json version did not
// go up. Marketplace sources are relative paths, so whatever lands on main reaches users; an
// unbumped change never shows up as an update. Docs, tests and evals are exempt.
//   node scripts/check-version-bump.mjs [base]   (default: origin/main)
import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"
import { isShippedChange, pluginOf, compareSemver } from "./release-lib.mjs"

const git = (...a) => execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })

// Pure core: changed paths plus base/head versions per plugin -> problems.
export function findUnbumped(changed, versionAt) {
  const plugins = [...new Set(changed.filter(isShippedChange).map(pluginOf).filter(Boolean))]
  const errors = []
  for (const p of plugins) {
    const { base, head } = versionAt(p)
    if (head == null) continue // plugin removed
    if (base == null) continue // new plugin: any first version is fine
    if (compareSemver(head, base) <= 0) {
      errors.push(`${p}: shipped files changed but plugin.json is still ${head} (base ${base}). Fix: node scripts/release.mjs ${p} <patch|minor|major>, after writing the CHANGELOG entry.`)
    }
  }
  return { plugins, errors }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const base = process.argv[2] ?? "origin/main"
  const mergeBase = git("merge-base", base, "HEAD").trim()
  const changed = git("diff", "--name-only", `${mergeBase}..HEAD`).split("\n").filter(Boolean)
  const versionAt = (p) => {
    const f = `plugins/${p}/.claude-plugin/plugin.json`
    let baseV = null
    try {
      baseV = JSON.parse(git("show", `${mergeBase}:${f}`)).version
    } catch {}
    const headV = existsSync(f) ? JSON.parse(readFileSync(f, "utf8")).version : null
    return { base: baseV, head: headV }
  }
  const { plugins, errors } = findUnbumped(changed, versionAt)
  if (errors.length) {
    for (const e of errors) console.error(`✗ ${e}`)
    process.exit(1)
  }
  console.log(`✔ ${plugins.length ? `bumped: ${plugins.join(", ")}` : "no shipped plugin files changed"} (base ${base})`)
}
