import { clamp } from '../lib/rng'
import type { Stroke } from './types'

/** Classic Levenshtein distance. */
export function editDistance(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (!m) return n
  if (!n) return m
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[n]
}

/** 0–1 similarity between what was shown and what was recalled. */
export function similarity(target: string, typed: string): number {
  const longest = Math.max(target.length, typed.length)
  if (!longest) return 1
  return 1 - editDistance(target, typed) / longest
}

export interface RoundConfig {
  words: number
  displayMs: number
}

/** Round r (0-based) gets longer and flashes for less time. `tier` 0/1/2 = easy/medium/hard. */
export function roundConfig(round: number, tier: number, wordsInSentence: number): RoundConfig {
  const perWord = [650, 520, 410][tier] ?? 520
  const squeeze = Math.pow(0.93, round)
  return { words: wordsInSentence, displayMs: Math.max(1200, Math.round(wordsInSentence * perWord * squeeze)) }
}

/** Memory difficulty multiplier — more words and less time per word is worth more. */
export function memoryDifficulty(words: number, displayMs: number): number {
  const msPerWord = displayMs / Math.max(1, words)
  return clamp(0.6 + words / 12 + (700 - msPerWord) / 900, 0.6, 2.2)
}

export interface RoundScore {
  similarity: number
  completion: number
  difficulty: number
  score: number
}

export function scoreRound(target: string, typed: string, words: number, displayMs: number): RoundScore {
  const sim = similarity(target, typed)
  const completion = clamp(typed.length / target.length, 0, 1)
  const difficulty = memoryDifficulty(words, displayMs)
  const score = Math.round(1000 * (0.7 * sim + 0.3 * Math.min(sim, completion)) * difficulty)
  return { similarity: sim, completion, difficulty, score }
}

/**
 * Align the recalled text against the original (Levenshtein back-trace) so the player's
 * keystrokes can be judged even after an omission. Returns one entry per *typed* character.
 */
export function alignTyped(target: string, typed: string): { expected: string; typed: string; prev: string; typedIndex: number }[] {
  const m = target.length
  const n = typed.length
  const d: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0))
  for (let i = 0; i <= m; i++) d[i][0] = i
  for (let j = 0; j <= n; j++) d[0][j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (target[i - 1] === typed[j - 1] ? 0 : 1))
    }
  }
  const out: { expected: string; typed: string; prev: string; typedIndex: number }[] = []
  let i = m
  let j = n
  while (j > 0) {
    if (i > 0 && d[i][j] === d[i - 1][j - 1] + (target[i - 1] === typed[j - 1] ? 0 : 1)) {
      out.push({ expected: target[i - 1], typed: typed[j - 1], prev: i > 1 ? target[i - 2] : '', typedIndex: j - 1 })
      i--
      j--
    } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) {
      i-- // omitted target char: no keystroke to judge
    } else {
      out.push({ expected: '', typed: typed[j - 1], prev: i > 0 ? target[i - 1] : '', typedIndex: j - 1 }) // extra char
      j--
    }
  }
  return out.reverse()
}

/** Convert the alignment into strokes using the real time each surviving character was typed. */
export function strokesFromAlignment(
  target: string,
  typed: string,
  times: readonly number[],
): Stroke[] {
  return alignTyped(target, typed).map((a) => ({
    t: times[a.typedIndex] ?? 0,
    expected: a.expected,
    typed: a.typed,
    ok: a.expected === a.typed,
    prev: a.prev,
  }))
}
