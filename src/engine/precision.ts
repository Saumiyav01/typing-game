import { clamp } from '../lib/rng'
import type { Stroke } from './types'

export interface PrecisionScore {
  score: number
  accuracy: number
  /** penalty points subtracted */
  penalty: number
  /** characters that were missed more than once, with the number of misses */
  repeated: { char: string; misses: number }[]
  grade: 'S' | 'A' | 'B' | 'C' | 'D'
  /** uncorrected errors still in the final text */
  uncorrected: number
}

/**
 * Precision Protocol scoring. Accuracy is cubed so 98% is worth far more than 94%.
 * Each miss costs points; missing the *same* character again costs 1.5× more than the previous
 * miss of it (repeat offenders are punished), and every error left uncorrected costs extra.
 */
export function scorePrecision(strokes: readonly Stroke[], uncorrected: number): PrecisionScore {
  const total = strokes.length
  const correct = strokes.filter((s) => s.ok).length
  const acc = total ? correct / total : 1
  const missesByChar = new Map<string, number>()
  let penalty = 0
  for (const s of strokes) {
    if (s.ok) continue
    const key = s.expected.toLowerCase()
    const n = missesByChar.get(key) ?? 0
    penalty += 12 * Math.pow(1.5, n)
    missesByChar.set(key, n + 1)
  }
  penalty += uncorrected * 25
  const base = 1000 * Math.pow(acc, 3) * Math.min(1, total / 60)
  const score = Math.max(0, Math.round(base - penalty))
  const repeated = [...missesByChar.entries()]
    .filter(([, n]) => n > 1)
    .map(([char, misses]) => ({ char, misses }))
    .sort((a, b) => b.misses - a.misses)
  const pct = acc * 100
  const grade = pct >= 99 && uncorrected === 0 ? 'S' : pct >= 96 ? 'A' : pct >= 92 ? 'B' : pct >= 85 ? 'C' : 'D'
  return { score, accuracy: pct, penalty: Math.round(penalty), repeated, grade, uncorrected }
}

/** Live HUD value: accuracy minus a small penalty for the current error streak. */
export function livePrecision(correct: number, total: number): number {
  return clamp(total ? (correct / total) * 100 : 100, 0, 100)
}
