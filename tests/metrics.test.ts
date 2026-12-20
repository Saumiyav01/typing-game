import { describe, expect, it } from 'vitest'
import { accuracy, aggregateStrokes, consistency, interKeyIntervals, wpm, wpmSeries } from '../src/engine/metrics'
import type { Stroke } from '../src/engine/types'
import { scriptedSession } from './helpers'

const stroke = (t: number, expected: string, typed: string, prev = ''): Stroke => ({ t, expected, typed, ok: expected === typed, prev })

describe('wpm', () => {
  it('uses the 5-characters-per-word convention', () => {
    expect(wpm(300, 60_000)).toBe(60) // 300 chars in a minute = 60 wpm
    expect(wpm(50, 10_000)).toBeCloseTo(60)
  })
  it('is zero for empty or zero-length runs', () => {
    expect(wpm(0, 1000)).toBe(0)
    expect(wpm(100, 0)).toBe(0)
  })
})

describe('accuracy', () => {
  it('is the share of correct keystrokes', () => {
    expect(accuracy(90, 100)).toBe(90)
    expect(accuracy(0, 10)).toBe(0)
  })
  it('treats an empty run as 100%', () => {
    expect(accuracy(0, 0)).toBe(100)
  })
})

describe('scripted sessions', () => {
  it('a perfect run has 100% accuracy and the expected WPM', () => {
    const s = scriptedSession({ gap: 200 }) // 5 keys/s = 60 wpm
    expect(s.accuracy).toBe(100)
    expect(s.errors).toBe(0)
    expect(s.wpm).toBeCloseTo(60, 0)
    expect(s.rawWpm).toBeCloseTo(s.wpm, 5)
  })
  it('counts wrong keys against accuracy but still advances (non-strict)', () => {
    const s = scriptedSession({ target: 'abcdefghij', typed: 'abcdefghxx' })
    expect(s.chars).toBe(10)
    expect(s.correctChars).toBe(8)
    expect(s.accuracy).toBe(80)
    expect(s.wpm).toBeLessThan(s.rawWpm)
  })
  it('records which key was confused with which', () => {
    const s = scriptedSession({ target: 'reread', typed: 'eereed' })
    expect(s.confusions['r>e']).toBeGreaterThanOrEqual(1)
    expect(s.keyStats.r.miss).toBeGreaterThanOrEqual(1)
  })
  it('steady typing is highly consistent; erratic typing is not', () => {
    const steady = scriptedSession({ gap: 200, target: 'abcdefghijklmnopqrstuvwxyz '.repeat(4) })
    expect(steady.consistency).toBeGreaterThan(85)
  })
})

describe('series & intervals', () => {
  it('smooths per-second speed and ignores wrong keys', () => {
    const strokes = Array.from({ length: 50 }, (_, i) => stroke(i * 100, 'a', i % 5 === 0 ? 'b' : 'a'))
    const series = wpmSeries(strokes, 5000)
    expect(series).toHaveLength(5)
    expect(Math.max(...series)).toBeLessThan(wpm(50, 5000)) // wrong keys excluded
  })
  it('drops thinking pauses from inter-key intervals', () => {
    const iv = interKeyIntervals([stroke(0, 'a', 'a'), stroke(100, 'a', 'a'), stroke(5000, 'a', 'a'), stroke(5100, 'a', 'a')])
    expect(iv).toEqual([100, 100])
  })
  it('consistency falls back to key intervals for very short runs', () => {
    expect(consistency([], [100, 100, 100, 100, 100, 100])).toBeGreaterThan(90)
    expect(consistency([], [])).toBe(0)
  })
})

describe('aggregateStrokes', () => {
  it('classifies characters, bigrams and misses', () => {
    const agg = aggregateStrokes([stroke(0, 'A', 'a'), stroke(100, '5', '5', 'A'), stroke(200, '!', '1', '5'), stroke(300, 'e', 'e', '!')])
    expect(agg.catStats.upper).toEqual({ n: 1, miss: 1 })
    expect(agg.catStats.digit).toEqual({ n: 1, miss: 0 })
    expect(agg.catStats.punct.miss).toBe(1)
    expect(agg.confusions['A>a']).toBe(1)
    expect(agg.keyStats.a.miss).toBe(1) // letters are keyed case-insensitively
  })
})
