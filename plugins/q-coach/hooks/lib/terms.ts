// Pure matcher for live tips: finds phrases in a draft prompt that have a more precise English or
// technical form. No `$` here, so the rules are unit-tested without the host.
// Rules are deliberately narrow: a false tip while typing costs more trust than a missed one.

/** How much a miss changes what Claude builds; the band shows the highest first. */
export type Kind = 'term' | 'vague' | 'grammar' | 'spelling'

export const KIND_RANK: Readonly<Record<Kind, number>> = { term: 0, vague: 1, grammar: 2, spelling: 3 }

export type Rule = {
  id: string
  kind: Kind
  /** Case-insensitive; matched against the draft with code, URLs and paths blanked out. */
  pattern: RegExp
  /** What to say instead, shown as the hint. */
  say: string
  /** One line: why, or what the term means. */
  meaning: string
  /** The replacement for the matched text; absent when only the person can choose the words. */
  fix?: (found: string, groups: readonly string[]) => string
  /** For a rule whose pattern only finds candidates: the word to say, or undefined to skip the match. */
  check?: (found: string) => string | undefined
}

export type Miss = {
  id: string
  kind: Kind
  start: number
  end: number
  found: string
  say: string
  meaning: string
  /** The text that replaces `found` when the person presses Apply. */
  fix?: string
}

/** Keeps the case of the first letter of `found` on `replacement`. */
const sameCase = (found: string, replacement: string): string => {
  const first = found.charAt(0)
  return first !== '' && first === first.toUpperCase() && first !== first.toLowerCase()
    ? replacement.charAt(0).toUpperCase() + replacement.slice(1)
    : replacement
}

const TYPOS: Readonly<Record<string, string>> = {
  anayze: 'analyze',
  anzye: 'analyze',
  reprot: 'report',
  benchamrking: 'benchmarking',
  benchamrk: 'benchmark',
  tesing: 'testing',
  diagrma: 'diagram',
  expalin: 'explain',
  hanlde: 'handle',
  multil: 'multiple',
  knowlege: 'knowledge',
  knowldge: 'knowledge',
  reponse: 'response',
  fucntion: 'function',
  conifg: 'config',
  sysntheis: 'synthesize',
}

/**
 * Words a coding prompt uses often. A word missing from this list that is one adjacent swap, one extra
 * letter or one missing letter away from exactly one word on it is a typo (`reprot`, `referrence`,
 * `pratice`). Substitutions are not tried: `rocket` and `socket` are both real words.
 */
const KNOWN = new Set(`
about actually address after again against agent algorithm already always analysis analyze animation another answer
anything approach approve architecture argument array artifact authentication authorization available background
because before behavior benchmark between boolean border branch browser button calendar caret change check class
click client color cursor footer margin padding scroll select sidebar toggle
command comment commit compare comparison complete component condition config configuration console constant context
continue cookie correct could coverage create current database debug default delete deploy deployment describe
description design detail different difference directory display document documentation effort endpoint english
enhance environment error evidence example exception execute experience explain export feature filter finish folder
following format framework function general generate glossary grammar handle header height implement implementation
import improve include input install instead integer interactive interface issue keyboard knowledge language latest
layout library logging marketplace markdown memory merge message method migration model modify module multiple
necessary network nothing number object official optimize option order other output package parallel parameter
password pattern payload performance permission phase phrase pipeline plugin position possible practice previous
probably problem process progress project prompt property quality query question really rebase receive recent
recommend recommendation refactor reference release remove rename render report repository request require requirement
research response result review reviewer schedule schema screenshot script search second section security sentence
separate server session setting should simple skill solution something specific spelling standard start status
still strategy string structure style subagent success successful suggest suggestion summarize summary support
synthesis synthesize template terminal testing their theme there these thinking those through ticket token update
upgrade usually validate validation variable verify version vocabulary warning which width window without workflow
working would`.split(/\s+/).filter(Boolean))

const SUFFIXES = ['s', 'es', 'd', 'ed', 'ing', 'er', 'ers', 'ly'] as const

/** In the list, or the list word plus a common ending (`reports`, `created`, `merging`). */
const isKnown = (word: string): boolean =>
  KNOWN.has(word) ||
  SUFFIXES.some(s => word.endsWith(s) && (KNOWN.has(word.slice(0, -s.length)) || KNOWN.has(`${word.slice(0, -s.length)}e`)))

