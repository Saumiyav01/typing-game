import { hashString, mulberry32, shuffle } from '../lib/rng'
import { mean } from '../lib/rng'
import { dayKey } from '../lib/time'
import type { ModeId, SessionRecord } from '../engine/types'

export interface Mission {
  id: string
  title: string
  target: number
  xp: number
  progress: (today: readonly SessionRecord[]) => number
  unit?: string
}

const meta = (s: SessionRecord, k: string) => Number(s.meta[k] ?? 0)

const POOL: Mission[] = [
  { id: 'play-3', title: 'Play 3 sessions', target: 3, xp: 40, progress: (t) => t.length },
  { id: 'chars-600', title: 'Land 600 correct keystrokes', target: 600, xp: 50, unit: 'keys', progress: (t) => t.reduce((n, s) => n + s.correctChars, 0) },
  { id: 'acc-95', title: 'Finish a run at 95%+ accuracy', target: 1, xp: 45, progress: (t) => (t.some((s) => s.accuracy >= 95 && s.chars >= 30) ? 1 : 0) },
  { id: 'modes-2', title: 'Play 2 different modes', target: 2, xp: 40, progress: (t) => new Set(t.map((s) => s.mode)).size },
  { id: 'code-1', title: 'Clear a Code Breaker challenge', target: 1, xp: 45, progress: (t) => t.filter((s) => s.mode === 'code-breaker').reduce((n, s) => n + meta(s, 'snippets'), 0) },
  { id: 'combo-15', title: 'Reach a 15 combo', target: 15, xp: 50, progress: (t) => t.reduce((m, s) => Math.max(m, meta(s, 'maxCombo')), 0) },
  { id: 'wave-3', title: 'Reach wave 3 in Word Invasion', target: 3, xp: 50, progress: (t) => t.filter((s) => s.mode === 'word-invasion').reduce((m, s) => Math.max(m, meta(s, 'wave')), 0) },
  { id: 'collapse-3', title: 'Reach level 3 in Time Collapse', target: 3, xp: 50, progress: (t) => t.filter((s) => s.mode === 'time-collapse').reduce((m, s) => Math.max(m, meta(s, 'level')), 0) },
  { id: 'blind-85', title: 'Recall a sentence set at 85%+ (Blindfold)', target: 85, xp: 55, unit: '%', progress: (t) => t.filter((s) => s.mode === 'blindfold').reduce((m, s) => Math.max(m, meta(s, 'recall')), 0) },
  { id: 'minutes-5', title: 'Practise for 5 minutes', target: 5, xp: 45, unit: 'min', progress: (t) => Math.floor(t.reduce((n, s) => n + s.durationMs, 0) / 60000) },
]

/** Three deterministic missions per local day, always including one easy "play" goal. */
export function missionsFor(day: string): Mission[] {
  const rng = mulberry32(hashString(`missions:${day}`))
  const anchor = POOL[Math.floor(rng() * 4)] // easy generalist goals first
  const rest = shuffle(POOL.filter((m) => m.id !== anchor.id), rng).slice(0, 2)
  return [anchor, ...rest]
}

export interface DailyChallenge {
  id: string
  day: string
  mode: ModeId
  minWpm: number
  minAccuracy: number
  xp: number
  title: string
}

const DAILY_MODES: ModeId[] = ['neural-rush', 'time-collapse', 'precision', 'word-invasion', 'blindfold', 'code-breaker']

/**
 * One daily challenge per day. The mode is seeded by the date; the WPM bar is set from the
 * player's own recent average so it is always a stretch rather than a wall.
 */
export function dailyChallengeFor(day: string, sessions: readonly SessionRecord[]): DailyChallenge {
  const rng = mulberry32(hashString(`daily:${day}`))
  const mode = DAILY_MODES[Math.floor(rng() * DAILY_MODES.length)]
  const before = sessions.filter((s) => dayKey(s.startedAt) < day && s.mode === mode).slice(-6)
  const anyBefore = sessions.filter((s) => dayKey(s.startedAt) < day).slice(-8)
  const ref = before.length ? mean(before.map((s) => s.wpm)) : anyBefore.length ? mean(anyBefore.map((s) => s.wpm)) * (mode === 'code-breaker' ? 0.6 : 0.9) : 22
  const minWpm = Math.max(12, Math.round(ref * 1.04))
  const minAccuracy = mode === 'precision' ? 96 : 92
  return {
    id: `${day}:daily`,
    day,
    mode,
    minWpm,
    minAccuracy,
    xp: 150,
    title: `Hit ${minWpm}+ WPM at ${minAccuracy}%+ accuracy`,
  }
}

export function dailyMet(c: DailyChallenge, s: SessionRecord): boolean {
  return dayKey(s.startedAt) === c.day && s.mode === c.mode && s.wpm >= c.minWpm && s.accuracy >= c.minAccuracy && s.chars >= 30
}
