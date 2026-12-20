import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpCircle, Award, CalendarCheck, Flame, Lightbulb, ListChecks, Sparkles, TriangleAlert, Trophy } from 'lucide-react'
import { CATEGORY_LABEL } from '../../engine/chars'
import { CATEGORIES } from '../../engine/types'
import { levelFromXp } from '../../game/xp'
import type { CommitResult } from '../../game/rewards'
import { formatDuration } from '../../lib/time'
import { Sparkline } from '../charts/Sparkline'
import { Button } from '../ui/Button'
import { CountUp } from '../ui/CountUp'
import { GlassCard } from '../ui/GlassCard'
import { Icon } from '../ui/icons'
import { ProgressBar } from '../ui/ProgressBar'
import { Stat } from '../ui/Stat'
import type { ModeMeta } from '../../modes/shared'

interface Props {
  meta: ModeMeta
  result: CommitResult
  onRetry: () => void
}

const TONE = {
  win: { icon: Trophy, cls: 'border-good/30 bg-good/10 text-good' },
  warn: { icon: TriangleAlert, cls: 'border-warn/30 bg-warn/10 text-warn' },
  tip: { icon: Lightbulb, cls: 'border-accent2/30 bg-accent2/10 text-accent2' },
  info: { icon: Sparkles, cls: 'border-white/15 bg-white/5 text-slate-300' },
} as const

