export type PanelSettings = {
  /** Draw Write, Edit and NotebookEdit calls as bordered panels with their diff. */
  filePanels: boolean
  /** Unfold a tool group when every call in it is drawn as a panel (Bash, Write, Edit, NotebookEdit). */
  unfoldGroups: boolean
  /** Lines shown in a collapsed Bash or file panel. */
  previewLines: number
  /** Draw fenced code blocks in replies as framed, highlighted blocks that collapse on press. */
  codeBlocks: boolean
  /** Code blocks longer than this start collapsed. */
  codeFoldLines: number
  /** Show the git branch and worktree: a band above the prompt, and a chip on panels run elsewhere. */
  where: boolean
}

/** A git checkout a call ran in. */
export type Where = {
  /** The branch name, or `detached`. */
  branch: string
  /** The checkout's top directory, absolute. */
  top: string
  /** The repository's folder name: the main checkout's, also inside a linked worktree. */
  repo: string
  /** The worktree's folder name when the checkout is a linked worktree. */
  worktree?: string
}

/** Where one tool call ran, and which agent ran it. */
export type CallWhere = {
  where: Where | null
  /** The subagent's name or type; absent on the main loop. */
  agent?: string
}

declare module 'claude-code' {
  interface PluginState {
    'q-panel': {
      /** Loaded from `$.store` at session start; the only value kept across sessions. */
      settings: PanelSettings
      /** Per Bash or file call (keyed by tool_use_id): is the panel expanded? */
      open: StateFamily<boolean>
      /** Per Bash call: wall-clock duration in ms, recorded around `tool.call`. */
      duration: StateFamily<number>
      /** Per code block in a reply (keyed by `<requestId>#<index>`): expanded or collapsed by a press; null until pressed. */
      codeOpen: StateFamily<boolean | null>
      /** The main session's branch and worktree, refreshed at start, after main-loop Bash and worktree calls, and at turn end. */
      where: Where | null
      /** Per Bash or file call: where it ran and which agent ran it. */
      callWhere: StateFamily<CallWhere | null>
      /** Subagents seen so far (keyed by agentId): where each last ran. */
      agentWhere: Record<string, CallWhere>
    }
  }
}
