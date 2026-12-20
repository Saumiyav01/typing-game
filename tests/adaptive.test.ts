import { describe, expect, it } from 'vitest'
import { expectedCps, historicalForm, LiveAdaptive, rateSession, ratingOfSession, recommendStartLevel } from '../src/engine/adaptive'
import { DAY, fakeSession } from './helpers'

describe('rateSession', () => {
  it('weights renormalise to 1 and contributions sum to the rating', () => {
    const r = rateSession({ wpm: 60, accuracy: 95, errorRate: 5, completionRatio: 1, history: 50 })
    expect(r.factors.reduce((a, f) => a + f.weight, 0)).toBeCloseTo(1)
    expect(r.factors.reduce((a, f) => a + f.contribution, 0)).toBeCloseTo(r.rating)
    expect(r.factors.map((f) => f.key)).toEqual(['speed', 'accuracy', 'errors', 'completion', 'history'])
  })
  it('omits unavailable factors instead of assuming values', () => {
    const r = rateSession({ wpm: 60, accuracy: 95, errorRate: 5 })
    expect(r.factors.map((f) => f.key)).toEqual(['speed', 'accuracy', 'errors'])
  })
  it('is monotonic: faster and more accurate never rates lower', () => {
    const lo = rateSession({ wpm: 30, accuracy: 85, errorRate: 15 }).rating
    const mid = rateSession({ wpm: 60, accuracy: 92, errorRate: 8 }).rating
    const hi = rateSession({ wpm: 95, accuracy: 99, errorRate: 1 }).rating
    expect(lo).toBeLessThan(mid)
    expect(mid).toBeLessThan(hi)
  })
  it('stays within 0–100', () => {
    expect(rateSession({ wpm: 400, accuracy: 100, errorRate: 0, completionRatio: 5, history: 100 }).rating).toBeLessThanOrEqual(100)
    expect(rateSession({ wpm: 0, accuracy: 0, errorRate: 100 }).rating).toBeGreaterThanOrEqual(0)
  })
})

describe('LiveAdaptive', () => {
  const word = (level: number, factor: number, clean = true, correct = true) => {
    const len = 6
    return { correct, clean, len, ms: (len / expectedCps(level)) * 1000 * factor }
  }
  it('raises difficulty for a fast, clean typist', () => {
    const a = new LiveAdaptive(30)
    for (let i = 0; i < 20; i++) a.record(word(a.level, 0.6))
    expect(a.level).toBeGreaterThan(40)
  })
  it('lowers difficulty when the player is slow and sloppy', () => {
    const a = new LiveAdaptive(60)
    for (let i = 0; i < 20; i++) a.record(word(a.level, 3, false, i % 2 === 0))
    expect(a.level).toBeLessThan(45)
  })
  it('never leaves 0–100 and explains each change', () => {
    const a = new LiveAdaptive(99)
    for (let i = 0; i < 50; i++) a.record(word(a.level, 0.3))
    expect(a.level).toBeLessThanOrEqual(100)
    expect(a.explain()).toMatch(/difficulty/)
    const b = new LiveAdaptive(1)
    for (let i = 0; i < 50; i++) b.record(word(b.level, 9, false, false))
    expect(b.level).toBeGreaterThanOrEqual(0)
  })
  it('a wrong word always lowers the level', () => {
    const a = new LiveAdaptive(50)
    const before = a.level
    a.record({ correct: false, clean: false, len: 5, ms: 1000 })
    expect(a.level).toBeLessThan(before)
  })
})

describe('start-level recommendation', () => {
  it('starts gently with no history', () => {
    const r = recommendStartLevel([])
    expect(r.level).toBeLessThan(35)
    expect(r.basedOn).toBe(0)
  })
  it('places strong players higher than weak ones', () => {
    const mk = (wpm: number, accuracy: number) => Array.from({ length: 6 }, (_, i) => fakeSession({ wpm, accuracy, errors: Math.round((100 - accuracy) / 2), chars: 50, startedAt: i * DAY }))
    expect(recommendStartLevel(mk(85, 98)).level).toBeGreaterThan(recommendStartLevel(mk(25, 85)).level + 20)
  })
  it('eases off after a rough last run', () => {
    const base = Array.from({ length: 5 }, (_, i) => fakeSession({ wpm: 60, accuracy: 96, errors: 2, chars: 50, startedAt: i * DAY }))
    const rough = [...base, fakeSession({ wpm: 60, accuracy: 80, errors: 10, chars: 50, startedAt: 6 * DAY })]
    expect(recommendStartLevel(rough).level).toBeLessThan(recommendStartLevel(base).level)
  })
  it('historical form weights recent sessions more', () => {
    const old = fakeSession({ wpm: 20, accuracy: 80, errors: 10, chars: 50, startedAt: 0 })
    const recent = fakeSession({ wpm: 90, accuracy: 99, errors: 0, chars: 50, startedAt: DAY })
    const form = historicalForm([old, recent])!
    expect(form).toBeGreaterThan((ratingOfSession(old) + ratingOfSession(recent)) / 2)
  })
})
