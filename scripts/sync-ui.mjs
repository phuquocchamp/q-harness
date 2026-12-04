// Copies the shared UI files into each plugin that serves UI (plugins install independently, so they cannot import
// from the repo root): the q-theme.css tokens, the q-kit.css components, the Geist fonts and the plugin's icon.
// `--check` exits 1 and lists the copies that drifted.
// Run: node scripts/sync-ui.mjs [--check]

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const THEME = 'shared/ui/q-theme.css'
export const KIT = 'shared/ui/q-kit.css'
export const FONTS = 'shared/ui/fonts'
export const ICONS = 'docs/images/icons'
const FONT_FILES = ['Geist-Variable.woff2', 'GeistMono-Variable.woff2', 'OFL.txt']

/** Every shared file a UI folder needs: tokens, kit, fonts and its icon. */
const ui = (dir, icon) => [
  { source: THEME, target: `${dir}/q-theme.css` },
  { source: KIT, target: `${dir}/q-kit.css` },
  ...FONT_FILES.map(f => ({ source: `${FONTS}/${f}`, target: `${dir}/fonts/${f}` })),
  { source: `${ICONS}/${icon}.svg`, target: `${dir}/icon.svg` },
]
// Add a plugin's UI folder here.
export const COPIES = [...ui('plugins/q-graph/viewer', 'q-graph'), ...ui('plugins/q-pilot/runner/inspector', 'q-pilot')]

/** Fonts and the font licence are copied byte for byte: a header would corrupt a font and alter the licence text. */
export const isVerbatim = source => source.startsWith(`${FONTS}/`)

export const header = source =>
  source.endsWith('.svg')
    ? `<!-- GENERATED from ${source} by scripts/sync-ui.mjs — do not edit -->\n`
    : `/* GENERATED from ${source} by scripts/sync-ui.mjs — do not edit */\n`

// The icons are drawn on the macOS app-icon grid (a 412px tile inside 512px). A web UI shows them as a favicon or a
// header mark, so the copy crops the viewBox to the tile and it fills the box.
export const render = (source, text) =>
  header(source) + (source.endsWith('.svg') ? text.replace('viewBox="0 0 512 512"', 'viewBox="50 50 412 412"') : text)

/** The bytes a copy should hold. */
const want = (root, source) => {
  const bytes = readFileSync(join(root, source))
  return isVerbatim(source) ? bytes : Buffer.from(render(source, bytes.toString('utf8')), 'utf8')
}

/** Writes every copy, or with `check` only reports. Returns the targets that differ (or were written). */
export const sync = ({ root, copies = COPIES, check = false }) => {
  const changed = []
  for (const { source, target } of copies) {
    const next = want(root, source)
    const path = join(root, target)
    let have = null
    try {
      have = readFileSync(path)
    } catch {
      // Missing counts as drift.
    }
    if (have && have.equals(next)) continue
    changed.push(target)
    if (!check) {
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, next)
    }
  }
  return changed
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check')
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const changed = sync({ root, check })
  if (check && changed.length) {
    console.error(`UI copies out of date, run: node scripts/sync-ui.mjs\n${changed.map(t => `  ${t}`).join('\n')}`)
    process.exit(1)
  }
  console.log(check ? 'UI copies in sync' : changed.length ? `synced ${changed.join(', ')}` : 'already in sync')
}
