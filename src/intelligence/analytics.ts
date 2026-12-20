import { mean } from '../lib/rng'
import { dayKey } from '../lib/time'
import { MODE_IDS, type ModeId, type SessionRecord } from '../engine/types'

/** Pure data shaping for the Insights dashboard. Every number comes from recorded sessions. */

export interface ProgressPoint {
  n: number
  startedAt: number
  label: string
  mode: ModeId
  wpm: number
  accuracy: number
  consistency: number
}

export function progression(sessions: readonly SessionRecord[], mode?: ModeId | 'all'): ProgressPoint[] {
  return [...sessions]
    .filter((s) => !mode || mode === 'all' || s.mode === mode)
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((s, i) => ({
      n: i + 1,
      startedAt: s.startedAt,
      label: new Date(s.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      mode: s.mode,
      wpm: s.wpm,
      accuracy: s.accuracy,
      consistency: s.consistency,
    }))
}

export interface DayActivity {
  day: string
  sessions: number
  chars: number
  ms: number
}

export function activityByDay(sessions: readonly SessionRecord[]): Map<string, DayActivity> {
  const map = new Map<string, DayActivity>()
  for (const s of sessions) {
    const day = dayKey(s.startedAt)
    const a = map.get(day) ?? { day, sessions: 0, chars: 0, ms: 0 }
    a.sessions++
    a.chars += s.chars
    a.ms += s.durationMs
    map.set(day, a)
  }
  return map
}

export interface ModeSummary {
  mode: ModeId
  runs: number
  avgWpm: number
  bestWpm: number
  avgAccuracy: number
  bestAccuracy: number
  avgConsistency: number
  bestScore: number
}

export function modeComparison(sessions: readonly SessionRecord[]): ModeSummary[] {
  const out: ModeSummary[] = []
  for (const mode of MODE_IDS) {
    const ss = sessions.filter((s) => s.mode === mode)
    if (!ss.length) continue
    out.push({
      mode,
      runs: ss.length,
      avgWpm: mean(ss.map((s) => s.wpm)),
      bestWpm: Math.max(...ss.map((s) => s.wpm)),
      avgAccuracy: mean(ss.map((s) => s.accuracy)),
      bestAccuracy: Math.max(...ss.map((s) => s.accuracy)),
      avgConsistency: mean(ss.map((s) => s.consistency)),
      bestScore: Math.max(...ss.map((s) => s.score)),
    })
  }
  return out
}

export interface Totals {
  sessions: number
  keystrokes: number
  correct: number
  ms: number
  bestWpm: number
  avgAccuracy: number
}

export function totals(sessions: readonly SessionRecord[]): Totals {
  const keystrokes = sessions.reduce((n, s) => n + s.chars, 0)
  const correct = sessions.reduce((n, s) => n + s.correctChars, 0)
  return {
    sessions: sessions.length,
    keystrokes,
    correct,
    ms: sessions.reduce((n, s) => n + s.durationMs, 0),
    bestWpm: sessions.reduce((m, s) => Math.max(m, s.wpm), 0),
    avgAccuracy: keystrokes ? (correct / keystrokes) * 100 : 0,
  }
}

/** Intensity 0–4 for a heatmap cell, relative to the busiest day on record. */
export function heatLevel(chars: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (chars <= 0 || max <= 0) return 0
  const r = chars / max
  return r > 0.75 ? 4 : r > 0.5 ? 3 : r > 0.25 ? 2 : 1
}

/** Per-key smoothed error rates across sessions, for the keyboard heat map. */
export function keyboardErrorMap(sessions: readonly SessionRecord[]): Map<string, { n: number; miss: number; rate: number }> {
  const raw = new Map<string, { n: number; miss: number }>()
  for (const s of sessions) {
    for (const [k, v] of Object.entries(s.keyStats)) {
      const a = raw.get(k) ?? { n: 0, miss: 0 }
      a.n += v.n
      a.miss += v.miss
      raw.set(k, a)
    }
  }
  let N = 0
  let M = 0
  for (const v of raw.values()) {
    N += v.n
    M += v.miss
  }
  const p = N ? M / N : 0
  const k = 8
  return new Map([...raw].map(([key, v]) => [key, { n: v.n, miss: v.miss, rate: (v.miss + k * p) / (v.n + k) }]))
}
