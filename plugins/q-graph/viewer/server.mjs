// q-graph live viewer: a small HTTP server the q-graph mod starts with $.process.spawn.
// It makes a private temp folder, prints one JSON line `{ ready, port, file, token }` on stdout,
// then serves the viewer page and pushes the graph snapshot the mod writes to `file` over SSE.
// Node 18+ or Bun, no dependencies. It listens on 127.0.0.1 only and every request needs the token.

import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { closeSync, existsSync, lstatSync, mkdtempSync, openSync, readdirSync, readFileSync, readSync, realpathSync, rmSync, statSync, watchFile, unwatchFile, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TranscriptIndex, buildTimeline, emptyDetail, graphFromTimeline, phaseTitlesOf, runNameOf, sessionInfoOf, stats } from './transcript.mjs'

const here = dirname(fileURLToPath(import.meta.url))

const alivePid = pid => {
  try {
    process.kill(pid, 0)
    return true
  } catch (err) {
    return err?.code === 'EPERM'
  }
}

/** Viewer folders left behind by a crashed server are removed after this long. */
const STALE_MS = 24 * 60 * 60 * 1000
for (const name of readdirSync(tmpdir())) {
  if (!/^q-graph-[A-Za-z0-9]{6}$/.test(name)) continue
  try {
    const old = join(tmpdir(), name)
    if (Date.now() - statSync(old).mtimeMs <= STALE_MS) continue
    // A long-running viewer's folder keeps its old mtime: spare it while its owner is alive.
    let owner = 0
    try {
      owner = Number(readFileSync(join(old, 'owner.pid'), 'utf8'))
    } catch {
      // Older viewers wrote no owner file.
    }
    if (owner > 0 && alivePid(owner)) continue
    rmSync(old, { recursive: true, force: true })
  } catch {
    // Not ours to clean, or already gone.
  }
}

const dir = mkdtempSync(join(tmpdir(), 'q-graph-'))
writeFileSync(join(dir, 'owner.pid'), String(process.pid), { mode: 0o600 })
const file = join(dir, 'snapshot.json')
const token = randomBytes(16).toString('hex')
const parent = process.ppid

writeFileSync(file, '', { mode: 0o600 })

const PAGE = ['index.html', 'text/html; charset=utf-8']
/** Files that hold no session data: the page's relative links load them without the token. */
const ASSETS = {
  '/reactflow-base.css': ['reactflow-base.css', 'text/css; charset=utf-8'],
  '/q-theme.css': ['q-theme.css', 'text/css; charset=utf-8'],
  '/q-kit.css': ['q-kit.css', 'text/css; charset=utf-8'],
  '/icon.svg': ['icon.svg', 'image/svg+xml'],
  '/fonts/Geist-Variable.woff2': ['fonts/Geist-Variable.woff2', 'font/woff2'],
  '/fonts/GeistMono-Variable.woff2': ['fonts/GeistMono-Variable.woff2', 'font/woff2'],
}

const serve = (res, [name, type]) => res.writeHead(200, { 'content-type': type }).end(readFileSync(join(here, name)))

// The page has inline script and style and loads React, React Flow, marked and DOMPurify from two CDNs.
const CSP = [
  "default-src 'none'",
  "script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
].join('; ')

const digest = v => createHash('sha256').update(v).digest()
const tokenOk = given => given !== null && timingSafeEqual(digest(given), digest(token))

const MAX_CLIENTS = 16

/** Every open SSE response. */
const clients = new Set()

const readSnapshot = () => {
  try {
    const text = readFileSync(file, 'utf8')
    return text.trim() ? text : null
  } catch {
    return null
  }
}

/**
 * LRU of incremental indexes, bounded by their approximate size instead of their count, so a
 * scan over many files cannot evict what it still needs. The newest entry is always kept.
 */
class IndexCache {
  constructor(limitBytes, slim) {
    this.limit = limitBytes
    this.slim = slim
    this.map = new Map()
    this.total = 0
  }

