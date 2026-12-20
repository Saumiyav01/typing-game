import { motion } from 'framer-motion'
import { Lock } from 'lucide-react'
import { DailyPanel } from '../../components/game/DailyPanel'
import { GlassCard } from '../../components/ui/GlassCard'
import { Icon } from '../../components/ui/icons'
import { ProgressBar } from '../../components/ui/ProgressBar'
import { ACHIEVEMENTS } from '../../game/achievements'
import { THEMES } from '../../game/themes'
import { levelFromXp } from '../../game/xp'
import { store, useStore } from '../../storage/store'

export function ProgressShowcase() {
  const { sessions, profile } = useStore()
  const lvl = levelFromXp(profile.xp)
  const unlocked = ACHIEVEMENTS.filter((a) => profile.unlocked[a.id]).length
  const ctx = { sessions, profile }
  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-3">
        <GlassCard className="p-6">
          <div className="text-xs uppercase tracking-widest text-slate-400">Your level</div>
          <div className="text-gradient font-display text-6xl font-bold">{lvl.level}</div>
          <ProgressBar value={lvl.pct} className="mt-3" height="h-2.5" />
          <div className="mt-1 text-xs text-slate-400">
            {lvl.into} / {lvl.needed} XP · {unlocked} of {ACHIEVEMENTS.length} badges unlocked
          </div>
          <p className="mt-4 text-sm text-slate-400">XP comes from correct keystrokes, accuracy bonuses, combos, missions and the daily challenge.</p>
        </GlassCard>
        <GlassCard className="p-6 lg:col-span-2">
          <div className="mb-3 text-xs uppercase tracking-widest text-slate-400">Achievements</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {ACHIEVEMENTS.slice(0, 8).map((a, i) => {
              const got = !!profile.unlocked[a.id]
              return (
                <motion.div key={a.id} initial={{ opacity: 0, scale: 0.85 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.04 }} title={a.description} className={`rounded-xl border p-3 text-center ${got ? 'border-warn/40 bg-warn/10' : 'border-white/10 bg-white/[0.03]'}`}>
                  <div className={`mx-auto grid h-10 w-10 place-items-center rounded-lg ${got ? 'bg-warn/20 text-warn' : 'bg-white/5 text-slate-500'}`}>{got ? <Icon name={a.icon} size={20} /> : <Lock size={16} />}</div>
                  <div className={`mt-2 text-xs font-medium ${got ? 'text-white' : 'text-slate-400'}`}>{a.name}</div>
                  <div className="mt-1 text-[10px] tabular-nums text-slate-500">{Math.min(Math.floor(a.progress(ctx)), a.target)}/{a.target}</div>
                </motion.div>
              )
            })}
          </div>
        </GlassCard>
      </div>
      <GlassCard className="p-6">
        <div className="mb-3 text-xs uppercase tracking-widest text-slate-400">Unlockable themes</div>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {THEMES.map((t) => {
            const locked = lvl.level < t.unlockLevel
            return (
              <button key={t.id} type="button" disabled={locked} onClick={() => store.setTheme(t.id)} className={`rounded-xl border p-2 text-left disabled:cursor-not-allowed disabled:opacity-50 ${profile.theme === t.id ? 'border-white/60' : 'border-white/10'} bg-white/[0.03] transition-colors hover:bg-white/[0.07]`} aria-pressed={profile.theme === t.id}>
                <div className="h-8 rounded-lg" style={{ background: `linear-gradient(120deg, rgb(${t.accent.replace(/ /g, ',')}), rgb(${t.accent2.replace(/ /g, ',')}))` }} />
                <div className="mt-2 text-xs font-medium text-white">{t.name}</div>
                <div className="text-[10px] text-slate-500">{locked ? `Unlocks at level ${t.unlockLevel}` : profile.theme === t.id ? 'Active' : 'Tap to apply'}</div>
              </button>
            )
          })}
        </div>
      </GlassCard>
      <DailyPanel />
    </div>
  )
}
