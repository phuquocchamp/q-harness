#!/usr/bin/env node
// Bump one plugin's version in all three places and roll its CHANGELOG.
//   node scripts/release.mjs <plugin> <patch|minor|major> [--date YYYY-MM-DD] [--dry-run]
// It never commits, tags or pushes: the release skill shows the result and asks first.
import { readFileSync, writeFileSync, existsSync } from "node:fs"
import { join } from "node:path"
import { execFileSync } from "node:child_process"
import { bump, setManifestVersion, setRootReadmeVersion, setPluginReadmeVersion, rollChangelog } from "./release-lib.mjs"

const args = process.argv.slice(2)
const [name, level] = args.filter((a) => !a.startsWith("--") && !/^\d{4}-\d{2}-\d{2}$/.test(a))
const dry = args.includes("--dry-run")
const dateArg = args[args.indexOf("--date") + 1]
const date = args.includes("--date") ? dateArg : new Date().toISOString().slice(0, 10)

function fail(msg) {
  console.error(`✗ ${msg}`)
  process.exit(1)
}

if (!name || !level) fail("usage: node scripts/release.mjs <plugin> <patch|minor|major> [--date YYYY-MM-DD] [--dry-run]")
const dir = join("plugins", name)
const files = {
  manifest: join(dir, ".claude-plugin/plugin.json"),
  rootReadme: "README.md",
  readme: join(dir, "README.md"),
  changelog: join(dir, "CHANGELOG.md"),
}
for (const f of Object.values(files)) if (!existsSync(f)) fail(`${f} not found (run from the repo root)`)

const dirty = execFileSync("git", ["status", "--porcelain", "--", ...Object.values(files)], { encoding: "utf8" }).trim()
if (dirty && !dry) fail(`uncommitted changes in the files this script edits:\n${dirty}\nCommit or stash them first.`)

const current = JSON.parse(readFileSync(files.manifest, "utf8")).version
let next
try {
  next = bump(current, level)
} catch (e) {
  fail(e.message)
}
const tag = `${name}--v${next}`
if (execFileSync("git", ["tag", "--list", tag], { encoding: "utf8" }).trim()) fail(`tag ${tag} already exists; versions only move forward`)

let out
try {
  out = {
    manifest: setManifestVersion(readFileSync(files.manifest, "utf8"), next),
    rootReadme: setRootReadmeVersion(readFileSync(files.rootReadme, "utf8"), name, next),
    readme: setPluginReadmeVersion(readFileSync(files.readme, "utf8"), next),
    changelog: rollChangelog(readFileSync(files.changelog, "utf8"), next, date),
  }
} catch (e) {
  fail(e.message)
}

console.log(`${name} ${current} -> ${next} (${level}), changelog dated ${date}, future tag ${tag}`)
if (dry) {
  console.log("dry run: no files written")
} else {
  for (const k of Object.keys(files)) writeFileSync(files[k], out[k])
  console.log(`updated ${Object.values(files).join(", ")}`)
}
