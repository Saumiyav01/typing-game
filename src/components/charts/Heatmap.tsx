import { useMemo } from 'react'
import { activityByDay, heatLevel } from '../../intelligence/analytics'
import { addDays, dayKey, formatDuration } from '../../lib/time'
import type { SessionRecord } from '../../engine/types'

const WEEKS = 26
const SHADES = ['bg-white/[0.05]', 'bg-accent/25', 'bg-accent/50', 'bg-accent/75', 'bg-accent2']

/** GitHub-style daily activity map: 26 weeks, shaded by keystrokes that day. */
export function Heatmap({ sessions }: { sessions: readonly SessionRecord[] }) {
  const { cols, max, total } = useMemo(() => {
    const act = activityByDay(sessions)
    const today = dayKey(Date.now())
    const todayDow = (new Date().getDay() + 6) % 7 // Monday = 0
    const start = addDays(today, -(WEEKS * 7 - 1 + (6 - todayDow)))
    const cols: { day: string; chars: number; sessions: number; ms: number; future: boolean }[][] = []
    let cur = start
    let max = 0
    let total = 0
    for (let w = 0; w < WEEKS + 1; w++) {
      const col = []
      for (let d = 0; d < 7; d++) {
        const a = act.get(cur)
        const future = cur > today
        if (a) {
          max = Math.max(max, a.chars)
          total += a.sessions
        }
        col.push({ day: cur, chars: a?.chars ?? 0, sessions: a?.sessions ?? 0, ms: a?.ms ?? 0, future })
        cur = addDays(cur, 1)
      }
      cols.push(col)
    }
    return { cols, max, total }
  }, [sessions])

  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <div className="flex gap-[3px]" role="img" aria-label={`Practice activity over the last ${WEEKS} weeks: ${total} sessions`}>
          {cols.map((col, i) => (
            <div key={i} className="flex flex-col gap-[3px]">
              {col.map((c) => (
                <div
                  key={c.day}
                  title={c.future ? '' : `${c.day}: ${c.sessions} session${c.sessions === 1 ? '' : 's'}, ${c.chars.toLocaleString()} keystrokes${c.ms ? `, ${formatDuration(c.ms)}` : ''}`}
                  className={`h-3.5 w-3.5 rounded-[3px] ${c.future ? 'opacity-0' : SHADES[heatLevel(c.chars, max)]}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
        <span>{total} session{total === 1 ? '' : 's'} in the last {WEEKS} weeks</span>
        <span className="flex items-center gap-1">
          less {SHADES.map((s, i) => <span key={i} className={`h-3 w-3 rounded-[3px] ${s}`} />)} more
        </span>
      </div>
    </div>
  )
}
