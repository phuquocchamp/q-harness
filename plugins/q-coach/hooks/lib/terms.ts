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
      const say = rule.id === 'typo' ? TYPOS[(groups[0] ?? '').toLowerCase()] ?? rule.say : rule.say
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

/** Underlines every miss; the top one also gets a dim hint after it. */
export const decorate = (misses: readonly Miss[]): Decoration[] => {
  const top = topMiss(misses)
  const marks: Decoration[] = misses.map(m => ({ start: m.start, end: m.end, underline: true }))
  if (top) marks.push({ start: top.end, end: top.end, dimColor: true, virtualText: ` → ${top.fix ?? top.say}` })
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
  const typo = TYPOS[word]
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
