import { motion } from 'framer-motion'
import { useRef, type ReactNode } from 'react'
import { Button } from '../components/ui/Button'
import { AiShowcase } from './landing/AiShowcase'
import { Hero } from './landing/Hero'
import { ModeShowcase } from './landing/ModeShowcase'
import { ProgressShowcase } from './landing/ProgressShowcase'
import { TryItDemo } from './landing/TryItDemo'

function Block({ eyebrow, title, sub, children, id }: { eyebrow: string; title: string; sub: string; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
      <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-60px' }} className="mb-10 max-w-2xl">
        <div className="text-xs font-medium uppercase tracking-[0.4em] text-accent2">{eyebrow}</div>
        <h2 className="mt-3 font-display text-3xl font-bold text-white sm:text-5xl">{title}</h2>
        <p className="mt-3 text-slate-400">{sub}</p>
      </motion.div>
      {children}
    </section>
  )
}

export function Landing() {
  const demo = useRef<HTMLDivElement>(null)
  return (
    <div>
      <Hero onScroll={() => demo.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })} />
      <div ref={demo}>
        <Block eyebrow="Try it now" title="Type a line. Watch the engine watch you." sub="This is a real typing test running the same input engine as the games — latency-tuned, key-repeat-safe and mobile-keyboard-aware.">
          <TryItDemo />
        </Block>
      </div>
      <Block eyebrow="Six game modes" title="Not another word list." sub="Each mode has its own mechanic, its own scoring and its own way of stressing a different part of your typing.">
        <ModeShowcase />
      </Block>
      <Block eyebrow="The intelligence engine" title="It learns how you type." sub="Everything runs locally in your browser: no account, no server, no paid API. The statistics are explainable, and the page says so when there isn’t enough data to conclude anything.">
        <AiShowcase />
      </Block>
      <Block eyebrow="Progress" title="Levels, badges, streaks, themes." sub="Every number below is read from your own saved sessions — nothing is faked.">
        <ProgressShowcase />
      </Block>
      <section className="relative overflow-hidden px-4 py-24 text-center">
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/20 blur-[120px]" />
        <h2 className="relative font-display text-4xl font-bold text-white sm:text-6xl">
          Ready to meet your <span className="text-gradient">typing DNA</span>?
        </h2>
        <p className="relative mx-auto mt-4 max-w-lg text-slate-400">Your first run takes sixty seconds. Your insights start immediately.</p>
        <div className="relative mt-8 flex justify-center">
          <Button to="/play" size="lg">
            Start Playing
          </Button>
        </div>
      </section>
    </div>
  )
}
