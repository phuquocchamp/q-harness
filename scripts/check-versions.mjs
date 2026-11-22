#!/usr/bin/env node
// Every plugin's version lives in plugins/<name>/.claude-plugin/plugin.json.
// This check fails when a copy of a fact drifts from it:
//   - the root README table version cell
//   - the "**Version** X.Y.Z" token in the plugin README
//   - the newest released heading in the plugin CHANGELOG.md
//   - the marketplace entry (name, source, description; it must not carry a version)
// Usage: node scripts/check-versions.mjs [repoRoot]
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"

const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/

// Version cell of the plugin's row in the root README table: | icon | [`name`](...) | X.Y.Z | ...
export function readmeTableVersion(rootReadme, name) {
  const row = rootReadme.split("\n").find((l) => l.startsWith("|") && l.includes(`[\`${name}\`]`))
  if (!row) return null
  const m = row.match(/\]\([^)]*\)\s*\|\s*([0-9]+\.[0-9]+\.[0-9]+)\s*\|/)
  return m ? m[1] : null
}

// "**Version** X.Y.Z" anywhere on a line; never matches a "| Version |" table header.
export function pluginReadmeVersion(readme) {
  const m = readme.match(/\*\*Version\*\*\s+([0-9]+\.[0-9]+\.[0-9]+)/)
  return m ? m[1] : null
}

// Newest released heading "## [X.Y.Z] - YYYY-MM-DD"; [Unreleased] is skipped.
export function changelogVersion(changelog) {
  const m = changelog.match(/^## \[([0-9]+\.[0-9]+\.[0-9]+)\]/m)
  return m ? m[1] : null
}

// Pure core: takes already-read inputs, returns a list of problems, each with a fix hint.
export function checkPlugin({ folder, manifest, entry, rootReadme, readme, changelog }) {
  const errs = []
  const v = manifest?.version
  if (!manifest) return [`${folder}: missing .claude-plugin/plugin.json. Fix: add it with name and version.`]
  if (manifest.name !== folder) errs.push(`${folder}: plugin.json name is "${manifest.name}". Fix: make it "${folder}" (one name everywhere).`)
  if (!v || !SEMVER.test(v)) errs.push(`${folder}: plugin.json version "${v}" is not X.Y.Z. Fix: set a semver version.`)
  if (!entry) errs.push(`${folder}: no entry in .claude-plugin/marketplace.json. Fix: add { name: "${folder}", source: "./plugins/${folder}" }.`)
  else {
    if (entry.source !== `./plugins/${folder}`) errs.push(`${folder}: marketplace source is "${entry.source}". Fix: "./plugins/${folder}".`)
    if ("version" in entry) errs.push(`${folder}: marketplace entry sets a version. Fix: remove it; plugin.json is the only version source.`)
    if (entry.description !== manifest.description) errs.push(`${folder}: marketplace description differs from plugin.json. Fix: copy the plugin.json description.`)
  }
  const tv = readmeTableVersion(rootReadme ?? "", folder)
  if (tv !== v) errs.push(`${folder}: root README table says ${tv ?? "nothing"}, plugin.json says ${v}. Fix: set the README cell to ${v}.`)
  const rv = readme == null ? null : pluginReadmeVersion(readme)
  if (rv !== v) errs.push(`${folder}: plugins/${folder}/README.md says **Version** ${rv ?? "(missing)"}, plugin.json says ${v}. Fix: set it to ${v}.`)
  if (changelog == null) errs.push(`${folder}: no plugins/${folder}/CHANGELOG.md. Fix: add one (Keep a Changelog 1.1.0) with a [${v}] entry.`)
  else {
    const cv = changelogVersion(changelog)
    if (cv !== v) errs.push(`${folder}: CHANGELOG.md newest release is ${cv ?? "(none)"}, plugin.json says ${v}. Fix: roll [Unreleased] into [${v}] or fix the version.`)
  }
  return errs
}

export function checkRepo(root) {
  const read = (p) => (existsSync(p) ? readFileSync(p, "utf8") : null)
  const market = JSON.parse(read(join(root, ".claude-plugin/marketplace.json")) ?? "{}")
  const pluginsDir = join(root, "plugins")
  const folders = existsSync(pluginsDir) ? readdirSync(pluginsDir).filter((d) => statSync(join(pluginsDir, d)).isDirectory()) : []
  if (folders.length === 0) return { checked: 0, errors: ["no plugins found under plugins/: nothing was checked. Fix: run from the repo root."] }
  const rootReadme = read(join(root, "README.md")) ?? ""
  const errors = []
  for (const folder of folders) {
    const raw = read(join(pluginsDir, folder, ".claude-plugin/plugin.json"))
    errors.push(...checkPlugin({
      folder,
      manifest: raw ? JSON.parse(raw) : null,
      entry: (market.plugins ?? []).find((p) => p.name === folder),
      rootReadme,
      readme: read(join(pluginsDir, folder, "README.md")),
      changelog: read(join(pluginsDir, folder, "CHANGELOG.md")),
    }))
  }
  for (const e of market.plugins ?? []) {
    if (!folders.includes(e.name)) errors.push(`marketplace entry "${e.name}" has no plugins/${e.name}/ folder. Fix: remove the entry or add the plugin.`)
  }
  return { checked: folders.length, errors }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const { checked, errors } = checkRepo(resolve(process.argv[2] ?? "."))
  if (errors.length) {
    for (const e of errors) console.error(`✗ ${e}`)
    process.exit(1)
  }
  console.log(`✔ versions agree for ${checked} plugins`)
}
