import { Passage } from '../src/engine/passage'
import { Recorder } from '../src/engine/recorder'
import { buildSession } from '../src/engine/session'
import type { ModeId, SessionRecord } from '../src/engine/types'

/** Deterministic clock so timing-dependent metrics are exactly reproducible. */
export function fakeClock(start = 0) {
  let t = start
  return { now: () => t, advance: (ms: number) => void (t += ms), set: (v: number) => void (t = v) }
}

export interface ScriptOpts {
  mode?: ModeId
  /** text to type */
  target?: string
  /** typed text; defaults to the target (perfect run) */
  typed?: string
  /** ms between keystrokes */
  gap?: number
  startedAt?: number
  meta?: Record<string, number | string>
  score?: number
  difficulty?: number
  completed?: boolean
}

/** Type `typed` against `target` with a fixed inter-key gap and return the finished session. */
export function scriptedSession(o: ScriptOpts = {}): SessionRecord {
  const clock = fakeClock()
  const rec = new Recorder(clock.now)
  const target = o.target ?? 'the quick brown fox jumps over the lazy dog '
  const typed = o.typed ?? target
  const p = new Passage(target, rec)
  rec.start()
  const gap = o.gap ?? 200
  for (const ch of typed) {
    clock.advance(gap)
    p.type(ch)
  }
  return buildSession({
    mode: o.mode ?? 'neural-rush',
    startedAt: o.startedAt ?? Date.UTC(2026, 0, 5, 12),
    durationMs: clock.now(),
    recorder: rec,
    score: o.score ?? 1000,
    difficulty: o.difficulty ?? 50,
    completed: o.completed ?? true,
    meta: o.meta,
  })
}

/** A session with explicit headline numbers, for analytics/coach tests that don't care about keystrokes. */
export function fakeSession(over: Partial<SessionRecord> = {}): SessionRecord {
  const base = scriptedSession()
  return { ...base, id: Math.random().toString(36).slice(2), ...over }
}

export const DAY = 24 * 3600 * 1000
