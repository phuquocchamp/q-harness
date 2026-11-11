// q-graph node detail: reads a Claude Code transcript (JSONL) and builds what the viewer shows
// when a node is clicked, every agent of a session as lanes (the graph of a session no hook recorded), and a
// session's title, folder and branch for the sessions list. Pure ESM for Node 18+ or Bun, no dependencies.
// A TranscriptIndex remembers how far it has read, so a 15 MB file is parsed once and each later
// request only reads the lines appended since.

import { closeSync, fstatSync, openSync, readSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'

export const INPUT_CAP = 4000
export const OUTPUT_CAP = 8000
export const CALL_LIMIT = 50
export const TIMELINE_CALL_CAP = 5000
export const HINT_CAP = 120
export const PROMPT_CAP = 200
/** Calls kept per index; older ones are dropped (and counted in `dropped`). */
export const FULL_CALL_MAX = 2000
export const SLIM_CALL_MAX = TIMELINE_CALL_CAP
const PROMPT_MAX = 2000
const DEPTH_MAX = 8
/** Bytes of transcript parsed so far; lets a test tell a cache hit from a re-parse. */
export const stats = { bytesParsed: 0 }

const CHUNK = 4 * 1024 * 1024
const SPAWN_TOOLS = new Set(['Agent', 'Task'])

/** Mirrors hooks/lib/graph.ts `useKey`. */
export const useKeyOf = (tool, input) => {
  if (SPAWN_TOOLS.has(tool)) return null
  if (tool === 'Skill' && input && typeof input.skill === 'string' && input.skill) return `skill:${input.skill}`
  if (tool.startsWith('mcp__')) return `mcp:${tool.slice(5).split('__')[0] || tool}`
  return tool
}

export const cap = (s, n) => (s.length > n ? `${s.slice(0, n)}…(truncated, ${s.length} chars)` : s)

/** Whitespace collapsed to single spaces, at most `n` chars. */
const oneLine = (s, n) => {
  const t = String(s).replace(/\s+/g, ' ').trim()
  return t.length > n ? `${t.slice(0, n - 1)}…` : t
}

const str = v => (typeof v === 'string' ? v : '')
/** The first line of a label, at most 60 characters. */
const firstLabel = v => {
  const l = str(v).split('\n')[0].trim()
  return l.length > 60 ? `${l.slice(0, 59)}…` : l
}
const baseName = p => p.split(/[\\/]/).filter(Boolean).pop() ?? p

/** One line telling calls of the same tool apart on the timeline. */
export const hintOf = (tool, input) => {
  const i = input && typeof input === 'object' ? input : {}
  let h = ''
  if (tool === 'Bash') h = str(i.command)
  else if (['Read', 'Edit', 'Write', 'NotebookEdit'].includes(tool)) h = baseName(str(i.file_path) || str(i.notebook_path))
  else if (tool === 'Grep' || tool === 'Glob') h = str(i.pattern)
  else if (tool === 'Skill') h = str(i.skill)
  else if (SPAWN_TOOLS.has(tool)) h = str(i.description)
  else if (tool === 'WebFetch') h = str(i.url)
  else if (tool === 'WebSearch') h = str(i.query)
  else if (tool.startsWith('mcp__')) h = tool.split('__').slice(2).join('__')
  return oneLine(h, HINT_CAP)
}

/** Every string inside a tool input capped; image blocks replaced. */
const capDeep = (v, n, depth = 0) => {
  if (typeof v === 'string') return cap(v, n)
  if (v && typeof v === 'object' && depth >= DEPTH_MAX) return '[nested]'
  if (Array.isArray(v)) return v.map(x => capDeep(x, n, depth + 1))
  if (v && typeof v === 'object') {
    if (v.type === 'image') return '[image]'
    const out = {}
    for (const [k, x] of Object.entries(v)) out[k] = capDeep(x, n, depth + 1)
    return out
  }
  return v
}

/** Text of a message content: a string, or blocks joined with newlines. */
const textOf = content => {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return content == null ? '' : JSON.stringify(content)
  return content
    .map(b => {
      if (typeof b === 'string') return b
      if (!b || typeof b !== 'object') return ''
      if (b.type === 'text') return b.text ?? ''
      if (b.type === 'image') return '[image]'
      if (b.type === 'tool_reference') return b.tool_name ?? ''
      return JSON.stringify(b)
    })
    .join('\n')
}

const emptyState = slim => ({
  slim,
  maxCalls: slim ? SLIM_CALL_MAX : FULL_CALL_MAX,
  dropped: 0,
  callBytes: 0,
  calls: new Map(),
  usage: new Map(),
  firstPrompt: null,
  lastPrompt: null,
  prompts: [],
  result: null,
  handback: null,
  model: null,
  startedAt: null,
  endedAt: null,
})

/** Applies one parsed JSONL record to the state. Unknown record types are ignored. */
const apply = (st, rec) => {
  if (!rec || typeof rec !== 'object') return
  const ts = typeof rec.timestamp === 'string' ? rec.timestamp : null
  if (ts && (rec.type === 'user' || rec.type === 'assistant')) {
    st.startedAt ??= ts
    st.endedAt = ts
  }
  const msg = rec.message
  if (!msg || typeof msg !== 'object') return

  if (rec.type === 'assistant') {
    if (typeof msg.model === 'string' && msg.model !== '<synthetic>') st.model = msg.model
    if (msg.usage && !st.slim) st.usage.set(msg.id ?? rec.uuid ?? st.usage.size, msg.usage)
    if (!Array.isArray(msg.content)) return
    for (const b of msg.content) {
      if (b?.type === 'text' && typeof b.text === 'string' && b.text.trim()) {
        if (!st.slim) st.result = b.text
      }
      else if (b?.type === 'tool_use' && typeof b.id === 'string' && !st.calls.has(b.id)) {
        const tool = String(b.name ?? '')
        // A background subagent hands its final report back through a tool call, not as text.
        if (!st.slim && tool === 'SubagentHandback' && typeof b.input?.message === 'string') st.handback = b.input.message
        const input = st.slim ? null : capDeep(b.input ?? null, INPUT_CAP)
        const call = {
          id: b.id,
          tool,
          useKey: useKeyOf(tool, b.input),
          hint: hintOf(tool, b.input),
          input,
          output: null,
          persisted: null,
          isError: false,
          startedAt: ts,
          endedAt: null,
          agentId: undefined,
          size: 200 + (input === null ? 0 : JSON.stringify(input).length),
        }
        st.calls.set(b.id, call)
        st.callBytes += call.size
        if (st.calls.size > st.maxCalls) {
          const [oldId, old] = st.calls.entries().next().value
          st.calls.delete(oldId)
          st.callBytes -= old.size
          st.dropped++
        }
      }
    }
    return
  }

  if (rec.type !== 'user') return
  const content = msg.content
  const results = Array.isArray(content) ? content.filter(b => b?.type === 'tool_result') : []
  if (results.length) {
    const tur = rec.toolUseResult && typeof rec.toolUseResult === 'object' ? rec.toolUseResult : null
    for (const r of results) {
      const call = st.calls.get(r.tool_use_id)
      if (!call) continue
      if (!st.slim) {
        call.output = cap(textOf(r.content), OUTPUT_CAP)
        call.size += call.output.length
        st.callBytes += call.output.length
      }
      call.isError = r.is_error === true
      call.endedAt = ts
      if (tur && results.length === 1) {
        if (typeof tur.persistedOutputPath === 'string') call.persisted = tur.persistedOutputPath
        if (SPAWN_TOOLS.has(call.tool) && typeof tur.agentId === 'string') call.agentId = tur.agentId
      }
    }
    return
  }
  if (rec.isMeta) return
  const text = textOf(content)
  if (!text.trim()) return
  if (!st.slim) st.firstPrompt ??= cap(text, OUTPUT_CAP)
  if (!text.trimStart().startsWith('<')) {
    if (!st.slim) st.lastPrompt = cap(text, OUTPUT_CAP)
    if (ts) {
      st.prompts.push({ at: ts, text: oneLine(text, PROMPT_CAP) })
      if (st.prompts.length > PROMPT_MAX) st.prompts.shift()
    }
  }
}

const isUnder = (path, root) => {
  const p = resolve(path)
  const r = resolve(root)
  return p.startsWith(r.endsWith(sep) ? r : r + sep)
}

/**
 * Incremental index of one transcript file. `root` bounds where persisted outputs may be read
 * from (the project dir); it defaults to the file's own folder.
 */
export class TranscriptIndex {
  constructor(file, { root = dirname(file), slim = false } = {}) {
    this.file = file
    this.root = root
    this.slim = slim
    this.offset = 0
    this.ino = null
    this.state = emptyState(slim)
  }

  /** Rough memory held by the parsed state, for cache budgeting. */
  approxBytes() {
    const st = this.state
    return 2048 + st.callBytes + st.prompts.length * 300 + (st.result?.length ?? 0) + (st.handback?.length ?? 0) + (st.slim ? 0 : 2 * OUTPUT_CAP)
  }

  /** Reads bytes appended since the last call. Returns false when the file is missing. */
  update() {
    let fd
    try {
      fd = openSync(this.file, 'r')
    } catch {
      return false
    }
    try {
      const { size, ino } = fstatSync(fd)
      // A shrunk file or a new inode (replaced by rotation) is read again from the start.
      if (size < this.offset || (this.ino !== null && ino !== this.ino)) {
        this.offset = 0
        this.state = emptyState(this.slim)
      }
      this.ino = ino
      let carry = Buffer.alloc(0)
      let pos = this.offset
      while (pos < size) {
        const buf = Buffer.allocUnsafe(Math.min(CHUNK, size - pos))
        const n = readSync(fd, buf, 0, buf.length, pos)
        if (n <= 0) break
        pos += n
        stats.bytesParsed += n
        const data = carry.length ? Buffer.concat([carry, buf.subarray(0, n)]) : buf.subarray(0, n)
        const nl = data.lastIndexOf(0x0a)
        if (nl < 0) {
          carry = data
          continue
        }
        this.parse(data.subarray(0, nl).toString('utf8'))
        // `data` always starts at `this.offset`: the carry is the unread tail of the last chunk.
        this.offset += nl + 1
        carry = data.subarray(nl + 1)
      }
      // A partial last line stays unread until its newline arrives.
      return true
    } finally {
      closeSync(fd)
    }
  }

  parse(text) {
    for (const line of text.split('\n')) {
      if (!line.trim()) continue
      let rec
      try {
        rec = JSON.parse(line)
      } catch {
        continue
      }
      apply(this.state, rec)
    }
  }

  /** The persisted file's text, read once, only when it lies under the root. */
  outputOf(call) {
    if (call.persisted && !call.persistedRead) {
      call.persistedRead = true
      try {
        if (isUnder(call.persisted, this.root)) {
          const fd = openSync(call.persisted, 'r')
          try {
            const size = fstatSync(fd).size
            const buf = Buffer.alloc(Math.min(size, OUTPUT_CAP))
            const n = readSync(fd, buf, 0, buf.length, 0)
            call.output = buf.toString('utf8', 0, n) + (size > n ? `…(truncated, ${size} bytes)` : '')
          } finally {
            closeSync(fd)
          }
        }
      } catch {
        // Keep the preview from the tool_result.
      }
    }
    return call.output
  }

  /** Builds the Detail object. `main` picks the latest real prompt instead of the first one. */
  detail({ id = 'main', use = null, main = id === 'main', limit = CALL_LIMIT } = {}) {
    const st = this.state
    const usage = { input: 0, output: 0, cacheCreate: 0, cacheRead: 0 }
    for (const u of st.usage.values()) {
      usage.input += u.input_tokens ?? 0
      usage.output += u.output_tokens ?? 0
      usage.cacheCreate += u.cache_creation_input_tokens ?? 0
      usage.cacheRead += u.cache_read_input_tokens ?? 0
    }
    const calls = []
    const all = [...st.calls.values()]
    for (let i = all.length - 1; i >= 0 && calls.length < limit; i--) {
      const c = all[i]
      if (use && c.useKey !== use) continue
      const startMs = Date.parse(c.startedAt ?? '')
      const endMs = Date.parse(c.endedAt ?? '')
      calls.push({
        id: c.id,
        tool: c.tool,
        useKey: c.useKey,
        input: c.input,
        output: this.outputOf(c),
        isError: c.isError,
        startedAt: c.startedAt,
        endedAt: c.endedAt,
        durationMs: Number.isFinite(startMs) && Number.isFinite(endMs) ? endMs - startMs : null,
        ...(c.agentId ? { agentId: c.agentId } : {}),
      })
    }
    return {
      agent: {
        id,
        file: this.file,
        prompt: main ? st.lastPrompt : st.firstPrompt,
        result: st.handback ?? st.result,
        model: st.model,
        usage,
        startedAt: st.startedAt,
        endedAt: st.endedAt,
        toolCalls: st.calls.size + st.dropped,
      },
      calls,
    }
  }
}

/** The Detail returned when there is nothing to read. */
export const emptyDetail = (id, error) => ({
  agent: {
    id,
    file: null,
    prompt: null,
    result: null,
    model: null,
    usage: { input: 0, output: 0, cacheCreate: 0, cacheRead: 0 },
    startedAt: null,
    endedAt: null,
    toolCalls: 0,
  },
  calls: [],
  error,
})

const msOf = t => {
  const ms = Date.parse(t ?? '')
  return Number.isFinite(ms) ? ms : null
}
const earliest = (a, b) => (a == null ? b : b == null ? a : msOf(b) < msOf(a) ? b : a)
const latest = (a, b) => (a == null ? b : b == null ? a : msOf(b) > msOf(a) ? b : a)

/** The name in a Workflow script's `meta` (`name: 'deep-research'`), or null. */
export const runNameOf = script => {
  if (typeof script !== 'string') return null
  const m = /export\s+const\s+meta\s*=\s*\{[\s\S]*?\bname\s*:\s*(['"`])([^'"`\n]{1,80})\1/.exec(script)
  return m ? m[2] : null
}

/** The phase titles a Workflow script's `meta.phases` declares, in order (lib/graph.ts phaseTitles). */
export const phaseTitlesOf = script => {
  if (typeof script !== 'string') return []
  const meta = /export\s+const\s+meta\s*=\s*\{/.exec(script)
  if (!meta) return []
  const at = script.slice(meta.index).search(/["']?phases["']?\s*:\s*\[/)
  if (at < 0) return []
  const list = script.slice(meta.index + at)
  const close = list.search(/\]\s*,?\s*(\n|\})/)
  const body = close > 0 ? list.slice(0, close) : list.slice(0, 4000)
  const titles = []
  for (const m of body.matchAll(/["']?title["']?\s*:\s*(['"`])((?:(?!\1)[^\n\\]){1,60})\1/g)) {
    if (!titles.includes(m[2])) titles.push(m[2])
    if (titles.length >= 24) break
  }
  return titles
}

/** A phase lane's id, the same as its card's in the graph (lib/graph.ts phaseId). */
export const phaseLaneId = (runId, title) => `${runId}.${title.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 40) || 'phase'}`

/** How long after its Workflow call a run may start and still be that call's. */
const RUN_SLACK_MS = 10_000

/**
 * Builds the Timeline object. `main` is the main transcript's index; `subagents` are
 * `{ id, index, meta, runId? }` with `meta` the parsed agent-<id>.meta.json (or null) and `runId` set
 * for an agent a Workflow run started; `runs` are `{ runId, name?, startedAt? }`, one per run folder.
 * Each run becomes a `workflow` lane under the lane that made its Workflow call, its agents under it.
 */
export const buildTimeline = ({ main, subagents = [], runs = [], now = new Date().toISOString(), callCap = TIMELINE_CALL_CAP }) => {
  const sources = [{ id: 'main', index: main, meta: null }, ...subagents.filter(s => s.id !== 'main')]
  // Which lane holds each tool_use, and which Agent/Task call reported each child id.
  const owner = new Map()
  const spawnedBy = new Map()
  for (const s of sources) {
    for (const c of s.index.state.calls.values()) {
      owner.set(c.id, s.id)
      if (c.agentId) spawnedBy.set(c.agentId, { laneId: s.id, callId: c.id })
    }
  }

  const lanes = new Map()
  for (const s of sources) {
    const st = s.index.state
    const meta = s.meta && typeof s.meta === 'object' ? s.meta : {}
    let parentId = null
    let spawnCallId = null
    // A workflow agent hangs under its phase's lane, else under its run's.
    if (s.runId) parentId = str(meta.workflowPhase) ? phaseLaneId(s.runId, str(meta.workflowPhase)) : s.runId
    else if (s.id !== 'main') {
      const via = typeof meta.toolUseId === 'string' ? owner.get(meta.toolUseId) : undefined
      const fallback = spawnedBy.get(s.id)
      if (via && via !== s.id) [parentId, spawnCallId] = [via, meta.toolUseId]
      else if (fallback && fallback.laneId !== s.id) [parentId, spawnCallId] = [fallback.laneId, fallback.callId]
      else parentId = 'main'
    }
    const name = str(meta.name)
    const team = str(meta.teamName)
    // A named background subagent has `name` too; only a team member is a teammate.
    const kind = s.id === 'main' ? 'main' : team || meta.taskKind === 'in_process_teammate' ? 'teammate' : 'subagent'
    // A workflow agent is named by the label its script gave it (`resolve:renderer#1`), as Claude Code shows it.
    const label =
      kind === 'main' ? 'main' : kind === 'teammate' ? (name && team ? `${name}@${team}` : name || team) : name || (s.runId && firstLabel(meta.description)) || str(meta.agentType) || 'subagent'
    const all = [...st.calls.values()]
    const kept = all.length > callCap ? all.slice(all.length - callCap) : all
    lanes.set(s.id, {
      id: s.id,
      parentId,
      depth: 0,
      spawnCallId,
      kind,
      label,
      description: str(meta.description) || null,
      model: str(meta.model) || st.model,
      startedAt: st.startedAt,
      endedAt: st.endedAt,
      calls: kept.map(c => ({
        id: c.id,
        tool: c.tool,
        useKey: c.useKey,
        startedAt: c.startedAt,
        endedAt: c.endedAt,
        isError: c.isError,
        hint: c.hint ?? '',
        ...(c.agentId ? { agentId: c.agentId } : {}),
      })),
      truncated: st.dropped + all.length - kept.length,
      prompts: s.id === 'main' ? st.prompts : [],
      ...(s.runId ? { runId: s.runId } : {}),
    })
  }

  // One lane per Workflow run, under the lane whose Workflow call started it: the latest call made
  // before the run started (within RUN_SLACK_MS), each call used once; main when none matches.
  const calls = []
  for (const s of sources) for (const c of s.index.state.calls.values()) if (c.tool === 'Workflow') calls.push({ laneId: s.id, callId: c.id, at: msOf(c.startedAt) })
  calls.sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
  const taken = new Set()
  const byRunStart = [...runs].sort((a, b) => (msOf(a.startedAt) ?? Infinity) - (msOf(b.startedAt) ?? Infinity))
  for (const run of byRunStart) {
    if (lanes.has(run.runId)) continue
    const kids = [...lanes.values()].filter(l => l.runId === run.runId)
    let start = msOf(run.startedAt)
    for (const k of kids) start = start == null ? msOf(k.startedAt) : Math.min(start, msOf(k.startedAt) ?? start)
    const call = calls.filter(c => !taken.has(c.callId) && (start == null || c.at == null || c.at <= start + RUN_SLACK_MS)).pop()
    if (call) taken.add(call.callId)
    let startedAt = run.startedAt ?? null
    let endedAt = null
    for (const k of kids) {
      startedAt = earliest(startedAt, k.startedAt)
      endedAt = latest(endedAt, k.endedAt)
    }
    lanes.set(run.runId, {
      id: run.runId,
      parentId: call?.laneId ?? 'main',
      depth: 0,
      spawnCallId: call?.callId ?? null,
      kind: 'workflow',
      label: str(run.name) || run.runId,
      description: `${kids.length} agent${kids.length === 1 ? '' : 's'} · ${run.runId}`,
      model: null,
      startedAt,
      endedAt,
      calls: [],
      truncated: 0,
      prompts: [],
      runId: run.runId,
    })
    // One lane per phase, in the script's order, then any phase only an agent named.
    const titles = [...(run.phases ?? [])]
    for (const k of kids) {
      const p = str(subagents.find(s => s.id === k.id)?.meta?.workflowPhase)
      if (p && !titles.includes(p)) titles.push(p)
    }
    titles.forEach((title, i) => {
      const id = phaseLaneId(run.runId, title)
      if (lanes.has(id)) return
      const mine = kids.filter(k => k.parentId === id)
      let ps = null
      let pe = null
      for (const k of mine) {
        ps = earliest(ps, k.startedAt)
        pe = latest(pe, k.endedAt)
      }
      lanes.set(id, {
        id, parentId: run.runId, depth: 0, spawnCallId: null, kind: 'workflow', label: title,
        description: mine.length ? `${mine.length} agent${mine.length === 1 ? '' : 's'}` : 'not started',
        model: null, startedAt: ps, endedAt: pe, calls: [], truncated: 0, prompts: [], runId: run.runId, phaseIndex: i,
      })
    })
  }

  // A parent chain that loops back (bad meta) hangs off main instead.
  for (const lane of lanes.values()) {
    const seen = new Set([lane.id])
    for (let p = lane.parentId; p && p !== 'main'; p = lanes.get(p)?.parentId) {
      if (seen.has(p) || !lanes.has(p)) {
        lane.parentId = 'main'
        lane.spawnCallId = null
        break
      }
      seen.add(p)
    }
  }

  const children = new Map()
  for (const lane of lanes.values()) {
    if (!lane.parentId) continue
    if (!children.has(lane.parentId)) children.set(lane.parentId, [])
    children.get(lane.parentId).push(lane)
  }
  // Phase lanes keep the script's order; every other lane goes by its start.
  const byStart = (a, b) =>
    (a.phaseIndex ?? -1) - (b.phaseIndex ?? -1) || (msOf(a.startedAt) ?? Infinity) - (msOf(b.startedAt) ?? Infinity) || (a.id < b.id ? -1 : 1)
  const ordered = []
  const walk = (lane, depth) => {
    lane.depth = depth
    ordered.push(lane)
    for (const c of (children.get(lane.id) ?? []).sort(byStart)) walk(c, depth + 1)
  }
  walk(lanes.get('main'), 0)

  let startedAt = null
  let endedAt = null
  for (const lane of ordered) {
    startedAt = earliest(startedAt, lane.startedAt)
    endedAt = latest(endedAt, lane.endedAt)
  }
  return { now, startedAt, endedAt, lanes: ordered }
}

/** The lanes returned when there is nothing to read. */
export const emptyTimeline = (error, now = new Date().toISOString()) => ({ now, startedAt: null, endedAt: null, lanes: [], error })

// ---- Other sessions: what the sessions list and a session's graph are built from ----

/** JSONL lines parsed, skipping a cut first line (`cutHead`), a cut last line and anything not JSON. */
const records = (text, cutHead) => {
  const lines = text.split('\n')
  if (cutHead) lines.shift()
  lines.pop()
  const out = []
  for (const line of lines) {
    if (!line.trim()) continue
    try {
      out.push(JSON.parse(line))
    } catch {
      // A torn or foreign line.
    }
  }
  return out
}

/** The first real prompt a user record holds, on one line; null for tool results, meta and command records. */
const promptOf = rec => {
  if (rec?.type !== 'user' || rec.isMeta || !rec.message) return null
  const c = rec.message.content
  if (Array.isArray(c) && c.some(b => b?.type === 'tool_result')) return null
  const text = textOf(c).trim()
  return text && !text.startsWith('<') ? oneLine(text, 120) : null
}

/**
 * What the sessions list shows of a transcript, from its first and last bytes: the latest title Claude Code
 * gave it (`ai-title`, else a `summary`, else the first prompt), its folder (`cwd`), its latest git branch and
 * when it started. Null when the text holds no conversation yet.
 */
export const sessionInfoOf = (head, tail = '') => {
  const first = records(head, false)
  const last = tail ? records(tail, true) : []
  const all = [...first, ...last]
  let cwd = null
  let branch = null
  let startedAt = null
  let aiTitle = null
  let summary = null
  let prompt = null
  for (const r of all) {
    if (!r || typeof r !== 'object') continue
    if (!cwd && typeof r.cwd === 'string' && r.cwd) cwd = r.cwd
    if (typeof r.gitBranch === 'string' && r.gitBranch) branch = r.gitBranch
    if (!startedAt && typeof r.timestamp === 'string' && (r.type === 'user' || r.type === 'assistant')) startedAt = r.timestamp
    if (r.type === 'ai-title' && typeof r.aiTitle === 'string' && r.aiTitle.trim()) aiTitle = oneLine(r.aiTitle, 120)
    if (r.type === 'summary' && typeof r.summary === 'string' && r.summary.trim()) summary = oneLine(r.summary, 120)
    prompt ??= promptOf(r)
  }
  if (!startedAt && !cwd) return null
  return { title: aiTitle || summary || prompt, cwd, branch, startedAt }
}

const SPAWN_OR_RUN = new Set(['Agent', 'Task', 'Workflow'])
const ms = t => {
  const v = Date.parse(t ?? '')
  return Number.isFinite(v) ? v : null
}

/**
 * A session's graph in the snapshot's shape (lib/graph.ts SessionGraph), built from its lanes for a session
 * no hook of this viewer recorded. `active`: the transcript is still being written, so an open call means its
 * agent runs (or asks, for AskUserQuestion). Tokens are not in the slim index: null.
 */
export const graphFromTimeline = (t, { active = false } = {}) => {
  const agents = {}
  const order = []
  for (const l of t.lanes ?? []) {
    const open = active ? l.calls.filter(c => c.endedAt == null) : []
    const tools = {}
    const toolAt = {}
    for (const c of l.calls) {
      if (SPAWN_OR_RUN.has(c.tool)) continue
      const key = c.useKey || c.tool
      tools[key] = (tools[key] ?? 0) + 1
      toolAt[key] = ms(c.endedAt) ?? ms(c.startedAt) ?? 0
    }
    const running = open.length > 0
    const cur = open[open.length - 1]
    const phase = l.kind === 'workflow' && l.phaseIndex != null
    agents[l.id] = {
      id: l.id,
      parentId: l.id === 'main' ? null : l.parentId ?? 'main',
      kind: l.kind,
      type: l.kind === 'main' ? 'main' : l.kind === 'workflow' ? (phase ? 'phase' : 'workflow') : l.kind,
      label: l.label,
      model: l.model ?? '',
      description: l.id === 'main' ? (l.prompts?.[l.prompts.length - 1]?.text ?? '') : l.description ?? '',
      status: l.id === 'main' ? (running ? 'running' : 'idle') : running ? 'running' : 'completed',
      startedAt: ms(l.startedAt) ?? 0,
      endedAt: running ? null : ms(l.endedAt),
      waitingSince: null,
      tokens: null,
      toolCalls: l.calls.length + (l.truncated ?? 0),
      tools,
      currentTool: cur?.tool ?? null,
      currentUse: cur ? (SPAWN_OR_RUN.has(cur.tool) ? null : cur.useKey || cur.tool) : null,
      inFlight: open.map(c => ({ callId: c.id, tool: c.tool, use: SPAWN_OR_RUN.has(c.tool) ? null : c.useKey || c.tool })),
      lastEventAt: ms(l.endedAt) ?? 0,
      toolAt,
      ...(l.runId ? { runId: l.runId } : {}),
      ...(phase ? { phase: l.label } : {}),
    }
    order.push(l.id)
  }
  // A run or phase stands as its agents do: running while one runs, not started with none.
  const kidsOf = id => order.filter(k => agents[k].parentId === id)
  const settle = id => {
    const a = agents[id]
    if (a.kind !== 'workflow') return [a]
    const leaves = kidsOf(id).flatMap(settle)
    const done = leaves.filter(x => x.status !== 'running').length
    a.status = leaves.some(x => x.status === 'running') ? 'running' : leaves.length ? 'completed' : 'idle'
    a.progress = `${done}/${leaves.length}${a.type === 'workflow' ? ' agents' : ''}`
    a.toolCalls = leaves.reduce((n, x) => n + x.toolCalls, 0)
    if (a.status === 'running') a.endedAt = null
    return leaves
  }
  for (const id of order) if (agents[id].type === 'workflow') settle(id)
  return { agents, order, messages: [], harness: null, fromDisk: true }
}
