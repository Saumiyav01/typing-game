import { motion } from 'framer-motion'
import { Check, Download, Lock, Palette, RotateCcw, Upload } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { DnaHelix } from '../components/charts/DnaHelix'
import { DnaRadar } from '../components/charts/DnaRadar'
import { DailyPanel } from '../components/game/DailyPanel'
import { GlassCard } from '../components/ui/GlassCard'
import { Icon } from '../components/ui/icons'
import { ProgressBar } from '../components/ui/ProgressBar'
import { Stat } from '../components/ui/Stat'
import { ACHIEVEMENTS } from '../game/achievements'
import { activeDays, currentStreak, longestStreak } from '../game/streak'
import { THEMES } from '../game/themes'
import { levelFromXp } from '../game/xp'
import { computeDNA } from '../intelligence/dna'
import { dayKey } from '../lib/time'
import { store, useStore } from '../storage/store'

const TIER: Record<string, string> = {
  bronze: 'from-amber-700/30 to-amber-500/5 text-amber-400',
  silver: 'from-slate-400/25 to-slate-200/5 text-slate-200',
  gold: 'from-yellow-400/30 to-orange-400/5 text-yellow-300',
  legend: 'from-fuchsia-500/35 to-cyan-400/10 text-fuchsia-300',
}

