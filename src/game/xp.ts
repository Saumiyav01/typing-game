import type { ModeId, SessionRecord } from '../engine/types'

/** XP needed to *reach* a level. Level 1 = 0 XP; the curve steepens gently. */
export function xpToReach(level: number): number {
  if (level <= 1) return 0
  return Math.round(120 * Math.pow(level - 1, 1.55))
}

export interface LevelInfo {
  level: number
  xp: number
  into: number
  needed: number
  pct: number
}

export function levelFromXp(xp: number): LevelInfo {
  let level = 1
  while (xpToReach(level + 1) <= xp) level++
  const floor = xpToReach(level)
  const ceil = xpToReach(level + 1)
  return { level, xp, into: xp - floor, needed: ceil - floor, pct: (xp - floor) / (ceil - floor) }
}

const MODE_MULT: Record<ModeId, number> = {
  'neural-rush': 1,
  'code-breaker': 1.2,
  'time-collapse': 1.15,
  precision: 1.1,
  'word-invasion': 1.15,
  blindfold: 1.2,
}

export interface XpBreakdown {
  base: number
  accuracyBonus: number
  comboBonus: number
  total: number
}

/** XP for one session — rewards correct keystrokes, accuracy and (in combo modes) streaks. */
export function sessionXp(s: Pick<SessionRecord, 'mode' | 'correctChars' | 'accuracy' | 'meta' | 'chars'>): XpBreakdown {
  const mult = MODE_MULT[s.mode]
  const base = Math.round(s.correctChars * 0.6 * mult)
  const bonusRate = s.accuracy >= 98 ? 0.35 : s.accuracy >= 95 ? 0.2 : s.accuracy >= 90 ? 0.1 : 0
  const accuracyBonus = Math.round(base * bonusRate)
  const combo = Number(s.meta.maxCombo ?? 0)
  const comboBonus = Math.min(40, Math.round(combo * 0.8))
  const total = s.chars < 8 ? 0 : base + accuracyBonus + comboBonus
  return { base, accuracyBonus, comboBonus, total }
}
