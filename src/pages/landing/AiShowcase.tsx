import { BrainCircuit, Dna, LineChart as LineIcon, MessageSquareText, ScanSearch } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { DnaRadar } from '../../components/charts/DnaRadar'
import { GlassCard } from '../../components/ui/GlassCard'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { displayChar } from '../../engine/chars'
import { expectedCps, rateSession } from '../../engine/adaptive'
import { computeDNA } from '../../intelligence/dna'
import { analyzeWeaknesses } from '../../intelligence/weakness'
import { useStore } from '../../storage/store'

function Slider({ label, value, min, max, step = 1, unit, onChange }: { label: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <div className="mb-1 flex justify-between text-xs text-slate-400">
        <span>{label}</span>
        <span className="tabular-nums text-white">
          {value}
          {unit}
        </span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[rgb(var(--accent))]" aria-label={label} />
    </label>
  )
}

/** The slider panel calls the same `rateSession` the game uses — it is the real algorithm, not an illustration. */
function AdaptiveLab() {
  const [wpm, setWpm] = useState(55)
  const [acc, setAcc] = useState(94)
  const r = useMemo(() => rateSession({ wpm, accuracy: acc, errorRate: 100 - acc }), [wpm, acc])
  return (
    <GlassCard className="p-6">
      <div className="mb-1 flex items-center gap-2 font-display text-lg font-semibold text-white">
        <BrainCircuit size={18} className="text-accent2" /> Adaptive difficulty — try the real algorithm
      </div>
      <p className="mb-5 text-sm text-slate-400">Move the sliders. This panel runs the exact scoring function the game uses to set your starting level.</p>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-5">
          <Slider label="Recent WPM" value={wpm} min={10} max={120} unit=" wpm" onChange={setWpm} />
          <Slider label="Accuracy" value={acc} min={70} max={100} unit="%" onChange={setAcc} />
          <div className="rounded-xl bg-white/5 p-4">
            <div className="text-[11px] uppercase tracking-widest text-slate-500">Resulting rating</div>
            <div className="text-gradient font-display text-5xl font-bold tabular-nums">{r.rating.toFixed(0)}</div>
            <div className="text-xs text-slate-400">The live engine then keeps you near a 72% success “flow” zone — at this level words arrive at ~{(expectedCps(r.rating) * 12).toFixed(0)} WPM pace.</div>
          </div>
        </div>
        <div className="space-y-3">
          {r.factors.map((f) => (
            <div key={f.key}>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-slate-300">{f.label} <span className="text-slate-500">({f.value})</span></span>
                <span className="tabular-nums text-slate-400">weight {(f.weight * 100).toFixed(0)}% → {f.contribution.toFixed(1)} pts</span>
              </div>
              <ProgressBar value={f.score} height="h-1.5" />
            </div>
          ))}
        </div>
      </div>
    </GlassCard>
  )
}

export function AiShowcase() {
  const { sessions } = useStore()
  const dna = useMemo(() => computeDNA(sessions), [sessions])
  const weak = useMemo(() => analyzeWeaknesses(sessions), [sessions])
  const top = weak.confusions[0]

  return (
    <div className="space-y-5">
      <AdaptiveLab />
      <div className="grid gap-5 lg:grid-cols-3">
        <GlassCard className="p-6">
          <div className="mb-1 flex items-center gap-2 font-display text-lg font-semibold text-white">
            <Dna size={18} className="text-accent2" /> Personal Typing DNA
          </div>
          <p className="mb-2 text-sm text-slate-400">Six axes measured from your own keystrokes: speed, precision, consistency, rhythm, reaction and pressure.</p>
          {sessions.length ? (
            <>
              <DnaRadar axes={dna.axes} height={210} />
              <div className="text-center text-sm text-white">{dna.archetype.name}</div>
            </>
          ) : (
            <div className="grid h-[210px] place-items-center rounded-xl border border-dashed border-white/15 text-center text-sm text-slate-500">
              <span>
                Your radar appears here after your first run.
                <br />
                <Link to="/play" className="mt-2 inline-block text-accent2 hover:underline">
                  Play a session →
                </Link>
              </span>
            </div>
          )}
        </GlassCard>
        <GlassCard className="p-6">
          <div className="mb-1 flex items-center gap-2 font-display text-lg font-semibold text-white">
            <ScanSearch size={18} className="text-accent2" /> Weakness detection
          </div>
          <p className="mb-4 text-sm text-slate-400">Confusions, difficult letter pairs and weak character classes — ranked with empirical-Bayes shrinkage so rare keys aren’t over-judged.</p>
          {top ? (
            <div className="rounded-xl bg-white/5 p-4 text-sm text-slate-200">
              Your top confusion so far: <b className="font-mono text-warn">{displayChar(top.expected)} → {displayChar(top.typed)}</b> ({top.count}×).
              <Link to="/insights" className="mt-2 block text-accent2 hover:underline">
                See the full analysis →
              </Link>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/15 p-4 text-sm text-slate-500">
              {weak.totalAttempts ? 'No repeated confusion yet — keep playing and patterns will surface.' : 'Detected patterns will appear here once you have played.'}
            </div>
          )}
        </GlassCard>
        <GlassCard className="p-6">
          <div className="mb-1 flex items-center gap-2 font-display text-lg font-semibold text-white">
            <LineIcon size={18} className="text-accent2" /> Prediction & coach
          </div>
          <p className="mb-4 text-sm text-slate-400">A regression forecast with honest uncertainty, plus a local coach that cites the numbers behind each tip.</p>
          {dna.prediction.nextWpm ? (
            <div className="rounded-xl bg-white/5 p-4 text-sm text-slate-200">
              Estimated next session: <b className="text-white">{dna.prediction.nextWpm.point.toFixed(0)} WPM</b> ({dna.prediction.nextWpm.low.toFixed(0)}–{dna.prediction.nextWpm.high.toFixed(0)}, {dna.prediction.nextWpm.confidence} confidence).
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-white/15 p-4 text-sm text-slate-500">Forecasts need at least 5 sessions ({dna.sessions} so far). Until then the engine says so instead of guessing.</div>
          )}
          <div className="mt-3 flex items-start gap-2 text-xs text-slate-400">
            <MessageSquareText size={14} className="mt-0.5 shrink-0" /> After each run: “Your speed increased by 12%, but your accuracy dropped by 4%” — computed, not canned.
          </div>
        </GlassCard>
      </div>
    </div>
  )
}
