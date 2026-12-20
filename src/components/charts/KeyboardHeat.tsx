import { useMemo } from 'react'
import { keyboardErrorMap } from '../../intelligence/analytics'
import type { SessionRecord } from '../../engine/types'

const ROWS = ['1234567890-=', 'qwertyuiop[]', "asdfghjkl;'", 'zxcvbnm,./']
const OFFSET = [0, 18, 30, 46]

/** QWERTY map: each key's colour is its (shrunk) error rate, so rarely-pressed keys don't look falsely terrible. */
export function KeyboardHeat({ sessions }: { sessions: readonly SessionRecord[] }) {
  const map = useMemo(() => keyboardErrorMap(sessions), [sessions])
  const rates = [...map.values()].filter((v) => v.n >= 5).map((v) => v.rate)
  const hi = Math.max(0.05, ...rates)
  const color = (k: string) => {
    const v = map.get(k)
    if (!v || v.n < 5) return { bg: 'rgba(255,255,255,0.04)', fg: '#64748b' }
    const t = Math.min(1, v.rate / hi)
    return { bg: `rgba(255, ${Math.round(190 - 130 * t)}, ${Math.round(120 - 40 * t)}, ${0.12 + 0.6 * t})`, fg: '#fff' }
  }
  return (
    <div>
      <div className="space-y-1.5 overflow-x-auto pb-1">
        {ROWS.map((row, r) => (
          <div key={r} className="flex gap-1.5" style={{ paddingLeft: OFFSET[r] }}>
            {row.split('').map((k) => {
              const v = map.get(k)
              const c = color(k)
              return (
                <div
                  key={k}
                  title={v ? `${k}: ${v.miss} misses in ${v.n} presses (${((v.miss / v.n) * 100).toFixed(1)}%)` : `${k}: not typed yet`}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/10 font-mono text-sm uppercase"
                  style={{ background: c.bg, color: c.fg }}
                >
                  {k}
                </div>
              )
            })}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-2 text-[11px] text-slate-500">
        <span>reliable</span>
        <span className="h-2 w-24 rounded-full" style={{ background: 'linear-gradient(90deg, rgba(255,190,120,0.15), rgba(255,60,80,0.75))' }} />
        <span>error-prone</span>
        <span className="ml-2">· grey = fewer than 5 presses</span>
      </div>
    </div>
  )
}
