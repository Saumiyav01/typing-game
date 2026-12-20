import { describe, expect, it } from 'vitest'
import { activityByDay, heatLevel, keyboardErrorMap, modeComparison, progression, totals } from '../src/intelligence/analytics'
import { coach } from '../src/intelligence/coach'
import { computeDNA, signatureOf } from '../src/intelligence/dna'
import { forecast, linearRegression, normalizeByMode, pearson, predict, trendOf } from '../src/intelligence/predict'
import { analyzeWeaknesses, drillPreview } from '../src/intelligence/weakness'
import { DAY, fakeSession, scriptedSession } from './helpers'

describe('weakness detection', () => {
  // The player keeps hitting 'r' when they mean 'e'.
  const sessions = Array.from({ length: 6 }, (_, i) =>
    scriptedSession({ target: 'seven green eagles never rest here ', typed: 'sirvrn grrrn rarglrs nrvrr rrst hrrr ', startedAt: i * DAY }),
  )
  const clean = Array.from({ length: 4 }, (_, i) => scriptedSession({ target: 'the quick brown fox jumps over a lazy dog ', startedAt: i * DAY }))

  it('finds the e→r confusion and ranks e among the weak keys', () => {
    const r = analyzeWeaknesses(sessions)
    expect(r.confusions[0]).toMatchObject({ expected: 'e', typed: 'r' })
    expect(r.confusions[0].count).toBeGreaterThanOrEqual(6)
    expect(r.keys[0].key).toBe('e')
    expect(r.recommendations[0].focus).toEqual(expect.arrayContaining(['e', 'r']))
  })
  it('shrinks rare keys: one miss in two tries is not flagged', () => {
    const r = analyzeWeaknesses([...sessions, ...clean])
    expect(r.keys.every((k) => k.attempts >= 6)).toBe(true)
  })
  it('does not invent weaknesses for a clean typist', () => {
    const r = analyzeWeaknesses(clean)
    expect(r.confusions).toHaveLength(0)
    expect(r.keys.filter((k) => k.misses > 0)).toHaveLength(0)
  })
  it('detects capitalisation and punctuation weakness', () => {
    const s = scriptedSession({ target: 'Alpha, Beta; Gamma. Delta! Echo? ', typed: 'alpha, beta; gamma. delta! echo? ' })
    const r = analyzeWeaknesses([s, s, s])
    expect(r.capitalization).not.toBeNull()
    expect(r.capitalization!.accuracy).toBeLessThan(10)
    expect(r.categories.find((c) => c.category === 'upper')!.accuracy).toBeLessThan(10)
  })
  it('builds drill words that contain the focus keys', () => {
    const w = drillPreview(['z', 'q'])
    expect(w.length).toBeGreaterThan(0)
    expect(w.every((x) => /[zq]/.test(x))).toBe(true)
    expect(drillPreview([])).toEqual([])
  })
})

