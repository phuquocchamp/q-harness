import { expect, test } from 'claude-code/testing'

import { parseWhere, samePlace, whereLabel } from '../hooks/lib/where'

test('the main checkout is a branch with no worktree', () => {
  const w = parseWhere(0, 'main\n/repo\n/repo/.git\n/repo/.git\n')
  expect(w).toEqual({ branch: 'main', top: '/repo', repo: 'repo', worktree: undefined })
  expect(whereLabel(w!)).toBe('⎇ main')
})

test('a linked worktree is named by its folder', () => {
  const w = parseWhere(0, 'feature/x\n/wt/agent-1\n/repo/.git/worktrees/agent-1\n/repo/.git\n')
  expect(whereLabel(w!)).toBe('⎇ feature/x (worktree agent-1)')
  expect(w?.repo).toBe('repo')
})

test('outside git, or detached', () => {
  expect(parseWhere(128, '')).toBeNull()
  expect(parseWhere(0, 'HEAD\n/repo\n/repo/.git\n/repo/.git\n')?.branch).toBe('detached')
})

test('same place means same checkout and branch', () => {
  const a = { branch: 'main', top: '/repo', repo: 'repo' }
  expect(samePlace(a, { ...a })).toBe(true)
  expect(samePlace(a, { ...a, branch: 'dev' })).toBe(false)
  expect(samePlace(a, null)).toBe(false)
})
