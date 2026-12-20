import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useEffect, useRef, useState } from 'react'
import { LiveAdaptive } from '../engine/adaptive'
import { milestoneAt, multiplier } from '../engine/combo'
import { Passage } from '../engine/passage'
import { Recorder } from '../engine/recorder'
import { pickWord, tierName } from '../engine/words'
import { TypingCapture } from '../components/typing/TypingCapture'
import { PassageView } from '../components/typing/PassageView'
import { BurstLayer, useBursts } from '../components/fx/Burst'
import { ComboBadge } from '../components/game/ComboBadge'
import { ProgressBar } from '../components/ui/ProgressBar'
import { useRerender } from '../hooks/useRerender'
import { HudStat, Segmented, nowWpm, type PlayProps, type SetupProps } from './shared'

export interface NeuralRushConfig {
  duration: 30 | 60 | 90
}
export const neuralRushDefaults: NeuralRushConfig = { duration: 60 }

export function NeuralRushSetup({ config, setConfig }: SetupProps<NeuralRushConfig>) {
  return (
    <Segmented
      label="Run length"
      value={config.duration}
      onChange={(duration) => setConfig({ ...config, duration })}
      options={[
        { value: 30, label: '30 s' },
        { value: 60, label: '60 s' },
        { value: 90, label: '90 s' },
      ]}
    />
  )
}

const QUEUE = 7

