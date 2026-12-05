// Run with: node --test viewer/server.test.mjs
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const base = mkdtempSync(join(tmpdir(), 'q-graph-servertest-'))
const projects = join(base, 'projects')
/** The session under test: an id the sessions scan accepts, its transcript and its folder. */
const SID = 'aaaa1111-0000-sess'
const session = join(projects, 'proj', `${SID}.jsonl`)
const sessDir = join(projects, 'proj', SID)
const SUBAGENTS = 300
const at = s => `2026-10-14T10:00:${String(s % 60).padStart(2, '0')}.000Z`
const rec = r => `${JSON.stringify(r)}\n`
const call = (id, s) =>
  rec({ type: 'assistant', timestamp: at(s), message: { id: `m${id}`, model: 'claude-x', content: [{ type: 'tool_use', id, name: 'Bash', input: { command: `echo ${id}` } }] } })

let child
let info
let staleDir
let staleSeen
let ownedDir
let freshDir
let keptSeen

/** GET with an explicit Host header (fetch cannot set one). */
const get = (path, { host = `127.0.0.1:${info.port}`, token = info.token } = {}) =>
  new Promise((resolve, reject) => {
    const q = token === null ? '' : `${path.includes('?') ? '&' : '?'}k=${token}`
    const req = request({ host: '127.0.0.1', port: info.port, path: path + q, headers: { host } }, res => {
      let body = ''
      res.on('data', d => (body += d))
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }))
    })
    req.on('error', reject)
    req.end()
  })

