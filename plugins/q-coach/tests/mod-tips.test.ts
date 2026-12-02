// The live-tips mod against a fake host: typing decorates, the band shows the top tip, Apply and
// Wrong tip act on it, submit counts, subagent prompts give project terms, /q-coach-tips sets the mode.

import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

const fakeHost = (on: On) => {
  const store = new Map<string, unknown>()
  const toasts: string[] = []
  const box = { text: '', cursor: 0 }
  const submitted: string[] = []
  const spawned: string[] = []
  on('store.get', (_$, e) => ({ value: store.get(e.key) }))
  on('store.set', (_$, e) => (store.set(e.key, JSON.parse(JSON.stringify(e.value))), { value: undefined }))
  on('session.start', (_$, e) => ({ cwd: e.cwd }))
  on('command.register', (_$, e) => ({ value: { command: e.name } }))
  on('ui.toast', (_$, e) => (toasts.push(e.text), { value: undefined }))
  on('prompt.read', () => ({ value: { ...box } }))
  // The editor: applies the splice and answers the box it shows.
  on('prompt.edit', (_$, e) => {
    box.text = e.text.slice(0, e.start) + e.inputText + e.text.slice(e.end)
    box.cursor = e.start + e.inputText.length
    return { ...box }
  })
  on('prompt.fill', (_$, e) => ((box.text = e.text), (box.cursor = e.text.length), { isFilled: true }))
  on('prompt.change', (_$, e) => ({ text: e.text, cursor: e.cursor }))
  on('prompt.autocomplete', () => ({ suggestions: [{ text: 'engine-row' }] }))
  on('prompt.submit', (_$, e) => (submitted.push(e.text), { text: e.text }))
  on('agent.spawn', (_$, e) => (spawned.push(e.prompt), { model: 'claude-haiku-5-5' }))
  on('command.run', () => ({ text: '' }))
  on('ui.render', () => ({ type: 'Box', props: {} }) as never)
  return { store, toasts, box, submitted, spawned }
}

const start = ($: Engine) => $.session.start({ cwd: '/repo', surface: 'terminal', isInteractive: true } as Parameters<Engine['session']['start']>[0])

const run = ($: Engine, args: string) => $.command.run({ command: 'q-coach-tips', args } as Parameters<Engine['command']['run']>[0]) as Promise<{ text: string; exitCode?: number }>

/** Types `text` at the end of the draft as one burst of keys; resolves to the editor's answer. */
const type = ($: Engine, host: ReturnType<typeof fakeHost>, text: string) =>
  promptEvents($).edit({ origin: { kind: 'composer' }, text: host.box.text, cursor: host.box.text.length, start: host.box.text.length, end: host.box.text.length, inputText: text })

const submit = ($: Engine, text: string) => $.prompt.submit({ text, wait: false, origin: { kind: 'composer' } } as never)

const mountBand = ($: Engine, props: { isWorking?: boolean } = {}) =>
  $.ui.mount({ plugin: 'q-coach', surface: 'terminal', component: 'AbovePrompt', props: { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: 120, ...props } } as Parameters<typeof $.ui.mount>[0])

/** prompt.edit, prompt.autocomplete and prompt.change are engine-only events: the test kit runs them but does not type them on the engine. */
type EditAnswer = { text: string; cursor: number; decorations?: { start: number; end: number; underline?: boolean; virtualText?: string }[] }
const promptEvents = ($: Engine) =>
  $.prompt as unknown as {
    edit: (e: unknown) => Promise<EditAnswer>
    autocomplete: (e: unknown) => Promise<{ suggestions: { text: string; label?: string }[] }>
    change: (e: unknown) => Promise<unknown>
  }

const settle = async () => {
  const tick = (globalThis as unknown as { setTimeout: (f: () => void, ms: number) => void }).setTimeout
  for (let i = 0; i < 10; i++) await new Promise<void>(r => tick(r, 0))
}

test('shadow is the default: no decorations, no band, but the sent prompt is counted', async ($, on) => {
  const host = fakeHost(on)
  await start($)
  const r = await type($, host, 'consider to install the plugin')
  expect(r.decorations).toBeUndefined()
  const band = await mountBand($)
  expect(await band.find({ type: 'Text', text: /✎/ })).toBeUndefined()
  await band.unmount()
  await submit($, host.box.text)
  await settle()
  expect(host.submitted).toEqual(['consider to install the plugin'])
  expect(host.store.get('stats')).toEqual({ 'consider-to': { seen: 1, shown: 0, applied: 0, wrong: 0 } })
})

test('mode on: typing underlines the phrase and hints the fix', { options: { tips: 'on' } }, async ($, on) => {
  const host = fakeHost(on)
  await start($)
  const r = await type($, host, 'please consider to install')
  expect(r.text).toBe('please consider to install')
  expect(r.decorations).toEqual([
    { start: 7, end: 26, underline: true },
    { start: 26, end: 26, dimColor: true, virtualText: ' → install' },
  ])
  // Typing on past the phrase keeps the underline and drops the inline hint.
  host.box.text = r.text
  const later = await type($, host, ' it now')
  expect(later.decorations).toEqual([{ start: 7, end: 26, underline: true }])
})

