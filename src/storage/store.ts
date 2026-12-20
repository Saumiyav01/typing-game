import { useSyncExternalStore } from 'react'
import { emptyState, MAX_SESSIONS, SCHEMA_VERSION, type Persisted } from './types'
import { applySession, type CommitResult } from '../game/rewards'
import type { SessionRecord } from '../engine/types'
import { MODE_IDS } from '../engine/types'

export const STORAGE_KEY = 'typeverse:v1'

type Listener = () => void

function safeStorage(): Storage | null {
  try {
    const s = globalThis.localStorage
    const probe = '__tv_probe__'
    s.setItem(probe, '1')
    s.removeItem(probe)
    return s
  } catch {
    return null
  }
}

/** Defensive parse: anything malformed is dropped rather than crashing the app. */
export function sanitize(raw: unknown): Persisted | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<Persisted>
  if (r.v !== SCHEMA_VERSION || !Array.isArray(r.sessions) || !r.profile || typeof r.profile !== 'object') return null
  const p = r.profile as Partial<Persisted['profile']>
  const sessions = r.sessions
    .filter((s): s is SessionRecord => !!s && typeof s === 'object' && MODE_IDS.includes((s as SessionRecord).mode) && Number.isFinite((s as SessionRecord).wpm) && Number.isFinite((s as SessionRecord).startedAt))
    .map(
      (s): SessionRecord => ({
        ...s,
        keyStats: s.keyStats ?? {},
        confusions: s.confusions ?? {},
        bigrams: s.bigrams ?? {},
        catStats: s.catStats ?? emptyCats(),
        wordMisses: s.wordMisses ?? {},
        wpmSeries: Array.isArray(s.wpmSeries) ? s.wpmSeries : [],
        meta: s.meta ?? {},
      }),
    )
    .slice(-MAX_SESSIONS)
  return {
    v: SCHEMA_VERSION,
    sessions,
    profile: {
      xp: Number.isFinite(p.xp) ? (p.xp as number) : 0,
      theme: typeof p.theme === 'string' ? p.theme : 'violet',
      unlocked: p.unlocked && typeof p.unlocked === 'object' ? p.unlocked : {},
      claims: p.claims && typeof p.claims === 'object' ? p.claims : {},
      settings: { reduceMotion: !!p.settings?.reduceMotion },
      createdAt: Number.isFinite(p.createdAt) ? (p.createdAt as number) : Date.now(),
    },
  }
}

function emptyCats(): SessionRecord['catStats'] {
  const z = () => ({ n: 0, miss: 0 })
  return { letter: z(), upper: z(), digit: z(), punct: z(), symbol: z(), space: z() }
}

export class Store {
  private state: Persisted
  private listeners = new Set<Listener>()
  private readonly storage: Storage | null

  constructor(storage: Storage | null = safeStorage()) {
    this.storage = storage
    this.state = this.load()
  }

  private load(): Persisted {
    try {
      const txt = this.storage?.getItem(STORAGE_KEY)
      if (txt) return sanitize(JSON.parse(txt)) ?? emptyState()
    } catch {
      /* corrupted JSON → start fresh */
    }
    return emptyState()
  }

  private persist() {
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(this.state))
    } catch {
      /* quota exceeded or storage disabled: keep running in memory */
    }
  }

  private emit() {
    for (const l of this.listeners) l()
  }

  getState = (): Persisted => this.state

  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }

  commitSession(draft: SessionRecord): CommitResult {
    const { state, result } = applySession(this.state, draft)
    this.state = state
    this.persist()
    this.emit()
    return result
  }

  setTheme(id: string) {
    this.state = { ...this.state, profile: { ...this.state.profile, theme: id } }
    this.persist()
    this.emit()
  }

  setSettings(patch: Partial<Persisted['profile']['settings']>) {
    this.state = { ...this.state, profile: { ...this.state.profile, settings: { ...this.state.profile.settings, ...patch } } }
    this.persist()
    this.emit()
  }

  exportJson(): string {
    return JSON.stringify(this.state, null, 2)
  }

  /** Replace everything with an imported backup. Returns false (and changes nothing) if invalid. */
  importJson(text: string): boolean {
    try {
      const parsed = sanitize(JSON.parse(text))
      if (!parsed) return false
      this.state = parsed
      this.persist()
      this.emit()
      return true
    } catch {
      return false
    }
  }

  reset() {
    this.state = emptyState()
    this.persist()
    this.emit()
  }
}

export const store = new Store()

export function useStore(): Persisted {
  return useSyncExternalStore(store.subscribe, store.getState, store.getState)
}
