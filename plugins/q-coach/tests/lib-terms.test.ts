import { expect, test } from 'claude-code/testing'

import { applyFix, countTerms, decorate, findMisses, maskCode, nearTypo, parseStats, projectTerms, sameMiss, suggestFor, tabFixAt, tabRowFor, topMiss } from '../hooks/lib/terms'

const ids = (text: string) => findMisses({ text }).map(m => m.id)

test('real prompts from the review are caught', () => {
  expect(ids('consider to install and tesing the local dir plugin')).toEqual(['consider-to', 'typo'])
  expect(ids('the main branch is missing some branch ?')).toEqual(['not-merged'])
  expect(ids('where is you code ? let merge to current branch')).toEqual(['lets'])
  expect(ids('continue all the phrase for me and other skills')).toEqual(['phase'])
  expect(ids('okee handle it in new session for me')).toEqual([])
  expect(ids('hanlde for me')).toEqual(['typo'])
  expect(ids('handle for me follow the review')).toEqual(['handle-it'])
  expect(ids('run it only one time when user click many times')).toEqual(['debounce'])
})

test('normal English is not flagged', () => {
  for (const text of [
    'add error handling to the parser',
    'handle the click event in the form',
    'consider using a map instead of a list',
    'rephrase this sentence',
    'translate the next phrase into Vietnamese',
    'let me know when it is done',
    'let it run overnight',
    'improve the startup time to under 2 seconds',
    'clean up the temp files in /tmp after the test',
    'the main branch is green',
    'let go of the lock before the retry',
    'start the phrase with a capital letter',
    'start each phrase with a verb',
  ]) {
    expect(ids(text)).toEqual([])
  }
})

test('code, URLs and paths are not checked', () => {
  expect(ids('run `let merge` in the shell')).toEqual([])
  expect(ids('see https://example.com/anayze/reprot')).toEqual([])
  expect(ids('open ./docs/tesing.md')).toEqual([])
  expect(maskCode('a `b` c')).toHaveLength(7)
})

test('offsets point at the words in the original text', () => {
  const text = 'Please consider to install it'
  const [m] = findMisses({ text })
  expect(m && text.slice(m.start, m.end)).toBe('consider to install')
  expect(m?.fix).toBe('install')
})

test('fixes keep the first letter case', () => {
  expect(findMisses({ text: 'Consider to run it' })[0]?.fix).toBe('Run')
  expect(findMisses({ text: 'Let merge it' })[0]?.fix).toBe("Let's merge")
  expect(findMisses({ text: 'Phrase 2 is next' })[0]?.fix).toBe('Phase 2')
  expect(findMisses({ text: 'Anayze it' })[0]?.fix).toBe('Analyze')
  const branch = findMisses({ text: 'the main branch is missing some branch, merge it' })[0]
  expect(branch && applyFix({ text: 'the main branch is missing some branch, merge it', miss: branch })).toBe('some branches are not merged into main, merge it')
})

test('muted rules are skipped', () => {
  expect(findMisses({ text: 'consider to install', muted: new Set(['consider-to']) })).toEqual([])
})

test('the top miss is the highest impact, then the first', () => {
  const misses = findMisses({ text: 'anayze it, then consider to install' })
  expect(misses.map(m => m.id)).toEqual(['typo', 'consider-to'])
  expect(topMiss(misses)?.id).toBe('consider-to')
})

test('decorations underline each miss and hint the top one', () => {
  const text = 'anayze it, then consider to install'
  const misses = findMisses({ text })
  const marks = decorate({ misses, cursor: text.length })
  expect(marks.filter(d => d.underline)).toHaveLength(2)
  expect(marks.find(d => d.virtualText)?.virtualText).toBe(' → install')
})

test('the hint shows only while the caret is right after the phrase', () => {
  const text = 'please reprot back to me'
  const misses = findMisses({ text })
  const hint = (cursor: number) => decorate({ misses, cursor }).find(d => d.virtualText)?.virtualText
  expect(hint(13)).toBe(' → report')
  expect(hint(14)).toBe(' → report')
  expect(hint(text.length)).toBeUndefined()
  expect(decorate({ misses, cursor: text.length }).filter(d => d.underline)).toHaveLength(1)
})

test('near typos: one swap, one extra or one missing letter from a known word', () => {
  expect(nearTypo('referrence')).toBe('reference')
  expect(nearTypo('pratice')).toBe('practice')
  expect(nearTypo('reprots')).toBe('reports')
  expect(nearTypo('workflwo')).toBe('workflow')
  for (const word of ['reports', 'created', 'merging', 'socket', 'rocket', 'border', 'branches', 'settings', 'fix', 'Vietnamese', 'kubectl']) {
    expect(nearTypo(word)).toBeUndefined()
  }
  expect(findMisses({ text: 'synthesize the referrence for best pratice' }).map(m => m.fix)).toEqual(['reference', 'practice'])
  expect(suggestFor('pratice').map(s => s.text)).toEqual(['practice'])
})

