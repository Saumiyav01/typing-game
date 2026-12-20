import { dayKey } from '../lib/time'
import { coach, type Insight } from '../intelligence/coach'
import { analyzeWeaknesses } from '../intelligence/weakness'
import { sessionXp, levelFromXp, type XpBreakdown } from './xp'
import { ACHIEVEMENT_XP, evaluateAchievements, type Achievement } from './achievements'
import { dailyChallengeFor, dailyMet, missionsFor, type DailyChallenge, type Mission } from './missions'
import { activeDays, currentStreak } from './streak'
import { MAX_SESSIONS, type Persisted } from '../storage/types'
import type { SessionRecord } from '../engine/types'

export interface CommitResult {
  session: SessionRecord
  breakdown: XpBreakdown
  xpGain: number
  /** total XP after this session */
  xpTotal: number
  levelBefore: number
  levelAfter: number
  newAchievements: Achievement[]
  missionsCompleted: Mission[]
  dailyCompleted: DailyChallenge | null
  insights: Insight[]
  streak: number
}

/** Pure function: fold a finished session into the persisted state and compute every reward. */
export function applySession(state: Persisted, draft: SessionRecord): { state: Persisted; result: CommitResult } {
  const breakdown = sessionXp(draft)
  const session: SessionRecord = { ...draft, xp: breakdown.total }
  const day = dayKey(session.startedAt)
  const levelBefore = levelFromXp(state.profile.xp).level
  const previous = state.sessions

  let xp = state.profile.xp + breakdown.total
  const claims = { ...state.profile.claims }
  const sessions = [...previous, session]
  const todays = sessions.filter((s) => dayKey(s.startedAt) === day)

  // Missions
  const missionsCompleted: Mission[] = []
  for (const m of missionsFor(day)) {
    const key = `${day}:mission:${m.id}`
    if (!claims[key] && m.progress(todays) >= m.target) {
      claims[key] = m.xp
      xp += m.xp
      missionsCompleted.push(m)
    }
  }

  // Daily challenge
  let dailyCompleted: DailyChallenge | null = null
  const daily = dailyChallengeFor(day, previous)
  if (!claims[daily.id] && dailyMet(daily, session)) {
    claims[daily.id] = daily.xp
    xp += daily.xp
    dailyCompleted = daily
  }

  // Achievements (evaluate against the *new* world; achievement XP can unlock level-based ones in the next pass)
  const unlocked = { ...state.profile.unlocked }
  const newAchievements: Achievement[] = []
  for (let pass = 0; pass < 2; pass++) {
    const found = evaluateAchievements({ sessions, profile: { ...state.profile, xp, claims, unlocked } })
    if (!found.length) break
    for (const a of found) {
      unlocked[a.id] = session.startedAt
      xp += ACHIEVEMENT_XP
      newAchievements.push(a)
    }
  }

  const trimmed = sessions.length > MAX_SESSIONS ? sessions.slice(sessions.length - MAX_SESSIONS) : sessions
  const next: Persisted = { ...state, sessions: trimmed, profile: { ...state.profile, xp, claims, unlocked } }
  const levelAfter = levelFromXp(xp).level
  const insights = coach(session, previous, analyzeWeaknesses(sessions))
  const streak = currentStreak(activeDays(sessions), day)

  return {
    state: next,
    result: {
      session,
      breakdown,
      xpGain: xp - state.profile.xp,
      xpTotal: xp,
      levelBefore,
      levelAfter,
      newAchievements,
      missionsCompleted,
      dailyCompleted,
      insights,
      streak,
    },
  }
}
