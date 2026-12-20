import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { roundConfig, scoreRound, strokesFromAlignment, type RoundScore } from '../engine/blindfold'
import { Recorder } from '../engine/recorder'
import { BLINDFOLD_SENTENCES } from '../engine/words'
import { clamp } from '../lib/rng'
import { TypingCapture } from '../components/typing/TypingCapture'
import { PassageView } from '../components/typing/PassageView'
import { ProgressBar } from '../components/ui/ProgressBar'
import { useRerender } from '../hooks/useRerender'
import { HudStat, Segmented, type PlayProps, type SetupProps } from './shared'

export interface BlindfoldConfig {
  tier: 0 | 1 | 2
}
export const blindfoldDefaults: BlindfoldConfig = { tier: 0 }
const ROUNDS = 5

export function BlindfoldSetup({ config, setConfig }: SetupProps<BlindfoldConfig>) {
  return (
    <Segmented
      label="Memory difficulty"
      value={config.tier}
      onChange={(tier) => setConfig({ ...config, tier })}
      options={[
        { value: 0, label: 'Easy · long glance' },
        { value: 1, label: 'Medium' },
        { value: 2, label: 'Hard · blink' },
      ]}
    />
  )
}

type Phase = 'show' | 'recall' | 'feedback'
const wordCount = (s: string) => s.split(' ').length