test('the prompt that asked for the report: what live tips now catch', () => {
  const text = 'self check for me and reprot back to me does the q-coach are working well now ? sysntheis the referrence suggestion for the best practice pattern (fan out, spawn ...) best pratice'
  expect(findMisses({ text }).map(m => `${m.id}:${m.fix ?? m.say}`)).toEqual([
    'typo:report',
    'does-are:is the q-coach working',
    'typo:synthesize',
    'near-typo:reference',
    'fan-out:use a workflow (many agents) | use a subagent (one task)',
    'near-typo:practice',
  ])
})

test('Claude Code prompting rules', () => {
  expect(findMisses({ text: 'think hard about the race condition' })[0]?.fix).toBe('ultrathink')
  expect(ids('IMPORTANT: never edit the migrations')).toEqual(['shouting'])
  expect(ids('keep going until it works')).toEqual(['keep-going'])
  expect(ids("don't be lazy and finish it")).toEqual(['keep-going'])
  for (const text of ['an important change', 'I think it is hard to read', 'keep going with the plan', 'the critical path', 'does the test pass ?']) {
    expect(ids(text)).toEqual([])
  }
})

test('applyFix replaces only while the phrase is still there', () => {
  const text = 'please consider to install the plugin'
  const miss = findMisses({ text })[0]
  expect(miss).toBeDefined()
  if (!miss) return
  expect(applyFix({ text, miss })).toBe('please install the plugin')
  expect(applyFix({ text: 'Moved: please consider to install the plugin', miss })).toBe('Moved: please install the plugin')
  expect(applyFix({ text: 'please install the plugin', miss })).toBeUndefined()
  const vague = findMisses({ text: 'handle it for me' })[0]
  expect(vague && applyFix({ text: 'handle it for me', miss: vague })).toBeUndefined()
})

test('sameMiss compares rule, span and words', () => {
  const [a] = findMisses({ text: 'consider to run' })
  const [b] = findMisses({ text: 'consider to run' })
  const [c] = findMisses({ text: 'x consider to run' })
  expect(sameMiss(a, b)).toBe(true)
  expect(sameMiss(a, c)).toBe(false)
  expect(sameMiss(null, null)).toBe(true)
})

test('typeahead rows: typo, precise verbs, nothing for commands', () => {
  expect(suggestFor('anayze').map(s => s.text)).toEqual(['analyze'])
  expect(suggestFor('handle').map(s => s.text)).toEqual(['implement', 'apply', 'fix'])
  expect(suggestFor('/handle')).toEqual([])
  expect(suggestFor('@improve')).toEqual([])
  expect(suggestFor('install')).toEqual([])
})

test('the Tab row covers a phrase that ends at the token, and only one with a fix', () => {
  const text = 'please consider to install'
  const row = tabRowFor({ text, token: 'install', start: 19 })
  expect(row).toEqual({
    suggestion: { text: 'install ', label: 'install', description: 'q-coach: Tab replaces "consider to install"' },
    expected: 'please consider to install ',
    fixed: 'please install ',
    cursor: 15,
    id: 'consider-to',
  })
  expect(tabRowFor({ text: 'anayze it', token: 'anayze', start: 0 })?.fixed).toBe('analyze it')
  expect(tabRowFor({ text: 'please consider to install the app', token: 'install', start: 19 })?.fixed).toBe('please install the app')
  expect(tabRowFor({ text: 'handle it for me', token: 'me', start: 14 })).toBeUndefined()
  expect(tabRowFor({ text, token: 'consider', start: 7 })).toBeUndefined()
  expect(tabRowFor({ text, token: 'install', start: 19, muted: new Set(['consider-to']) })).toBeUndefined()
})

test('project terms come from backticked identifiers, capped by frequency', () => {
  expect(projectTerms('Edit `register.tsx` and `prompt.edit`; see `a/b` and `x`')).toEqual(['register.tsx', 'prompt.edit'])
  const counts = countTerms({ counts: { old: 1, band: 3 }, terms: ['band', 'pane'], cap: 2 })
  expect(counts).toEqual({ band: 4, old: 1 })
})

test('stored stats are parsed defensively', () => {
  expect(parseStats({ a: { seen: 2, shown: 'x' }, b: null })).toEqual({ a: { seen: 2, shown: 0, applied: 0, wrong: 0 } })
  expect(parseStats('nope')).toEqual({})
})

test('Tab key: fixes the phrase that ends at the caret or one space before it', () => {
  expect(tabFixAt({ text: 'please consider to install', cursor: 26 })).toEqual({ text: 'please install', cursor: 14, id: 'consider-to' })
  expect(tabFixAt({ text: 'please consider to install ', cursor: 27 })).toEqual({ text: 'please install ', cursor: 15, id: 'consider-to' })
  expect(tabFixAt({ text: 'and anayze', cursor: 10 })?.text).toBe('and analyze')
  // Typed on past the phrase, a tip without a fix, or a muted rule: Tab is left to the engine.
  expect(tabFixAt({ text: 'please consider to install it', cursor: 29 })).toBeUndefined()
  expect(tabFixAt({ text: 'handle', cursor: 6 })).toBeUndefined()
  expect(tabFixAt({ text: 'consider to install', cursor: 19, muted: new Set(['consider-to']) })).toBeUndefined()
})
