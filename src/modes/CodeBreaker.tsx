import { AnimatePresence, motion } from 'framer-motion'
import { useEffect, useMemo, useRef, useState } from 'react'
import { charCategory } from '../engine/chars'
import { CODE_LEVELS, LANGUAGES, pickRun, type CodeLevel, type Language } from '../engine/code'
import { Passage } from '../engine/passage'
import { Recorder } from '../engine/recorder'
import { TypingCapture } from '../components/typing/TypingCapture'
import { PassageView } from '../components/typing/PassageView'
import { BurstLayer, useBursts } from '../components/fx/Burst'
import { useRerender } from '../hooks/useRerender'
import { HudStat, Segmented, nowWpm, type PlayProps, type SetupProps } from './shared'

export interface CodeBreakerConfig {
  lang: Language
  level: CodeLevel
}
export const codeBreakerDefaults: CodeBreakerConfig = { lang: 'python', level: 'easy' }
const RUN = 3

export function CodeBreakerSetup({ config, setConfig }: SetupProps<CodeBreakerConfig>) {
  return (
    <div className="flex flex-wrap gap-6">
      <Segmented label="Language" value={config.lang} onChange={(lang) => setConfig({ ...config, lang })} options={LANGUAGES.map((l) => ({ value: l.id, label: l.label }))} />
      <Segmented label="Difficulty" value={config.level} onChange={(level) => setConfig({ ...config, level })} options={CODE_LEVELS.map((l) => ({ value: l, label: l[0].toUpperCase() + l.slice(1) }))} />
    </div>
  )
}

export function CodeBreakerPlay({ config, startLevel, onFinish, onQuit }: PlayProps<CodeBreakerConfig>) {
  const rerender = useRerender()
  const snippets = useMemo(() => pickRun(config.lang, config.level, RUN), [config.lang, config.level])
  const rec = useRef(new Recorder()).current
  const st = useRef({ idx: 0, completed: 0, passage: new Passage(snippets[0].code, rec), startedAt: 0, done: false, shake: 0 })
  const s = st.current
  const { items, fire } = useBursts()
  const [, tick] = useState(0)

  useEffect(() => {
    const id = window.setInterval(() => s.startedAt && !s.done && tick((n) => n + 1), 500)
    return () => window.clearInterval(id)
  }, [s])

  const finish = (completedAll: boolean) => {
    if (s.done) return
    s.done = true
    const sym = rec.strokes.filter((k) => ['punct', 'symbol'].includes(charCategory(k.expected)))
    const symAcc = sym.length ? (sym.filter((k) => k.ok).length / sym.length) * 100 : 100
    const acc = rec.strokes.length ? rec.correct / rec.strokes.length : 1
    onFinish({
      mode: 'code-breaker',
      startedAt: s.startedAt || Date.now(),
      durationMs: Math.max(1, rec.now()),
      recorder: rec,
      score: rec.correct * 10 * (0.5 + acc) + s.completed * 200,
      difficulty: Math.max(startLevel, { easy: 25, medium: 55, hard: 80 }[config.level]),
      completed: completedAll,
      meta: { snippets: s.completed, lang: config.lang, level: config.level, symbolAccuracy: Math.round(symAcc) },
    })
  }

  const typeChar = (ch: string) => {
    if (s.done) return
    if (!s.startedAt) {
      s.startedAt = Date.now()
      rec.start()
    }
    const p = s.passage
    const before = p.errors
    if (!p.type(ch)) return
    if (p.errors > before) s.shake++
    if (p.perfect) {
      s.completed++
      fire(50, 40, { big: true })
      if (s.idx + 1 >= snippets.length) {
        finish(true)
      } else {
        s.idx++
        s.passage = new Passage(snippets[s.idx].code, rec)
      }
    }
    rerender()
  }

  const p = s.passage
  const sn = snippets[Math.min(s.idx, snippets.length - 1)]
  const lang = LANGUAGES.find((l) => l.id === config.lang)!
  const elapsed = rec.started ? rec.now() : 0
  const acc = rec.strokes.length ? (rec.correct / rec.strokes.length) * 100 : 100
  const syms = rec.strokes.filter((k) => ['punct', 'symbol'].includes(charCategory(k.expected)))
  const symAcc = syms.length ? (syms.filter((k) => k.ok).length / syms.length) * 100 : 100
  const stuck = p.done && !p.perfect

  return (
    <TypingCapture
      active={!s.done}
      onChar={typeChar}
      onBackspace={() => p.backspace() && rerender()}
      onEnter={() => typeChar('\n')}
      onTab={() => {
        typeChar(' ')
        typeChar(' ')
      }}
      onEscape={() => finish(false)}
      className="mx-auto w-full max-w-4xl"
    >
      <BurstLayer items={items} />
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex gap-6">
          <HudStat label="WPM" value={nowWpm(rec.correct, elapsed).toFixed(0)} tone="accent" />
          <HudStat label="Accuracy" value={`${acc.toFixed(0)}%`} tone={acc >= 95 ? 'good' : acc < 85 ? 'bad' : 'default'} />
          <HudStat label="Symbols" value={`${symAcc.toFixed(0)}%`} tone={symAcc >= 95 ? 'good' : symAcc < 85 ? 'bad' : 'default'} />
        </div>
        <div className="flex items-center gap-3">
          {snippets.map((_, i) => (
            <div key={i} className={`h-2.5 w-10 rounded-full ${i < s.completed ? 'bg-good shadow-[0_0_10px_#3df5a7]' : i === s.idx ? 'bg-accent2' : 'bg-white/10'}`} />
          ))}
        </div>
      </div>
      <motion.div key={s.shake} animate={s.shake ? { x: [0, -4, 4, -2, 0] } : undefined} transition={{ duration: 0.2 }} className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b16] shadow-glow">
        <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-4 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-bad/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-warn/80" />
            <span className="h-2.5 w-2.5 rounded-full bg-good/80" />
            <span className="ml-3 text-slate-400">{sn.title}</span>
          </div>
          <span className="rounded-md px-2 py-0.5 font-semibold" style={{ color: lang.color, background: `${lang.color}22` }}>
            {lang.label}
          </span>
        </div>
        <div className="p-6 sm:p-8">
          <PassageView target={p.target} typed={p.typed} code />
        </div>
        <AnimatePresence>
          {stuck && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="border-t border-bad/30 bg-bad/10 px-6 py-2 text-sm text-bad">
              Syntax errors remain — press Backspace and fix the highlighted characters to continue.
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
      <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
        <span>
          <span className="kbd">Enter</span> new line · <span className="kbd">Tab</span> = 2 spaces · every bracket and operator counts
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