describe('regression & prediction', () => {
  it('recovers slope and intercept exactly on a line', () => {
    const r = linearRegression([10, 12, 14, 16, 18, 20])!
    expect(r.slope).toBeCloseTo(2)
    expect(r.intercept).toBeCloseTo(10)
    expect(r.r2).toBeCloseTo(1)
    expect(forecast(r).point).toBeCloseTo(22)
  })
  it('needs at least three points, five to call a trend', () => {
    expect(linearRegression([1, 2])).toBeNull()
    expect(trendOf([10, 20, 30, 40]).direction).toBe('unclear')
    expect(trendOf([10, 20, 30, 40]).confidence).toBe('insufficient')
  })
  it('calls a clear climb improving, a clear fall declining, noise flat', () => {
    const noise = (i: number) => ((i * 37) % 7) - 3
    expect(trendOf(Array.from({ length: 20 }, (_, i) => 30 + i * 1.5 + noise(i) * 0.4)).direction).toBe('improving')
    expect(trendOf(Array.from({ length: 20 }, (_, i) => 60 - i * 1.5 + noise(i) * 0.4)).direction).toBe('declining')
    expect(['flat', 'unclear']).toContain(trendOf(Array.from({ length: 20 }, (_, i) => 50 + noise(i) * 3)).direction)
  })
  it('prediction interval widens with noise and contains the point estimate', () => {
    const tight = forecast(linearRegression([10, 11, 12, 13, 14, 15, 16, 17])!)
    const loose = forecast(linearRegression([10, 18, 11, 19, 12, 20, 13, 21])!)
    expect(loose.high - loose.low).toBeGreaterThan(tight.high - tight.low)
    expect(loose.low).toBeLessThan(loose.point)
    expect(loose.high).toBeGreaterThan(loose.point)
  })
  it('pearson is ±1 on perfectly (anti)correlated data', () => {
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1)
    expect(pearson([1, 2, 3, 4], [8, 6, 4, 2])).toBeCloseTo(-1)
  })
  it('predict() withholds a forecast with too little data and flags a speed/accuracy trade-off', () => {
    const few = [fakeSession({ startedAt: 1 }), fakeSession({ startedAt: 2 })]
    expect(predict(few).nextWpm).toBeNull()
    const trade = Array.from({ length: 12 }, (_, i) => fakeSession({ startedAt: i * DAY, wpm: 30 + i * 4, accuracy: 99 - i * 1.5 }))
    const p = predict(trade)
    expect(p.accuracyDropsWithSpeed).toBe(true)
    expect(p.speedAccuracyCorr).toBeLessThan(-0.3)
    expect(p.nextWpm!.point).toBeGreaterThan(70)
    expect(p.nextWpm!.confidence).toBe('moderate')
  })
  it('mode normalisation stops a slow mode masquerading as a decline', () => {
    const ss = [
      fakeSession({ mode: 'neural-rush', wpm: 60 }),
      fakeSession({ mode: 'code-breaker', wpm: 20 }),
      fakeSession({ mode: 'neural-rush', wpm: 62 }),
      fakeSession({ mode: 'code-breaker', wpm: 22 }),
    ]
    const adj = normalizeByMode(ss, (s) => s.wpm)
    expect(Math.abs(adj[0] - adj[1])).toBeLessThan(1)
  })
})

describe('Typing DNA', () => {
  it('is honest about missing data', () => {
    const d = computeDNA([])
    expect(d.axes.every((a) => a.score === null)).toBe(true)
    expect(d.archetype.name).toBe('Unwritten Genome')
    expect(d.signature).toBe('··'.repeat(6))
  })
  it('measures speed/precision from sessions and leaves reaction/pressure unmeasured when no data', () => {
    const d = computeDNA(Array.from({ length: 5 }, (_, i) => scriptedSession({ startedAt: i * DAY })))
    const get = (k: string) => d.axes.find((a) => a.key === k)!.score
    expect(get('speed')).toBeGreaterThan(50)
    expect(get('precision')).toBe(100)
    expect(get('reaction')).toBeNull()
    expect(get('pressure')).toBeNull()
  })
  it('compares pressure vs calm modes when both exist', () => {
    const calm = Array.from({ length: 3 }, (_, i) => fakeSession({ mode: 'neural-rush', pressure: false, wpm: 60, accuracy: 96, startedAt: i }))
    const hot = Array.from({ length: 3 }, (_, i) => fakeSession({ mode: 'word-invasion', pressure: true, wpm: 60, accuracy: 96, startedAt: 10 + i }))
    const d = computeDNA([...calm, ...hot])
    expect(d.pressure).not.toBeNull()
    expect(d.axes.find((a) => a.key === 'pressure')!.score).toBeGreaterThan(70)
  })
  it('gives different players different signatures', () => {
    const fast = computeDNA(Array.from({ length: 4 }, (_, i) => scriptedSession({ gap: 100, startedAt: i })))
    const slow = computeDNA(Array.from({ length: 4 }, (_, i) => scriptedSession({ gap: 400, startedAt: i })))
    expect(fast.signature).not.toBe(slow.signature)
    expect(signatureOf(fast.axes)).toHaveLength(12)
  })
})

