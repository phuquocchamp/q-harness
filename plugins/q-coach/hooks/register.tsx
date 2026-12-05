// q-coach live tips: while the person types, underlines phrases that have a more precise English or
// technical form, shows the top one as a dim hint and in a band above the prompt (Apply, Wrong tip),
// and offers precise verbs in the typeahead. Everything is local rule matching: no model call and no
// store write on a keystroke. The prompt is never changed unasked and never held back.
// Feedback (applied, wrong, sent anyway) is counted in $.store; "Wrong tip" mutes that rule.
// Subagent prompts are read, never rewritten, to collect the project's own terms.
// Every hook and every helper that takes `$` lives in this file; pure logic is in ./lib.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeKey } from 'claude-code'

import type { CoachMiss, CoachMode } from '../types'
import { applyFix, countTerms, decorate, emptyStats, findMisses, formatStats, isMode, parseCounts, parseStats, parseStringList, projectTerms, RULES, sameMiss, suggestFor, tabFixAt, tabRowFor, topMiss } from './lib/terms'
import type { Kind, Miss, RuleStats, TabRow } from './lib/terms'

const modeAtom = atom({ plugin: 'q-coach', key: 'mode' } as const, 'shadow' as CoachMode)
const tipAtom = atom({ plugin: 'q-coach', key: 'tip' } as const, null as CoachMiss | null)
const mutedAtom = atom({ plugin: 'q-coach', key: 'muted' } as const, [] as string[])

/** The band's color and label per kind: terms and vague verbs stand out, grammar and spelling stay calm. */
const KIND_LOOK: Readonly<Record<Kind, { color: ThemeKey; label: string }>> = {
  term: { color: 'suggestion', label: 'precise term' },
  vague: { color: 'warning', label: 'vague verb' },
  grammar: { color: 'claude', label: 'grammar' },
  spelling: { color: 'subtle', label: 'spelling' },
}

const COMMAND = 'q-coach-tips'
const TERMS_CAP = 200
/** Prompt origins that are the person's own prompt. */
const USER_ORIGINS = new Set(['composer', 'sdk', 'bridge'])

const USAGE = [
  `Usage: /${COMMAND} [subcommand]`,
  '  (none) | stats       mode, counts per rule, project terms',
  '  on | shadow | off    live tips, count only, or nothing (saved)',
  '  mute <rule>          never suggest this rule',
  '  unmute <rule>',
  '  reset                clear counts and muted rules',
  `  rules: ${RULES.map(r => r.id).join(', ')}`,
].join('\n')

async function setTip($: EngineInterface, tip: Miss | null): Promise<void> {
  const current = await read($, tipAtom)
  if (!sameMiss(current, tip)) await update($, tipAtom, () => tip)
}

async function retip($: EngineInterface, text: string): Promise<void> {
  if ((await read($, modeAtom)) !== 'on') return setTip($, null)
  const muted = new Set(await read($, mutedAtom))
  await setTip($, topMiss(findMisses({ text, muted })) ?? null)
}

async function statsOf($: EngineInterface): Promise<Record<string, RuleStats>> {
  return parseStats(await $.store.get('stats').catch(() => undefined))
}

async function bump($: EngineInterface, counts: readonly { id: string; field: keyof RuleStats }[]): Promise<void> {
  if (counts.length === 0) return
  const stats = await statsOf($)
  for (const { id, field } of counts) {
    const s = stats[id] ?? emptyStats()
    stats[id] = { ...s, [field]: s[field] + 1 }
  }
  await $.store.set('stats', stats).catch(() => undefined)
}

async function setMuted($: EngineInterface, muted: string[]): Promise<void> {
  await update($, mutedAtom, () => muted)
  await $.store.set('muted', muted).catch(() => undefined)
}

async function applyTip($: EngineInterface): Promise<void> {
  const tip = await read($, tipAtom)
  if (!tip) return
  const box = await $.prompt.read()
  const text = applyFix({ text: box.text, miss: tip })
  if (text === undefined) {
    await setTip($, null)
    $.ui.toast('q-coach: the phrase changed, so the tip was dropped')
    return
  }
  await $.prompt.fill({ text, mode: 'replace' })
  await bump($, [{ id: tip.id, field: 'applied' }])
  await retip($, text)
}