  /** The index of `path`, brought up to date; null when the file is missing. */
  get(path, root) {
    const hit = this.map.get(path)
    if (hit) {
      this.map.delete(path)
      this.total -= hit.size
    }
    const index = hit?.index ?? new TranscriptIndex(path, { root, slim: this.slim })
    if (!index.update()) return null
    const size = index.approxBytes()
    // Re-inserted on every use, so the first key is the least recently used.
    this.map.set(path, { index, size })
    this.total += size
    for (const [key, entry] of this.map) {
      if (this.total <= this.limit || entry.index === index) break
      this.map.delete(key)
      this.total -= entry.size
    }
    return index
  }
}

/** Full-detail indexes for /detail; slim ones (no inputs or outputs) for the graphs of other sessions. */
const full = new IndexCache(64 * 1024 * 1024, false)
const slim = new IndexCache(48 * 1024 * 1024, true)
const AGENT_ID = /^[A-Za-z0-9_@.-]{1,128}$/

// Transcripts live under here; the env override exists for tests.
const projectsRoot = () => {
  try {
    return realpathSync(process.env.Q_GRAPH_PROJECTS_ROOT || join(homedir(), '.claude', 'projects'))
  } catch {
    return null
  }
}

/** `path` resolved, or null unless it is a .jsonl file under the projects folder (symlinks followed). */
const underProjects = path => {
  if (typeof path !== 'string' || !isAbsolute(path) || !path.endsWith('.jsonl')) return null
  try {
    const real = realpathSync(path)
    const base = projectsRoot()
    return base && real.startsWith(base + sep) ? real : null
  } catch {
    return null
  }
}

/** This viewer's own session as the snapshot names it: `{ session, transcript }`, each null while unknown. */
const ownSession = () => {
  let snap = null
  try {
    snap = JSON.parse(readSnapshot() ?? 'null')
  } catch {
    // A half-written snapshot reads as "not known yet".
  }
  return { session: typeof snap?.session === 'string' ? snap.session : null, transcript: snap?.transcript ?? null }
}

/** The main transcript path from the snapshot, or null unless it is a .jsonl under the projects folder. */
const transcriptPath = () => underProjects(ownSession().transcript)

/** A Workflow run's folder name, as the engine mints run ids. */
const RUN_DIR = /^wf_[A-Za-z0-9_-]{1,120}$/

/** The Workflow run folders under `<session>/subagents/workflows`; none when there is no such folder. */
const runDirs = sessionDir => {
  try {
    return readdirSync(join(sessionDir, 'subagents', 'workflows')).filter(n => RUN_DIR.test(n))
  } catch {
    return []
  }
}

/**
 * Where an agent's transcript is: `subagents/agent-<id>.jsonl` for a subagent or teammate, else
 * `subagents/workflows/<runId>/agent-<id>.jsonl` for an agent a Workflow run started.
 */
const agentFile = (sessionDir, id) => {
  const top = join(sessionDir, 'subagents', `agent-${id}.jsonl`)
  if (existsSync(top)) return top
  for (const run of runDirs(sessionDir)) {
    const file = join(sessionDir, 'subagents', 'workflows', run, `agent-${id}.jsonl`)
    if (existsSync(file)) return file
  }
  return top
}

const RUN_MAX = 1024 * 1024

/** A run's record (`<session>/workflows/<runId>.json`): its name and start; empty when unreadable. */
const readRun = path => {
  try {
    if (statSync(path).size > RUN_MAX) return {}
    const run = JSON.parse(readFileSync(path, 'utf8'))
    return { name: runNameOf(run?.script), startedAt: typeof run?.timestamp === 'string' ? run.timestamp : null }
  } catch {
    return {}
  }
}

/** The phases run `runId`'s saved script (`workflows/scripts/<name>-<runId>.js`) declares, in order. */
const scriptPhases = (sessionDir, runId) => {
  try {
    const dir = join(sessionDir, 'workflows', 'scripts')
    const name = readdirSync(dir).find(n => n.endsWith(`-${runId}.js`))
    if (!name || statSync(join(dir, name)).size > RUN_MAX) return []
    return phaseTitlesOf(readFileSync(join(dir, name), 'utf8'))
  } catch {
    return []
  }
}

