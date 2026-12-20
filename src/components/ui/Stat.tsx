import type { ReactNode } from 'react'

interface Props {
  label: string
  value: ReactNode
  sub?: ReactNode
  tone?: 'default' | 'good' | 'bad' | 'accent'
  className?: string
}

export function Stat({ label, value, sub, tone = 'default', className = '' }: Props) {
  const color = tone === 'good' ? 'text-good' : tone === 'bad' ? 'text-bad' : tone === 'accent' ? 'text-accent2' : 'text-white'
  return (
    <div className={`rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 ${className}`}>
      <div className="text-[11px] font-medium uppercase tracking-widest text-slate-400">{label}</div>
      <div className={`mt-1 font-display text-2xl font-semibold tabular-nums ${color}`}>{value}</div>
      {sub && <div className="mt-0.5 text-xs text-slate-400">{sub}</div>}
    </div>
  )
}