const LETTERS = 'abcdefghijklmnopqrstuvwxyz'

/** The one known word that `word` is a near typo of, or undefined when there is none or more than one. */
export const nearTypo = (word: string): string | undefined => {
  const w = word.toLowerCase()
  if (w.length < 6 || !/^[a-z]+$/.test(w) || isKnown(w)) return undefined
  const found = new Set<string>()
  const keep = (c: string) => {
    if (isKnown(c)) found.add(c)
  }
  for (let i = 0; i < w.length - 1; i++) keep(w.slice(0, i) + w.charAt(i + 1) + w.charAt(i) + w.slice(i + 2))
  for (let i = 0; i < w.length; i++) keep(w.slice(0, i) + w.slice(i + 1))
  for (let i = 0; i <= w.length; i++) for (const l of LETTERS) keep(w.slice(0, i) + l + w.slice(i))
  return found.size === 1 ? [...found][0] : undefined
}

export const RULES: readonly Rule[] = [
  {
    id: 'consider-to',
    kind: 'term',
    pattern: /\bconsider to (\w+)/gi,
    say: 'drop "consider to"',
    meaning: '"Consider" only means think about it, so Claude may analyze and not act. Say the action.',
    fix: (found, [verb = '']) => sameCase(found, verb),
  },
  {
    id: 'debounce',
    kind: 'term',
    pattern: /\b(?:run|call|fire|trigger|send)(?: it| the \w+)? (?:only )?(?:one time|once) (?:when|after) (?:the )?users? (?:stops? (?:typing|clicking)|clicks? (?:many|multiple) times?|types? (?:many|multiple) times?)/gi,
    say: 'debounce',
    meaning: 'Debounce: wait until the events stop, then run once. (Throttle: run at most once per interval.)',
  },
  {
    id: 'not-merged',
    kind: 'term',
    pattern: /\b(?:the )?main(?: branch)? is missing (?:some |the |a )?branch(?:es)?\b/gi,
    say: 'some branches are not merged into main',
    meaning: 'A branch whose commits are not in main yet is "not merged"; main is "behind" it.',
    fix: found => sameCase(found, 'some branches are not merged into main'),
  },
  // Claude Code prompting, from code.claude.com/docs/en/best-practices and model-config.
  {
    id: 'think-hard',
    kind: 'term',
    pattern: /\bthink (?:very hard|harder|hard|deeply|more carefully|carefully)\b/gi,
    say: 'ultrathink (this turn) or /effort high',
    meaning: 'Claude Code reads "think hard" as plain text. ultrathink deepens one turn; /effort sets it for the session.',
    fix: found => sameCase(found, 'ultrathink'),
  },
  {
    id: 'fan-out',
    kind: 'term',
    pattern: /\bfan[- ]?out\b/gi,
    say: 'use a workflow (many agents) | use a subagent (one task)',
    meaning: '"Fan out" is not a Claude Code term. "use a workflow" or ultracode is the documented opt-in for many agents.',
  },
  {
    id: 'does-are',
    kind: 'grammar',
    pattern: /\bdoes (the [\w-]+|it|this|that) (?:are|is) (\w+ing)\b/gi,
    say: 'is … -ing',
    meaning: 'A question with an -ing verb starts with "is": "Is the test passing?"',
    fix: (found, [subject = '', verb = '']) => sameCase(found, `is ${subject} ${verb}`),
  },
  {
    id: 'shouting',
    kind: 'vague',
    pattern: /\b(?:IMPORTANT|CRITICAL|YOU MUST|MUST NEVER|NEVER EVER)\b/g,
    say: 'say it once, calmly; a rule that must never break belongs in a hook',
    meaning: 'Emphasis mostly makes Claude over-apply the rule (Claude Code best practices).',
  },
  {
    id: 'keep-going',
    kind: 'vague',
    pattern: /\b(?:keep going until (?:it'?s )?(?:done|finished|it works)|loop until (?:done|it works)|(?:don'?t|do not) be lazy)\b/gi,
    say: 'give a check: "until `npm test` passes"',
    meaning: 'Claude keeps going on its own when it has a check that passes or fails; "keep going" alone causes over-work.',
  },
  {
    id: 'handle-it',
    kind: 'vague',
    pattern: /\bhandle (?:it |this |that )?for me\b|\bhandle (?:it|this|that)(?=\s*(?:[.?!,]|$))/gim,
    say: 'implement | apply | fix + the target',
    meaning: '"Handle" does not say what to do. Name the action and what it acts on.',
  },
  {
    id: 'improve-it',
    kind: 'vague',
    pattern: /\b(?:improve|enhance|make better|clean up|clean) (?:it|this|that)(?: for me)?(?=\s*(?:[.?!,]|$))/gim,
    say: 'say what better means',
    meaning: 'Faster, shorter, fewer bugs, easier to read? Give the target and how to check it.',
  },
  {
    id: 'phase',
    kind: 'grammar',
    pattern: /\b(?:continue|implement)(?: all| the| next| this| each)* phrases?\b|\bphrase (?:\d+|one|two|three)\b/gi,
    say: 'phase',
    meaning: 'A phase is a stage of a plan; a phrase is a group of words.',
    fix: found => found.replace(/phras(e)/i, (m: string) => (m.charAt(0) === 'P' ? 'Phase' : 'phase')),
  },
  {
    id: 'lets',
    kind: 'grammar',
    pattern: /\blet (merge|do|check|try|start|make|run|build|fix|add|move|test)\b/gi,
    say: "let's",
    meaning: '"Let\'s <verb>" proposes an action; "let <verb>" is not English.',
    fix: (found, [verb = '']) => sameCase(found, `let's ${verb}`),
  },
  {
    id: 'typo',
    kind: 'spelling',
    pattern: new RegExp(`\\b(${Object.keys(TYPOS).join('|')})\\b`, 'gi'),
    say: 'spelling',
    meaning: 'Spelling only: Claude still understands it.',
    fix: (found, [word = '']) => sameCase(found, TYPOS[word.toLowerCase()] ?? word),
  },
  {
    id: 'near-typo',
    kind: 'spelling',
    pattern: /\b[a-z]{6,}\b/gi,
    say: 'spelling',
    meaning: 'Spelling only: Claude still understands it.',
    check: nearTypo,
    fix: found => sameCase(found, nearTypo(found) ?? found),
  },
]

