import { clamp, mean, stddev } from '../lib/rng'
import { accuracy, aggregateStrokes, consistency, interKeyIntervals, wpm, wpmSeries } from './metrics'
import type { Recorder } from './recorder'
import type { ModeId, SessionRecord } from './types'

export const PRESSURE_MODES: ReadonlySet<ModeId> = new Set<ModeId>(['time-collapse', 'word-invasion'])

export interface RawResult {
  mode: ModeId
  startedAt: number
  durationMs: number
  recorder: Recorder
  score: number
  difficulty: number
  completed: boolean
  meta?: Record<string, number | string>
}

/** Turn a finished run into the immutable record the whole platform learns from. */
export function buildSession(raw: RawResult): SessionRecord {
  const { recorder: rec } = raw
  const strokes = rec.strokes
  const correct = rec.correct
  const total = strokes.length
  const durationMs = Math.max(1, raw.durationMs)
  const series = wpmSeries(strokes, durationMs)
  const ikis = interKeyIntervals(strokes)
  const agg = aggregateStrokes(strokes, rec.wordMisses)
  return {
    id: `${raw.startedAt.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    mode: raw.mode,
    startedAt: raw.startedAt,
    durationMs,
    wpm: round1(wpm(correct, durationMs)),
    rawWpm: round1(wpm(total, durationMs)),
    accuracy: round1(accuracy(correct, total)),
    consistency: round1(consistency(series, ikis)),
    score: Math.round(raw.score),
    chars: total,
    correctChars: correct,
    errors: total - correct,
    corrections: rec.corrections,
    difficulty: round1(clamp(raw.difficulty, 0, 100)),
    completed: raw.completed,
    pressure: PRESSURE_MODES.has(raw.mode),
    reactionMs: rec.reactionMs === null ? null : Math.round(rec.reactionMs),
    ikiMean: round1(mean(ikis)),
    ikiStd: round1(stddev(ikis)),
    wpmSeries: series.map(round1),
    ...agg,
    xp: 0,
    meta: raw.meta ?? {},
  }
}

/** Runs shorter than this are not worth learning from (accidental starts). */
export const MIN_STROKES_TO_RECORD = 8

const round1 = (n: number) => Math.round(n * 10) / 10
