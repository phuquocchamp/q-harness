// State contract of q-coach. No imports: CoachMiss mirrors hooks/lib/terms.ts Miss structurally.
// Names carry a `Coach` prefix so none shadows a type of the `claude-code` module.

export type CoachMode = 'on' | 'shadow' | 'off'
export type CoachKind = 'term' | 'vague' | 'grammar' | 'spelling'

/** One phrase in the draft with a more precise form (lib Miss). */
export type CoachMiss = {
  id: string
  kind: CoachKind
  start: number
  end: number
  found: string
  say: string
  meaning: string
  fix?: string
}

declare module 'claude-code' {
  interface PluginState {
    'q-coach': {
      /** on: live tips while typing; shadow: count only at submit; off: nothing. */
      mode: CoachMode
      /** The tip the band shows for the current draft; null for none. */
      tip: CoachMiss | null
      /** Rule ids the person marked "Wrong tip"; never suggested again until unmuted. */
      muted: string[]
    }
  }
}
