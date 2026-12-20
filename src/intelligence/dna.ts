import { clamp, mean } from '../lib/rng'
import type { SessionRecord } from '../engine/types'
import { predict, type PredictionReport } from './predict'

/**
 * Personal Typing DNA: six measured axes (0–100) plus a rule-based archetype.
 * Every axis is derived from recorded keystrokes — nothing is assumed. An axis with no data
 * is `null` and rendered as "not measured yet" rather than a made-up number.
 */

export type AxisKey = 'speed' | 'precision' | 'consistency' | 'rhythm' | 'reaction' | 'pressure'

export interface Axis {
  key: AxisKey
  label: string
  /** 0–100, or null if not enough data */
  score: number | null
  raw: string
  hint: string
}

export interface TypingDNA {
  sessions: number
  avgWpm: number
  bestWpm: number
  accuracy: number
  consistency: number
  errorFrequency: number
  reactionMs: number | null
  rhythmCv: number | null
  rhythmLabel: string
  pressure: { calmWpm: number; pressureWpm: number; calmAcc: number; pressureAcc: number } | null
  axes: Axis[]
  archetype: { name: string; blurb: string }
  /** 12-base signature quantised from the axes */
  signature: string
  prediction: PredictionReport
  weakestAxis: Axis | null
}

const weighted = (ss: readonly SessionRecord[], f: (s: SessionRecord) => number) => {
  const w = ss.reduce((a, s) => a + Math.max(1, s.chars), 0)
  return w ? ss.reduce((a, s) => a + f(s) * Math.max(1, s.chars), 0) / w : 0
}

export function computeDNA(all: readonly SessionRecord[]): TypingDNA {
  const sessions = [...all].sort((a, b) => a.startedAt - b.startedAt)
  const recent = sessions.slice(-25)
  const n = sessions.length
  const prediction = predict(sessions)

  const avgWpm = mean(recent.map((s) => s.wpm))
  const accuracy = weighted(recent, (s) => s.accuracy)
  const cons = mean(recent.map((s) => s.consistency))
  const chars = recent.reduce((a, s) => a + s.chars, 0)
  const errs = recent.reduce((a, s) => a + s.errors, 0)
  const errorFrequency = chars ? (errs / chars) * 100 : 0

  const reactions = recent.filter((s) => s.reactionMs !== null).map((s) => s.reactionMs as number)
  const reactionMs = reactions.length ? mean(reactions) : null

  const cvs = recent.filter((s) => s.ikiMean > 0).map((s) => s.ikiStd / s.ikiMean)
  const rhythmCv = cvs.length ? mean(cvs) : null
  const rhythmLabel = rhythmCv === null ? 'unmeasured' : rhythmCv < 0.45 ? 'metronomic' : rhythmCv < 0.7 ? 'steady' : rhythmCv < 0.95 ? 'bursty' : 'erratic'

  const calm = recent.filter((s) => !s.pressure)
  const hot = recent.filter((s) => s.pressure)
  const pressure =
    calm.length && hot.length
      ? { calmWpm: mean(calm.map((s) => s.wpm)), pressureWpm: mean(hot.map((s) => s.wpm)), calmAcc: mean(calm.map((s) => s.accuracy)), pressureAcc: mean(hot.map((s) => s.accuracy)) }
      : null

  const hasData = n > 0
  const axes: Axis[] = [
    {
      key: 'speed',
      label: 'Speed',
      score: hasData ? clamp((avgWpm / 100) * 100, 0, 100) : null,
      raw: hasData ? `${avgWpm.toFixed(0)} WPM avg` : '—',
      hint: '100 WPM = full marks',
    },
    {
      key: 'precision',
      label: 'Precision',
      score: hasData ? clamp(((accuracy - 80) / 20) * 100, 0, 100) : null,
      raw: hasData ? `${accuracy.toFixed(1)}% accurate` : '—',
      hint: '100% accuracy = full marks, 80% = zero',
    },
    {
      key: 'consistency',
      label: 'Consistency',
      score: hasData ? clamp(cons, 0, 100) : null,
      raw: hasData ? `${cons.toFixed(0)}% steady` : '—',
      hint: 'How little your speed fluctuates',
    },
    {
      key: 'rhythm',
      label: 'Rhythm',
      score: rhythmCv === null ? null : clamp((1 - rhythmCv / 1.1) * 100, 0, 100),
      raw: rhythmCv === null ? '—' : `${rhythmLabel} (CV ${rhythmCv.toFixed(2)})`,
      hint: 'Evenness of the gap between keystrokes',
    },
    {
      key: 'reaction',
      label: 'Reaction',
      score: reactionMs === null ? null : clamp(((1500 - reactionMs) / 1150) * 100, 0, 100),
      raw: reactionMs === null ? '—' : `${reactionMs.toFixed(0)} ms to first key`,
      hint: 'Time from a word appearing to your first key',
    },
    {
      key: 'pressure',
      label: 'Under pressure',
      score: pressure
        ? clamp((((pressure.pressureWpm / Math.max(1, pressure.calmWpm)) * 0.5 + (pressure.pressureAcc / Math.max(1, pressure.calmAcc)) * 0.5 - 0.7) / 0.35) * 100, 0, 100)
        : null,
      raw: pressure ? `${((pressure.pressureWpm / Math.max(1, pressure.calmWpm)) * 100).toFixed(0)}% of calm speed` : 'needs Time Collapse / Word Invasion + a calm mode',
      hint: 'Speed & accuracy in countdown modes vs calm modes',
    },
  ]

  const measured = axes.filter((a) => a.score !== null)
  const weakestAxis = measured.length >= 3 ? measured.reduce((lo, a) => ((a.score as number) < (lo.score as number) ? a : lo)) : null

  return {
    sessions: n,
    avgWpm,
    bestWpm: sessions.reduce((m, s) => Math.max(m, s.wpm), 0),
    accuracy,
    consistency: cons,
    errorFrequency,
    reactionMs,
    rhythmCv,
    rhythmLabel,
    pressure,
    axes,
    archetype: archetypeOf(n, axes),
    signature: signatureOf(axes),
    prediction,
    weakestAxis,
  }
}