async function wrongTip($: EngineInterface): Promise<void> {
  const tip = await read($, tipAtom)
  if (!tip) return
  const muted = await read($, mutedAtom)
  if (!muted.includes(tip.id)) await setMuted($, [...muted, tip.id])
  await bump($, [{ id: tip.id, field: 'wrong' }])
  await setTip($, null)
  $.ui.toast(`q-coach: "${tip.id}" muted. /${COMMAND} unmute ${tip.id} brings it back.`)
}

/** Counts what the sent prompt still holds: `seen` per miss, `shown` for the tip the band showed. */
async function recordSubmit($: EngineInterface, text: string, shownId: string | undefined): Promise<void> {
  const muted = new Set(await read($, mutedAtom))
  const misses = findMisses({ text, muted })
  await bump($, [...misses.map(m => ({ id: m.id, field: 'seen' as const })), ...(shownId ? [{ id: shownId, field: 'shown' as const }] : [])])
}

async function recordTerms($: EngineInterface, prompt: string): Promise<void> {
  const terms = projectTerms(prompt)
  if (terms.length === 0) return
  const counts = parseCounts(await $.store.get('projectTerms').catch(() => undefined))
  await $.store.set('projectTerms', countTerms({ counts, terms, cap: TERMS_CAP })).catch(() => undefined)
}

