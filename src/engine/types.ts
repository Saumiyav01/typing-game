export type ModeId =
  | 'neural-rush'
  | 'code-breaker'
  | 'time-collapse'
  | 'precision'
  | 'word-invasion'
  | 'blindfold'

export const MODE_IDS: ModeId[] = [
  'neural-rush',
  'code-breaker',
  'time-collapse',
  'precision',
  'word-invasion',
  'blindfold',
]

/** One forward keystroke judged against what the player was supposed to type. */
export interface Stroke {
  /** ms since session start */
  t: number
  expected: string
  typed: string
  ok: boolean
  /** previous expected character in the same word/passage ('' at start) — used for bigram analysis */
  prev: string
}

export type CharCategory = 'letter' | 'upper' | 'digit' | 'punct' | 'symbol' | 'space'
export const CATEGORIES: CharCategory[] = ['letter', 'upper', 'digit', 'punct', 'symbol', 'space']

export interface KeyStat {
  n: number
  miss: number
  /** summed inter-key latency (ms) leading into this key, for slow-key detection */
  ms: number
}

export interface SessionRecord {
  id: string
  mode: ModeId
  startedAt: number
  durationMs: number
  /** net WPM: correct keystrokes / 5 / minutes */
  wpm: number
  /** raw WPM: all forward keystrokes / 5 / minutes */
  rawWpm: number
  /** 0–100 */
  accuracy: number
  /** 0–100 */
  consistency: number
  score: number
  chars: number
  correctChars: number
  errors: number
  corrections: number
  /** end-of-session adaptive difficulty 0–100 */
  difficulty: number
  completed: boolean
  /** timed-survival modes where the clock is the opponent */
  pressure: boolean
  /** mean stimulus→first-key latency in ms, null if the mode has no stimulus */
  reactionMs: number | null
  ikiMean: number
  ikiStd: number
  /** smoothed per-second WPM curve */
  wpmSeries: number[]
  keyStats: Record<string, KeyStat>
  confusions: Record<string, number>
  bigrams: Record<string, { n: number; miss: number }>
  catStats: Record<CharCategory, { n: number; miss: number }>
  wordMisses: Record<string, number>
  xp: number
  meta: Record<string, number | string>
}
