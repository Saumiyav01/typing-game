import { motion } from 'framer-motion'
import { RotateCcw } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PassageView } from '../../components/typing/PassageView'
import { TypingCapture } from '../../components/typing/TypingCapture'
import { GlassCard } from '../../components/ui/GlassCard'
import { displayChar } from '../../engine/chars'
import { aggregateStrokes } from '../../engine/metrics'
import { Passage } from '../../engine/passage'
import { Recorder } from '../../engine/recorder'
import { useRerender } from '../../hooks/useRerender'
import { nowWpm } from '../../modes/shared'

const LINES = [
  'precision beats raw speed when the clock is quiet',
  'patterns hide inside the noise of every keystroke',
  'steady rhythm turns practice into instinct',
  'the machine learns from every mistake you make',
]

const fresh = (i: number) => {
  const rec = new Recorder()
  return { rec, p: new Passage(LINES[i % LINES.length], rec), i }
}

/** Real, functional typing test — nothing is saved; it just shows what the engine sees live. */
export function TryItDemo() {
  const rerender = useRerender()
  const g = useRef(fresh(0))
  const [engaged, setEngaged] = useState(false)
  const { rec, p } = g.current
  const finished = p.done

  const reset = () => {
    g.current = fresh(g.current.i + 1)
    rerender()
  }
  const onChar = (ch: string) => {
    if (p.done) return
    p.type(ch)
    rerender()
  }

  const elapsed = rec.started ? rec.now() : 0
  const acc = rec.strokes.length ? (rec.correct / rec.strokes.length) * 100 : 100
  const agg = aggregateStrokes(rec.strokes)
  const slow = Object.entries(agg.keyStats)
    .filter(([k, v]) => v.n >= 2 && k.length === 1 && k !== ' ')
    .map(([k, v]) => ({ k, avg: v.ms / v.n, miss: v.miss, n: v.n }))
    .sort((a, b) => b.miss - a.miss || b.avg - a.avg)[0]
  const confusion = Object.entries(agg.confusions).sort((a, b) => b[1] - a[1])[0]

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <TypingCapture active={engaged && !finished} onChar={onChar} onBackspace={() => p.backspace() && rerender()} className="lg:col-span-3">
        <GlassCard className="relative p-6 sm:p-8" glow={engaged}>
          <div className="mb-5 flex items-center justify-between text-xs uppercase tracking-widest text-slate-400">
            <span>Live demo · nothing is saved</span>
            <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-white/10 hover:text-white" aria-label="New sentence">
              <RotateCcw size={13} /> new line
            </button>
          </div>
          <PassageView target={p.target} typed={p.typed} />
          {!engaged && (
            <button type="button" onClick={() => setEngaged(true)} className="absolute inset-0 z-10 grid place-items-center rounded-2xl bg-void/60 text-base font-medium text-white backdrop-blur-[2px]">
              <span className="rounded-xl border border-white/20 bg-white/10 px-5 py-2.5">Click here, then just start typing</span>
            </button>
          )}
          {finished && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              <span className="text-sm text-good">Done — {nowWpm(rec.correct, elapsed).toFixed(0)} WPM at {acc.toFixed(0)}%.</span>
              <div className="flex gap-2">
                <button type="button" onClick={reset} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/20">
                  Another line
                </button>
                <Link to="/play" className="rounded-lg bg-gradient-to-r from-accent to-accent2 px-3 py-1.5 text-sm font-semibold text-void">
                  Play for real
                </Link>
              </div>
            </motion.div>
          )}
        </GlassCard>
      </TypingCapture>

      <GlassCard className="p-6 lg:col-span-2">
        <div className="mb-4 text-xs uppercase tracking-widest text-slate-400">What the engine sees, live</div>
        <div className="grid grid-cols-3 gap-3 text-center">
          <div className="rounded-xl bg-white/5 p-3">
            <div className="font-display text-3xl font-bold tabular-nums text-accent2">{nowWpm(rec.correct, elapsed).toFixed(0)}</div>
            <div className="text-[10px] uppercase tracking-widest text-slate-500">net wpm</div>
          </div>
          <div className="rounded-xl bg-white/5 p-3">
            <div className={`font-display text-3xl font-bold tabular-nums ${acc >= 95 ? 'text-good' : acc < 85 ? 'text-bad' : 'text-white'}`}>{acc.toFixed(0)}%</div>
            <div className="text-[10px] uppercase tracking-widest text-slate-500">accuracy</div>
          </div>
          <div className="rounded-xl bg-white/5 p-3">
            <div className="font-display text-3xl font-bold tabular-nums text-white">{rec.strokes.length}</div>
            <div className="text-[10px] uppercase tracking-widest text-slate-500">keystrokes</div>
          </div>
        </div>
        <ul className="mt-5 space-y-2 text-sm text-slate-300">
          <li>
            <span className="text-slate-500">Trouble key: </span>
            {slow && slow.miss > 0 ? (
              <b className="font-mono text-bad">
                {displayChar(slow.k)} ({slow.miss} miss{slow.miss > 1 ? 'es' : ''})
              </b>
            ) : (
              <span className="text-slate-400">none yet — type a few lines</span>
            )}
          </li>
          <li>
            <span className="text-slate-500">Top confusion: </span>
            {confusion ? (
              <b className="font-mono text-warn">
                {displayChar(confusion[0].split('>')[0])} → {displayChar(confusion[0].split('>')[1])}
              </b>
            ) : (
              <span className="text-slate-400">no wrong keys so far</span>
            )}
          </li>
          <li>
            <span className="text-slate-500">Slowest key: </span>
            {rec.strokes.length > 5 ? (
              (() => {
                const k = Object.entries(agg.keyStats)
                  .filter(([c, v]) => c.length === 1 && c !== ' ' && v.n >= 1 && v.ms > 0)
                  .sort((a, b) => b[1].ms / b[1].n - a[1].ms / a[1].n)[0]
                return k ? <b className="font-mono text-white">{k[0]} ({Math.round(k[1].ms / k[1].n)} ms)</b> : <span className="text-slate-400">—</span>
              })()
            ) : (
              <span className="text-slate-400">needs a few more keystrokes</span>
            )}
          </li>
        </ul>
        <p className="mt-5 text-xs leading-relaxed text-slate-500">In the real game these signals are stored across sessions, ranked statistically and turned into targeted drills.</p>
      </GlassCard>
    </div>
  )
}