export function BlindfoldPlay({ config, onFinish, onQuit }: PlayProps<BlindfoldConfig>) {
  const rerender = useRerender()
  const rec = useRef(new Recorder()).current
  const sentences = useMemo(() => {
    const sorted = [...BLINDFOLD_SENTENCES].sort((a, b) => wordCount(a) - wordCount(b) || a.length - b.length)
    const offset = [0, 3, 6][config.tier]
    return Array.from({ length: ROUNDS }, (_, r) => {
      const i = clamp(offset + r * 2 + Math.floor(Math.random() * 2), 0, sorted.length - 1)
      return sorted[i]
    })
  }, [config.tier])

  const g = useRef({
    round: 0,
    phase: 'show' as Phase,
    typed: '',
    times: [] as number[],
    typingMs: 0,
    recallStart: 0,
    firstKey: false,
    scores: [] as RoundScore[],
    totalScore: 0,
    startedAt: Date.now(),
    done: false,
    showStart: performance.now(),
  })
  const s = g.current
  const target = sentences[s.round]
  const cfg = roundConfig(s.round, config.tier, wordCount(target))
  const barRef = useRef<HTMLDivElement>(null)
  const [, bump] = useState(0)

  const finish = (completed: boolean) => {
    if (s.done) return
    s.done = true
    const sims = s.scores.map((x) => x.similarity)
    const recall = sims.length ? (sims.reduce((a, b) => a + b, 0) / sims.length) * 100 : 0
    onFinish({
      mode: 'blindfold',
      startedAt: s.startedAt,
      durationMs: Math.max(1, s.typingMs),
      recorder: rec,
      score: s.totalScore,
      difficulty: [30, 55, 80][config.tier],
      completed,
      meta: { recall: Math.round(recall), rounds: s.scores.length, tier: config.tier, bestRound: Math.max(0, ...s.scores.map((x) => Math.round(x.similarity * 100))) },
    })
  }

  const startRecall = () => {
    if (s.phase !== 'show') return
    s.phase = 'recall'
    s.recallStart = performance.now()
    s.typed = ''
    s.times = []
    s.firstKey = false
    bump((n) => n + 1)
  }

  // "show" phase countdown
  useEffect(() => {
    if (s.phase !== 'show' || s.done) return
    s.showStart = performance.now()
    let raf = 0
    const loop = () => {
      const t = performance.now() - s.showStart
      if (barRef.current) barRef.current.style.transform = `scaleX(${Math.max(0, 1 - t / cfg.displayMs)})`
      if (t >= cfg.displayMs) startRecall()
      else raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.round, s.phase])

  const submit = () => {
    if (s.phase !== 'recall' || !s.typed.length) return
    const spent = performance.now() - s.recallStart
    s.typingMs += spent
    for (const st of strokesFromAlignment(target, s.typed, s.times)) rec.push(st)
    const sc = scoreRound(target, s.typed, wordCount(target), cfg.displayMs)
    s.scores.push(sc)
    s.totalScore += sc.score
    s.phase = 'feedback'
    bump((n) => n + 1)
  }

  const next = () => {
    if (s.phase !== 'feedback') return
    if (s.round + 1 >= ROUNDS) {
      finish(true)
      return
    }
    s.round++
    s.phase = 'show'
    s.typed = ''
    bump((n) => n + 1)
  }

  const onChar = (ch: string) => {
    if (s.done) return
    if (s.phase === 'show') return startRecall()
    if (s.phase === 'feedback') return
    if (ch === '\n' || s.typed.length >= target.length + 12) return
    // typing clock excludes the memorise phase, so WPM reflects recall typing only
    const typingNow = s.typingMs + (performance.now() - s.recallStart)
    if (!s.firstKey) {
      s.firstKey = true
      rec.reactions.push(performance.now() - s.recallStart) // sentence hidden → first key
    }
    s.typed += ch
    s.times.push(typingNow)
    rerender()
  }

  const last = s.scores[s.scores.length - 1]
  const recallPct = s.scores.length ? (s.scores.reduce((a, b) => a + b.similarity, 0) / s.scores.length) * 100 : 0

  return (
    <TypingCapture
      active={!s.done}
      onChar={onChar}
      onBackspace={() => {
        if (s.phase === 'recall' && s.typed.length) {
          s.typed = s.typed.slice(0, -1)
          s.times.pop()
          rec.noteCorrection()
          rerender()
        }
      }}
      onEnter={() => (s.phase === 'show' ? startRecall() : s.phase === 'recall' ? submit() : next())}
      onEscape={() => finish(false)}
      className="mx-auto w-full max-w-3xl"
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex gap-6">
          <HudStat label="Round" value={`${Math.min(s.round + 1, ROUNDS)} / ${ROUNDS}`} tone="accent" />
          <HudStat label="Score" value={s.totalScore.toLocaleString()} />
          <HudStat label="Recall" value={s.scores.length ? `${recallPct.toFixed(0)}%` : '—'} tone={recallPct >= 85 ? 'good' : 'default'} />
        </div>
        <div className="text-right text-xs text-slate-400">
          {wordCount(target)} words · glance {(cfg.displayMs / 1000).toFixed(1)}s
        </div>
      </div>

      <div className="relative min-h-[16rem] overflow-hidden rounded-2xl border border-white/10 bg-ink-800/70 p-6 backdrop-blur sm:p-10">
        <AnimatePresence mode="wait">
          {s.phase === 'show' && (
            <motion.div key={`show${s.round}`} initial={{ opacity: 0, filter: 'blur(10px)' }} animate={{ opacity: 1, filter: 'blur(0px)' }} exit={{ opacity: 0, filter: 'blur(14px)' }}>
              <div className="mb-4 text-xs font-medium uppercase tracking-[0.25em] text-accent2">Memorise</div>
              <p className="font-display text-2xl leading-relaxed text-white sm:text-3xl">{target}</p>
              <div className="mt-8 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div ref={barRef} className="h-full origin-left rounded-full bg-gradient-to-r from-accent to-accent2" />
              </div>
              <div className="mt-3 text-xs text-slate-500">
                Press <span className="kbd">Enter</span> to hide it early.
              </div>
            </motion.div>
          )}
          {s.phase === 'recall' && (
            <motion.div key="recall" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="mb-4 text-xs font-medium uppercase tracking-[0.25em] text-warn">Type it from memory</div>
              <div className="min-h-[7rem] whitespace-pre-wrap break-words font-mono text-2xl text-white">
                {s.typed}
                <span className="tv-caret">&nbsp;</span>
              </div>
              <div className="mt-6 flex items-center justify-between text-xs text-slate-500">
                <span>No hints — {s.typed.length} / {target.length} chars</span>
                <button type="button" onClick={submit} disabled={!s.typed.length} className="rounded-lg bg-white/10 px-3 py-1.5 text-slate-200 hover:bg-white/20 disabled:opacity-40">
                  Submit <span className="kbd ml-1">Enter</span>
                </button>
              </div>
            </motion.div>
          )}
          {s.phase === 'feedback' && last && (
            <motion.div key="fb" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="mb-3 flex items-end justify-between">
                <div className="text-xs font-medium uppercase tracking-[0.25em] text-good">Round {s.round + 1} result</div>
                <div className="font-display text-3xl font-bold text-gradient">+{last.score}</div>
              </div>
              <div className="mb-1 text-[11px] uppercase tracking-widest text-slate-500">Original vs. yours</div>
              <PassageView target={target} typed={s.typed} className="!text-lg" />
              <div className="mt-5 grid grid-cols-3 gap-3 text-center text-sm">
                <div className="rounded-xl bg-white/5 p-3">
                  <div className="font-display text-xl text-white">{(last.similarity * 100).toFixed(0)}%</div>
                  <div className="text-xs text-slate-400">similarity</div>
                </div>
                <div className="rounded-xl bg-white/5 p-3">
                  <div className="font-display text-xl text-white">{(last.completion * 100).toFixed(0)}%</div>
                  <div className="text-xs text-slate-400">completion</div>
                </div>
                <div className="rounded-xl bg-white/5 p-3">
                  <div className="font-display text-xl text-white">×{last.difficulty.toFixed(2)}</div>
                  <div className="text-xs text-slate-400">memory difficulty</div>
                </div>
              </div>
              <div className="mt-5 flex justify-end">
                <button type="button" onClick={next} className="rounded-xl bg-gradient-to-r from-accent to-accent2 px-5 py-2 text-sm font-semibold text-void shadow-glow">
                  {s.round + 1 >= ROUNDS ? 'Finish' : 'Next sentence'} <span className="kbd ml-1 !text-void/70">Enter</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="mt-4">
        <ProgressBar value={(s.round + (s.phase === 'feedback' ? 1 : 0)) / ROUNDS} height="h-1" />
      </div>
      <div className="mt-3 flex justify-end text-xs text-slate-500">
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
