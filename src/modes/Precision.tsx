import { motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { Passage } from '../engine/passage'
import { scorePrecision } from '../engine/precision'
import { Recorder } from '../engine/recorder'
import { PRECISION_PROMPTS } from '../engine/words'
import { shuffle } from '../lib/rng'
import { TypingCapture } from '../components/typing/TypingCapture'
import { PassageView } from '../components/typing/PassageView'
import { BurstLayer, useBursts } from '../components/fx/Burst'
import { useRerender } from '../hooks/useRerender'
import { HudStat, Segmented, nowWpm, type PlayProps, type SetupProps } from './shared'

export interface PrecisionConfig {
  prompts: 4 | 6 | 8
}
export const precisionDefaults: PrecisionConfig = { prompts: 4 }

export function PrecisionSetup({ config, setConfig }: SetupProps<PrecisionConfig>) {
  return (
    <Segmented
      label="Prompts"
      value={config.prompts}
      onChange={(prompts) => setConfig({ ...config, prompts })}
      options={[
        { value: 4, label: '4 (short)' },
        { value: 6, label: '6' },
        { value: 8, label: '8 (long)' },
      ]}
    />
  )
}

export function PrecisionPlay({ config, onFinish, onQuit }: PlayProps<PrecisionConfig>) {
  const rerender = useRerender()
  const rec = useRef(new Recorder()).current
  const prompts = useRef(shuffle(PRECISION_PROMPTS).slice(0, config.prompts)).current
  const g = useRef({ idx: 0, passage: new Passage(prompts[0], rec), uncorrected: 0, flawless: 0, bestFlawless: 0, startedAt: 0, done: false, flash: 0 })
  const s = g.current
  const { items, fire } = useBursts()
  const [, bump] = useState(0)

  const finish = (completed: boolean) => {
    if (s.done) return
    s.done = true
    const sc = scorePrecision(rec.strokes, s.uncorrected)
    onFinish({
      mode: 'precision',
      startedAt: s.startedAt || Date.now(),
      durationMs: Math.max(1, rec.now()),
      recorder: rec,
      score: sc.score,
      difficulty: 50 + Math.min(40, sc.accuracy / 3),
      completed,
      meta: {
        grade: sc.grade,
        penalty: sc.penalty,
        uncorrected: sc.uncorrected,
        repeated: sc.repeated.slice(0, 5).map((r) => `${r.char}×${r.misses}`).join(' '),
        bestFlawless: s.bestFlawless,
        prompts: prompts.length,
      },
    })
  }

  const onChar = (ch: string) => {
    if (s.done) return
    if (!s.startedAt) {
      s.startedAt = Date.now()
      rec.start()
    }
    const p = s.passage
    if (p.done) return // submit with Enter, or Backspace to fix
    const before = p.errors
    if (!p.type(ch)) return
    if (p.errors > before) {
      s.flawless = 0
      s.flash++
    } else {
      s.flawless++
      s.bestFlawless = Math.max(s.bestFlawless, s.flawless)
    }
    rerender()
  }

  const submit = () => {
    const p = s.passage
    if (!p.done || s.done) return
    s.uncorrected += p.wrongIndices.length
    fire(50, 40, { big: p.perfect })
    if (s.idx + 1 >= prompts.length) {
      finish(true)
      return
    }
    s.idx++
    s.passage = new Passage(prompts[s.idx], rec)
    bump((n) => n + 1)
    rerender()
  }

  const p = s.passage
  const total = rec.strokes.length
  const acc = total ? (rec.correct / total) * 100 : 100
  const live = scorePrecision(rec.strokes, s.uncorrected)

  return (
    <TypingCapture
      active={!s.done}
      onChar={onChar}
      onBackspace={() => p.backspace() && rerender()}
      onEnter={submit}
      onEscape={() => finish(false)}
      className="mx-auto w-full max-w-4xl"
    >
      <BurstLayer items={items} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex gap-6">
          <HudStat label="Precision" value={`${acc.toFixed(1)}%`} tone={acc >= 98 ? 'good' : acc < 92 ? 'bad' : 'default'} />
          <HudStat label="Score" value={live.score} tone="accent" />
          <HudStat label="Penalty" value={`−${live.penalty}`} tone={live.penalty ? 'bad' : 'default'} />
          <HudStat label="Flawless run" value={s.flawless} tone="good" />
        </div>
        <div className="text-right text-xs text-slate-400">
          Prompt <b className="text-white">{s.idx + 1}</b> / {prompts.length} · {nowWpm(rec.correct, rec.started ? rec.now() : 0).toFixed(0)} WPM
        </div>
      </div>
      <div key={s.flash} className={`rounded-2xl border bg-ink-800/70 p-6 backdrop-blur sm:p-10 ${s.flash && p.errors ? 'border-bad/40' : 'border-white/10'}`}>
        <PassageView target={p.target} typed={p.typed} />
        <div className="mt-6 h-6 text-sm">
          {p.done && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={p.perfect ? 'text-good' : 'text-warn'}>
              {p.perfect ? 'Flawless — press Enter to submit.' : `${p.wrongIndices.length} uncorrected error${p.wrongIndices.length > 1 ? 's' : ''}: fix them with Backspace (each left in costs 25 pts), or press Enter to submit anyway.`}
            </motion.div>
          )}
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
        <span>Accuracy is cubed in your score. Missing the same key again costs 1.5× more each time.</span>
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
