/** Combo multiplier: +0.5× every 5 consecutive clean units, capped at 5×. */
export function multiplier(combo: number): number {
  return Math.min(5, 1 + Math.floor(combo / 5) * 0.5)
}

export const COMBO_MILESTONES = [10, 20, 30, 50, 75, 100]

export function milestoneAt(combo: number): number | null {
  return COMBO_MILESTONES.includes(combo) ? combo : null
}
