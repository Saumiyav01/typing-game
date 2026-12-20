import { levelFromXp } from './xp'
import { activeDays, longestStreak } from './streak'
import type { ModeId, SessionRecord } from '../engine/types'
import { MODE_IDS } from '../engine/types'
import type { Profile } from '../storage/types'

export interface AchievementContext {
  sessions: readonly SessionRecord[]
  profile: Profile
}

export interface Achievement {
  id: string
  name: string
  description: string
  /** lucide icon name, resolved in the UI */
  icon: string
  target: number
  /** current value toward the target (unlocked when value >= target) */
  progress: (c: AchievementContext) => number
  tier: 'bronze' | 'silver' | 'gold' | 'legend'
}

const maxOf = (ss: readonly SessionRecord[], f: (s: SessionRecord) => number) => ss.reduce((m, s) => Math.max(m, f(s)), 0)
const meta = (s: SessionRecord, k: string) => Number(s.meta[k] ?? 0)
const inMode = (ss: readonly SessionRecord[], m: ModeId) => ss.filter((s) => s.mode === m)

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-signal', name: 'First Signal', description: 'Complete your first session.', icon: 'Radio', target: 1, tier: 'bronze', progress: (c) => c.sessions.length },
  { id: 'warm-circuits', name: 'Warm Circuits', description: 'Reach 50 WPM in a run of at least 15 seconds.', icon: 'Flame', target: 50, tier: 'bronze', progress: (c) => maxOf(c.sessions.filter((s) => s.durationMs >= 15000), (s) => s.wpm) },
  { id: 'lightning-fingers', name: 'Lightning Fingers', description: 'Reach 100 WPM in a run of at least 15 seconds.', icon: 'Zap', target: 100, tier: 'gold', progress: (c) => maxOf(c.sessions.filter((s) => s.durationMs >= 15000), (s) => s.wpm) },
  { id: 'perfectionist', name: 'Perfectionist', description: 'Finish a run with 100% accuracy (40+ keystrokes).', icon: 'Target', target: 1, tier: 'silver', progress: (c) => (c.sessions.some((s) => s.accuracy >= 100 && s.chars >= 40) ? 1 : 0) },
  { id: 'code-ninja', name: 'Code Ninja', description: 'Complete 10 programming challenges in Code Breaker.', icon: 'Terminal', target: 10, tier: 'silver', progress: (c) => inMode(c.sessions, 'code-breaker').reduce((n, s) => n + meta(s, 'snippets'), 0) },
  { id: 'consistency-king', name: 'Consistency King', description: 'Keep a seven-day practice streak.', icon: 'Crown', target: 7, tier: 'gold', progress: (c) => longestStreak(activeDays(c.sessions)) },
  { id: 'combo-master', name: 'Combo Master', description: 'Chain a 30-word combo in Neural Rush or Word Invasion.', icon: 'Sparkles', target: 30, tier: 'silver', progress: (c) => maxOf(c.sessions, (s) => meta(s, 'maxCombo')) },
  { id: 'survivor', name: 'Time Survivor', description: 'Reach level 6 in Time Collapse.', icon: 'Hourglass', target: 6, tier: 'silver', progress: (c) => maxOf(inMode(c.sessions, 'time-collapse'), (s) => meta(s, 'level')) },
  { id: 'yolo', name: 'YOLO', description: 'Clear a Time Collapse fragment on your last life with under 10% of the time left.', icon: 'Skull', target: 1, tier: 'silver', progress: (c) => inMode(c.sessions, 'time-collapse').reduce((n, s) => n + meta(s, 'yolo'), 0) },
  { id: 'surgeon', name: 'Surgeon', description: '98%+ accuracy over 100+ keystrokes in Precision Protocol.', icon: 'Crosshair', target: 1, tier: 'gold', progress: (c) => (inMode(c.sessions, 'precision').some((s) => s.accuracy >= 98 && s.chars >= 100) ? 1 : 0) },
  { id: 'defender', name: 'Base Defender', description: 'Survive to wave 5 in Word Invasion.', icon: 'Shield', target: 5, tier: 'silver', progress: (c) => maxOf(inMode(c.sessions, 'word-invasion'), (s) => meta(s, 'wave')) },
  { id: 'photographic', name: 'Photographic Memory', description: 'Recall sentences at 95%+ similarity in Blindfold.', icon: 'Eye', target: 95, tier: 'gold', progress: (c) => maxOf(inMode(c.sessions, 'blindfold'), (s) => meta(s, 'recall')) },
  { id: 'ten-thousand', name: 'Ten Thousand Strokes', description: 'Log 10,000 keystrokes in total.', icon: 'Keyboard', target: 10000, tier: 'silver', progress: (c) => c.sessions.reduce((n, s) => n + s.chars, 0) },
  { id: 'polyglot', name: 'Multiverse Traveller', description: 'Play all six game modes.', icon: 'Compass', target: MODE_IDS.length, tier: 'bronze', progress: (c) => new Set(c.sessions.map((s) => s.mode)).size },
  { id: 'ascendant', name: 'Ascendant', description: 'Reach player level 10.', icon: 'ArrowUpCircle', target: 10, tier: 'gold', progress: (c) => levelFromXp(c.profile.xp).level },
  { id: 'daily-devotee', name: 'Daily Devotee', description: 'Complete 5 daily challenges.', icon: 'CalendarCheck', target: 5, tier: 'silver', progress: (c) => Object.keys(c.profile.claims).filter((k) => k.includes(':daily')).length },
  { id: 'centurion', name: 'Centurion', description: 'Complete 100 sessions.', icon: 'Medal', target: 100, tier: 'legend', progress: (c) => c.sessions.length },
]

export const ACHIEVEMENT_XP = 60

export function evaluateAchievements(ctx: AchievementContext): Achievement[] {
  return ACHIEVEMENTS.filter((a) => !ctx.profile.unlocked[a.id] && a.progress(ctx) >= a.target)
}
