import type { ReactNode } from 'react'
import type { RawResult } from '../engine/session'
import type { ModeId } from '../engine/types'

export interface PlayProps<C> {
  config: C
  /** adaptive starting level 0–100 from the player's history */
  startLevel: number
  /** weak characters to emphasise (targeted drill); empty = normal play */
  focus: string[]
  onFinish: (r: RawResult) => void
  onQuit: () => void
}

export interface SetupProps<C> {
  config: C
  setConfig: (c: C) => void
}

export interface ModeMeta {
  id: ModeId
  name: string
  tagline: string
  description: string
  rules: string[]
  icon: string
  /** tailwind gradient classes for the card accent */
  gradient: string
  pressure: boolean
}

export function HudStat({ label, value, tone = 'default' }: { label: string; value: ReactNode; tone?: 'default' | 'good' | 'bad' | 'accent' }) {
  const c = tone === 'good' ? 'text-good' : tone === 'bad' ? 'text-bad' : tone === 'accent' ? 'text-accent2' : 'text-white'
  return (
    <div className="min-w-[4.5rem]">
      <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">{label}</div>
      <div className={`font-display text-2xl font-semibold tabular-nums ${c}`}>{value}</div>
    </div>
  )
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div>
      <div className="mb-2 text-[11px] font-medium uppercase tracking-widest text-slate-400">{label}</div>
      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            onClick={() => onChange(o.value)}
            className={`rounded-lg px-3.5 py-1.5 text-sm transition-colors ${o.value === value ? 'bg-gradient-to-r from-accent to-accent2 font-semibold text-void' : 'text-slate-300 hover:bg-white/10'}`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export const nowWpm = (correct: number, ms: number) => (ms > 0 ? correct / 5 / (ms / 60000) : 0)
