import type { Recorder } from './recorder'

export interface PassageOptions {
  /**
   * strict: a wrong key is recorded as an error but the cursor does not advance
   * (you must hit the right key). Non-strict: the wrong key is written in place and the
   * cursor advances, like a classic typing test — fix it with Backspace.
   */
  strict?: boolean
  /** allow Backspace to remove characters (always true for non-strict) */
  backspace?: boolean
}

/**
 * A single target string being typed. This one class backs Neural Rush words, Time Collapse
 * fragments, Code Breaker snippets and Precision Protocol sentences, so WPM / accuracy /
 * error semantics are identical across modes.
 */
export class Passage {
  typed = ''
  /** bumped on every mutation; lets React memoise cheaply */
  version = 0
  /** true once any wrong key was struck in this passage (even if later corrected) */
  dirty = false
  errors = 0

  constructor(
    readonly target: string,
    private readonly rec: Recorder,
    private readonly opts: PassageOptions = {},
  ) {}

  get done(): boolean {
    return this.typed.length >= this.target.length
  }

  /** all characters typed match the target */
  get perfect(): boolean {
    return this.typed === this.target
  }

  get cursor(): number {
    return this.typed.length
  }

  get correctChars(): number {
    let n = 0
    for (let i = 0; i < this.typed.length; i++) if (this.typed[i] === this.target[i]) n++
    return n
  }

  /** Returns true when the key was accepted as a forward keystroke. */
  type(ch: string): boolean {
    if (this.done || ch.length !== 1) return false
    const expected = this.target[this.typed.length]
    const prev = this.typed.length > 0 ? this.target[this.typed.length - 1] : ''
    const stroke = this.rec.record(expected, ch, prev)
    this.version++
    if (!stroke.ok) {
      this.dirty = true
      this.errors++
      if (this.opts.strict) return true // recorded, cursor stays
    }
    this.typed += ch
    return true
  }

  backspace(): boolean {
    if (this.opts.strict || this.opts.backspace === false) return false
    if (!this.typed.length) return false
    // Removing a wrong character is a correction; removing a right one is just an undo.
    const i = this.typed.length - 1
    if (this.typed[i] !== this.target[i]) this.rec.noteCorrection()
    this.typed = this.typed.slice(0, -1)
    this.version++
    return true
  }

  /** The mistyped-character indices still sitting in the buffer. */
  get wrongIndices(): number[] {
    const out: number[] = []
    for (let i = 0; i < this.typed.length; i++) if (this.typed[i] !== this.target[i]) out.push(i)
    return out
  }
}
