import { describe, expect, it } from 'vitest'
import { ACHIEVEMENTS, evaluateAchievements } from '../src/game/achievements'
import { dailyChallengeFor, dailyMet, missionsFor } from '../src/game/missions'
import { applySession } from '../src/game/rewards'
import { activeDays, currentStreak, longestStreak } from '../src/game/streak'
import { THEMES } from '../src/game/themes'
import { levelFromXp, sessionXp, xpToReach } from '../src/game/xp'
import { dayKey } from '../src/lib/time'
import { emptyState } from '../src/storage/types'
import { DAY, fakeSession, scriptedSession } from './helpers'

const T0 = new Date(2026, 5, 10, 12).getTime()

describe('XP and levels', () => {
  it('level thresholds are strictly increasing and levelFromXp inverts them', () => {
    for (let l = 1; l < 30; l++) expect(xpToReach(l + 1)).toBeGreaterThan(xpToReach(l))
    for (const l of [1, 2, 5, 10, 25]) {
      expect(levelFromXp(xpToReach(l)).level).toBe(l)
      expect(levelFromXp(xpToReach(l + 1) - 1).level).toBe(l)
    }
    const l = levelFromXp(xpToReach(3) + 10)
    expect(l.into).toBe(10)
    expect(l.pct).toBeGreaterThan(0)
    expect(l.pct).toBeLessThan(1)
  })
  it('rewards correct keystrokes, accuracy and combos; nothing for accidental runs', () => {
    const base = { mode: 'neural-rush' as const, correctChars: 200, chars: 210, accuracy: 90, meta: {} }
    const plain = sessionXp(base).total
    expect(sessionXp({ ...base, accuracy: 99 }).total).toBeGreaterThan(plain)
    expect(sessionXp({ ...base, meta: { maxCombo: 30 } }).total).toBeGreaterThan(plain)
    expect(sessionXp({ ...base, mode: 'code-breaker' }).total).toBeGreaterThan(plain)
    expect(sessionXp({ ...base, chars: 3, correctChars: 3 }).total).toBe(0)
  })
})

describe('streaks', () => {
  const days = (...ds: string[]) => new Set(ds)
  it('counts consecutive days ending today or yesterday', () => {
    expect(currentStreak(days('2026-06-08', '2026-06-09', '2026-06-10'), '2026-06-10')).toBe(3)
    expect(currentStreak(days('2026-06-08', '2026-06-09'), '2026-06-10')).toBe(2) // still alive until midnight
    expect(currentStreak(days('2026-06-01'), '2026-06-10')).toBe(0)
  })
  it('handles month boundaries and finds the longest run', () => {
    const d = days('2026-05-30', '2026-05-31', '2026-06-01', '2026-06-05')
    expect(longestStreak(d)).toBe(3)
    expect(currentStreak(d, '2026-06-01')).toBe(3)
  })
  it('derives active days from sessions in local time', () => {
    const s = [fakeSession({ startedAt: T0 }), fakeSession({ startedAt: T0 + 3600_000 }), fakeSession({ startedAt: T0 + DAY })]
    expect(activeDays(s).size).toBe(2)
  })
})

