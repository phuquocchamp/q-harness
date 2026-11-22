// Pure helpers for releasing one plugin: version math, the three version cells, and the
// CHANGELOG rollover. scripts/release.mjs and scripts/check-version-bump.mjs use them.

export function parseSemver(v) {
  const m = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(v ?? "")
  if (!m) throw new Error(`"${v}" is not a semver X.Y.Z version`)
  return m.slice(1).map(Number)
}

export function bump(v, level) {
  const [a, b, c] = parseSemver(v)
  if (level === "major") return `${a + 1}.0.0`
  if (level === "minor") return `${a}.${b + 1}.0`
  if (level === "patch") return `${a}.${b}.${c + 1}`
  throw new Error(`level must be patch, minor or major, not "${level}"`)
}

export function compareSemver(x, y) {
  const a = parseSemver(x)
  const b = parseSemver(y)
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]
  return 0
}

export function setManifestVersion(json, next) {
  const out = json.replace(/("version"\s*:\s*")[^"]+(")/, `$1${next}$2`)
  if (out === json) throw new Error("plugin.json has no version field to update")
  return out
}

export function setRootReadmeVersion(readme, name, next) {
  let hit = false
  const out = readme
    .split("\n")
    .map((l) => {
      if (!l.startsWith("|") || !l.includes(`[\`${name}\`]`)) return l
      hit = true
      return l.replace(/(\]\([^)]*\)\s*\|\s*)[0-9]+\.[0-9]+\.[0-9]+(\s*\|)/, `$1${next}$2`)
    })
    .join("\n")
  if (!hit) throw new Error(`no row for ${name} in the root README table`)
  return out
}

export function setPluginReadmeVersion(readme, next) {
  const out = readme.replace(/(\*\*Version\*\*\s+)[0-9]+\.[0-9]+\.[0-9]+/, `$1${next}`)
  if (out === readme) throw new Error('plugin README has no "**Version** X.Y.Z" token')
  return out
}

// Move the [Unreleased] body under a new "## [next] - date" heading, leaving an empty [Unreleased].
export function rollChangelog(changelog, next, date) {
  const m = /^## \[Unreleased\][^\n]*\n([\s\S]*?)(?=^## |\s*$(?![\s\S]))/m.exec(changelog)
  if (!m) throw new Error("CHANGELOG.md has no ## [Unreleased] section")
  const body = m[1].trim()
  if (!body) throw new Error("[Unreleased] is empty: write the entry first (see the changelog skill)")
  const head = changelog.slice(0, m.index)
  const tail = changelog.slice(m.index + m[0].length)
  return `${head}## [Unreleased]\n\n## [${next}] - ${date}\n\n${body}\n\n${tail}`.replace(/\n{3,}/g, "\n\n")
}

// Files that change behaviour for users. Docs, tests and evals do not need a version bump.
export function isShippedChange(path) {
  if (!path.startsWith("plugins/")) return false
  if (/\.md$/i.test(path) && !/\/(skills|agents|commands)\//.test(path)) return false
  if (/\/(tests|evals)\//.test(path) || /\.test\.[cm]?[jt]sx?$/.test(path)) return false
  return true
}

export function pluginOf(path) {
  const m = /^plugins\/([^/]+)\//.exec(path)
  return m ? m[1] : null
}
