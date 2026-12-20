/** Dependency-free sparkline for the results screen (the heavy chart library loads only on Insights). */
export function Sparkline({ values, height = 56, className = '' }: { values: number[]; height?: number; className?: string }) {
  if (values.length < 2) return <div className={`text-xs text-slate-500 ${className}`}>Run too short for a speed curve.</div>
  const w = 300
  const max = Math.max(...values, 1)
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, height - 4 - (v / max) * (height - 8)] as const)
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
  const area = `${line} L${w} ${height} L0 ${height} Z`
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className={`w-full ${className}`} preserveAspectRatio="none" role="img" aria-label="Speed over time">
      <defs>
        <linearGradient id="spark" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="rgb(var(--accent2))" stopOpacity="0.5" />
          <stop offset="1" stopColor="rgb(var(--accent2))" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#spark)" />
      <path d={line} fill="none" stroke="rgb(var(--accent2))" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}