const get = (axes: Axis[], k: AxisKey) => axes.find((a) => a.key === k)?.score ?? null

function archetypeOf(n: number, axes: Axis[]): { name: string; blurb: string } {
  if (n < 3) return { name: 'Unwritten Genome', blurb: 'Play at least three sessions and your profile will begin to form.' }
  const sp = get(axes, 'speed') ?? 0
  const pr = get(axes, 'precision') ?? 0
  const co = get(axes, 'consistency') ?? 0
  const rh = get(axes, 'rhythm')
  const re = get(axes, 'reaction')
  const pu = get(axes, 'pressure')
  if (sp >= 60 && pr < 55) return { name: 'Sprinter', blurb: 'Blazing hands, loose aim. Slow your fastest bursts by 10% and your net speed will rise.' }
  if (pr >= 75 && sp < 50) return { name: 'Surgeon', blurb: 'Clean, deliberate typing. You have the accuracy — now lean into speed.' }
  if (pu !== null && pu >= 75 && sp >= 40) return { name: 'Clutch Specialist', blurb: 'You get sharper when the clock tightens. Pressure is your friend.' }
  if (re !== null && re >= 75) return { name: 'Reflex Hunter', blurb: 'Lightning from stimulus to first key. Keep the rest of your rhythm matching it.' }
  if (rh !== null && rh >= 70 && co >= 65) return { name: 'Metronome', blurb: 'Even, repeatable cadence. Consistency like this scales well with practice.' }
  if (sp >= 55 && pr >= 65 && co >= 55) return { name: 'Balanced Architect', blurb: 'Fast, accurate and steady — a well-rounded profile.' }
  return { name: 'Rising Signal', blurb: 'Your profile is still taking shape — every session sharpens it.' }
}

/** 6 axes × 2 bases = 12-letter signature (A=0–24, C=25–49, G=50–74, T=75–100; unmeasured = “·”). */
export function signatureOf(axes: Axis[]): string {
  const base = (v: number) => (v < 25 ? 'A' : v < 50 ? 'C' : v < 75 ? 'G' : 'T')
  return axes
    .map((a) => {
      if (a.score === null) return '··'
      const hi = base(a.score)
      const lo = base((a.score % 25) * 4)
      return hi + lo
    })
    .join('')
}