/** GET /detail: what happened inside one agent, read on demand from its session's transcript. */
const detail = (id, use, transcript) => {
  if (!transcript) return emptyDetail(id, 'no transcript yet')
  if (id !== 'main' && !AGENT_ID.test(id)) return emptyDetail(id, `bad agent id: ${id}`)
  const root = dirname(resolve(transcript))
  const path = resolve(
    id === 'main' ? transcript : agentFile(join(root, basename(transcript, '.jsonl')), id),
  )
  if (!path.startsWith(root + sep)) return emptyDetail(id, 'transcript outside the project folder')
  const index = full.get(path, root)
  if (!index) return emptyDetail(id, 'transcript not found')
  return index.detail({ id, use: use || null })
}

const META_MAX = 64 * 1024

/** agent-<id>.meta.json parsed, or null when missing, too big or not an object. */
const readMeta = path => {
  try {
    if (statSync(path).size > META_MAX) return null
    const meta = JSON.parse(readFileSync(path, 'utf8'))
    return meta && typeof meta === 'object' && !Array.isArray(meta) ? meta : null
  } catch {
    return null
  }
}

/**
 * Every agent of a session as a lane, read from its transcripts on disk (a checked path): the
 * graph of a session this viewer does not record live. Null when the file is gone.
 */
const lanesOf = transcript => {
  const root = dirname(resolve(transcript))
  const path = resolve(transcript)
  const main = slim.get(path, root)
  if (!main) return null
  const sessionDir = join(root, basename(transcript, '.jsonl'))
  const folder = join(sessionDir, 'subagents')
  let names = []
  try {
    names = readdirSync(folder)
  } catch {
    // No subagents yet.
  }
  const subagents = []
  for (const name of names) {
    const m = /^agent-(.+)\.jsonl$/.exec(name)
    if (!m || !AGENT_ID.test(m[1])) continue
    const index = slim.get(join(folder, name), root)
    if (index) subagents.push({ id: m[1], index, meta: readMeta(join(folder, `agent-${m[1]}.meta.json`)) })
  }
  // A Workflow run's agents live in a folder of their own, one per run.
  const runs = []
  for (const runId of runDirs(sessionDir)) {
    const dir = join(folder, 'workflows', runId)
    let files = []
    try {
      files = readdirSync(dir)
    } catch {
      continue
    }
    for (const name of files) {
      const m = /^agent-(.+)\.jsonl$/.exec(name)
      if (!m || !AGENT_ID.test(m[1])) continue
      const index = slim.get(join(dir, name), root)
      if (index) subagents.push({ id: m[1], index, runId, meta: readMeta(join(dir, `agent-${m[1]}.meta.json`)) })
    }
    runs.push({ runId, ...readRun(join(sessionDir, 'workflows', `${runId}.json`)), phases: scriptPhases(sessionDir, runId) })
  }
  return buildTimeline({ main, subagents, runs })
}

// ---- Sessions: every recent session on this machine, read from the transcripts Claude Code keeps ----

/** How far back the sessions list reaches, how many it lists, and how much of each file it reads. */
const SESSION_DAYS = 7
const SESSION_MAX = 60
const HEAD_BYTES = 64 * 1024
const TAIL_BYTES = 64 * 1024
/** A transcript written to this recently is `active`; within IDLE_MS, `idle`; else `ended`. */
const ACTIVE_MS = 90 * 1000
const IDLE_MS = 30 * 60 * 1000
const SESSION_ID = /^[A-Za-z0-9-]{8,64}$/

/** Bytes [from, from + n) of an open file as text. */
const readAt = (fd, from, n) => {
  const buf = Buffer.alloc(n)
  const got = readSync(fd, buf, 0, n, from)
  return buf.toString('utf8', 0, got)
}

