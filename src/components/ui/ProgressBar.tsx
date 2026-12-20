import { motion } from 'framer-motion'

interface Props {
  value: number // 0–1
  className?: string
  tone?: 'accent' | 'good' | 'bad' | 'warn'
  height?: string
}

const TONES = {
  accent: 'from-accent to-accent2',
  good: 'from-good to-accent2',
  bad: 'from-bad to-warn',
  warn: 'from-warn to-bad',
}

export function ProgressBar({ value, className = '', tone = 'accent', height = 'h-2' }: Props) {
  return (
    <div className={`w-full overflow-hidden rounded-full bg-white/10 ${height} ${className}`} role="progressbar" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div
        className={`h-full rounded-full bg-gradient-to-r ${TONES[tone]}`}
        initial={false}
        animate={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }}
        transition={{ type: 'spring', stiffness: 220, damping: 30 }}
      />
    </div>
  )
}
