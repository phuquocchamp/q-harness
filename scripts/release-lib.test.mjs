import { test } from "node:test"
import assert from "node:assert/strict"
import { bump, compareSemver, setManifestVersion, setRootReadmeVersion, setPluginReadmeVersion, rollChangelog, isShippedChange } from "./release-lib.mjs"
import { findUnbumped } from "./check-version-bump.mjs"

test("bump follows semver", () => {
  assert.equal(bump("0.2.1", "patch"), "0.2.2")
  assert.equal(bump("0.2.1", "minor"), "0.3.0")
  assert.equal(bump("0.2.1", "major"), "1.0.0")
  assert.throws(() => bump("0.2", "patch"), /not a semver/)
  assert.throws(() => bump("0.2.1", "huge"), /patch, minor or major/)
  assert.ok(compareSemver("0.10.0", "0.9.9") > 0)
})

test("the three version cells update together", () => {
  assert.equal(setManifestVersion('{ "name": "q", "version": "0.1.0" }', "0.2.0"), '{ "name": "q", "version": "0.2.0" }')
  const row = "| <img> | [`q-graph`](plugins/q-graph/README.md) | 0.2.1 | mod | x |"
  assert.match(setRootReadmeVersion(row, "q-graph", "0.3.0"), /\| 0\.3\.0 \|/)
  assert.throws(() => setRootReadmeVersion(row, "q-panel", "0.3.0"), /no row/)
  assert.equal(setPluginReadmeVersion("**Status** s · **Version** 0.1.0", "0.1.1"), "**Status** s · **Version** 0.1.1")
})

test("changelog rollover moves [Unreleased] under the new version", () => {
  const before = "# Changelog\n\n## [Unreleased]\n\n### Fixed\n- A bug.\n\n## [0.1.0] - 2026-01-01\n\n### Added\n- X.\n"
  const after = rollChangelog(before, "0.1.1", "2026-11-22")
  assert.match(after, /## \[Unreleased\]\n\n## \[0\.1\.1\] - 2026-11-22\n\n### Fixed\n- A bug\.\n\n## \[0\.1\.0\]/)
})

test("an empty [Unreleased] refuses to release", () => {
  assert.throws(() => rollChangelog("# C\n\n## [Unreleased]\n\n## [0.1.0] - 2026-01-01\n", "0.1.1", "d"), /empty/)
})

test("docs, tests and evals are not shipped changes; skills and hooks are", () => {
  assert.equal(isShippedChange("plugins/q-graph/README.md"), false)
  assert.equal(isShippedChange("plugins/q-engine/evals/x/prompt.md"), false)
  assert.equal(isShippedChange("plugins/q-panel/tests/a.test.tsx"), false)
  assert.equal(isShippedChange("plugins/q-engine/skills/swe-core/SKILL.md"), true)
  assert.equal(isShippedChange("plugins/q-graph/hooks/register.tsx"), true)
})

test("a shipped change without a bump fails; a bump or a new plugin passes", () => {
  const changed = ["plugins/q-graph/hooks/register.tsx", "plugins/q-new/skills/a/SKILL.md", "plugins/q-panel/README.md"]
  const same = findUnbumped(changed, (p) => ({ base: p === "q-new" ? null : "0.2.1", head: "0.2.1" }))
  assert.deepEqual(same.plugins, ["q-graph", "q-new"])
  assert.equal(same.errors.length, 1)
  assert.match(same.errors[0], /q-graph: shipped files changed but plugin\.json is still 0\.2\.1/)
  assert.equal(findUnbumped(changed, () => ({ base: "0.2.1", head: "0.2.2" })).errors.length, 0)
})
