import { AnimatePresence, motion } from 'framer-motion'
import { Flame } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { applyTheme } from '../game/themes'
import { activeDays, currentStreak } from '../game/streak'
import { levelFromXp } from '../game/xp'
import { dayKey } from '../lib/time'
import { useStore } from '../storage/store'
import { ProgressBar } from './ui/ProgressBar'

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/play', label: 'Arena' },
  { to: '/insights', label: 'Insights' },
  { to: '/profile', label: 'Profile' },
]

export function Layout() {
  const state = useStore()
  const loc = useLocation()
  const lvl = levelFromXp(state.profile.xp)
  const streak = useMemo(() => currentStreak(activeDays(state.sessions), dayKey(Date.now())), [state.sessions])

  useEffect(() => {
    applyTheme(state.profile.theme)
  }, [state.profile.theme])
  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', state.profile.settings.reduceMotion)
  }, [state.profile.settings.reduceMotion])
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [loc.pathname])

  const playing = loc.pathname.startsWith('/play/')

  return (
    <div className="relative min-h-screen">
      <header className="sticky top-0 z-50 border-b border-white/10 bg-void/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2" aria-label="TYPEVERSE home">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-accent to-accent2 font-display text-lg font-bold text-void">T</span>
            <span className="font-display text-lg font-bold tracking-[0.25em] text-white">TYPEVERSE</span>
          </Link>
          <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
            {LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) => `relative rounded-lg px-3.5 py-2 text-sm transition-colors ${isActive ? 'text-white' : 'text-slate-400 hover:text-white'}`}
              >
                {({ isActive }) => (
                  <>
                    {l.label}
                    {isActive && <motion.span layoutId="nav-pill" className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-gradient-to-r from-accent to-accent2" />}
                  </>
                )}
              </NavLink>
            ))}
          </nav>
          <Link to="/profile" className="flex items-center gap-3" title="Your level and streak">
            <div className="hidden w-28 sm:block">
              <div className="mb-1 flex justify-between text-[10px] uppercase tracking-widest text-slate-400">
                <span>Lv {lvl.level}</span>
                <span>{lvl.into}/{lvl.needed}</span>
              </div>
              <ProgressBar value={lvl.pct} height="h-1.5" />
            </div>
            <div className="flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-sm text-white">
              <Flame size={15} className={streak ? 'text-warn' : 'text-slate-500'} />
              <span className="tabular-nums">{streak}</span>
            </div>
          </Link>
        </div>
        <nav className="flex justify-around border-t border-white/5 sm:hidden" aria-label="Main mobile">
          {LINKS.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.end} className={({ isActive }) => `px-3 py-2 text-xs ${isActive ? 'text-white' : 'text-slate-500'}`}>
              {l.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <AnimatePresence mode="wait" initial={false}>
        <motion.main key={loc.pathname} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: playing ? 0.15 : 0.25 }}>
          <Outlet />
        </motion.main>
      </AnimatePresence>
      <footer className="border-t border-white/5 py-8 text-center text-xs text-slate-500">
        TYPEVERSE · everything runs locally in your browser · your data never leaves this device
      </footer>
    </div>
  )
}
