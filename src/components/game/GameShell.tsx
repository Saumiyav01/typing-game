import { AnimatePresence, motion } from 'framer-motion'
import { Gauge, Info, Play, Target } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { recommendStartLevel } from '../../engine/adaptive'
import { buildSession, MIN_STROKES_TO_RECORD, type RawResult } from '../../engine/session'
import { isModeId, MODES } from '../../modes/registry'
import { store, useStore } from '../../storage/store'
import type { CommitResult } from '../../game/rewards'
import { analyzeWeaknesses, drillPreview } from '../../intelligence/weakness'
import { Button } from '../ui/Button'
import { GlassCard } from '../ui/GlassCard'
import { Icon } from '../ui/icons'
import { ResultsScreen } from './ResultsScreen'

type Stage = 'setup' | 'countdown' | 'playing' | 'results' | 'tooShort'

export function GameShell() {
  const { mode } = useParams()
  if (!isModeId(mode)) return <Navigate to="/play" replace />
  return <Shell key={mode} modeId={mode} />
}

function Shell({ modeId }: { modeId: keyof typeof MODES }) {
  const def = MODES[modeId]
  const nav = useNavigate()
  const [params] = useSearchParams()
  const state = useStore()
  const [config, setConfig] = useState(def.defaults)
  const [stage, setStage] = useState<Stage>('setup')
  const [runId, setRunId] = useState(0)
  const [result, setResult] = useState<CommitResult | null>(null)

  const focus = useMemo(
    () => (modeId === 'neural-rush' ? (params.get('drill') ?? '').toLowerCase().replace(/[^a-z]/g, '').split('').filter((c, i, a) => a.indexOf(c) === i).slice(0, 6) : []),
    [params, modeId],
  )
  const forMode = state.sessions.filter((s) => s.mode === modeId)
  const rec = useMemo(() => recommendStartLevel(forMode.length >= 2 ? forMode : state.sessions), [forMode, state.sessions])
  const weak = useMemo(() => analyzeWeaknesses(state.sessions), [state.sessions])

  const start = useCallback(() => {
    setStage('countdown')
  }, [])

  const onFinish = useCallback((raw: RawResult) => {
    if (raw.recorder.strokes.length < MIN_STROKES_TO_RECORD) {
      setStage('tooShort')
      return
    }
    setResult(store.commitSession(buildSession(raw)))
    setStage('results')
  }, [])

  const retry = () => {
    setResult(null)
    setRunId((n) => n + 1)
    setStage('countdown')
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-8 sm:px-6">
      <AnimatePresence mode="wait">
        {stage === 'setup' && (
          <motion.div key="setup" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
            <div className="grid gap-6 lg:grid-cols-5">
              <div className="lg:col-span-3">
                <div className={`mb-4 inline-flex items-center gap-3 rounded-2xl bg-gradient-to-r ${def.meta.gradient} px-4 py-2`}>
                  <Icon name={def.meta.icon} size={20} className="text-accent2" />
                  <span className="text-xs font-medium uppercase tracking-[0.3em] text-slate-200">{def.meta.pressure ? 'Pressure mode' : 'Calm mode'}</span>
                </div>
                <h1 className="font-display text-5xl font-bold text-white sm:text-6xl">{def.meta.name}</h1>
                <p className="mt-2 text-lg text-accent2">{def.meta.tagline}</p>
                <p className="mt-4 max-w-xl text-slate-300">{def.meta.description}</p>
                <ul className="mt-5 space-y-2 text-sm text-slate-300">
                  {def.meta.rules.map((r) => (
                    <li key={r} className="flex gap-2">
                      <Target size={16} className="mt-0.5 shrink-0 text-accent" />
                      {r}
                    </li>
                  ))}
                </ul>
                {def.Setup && (
                  <div className="mt-6">
                    <def.Setup config={config} setConfig={setConfig} />
                  </div>
                )}
                <div className="mt-8 flex items-center gap-3">
                  <Button onClick={start} size="lg">
                    <Play size={18} /> Start run
                  </Button>
                  <Button to="/play" variant="ghost" size="lg">
                    Back
                  </Button>
                </div>
              </div>

              <div className="space-y-4 lg:col-span-2">
                <GlassCard className="p-5">
                  <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-widest text-slate-400">
                    <Gauge size={14} /> Adaptive engine
                  </div>
                  <div className="flex items-end gap-3">
                    <div className="font-display text-5xl font-bold text-gradient">{rec.level}</div>
                    <div className="pb-1 text-sm text-slate-400">starting difficulty / 100</div>
                  </div>
                  <p className="mt-2 text-sm text-slate-300">{rec.explanation}</p>
                  {rec.rating && (
                    <div className="mt-3 space-y-1.5">
                      {rec.rating.factors.map((f) => (
                        <div key={f.key} className="flex items-center gap-2 text-xs">
                          <span className="w-28 shrink-0 text-slate-400">{f.label}</span>
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent2" style={{ width: `${f.score * 100}%` }} />
                          </div>
                          <span className="w-20 shrink-0 text-right tabular-nums text-slate-300">{f.value}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </GlassCard>
                {focus.length > 0 && (
                  <GlassCard className="border-accent/40 p-5">
                    <div className="mb-1 flex items-center gap-2 text-xs uppercase tracking-widest text-accent2">
                      <Target size={14} /> Targeted drill
                    </div>
                    <p className="text-sm text-slate-300">
                      Words will be weighted toward <b className="font-mono text-white">{focus.join(' ').toUpperCase()}</b>.
                    </p>
                    <p className="mt-2 font-mono text-sm text-slate-400">{drillPreview(focus, 8).join(' · ')}</p>
                  </GlassCard>
                )}
                {focus.length === 0 && modeId === 'neural-rush' && weak.recommendations.some((r) => r.focus.length) && (
                  <GlassCard className="p-5">
                    <div className="mb-1 flex items-center gap-2 text-xs uppercase tracking-widest text-slate-400">
                      <Info size={14} /> Suggested drill
                    </div>
                    <p className="text-sm text-slate-300">{weak.recommendations.find((r) => r.focus.length)!.title}</p>
                    <div className="mt-3">
                      <Button size="sm" variant="outline" onClick={() => nav(`/play/neural-rush?drill=${weak.recommendations.find((r) => r.focus.length)!.focus.join('')}`)}>
                        Drill these keys
                      </Button>
                    </div>
                  </GlassCard>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {stage === 'countdown' && <Countdown key={`cd${runId}`} onDone={() => setStage('playing')} />}

        {stage === 'playing' && (
          <motion.div key={`play${runId}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <def.Play config={config} startLevel={rec.level} focus={focus} onFinish={onFinish} onQuit={() => setStage('setup')} />
          </motion.div>
        )}

        {stage === 'tooShort' && (
          <motion.div key="short" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mx-auto max-w-lg py-24 text-center">
            <h2 className="font-display text-3xl font-bold text-white">Run too short to analyse</h2>
            <p className="mt-3 text-slate-400">Fewer than {MIN_STROKES_TO_RECORD} keystrokes were recorded, so nothing was saved and your stats are unchanged.</p>
            <div className="mt-6 flex justify-center gap-3">
              <Button onClick={retry}>Try again</Button>
              <Button to="/play" variant="ghost">
                Back to Arena
              </Button>
            </div>
          </motion.div>
        )}

        {stage === 'results' && result && (
          <motion.div key="results" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <ResultsScreen meta={def.meta} result={result} onRetry={retry} />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Countdown({ onDone }: { onDone: () => void }) {
  const [n, setN] = useState(3)
  // one tick per second; the effect lives in the motion callback so there is no stray timer
  return (
    <motion.div key="cd" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid min-h-[50vh] place-items-center">
      <AnimatePresence mode="wait">
        <motion.div
          key={n}
          initial={{ scale: 2.2, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ duration: 0.45 }}
          onAnimationComplete={() => {
            window.setTimeout(() => (n > 0 ? setN(n - 1) : onDone()), 260)
          }}
          className="text-gradient font-display text-9xl font-bold"
        >
          {n === 0 ? 'GO' : n}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  )
}