/** Per transcript: what its head and tail say, kept while its size and mtime stay the same. */
const infoCache = new Map()
const infoOf = (path, st) => {
  const hit = infoCache.get(path)
  if (hit && hit.size === st.size && hit.mtimeMs === st.mtimeMs) return hit.info
  let info = null
  let fd
  try {
    fd = openSync(path, 'r')
    const head = readAt(fd, 0, Math.min(HEAD_BYTES, st.size))
    const tail = st.size > HEAD_BYTES ? readAt(fd, Math.max(HEAD_BYTES, st.size - TAIL_BYTES), Math.min(TAIL_BYTES, st.size - HEAD_BYTES)) : ''
    info = sessionInfoOf(head, tail)
  } catch {
    info = null
  } finally {
    if (fd !== undefined) closeSync(fd)
  }
  infoCache.set(path, { size: st.size, mtimeMs: st.mtimeMs, info })
  if (infoCache.size > SESSION_MAX * 4) infoCache.delete(infoCache.keys().next().value)
  return info
}

/**
 * The sessions of the last SESSION_DAYS, newest first: `~/.claude/projects/<project>/<id>.jsonl`,
 * top level only. Each is listed by its id; the path never leaves the server.
 */
const scanSessions = () => {
  const base = projectsRoot()
  if (!base) return []
  const since = Date.now() - SESSION_DAYS * 24 * 3600 * 1000
  const found = []
  let projects = []
  try {
    projects = readdirSync(base, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)
  } catch {
    return []
  }
  for (const project of projects) {
    let names = []
    try {
      names = readdirSync(join(base, project))
    } catch {
      continue
    }
    for (const name of names) {
      const m = /^(.+)\.jsonl$/.exec(name)
      if (!m || !SESSION_ID.test(m[1])) continue
      const path = join(base, project, name)
      try {
        // A link is never followed: a session is a plain file inside the projects folder.
        const st = lstatSync(path)
        if (st.isFile() && st.mtimeMs >= since) found.push({ id: m[1], path, mtimeMs: st.mtimeMs, st })
      } catch {
        // Gone meanwhile.
      }
    }
  }
  found.sort((a, b) => b.mtimeMs - a.mtimeMs)
  return found.slice(0, SESSION_MAX)
}

/** The transcript of session `id`: this viewer's own, else one from the scan; null when unknown or outside the projects folder. */
const sessionTranscript = id => {
  const own = ownSession()
  if (!id || id === own.session) return transcriptPath()
  if (!SESSION_ID.test(id)) return null
  const hit = scanSessions().find(s => s.id === id)
  return hit ? underProjects(hit.path) : null
}

/** GET /sessions: the recent sessions, this viewer's own first-class (`self`), grouped by the page. */
const sessions = () => {
  const own = ownSession()
  const now = Date.now()
  const list = []
  for (const s of scanSessions()) {
    const info = infoOf(s.path, s.st)
    if (!info) continue
    const age = now - s.mtimeMs
    list.push({
      id: s.id,
      self: s.id === own.session,
      title: info.title || s.id.slice(0, 8),
      cwd: info.cwd,
      branch: info.branch,
      startedAt: info.startedAt,
      updatedAt: new Date(s.mtimeMs).toISOString(),
      activity: age < ACTIVE_MS ? 'active' : age < IDLE_MS ? 'idle' : 'ended',
    })
  }
  // The viewer's own session is listed even before its first transcript write.
  if (own.session && !list.some(s => s.self)) list.unshift({ id: own.session, self: true, title: own.session.slice(0, 8), cwd: null, branch: null, startedAt: null, updatedAt: new Date(now).toISOString(), activity: 'active' })
  return { self: own.session, now: new Date(now).toISOString(), sessions: list }
}

/** GET /session?id=: another session's graph, built from its transcripts (no hooks saw it). */
const sessionGraph = id => {
  // This viewer's own session comes over /events; /session only serves the others, by a listed id.
  const transcript = id && SESSION_ID.test(id) ? sessionTranscript(id) : null
  if (!transcript) return { session: id, graph: null, error: 'unknown session' }
  const t = lanesOf(transcript)
  if (!t) return { session: id, graph: null, error: 'transcript not found' }
  let active = false
  try {
    active = Date.now() - statSync(transcript).mtimeMs < ACTIVE_MS
  } catch {
    // Gone meanwhile: shown as ended.
  }
  return { session: id, graph: graphFromTimeline(t, { active }), active }
}