test('the band shows the tip; Apply rewrites the draft and counts it', { options: { tips: 'on' } }, async ($, on) => {
  const host = fakeHost(on)
  await start($)
  await type($, host, 'please consider to install it')
  const band = await mountBand($)
  expect(await band.find({ type: 'Text', text: /consider to install/ })).toBeDefined()
  await band.press({ key: 'apply' })
  await band.unmount()
  expect(host.box.text).toBe('please install it')
  expect(host.store.get('stats')).toEqual({ 'consider-to': { seen: 0, shown: 0, applied: 1, wrong: 0 } })
  const after = await mountBand($)
  expect(await after.find({ type: 'Text', text: /✎/ })).toBeUndefined()
  await after.unmount()
})

test('Wrong tip mutes the rule for good', { options: { tips: 'on' } }, async ($, on) => {
  const host = fakeHost(on)
  await start($)
  await type($, host, 'let merge it')
  const band = await mountBand($)
  await band.press({ key: 'wrong' })
  await band.unmount()
  expect(host.store.get('muted')).toEqual(['lets'])
  expect(host.toasts.join()).toMatch(/muted/)
  const r = await type($, host, ' and let merge again')
  expect(r.decorations).toBeUndefined()
})

test('a tip without a fix has no Apply button; the band hides while Claude works', { options: { tips: 'on' } }, async ($, on) => {
  const host = fakeHost(on)
  await start($)
  await type($, host, 'handle it for me')
  const band = await mountBand($)
  expect(await band.find({ type: 'Text', text: /implement/ })).toBeDefined()
  expect(await band.find({ key: 'apply' })).toBeUndefined()
  expect(await band.find({ key: 'wrong' })).toBeDefined()
  await band.unmount()
  const busy = await mountBand($, { isWorking: true })
  expect(await busy.find({ type: 'Text', text: /✎/ })).toBeUndefined()
  await busy.unmount()
})

test('submit counts what was sent anyway and the tip it showed, and never changes the prompt', { options: { tips: 'on' } }, async ($, on) => {
  const host = fakeHost(on)
  await start($)
  await type($, host, 'consider to install and anayze it')
  await submit($, host.box.text)
  await settle()
  expect(host.submitted).toEqual(['consider to install and anayze it'])
  expect(host.store.get('stats')).toEqual({
    'consider-to': { seen: 1, shown: 1, applied: 0, wrong: 0 },
    typo: { seen: 1, shown: 0, applied: 0, wrong: 0 },
  })
})

test('typeahead adds precise verbs after the engine rows', { options: { tips: 'on' } }, async ($, on) => {
  fakeHost(on)
  await start($)
  const r = await promptEvents($).autocomplete({ text: 'handle', cursor: 6, token: 'handle', start: 0 })
  expect(r.suggestions.map(s => s.text)).toEqual(['engine-row', 'implement', 'apply', 'fix'])
})

test('Tab on the typeahead row replaces the whole phrase', { options: { tips: 'on' } }, async ($, on) => {
  const host = fakeHost(on)
  await start($)
  await type($, host, 'please consider to install')
  const text = host.box.text
  const r = await promptEvents($).autocomplete({ text, cursor: text.length, token: 'install', start: text.length - 'install'.length })
  expect(r.suggestions).toEqual(['engine-row', 'install '].map(t => expect.objectContaining({ text: t })))
  expect(r.suggestions[1]?.label).toBe('install')
  // The engine writes the row over the token, then reports the change.
  host.box.text = 'please consider to install '
  await promptEvents($).change({ text: host.box.text, cursor: host.box.text.length, origin: { kind: 'engine' } })
  expect(host.box.text).toBe('please install ')
  expect(host.store.get('stats')).toEqual({ 'consider-to': { seen: 0, shown: 0, applied: 1, wrong: 0 } })
})

test('a change that is not the Tab row leaves the draft alone', { options: { tips: 'on' } }, async ($, on) => {
  const host = fakeHost(on)
  await start($)
  await type($, host, 'please consider to install')
  const text = host.box.text
  await promptEvents($).autocomplete({ text, cursor: text.length, token: 'install', start: text.length - 'install'.length })
  host.box.text = 'a recalled history entry'
  await promptEvents($).change({ text: host.box.text, cursor: 0, origin: { kind: 'engine' } })
  expect(host.box.text).toBe('a recalled history entry')
  expect(host.store.get('stats')).toBeUndefined()
})

test('subagent prompts are read for project terms and passed on unchanged', async ($, on) => {
  const host = fakeHost(on)
  await start($)
  await $.agent.spawn({ prompt: 'Edit `register.tsx` to hook `prompt.edit`', description: 'edit', subagentType: 'general-purpose', tool_use_id: 't1' } as never)
  await settle()
  expect(host.spawned).toEqual(['Edit `register.tsx` to hook `prompt.edit`'])
  expect(host.store.get('projectTerms')).toEqual({ 'register.tsx': 1, 'prompt.edit': 1 })
})

test('/q-coach-tips switches the mode and reports stats', async ($, on) => {
  const host = fakeHost(on)
  await start($)
  expect((await run($, 'on')).text).toMatch(/mode on/)
  expect(host.store.get('mode')).toBe('on')
  const r = await type($, host, 'consider to run')
  expect(r.decorations?.length).toBe(2)
  expect((await run($, 'stats')).text).toMatch(/mode on[\s\S]*consider-to/)
  expect((await run($, 'mute nope')).exitCode).toBe(2)
  expect((await run($, 'off')).text).toMatch(/mode off/)
  expect((await type($, host, ' now')).decorations).toBeUndefined()
})
