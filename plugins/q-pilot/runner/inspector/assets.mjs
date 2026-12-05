// The static files of the dashboard page, shared by the dashboard, the single-run inspector and the dev fixture.
// The page is offline only: the kit sheet and the Geist fonts are served from here, never from a CDN.
import { readFileSync } from 'node:fs'

export const STATIC = {
  '/': ['index.html', 'text/html'],
  '/app.js': ['app.js', 'text/javascript'],
  '/style.css': ['style.css', 'text/css'],
  '/q-theme.css': ['q-theme.css', 'text/css'],
  '/q-kit.css': ['q-kit.css', 'text/css'],
  '/icon.svg': ['icon.svg', 'image/svg+xml'],
  '/fonts/Geist-Variable.woff2': ['fonts/Geist-Variable.woff2', 'font/woff2'],
  '/fonts/GeistMono-Variable.woff2': ['fonts/GeistMono-Variable.woff2', 'font/woff2'],
}

/** [body, type] for a static path, or null. Only index.html gets the page token; fonts are read as bytes. */
export function asset(path, token) {
  const entry = STATIC[path]
  if (!entry) return null
  const [file, type] = entry
  const bytes = readFileSync(new URL(`./${file}`, import.meta.url))
  return [file === 'index.html' ? bytes.toString('utf8').replace('__TOKEN__', token) : bytes, type]
}