/** A name that is safe as one path segment: no separators, no `..`. */
const SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,120}$/
/** The most of a harness file the page gets. */
const FILE_MAX = 200_000

/** Where each installed plugin lives, by name: `installed_plugins.json` (`<plugin>@<marketplace>` → installs). */
const pluginDirs = (name, cwd) => {
  let index
  try {
    index = JSON.parse(readFileSync(join(homedir(), '.claude', 'plugins', 'installed_plugins.json'), 'utf8'))
  } catch {
    return []
  }
  const dirs = []
  for (const [key, installs] of Object.entries(index?.plugins ?? {})) {
    if (key.split('@')[0] !== name || !Array.isArray(installs)) continue
    // An install for this project first, then the others.
    const mine = installs.filter(i => i?.projectPath && i.projectPath === cwd)
    for (const i of [...mine, ...installs]) if (typeof i?.installPath === 'string' && isAbsolute(i.installPath)) dirs.push(i.installPath)
  }
  return [...new Set(dirs)]
}

/** The first candidate that is a regular file, read up to FILE_MAX. */
const firstFile = paths => {
  for (const path of paths) {
    try {
      const st = statSync(path)
      if (!st.isFile()) continue
      const text = readFileSync(path, 'utf8')
      return { path, text: text.slice(0, FILE_MAX), truncated: text.length > FILE_MAX }
    } catch {
      // Not there: try the next place.
    }
  }
  return null
}

/** The folder this viewer's own session runs in, from its transcript; null before the first write. */
const ownCwd = () => {
  try {
    const t = underProjects(ownSession().transcript)
    const cwd = t ? infoOf(t, statSync(t))?.cwd : null
    return typeof cwd === 'string' && isAbsolute(cwd) ? cwd : null
  } catch {
    return null
  }
}

/** Settings files that can enable a plugin, narrowest last: a later one decides where a plugin is enabled. */
const MANAGED_SETTINGS = ['/Library/Application Support/ClaudeCode/managed-settings.json', '/etc/claude-code/managed-settings.json']

/** `name@marketplace` as the names its pieces may carry: the install name and each cached version's manifest name. */
const pluginNames = key => {
  const [name, market] = key.split('@')
  const names = new Set([name])
  if (!market) return names
  const dir = join(homedir(), '.claude', 'plugins', 'cache', market, name)
  let versions = []
  try {
    versions = readdirSync(dir)
  } catch {
    return names
  }
  for (const v of versions) {
    try {
      const m = JSON.parse(readFileSync(join(dir, v, '.claude-plugin', 'plugin.json'), 'utf8'))?.name
      if (typeof m === 'string' && m) names.add(m)
    } catch {}
  }
  return names
}

/**
 * GET /harness-scopes: the project this viewer's own session runs in, and for each plugin the scope whose
 * settings enable it (`user`, `project`, `local`, `managed`), so the harness graph hangs it under that scope.
 */
const harnessScopes = () => {
  const cwd = ownCwd()
  const layers = [
    ['user', join(homedir(), '.claude', 'settings.json')],
    ...(cwd ? [['project', join(cwd, '.claude', 'settings.json')], ['local', join(cwd, '.claude', 'settings.local.json')]] : []),
    ...MANAGED_SETTINGS.map(f => ['managed', f]),
  ]
  const plugins = {}
  for (const [scope, path] of layers) {
    let enabled
    try {
      enabled = JSON.parse(readFileSync(path, 'utf8'))?.enabledPlugins
    } catch {
      continue
    }
    if (!enabled || typeof enabled !== 'object') continue
    for (const [key, on] of Object.entries(enabled)) {
      // A plugin's pieces carry its manifest name, which can differ from its install name
      // (security-audit-loop-by-ateam ships as ateam-security-audit): record both.
      for (const name of pluginNames(key)) {
        if (on === true) plugins[name] = scope
        else if (on === false) delete plugins[name]
      }
    }
  }
  return { cwd, project: cwd ? basename(cwd) : null, plugins }
}

