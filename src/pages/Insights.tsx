import { motion } from 'framer-motion'
import { Activity, AlertTriangle, ArrowDownRight, ArrowRight, ArrowUpRight, Crosshair, Info, Target, Trophy } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ComposedChart, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Link } from 'react-router-dom'
import { Heatmap } from '../components/charts/Heatmap'
import { KeyboardHeat } from '../components/charts/KeyboardHeat'
import { Button } from '../components/ui/Button'
import { GlassCard } from '../components/ui/GlassCard'
import { Stat } from '../components/ui/Stat'
import { displayChar } from '../engine/chars'
import { MODE_IDS, type ModeId } from '../engine/types'
import { useThemeColors } from '../hooks/useThemeColors'
import { modeComparison, progression, totals } from '../intelligence/analytics'
import { computeDNA } from '../intelligence/dna'
import { analyzeWeaknesses, drillPreview } from '../intelligence/weakness'
import { MODES } from '../modes/registry'
import { formatDuration } from '../lib/time'
import { useStore } from '../storage/store'

const tooltipStyle = { background: '#0f0f1c', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, color: '#e2e8f0', fontSize: 12 }

function Section({ title, icon, children, className = '', hint }: { title: string; icon?: React.ReactNode; children: React.ReactNode; className?: string; hint?: string }) {
  return (
    <motion.section initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: '-40px' }} transition={{ duration: 0.4 }} className={className}>
      <GlassCard className="h-full p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-white">
            {icon}
            {title}
          </h2>
          {hint && <span className="max-w-[16rem] text-right text-[11px] leading-tight text-slate-500">{hint}</span>}
        </div>
        {children}
      </GlassCard>
    </motion.section>
  )
}

