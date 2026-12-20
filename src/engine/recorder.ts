import { mean } from '../lib/rng'
import type { Stroke } from './types'

/**
 * Collects every forward keystroke of a session on one clock.
 * Game logic never touches React state for this — the recorder is a plain mutable object so a
 * keystroke costs O(1) and cannot trigger a re-render by itself.
 */
export class Recorder {
  strokes: Stroke[] = []
  corrections = 0
  wordMisses: Record<string, number> = {}
  reactions: number[] = []
  private origin: number | null = null
  private stimulusAt: number | null = null

  constructor(private readonly clock: () => number = () => performance.now()) {}

  get started(): boolean {
    return this.origin !== null
  }

  /** Start the session clock (idempotent). */
  start(): void {
    if (this.origin === null) this.origin = this.clock()
  }

  /** Elapsed ms since start (0 before start). */
  now(): number {
    return this.origin === null ? 0 : this.clock() - this.origin
  }

  /** Mark the moment a new stimulus (word / fragment / prompt) became visible. */
  stimulus(): void {
    this.stimulusAt = this.now()
  }

  record(expected: string, typed: string, prev: string): Stroke {
    this.start()
    const t = this.now()
    if (this.stimulusAt !== null) {
      this.reactions.push(Math.max(0, t - this.stimulusAt))
      this.stimulusAt = null
    }
    const stroke: Stroke = { t, expected, typed, ok: expected === typed, prev }
    this.strokes.push(stroke)
    return stroke
  }

  /** Inject a stroke with an explicit timestamp (used by alignment-based scoring). */
  push(stroke: Stroke): void {
    this.start()
    this.strokes.push(stroke)
  }

  noteCorrection(): void {
    this.corrections++
  }

  noteWordMiss(word: string): void {
    this.wordMisses[word] = (this.wordMisses[word] ?? 0) + 1
  }

  get correct(): number {
    let n = 0
    for (const s of this.strokes) if (s.ok) n++
    return n
  }

  get reactionMs(): number | null {
    return this.reactions.length ? mean(this.reactions) : null
  }
}