/**
 * GET /harness-file?kind=&name=&source=: the file behind a piece of this viewer's own session harness (a
 * rule's file, a skill's SKILL.md, an agent's .md). The piece must be in the snapshot's harness, and the
 * file is found by its name in the places Claude Code loads it from; a path from the page is never read.
 */
const harnessFile = (kind, name, source) => {
  let snap = null
  try {
    snap = JSON.parse(readSnapshot() ?? 'null')
  } catch {
    // Half-written: answered as not found.
  }
  const hz = snap?.graph?.harness
  if (!hz) return { error: 'this session has no harness yet' }
  const items = Array.isArray(hz.items) ? hz.items : (hz.rules ?? []).map(r => ({ kind: 'rule', name: r, source: 'unknown' }))
  const it = items.find(x => x?.kind === kind && x.name === name && x.source === source)
  if (!it) return { error: 'not in this session\'s harness' }
  if (kind === 'rule') {
    // The context already carries this file; read it only if it is still a markdown file.
    if (typeof name !== 'string' || !isAbsolute(name) || !/\.md$/i.test(name)) return { error: 'not a markdown file' }
    return firstFile([name]) ?? { error: 'file not found' }
  }
  if (kind !== 'skill' && kind !== 'agent') return { error: `a ${kind} has no file of its own` }
  const plugin = source.startsWith('plugin:') ? source.slice(7) : ''
  const short = plugin && name.startsWith(plugin + ':') ? name.slice(plugin.length + 1) : name.split(':').pop()
  if (!SEGMENT.test(short) || (plugin && !SEGMENT.test(plugin))) return { error: 'unexpected name' }
  const cwd = ownCwd()
  const roots = [
    ...(plugin ? pluginDirs(plugin, cwd) : []),
    ...(source === 'project' || source === 'local' || !plugin ? (cwd && isAbsolute(cwd) ? [join(cwd, '.claude')] : []) : []),
    ...(source === 'user' || !plugin ? [join(homedir(), '.claude')] : []),
  ]
  const rel = kind === 'skill' ? ['skills', short, 'SKILL.md'] : ['agents', short + '.md']
  return firstFile(roots.map(r => join(r, ...rel))) ?? { error: `${kind} file not found` }
}

const json = (res, body) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body))

const send = (res, text) => res.write(`data: ${text.replace(/\n/g, '')}\n\n`)

// The mod rewrites the file whole; poll its mtime (fs.watch misses atomic renames on some systems).
watchFile(file, { interval: 200 }, () => {
  const text = readSnapshot()
  if (text) for (const res of clients) send(res, text)
})

// An open tab keeps the page it loaded; tell it to reload when the page file changes on disk.
const page = join(here, PAGE[0])
watchFile(page, { interval: 1000 }, (cur, prev) => {
  if (cur.mtimeMs !== prev.mtimeMs) for (const res of clients) res.write('event: reload\ndata: page\n\n')
})

