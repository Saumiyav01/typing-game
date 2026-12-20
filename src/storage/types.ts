import type { SessionRecord } from '../engine/types'

export interface Settings {
  reduceMotion: boolean
}

export interface Profile {
  xp: number
  theme: string
  /** achievement id → unlock timestamp */
  unlocked: Record<string, number>
  /** claim key (e.g. `2026-12-20:mission:play-3`) → xp awarded */
  claims: Record<string, number>
  settings: Settings
  createdAt: number
}

export interface Persisted {
  v: 1
  sessions: SessionRecord[]
  profile: Profile
}

export const SCHEMA_VERSION = 1 as const
export const MAX_SESSIONS = 600

export function emptyState(now = Date.now()): Persisted {
  return {
    v: SCHEMA_VERSION,
    sessions: [],
    profile: { xp: 0, theme: 'violet', unlocked: {}, claims: {}, settings: { reduceMotion: false }, createdAt: now },
  }
}