before(async () => {
  mkdirSync(join(sessDir, 'subagents'), { recursive: true })
  writeFileSync(session, rec({ type: 'user', timestamp: at(0), cwd: '/work/demo', gitBranch: 'feat/x', message: { role: 'user', content: 'hello' } }) + rec({ type: 'ai-title', aiTitle: 'Demo session' }) + call('main1', 1))
  for (let i = 0; i < SUBAGENTS; i++) {
    writeFileSync(join(sessDir, 'subagents', `agent-a${i}.jsonl`), call(`s${i}`, 2))
  }
  // A stale viewer folder from a crashed run, and a fresh one that must stay.
  staleDir = join(tmpdir(), 'q-graph-Zz9Zz9')
  mkdirSync(staleDir, { recursive: true })
  const old = new Date(Date.now() - 48 * 3600 * 1000)
  utimesSync(staleDir, old, old)
  // An old folder whose owner is alive (this test process) and a fresh folder: both stay.
  ownedDir = join(tmpdir(), 'q-graph-Yy8Yy8')
  mkdirSync(ownedDir, { recursive: true })
  writeFileSync(join(ownedDir, 'owner.pid'), String(process.pid))
  writeFileSync(join(ownedDir, 'snapshot.json'), '{}')
  utimesSync(ownedDir, old, old)
  freshDir = join(tmpdir(), 'q-graph-Xx7Xx7')
  mkdirSync(freshDir, { recursive: true })
  writeFileSync(join(freshDir, 'snapshot.json'), '{}')

  child = spawn(process.execPath, [join(here, 'server.mjs')], {
    // HOME points at a folder of the test's own, so the harness file lookup never reads the real ~/.claude.
    env: { ...process.env, HOME: join(base, 'home'), Q_GRAPH_PROJECTS_ROOT: projects, Q_GRAPH_TEST: '1' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  info = await new Promise((resolve, reject) => {
    let buf = ''
    child.stdout.on('data', d => {
      buf += d
      if (buf.includes('\n')) resolve(JSON.parse(buf.split('\n')[0]))
    })
    child.on('exit', code => reject(new Error(`server exited early: ${code}`)))
  })
  staleSeen = existsSync(staleDir)
  keptSeen = existsSync(join(ownedDir, 'snapshot.json')) && existsSync(join(freshDir, 'snapshot.json'))
  writeFileSync(info.file, JSON.stringify({ transcript: session }))
})

after(() => {
  child?.kill('SIGTERM')
  for (const d of [staleDir, ownedDir, freshDir]) rmSync(d, { recursive: true, force: true })
  rmSync(base, { recursive: true, force: true })
})

test('startup sweeps stale viewer folders and creates the snapshot with mode 0600', () => {
  assert.equal(staleSeen, false)
  assert.equal(keptSeen, true)
  assert.ok(existsSync(join(dirname(info.file), 'owner.pid')))
  assert.equal(statSync(info.file).mode & 0o777, 0o600)
})

test('401 without or with a wrong token, 200 with the token', async () => {
  for (const path of ['/sessions', `/session?id=${SID}`, '/detail?agent=main', '/events']) {
    assert.equal((await get(path, { token: null })).status, 401, path)
    assert.equal((await get(path, { token: 'nope' })).status, 401, path)
    assert.equal((await get(path, { token: info.token + 'x' })).status, 401, path)
  }
  assert.equal((await get('/snapshot.json')).status, 200)
  assert.equal((await get('/')).status, 200)
})

test('the theme sheet is served as CSS without a token, and only to a valid Host', async () => {
  const res = await get('/q-theme.css', { token: null })
  assert.equal(res.status, 200)
  assert.match(res.headers['content-type'], /^text\/css/)
  assert.match(res.body, /--q-bg:/)
  assert.equal((await get('/q-theme.css', { host: 'evil.example', token: null })).status, 403)
})

test('the component kit sheet is served as CSS without a token', async () => {
  const res = await get('/q-kit.css', { token: null })
  assert.equal(res.status, 200)
  assert.match(res.headers['content-type'], /^text\/css/)
  assert.match(res.body, /\.q-shell/)
})

test('the icon is served as SVG without a token', async () => {
  const res = await get('/icon.svg', { token: null })
  assert.equal(res.status, 200)
  assert.match(res.headers['content-type'], /^image\/svg\+xml/)
  assert.match(res.body, /<svg /)
})

test('403 for a Host other than 127.0.0.1:<port> or localhost:<port>', async () => {
  assert.equal((await get('/snapshot.json', { host: 'evil.example' })).status, 403)
  assert.equal((await get('/snapshot.json', { host: `evil.example:${info.port}` })).status, 403)
  assert.equal((await get('/reactflow-base.css', { host: 'evil.example', token: null })).status, 403)
  assert.equal((await get('/snapshot.json', { host: `localhost:${info.port}` })).status, 200)
})

test('every response carries the security headers; the CSP allows the page CDNs', async () => {
  for (const res of [await get('/'), await get('/sessions'), await get('/sessions', { token: null })]) {
    assert.match(res.headers['content-security-policy'], /default-src 'none'/)
    assert.match(res.headers['content-security-policy'], /script-src [^;]*https:\/\/cdnjs\.cloudflare\.com[^;]*https:\/\/cdn\.jsdelivr\.net/)
    assert.match(res.headers['content-security-policy'], /frame-ancestors 'none'/)
    assert.equal(res.headers['x-content-type-options'], 'nosniff')
    assert.equal(res.headers['referrer-policy'], 'no-referrer')
    assert.equal(res.headers['cache-control'], 'no-store')
  }
})

test('a bad agent id is rejected without echoing paths', async () => {
  const res = await get('/detail?agent=' + encodeURIComponent('../../etc/passwd'))
  const body = JSON.parse(res.body)
  assert.match(body.error, /bad agent id/)
  const missing = JSON.parse((await get('/detail?agent=nosuchagent')).body)
  assert.equal(missing.error, 'transcript not found')
  assert.ok(!JSON.stringify(missing).includes(base))
})

test('the Timeline is gone: /timeline is 404', async () => {
  assert.equal((await get('/timeline')).status, 404)
})

test('the Geist fonts are served as woff2 without a token', async () => {
  for (const f of ['Geist-Variable.woff2', 'GeistMono-Variable.woff2']) {
    const res = await get(`/fonts/${f}`, { token: null })
    assert.equal(res.status, 200)
    assert.equal(res.headers['content-type'], 'font/woff2')
  }
})

test('/session builds a session graph from its transcripts, and many subagent files are parsed once', async () => {
  const stat = async () => JSON.parse((await get('/stats')).body).bytesParsed
  const res = await get(`/session?id=${SID}`)
  assert.equal(res.status, 200)
  const { graph, error } = JSON.parse(res.body)
  assert.equal(error, undefined)
  assert.equal(graph.order.length, SUBAGENTS + 1)
  assert.equal(graph.order[0], 'main')
  assert.equal(graph.fromDisk, true)
  // The transcript was just written, so a call with no result yet means its agent still runs.
  const sub = graph.agents.a0
  assert.deepEqual([sub.kind, sub.parentId, sub.status, sub.currentTool, sub.tools.Bash, sub.tokens], ['subagent', 'main', 'running', 'Bash', 1, null])
  const first = await stat()
  assert.ok(first > 0)
  for (let i = 0; i < 3; i++) assert.equal(JSON.parse((await get(`/session?id=${SID}`)).body).graph.order.length, SUBAGENTS + 1)
  assert.equal(await stat(), first, 'repeat polls must not re-parse any file')
  // Untouched for long, the same open call is history: the agent is done.
  const old = new Date(Date.now() - 3600 * 1000)
  utimesSync(session, old, old)
  const ended = JSON.parse((await get(`/session?id=${SID}`)).body)
  assert.deepEqual([ended.active, ended.graph.agents.a0.status, ended.graph.agents.main.status], [false, 'completed', 'idle'])
  utimesSync(session, new Date(), new Date())
})

test('/sessions lists recent sessions with title, folder, branch and activity; the snapshot names this one', async () => {
  writeFileSync(info.file, JSON.stringify({ session: SID, transcript: session }))
  const body = JSON.parse((await get('/sessions')).body)
  assert.equal(body.self, SID)
  const me = body.sessions.find(x => x.id === SID)
  assert.deepEqual([me.self, me.title, me.cwd, me.branch, me.activity], [true, 'Demo session', '/work/demo', 'feat/x', 'active'])
  assert.ok(!JSON.stringify(body).includes(base), 'no path of the projects folder is sent')
  writeFileSync(info.file, JSON.stringify({ transcript: session }))
})

test('a session id is only ever looked up in the scan: unknown, traversal and linked files get an error', async () => {
  const outside = join(base, 'secret.jsonl')
  writeFileSync(outside, rec({ type: 'user', timestamp: at(0), cwd: '/secret', message: { role: 'user', content: 'secret prompt' } }))
  const link = join(projects, 'proj', 'bbbb2222-link.jsonl')
  symlinkSync(outside, link)
  try {
    for (const id of ['cccc3333-none', '../../secret', 'bbbb2222-link', '']) {
      assert.match(JSON.parse((await get(`/session?id=${encodeURIComponent(id)}`)).body).error, /unknown session/, id)
      assert.equal(JSON.parse((await get(`/detail?session=${encodeURIComponent(id || 'x')}&agent=main`)).body).error, 'unknown session', id)
    }
    const list = JSON.parse((await get('/sessions')).body)
    assert.ok(!list.sessions.some(x => x.id === 'bbbb2222-link'), 'a linked transcript is not listed')
    assert.ok(!JSON.stringify(list).includes('secret prompt'))
  } finally {
    rmSync(link, { force: true })
  }
})

test('/detail?session= reads that session\'s transcripts', async () => {
  writeFileSync(info.file, JSON.stringify({ transcript: null }))
  const d = JSON.parse((await get(`/detail?session=${SID}&agent=a1`)).body)
  assert.equal(d.error, undefined)
  assert.deepEqual(d.calls.map(c => c.id), ['s1'])
  writeFileSync(info.file, JSON.stringify({ transcript: session }))
})

test('a transcript outside the projects folder or not .jsonl is not served', async () => {
  const outside = join(base, 'outside.jsonl')
  writeFileSync(outside, call('o', 1))
  for (const transcript of [outside, join(base, 'projects', 'proj', 'sess', 'subagents', 'agent-a1.meta.json')]) {
    writeFileSync(info.file, JSON.stringify({ transcript }))
    assert.equal(JSON.parse((await get('/detail?agent=main')).body).error, 'no transcript yet')
  }
  writeFileSync(info.file, JSON.stringify({ transcript: session }))
})

test('SSE clients are capped', async () => {
  const open = []
  const status = () =>
    new Promise(resolve => {
      const req = request({ host: '127.0.0.1', port: info.port, path: `/events?k=${info.token}`, headers: { host: `127.0.0.1:${info.port}` } }, res => {
        open.push(req)
        resolve(res.statusCode)
      })
      req.end()
    })
  const codes = []
  for (let i = 0; i < 18; i++) codes.push(await status())
  for (const req of open) req.destroy()
  assert.equal(codes.filter(c => c === 200).length, 16)
  assert.equal(codes.filter(c => c === 503).length, 2)
})

test('a Workflow run: its agents are read from subagents/workflows/<runId>/ and hang under its run and phase', async () => {
  const sess = sessDir
  const runDir = join(sess, 'subagents', 'workflows', 'wf_t1')
  mkdirSync(runDir, { recursive: true })
  mkdirSync(join(sess, 'workflows'), { recursive: true })
  appendFileSync(
    session,
    rec({ type: 'assistant', timestamp: at(3), message: { id: 'mwf', model: 'claude-x', content: [{ type: 'tool_use', id: 'wfcall', name: 'Workflow', input: { script: 'x' } }] } }),
  )
  writeFileSync(join(sess, 'workflows', 'wf_t1.json'), JSON.stringify({ runId: 'wf_t1', timestamp: at(4), script: "export const meta = { name: 'audit', description: 'x' }" }))
  mkdirSync(join(sess, 'workflows', 'scripts'), { recursive: true })
  writeFileSync(join(sess, 'workflows', 'scripts', 'audit-wf_t1.js'), "export const meta = { name: 'audit', phases: [{ title: 'Scan' }, { title: 'Verify' }] }\n")
  writeFileSync(join(runDir, 'agent-w1.jsonl'), call('w1call', 5))
  writeFileSync(join(runDir, 'agent-w1.meta.json'), JSON.stringify({ agentType: 'workflow-subagent', description: 'check one claim', workflowPhase: 'Verify' }))

  const detail = JSON.parse((await get('/detail?agent=w1')).body)
  assert.equal(detail.error, undefined)
  assert.deepEqual(detail.calls.map(c => c.id), ['w1call'])

  const { graph: g } = JSON.parse((await get(`/session?id=${SID}`)).body)
  const run = g.agents.wf_t1
  const agent = g.agents.w1
  assert.deepEqual([run.kind, run.type, run.label, run.parentId, run.status, run.progress], ['workflow', 'workflow', 'audit', 'main', 'running', '0/1 agents'])
  assert.deepEqual([agent.parentId, agent.label, agent.runId], ['wf_t1.Verify', 'check one claim', 'wf_t1'])
  assert.deepEqual(g.order.filter(id => g.agents[id].parentId === 'wf_t1').map(id => [id, g.agents[id].type, g.agents[id].status]), [['wf_t1.Scan', 'phase', 'idle'], ['wf_t1.Verify', 'phase', 'running']])
  assert.equal(g.order.length, SUBAGENTS + 5)
})

test('GET /harness-file reads the file behind a piece of the harness, and only a piece the harness lists', async () => {
  const home = join(base, 'home')
  const rule = join(base, 'rules', 'conventions.md')
  mkdirSync(dirname(rule), { recursive: true })
  writeFileSync(rule, 'Use English.')
  writeFileSync(join(base, 'rules', 'secret.md'), 'not listed')
  mkdirSync(join(home, '.claude', 'skills', 'notes'), { recursive: true })
  writeFileSync(join(home, '.claude', 'skills', 'notes', 'SKILL.md'), '---\nname: notes\n---\nTake notes.')
  const plugin = join(base, 'cache', 'q-engine', '1.0.0')
  mkdirSync(join(plugin, 'agents'), { recursive: true })
  writeFileSync(join(plugin, 'agents', 'swe-engineer.md'), 'You are an engineer.')
  mkdirSync(join(home, '.claude', 'plugins'), { recursive: true })
  writeFileSync(join(home, '.claude', 'plugins', 'installed_plugins.json'), JSON.stringify({ version: 2, plugins: { 'q-engine@q-harness': [{ scope: 'user', installPath: plugin }] } }))
  const items = [
    { kind: 'rule', name: rule, source: 'project' },
    { kind: 'skill', name: 'notes', source: 'user' },
    { kind: 'agent', name: 'q-engine:swe-engineer', source: 'plugin:q-engine' },
    { kind: 'skill', name: '../../etc', source: 'user' },
    { kind: 'mcp', name: 'context7', source: 'mcp config' },
  ]
  writeFileSync(info.file, JSON.stringify({ transcript: session, graph: { harness: { rules: [rule], hooks: {}, skills: 1, mcpServers: ['context7'], agents: 1, items } } }))
  const file = async (kind, name, source) => JSON.parse((await get(`/harness-file?kind=${kind}&name=${encodeURIComponent(name)}&source=${encodeURIComponent(source)}`)).body)
  try {
    assert.equal((await file('rule', rule, 'project')).text, 'Use English.')
    assert.match((await file('skill', 'notes', 'user')).text, /Take notes/)
    assert.equal((await file('agent', 'q-engine:swe-engineer', 'plugin:q-engine')).text, 'You are an engineer.')
    // Not in the harness, a name that would leave its folder, and a kind with no file: refused.
    assert.ok((await file('rule', join(base, 'rules', 'secret.md'), 'project')).error)
    assert.ok((await file('skill', '../../etc', 'user')).error)
    assert.ok((await file('mcp', 'context7', 'mcp config')).error)
  } finally {
    writeFileSync(info.file, JSON.stringify({ transcript: session }))
  }
})

test('GET /harness-scopes names the project and the scope whose settings enable each plugin', async () => {
  const home = join(base, 'home')
  mkdirSync(join(home, '.claude'), { recursive: true })
  writeFileSync(join(home, '.claude', 'settings.json'), JSON.stringify({ enabledPlugins: { 'q-engine@q-harness': true, 'old@q-harness': false, 'audit-loop@dir': true } }))
  // Installed under one name, its manifest (and so its pieces) under another.
  const manifest = join(home, '.claude', 'plugins', 'cache', 'dir', 'audit-loop', '1.0.0', '.claude-plugin')
  mkdirSync(manifest, { recursive: true })
  writeFileSync(join(manifest, 'plugin.json'), JSON.stringify({ name: 'team-audit' }))
  const s = JSON.parse((await get('/harness-scopes')).body)
  // The session's cwd comes from its transcript: /work/demo.
  assert.equal(s.project, 'demo')
  assert.equal(s.plugins['q-engine'], 'user')
  assert.equal(s.plugins.old, undefined)
  assert.equal(s.plugins['audit-loop'], 'user')
  assert.equal(s.plugins['team-audit'], 'user')
  assert.equal((await get('/harness-scopes', { token: null })).status, 401)
})