describe('achievements unlock from real gameplay conditions', () => {
  const ctx = (sessions: ReturnType<typeof fakeSession>[], xp = 0) => ({ sessions, profile: { ...emptyState().profile, xp } })
  const ids = (c: ReturnType<typeof ctx>) => evaluateAchievements(c).map((a) => a.id)

  it('Lightning Fingers needs 100 WPM over at least 15 seconds', () => {
    expect(ids(ctx([fakeSession({ wpm: 100, durationMs: 20_000 })]))).toContain('lightning-fingers')
    expect(ids(ctx([fakeSession({ wpm: 99, durationMs: 20_000 })]))).not.toContain('lightning-fingers')
    expect(ids(ctx([fakeSession({ wpm: 140, durationMs: 4_000 })]))).not.toContain('lightning-fingers')
  })
  it('Perfectionist needs 100% accuracy over 40+ keystrokes', () => {
    expect(ids(ctx([fakeSession({ accuracy: 100, chars: 60 })]))).toContain('perfectionist')
    expect(ids(ctx([fakeSession({ accuracy: 100, chars: 10 })]))).not.toContain('perfectionist')
    expect(ids(ctx([fakeSession({ accuracy: 99.9, chars: 200 })]))).not.toContain('perfectionist')
  })
  it('Code Ninja sums completed snippets across Code Breaker runs', () => {
    const run = (n: number) => fakeSession({ mode: 'code-breaker', meta: { snippets: n } })
    expect(ids(ctx([run(3), run(3), run(3)]))).not.toContain('code-ninja')
    expect(ids(ctx([run(3), run(3), run(3), run(1)]))).toContain('code-ninja')
    expect(ids(ctx([fakeSession({ mode: 'neural-rush', meta: { snippets: 50 } })]))).not.toContain('code-ninja')
  })
  it('Consistency King needs seven consecutive days', () => {
    const week = Array.from({ length: 7 }, (_, i) => fakeSession({ startedAt: T0 + i * DAY }))
    expect(ids(ctx(week))).toContain('consistency-king')
    expect(ids(ctx(week.slice(0, 6)))).not.toContain('consistency-king')
    const gap = [...week.slice(0, 3), ...week.slice(4)]
    expect(ids(ctx(gap))).not.toContain('consistency-king')
  })
  it('YOLO needs a last-life, last-moment clear in Time Collapse', () => {
    expect(ids(ctx([fakeSession({ mode: 'time-collapse', meta: { yolo: 1 } })]))).toContain('yolo')
    expect(ids(ctx([fakeSession({ mode: 'time-collapse', meta: { yolo: 0 } })]))).not.toContain('yolo')
  })
  it('mode-specific badges only count their own mode', () => {
    expect(ids(ctx([fakeSession({ mode: 'word-invasion', meta: { wave: 5 } })]))).toContain('defender')
    expect(ids(ctx([fakeSession({ mode: 'neural-rush', meta: { wave: 9 } })]))).not.toContain('defender')
    expect(ids(ctx([fakeSession({ mode: 'blindfold', meta: { recall: 96 } })]))).toContain('photographic')
    expect(ids(ctx([fakeSession({ mode: 'precision', accuracy: 98.5, chars: 120 })]))).toContain('surgeon')
  })
  it('level and already-unlocked badges are handled', () => {
    expect(ids(ctx([fakeSession()], xpToReach(10)))).toContain('ascendant')
    const c = ctx([fakeSession()])
    c.profile.unlocked['first-signal'] = 1
    expect(ids(c)).not.toContain('first-signal')
  })
  it('every achievement has a reachable, positive target', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length)
    expect(ACHIEVEMENTS.every((a) => a.target > 0)).toBe(true)
  })
})

describe('missions & daily challenge', () => {
  it('are deterministic per day and differ between days', () => {
    const a = missionsFor('2026-06-10').map((m) => m.id)
    expect(missionsFor('2026-06-10').map((m) => m.id)).toEqual(a)
    expect(a).toHaveLength(3)
    expect(new Set(a).size).toBe(3)
    const others = ['2026-06-11', '2026-06-12', '2026-06-13', '2026-06-14'].map((d) => missionsFor(d).map((m) => m.id).join())
    expect(others.some((o) => o !== a.join())).toBe(true)
  })
  it('daily challenge targets the player’s own speed, not a fixed number', () => {
    const fast = Array.from({ length: 8 }, (_, i) => fakeSession({ wpm: 90, startedAt: T0 - (i + 1) * DAY }))
    const slow = Array.from({ length: 8 }, (_, i) => fakeSession({ wpm: 25, startedAt: T0 - (i + 1) * DAY }))
    const day = dayKey(T0)
    expect(dailyChallengeFor(day, fast).minWpm).toBeGreaterThan(dailyChallengeFor(day, slow).minWpm * 1.5)
    expect(dailyChallengeFor(day, []).minWpm).toBeGreaterThan(0)
  })
  it('dailyMet checks mode, day, speed and accuracy', () => {
    const c = dailyChallengeFor(dayKey(T0), [])
    const ok = fakeSession({ mode: c.mode, startedAt: T0, wpm: c.minWpm + 1, accuracy: c.minAccuracy + 1, chars: 80 })
    expect(dailyMet(c, ok)).toBe(true)
    expect(dailyMet(c, { ...ok, wpm: c.minWpm - 1 })).toBe(false)
    expect(dailyMet(c, { ...ok, accuracy: c.minAccuracy - 1 })).toBe(false)
    expect(dailyMet(c, { ...ok, startedAt: T0 - 2 * DAY })).toBe(false)
  })
})

