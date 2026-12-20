import { AnimatePresence, motion } from 'framer-motion'
import { multiplier } from '../../engine/combo'

export function ComboBadge({ combo, label = 'COMBO' }: { combo: number; label?: string }) {
  const m = multiplier(combo)
  return (
    <div className="flex items-center gap-3">
      <div className="relative">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={combo}
            initial={{ scale: 1.5, opacity: 0.4, y: -6 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 500, damping: 22 }}
            className="font-display text-4xl font-bold tabular-nums text-white"
            style={{ textShadow: combo >= 10 ? '0 0 18px rgb(var(--accent2) / 0.8)' : undefined }}
          >
            {combo}
          </motion.div>
        </AnimatePresence>
        <div className="text-[10px] font-medium uppercase tracking-[0.25em] text-slate-400">{label}</div>
      </div>
      <motion.div
        key={m}
        initial={{ scale: 1.6, rotate: -8 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 400, damping: 14 }}
        className={`rounded-lg px-2.5 py-1 font-display text-lg font-bold ${m > 1 ? 'bg-gradient-to-r from-accent to-accent2 text-void shadow-glow' : 'bg-white/10 text-slate-300'}`}
      >
        ×{m.toFixed(1)}
      </motion.div>
    </div>
  )
}