export default function Profile() {
  const state = useStore()
  const { sessions, profile } = state
  const dna = useMemo(() => computeDNA(sessions), [sessions])
  const lvl = levelFromXp(profile.xp)
  const days = useMemo(() => activeDays(sessions), [sessions])
  const streak = currentStreak(days, dayKey(Date.now()))
  const longest = longestStreak(days)
  const ctx = { sessions, profile }
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [confirmReset, setConfirmReset] = useState(false)

  const doExport = () => {
    const blob = new Blob([store.exportJson()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `typeverse-backup-${dayKey(Date.now())}.json`
    a.click()
    URL.revokeObjectURL(url)
    setMsg('Backup downloaded.')
  }
  const doImport = async (f: File | undefined) => {
    if (!f) return
    const ok = store.importJson(await f.text())
    setMsg(ok ? 'Backup imported — your progress has been restored.' : 'That file is not a valid TYPEVERSE backup. Nothing was changed.')
    if (fileRef.current) fileRef.current.value = ''
  }

  const unlockedCount = ACHIEVEMENTS.filter((a) => profile.unlocked[a.id]).length

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-20 pt-10 sm:px-6">
      <div className="mb-6">
        <div className="text-xs font-medium uppercase tracking-[0.4em] text-accent2">Profile</div>
        <h1 className="mt-2 font-display text-4xl font-bold text-white">Level {lvl.level} typist</h1>
        <div className="mt-3 max-w-md">
          <ProgressBar value={lvl.pct} height="h-2.5" />
          <div className="mt-1 text-xs text-slate-400">{lvl.xp.toLocaleString()} XP total · {lvl.needed - lvl.into} XP to level {lvl.level + 1}</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Current streak" value={`${streak} d`} tone={streak ? 'accent' : 'default'} />
        <Stat label="Longest streak" value={`${longest} d`} />
        <Stat label="Achievements" value={`${unlockedCount} / ${ACHIEVEMENTS.length}`} />
        <Stat label="Sessions" value={sessions.length} />
      </div>

      <section className="mt-6">
        <DailyPanel />
      </section>

      <section className="mt-8">
        <GlassCard className="overflow-hidden p-6">
          <div className="grid items-center gap-6 lg:grid-cols-12">
            <div className="lg:col-span-3">
              <div className="text-xs uppercase tracking-widest text-slate-400">Your typing DNA</div>
              <h2 className="text-gradient mt-1 font-display text-3xl font-bold">{dna.archetype.name}</h2>
              <p className="mt-2 text-sm text-slate-300">{dna.archetype.blurb}</p>
              <div className="mt-4 rounded-xl bg-white/5 p-3">
                <div className="text-[10px] uppercase tracking-[0.25em] text-slate-500">Signature</div>
                <div className="mt-1 break-all font-mono text-lg tracking-[0.2em] text-accent2">{dna.signature}</div>
                <div className="mt-1 text-[11px] text-slate-500">Each axis → two bases (A &lt;25 · C &lt;50 · G &lt;75 · T ≥75). “··” = not measured yet.</div>
              </div>
            </div>
            <div className="lg:col-span-5">
              <DnaRadar axes={dna.axes} />
            </div>
            <div className="hidden h-[300px] lg:col-span-1 lg:block">
              <DnaHelix signature={dna.signature} />
            </div>
            <div className="lg:col-span-3">
              <ul className="space-y-3">
                {dna.axes.map((a) => (
                  <li key={a.key} title={a.hint}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-slate-300">{a.label}</span>
                      <span className="text-slate-400">{a.score === null ? 'not measured' : a.raw}</span>
                    </div>
                    <ProgressBar value={(a.score ?? 0) / 100} height="h-1.5" tone={a.score === null ? 'warn' : 'accent'} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
          {dna.sessions > 0 && (
            <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/10 pt-5 md:grid-cols-5">
              <Stat label="Avg WPM" value={dna.avgWpm.toFixed(0)} />
              <Stat label="Best WPM" value={dna.bestWpm.toFixed(0)} tone="accent" />
              <Stat label="Accuracy" value={`${dna.accuracy.toFixed(1)}%`} />
              <Stat label="Error frequency" value={`${dna.errorFrequency.toFixed(1)} / 100`} />
              <Stat label="Rhythm" value={dna.rhythmLabel} sub={dna.reactionMs === null ? 'no reaction data yet' : `${dna.reactionMs.toFixed(0)} ms reaction`} />
            </div>
          )}
        </GlassCard>
      </section>

      <section className="mt-8">
        <h2 className="mb-4 font-display text-2xl font-semibold text-white">Achievements</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ACHIEVEMENTS.map((a, i) => {
            const got = profile.unlocked[a.id]
            const prog = Math.min(a.target, a.progress(ctx))
            return (
              <motion.div key={a.id} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: (i % 4) * 0.05 }}>
                <div className={`h-full rounded-2xl border p-4 ${got ? `border-white/20 bg-gradient-to-br ${TIER[a.tier]}` : 'border-white/10 bg-white/[0.03]'}`}>
                  <div className="flex items-center gap-3">
                    <div className={`grid h-11 w-11 place-items-center rounded-xl ${got ? 'bg-white/10' : 'bg-white/5 text-slate-500'}`}>{got ? <Icon name={a.icon} size={22} /> : <Lock size={18} />}</div>
                    <div>
                      <div className={`font-display font-semibold ${got ? 'text-white' : 'text-slate-300'}`}>{a.name}</div>
                      <div className="text-[10px] uppercase tracking-widest text-slate-500">{a.tier}</div>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-slate-400">{a.description}</p>
                  <div className="mt-3">
                    <ProgressBar value={prog / a.target} tone={got ? 'good' : 'accent'} height="h-1.5" />
                    <div className="mt-1 flex justify-between text-[11px] text-slate-500">
                      <span>{got ? `Unlocked ${new Date(got).toLocaleDateString()}` : `${Math.floor(prog).toLocaleString()} / ${a.target.toLocaleString()}`}</span>
                      {got && <Check size={13} className="text-good" />}
                    </div>
                  </div>
                </div>
              </motion.div>
            )
          })}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="mb-1 flex items-center gap-2 font-display text-2xl font-semibold text-white">
          <Palette size={22} className="text-accent2" /> Themes
        </h2>
        <p className="mb-4 text-sm text-slate-400">Unlock new colourways by levelling up.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {THEMES.map((t) => {
            const locked = lvl.level < t.unlockLevel
            const active = profile.theme === t.id
            return (
              <button
                key={t.id}
                type="button"
                disabled={locked}
                onClick={() => store.setTheme(t.id)}
                className={`card-hover rounded-2xl border p-4 text-left disabled:cursor-not-allowed disabled:opacity-50 ${active ? 'border-white/60' : 'border-white/10'} bg-white/[0.03]`}
                aria-pressed={active}
              >
                <div className="h-14 rounded-xl" style={{ background: `linear-gradient(120deg, rgb(${t.accent.replace(/ /g, ',')}), rgb(${t.accent2.replace(/ /g, ',')}))` }} />
                <div className="mt-3 flex items-center justify-between">
                  <span className="font-display font-semibold text-white">{t.name}</span>
                  {locked ? <span className="flex items-center gap-1 text-xs text-slate-400"><Lock size={12} /> Lv {t.unlockLevel}</span> : active ? <span className="text-xs text-good">Active</span> : <span className="text-xs text-slate-400">Apply</span>}
                </div>
                <p className="mt-1 text-xs text-slate-500">{t.blurb}</p>
              </button>
            )
          })}
        </div>
      </section>

      <section className="mt-8">
        <GlassCard className="p-5">
          <h2 className="mb-1 font-display text-lg font-semibold text-white">Settings & data</h2>
          <p className="mb-4 text-sm text-slate-400">Everything is stored in this browser. Export a backup to move it between devices.</p>
          <label className="mb-4 flex cursor-pointer items-center gap-3 text-sm text-slate-200">
            <input type="checkbox" checked={profile.settings.reduceMotion} onChange={(e) => store.setSettings({ reduceMotion: e.target.checked })} className="h-4 w-4 accent-[rgb(var(--accent))]" />
            Reduce motion (turns off most animations)
          </label>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={doExport} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm text-slate-100 hover:bg-white/5">
              <Download size={16} /> Export backup
            </button>
            <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-4 py-2 text-sm text-slate-100 hover:bg-white/5">
              <Upload size={16} /> Import backup
            </button>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => doImport(e.target.files?.[0])} aria-label="Import backup file" />
            {confirmReset ? (
              <span className="inline-flex items-center gap-2 text-sm">
                <span className="text-bad">Erase all progress?</span>
                <button type="button" onClick={() => { store.reset(); setConfirmReset(false); setMsg('All data erased.') }} className="rounded-lg bg-bad px-3 py-1.5 font-semibold text-void">Yes, erase</button>
                <button type="button" onClick={() => setConfirmReset(false)} className="rounded-lg bg-white/10 px-3 py-1.5 text-slate-200">Cancel</button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirmReset(true)} className="inline-flex items-center gap-2 rounded-xl border border-bad/40 px-4 py-2 text-sm text-bad hover:bg-bad/10">
                <RotateCcw size={16} /> Reset all data
              </button>
            )}
          </div>
          {msg && <p role="status" className="mt-3 text-sm text-accent2">{msg}</p>}
        </GlassCard>
      </section>
    </div>
  )
}
