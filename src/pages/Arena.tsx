import { motion } from 'framer-motion'
import { ArrowRight, Trophy } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DailyPanel } from '../components/game/DailyPanel'
import { GlassCard } from '../components/ui/GlassCard'
import { Icon } from '../components/ui/icons'
import { MODE_LIST } from '../modes/registry'
import { useStore } from '../storage/store'

export function Arena() {
  const { sessions } = useStore()
  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-10 sm:px-6">
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <div className="text-xs font-medium uppercase tracking-[0.4em] text-accent2">The Arena</div>
        <h1 className="mt-2 font-display text-4xl font-bold text-white sm:text-5xl">Choose your game</h1>
        <p className="mt-2 max-w-2xl text-slate-400">Six modes, one intelligence engine. Every run teaches TYPEVERSE how you type.</p>
      </motion.div>

      <DailyPanel />

      <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {MODE_LIST.map(({ meta }, i) => {
          const mine = sessions.filter((s) => s.mode === meta.id)
          const best = mine.reduce((m, s) => Math.max(m, s.wpm), 0)
          const bestScore = mine.reduce((m, s) => Math.max(m, s.score), 0)
          return (
            <motion.div key={meta.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 * i }}>
              <Link to={`/play/${meta.id}`} className="block h-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent2">
                <GlassCard className={`card-hover relative h-full overflow-hidden bg-gradient-to-br p-6 ${meta.gradient}`}>
                  <div className="mb-4 flex items-start justify-between">
                    <div className="grid h-12 w-12 place-items-center rounded-xl bg-white/10 text-accent2">
                      <Icon name={meta.icon} size={26} />
                    </div>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest ${meta.pressure ? 'bg-bad/15 text-bad' : 'bg-white/10 text-slate-300'}`}>{meta.pressure ? 'pressure' : 'calm'}</span>
                  </div>
                  <h2 className="font-display text-2xl font-bold text-white">{meta.name}</h2>
                  <p className="mt-0.5 text-sm text-accent2">{meta.tagline}</p>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">{meta.description}</p>
                  <div className="mt-5 flex items-center justify-between border-t border-white/10 pt-4 text-sm">
                    {mine.length ? (
                      <span className="flex items-center gap-1.5 text-slate-300">
                        <Trophy size={14} className="text-warn" /> best {best.toFixed(0)} WPM · {bestScore.toLocaleString()} pts · {mine.length} run{mine.length > 1 ? 's' : ''}
                      </span>
                    ) : (
                      <span className="text-slate-500">Not played yet</span>
                    )}
                    <ArrowRight size={18} className="text-slate-400" />
                  </div>
                </GlassCard>
              </Link>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