export function ResultsScreen({ meta, result, onRetry }: Props) {
  const { session: s } = result
  const leveled = result.levelAfter > result.levelBefore
  return (
    <div className="mx-auto w-full max-w-5xl">
      <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} className="mb-8 text-center">
        <div className="text-xs font-medium uppercase tracking-[0.4em] text-accent2">{meta.name} · run complete</div>
        <motion.h1 initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 16, delay: 0.1 }} className="text-gradient mt-2 font-display text-6xl font-bold sm:text-7xl">
          <CountUp value={s.score} duration={1200} />
        </motion.h1>
        <div className="mt-1 text-sm text-slate-400">score · {formatDuration(s.durationMs)}</div>
      </motion.div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Net WPM" value={s.wpm.toFixed(0)} sub={`${s.rawWpm.toFixed(0)} raw`} tone="accent" />
        <Stat label="Accuracy" value={`${s.accuracy.toFixed(1)}%`} sub={`${s.errors} error${s.errors === 1 ? '' : 's'} in ${s.chars} keys`} tone={s.accuracy >= 95 ? 'good' : s.accuracy < 85 ? 'bad' : 'default'} />
        <Stat label="Consistency" value={`${s.consistency.toFixed(0)}%`} sub="speed steadiness" />
        <Stat label="Reaction" value={s.reactionMs === null ? '—' : `${s.reactionMs} ms`} sub={s.reactionMs === null ? 'no stimulus in this mode' : 'to first key'} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <GlassCard className="p-5 lg:col-span-2">
          <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-widest text-slate-400">
            <span>Speed over the run</span>
            <span>peak {Math.max(0, ...s.wpmSeries).toFixed(0)} wpm</span>
          </div>
          <Sparkline values={s.wpmSeries} height={90} />
        </GlassCard>
        <GlassCard className="p-5">
          <div className="mb-3 text-xs uppercase tracking-widest text-slate-400">Run details</div>
          <dl className="space-y-1.5 text-sm">
            {Object.entries(s.meta)
              .filter(([, v]) => v !== '' && v !== undefined)
              .map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-slate-400">{k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}</dt>
                  <dd className="text-right font-medium text-white">{String(v)}</dd>
                </div>
              ))}
            <div className="flex justify-between gap-4">
              <dt className="text-slate-400">Final difficulty</dt>
              <dd className="font-medium text-white">{s.difficulty.toFixed(0)} / 100</dd>
            </div>
          </dl>
        </GlassCard>
      </div>

      {s.mode === 'precision' && (
        <GlassCard className="mt-4 p-5">
          <div className="mb-3 flex items-center justify-between">
            <div className="text-xs uppercase tracking-widest text-slate-400">Precision breakdown</div>
            <div className="font-display text-3xl font-bold text-gradient">Grade {String(s.meta.grade ?? '—')}</div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.filter((c) => s.catStats[c].n > 0).map((c) => {
              const v = s.catStats[c]
              const acc = (1 - v.miss / v.n) * 100
              return (
                <div key={c} className="rounded-xl bg-white/5 p-3">
                  <div className="mb-1 flex justify-between text-xs text-slate-400">
                    <span>{CATEGORY_LABEL[c]}</span>
                    <span className="tabular-nums text-white">{acc.toFixed(0)}%</span>
                  </div>
                  <ProgressBar value={acc / 100} tone={acc >= 97 ? 'good' : acc >= 90 ? 'accent' : 'bad'} height="h-1.5" />
                  <div className="mt-1 text-[11px] text-slate-500">{v.miss} miss / {v.n} keys</div>
                </div>
              )
            })}
          </div>
          <div className="mt-3 text-sm text-slate-300">
            Penalty <b className="text-bad">−{String(s.meta.penalty ?? 0)}</b> · uncorrected <b>{String(s.meta.uncorrected ?? 0)}</b> · best flawless streak <b>{String(s.meta.bestFlawless ?? 0)}</b>
            {s.meta.repeated ? <> · repeat offenders: <span className="font-mono text-warn">{String(s.meta.repeated)}</span></> : null}
          </div>
        </GlassCard>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <GlassCard className="p-5">
          <div className="mb-3 flex items-center gap-2 text-xs uppercase tracking-widest text-slate-400">
            <Sparkles size={14} /> Typing coach
          </div>
          <ul className="space-y-2">
            {result.insights.map((i, n) => {
              const T = TONE[i.tone]
              return (
                <motion.li key={n} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + n * 0.12 }} className={`flex gap-3 rounded-xl border p-3 text-sm ${T.cls}`}>
                  <T.icon size={18} className="mt-0.5 shrink-0" />
                  <span className="text-slate-100">{i.text}</span>
                </motion.li>
              )
            })}
          </ul>
        </GlassCard>

        <GlassCard className="p-5">
          <div className="mb-3 flex items-center gap-2 text-xs uppercase tracking-widest text-slate-400">
            <Flame size={14} /> Progress
          </div>
          <XpPanel result={result} />
          <div className="mt-4 space-y-2 text-sm">
            {result.dailyCompleted && (
              <div className="flex items-center gap-2 rounded-lg bg-good/10 px-3 py-2 text-good">
                <CalendarCheck size={16} /> Daily challenge complete · +{result.dailyCompleted.xp} XP
              </div>
            )}
            {result.missionsCompleted.map((m) => (
              <div key={m.id} className="flex items-center gap-2 rounded-lg bg-accent2/10 px-3 py-2 text-accent2">
                <ListChecks size={16} /> Mission: {m.title} · +{m.xp} XP
              </div>
            ))}
            <div className="text-xs text-slate-400">
              <Flame size={12} className="mr-1 inline text-warn" /> {result.streak}-day streak
            </div>
          </div>
        </GlassCard>
      </div>

      <AnimatePresence>
        {result.newAchievements.length > 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-4">
            <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-widest text-warn">
              <Award size={14} /> Achievement{result.newAchievements.length > 1 ? 's' : ''} unlocked
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {result.newAchievements.map((a, i) => (
                <motion.div key={a.id} initial={{ opacity: 0, scale: 0.7, rotate: -4 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 15, delay: 0.5 + i * 0.25 }} className="flex items-center gap-4 rounded-2xl border border-warn/40 bg-gradient-to-r from-warn/15 to-accent/10 p-4 shadow-[0_0_30px_-8px_#ffb347]">
                  <div className="grid h-12 w-12 place-items-center rounded-xl bg-warn/20 text-warn">
                    <Icon name={a.icon} size={26} />
                  </div>
                  <div>
                    <div className="font-display text-lg font-semibold text-white">{a.name}</div>
                    <div className="text-xs text-slate-300">{a.description}</div>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {leveled && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pointer-events-none fixed inset-x-0 top-24 z-40 flex justify-center">
            <motion.div initial={{ y: -40, scale: 0.6, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: [0, 1, 1, 0] }} transition={{ duration: 3.2, times: [0, 0.1, 0.8, 1] }} className="flex items-center gap-3 rounded-2xl border border-accent2/50 bg-void/90 px-8 py-4 shadow-glow2 backdrop-blur">
              <ArrowUpCircle className="text-accent2" size={34} />
              <div>
                <div className="text-xs uppercase tracking-[0.4em] text-accent2">Level up</div>
                <div className="font-display text-3xl font-bold text-white">Level {result.levelAfter}</div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={onRetry} size="lg">
          Play again
        </Button>
        <Button to="/play" variant="outline" size="lg">
          Choose another mode
        </Button>
        <Button to="/insights" variant="ghost" size="lg">
          Open insights
        </Button>
      </div>
    </div>
  )
}

function XpPanel({ result }: { result: CommitResult }) {
  const after = levelFromXp(result.xpTotal)
  return (
    <div>
      <div className="flex items-end justify-between">
        <div className="font-display text-3xl font-bold text-white">
          +<CountUp value={result.xpGain} /> <span className="text-base font-medium text-slate-400">XP</span>
        </div>
        <div className="text-right text-sm text-slate-300">Level {after.level}</div>
      </div>
      <ProgressBar value={after.pct} className="mt-2" />
      <div className="mt-1 text-[11px] text-slate-500">
        {after.into} / {after.needed} XP to level {after.level + 1}
      </div>
      <div className="mt-2 text-xs text-slate-400">
        Run {result.breakdown.base} + accuracy {result.breakdown.accuracyBonus} + combo {result.breakdown.comboBonus}
        {result.xpGain > result.breakdown.total ? ` + rewards ${result.xpGain - result.breakdown.total}` : ''}
      </div>
    </div>
  )
}
