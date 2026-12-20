import { clamp, mean, stddev } from '../lib/rng'
import { charCategory } from './chars'
import type { CharCategory, KeyStat, Stroke } from './types'

/** Standard typing convention: one "word" = 5 characters. */
export function wpm(chars: number, ms: number): number {
  if (ms <= 0 || chars <= 0) return 0
  return chars / 5 / (ms / 60000)
}

/** Percentage of forward keystrokes that were correct. An empty run counts as 100. */
export function accuracy(correct: number, total: number): number {
  if (total <= 0) return 100
  return (correct / total) * 100
}

/**
 * Smoothed per-second WPM. Each point is the net WPM over the trailing `window` seconds,
 * which keeps the curve readable without hiding real bursts.
 */
export function wpmSeries(strokes: readonly Stroke[], durationMs: number, window = 5): number[] {
  const seconds = Math.max(1, Math.ceil(durationMs / 1000))
  const perSec = new Array<number>(seconds).fill(0)
  for (const s of strokes) {
    if (!s.ok) continue
    const idx = Math.min(seconds - 1, Math.max(0, Math.floor(s.t / 1000)))
    perSec[idx]++
  }
  const out: number[] = []
  for (let i = 0; i < seconds; i++) {
    const from = Math.max(0, i - window + 1)
    let sum = 0
    for (let j = from; j <= i; j++) sum += perSec[j]
    const span = i - from + 1
    out.push((sum / 5) * (60 / span))
  }
  return out
}

/** Inter-key intervals, ignoring thinking pauses longer than `pauseMs`. */
export function interKeyIntervals(strokes: readonly Stroke[], pauseMs = 2000): number[] {
  const out: number[] = []
  for (let i = 1; i < strokes.length; i++) {
    const d = strokes[i].t - strokes[i - 1].t
    if (d > 0 && d < pauseMs) out.push(d)
  }
  return out
}

/**
 * Consistency 0–100 = 100 × (1 − coefficient of variation of the speed signal).
 * Uses the per-second WPM curve when there are enough samples, otherwise inter-key intervals.
 */
export function consistency(series: readonly number[], intervals: readonly number[]): number {
  let cv: number
  const body = series.slice(Math.min(2, Math.max(0, series.length - 4))) // drop warm-up seconds
  if (body.length >= 4 && mean(body) > 0) {
    cv = stddev(body) / mean(body)
  } else if (intervals.length >= 5 && mean(intervals) > 0) {
    cv = stddev(intervals) / mean(intervals) / 1.6
  } else {
    return 0
  }
  return clamp(100 * (1 - cv), 0, 100)
}

export interface StrokeAggregate {
  keyStats: Record<string, KeyStat>
  confusions: Record<string, number>
  bigrams: Record<string, { n: number; miss: number }>
  catStats: Record<CharCategory, { n: number; miss: number }>
  wordMisses: Record<string, number>
}

const emptyCats = (): Record<CharCategory, { n: number; miss: number }> => ({
  letter: { n: 0, miss: 0 },
  upper: { n: 0, miss: 0 },
  digit: { n: 0, miss: 0 },
  punct: { n: 0, miss: 0 },
  symbol: { n: 0, miss: 0 },
  space: { n: 0, miss: 0 },
})

/** Boil raw strokes down to the compact per-session statistics the intelligence engine needs. */
export function aggregateStrokes(
  strokes: readonly Stroke[],
  wordMisses: Record<string, number> = {},
): StrokeAggregate {
  const keyStats: Record<string, KeyStat> = {}
  const confusions: Record<string, number> = {}
  const bigrams: Record<string, { n: number; miss: number }> = {}
  const catStats = emptyCats()
  for (let i = 0; i < strokes.length; i++) {
    const s = strokes[i]
    if (!s.expected) continue // stray extra keystroke with no target — counted in accuracy only
    const key = s.expected.length === 1 ? s.expected.toLowerCase() : s.expected
    const ks = (keyStats[key] ??= { n: 0, miss: 0, ms: 0 })
    ks.n++
    if (!s.ok) ks.miss++
    if (i > 0) {
      const gap = s.t - strokes[i - 1].t
      if (gap > 0 && gap < 2000) ks.ms += gap
    }
    const cat = catStats[charCategory(s.expected)]
    cat.n++
    if (!s.ok) {
      cat.miss++
      const c = `${s.expected}>${s.typed}`
      confusions[c] = (confusions[c] ?? 0) + 1
    }
    if (s.prev) {
      const bk = (s.prev + s.expected).toLowerCase()
      const b = (bigrams[bk] ??= { n: 0, miss: 0 })
      b.n++
      if (!s.ok) b.miss++
    }
  }
  // Keep records compact: drop one-off clean bigrams.
  for (const k of Object.keys(bigrams)) {
    if (bigrams[k].miss === 0 && bigrams[k].n < 2) delete bigrams[k]
  }
  return { keyStats, confusions, bigrams, catStats, wordMisses }
}