export function NeuralRushPlay({ config, startLevel, focus, onFinish, onQuit }: PlayProps<NeuralRushConfig>) {
  const rerender = useRerender()
  const g = useRef<{
    rec: Recorder
    adapt: LiveAdaptive
    queue: string[]
    passage: Passage
    wordStart: number
    combo: number
    maxCombo: number
    score: number
    words: number
    missed: number
    startedAt: number
    done: boolean
    flash: number
    banner: string | null
    recent: string[]
  } | null>(null)
  if (!g.current) {
    const rec = new Recorder()
    const adapt = new LiveAdaptive(startLevel)
    const recent: string[] = []
    const next = () => {
      const w = pickWord(adapt.level, { focus, recent })
      recent.push(w)
      if (recent.length > 12) recent.shift()
      return w
    }
    const queue = Array.from({ length: QUEUE }, next)
    g.current = {
      rec,
      adapt,
      queue,
      passage: new Passage(queue[0] + ' ', rec),
      wordStart: 0,
      combo: 0,
      maxCombo: 0,
      score: 0,
      words: 0,
      missed: 0,
      startedAt: 0,
      done: false,
      flash: 0,
      banner: null,
      recent,
    }
  }
  const s = g.current
  const [timeLeft, setTimeLeft] = useState<number>(config.duration)
  const { items, fire } = useBursts()
  const [, setBannerTick] = useState(0)

  const finish = useCallback(
    (completed: boolean) => {
      if (s.done) return
      s.done = true
      onFinish({
        mode: 'neural-rush',
        startedAt: s.startedAt || Date.now(),
        durationMs: Math.min(config.duration * 1000, Math.max(1, s.rec.now())),
        recorder: s.rec,
        score: s.score,
        difficulty: s.adapt.level,
        completed,
        meta: { maxCombo: s.maxCombo, words: s.words, missedWords: s.missed, tier: tierName(s.adapt.level), duration: config.duration, drill: focus.length ? focus.join('') : '' },
      })
    },
    [s, config.duration, onFinish, focus],
  )

  // clock: only starts ticking once the first key lands
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!s.rec.started || s.done) return
      const left = Math.max(0, config.duration - s.rec.now() / 1000)
      setTimeLeft(left)
      if (left <= 0) finish(true)
    }, 100)
    return () => window.clearInterval(id)
  }, [s, config.duration, finish])

  const advance = () => {
    const w = pickWord(s.adapt.level, { focus, recent: s.recent })
    s.recent.push(w)
    if (s.recent.length > 12) s.recent.shift()
    s.queue.shift()
    s.queue.push(w)
    s.passage = new Passage(s.queue[0] + ' ', s.rec)
    s.rec.stimulus()
    s.wordStart = s.rec.now()
  }

  const onChar = (ch: string) => {
    if (s.done) return
    if (!s.startedAt) {
      s.startedAt = Date.now()
      s.rec.start()
      s.rec.stimulus()
    }
    const p = s.passage
    const before = p.errors
    if (!p.type(ch)) return
    if (p.errors > before) {
      // any wrong keystroke breaks the combo immediately
      if (s.combo > 0) s.banner = 'COMBO BROKEN'
      s.combo = 0
      s.flash++
    }
    if (p.done) {
      const ms = s.rec.now() - s.wordStart
      const word = s.queue[0]
      const correct = p.perfect
      const clean = !p.dirty
      s.adapt.record({ correct, clean, ms, len: word.length + 1 })
      if (correct && clean) {
        s.combo++
        s.maxCombo = Math.max(s.maxCombo, s.combo)
        s.score += Math.round(word.length * 10 * multiplier(s.combo))
        s.words++
        const m = milestoneAt(s.combo)
        fire(18 + Math.random() * 20, 38, { big: !!m })
        if (m) s.banner = `OVERDRIVE ×${multiplier(s.combo).toFixed(1)}`
      } else if (correct) {
        s.score += Math.round(word.length * 4)
        s.words++
      } else {
        s.missed++
        s.rec.noteWordMiss(word.replace(/[^a-zA-Z0-9]/g, '').toLowerCase())
      }
      advance()
    }
    rerender()
    if (s.banner) setBannerTick((n) => n + 1)
  }

  useEffect(() => {
    if (!s.banner) return
    const id = window.setTimeout(() => {
      s.banner = null
      setBannerTick((n) => n + 1)
    }, 900)
    return () => window.clearTimeout(id)
  })

  const elapsed = s.rec.started ? s.rec.now() : 0
  const wpm = nowWpm(s.rec.correct, elapsed)
  const acc = s.rec.strokes.length ? (s.rec.correct / s.rec.strokes.length) * 100 : 100
  const lvl = s.adapt.level

  return (
    <TypingCapture
      active={!s.done}
      onChar={onChar}
      onBackspace={() => {
        if (s.passage.backspace()) rerender()
      }}
      onEscape={() => finish(false)}
      className="mx-auto w-full max-w-4xl"
    >
      <BurstLayer items={items} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex gap-6">
          <HudStat label="WPM" value={wpm.toFixed(0)} tone="accent" />
          <HudStat label="Accuracy" value={`${acc.toFixed(0)}%`} tone={acc >= 95 ? 'good' : acc < 85 ? 'bad' : 'default'} />
          <HudStat label="Score" value={s.score.toLocaleString()} />
        </div>
        <ComboBadge combo={s.combo} />
        <div className="text-right">
          <div className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">Time</div>
          <div className={`font-display text-3xl font-semibold tabular-nums ${timeLeft < 10 && s.rec.started ? 'text-bad' : 'text-white'}`}>{Math.ceil(timeLeft)}</div>
        </div>
      </div>
      <ProgressBar value={timeLeft / config.duration} height="h-1.5" tone={timeLeft < 10 ? 'bad' : 'accent'} />

      <div key={s.flash} className={`relative mt-6 overflow-hidden rounded-2xl border bg-ink-800/70 p-6 backdrop-blur sm:p-10 ${s.flash ? 'border-bad/40' : 'border-white/10'}`} style={{ boxShadow: s.combo >= 10 ? `0 0 ${Math.min(60, s.combo)}px -10px rgb(var(--accent2) / 0.55)` : undefined }}>
        <div className="mb-6 flex items-center justify-between text-xs text-slate-400">
          <span>
            Vocabulary tier <b className="text-accent2">{tierName(lvl)}</b> · level {lvl.toFixed(0)}
          </span>
          <span className="hidden sm:block">{focus.length ? `Targeted drill: ${focus.join(' ').toUpperCase()}` : s.rec.started ? s.adapt.explain() : 'Start typing — the clock begins on your first key'}</span>
        </div>
        <div className="flex min-h-[7rem] items-center">
          <PassageView target={s.passage.target.slice(0, -1) + '␣'} typed={s.passage.typed.replace(/ $/, '␣')} className="!text-4xl sm:!text-5xl" />
        </div>
        <div className="mt-6 flex flex-wrap gap-x-4 gap-y-2 font-mono text-lg text-slate-500">
          {s.queue.slice(1).map((w, i) => (
            <span key={`${w}-${i}`} style={{ opacity: 1 - i * 0.13 }}>
              {w}
            </span>
          ))}
        </div>
        <AnimatePresence>
          {s.banner && (
            <motion.div
              key={s.banner}
              initial={{ opacity: 0, scale: 0.6, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              className={`pointer-events-none absolute right-6 top-4 font-display text-xl font-bold tracking-widest ${s.banner.startsWith('OVER') ? 'text-gradient' : 'text-bad'}`}
            >
              {s.banner}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
        <span>
          <span className="kbd">Space</span> ends each word · <span className="kbd">Backspace</span> to fix · a wrong key breaks your combo
        </span>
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
