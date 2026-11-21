import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { readmeTableVersion, pluginReadmeVersion, changelogVersion, checkPlugin, checkRepo } from "./check-versions.mjs"

const ROOT = "| <img> | [`q-graph`](plugins/q-graph/README.md) | 0.2.1 | mod | Graph. |"
const good = {
  folder: "q-graph",
  manifest: { name: "q-graph", version: "0.2.1", description: "Graph." },
  entry: { name: "q-graph", source: "./plugins/q-graph", description: "Graph." },
  rootReadme: ROOT,
  readme: "**Version** 0.2.1 · **Author** x\n\n| Version | Adds |\n|---|---|\n| 0.9.0 | later |",
  changelog: "# Changelog\n\n## [Unreleased]\n\n## [0.2.1] - 2026-11-20\n\n## [0.2.0] - 2026-11-19\n",
}

test("readers pick the right cells", () => {
  assert.equal(readmeTableVersion(ROOT, "q-graph"), "0.2.1")
  assert.equal(readmeTableVersion(ROOT, "q-panel"), null)
  assert.equal(pluginReadmeVersion("**Status** shadow · **Version** 0.1.0"), "0.1.0")
  assert.equal(pluginReadmeVersion("| Version | Adds |\n| 0.3.0 | x |"), null)
  assert.equal(changelogVersion(good.changelog), "0.2.1")
})

test("a consistent plugin has no problems", () => {
  assert.deepEqual(checkPlugin(good), [])
})

// The real drift this check was written for: q-graph README said 0.2.0 after plugin.json moved to 0.2.1.
test("README drift from plugin.json fails with a fix hint", () => {
  const errs = checkPlugin({ ...good, readme: "**Version** 0.2.0" })
  assert.equal(errs.length, 1)
  assert.match(errs[0], /says \*\*Version\*\* 0\.2\.0, plugin\.json says 0\.2\.1\. Fix: set it to 0\.2\.1/)
})

test("marketplace version, wrong name, missing changelog all fail", () => {
  assert.match(checkPlugin({ ...good, entry: { ...good.entry, version: "0.2.1" } })[0], /must not|sets a version/)
  assert.match(checkPlugin({ ...good, manifest: { ...good.manifest, name: "graph" } })[0], /one name everywhere/)
  assert.match(checkPlugin({ ...good, changelog: null })[0], /no plugins\/q-graph\/CHANGELOG\.md/)
})

test("a repo with no plugins fails instead of passing vacuously", () => {
  const dir = mkdtempSync(join(tmpdir(), "cv-"))
  mkdirSync(join(dir, ".claude-plugin"))
  writeFileSync(join(dir, ".claude-plugin/marketplace.json"), JSON.stringify({ plugins: [] }))
  const r = checkRepo(dir)
  assert.equal(r.checked, 0)
  assert.match(r.errors[0], /nothing was checked/)
})
