import { motion } from 'framer-motion'
import { CalendarCheck, Check, Flame, ListChecks } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { dailyChallengeFor, missionsFor } from '../../game/missions'
import { activeDays, currentStreak } from '../../game/streak'
import { MODES } from '../../modes/registry'
import { dayKey } from '../../lib/time'
import { useStore } from '../../storage/store'
import { GlassCard } from '../ui/GlassCard'
import { ProgressBar } from '../ui/ProgressBar'

/** Today's daily challenge and missions, computed from recorded sessions (nothing is hard-coded). */
export function DailyPanel() {
  const { sessions, profile } = useStore()
  const today = dayKey(Date.now())
  const todays = useMemo(() => sessions.filter((s) => dayKey(s.startedAt) === today), [sessions, today])
  const daily = useMemo(() => dailyChallengeFor(today, sessions.filter((s) => dayKey(s.startedAt) < today)), [today, sessions])
  const missions = useMemo(() => missionsFor(today), [today])
  const streak = useMemo(() => currentStreak(activeDays(sessions), today), [sessions, today])
  const dailyDone = !!profile.claims[daily.id]
  const mode = MODES[daily.mode].meta

  return (
    <div className="grid gap-4 lg:grid-cols-5">
      <GlassCard className={`p-5 lg:col-span-2 ${dailyDone ? 'border-good/40' : 'border-accent/30'}`}>
        <div className="mb-2 flex items-center justify-between text-xs uppercase tracking-widest text-slate-400">
          <span className="flex items-center gap-2">
            <CalendarCheck size={14} /> Daily challenge
          </span>
          <span className="flex items-center gap-1 text-warn">
            <Flame size={13} /> {streak}-day streak
          </span>
        </div>
        <div className="font-display text-xl font-semibold text-white">{mode.name}</div>
        <p className="mt-1 text-sm text-slate-300">{daily.title}</p>
        <div className="mt-4 flex items-center justify-between">
          {dailyDone ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-good/15 px-3 py-1.5 text-sm font-medium text-good">
              <Check size={15} /> Completed · +{daily.xp} XP
            </span>
          ) : (
            <Link to={`/play/${daily.mode}`} className="rounded-lg bg-gradient-to-r from-accent to-accent2 px-4 py-2 text-sm font-semibold text-void shadow-glow">
              Accept · +{daily.xp} XP
            </Link>
          )}
          <span className="text-[11px] text-slate-500">resets at midnight</span>
        </div>
      </GlassCard>
      <GlassCard className="p-5 lg:col-span-3">
        <div className="mb-3 flex items-center gap-2 text-xs uppercase tracking-widest text-slate-400">
          <ListChecks size={14} /> Daily missions
        </div>
        <ul className="space-y-3">
          {missions.map((m) => {
            const prog = Math.min(m.target, m.progress(todays))
            const done = !!profile.claims[`${today}:mission:${m.id}`] || prog >= m.target
            return (
              <li key={m.id}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className={done ? 'text-good' : 'text-slate-200'}>
                    {done && <Check size={14} className="mr-1 inline" />}
                    {m.title}
                  </span>
                  <span className="tabular-nums text-xs text-slate-400">
                    {prog}/{m.target}
                    {m.unit ? ` ${m.unit}` : ''} · +{m.xp} XP
                  </span>
                </div>
                <motion.div initial={false}>
                  <ProgressBar value={prog / m.target} tone={done ? 'good' : 'accent'} height="h-1.5" />
                </motion.div>
              </li>
            )
          })}
        </ul>
      </GlassCard>
    </div>
  )
}