export default function Insights() {
  const { sessions } = useStore()
  const c = useThemeColors()
  const [mode, setMode] = useState<ModeId | 'all'>('all')

  const prog = useMemo(() => progression(sessions, mode), [sessions, mode])
  const modeSessions = useMemo(() => (mode === 'all' ? sessions : sessions.filter((s) => s.mode === mode)), [sessions, mode])
  const dna = useMemo(() => computeDNA(modeSessions), [modeSessions])
  const weak = useMemo(() => analyzeWeaknesses(sessions), [sessions])
  const cmp = useMemo(() => modeComparison(sessions), [sessions])
  const tot = useMemo(() => totals(sessions), [sessions])
  const latest = useMemo(() => [...sessions].sort((a, b) => b.startedAt - a.startedAt)[0], [sessions])

  if (!sessions.length) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <Activity className="mx-auto text-accent2" size={44} />
        <h1 className="mt-4 font-display text-3xl font-bold text-white">Your insights start with your first run</h1>
        <p className="mt-3 text-slate-400">Every chart on this page is computed from keystrokes you actually record — there is no sample data. Play one session and this dashboard comes alive.</p>
        <div className="mt-6">
          <Button to="/play/neural-rush" size="lg">
            Play Neural Rush
          </Button>
        </div>
      </div>
    )
  }

  const pr = dna.prediction
  const withFit = prog.map((p, i) => ({ ...p, fit: pr.wpmFit[pr.wpmFit.length - prog.length + i] }))
  const fcData = pr.nextWpm && mode === 'all' ? [...withFit, { n: prog.length + 1, label: 'next', wpm: undefined, accuracy: undefined, consistency: undefined, fit: pr.nextWpm.point, low: pr.nextWpm.low, high: pr.nextWpm.high }] : withFit
  const lastSeries = latest.wpmSeries.map((w, i) => ({ t: i + 1, wpm: w }))
  const confusionData = weak.confusions.slice(0, 8).map((x) => ({ pair: `${displayChar(x.expected)} → ${displayChar(x.typed)}`, count: x.count }))
  const catData = weak.categories.filter((x) => x.attempts > 0).map((x) => ({ name: x.label.replace(' & ', ' & '), accuracy: Number(x.accuracy.toFixed(1)), misses: x.misses }))
  const cmpData = cmp.map((m) => ({ name: MODES[m.mode].meta.name, 'Avg WPM': Number(m.avgWpm.toFixed(1)), 'Best WPM': Number(m.bestWpm.toFixed(1)), 'Accuracy %': Number(m.avgAccuracy.toFixed(1)) }))
  const history = [...modeSessions].sort((a, b) => b.startedAt - a.startedAt).slice(0, 20)
  const axisProps = { stroke: c.axis, fontSize: 11, tickLine: false, axisLine: false } as const

  const dirIcon = (d: string) => (d === 'improving' ? <ArrowUpRight size={16} className="text-good" /> : d === 'declining' ? <ArrowDownRight size={16} className="text-bad" /> : <ArrowRight size={16} className="text-slate-400" />)

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-medium uppercase tracking-[0.4em] text-accent2">Insights</div>
          <h1 className="mt-2 font-display text-4xl font-bold text-white">Your typing, measured</h1>
        </div>
        <label className="text-xs text-slate-400">
          <span className="mr-2 uppercase tracking-widest">Mode</span>
          <select value={mode} onChange={(e) => setMode(e.target.value as ModeId | 'all')} className="rounded-lg border border-white/15 bg-ink-800 px-3 py-2 text-sm text-white">
            <option value="all">All modes</option>
            {MODE_IDS.map((m) => (
              <option key={m} value={m}>
                {MODES[m].meta.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Sessions" value={tot.sessions} />
        <Stat label="Best WPM" value={tot.bestWpm.toFixed(0)} tone="accent" />
        <Stat label="Accuracy" value={`${tot.avgAccuracy.toFixed(1)}%`} tone={tot.avgAccuracy >= 95 ? 'good' : 'default'} />
        <Stat label="Keystrokes" value={tot.keystrokes.toLocaleString()} />
        <Stat label="Time typing" value={formatDuration(tot.ms)} className="col-span-2 md:col-span-1" />
      </div>

      {modeSessions.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-slate-300">You have no recorded runs in {MODES[mode as ModeId].meta.name} yet.</div>
      ) : (
        <div className="mt-6 grid gap-5 lg:grid-cols-2">
          <Section title="WPM progression" icon={<Activity size={18} className="text-accent2" />} hint={pr.nextWpm && mode === 'all' ? 'Dashed line = linear trend; last point = estimated next session' : 'Net WPM per session'} className="lg:col-span-2">
            <ResponsiveContainer width="100%" height={260}>
              <ComposedChart data={fcData} margin={{ left: -16, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="wpmFill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" stopColor={c.accent} stopOpacity={0.45} />
                    <stop offset="1" stopColor={c.accent} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={c.grid} vertical={false} />
                <XAxis dataKey="n" {...axisProps} />
                <YAxis {...axisProps} />
                <Tooltip contentStyle={tooltipStyle} labelFormatter={(n) => (typeof n === 'number' && n <= prog.length ? `Session ${n} · ${prog[n - 1]?.label ?? ''}` : 'Next session (estimate)')} />
                <Area type="monotone" dataKey="wpm" name="WPM" stroke={c.accent2} strokeWidth={2.5} fill="url(#wpmFill)" animationDuration={1000} dot={prog.length < 40} connectNulls />
                <Line type="linear" dataKey="fit" name="Trend" stroke={c.warn} strokeDasharray="5 4" dot={false} strokeWidth={1.5} animationDuration={1000} />
                {pr.nextWpm && mode === 'all' && <ReferenceLine y={pr.nextWpm.point} stroke={c.warn} strokeOpacity={0.25} />}
              </ComposedChart>
            </ResponsiveContainer>
          </Section>

          <Section title="Accuracy progression" hint="Percentage of keystrokes that were correct">
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={prog} margin={{ left: -16, right: 8 }}>
                <CartesianGrid stroke={c.grid} vertical={false} />
                <XAxis dataKey="n" {...axisProps} />
                <YAxis domain={[Math.max(0, Math.floor(Math.min(...prog.map((p) => p.accuracy)) - 3)), 100]} {...axisProps} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => `${v}%`} />
                <Line type="monotone" dataKey="accuracy" name="Accuracy" stroke={c.good} strokeWidth={2.5} dot={prog.length < 40} animationDuration={1000} />
              </LineChart>
            </ResponsiveContainer>
          </Section>

          <Section title="Typing consistency" hint={`Last run: ${MODES[latest.mode].meta.name} · speed curve by second`}>
            <ResponsiveContainer width="100%" height={110}>
              <AreaChart data={lastSeries} margin={{ left: -16, right: 8, top: 4 }}>
                <XAxis dataKey="t" {...axisProps} hide />
                <YAxis {...axisProps} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${Number(v).toFixed(0)} wpm`, 'Speed']} labelFormatter={(t) => `${t}s`} />
                <Area type="monotone" dataKey="wpm" stroke={c.accent} fill={c.accent} fillOpacity={0.25} strokeWidth={2} animationDuration={900} />
              </AreaChart>
            </ResponsiveContainer>
            <ResponsiveContainer width="100%" height={110}>
              <LineChart data={prog} margin={{ left: -16, right: 8 }}>
                <CartesianGrid stroke={c.grid} vertical={false} />
                <XAxis dataKey="n" {...axisProps} />
                <YAxis domain={[0, 100]} {...axisProps} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => `${Number(v).toFixed(0)}%`} />
                <Line type="monotone" dataKey="consistency" name="Consistency" stroke={c.warn} strokeWidth={2} dot={false} animationDuration={1000} />
              </LineChart>
            </ResponsiveContainer>
          </Section>

          <Section title="Daily activity" hint="Shaded by keystrokes per day" className="lg:col-span-2">
            <Heatmap sessions={sessions} />
          </Section>

          <Section title="Error distribution" icon={<Crosshair size={18} className="text-bad" />} hint="Most frequent wrong-key substitutions (expected → typed)">
            {confusionData.length ? (
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={confusionData} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <CartesianGrid stroke={c.grid} horizontal={false} />
                  <XAxis type="number" allowDecimals={false} {...axisProps} />
                  <YAxis type="category" dataKey="pair" width={64} {...axisProps} />
                  <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                  <Bar dataKey="count" name="Times" fill={c.bad} radius={[0, 6, 6, 0]} animationDuration={900} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-10 text-center text-sm text-slate-400">No substitution happened twice yet — nothing to chart. Nice and clean.</p>
            )}
          </Section>

          <Section title="Accuracy by character class" hint="Where keystrokes go wrong">
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={catData} margin={{ left: -16, right: 8 }}>
                <CartesianGrid stroke={c.grid} vertical={false} />
                <XAxis dataKey="name" {...axisProps} interval={0} tick={{ fontSize: 10, fill: c.axis }} />
                <YAxis domain={[Math.max(0, Math.floor(Math.min(...catData.map((d) => d.accuracy)) - 5)), 100]} {...axisProps} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => `${v}%`} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Bar dataKey="accuracy" name="Accuracy" fill={c.accent} radius={[6, 6, 0, 0]} animationDuration={900} />
              </BarChart>
            </ResponsiveContainer>
          </Section>

          <Section title="Weak-key analysis" icon={<Target size={18} className="text-warn" />} className="lg:col-span-2" hint={weak.ready ? 'Error rates are shrunk toward your average so rare keys are not over-judged' : `Needs ~150 keystrokes of data (${weak.totalAttempts} so far)`}>
            <div className="grid gap-6 lg:grid-cols-2">
              <KeyboardHeat sessions={sessions} />
              <div>
                {weak.keys.length > 0 ? (
                  <table className="w-full text-sm">
                    <thead className="text-left text-[11px] uppercase tracking-widest text-slate-500">
                      <tr>
                        <th className="pb-2">Key</th>
                        <th className="pb-2">Misses</th>
                        <th className="pb-2">Rate</th>
                        <th className="pb-2 text-right">Evidence</th>
                      </tr>
                    </thead>
                    <tbody>
                      {weak.keys.slice(0, 6).map((k) => (
                        <tr key={k.key} className="border-t border-white/5">
                          <td className="py-1.5 font-mono text-white">{k.label}</td>
                          <td className="tabular-nums text-slate-300">{k.misses}/{k.attempts}</td>
                          <td className="tabular-nums text-slate-300">{(k.rawRate * 100).toFixed(1)}%</td>
                          <td className="text-right text-xs text-slate-400">{k.z > 2.5 ? 'strong' : k.z > 1.5 ? 'moderate' : 'weak'} (z {k.z.toFixed(1)})</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-sm text-slate-400">Not enough keystrokes per key yet to rank weaknesses (needs 6+ presses of a key).</p>
                )}
                {weak.pairs.length > 0 && (
                  <div className="mt-4">
                    <div className="mb-1.5 text-[11px] uppercase tracking-widest text-slate-500">Difficult letter pairs</div>
                    <div className="flex flex-wrap gap-2">
                      {weak.pairs.slice(0, 6).map((p) => (
                        <span key={p.pair} className="rounded-lg bg-bad/10 px-2.5 py-1 font-mono text-sm text-bad" title={`${p.misses} misses in ${p.attempts}`}>
                          {p.pair} · {(p.rate * 100).toFixed(0)}%
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            {weak.recommendations.length > 0 && (
              <div className="mt-6 grid gap-3 md:grid-cols-2">
                {weak.recommendations.map((r) => (
                  <div key={r.title} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                    <div className="font-medium text-white">{r.title}</div>
                    <p className="mt-1 text-sm text-slate-400">{r.detail}</p>
                    {r.focus.length > 0 && (
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <Link to={`/play/neural-rush?drill=${r.focus.join('')}`} className="rounded-lg bg-gradient-to-r from-accent to-accent2 px-3 py-1.5 text-xs font-semibold text-void">
                          Start targeted drill
                        </Link>
                        <span className="font-mono text-xs text-slate-500">{drillPreview(r.focus, 4).join(' · ')}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Section>

          <Section title="Performance by mode" hint="Averages over recorded runs" className="lg:col-span-2">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={cmpData} margin={{ left: -16, right: 8 }}>
                <CartesianGrid stroke={c.grid} vertical={false} />
                <XAxis dataKey="name" {...axisProps} />
                <YAxis {...axisProps} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Avg WPM" fill={c.accent} radius={[6, 6, 0, 0]} animationDuration={900} />
                <Bar dataKey="Best WPM" fill={c.accent2} radius={[6, 6, 0, 0]} animationDuration={900} />
                <Bar dataKey="Accuracy %" fill={c.good} radius={[6, 6, 0, 0]} animationDuration={900} />
              </BarChart>
            </ResponsiveContainer>
          </Section>

          <Section title="Improvement trends & forecast" icon={<Info size={18} className="text-accent2" />} className="lg:col-span-2" hint="Statistical estimates from a straight-line fit — not guarantees">
            <div className="grid gap-4 md:grid-cols-3">
              <TrendCard label="Speed" t={pr.wpm} unit="WPM" icon={dirIcon(pr.wpm.direction)} />
              <TrendCard label="Accuracy" t={pr.accuracy} unit="pts" icon={dirIcon(pr.accuracy.direction)} />
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <div className="text-[11px] uppercase tracking-widest text-slate-500">Next-session estimate</div>
                {pr.nextWpm ? (
                  <>
                    <div className="mt-1 font-display text-3xl font-bold text-white">{pr.nextWpm.point.toFixed(0)} <span className="text-base font-normal text-slate-400">WPM</span></div>
                    <div className="text-xs text-slate-400">80% interval: {pr.nextWpm.low.toFixed(0)}–{pr.nextWpm.high.toFixed(0)} · confidence <b className="text-slate-200">{pr.nextWpm.confidence}</b></div>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-slate-400">Needs at least 5 sessions before an estimate is shown ({pr.sessionsUsed} so far).</p>
                )}
              </div>
            </div>
            {pr.accuracyDropsWithSpeed && (
              <div className="mt-4 flex gap-3 rounded-xl border border-warn/30 bg-warn/10 p-3 text-sm text-warn">
                <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                When you type faster than usual your accuracy tends to drop (WPM–accuracy correlation {pr.speedAccuracyCorr.toFixed(2)} after adjusting for mode).
              </div>
            )}
            {dna.weakestAxis && (
              <div className="mt-3 text-sm text-slate-300">
                Skill most worth improving: <b className="text-white">{dna.weakestAxis.label}</b> — {dna.weakestAxis.raw}.
              </div>
            )}
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              How to read this: the trend is an ordinary least-squares line over your last {pr.sessionsUsed} sessions (mode differences removed). “Improving/declining” is only claimed when the slope is statistically distinguishable from zero (|t| ≥ 2); otherwise it says flat or unclear. The interval is a Student-t prediction interval — real sessions can land outside it.
            </p>
          </Section>

          <Section title="Personal bests" icon={<Trophy size={18} className="text-warn" />} className="lg:col-span-2">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {cmp.map((m) => (
                <div key={m.mode} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="font-medium text-white">{MODES[m.mode].meta.name}</div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="font-display text-xl text-accent2">{m.bestWpm.toFixed(0)}</div>
                      <div className="text-[10px] uppercase tracking-widest text-slate-500">WPM</div>
                    </div>
                    <div>
                      <div className="font-display text-xl text-good">{m.bestAccuracy.toFixed(1)}</div>
                      <div className="text-[10px] uppercase tracking-widest text-slate-500">Acc %</div>
                    </div>
                    <div>
                      <div className="font-display text-xl text-white">{m.bestScore.toLocaleString()}</div>
                      <div className="text-[10px] uppercase tracking-widest text-slate-500">Score</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Session history" className="lg:col-span-2" hint="Most recent 20">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead className="text-left text-[11px] uppercase tracking-widest text-slate-500">
                  <tr>
                    <th className="pb-2">When</th>
                    <th className="pb-2">Mode</th>
                    <th className="pb-2 text-right">WPM</th>
                    <th className="pb-2 text-right">Acc</th>
                    <th className="pb-2 text-right">Consistency</th>
                    <th className="pb-2 text-right">Score</th>
                    <th className="pb-2 text-right">XP</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((s) => (
                    <tr key={s.id} className="border-t border-white/5 text-slate-300">
                      <td className="py-2">{new Date(s.startedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                      <td>{MODES[s.mode].meta.name}</td>
                      <td className="text-right tabular-nums text-white">{s.wpm.toFixed(0)}</td>
                      <td className={`text-right tabular-nums ${s.accuracy >= 95 ? 'text-good' : s.accuracy < 85 ? 'text-bad' : ''}`}>{s.accuracy.toFixed(1)}%</td>
                      <td className="text-right tabular-nums">{s.consistency.toFixed(0)}%</td>
                      <td className="text-right tabular-nums">{s.score.toLocaleString()}</td>
                      <td className="text-right tabular-nums text-accent2">+{s.xp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        </div>
      )}
    </div>
  )
}

function TrendCard({ label, t, unit, icon }: { label: string; t: ReturnType<typeof computeDNA>['prediction']['wpm']; unit: string; icon: React.ReactNode }) {
  const word = { improving: 'Improving', declining: 'Declining', flat: 'Holding steady', unclear: t.n < 5 ? 'Not enough data' : 'No clear trend' }[t.direction]
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
      <div className="text-[11px] uppercase tracking-widest text-slate-500">{label} trend</div>
      <div className="mt-1 flex items-center gap-2 font-display text-2xl font-bold text-white">
        {icon} {word}
      </div>
      <div className="text-xs text-slate-400">
        {t.n >= 5 ? `${t.slopePerSession >= 0 ? '+' : ''}${t.slopePerSession.toFixed(2)} ${unit}/session · R² ${t.r2.toFixed(2)} · ${t.n} sessions · confidence ${t.confidence}` : `${t.n} of 5 sessions needed`}
      </div>
    </div>
  )
}
