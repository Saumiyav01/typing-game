import { clamp } from '../lib/rng'

/** Seconds allowed for a fragment. Shrinks as the level climbs; never below a humane floor. */
export function fragmentTimeLimit(length: number, level: number): number {
  const cps = 2.4 + level * 0.42 // chars per second the level demands
  const secs = length / cps + 1.1
  return Math.max(2.6, Math.round(secs * 10) / 10)
}

export const START_LIVES = 3
export const FRAGMENTS_PER_LEVEL = 4
export const WRONG_KEY_PENALTY_S = 0.35

/** Fragment difficulty that feeds the phrase picker. */
export function levelToDifficulty(level: number): number {
  return clamp(8 + level * 9, 0, 100)
}

export interface ClearScoreInput {
  length: number
  timeLeftRatio: number // 0–1
  streak: number
  level: number
}

export function clearScore({ length, timeLeftRatio, streak, level }: ClearScoreInput): number {
  const base = length * 10
  const speedBonus = Math.round(base * clamp(timeLeftRatio, 0, 1) * 0.8)
  const streakMult = 1 + Math.min(streak, 10) * 0.1
  return Math.round((base + speedBonus) * streakMult * (1 + (level - 1) * 0.15))
}

/** Tension 0–1: ramps once less than 45% of the time is left. Drives shake / vignette / colour. */
export function tension(timeLeftRatio: number): number {
  return clamp((0.45 - timeLeftRatio) / 0.45, 0, 1)
}
