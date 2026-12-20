import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer } from 'recharts'
import type { Axis } from '../../intelligence/dna'
import { useThemeColors } from '../../hooks/useThemeColors'

export function DnaRadar({ axes, height = 300 }: { axes: Axis[]; height?: number }) {
  const c = useThemeColors()
  const data = axes.map((a) => ({ axis: a.label, value: a.score ?? 0 }))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke={c.grid} />
        <PolarAngleAxis dataKey="axis" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
        <PolarRadiusAxis domain={[0, 100]} tick={false} axisLine={false} />
        <Radar dataKey="value" stroke={c.accent2} fill={c.accent} fillOpacity={0.35} strokeWidth={2} isAnimationActive animationDuration={900} />
      </RadarChart>
    </ResponsiveContainer>
  )
}