export const register: Register = (on, options) => {
  /** The Tab row last offered; a prompt.change that matches it means the person took it. */
  let pendingTab: TabRow | undefined

  on('session.start', async ($, e, next) => {
    try {
      const saved: unknown = await $.store.get('mode').catch(() => undefined)
      const fromOption: unknown = options.tips
      const mode: CoachMode = isMode(saved) ? saved : isMode(fromOption) ? fromOption : 'shadow'
      await update($, modeAtom, () => mode)
      const muted = parseStringList(await $.store.get('muted').catch(() => undefined))
      await update($, mutedAtom, () => muted)
    } catch {
      // The defaults stand when the store cannot be read.
    }
    await $.command.register({
      name: COMMAND,
      description: 'q-coach live tips: on, shadow, off, stats, mute, unmute, reset',
      argumentHint: 'on | shadow | off | stats | mute <rule> | unmute <rule> | reset',
    })
    return next(e)
  })

  // ---- typing: underline, hint, tip for the band. Local matching only. ---------------------------

  on('prompt.edit', async ($, e, next) => {
    const r = await next(e)
    try {
      if ((await read($, modeAtom)) !== 'on') return r
      const muted = new Set(await read($, mutedAtom))
      const misses = findMisses({ text: r.text, muted })
      await setTip($, topMiss(misses) ?? null)
      return misses.length > 0 ? { ...r, decorations: [...(r.decorations ?? []), ...decorate({ misses, cursor: r.cursor })] } : r
    } catch {
      return r
    }
  })

  // A recalled history entry, a clear, a fill or a taken typeahead row: the band follows the new draft.
  // When the row taken is q-coach's Tab row, the whole phrase is replaced (see tabRowFor).
  on('prompt.change', async ($, e, next) => {
    const r = await next(e)
    try {
      const tab = pendingTab
      pendingTab = undefined
      if (tab && e.text === tab.expected) {
        await $.prompt.fill({ text: tab.fixed, mode: 'replace', cursor: tab.cursor })
        await bump($, [{ id: tab.id, field: 'applied' }])
        await retip($, tab.fixed)
      } else {
        await retip($, e.text)
      }
    } catch {
      // The draft stays as the person left it.
    }
    return r
  })

  // Tab right after a phrase with a fix (or after the one space that follows it) applies the fix.
  // Any other Tab goes on to the engine untouched.
  on('ui.key', { component: 'Prompt', key: 'tab' }, async ($, e, next) => {
    if (e.shift || e.ctrl || e.meta) return next(e)
    try {
      if ((await read($, modeAtom)) !== 'on') return next(e)
      const box = await $.prompt.read()
      const fix = tabFixAt({ text: box.text, cursor: box.cursor, muted: new Set(await read($, mutedAtom)) })
      if (!fix) return next(e)
      pendingTab = undefined
      await $.prompt.fill({ text: fix.text, mode: 'replace', cursor: fix.cursor })
      void bump($, [{ id: fix.id, field: 'applied' }]).catch(() => undefined)
      await retip($, fix.text)
      return {}
    } catch {
      return next(e)
    }
  })

  on('prompt.autocomplete', async ($, e, next) => {
    const r = await next(e)
    try {
      if ((await read($, modeAtom)) !== 'on') return r
      const muted = new Set(await read($, mutedAtom))
      const tab = tabRowFor({ text: e.text, token: e.token, start: e.start, muted })
      pendingTab = tab
      const rows = tab ? [tab.suggestion] : suggestFor(e.token)
      return rows.length > 0 ? { suggestions: [...r.suggestions, ...rows] } : r
    } catch {
      return r
    }
  })

  // ---- submit: count, clear the tip, never change or hold the prompt ------------------------------

  on('prompt.submit', async ($, e, next) => {
    if (!USER_ORIGINS.has(e.origin?.kind) || e.isMeta || e.command) return next(e)
    try {
      const mode = await read($, modeAtom)
      if (mode !== 'off') {
        const shown = mode === 'on' ? (await read($, tipAtom))?.id : undefined
        const text = e.text
        void recordSubmit($, text, shown).catch(() => undefined)
      }
      await setTip($, null)
    } catch {
      // Counting is best effort.
    }
    return next(e)
  })

  // ---- subagents: read the task prompt for project terms; never rewrite it ------------------------

  on('agent.spawn', ($, e, next) => {
    void recordTerms($, e.prompt).catch(() => undefined)
    return next(e)
  })

  // ---- /q-coach-tips ----------------------------------------------------------------------------

  on('command.run', { command: COMMAND }, async ($, e) => {
    const [sub = 'stats', arg = ''] = e.args.trim().split(/\s+/).filter(Boolean)
    switch (sub) {
      case 'stats': {
        const terms = parseCounts(await $.store.get('projectTerms').catch(() => undefined))
        return { text: formatStats({ mode: await read($, modeAtom), stats: await statsOf($), muted: await read($, mutedAtom), terms }) }
      }
      case 'on':
      case 'shadow':
      case 'off': {
        await $.store.set('mode', sub)
        await update($, modeAtom, () => sub)
        if (sub !== 'on') await setTip($, null)
        return { text: `q-coach tips: mode ${sub} (saved)` }
      }
      case 'mute':
      case 'unmute': {
        if (!RULES.some(r => r.id === arg)) return { text: `Unknown rule "${arg}".\n${USAGE}`, exitCode: 2 }
        const muted = (await read($, mutedAtom)).filter(id => id !== arg)
        await setMuted($, sub === 'mute' ? [...muted, arg] : muted)
        return { text: `q-coach tips: ${arg} ${sub}d` }
      }
      case 'reset': {
        await $.store.set('stats', {})
        await setMuted($, [])
        return { text: 'q-coach tips: counts and muted rules cleared' }
      }
      case 'help':
        return { text: USAGE }
      default:
        return { text: `Unknown subcommand "${sub}".\n${USAGE}`, exitCode: 2 }
    }
  }).catch(() => ({ text: `q-coach: the command failed; /${COMMAND} help lists the subcommands.`, exitCode: 1 }))

  // ---- the band: the top tip and its buttons ------------------------------------------------------

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.props.isWorking) return next(e)
    if ((await read($, modeAtom)) !== 'on') return next(e)
    const tip = await read($, tipAtom)
    if (!tip) return next(e)
    const { Box, Button, Text } = $.ui.resolve(e)
    const look = KIND_LOOK[tip.kind]
    const body = (
      <Box key="tip" flexGrow={1} flexShrink={1}>
        <Text wrap="truncate">
          <Text bold color={look.color}>✎ {look.label}</Text>
          {'  '}
          <Text strikethrough dimColor>{tip.found}</Text>
          {' → '}
          <Text bold color={look.color}>{tip.fix ?? tip.say}</Text>
          <Text dimColor>{'  '}{tip.meaning}</Text>
        </Text>
      </Box>
    )
    const buttons = (
      <Box key="actions" flexDirection="row" gap={1} flexShrink={0}>
        {tip.fix !== undefined ? <Button key="apply" label="Apply" variant="primary" onPress={() => applyTip($)} /> : null}
        <Button key="wrong" label="Wrong tip" dimColor onPress={() => wrongTip($)} />
      </Box>
    )
    // The border takes two rows; a band too short for it gets the plain row.
    return e.props.maxRows >= 3 ? (
      <Box flexDirection="row" gap={2} borderStyle="round" borderColor={look.color} paddingX={1}>
        {body}
        {buttons}
      </Box>
    ) : (
      <Box flexDirection="row" gap={2}>
        {body}
        {buttons}
      </Box>
    )
  })
}