const server = createServer((req, res) => {
  res.setHeader('content-security-policy', CSP)
  res.setHeader('x-content-type-options', 'nosniff')
  res.setHeader('referrer-policy', 'no-referrer')
  res.setHeader('cache-control', 'no-store')
  // Refuses DNS-rebinding pages: the browser sends the attacker's host name here.
  const { port } = server.address()
  if (req.headers.host !== `127.0.0.1:${port}` && req.headers.host !== `localhost:${port}`) {
    res.writeHead(403, { 'content-type': 'text/plain' }).end('q-graph: bad host')
    return
  }
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  const asset = ASSETS[url.pathname]
  if (asset) {
    serve(res, asset)
    return
  }
  if (!tokenOk(url.searchParams.get('k'))) {
    res.writeHead(401, { 'content-type': 'text/plain' }).end('q-graph: missing or wrong token. Open the link from /q-graph web.')
    return
  }
  if (url.pathname === '/events') {
    if (clients.size >= MAX_CLIENTS) {
      res.writeHead(503, { 'content-type': 'text/plain' }).end('q-graph: too many open viewers')
      return
    }
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' })
    clients.add(res)
    const now = readSnapshot()
    if (now) send(res, now)
    req.on('close', () => clients.delete(res))
    return
  }
  if (url.pathname === '/stats' && process.env.Q_GRAPH_TEST) {
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(stats))
    return
  }
  if (url.pathname === '/snapshot.json') {
    res.writeHead(200, { 'content-type': 'application/json' }).end(readSnapshot() ?? 'null')
    return
  }
  if (url.pathname === '/detail') {
    const agent = url.searchParams.get('agent') || 'main'
    const sid = url.searchParams.get('session')
    let body
    try {
      // No session: this viewer's own. A session the scan does not know gets an error, never a path.
      const transcript = sid ? sessionTranscript(sid) : transcriptPath()
      body = sid && !transcript ? emptyDetail(agent, 'unknown session') : detail(agent, url.searchParams.get('use'), transcript)
    } catch (e) {
      body = emptyDetail(agent, `detail failed: ${e?.message ?? e}`)
    }
    json(res, body)
    return
  }
  if (url.pathname === '/harness-scopes') {
    let body
    try {
      body = harnessScopes()
    } catch (e) {
      body = { cwd: null, project: null, plugins: {}, error: `harness scopes failed: ${e?.message ?? e}` }
    }
    json(res, body)
    return
  }
  if (url.pathname === '/harness-file') {
    let body
    try {
      body = harnessFile(url.searchParams.get('kind') || '', url.searchParams.get('name') || '', url.searchParams.get('source') || '')
    } catch (e) {
      body = { error: `harness file failed: ${e?.message ?? e}` }
    }
    json(res, body)
    return
  }
  if (url.pathname === '/sessions') {
    let body
    try {
      body = sessions()
    } catch (e) {
      body = { self: null, sessions: [], error: `sessions failed: ${e?.message ?? e}` }
    }
    json(res, body)
    return
  }
  if (url.pathname === '/session') {
    const id = url.searchParams.get('id') || ''
    let body
    try {
      body = sessionGraph(id)
    } catch (e) {
      body = { session: id, graph: null, error: `session failed: ${e?.message ?? e}` }
    }
    json(res, body)
    return
  }
  if (url.pathname === '/') {
    serve(res, PAGE)
    return
  }
  res.writeHead(404, { 'content-type': 'text/plain' }).end('not found')
})

let closed = false
const shutdown = () => {
  if (closed) return
  closed = true
  unwatchFile(file)
  unwatchFile(page)
  for (const res of clients) res.end()
  server.close()
  try {
    rmSync(dir, { recursive: true, force: true })
  } catch {
    // The OS cleans its temp folder in the end.
  }
  process.exit(0)
}

// Heartbeats keep proxies and browsers from dropping an idle stream; the parent check ends an
// orphaned viewer when Claude Code exits without killing it.
setInterval(() => {
  for (const res of clients) res.write(': ping\n\n')
  let alive = true
  try {
    process.kill(parent, 0)
  } catch {
    alive = false
  }
  if (!alive || process.ppid !== parent) shutdown()
}, 5000).unref()

for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, shutdown)
for (const ev of ['uncaughtException', 'unhandledRejection']) process.on(ev, shutdown)
// Last resort for exits that skip shutdown().
process.on('exit', () => {
  try {
    rmSync(dir, { recursive: true, force: true })
  } catch {
    // The OS cleans its temp folder in the end.
  }
})

server.listen(0, '127.0.0.1', () => {
  const { port } = server.address()
  // Fails loudly when the folder vanished before the mod could learn it.
  statSync(file)
  process.stdout.write(`${JSON.stringify({ ready: true, port, file, token })}\n`)
})