describe('typing coach', () => {
  const history = (wpm: number, acc: number, n = 4) => Array.from({ length: n }, (_, i) => fakeSession({ startedAt: i * DAY, wpm, accuracy: acc }))
  it('reports a speed gain bought with lost accuracy, citing both numbers', () => {
    const latest = fakeSession({ startedAt: 10 * DAY, wpm: 56, accuracy: 90 })
    const tips = coach(latest, history(50, 95))
    const warn = tips.find((t) => t.tone === 'warn')!
    expect(warn).toBeDefined()
    expect(warn.text).toMatch(/speed increased by 12%/)
    expect(warn.text).toMatch(/accuracy dropped by 5\.0%/)
  })
  it('celebrates a speed gain with steady accuracy', () => {
    const tips = coach(fakeSession({ startedAt: 10 * DAY, wpm: 60, accuracy: 95 }), history(50, 95))
    expect(tips.some((t) => t.tone === 'win' && /Speed up 20%/.test(t.text))).toBe(true)
  })
  it('calls out a new personal best', () => {
    const tips = coach(fakeSession({ mode: 'neural-rush', startedAt: 10 * DAY, wpm: 80, accuracy: 96, chars: 100 }), history(50, 95))
    expect(tips.some((t) => /personal best/.test(t.text))).toBe(true)
  })
  it('flags slowing reactions when accuracy is strong', () => {
    const prev = Array.from({ length: 4 }, (_, i) => fakeSession({ startedAt: i * DAY, wpm: 50, accuracy: 96, reactionMs: 500 }))
    const tips = coach(fakeSession({ startedAt: 10 * DAY, wpm: 50, accuracy: 97, reactionMs: 640 }), prev)
    expect(tips.some((t) => /reaction time is slowing/.test(t.text))).toBe(true)
  })
  it('says so when there is no history instead of inventing trends', () => {
    const tips = coach(fakeSession({ startedAt: 1 }), [])
    expect(tips.some((t) => /First session/.test(t.text))).toBe(true)
  })
  it('never returns more than five tips, highest priority first', () => {
    const tips = coach(fakeSession({ startedAt: 10 * DAY, wpm: 80, accuracy: 99, chars: 100 }), history(50, 95))
    expect(tips.length).toBeLessThanOrEqual(5)
    expect(tips.map((t) => t.priority)).toEqual([...tips.map((t) => t.priority)].sort((a, b) => b - a))
  })
})

describe('analytics helpers', () => {
  const ss = [
    fakeSession({ mode: 'neural-rush', wpm: 40, accuracy: 90, startedAt: Date.UTC(2026, 0, 1, 10), chars: 100 }),
    fakeSession({ mode: 'neural-rush', wpm: 60, accuracy: 96, startedAt: Date.UTC(2026, 0, 1, 12), chars: 200 }),
    fakeSession({ mode: 'blindfold', wpm: 30, accuracy: 85, startedAt: Date.UTC(2026, 0, 3, 12), chars: 50 }),
  ]
  it('builds progression in chronological order, filterable by mode', () => {
    expect(progression(ss).map((p) => p.n)).toEqual([1, 2, 3])
    expect(progression(ss, 'neural-rush')).toHaveLength(2)
  })
  it('summarises per mode and in total', () => {
    const cmp = modeComparison(ss)
    expect(cmp.find((m) => m.mode === 'neural-rush')).toMatchObject({ runs: 2, avgWpm: 50, bestWpm: 60 })
    expect(cmp.some((m) => m.mode === 'precision')).toBe(false)
    expect(totals(ss).sessions).toBe(3)
    expect(totals(ss).bestWpm).toBe(60)
  })
  it('groups activity by local day and shades relative to the busiest day', () => {
    expect(activityByDay(ss).size).toBeGreaterThanOrEqual(2)
    expect(heatLevel(0, 100)).toBe(0)
    expect(heatLevel(100, 100)).toBe(4)
    expect(heatLevel(10, 100)).toBe(1)
  })
  it('keyboard error map shrinks rare keys toward the mean', () => {
    const one = scriptedSession({ target: 'a', typed: 'b' })
    const many = scriptedSession({ target: 'e'.repeat(60), typed: 'e'.repeat(60) })
    const m = keyboardErrorMap([one, many])
    expect(m.get('a')!.rate).toBeLessThan(0.5) // 1/1 raw, shrunk
    expect(m.get('e')!.rate).toBeLessThan(0.05)
  })
})
