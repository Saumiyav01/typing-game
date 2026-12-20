import { clamp, type Rng } from '../lib/rng'
import { invasionWord } from './words'
import type { Recorder } from './recorder'
import { multiplier } from './combo'

export interface Invader {
  id: number
  text: string
  /** 0–1 horizontal centre */
  x: number
  /** 0 = top, 1 = base line */
  y: number
  /** fall speed in screen-heights per second */
  speed: number
  bornAt: number
}

export type InvasionEvent =
  | { type: 'kill'; invader: Invader; points: number }
  | { type: 'leak'; invader: Invader; damage: number }
  | { type: 'miss' }
  | { type: 'wave'; wave: number }
  | { type: 'wave-clear'; wave: number }
  | { type: 'lock'; invader: Invader }
  | { type: 'over' }

export const MAX_HP = 100

export function waveSize(wave: number): number {
  return 5 + wave * 2
}

export function waveSpeed(wave: number): number {
  return 0.055 + wave * 0.0095
}

export function spawnInterval(wave: number): number {
  return Math.max(0.65, 2.1 - wave * 0.14)
}

/**
 * Pure arcade simulation. No timers, no DOM: `step(dt)` advances the world and
 * `typeChar`/`backspace` take input, so it is fully unit-testable. The React layer only renders it.
 */
export class InvasionEngine {
  invaders: Invader[] = []
  hp = MAX_HP
  score = 0
  combo = 0
  maxCombo = 0
  wave = 0
  kills = 0
  leaks = 0
  buffer = ''
  locked: Invader | null = null
  over = false
  /** seconds since the run started */
  clock = 0
  events: InvasionEvent[] = []

  private nextId = 1
  private spawnedInWave = 0
  private spawnTimer = 0
  private breakTimer = 0
  private inBreak = true
  private lastX = 0.5

  constructor(
    private readonly rng: Rng,
    private readonly rec: Recorder,
  ) {
    this.startWave(1)
  }

  get multiplier(): number {
    return multiplier(this.combo)
  }

  get betweenWaves(): boolean {
    return this.inBreak
  }

  private startWave(n: number) {
    this.wave = n
    this.spawnedInWave = 0
    this.spawnTimer = 0.2
    this.breakTimer = n === 1 ? 1.2 : 2.2
    this.inBreak = true
    this.events.push({ type: 'wave', wave: n })
  }

  private spawn() {
    const text = this.uniqueWord()
    // Spread spawns horizontally; keep words fully on screen using their length.
    const half = clamp(text.length * 0.0125, 0.06, 0.2)
    let x = this.rng()
    for (let tries = 0; tries < 4 && Math.abs(x - this.lastX) < 0.18; tries++) x = this.rng()
    x = clamp(x, half + 0.02, 1 - half - 0.02)
    this.lastX = x
    const speed = waveSpeed(this.wave) * (0.85 + this.rng() * 0.35)
    const inv: Invader = { id: this.nextId++, text, x, y: 0, speed, bornAt: this.clock }
    this.invaders.push(inv)
    this.spawnedInWave++
    this.rec.stimulus()
  }

  /** avoid two on-screen words sharing a first letter so lock-on is unambiguous */
  private uniqueWord(): string {
    let w = invasionWord(this.wave, this.rng)
    for (let i = 0; i < 12; i++) {
      const clash = this.invaders.some((v) => v.text[0].toLowerCase() === w[0].toLowerCase())
      if (!clash) break
      w = invasionWord(this.wave, this.rng)
    }
    return w
  }

  step(dt: number): void {
    if (this.over) return
    this.clock += dt
    if (this.inBreak) {
      this.breakTimer -= dt
      if (this.breakTimer <= 0) this.inBreak = false
    } else if (this.spawnedInWave < waveSize(this.wave)) {
      this.spawnTimer -= dt
      if (this.spawnTimer <= 0) {
        this.spawn()
        this.spawnTimer = spawnInterval(this.wave) * (0.8 + this.rng() * 0.4)
      }
    }
    for (const inv of this.invaders) inv.y += inv.speed * dt
    const leaked = this.invaders.filter((v) => v.y >= 1)
    if (leaked.length) {
      this.invaders = this.invaders.filter((v) => v.y < 1)
      for (const inv of leaked) {
        const damage = 8 + Math.min(12, inv.text.length)
        this.hp = Math.max(0, this.hp - damage)
        this.combo = 0
        this.leaks++
        this.events.push({ type: 'leak', invader: inv, damage })
        if (this.locked?.id === inv.id) this.unlock()
      }
      if (this.hp <= 0) {
        this.over = true
        this.events.push({ type: 'over' })
        return
      }
    }
    if (!this.inBreak && this.spawnedInWave >= waveSize(this.wave) && this.invaders.length === 0) {
      this.events.push({ type: 'wave-clear', wave: this.wave })
      this.hp = Math.min(MAX_HP, this.hp + 6) // small repair between waves
      this.startWave(this.wave + 1)
    }
  }

  private unlock() {
    this.locked = null
    this.buffer = ''
  }

  /** closest-to-base invader whose text starts with `prefix` */
  private candidate(prefix: string): Invader | undefined {
    const p = prefix.toLowerCase()
    let best: Invader | undefined
    for (const inv of this.invaders) {
      if (inv.text.toLowerCase().startsWith(p) && (!best || inv.y > best.y)) best = inv
    }
    return best
  }

  typeChar(ch: string): boolean {
    if (this.over || ch.length !== 1) return false
    if (ch === ' ' || ch === '\n') {
      this.unlock()
      return true
    }
    const prefix = this.buffer + ch
    // Stay on the locked word when possible (case-insensitive: arcade mode is about speed).
    const target =
      this.locked && this.locked.text.toLowerCase().startsWith(prefix.toLowerCase())
        ? this.locked
        : this.locked
          ? undefined
          : this.candidate(prefix)
    if (!target) {
      // miss: record against the next expected char of the word we are working on (or nearest)
      const ref = this.locked ?? this.nearest()
      const expected = ref ? (ref.text[this.buffer.length] ?? '') : ''
      this.rec.record(expected, ch, ref && this.buffer.length ? ref.text[this.buffer.length - 1] : '')
      this.combo = 0
      this.events.push({ type: 'miss' })
      return true
    }
    const expected = target.text[this.buffer.length]
    this.rec.record(expected, expected.toLowerCase() === ch.toLowerCase() ? expected : ch, this.buffer.length ? target.text[this.buffer.length - 1] : '')
    this.buffer = prefix
    if (!this.locked || this.locked.id !== target.id) {
      this.locked = target
      this.events.push({ type: 'lock', invader: target })
    }
    if (this.buffer.length === target.text.length) this.kill(target)
    return true
  }

  private nearest(): Invader | undefined {
    let best: Invader | undefined
    for (const inv of this.invaders) if (!best || inv.y > best.y) best = inv
    return best
  }

  private kill(inv: Invader) {
    this.invaders = this.invaders.filter((v) => v.id !== inv.id)
    this.combo++
    this.maxCombo = Math.max(this.maxCombo, this.combo)
    this.kills++
    const points = Math.round(inv.text.length * 12 * this.multiplier * (1 + (this.wave - 1) * 0.1))
    this.score += points
    this.events.push({ type: 'kill', invader: inv, points })
    this.unlock()
  }

  backspace(): boolean {
    if (!this.buffer) return false
    this.buffer = this.buffer.slice(0, -1)
    if (!this.buffer) this.locked = null
    this.rec.noteCorrection()
    return true
  }

  drainEvents(): InvasionEvent[] {
    const e = this.events
    this.events = []
    return e
  }
}
