import { expect, test } from 'claude-code/testing'
import type { On } from 'claude-code'

import { fakeHost, run, start } from './host'

// Main session in /repo on main; a subagent works in /wt/agent-1 on feature/x.
const GIT: Record<string, string> = {
  '/repo': 'main\n/repo\n/repo/.git\n/repo/.git\n',
  '/wt/agent-1': 'feature/x\n/wt/agent-1\n/repo/.git/worktrees/agent-1\n/repo/.git\n',
}

const gitHost = (on: On) => {
  fakeHost(on)
  on('session.cwd', () => ({ value: '/repo' }))
  on('process.run', (_$, e) => {
    const out = GIT[e.init?.cwd ?? '']
    return { value: { exitCode: out ? 0 : 128, stdout: out ?? '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('agent.list', () => ({ value: [{ id: 'a1', name: 'scout', type: 'Explore', description: 'look', status: 'running' }] }))
  const ids: string[] = []
  on('tool.call', (_$, e) => {
    ids.push(e.tool_use_id)
    return { result: { stdout: '', stderr: '', interrupted: false } }
  })
  return { ids }
}

const BAND = { plugin: 'q-panel', component: 'AbovePrompt', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 80, scroll: { offset: 0, bodyRows: 10 }, view: {} } } as const

const row = (id: string) =>
  ({
    plugin: 'q-panel',
    component: 'ToolUse',
    requestId: id,
    props: { tool_use_id: id, tool: 'Bash', input: { command: 'ls' }, isRunning: false, isErrored: false, isInterrupted: false, output: { stdout: '', stderr: '', interrupted: false } },
  }) as const

const writeRow = (id: string) =>
  ({
    plugin: 'q-panel',
    component: 'ToolUse',
    requestId: id,
    props: {
      tool_use_id: id,
      tool: 'Write',
      input: { file_path: '/wt/agent-1/a.ts', content: 'x' },
      isRunning: false,
      isErrored: false,
      isInterrupted: false,
      output: { type: 'create', filePath: '/wt/agent-1/a.ts', content: 'x', structuredPatch: [] },
    },
  }) as const

test('the band shows the main branch, and each subagent at work with its worktree', async ($, on) => {
  const { ids } = gitHost(on)
  await start($)
  // A file tool is placed by its file's folder, so the subagent's Write lands in the worktree.
  await $.tool.call({ tool: 'Write', file_path: '/wt/agent-1/a.ts', content: 'x', agentId: 'a1' } as Parameters<typeof $.tool.call>[0])

  for (const surface of ['terminal', 'desktop'] as const) {
    const band = await $.ui.mount({ ...BAND, surface })
    expect(await band.find({ type: 'Text', text: /⎇ main/ })).toBeDefined()
    expect(await band.find({ type: 'Text', text: /^repo $/ })).toBeDefined()
    expect(await band.find({ type: 'Text', text: /\/repo/ })).toBeUndefined()
    expect(await band.find({ type: 'Text', text: /scout/ })).toBeDefined()
    expect(await band.find({ type: 'Text', text: /worktree agent-1/ })).toBeDefined()
    await band.unmount()

    // The subagent's panel carries a chip saying where it ran.
    const panel = await $.ui.mount({ ...writeRow(ids[0]!), surface })
    expect(await panel.find({ type: 'Text', text: /⎇ feature\/x \(worktree agent-1\) by scout/ })).toBeDefined()
    await panel.unmount()
  }
})

test('a main-loop call in the main checkout gets no chip; where off hides the band', async ($, on) => {
  const { ids } = gitHost(on)
  on('ui.render', { component: 'AbovePrompt' }, () => ({ type: 'Text', props: {}, children: ['engine band'] }))
  await start($)
  await $.tool.call({ tool: 'Bash', command: 'ls' } as Parameters<typeof $.tool.call>[0])

  const panel = await $.ui.mount({ ...row(ids[0]!), surface: 'terminal' })
  expect(await panel.find({ type: 'Text', text: /⎇/ })).toBeUndefined()
  await panel.unmount()

  await run($, 'config where off')
  const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await band.find({ type: 'Text', text: 'engine band' })).toBeDefined()
  await band.unmount()
})
