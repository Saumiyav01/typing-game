import { addDays, dayKey } from '../lib/time'
import type { SessionRecord } from '../engine/types'

export function activeDays(sessions: readonly SessionRecord[]): Set<string> {
  return new Set(sessions.map((s) => dayKey(s.startedAt)))
}

/**
 * Current streak: consecutive active days ending today. A streak stays alive through today
 * if you practised yesterday (you still have until midnight to extend it).
 */
export function currentStreak(days: ReadonlySet<string>, today: string): number {
  let cursor = days.has(today) ? today : addDays(today, -1)
  let n = 0
  while (days.has(cursor)) {
    n++
    cursor = addDays(cursor, -1)
  }
  return n
}

export function longestStreak(days: ReadonlySet<string>): number {
  const sorted = [...days].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1
    best = Math.max(best, run)
    prev = d
  }
  return best
}
