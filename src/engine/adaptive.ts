import { clamp, mean } from '../lib/rng'
import type { SessionRecord } from './types'

/**
 * Adaptive difficulty — a transparent, explainable model.
 *
 *  1. SESSION RATING (0–100). A weighted sum of normalised factors. Weights are re-normalised
 *     over whichever factors are available, so nothing is silently assumed.
 *  2. LIVE ADJUSTMENT. During play, an Elo-style update nudges the level after every word:
 *       level += K × (outcome − flowThreshold)
 *     `outcome` blends cleanliness and speed relative to what the current level expects, so the
 *     level settles where the player succeeds ~72% of the time — the "flow channel".
 */

export interface PerfSample {
  wpm: number
  accuracy: number // 0–100
  /** mistakes per 100 keystrokes */
  errorRate: number
  /** par time / actual time (≥1 means faster than par); optional */
  completionRatio?: number
  /** trailing exponential average of earlier session ratings; optional */
  history?: number
}

export interface Factor {
  key: 'speed' | 'accuracy' | 'errors' | 'completion' | 'history'
  label: string
  /** human-readable raw value */
  value: string
  /** 0–1 */
  score: number
  weight: number
  /** share of the final rating, 0–100 */
  contribution: number
}

export interface Rating {
  rating: number
  factors: Factor[]
}

const WEIGHTS = { speed: 0.3, accuracy: 0.3, errors: 0.15, completion: 0.1, history: 0.15 } as const

export function rateSession(s: PerfSample): Rating {
  const raw: Omit<Factor, 'contribution' | 'weight'>[] = [
    { key: 'speed', label: 'Recent WPM', value: `${s.wpm.toFixed(0)} wpm`, score: clamp((s.wpm - 10) / 90, 0, 1) },
    {
      key: 'accuracy',
      label: 'Accuracy',
      value: `${s.accuracy.toFixed(1)}%`,
      score: clamp((s.accuracy - 75) / 25, 0, 1),
    },
    {
      key: 'errors',
      label: 'Error rate',
      value: `${s.errorRate.toFixed(1)} / 100 keys`,
      score: 1 - clamp(s.errorRate / 15, 0, 1),
    },
  ]
  if (s.completionRatio !== undefined) {
    raw.push({
      key: 'completion',
      label: 'Completion time',
      value: `${(s.completionRatio * 100).toFixed(0)}% of par`,
      score: clamp(s.completionRatio / 1.25, 0, 1),
    })
  }
  if (s.history !== undefined) {
    raw.push({ key: 'history', label: 'Historical form', value: `${s.history.toFixed(0)} / 100`, score: clamp(s.history / 100, 0, 1) })
  }
  const totalW = raw.reduce((a, f) => a + WEIGHTS[f.key], 0)
  const factors: Factor[] = raw.map((f) => ({
    ...f,
    weight: WEIGHTS[f.key] / totalW,
    contribution: (f.score * WEIGHTS[f.key]) / totalW * 100,
  }))
  const rating = clamp(factors.reduce((a, f) => a + f.contribution, 0), 0, 100)
  return { rating, factors }
}

/** Rate a stored session (no history term — that is blended separately). */
export function ratingOfSession(s: SessionRecord): number {
  const errorRate = s.chars ? (s.errors / s.chars) * 100 : 0
  return rateSession({ wpm: s.wpm, accuracy: s.accuracy, errorRate }).rating
}

/**
 * Recency-weighted average of session ratings: each step back in time multiplies the weight by
 * `decay`, so the newest session always counts most (weight 1, then 0.7, 0.49, …).
 */
export function historicalForm(sessions: readonly SessionRecord[], decay = 0.7): number | undefined {
  if (!sessions.length) return undefined
  const ordered = [...sessions].sort((a, b) => a.startedAt - b.startedAt)
  let num = 0
  let den = 0
  for (let i = 0; i < ordered.length; i++) {
    const w = Math.pow(decay, ordered.length - 1 - i)
    num += w * ratingOfSession(ordered[i])
    den += w
  }
  return num / den
}

export interface StartRecommendation {
  level: number
  basedOn: number
  explanation: string
  rating?: Rating
}

/**
 * Where should the next run start? Blend long-run form with the last few sessions,
 * then place the player slightly above their rating so there is room to grow.
 */
export function recommendStartLevel(sessions: readonly SessionRecord[]): StartRecommendation {
  if (!sessions.length) {
    return { level: 22, basedOn: 0, explanation: 'No history yet — starting at a gentle level while the engine calibrates.' }
  }
  const recent = [...sessions].sort((a, b) => b.startedAt - a.startedAt).slice(0, 5)
  const hist = historicalForm(sessions)
  const last = recent[0]
  const recentMean = mean(recent.map((r) => ratingOfSession(r)))
  const rating = rateSession({
    wpm: mean(recent.map((r) => r.wpm)),
    accuracy: mean(recent.map((r) => r.accuracy)),
    errorRate: mean(recent.map((r) => (r.chars ? (r.errors / r.chars) * 100 : 0))),
    history: hist,
  })
  const blended = 0.6 * rating.rating + 0.4 * recentMean
  // Struggling last run (accuracy < 85%) eases off; a clean run pushes a little harder.
  const nudge = last.accuracy < 85 ? -6 : last.accuracy > 96 ? 4 : 0
  const level = clamp(Math.round(blended * 0.95 + 4 + nudge), 8, 92)
  const n = recent.length
  return {
    level,
    basedOn: n,
    rating,
    explanation: `Level ${level} from your last ${n} session${n > 1 ? 's' : ''}: ${blended.toFixed(0)}/100 rating${
      nudge ? (nudge < 0 ? ', eased by a rough last run' : ', pushed by a clean last run') : ''
    }.`,
  }
}

/** Characters-per-second the level "expects" a typist to sustain. Level 50 ≈ 57 WPM. */
export function expectedCps(level: number): number {
  return 1.2 + clamp(level, 0, 100) * 0.068
}

export interface LiveEvent {
  /** typed exactly right */
  correct: boolean
  /** no wrong keystroke at any point (even corrected) */
  clean: boolean
  ms: number
  len: number
}

export class LiveAdaptive {
  level: number
  lastDelta = 0
  lastOutcome = 0
  private readonly k: number
  private readonly flow: number
  readonly history: number[] = []

  constructor(start: number, opts: { k?: number; flow?: number } = {}) {
    this.level = clamp(start, 0, 100)
    this.k = opts.k ?? 4.5
    this.flow = opts.flow ?? 0.72
  }

  /** Update and return the new level. */
  record(e: LiveEvent): number {
    const expectedMs = (e.len / expectedCps(this.level)) * 1000
    const speedRatio = e.ms > 0 ? expectedMs / e.ms : 1
    const base = !e.correct ? 0 : e.clean ? 1 : 0.7
    const outcome = base * (Math.min(speedRatio, 1.25) / 1.25)
    this.lastOutcome = outcome
    this.lastDelta = this.k * (outcome - this.flow)
    this.level = clamp(this.level + this.lastDelta, 0, 100)
    this.history.push(this.level)
    return this.level
  }

  explain(): string {
    const dir = this.lastDelta > 0.05 ? 'raised' : this.lastDelta < -0.05 ? 'lowered' : 'held'
    return `Outcome ${(this.lastOutcome * 100).toFixed(0)}% vs ${(this.flow * 100).toFixed(0)}% flow target → difficulty ${dir} (${this.lastDelta >= 0 ? '+' : ''}${this.lastDelta.toFixed(1)}).`
  }
}
