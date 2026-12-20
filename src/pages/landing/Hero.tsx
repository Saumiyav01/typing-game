import { motion } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { ParticleField } from '../../components/fx/ParticleField'
import { Button } from '../../components/ui/Button'

const WORD = 'TYPEVERSE'

export function Hero({ onScroll }: { onScroll: () => void }) {
  return (
    <section className="relative flex min-h-[calc(100vh-4rem)] flex-col items-center justify-center overflow-hidden px-4 text-center">
      <ParticleField />
      <div className="bg-grid pointer-events-none absolute inset-0" />
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/25 blur-[140px]" />
      <div className="pointer-events-none absolute right-[8%] top-[55%] h-72 w-72 rounded-full bg-accent2/20 blur-[120px]" />

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="relative mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs uppercase tracking-[0.3em] text-slate-300 backdrop-blur">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-good" /> a typing intelligence platform
      </motion.div>

      <h1 className="relative font-display text-[clamp(2.8rem,10.5vw,8.5rem)] font-bold leading-none tracking-tight" aria-label={WORD}>
        {WORD.split('').map((ch, i) => (
          <motion.span
            key={i}
            aria-hidden
            className="text-gradient inline-block"
            initial={{ opacity: 0, y: 60, rotateX: -80, filter: 'blur(12px)' }}
            animate={{ opacity: 1, y: 0, rotateX: 0, filter: 'blur(0px)' }}
            transition={{ delay: 0.25 + i * 0.07, type: 'spring', stiffness: 160, damping: 14 }}
            whileHover={{ y: -8, scale: 1.08, transition: { type: 'spring', stiffness: 400, damping: 12 } }}
          >
            {ch}
          </motion.span>
        ))}
      </h1>

      <motion.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.1 }} className="relative mt-6 max-w-2xl text-lg text-slate-300 sm:text-2xl">
        Every keystroke reveals your <span className="text-white">potential</span>.
      </motion.p>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3 }} className="relative mt-3 max-w-xl text-sm text-slate-400 sm:text-base">
        Six original game modes. A local AI engine that maps your typing DNA, finds your weak keys, adapts the difficulty and coaches you after every run. No account, no API keys.
      </motion.p>

      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.5 }} className="relative mt-10 flex flex-wrap justify-center gap-4">
        <Button to="/play" size="lg">
          Start Playing
        </Button>
        <Button onClick={onScroll} variant="outline" size="lg">
          Try a live demo
        </Button>
      </motion.div>

      <motion.button type="button" onClick={onScroll} aria-label="Scroll to demo" initial={{ opacity: 0 }} animate={{ opacity: 1, y: [0, 8, 0] }} transition={{ delay: 2, y: { repeat: Infinity, duration: 2 } }} className="absolute bottom-6 text-slate-500 hover:text-white">
        <ChevronDown size={28} />
      </motion.button>
    </section>
  )
}