describe('applySession (reward pipeline)', () => {
  it('awards XP, unlocks first-run badges once and persists them in state', () => {
    const s0 = emptyState()
    const run = scriptedSession({ startedAt: T0 })
    const { state, result } = applySession(s0, run)
    expect(result.breakdown.total).toBeGreaterThan(0)
    expect(result.newAchievements.map((a) => a.id)).toContain('first-signal')
    expect(state.sessions).toHaveLength(1)
    expect(state.profile.xp).toBe(result.xpTotal)
    expect(result.xpTotal).toBeGreaterThanOrEqual(result.breakdown.total)
    expect(result.session.xp).toBe(result.breakdown.total)
    const again = applySession(state, scriptedSession({ startedAt: T0 + 60_000 }))
    expect(again.result.newAchievements.map((a) => a.id)).not.toContain('first-signal')
  })
  it('completes a mission exactly once', () => {
    let state = emptyState()
    const done: string[] = []
    for (let i = 0; i < 6; i++) {
      const out = applySession(state, scriptedSession({ startedAt: T0 + i * 60_000, target: 'abcdefghij'.repeat(30), gap: 100 }))
      state = out.state
      done.push(...out.result.missionsCompleted.map((m) => m.id))
    }
    expect(new Set(done).size).toBe(done.length) // never claimed twice
    expect(Object.keys(state.profile.claims).length).toBe(done.length + Object.keys(state.profile.claims).filter((k) => k.endsWith(':daily')).length)
  })
  it('reports a level-up when XP crosses a threshold', () => {
    const s0 = emptyState()
    s0.profile.xp = xpToReach(2) - 1
    const { result } = applySession(s0, scriptedSession({ startedAt: T0 }))
    expect(result.levelAfter).toBeGreaterThan(result.levelBefore)
  })
  it('caps stored sessions', () => {
    let s = emptyState()
    s = { ...s, sessions: Array.from({ length: 600 }, (_, i) => fakeSession({ startedAt: i })) }
    const out = applySession(s, scriptedSession({ startedAt: T0 }))
    expect(out.state.sessions).toHaveLength(600)
    expect(out.state.sessions[599].startedAt).toBe(T0)
  })
  it('a YOLO Time Collapse run unlocks the YOLO badge', () => {
    const run = scriptedSession({ mode: 'time-collapse', meta: { yolo: 1, level: 2 }, startedAt: T0 })
    const { result } = applySession(emptyState(), run)
    expect(result.newAchievements.map((a) => a.id)).toContain('yolo')
  })
})

describe('themes', () => {
  it('unlock levels are ascending and the default is free', () => {
    expect(THEMES[0].unlockLevel).toBe(1)
    const lv = THEMES.map((t) => t.unlockLevel)
    expect([...lv].sort((a, b) => a - b)).toEqual(lv)
  })
})

describe('icons', () => {
  it('every achievement and mode icon resolves to a bundled icon', async () => {
    const { iconNames } = await import('../src/components/ui/icons')
    const { MODE_LIST } = await import('../src/modes/registry')
    for (const a of ACHIEVEMENTS) expect(iconNames, a.id).toContain(a.icon)
    for (const m of MODE_LIST) expect(iconNames, m.meta.id).toContain(m.meta.icon)
  })
})
