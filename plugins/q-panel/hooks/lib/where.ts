// Where a call runs: the git branch and whether the directory is a linked worktree. Pure, so easy to test.

import type { Where } from '../../types'

/** `git rev-parse` arguments whose output `parseWhere` reads, one value per line in this order. */
export const WHERE_ARGV = [
  'git',
  'rev-parse',
  '--path-format=absolute',
  '--abbrev-ref',
  'HEAD',
  '--show-toplevel',
  '--git-dir',
  '--git-common-dir',
] as const

const baseName = (p: string) => p.replace(/\/+$/, '').split('/').pop() ?? p

/** Reads `WHERE_ARGV`'s output; null when it is not a git directory. */
export const parseWhere = (exitCode: number, stdout: string): Where | null => {
  if (exitCode !== 0) return null
  const [branch = '', top = '', gitDir = '', commonDir = ''] = stdout.split('\n').map(s => s.trim())
  if (!branch || !top) return null
  // A linked worktree has its own git dir (…/.git/worktrees/<name>) beside the shared common dir.
  const isWorktree = gitDir !== '' && commonDir !== '' && gitDir !== commonDir
  // The common dir is `<main checkout>/.git`, so its parent names the repository even from a worktree.
  const repo = commonDir.endsWith('/.git') ? baseName(commonDir.slice(0, -'/.git'.length)) : baseName(top)
  return { branch: branch === 'HEAD' ? 'detached' : branch, top, repo, worktree: isWorktree ? baseName(top) : undefined }
}

/** `⎇ feature/x` or `⎇ feature/x (worktree wt-1)`. */
export const whereLabel = (w: Where) => `⎇ ${w.branch}${w.worktree ? ` (worktree ${w.worktree})` : ''}`

/** True when two places are the same checkout on the same branch. */
export const samePlace = (a: Where | null, b: Where | null) => !!a && !!b && a.top === b.top && a.branch === b.branch
