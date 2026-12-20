import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useRef, useState } from 'react'
import { Passage } from '../engine/passage'
import { Recorder } from '../engine/recorder'
import { pickFragment } from '../engine/words'
import {
  FRAGMENTS_PER_LEVEL,
  START_LIVES,
  WRONG_KEY_PENALTY_S,
  clearScore,
  fragmentTimeLimit,
  levelToDifficulty,
  tension,
} from '../engine/timeCollapse'
import { TypingCapture } from '../components/typing/TypingCapture'
import { PassageView } from '../components/typing/PassageView'
import { BurstLayer, useBursts } from '../components/fx/Burst'
import { useRaf } from '../hooks/useRaf'
import { useRerender } from '../hooks/useRerender'
import { Heart } from 'lucide-react'
import { HudStat, type PlayProps } from './shared'

export type TimeCollapseConfig = Record<string, never>
export const timeCollapseDefaults: TimeCollapseConfig = {}

export function TimeCollapsePlay({ startLevel, onFinish, onQuit }: PlayProps<TimeCollapseConfig>) {
  const rerender = useRerender()
  const rec = useRef(new Recorder()).current
  const startAt = 1 + Math.floor(startLevel / 30)
  const g = useRef({
    level: startAt,
    lives: START_LIVES,
    score: 0,
    streak: 0,
    bestStreak: 0,
    cleared: 0,
    clearedThisLevel: 0,
    yolo: 0,
    passage: null as unknown as Passage,
    limitMs: 0,
    deadline: 0,
    recent: [] as string[],
    startedAt: Date.now(),
    done: false,
    banner: '' as string,
    shatter: 0,
  })
  const s = g.current
  const { items, fire } = useBursts()
  const barRef = useRef<HTMLDivElement>(null)
  const vignetteRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const timeTxt = useRef<HTMLSpanElement>(null)
  const [, bump] = useState(0)

  const nextFragment = () => {
    const text = pickFragment(levelToDifficulty(s.level), Math.random, s.recent)
    s.recent.push(text)
    if (s.recent.length > 6) s.recent.shift()
    s.passage = new Passage(text, rec, { strict: true })
    s.limitMs = fragmentTimeLimit(text.length, s.level) * 1000
    s.deadline = performance.now() + s.limitMs
    rec.stimulus()
  }
  if (!s.passage) {
    rec.start()
    nextFragment()
  }

  const finish = (completed: boolean) => {
    if (s.done) return
    s.done = true
    onFinish({
      mode: 'time-collapse',
      startedAt: s.startedAt,
      durationMs: Math.max(1, rec.now()),
      recorder: rec,
      score: s.score,
      difficulty: Math.min(100, levelToDifficulty(s.level)),
      completed,
      meta: { level: s.level, cleared: s.cleared, bestStreak: s.bestStreak, livesLeft: s.lives, yolo: s.yolo },
    })
  }

  const loseLife = () => {
    s.lives--
    s.streak = 0
    s.shatter++
    s.banner = 'COLLAPSED'
    if (s.lives <= 0) {
      finish(true)
      return
    }
    nextFragment()
    rerender()
  }

  useRaf(() => {
    if (s.done) return
    const now = performance.now()
    const left = s.deadline - now
    const ratio = Math.max(0, left / s.limitMs)
    const t = tension(ratio)
    if (barRef.current) {
      barRef.current.style.transform = `scaleX(${ratio})`
      barRef.current.style.background = t > 0.6 ? '#ff4d6d' : t > 0.2 ? '#ffb347' : 'linear-gradient(90deg, rgb(var(--accent)), rgb(var(--accent2)))'
    }
    if (vignetteRef.current) vignetteRef.current.style.opacity = String(t * 0.9)
    if (frameRef.current) frameRef.current.classList.toggle('animate-shake', t > 0.7)
    if (timeTxt.current) timeTxt.current.textContent = Math.max(0, left / 1000).toFixed(1)
    if (left <= 0) loseLife()
  }, true)

  const onChar = (ch: string) => {
    if (s.done) return
    const p = s.passage
    const before = p.errors
    if (!p.type(ch)) return
    if (p.errors > before) {
      s.deadline -= WRONG_KEY_PENALTY_S * 1000 // fumbling costs time
      s.banner = ''
    }
    if (p.perfect) {
      const ratio = Math.max(0, (s.deadline - performance.now()) / s.limitMs)
      s.streak++
      s.bestStreak = Math.max(s.bestStreak, s.streak)
      s.cleared++
      s.clearedThisLevel++
      s.score += clearScore({ length: p.target.length, timeLeftRatio: ratio, streak: s.streak, level: s.level })
      if (s.lives === 1 && ratio < 0.1) {
        s.yolo++ // cleared on the last life with almost no time left
        s.banner = 'YOLO!'
      }
      fire(50, 45, { big: ratio < 0.15 })
      if (s.clearedThisLevel >= FRAGMENTS_PER_LEVEL) {
        s.level++
        s.clearedThisLevel = 0
        s.banner = `LEVEL ${s.level}`
      }
      nextFragment()
    }
    rerender()
    bump((n) => n + 1)
  }

  useEffect(() => {
    if (!s.banner) return
    const id = window.setTimeout(() => {
      s.banner = ''
      bump((n) => n + 1)
    }, 1000)
    return () => window.clearTimeout(id)
  })

  const p = s.passage
  return (
    <TypingCapture active={!s.done} onChar={onChar} onEscape={() => finish(false)} className="mx-auto w-full max-w-3xl">
      <BurstLayer items={items} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex gap-6">
          <HudStat label="Level" value={s.level} tone="accent" />
          <HudStat label="Score" value={s.score.toLocaleString()} />
          <HudStat label="Streak" value={s.streak} tone={s.streak >= 3 ? 'good' : 'default'} />
        </div>
        <div className="flex items-center gap-1.5" aria-label={`${s.lives} lives left`}>
          {Array.from({ length: START_LIVES }, (_, i) => (
            <motion.div key={i} animate={i < s.lives ? { scale: [1, 1.15, 1] } : { scale: 0.8, opacity: 0.25 }} transition={{ duration: 0.6 }}>
              <Heart size={26} className={i < s.lives ? 'fill-bad text-bad drop-shadow-[0_0_8px_#ff4d6d]' : 'text-slate-600'} />
            </motion.div>
          ))}
        </div>
      </div>
      <div ref={frameRef} className="relative overflow-hidden rounded-2xl border border-white/10 bg-ink-800/70 p-6 backdrop-blur sm:p-10">
        <div ref={vignetteRef} className="pointer-events-none absolute inset-0 z-0 opacity-0" style={{ background: 'radial-gradient(ellipse at center, transparent 35%, rgba(255,40,80,0.55) 100%)' }} />
        <div className="relative z-10">
          <div className="mb-5 flex items-center justify-between text-xs text-slate-400">
            <span>Fragment {s.cleared + 1} · {s.clearedThisLevel} / {FRAGMENTS_PER_LEVEL} to next level</span>
            <span className="font-display text-2xl font-semibold tabular-nums text-white">
              <span ref={timeTxt}>{(s.limitMs / 1000).toFixed(1)}</span>s
            </span>
          </div>
          <div className="mb-8 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div ref={barRef} className="h-full origin-left rounded-full" style={{ width: '100%' }} />
          </div>
          <AnimatePresence mode="wait">
            <motion.div key={s.cleared + ':' + s.shatter} initial={{ opacity: 0, y: 18, filter: 'blur(6px)' }} animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ duration: 0.18 }}>
              <PassageView target={p.target} typed={p.typed} className="!text-3xl sm:!text-4xl" />
            </motion.div>
          </AnimatePresence>
          <div className="mt-6 text-xs text-slate-500">A wrong key costs {WRONG_KEY_PENALTY_S}s and does not advance — hit the right key to continue.</div>
        </div>
        <AnimatePresence>
          {s.banner && (
            <motion.div key={s.banner + s.cleared + s.lives} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, y: -16 }} className={`pointer-events-none absolute inset-x-0 top-3 z-20 text-center font-display text-2xl font-bold tracking-[0.3em] ${s.banner === 'COLLAPSED' ? 'text-bad' : 'text-gradient'}`}>
              {s.banner}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
        <span>Lose a life when the bar empties. {START_LIVES} lives. Faster fragments every {FRAGMENTS_PER_LEVEL} clears.</span>
        <button type="button" onClick={() => finish(false)} className="rounded-lg px-3 py-1 text-slate-400 hover:bg-white/5 hover:text-white">
          End run <span className="kbd ml-1">Esc</span>
        </button>
      </div>
      <button type="button" onClick={onQuit} className="sr-only">
        Quit
      </button>
    </TypingCapture>
  )
}
