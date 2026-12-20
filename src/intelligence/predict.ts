import { clamp, mean } from '../lib/rng'
import type { ModeId, SessionRecord } from '../engine/types'

/**
 * Predictive analytics — ordinary least squares on the session index.
 *
 * Everything here is a *statistical estimate*: a straight-line fit with an 80% prediction
 * interval. It is not a promise. The UI surfaces `confidence` so a 4-session "trend" is never
 * presented like a 60-session one.
 */

export interface Regression {
  n: number
  slope: number
  intercept: number
  r2: number
  /** residual standard deviation */
  se: number
  tStat: number
  xMean: number
  sxx: number
}

export function linearRegression(ys: readonly number[]): Regression | null {
  const n = ys.length
  if (n < 3) return null
  const xs = ys.map((_, i) => i)
  const xMean = mean(xs)
  const yMean = mean(ys)
  let sxx = 0
  let sxy = 0
  let syy = 0
  for (let i = 0; i < n; i++) {
    sxx += (xs[i] - xMean) ** 2
    sxy += (xs[i] - xMean) * (ys[i] - yMean)
    syy += (ys[i] - yMean) ** 2
  }
  const slope = sxy / sxx
  const intercept = yMean - slope * xMean
  let sse = 0
  for (let i = 0; i < n; i++) sse += (ys[i] - (intercept + slope * xs[i])) ** 2
  const se = Math.sqrt(sse / (n - 2))
  const seSlope = se / Math.sqrt(sxx)
  const r2 = syy === 0 ? 0 : clamp(1 - sse / syy, 0, 1)
  return { n, slope, intercept, r2, se, tStat: seSlope > 0 ? slope / seSlope : slope === 0 ? 0 : Infinity * Math.sign(slope), xMean, sxx }
}

export function pearson(xs: readonly number[], ys: readonly number[]): number {
  const n = Math.min(xs.length, ys.length)
  if (n < 3) return 0
  const mx = mean(xs.slice(0, n))
  const my = mean(ys.slice(0, n))
  let sxy = 0
  let sxx = 0
  let syy = 0
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my)
    sxx += (xs[i] - mx) ** 2
    syy += (ys[i] - my) ** 2
  }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0
}

/** two-sided 80% critical value of Student's t (rough table; good enough for an interval). */
function t80(df: number): number {
  const table: [number, number][] = [[1, 3.08], [2, 1.89], [3, 1.64], [4, 1.53], [5, 1.48], [7, 1.41], [10, 1.37], [15, 1.34], [30, 1.31], [1000, 1.28]]
  for (const [d, v] of table) if (df <= d) return v
  return 1.28
}

export interface Forecast {
  point: number
  low: number
  high: number
}

/** Predict the value `ahead` sessions after the last one. */
export function forecast(reg: Regression, ahead = 1): Forecast {
  const x = reg.n - 1 + ahead
  const point = reg.intercept + reg.slope * x
  const margin = t80(reg.n - 2) * reg.se * Math.sqrt(1 + 1 / reg.n + (x - reg.xMean) ** 2 / reg.sxx)
  return { point, low: point - margin, high: point + margin }
}

export type Confidence = 'insufficient' | 'low' | 'moderate'
export type Direction = 'improving' | 'declining' | 'flat' | 'unclear'

export function confidenceOf(reg: Regression | null): Confidence {
  if (!reg || reg.n < 5) return 'insufficient'
  if (reg.n < 10 || reg.r2 < 0.15) return 'low'
  return 'moderate'
}

export interface TrendInfo {
  direction: Direction
  slopePerSession: number
  /** % change per session relative to the series mean */
  pctPerSession: number
  r2: number
  n: number
  confidence: Confidence
}

export function trendOf(ys: readonly number[], minAbsSlope = 0): TrendInfo {
  const reg = linearRegression(ys)
  const confidence = confidenceOf(reg)
  if (!reg || reg.n < 5) {
    return { direction: 'unclear', slopePerSession: reg?.slope ?? 0, pctPerSession: 0, r2: reg?.r2 ?? 0, n: ys.length, confidence }
  }
  const m = mean(ys) || 1
  const significant = Math.abs(reg.tStat) >= 2 && Math.abs(reg.slope) > minAbsSlope
  const direction: Direction = !significant ? (Math.abs(reg.tStat) < 1 ? 'flat' : 'unclear') : reg.slope > 0 ? 'improving' : 'declining'
  return { direction, slopePerSession: reg.slope, pctPerSession: (reg.slope / m) * 100, r2: reg.r2, n: reg.n, confidence }
}

/** Remove per-mode baseline differences so Code Breaker sessions don't drag a Neural Rush trend. */
export function normalizeByMode(sessions: readonly SessionRecord[], pick: (s: SessionRecord) => number): number[] {
  const byMode = new Map<ModeId, number[]>()
  for (const s of sessions) byMode.set(s.mode, [...(byMode.get(s.mode) ?? []), pick(s)])
  if (byMode.size <= 1) return sessions.map(pick)
  const overall = mean(sessions.map(pick))
  const modeMean = new Map([...byMode].map(([m, v]) => [m, mean(v)] as const))
  return sessions.map((s) => pick(s) - (modeMean.get(s.mode) ?? 0) + overall)
}

export interface PredictionReport {
  sessionsUsed: number
  wpm: TrendInfo
  accuracy: TrendInfo
  nextWpm: (Forecast & { confidence: Confidence }) | null
  nextAccuracy: (Forecast & { confidence: Confidence }) | null
  /** Pearson r between WPM and accuracy over sessions; negative = speed costs accuracy */
  speedAccuracyCorr: number
  accuracyDropsWithSpeed: boolean
  /** regression line over the series, for chart overlay */
  wpmFit: number[]
}

export function predict(sessions: readonly SessionRecord[], window = 40): PredictionReport {
  const ordered = [...sessions].sort((a, b) => a.startedAt - b.startedAt).slice(-window)
  const wpms = normalizeByMode(ordered, (s) => s.wpm)
  const accs = normalizeByMode(ordered, (s) => s.accuracy)
  const wReg = linearRegression(wpms)
  const aReg = linearRegression(accs)
  const corr = pearson(
    ordered.map((s) => s.wpm),
    ordered.map((s) => s.accuracy),
  )
  // Within-mode check as well, so "faster modes are sloppier" doesn't masquerade as a trade-off.
  const wDetrended = normalizeByMode(ordered, (s) => s.wpm)
  const aDetrended = normalizeByMode(ordered, (s) => s.accuracy)
  const adjCorr = pearson(wDetrended, aDetrended)
  const cap = (f: Forecast, c: Confidence, hi: number) => ({ point: clamp(f.point, 0, hi), low: clamp(f.low, 0, hi), high: clamp(f.high, 0, hi), confidence: c })
  return {
    sessionsUsed: ordered.length,
    wpm: trendOf(wpms, 0.15),
    accuracy: trendOf(accs, 0.05),
    nextWpm: wReg && wReg.n >= 5 ? cap(forecast(wReg), confidenceOf(wReg), 300) : null,
    nextAccuracy: aReg && aReg.n >= 5 ? cap(forecast(aReg), confidenceOf(aReg), 100) : null,
    speedAccuracyCorr: adjCorr || corr,
    accuracyDropsWithSpeed: ordered.length >= 6 && adjCorr < -0.3,
    wpmFit: wReg ? wpms.map((_, i) => wReg.intercept + wReg.slope * i) : [],
  }
}
