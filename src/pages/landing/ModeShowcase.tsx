import { motion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { GlassCard } from '../../components/ui/GlassCard'
import { Icon } from '../../components/ui/icons'
import type { ModeId } from '../../engine/types'
import { MODE_LIST } from '../../modes/registry'

/** Tiny looping previews that mirror each mode's core mechanic. */
function Mini({ id }: { id: ModeId }) {
  switch (id) {
    case 'neural-rush':
      return (
        <div className="flex h-full items-center gap-3 font-mono text-sm">
          {['signal', 'rhythm', 'orbit'].map((w, i) => (
            <motion.span key={w} animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }} transition={{ repeat: Infinity, duration: 2.4, delay: i * 0.5 }} className={i === 0 ? 'text-accent2' : 'text-slate-400'}>
              {w}
            </motion.span>
          ))}
          <motion.span animate={{ scale: [1, 1.25, 1] }} transition={{ repeat: Infinity, duration: 1.2 }} className="ml-auto rounded bg-accent/30 px-1.5 text-xs text-white">
            ×2.5
          </motion.span>
        </div>
      )
    case 'code-breaker':
      return (
        <div className="font-mono text-xs leading-5 text-slate-400">
          <span className="text-accent2">const</span> add = (a, b) {'=>'}
          <br />
          &nbsp;&nbsp;a + b<motion.span animate={{ opacity: [1, 0, 1] }} transition={{ repeat: Infinity, duration: 0.9 }} className="text-accent2">▌</motion.span>
        </div>
      )
    case 'time-collapse':
      return (
        <div className="flex h-full flex-col justify-center gap-2">
          <div className="font-mono text-sm text-slate-300">hold the line</div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <motion.div className="h-full origin-left rounded-full bg-gradient-to-r from-accent to-bad" animate={{ scaleX: [1, 0.05] }} transition={{ repeat: Infinity, duration: 3, ease: 'linear' }} />
          </div>
        </div>
      )
    case 'precision':
      return (
        <div className="flex h-full items-center justify-between font-mono text-sm">
          <span className="text-slate-300">"Meet at 7:45."</span>
          <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 6, ease: 'linear' }} className="text-accent2">
            <Icon name="Crosshair" size={26} />
          </motion.span>
        </div>
      )
    case 'word-invasion':
      return (
        <div className="relative h-full overflow-hidden">
          {['orbit', 'zenith', 'flux'].map((w, i) => (
            <motion.span key={w} className="absolute rounded border border-white/15 bg-white/5 px-1.5 font-mono text-xs text-slate-200" style={{ left: `${8 + i * 30}%` }} animate={{ top: ['-20%', '100%'] }} transition={{ repeat: Infinity, duration: 3.6, delay: i * 1.1, ease: 'linear' }}>
              {w}
            </motion.span>
          ))}
        </div>
      )
    case 'blindfold':
      return (
        <div className="flex h-full items-center font-mono text-sm">
          <motion.span animate={{ opacity: [1, 1, 0, 0, 1], filter: ['blur(0px)', 'blur(0px)', 'blur(8px)', 'blur(8px)', 'blur(0px)'] }} transition={{ repeat: Infinity, duration: 4.5 }} className="text-slate-200">
            The red kite climbed…
          </motion.span>
        </div>
      )
  }
}

export function ModeShowcase() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {MODE_LIST.map(({ meta }, i) => (
        <motion.div key={meta.id} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} transition={{ delay: (i % 3) * 0.08 }}>
          <Link to={`/play/${meta.id}`} className="group block h-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent2">
            <GlassCard className={`card-hover h-full bg-gradient-to-br p-6 ${meta.gradient}`}>
              <div className="mb-3 flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-accent2">
                  <Icon name={meta.icon} size={22} />
                </span>
                <ArrowRight size={18} className="text-slate-500 transition-transform group-hover:translate-x-1 group-hover:text-white" />
              </div>
              <h3 className="font-display text-xl font-bold text-white">{meta.name}</h3>
              <p className="mt-0.5 text-sm text-accent2">{meta.tagline}</p>
              <div className="my-4 h-14 rounded-xl border border-white/10 bg-void/50 px-3 py-2">
                <Mini id={meta.id} />
              </div>
              <p className="text-sm leading-relaxed text-slate-300">{meta.description}</p>
            </GlassCard>
          </Link>
        </motion.div>
      ))}
    </div>
  )
}