/** Replaces inline code, fenced code, URLs and paths with spaces of the same length, so offsets stay. */
export const maskCode = (text: string): string =>
  text.replace(/```[\s\S]*?(?:```|$)|`[^`\n]*`|https?:\/\/\S+|(?:^|\s)[@~.]?\/\S+/g, m => ' '.repeat(m.length))

/** Every miss in `text`, by position, without the muted rules. Overlapping misses keep the first. */
export const findMisses = ({ text, muted }: { text: string; muted?: ReadonlySet<string> }): Miss[] => {
  const masked = maskCode(text)
  const misses: Miss[] = []
  for (const rule of RULES) {
    if (muted?.has(rule.id)) continue
    for (const m of masked.matchAll(rule.pattern)) {
      const start = m.index
      const found = text.slice(start, start + m[0].length)
      const groups = m.slice(1).map(g => g ?? '')
      const checked = rule.check?.(found)
      if (rule.check && checked === undefined) continue
      const say = checked ?? (rule.id === 'typo' ? TYPOS[(groups[0] ?? '').toLowerCase()] ?? rule.say : rule.say)
      const fix = rule.fix?.(found, groups)
      misses.push({ id: rule.id, kind: rule.kind, start, end: start + found.length, found, say, meaning: rule.meaning, ...(fix !== undefined && fix !== found ? { fix } : {}) })
    }
  }
  misses.sort((a, b) => a.start - b.start)
  const kept: Miss[] = []
  for (const miss of misses) {
    const last = kept[kept.length - 1]
    if (last && miss.start < last.end) continue
    kept.push(miss)
  }
  return kept
}

/** The one miss the band shows: the highest impact, then the first in the text. */
export const topMiss = (misses: readonly Miss[]): Miss | undefined =>
  [...misses].sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.start - b.start)[0]

/** Same miss for the band: unchanged rule, span and words, so the band does not redraw on every key. */
export const sameMiss = (a: Miss | null | undefined, b: Miss | null | undefined): boolean =>
  a?.id === b?.id && a?.start === b?.start && a?.end === b?.end && a?.found === b?.found

/** Applies `miss.fix` to `text` only when the span still holds the same words; else undefined. */
export const applyFix = ({ text, miss }: { text: string; miss: Miss }): string | undefined => {
  if (miss.fix === undefined) return undefined
  const current = findMisses({ text }).find(m => m.id === miss.id && m.found === miss.found)
  if (!current) return undefined
  return text.slice(0, current.start) + miss.fix + text.slice(current.end)
}

export type Decoration = { start: number; end: number; underline?: boolean; dimColor?: boolean; virtualText?: string }

/**
 * Underlines every miss. The top one also gets a dim hint after it, but only while the caret sits right
 * after that phrase: a hint left mid-line once the person types on reads like their own words, and a
 * terminal copy picks it up.
 */
export const decorate = ({ misses, cursor }: { misses: readonly Miss[]; cursor: number }): Decoration[] => {
  const top = topMiss(misses)
  const marks: Decoration[] = misses.map(m => ({ start: m.start, end: m.end, underline: true }))
  if (top && cursor >= top.end && cursor <= top.end + 1) marks.push({ start: top.end, end: top.end, dimColor: true, virtualText: ` → ${top.fix ?? top.say}` })
  return marks
}

export type Suggestion = { text: string; label: string; description: string }

const WORDS: Readonly<Record<string, readonly Suggestion[]>> = {
  handle: [
    { text: 'implement', label: 'implement', description: 'q-coach: write new code for it' },
    { text: 'apply', label: 'apply', description: 'q-coach: use the given changes or suggestions' },
    { text: 'fix', label: 'fix', description: 'q-coach: make a broken thing work' },
  ],
  improve: [
    { text: 'optimize', label: 'optimize', description: 'q-coach: make it faster or use less memory' },
    { text: 'refactor', label: 'refactor', description: 'q-coach: same behavior, cleaner code' },
    { text: 'simplify', label: 'simplify', description: 'q-coach: fewer parts, same result' },
  ],
  enhance: [
    { text: 'optimize', label: 'optimize', description: 'q-coach: make it faster or use less memory' },
    { text: 'extend', label: 'extend', description: 'q-coach: add a capability' },
  ],
}

/** Typeahead rows for the token at the cursor: a typo fix or a more precise verb. None for commands, mentions, refs. */
export const suggestFor = (token: string): readonly Suggestion[] => {
  if (token === '' || /^[/@#]/.test(token)) return []
  const word = token.toLowerCase()
  const typo = TYPOS[word] ?? nearTypo(word)
  if (typo) return [{ text: sameCase(token, typo), label: typo, description: 'q-coach: spelling' }]
  return WORDS[word] ?? []
}

/**
 * Tab to apply. The prompt box takes Tab only for a typeahead row, and a row only replaces the token at
 * the cursor. So when the token ends a miss that has a fix, the row writes `token + ' '`; the box then
 * reads `expected`, which the mod sees as a prompt.change, and answers by filling `fixed` (the whole
 * phrase replaced). The trailing space makes `expected` differ from the draft, so the change fires.
 */
export type TabRow = { suggestion: Suggestion; expected: string; fixed: string; cursor: number; id: string }

export const tabRowFor = ({ text, token, start, muted }: { text: string; token: string; start: number; muted?: ReadonlySet<string> }): TabRow | undefined => {
  if (token === '' || /^[/@#]/.test(token)) return undefined
  const end = start + token.length
  const miss = findMisses({ text, ...(muted ? { muted } : {}) }).find(m => m.fix !== undefined && m.end === end && m.start <= start)
  if (!miss || miss.fix === undefined) return undefined
  const rest = text.slice(end).replace(/^ /, '')
  const rowText = `${token} `
  return {
    suggestion: { text: rowText, label: miss.fix, description: `q-coach: Tab replaces "${miss.found}"` },
    expected: text.slice(0, start) + rowText + text.slice(end),
    fixed: `${text.slice(0, miss.start)}${miss.fix} ${rest}`,
    cursor: miss.start + miss.fix.length + 1,
    id: miss.id,
  }
}

/**
 * Tab at the prompt. Plugin typeahead rows draw unhighlighted beneath the engine's, and no row is asked
 * for after a space, so Tab alone cannot take the row of tabRowFor. The mod takes the Tab key itself:
 * when a miss with a fix ends at the caret, or one space before it (where decorate shows the hint),
 * the phrase is replaced and the caret keeps its place after it.
 */
export type TabFix = { text: string; cursor: number; id: string }

export const tabFixAt = ({ text, cursor, muted }: { text: string; cursor: number; muted?: ReadonlySet<string> }): TabFix | undefined => {
  const atCaret = (m: Miss) => m.fix !== undefined && (m.end === cursor || (m.end === cursor - 1 && text[m.end] === ' '))
  const miss = [...findMisses({ text, ...(muted ? { muted } : {}) })]
    .sort((a, b) => KIND_RANK[a.kind] - KIND_RANK[b.kind] || a.start - b.start)
    .find(atCaret)
  if (!miss || miss.fix === undefined) return undefined
  return {
    text: text.slice(0, miss.start) + miss.fix + text.slice(miss.end),
    cursor: miss.start + miss.fix.length + (cursor - miss.end),
    id: miss.id,
  }
}

/** Identifiers in backticks in a subagent prompt: the project's own vocabulary. */
export const projectTerms = (prompt: string): string[] => {
  const out = new Set<string>()
  for (const m of prompt.matchAll(/`([A-Za-z][\w.:/-]{2,39})`/g)) {
    const term = m[1]
    if (term && !term.includes('/')) out.add(term)
  }
  return [...out]
}

/** Adds `terms` to `counts`, keeping the `cap` most frequent. */
export const countTerms = ({ counts, terms, cap }: { counts: Readonly<Record<string, number>>; terms: readonly string[]; cap: number }): Record<string, number> => {
  const next: Record<string, number> = { ...counts }
  for (const t of terms) next[t] = (next[t] ?? 0) + 1
  return Object.fromEntries(Object.entries(next).sort((a, b) => b[1] - a[1]).slice(0, cap))
}

export type RuleStats = { seen: number; shown: number; applied: number; wrong: number }

export const emptyStats = (): RuleStats => ({ seen: 0, shown: 0, applied: 0, wrong: 0 })

/** Reads a stored stats map; anything malformed becomes empty (the store is a boundary). */
export const parseStats = (value: unknown): Record<string, RuleStats> => {
  if (typeof value !== 'object' || value === null) return {}
  const out: Record<string, RuleStats> = {}
  for (const [id, v] of Object.entries(value)) {
    if (typeof v !== 'object' || v === null) continue
    const fields: [string, unknown][] = Object.entries(v)
    const n = (k: string): number => {
      const x = fields.find(([key]) => key === k)?.[1]
      return typeof x === 'number' && Number.isFinite(x) ? x : 0
    }
    out[id] = { seen: n('seen'), shown: n('shown'), applied: n('applied'), wrong: n('wrong') }
  }
  return out
}

export const parseStringList = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [])

export const parseCounts = (value: unknown): Record<string, number> => {
  if (typeof value !== 'object' || value === null) return {}
  return Object.fromEntries(Object.entries(value).filter((e): e is [string, number] => typeof e[1] === 'number'))
}

export type Mode = 'on' | 'shadow' | 'off'

export const isMode = (v: unknown): v is Mode => v === 'on' || v === 'shadow' || v === 'off'

/** The `/q-coach-tips stats` text. */
export const formatStats = ({ mode, stats, muted, terms }: { mode: Mode; stats: Readonly<Record<string, RuleStats>>; muted: readonly string[]; terms: Readonly<Record<string, number>> }): string => {
  const lines = [`q-coach tips: mode ${mode}`, '', 'rule          seen  shown  applied  wrong']
  for (const rule of RULES) {
    const s = stats[rule.id] ?? emptyStats()
    lines.push(`${rule.id.padEnd(13)} ${String(s.seen).padStart(4)}  ${String(s.shown).padStart(5)}  ${String(s.applied).padStart(7)}  ${String(s.wrong).padStart(5)}${muted.includes(rule.id) ? '  (muted)' : ''}`)
  }
  const top = Object.entries(terms).slice(0, 10)
  lines.push('', top.length ? `Project terms from subagent prompts: ${top.map(([t, n]) => `${t} (${n})`).join(', ')}` : 'Project terms from subagent prompts: none yet')
  return lines.join('\n')
}
