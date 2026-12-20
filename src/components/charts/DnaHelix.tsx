import { motion } from 'framer-motion'
import { useThemeColors } from '../../hooks/useThemeColors'

const BASE_COLOR: Record<string, string> = { A: '#38bdf8', C: '#a78bfa', G: '#34d399', T: '#fbbf24', '·': '#475569' }

/** Double-helix rendering of the 12-letter DNA signature. Purely a visual encoding of measured axes. */
export function DnaHelix({ signature, height = 300 }: { signature: string; height?: number }) {
  const c = useThemeColors()
  const bases = signature.split('')
  const w = 120
  const step = height / (bases.length + 1)
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="mx-auto h-full w-28" role="img" aria-label={`Typing DNA signature ${signature}`}>
      {bases.map((b, i) => {
        const y = step * (i + 1)
        const phase = (i / bases.length) * Math.PI * 2.4
        const x1 = w / 2 + Math.sin(phase) * 40
        const x2 = w / 2 - Math.sin(phase) * 40
        const depth = (Math.cos(phase) + 1) / 2
        const comp = b === 'A' ? 'T' : b === 'T' ? 'A' : b === 'C' ? 'G' : b === 'G' ? 'C' : '·'
        return (
          <motion.g key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * 0.06 }}>
            <line x1={x1} y1={y} x2={x2} y2={y} stroke="rgba(255,255,255,0.18)" strokeWidth={1.5} />
            <motion.circle cx={x1} cy={y} r={4 + depth * 3} fill={BASE_COLOR[b]} animate={{ cx: [x1, x2, x1] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut', delay: i * 0.1 }} />
            <motion.circle cx={x2} cy={y} r={4 + (1 - depth) * 3} fill={BASE_COLOR[comp]} animate={{ cx: [x2, x1, x2] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut', delay: i * 0.1 }} />
          </motion.g>
        )
      })}
      <path d={bases.map((_, i) => `${i ? 'L' : 'M'}${w / 2 + Math.sin((i / bases.length) * Math.PI * 2.4) * 40} ${step * (i + 1)}`).join(' ')} stroke={c.accent} strokeOpacity={0.4} fill="none" />
    </svg>
  )
}
