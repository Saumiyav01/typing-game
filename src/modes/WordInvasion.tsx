import { AnimatePresence, motion } from 'framer-motion'
import { useRef, useState } from 'react'
import { InvasionEngine, MAX_HP, type Invader } from '../engine/invasion'
import { Recorder } from '../engine/recorder'
import { mulberry32 } from '../lib/rng'
import { TypingCapture } from '../components/typing/TypingCapture'
import { BurstLayer, useBursts } from '../components/fx/Burst'
import { ComboBadge } from '../components/game/ComboBadge'
import { ProgressBar } from '../components/ui/ProgressBar'
import { useRaf } from '../hooks/useRaf'
import { useRerender } from '../hooks/useRerender'
import { HudStat, type PlayProps } from './shared'

export type WordInvasionConfig = Record<string, never>
export const wordInvasionDefaults: WordInvasionConfig = {}

interface Pop {
  id: number
  x: number
  y: number
  text: string
  tone: 'good' | 'bad'
}

export function WordInvasionPlay({ onFinish, onQuit }: PlayProps<WordInvasionConfig>) {
  const rerender = useRerender()
  const rec = useRef(new Recorder()).current
  const eng = useRef<InvasionEngine | null>(null)
  if (!eng.current) {
    rec.start()
    eng.current = new InvasionEngine(mulberry32((Date.now() ^ 0x9e3779b9) >>> 0), rec)
  }
  const e = eng.current
  const startedAt = useRef(Date.now()).current
  const done = useRef(false)
  const { items, fire } = useBursts()
  const [pops, setPops] = useState<Pop[]>([])
  const [banner, setBanner] = useState<string>('')
  const [hit, setHit] = useState(0)
  const popId = useRef(0)

  const finish = (completed: boolean) => {
    if (done.current) return
    done.current = true
    onFinish({
      mode: 'word-invasion',
      startedAt,
      durationMs: Math.max(1, e.clock * 1000),
      recorder: rec,
      score: e.score,
      difficulty: Math.min(100, 8 + e.wave * 11),
      completed,
      meta: { wave: e.wave, kills: e.kills, leaks: e.leaks, maxCombo: e.maxCombo, hpLeft: Math.round(e.hp) },
    })
  }

  const addPop = (p: Omit<Pop, 'id'>) => {
    const id = ++popId.current
    setPops((prev) => [...prev.slice(-6), { ...p, id }])
    window.setTimeout(() => setPops((prev) => prev.filter((x) => x.id !== id)), 800)
  }

  const handleEvents = () => {
    for (const ev of e.drainEvents()) {
      if (ev.type === 'kill') {
        fire(ev.invader.x * 100, Math.min(95, ev.invader.y * 100), { big: ev.invader.text.length > 8 })
        addPop({ x: ev.invader.x * 100, y: ev.invader.y * 100, text: `+${ev.points}`, tone: 'good' })
      } else if (ev.type === 'leak') {
        setHit((n) => n + 1)
        addPop({ x: ev.invader.x * 100, y: 92, text: `−${ev.damage} HP`, tone: 'bad' })
      } else if (ev.type === 'wave') {
        setBanner(`WAVE ${ev.wave}`)
        window.setTimeout(() => setBanner(''), 1500)
      } else if (ev.type === 'wave-clear') {
        addPop({ x: 50, y: 40, text: 'WAVE CLEARED +6 HP', tone: 'good' })
      } else if (ev.type === 'over') {
        finish(true)
      }
    }
  }

  useRaf((dt) => {
    if (done.current) return
    e.step(dt)
    handleEvents()
    rerender()
  }, true)

  const onChar = (ch: string) => {
    if (done.current) return
    e.typeChar(ch)
    handleEvents()
    rerender()
  }

  return (
    <TypingCapture active={!done.current} onChar={onChar} onBackspace={() => e.backspace() && rerender()} onEscape={() => finish(false)} className="mx-auto w-full max-w-5xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex gap-6">
          <HudStat label="Wave" value={e.wave} tone="accent" />
          <HudStat label="Score" value={e.score.toLocaleString()} />
          <HudStat label="Kills" value={e.kills} />
        </div>
        <ComboBadge combo={e.combo} />
        <div className="w-44">
          <div className="mb-1 flex justify-between text-[10px] font-medium uppercase tracking-[0.2em] text-slate-400">
            <span>Base shield</span>
            <span className="tabular-nums text-white">{Math.round(e.hp)}</span>
          </div>
          <ProgressBar value={e.hp / MAX_HP} tone={e.hp < 30 ? 'bad' : 'good'} height="h-2.5" />
        </div>
      </div>

      <div key={hit} className={`relative h-[min(62vh,560px)] min-h-[380px] overflow-hidden rounded-2xl border bg-[#080814] ${hit ? 'border-bad/50' : 'border-white/10'}`}>
        <div className="absolute inset-0 bg-grid opacity-60" />
        <BurstLayer items={items} />
        {e.invaders.map((v) => (
          <InvaderView key={v.id} v={v} buffer={e.locked?.id === v.id ? e.buffer : ''} locked={e.locked?.id === v.id} />
        ))}
        <AnimatePresence>
          {pops.map((p) => (
            <motion.div key={p.id} initial={{ opacity: 1, y: 0 }} animate={{ opacity: 0, y: -34 }} exit={{ opacity: 0 }} transition={{ duration: 0.8 }} className={`pointer-events-none absolute z-20 -translate-x-1/2 font-display text-sm font-bold ${p.tone === 'good' ? 'text-good' : 'text-bad'}`} style={{ left: `${p.x}%`, top: `${p.y}%` }}>
              {p.text}
            </motion.div>
          ))}
          {banner && (
            <motion.div key={banner} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.4 }} className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
              <span className="text-gradient font-display text-5xl font-bold tracking-[0.4em]">{banner}</span>
            </motion.div>
          )}
        </AnimatePresence>
        {/* base */}
        <div className="absolute inset-x-0 bottom-0 z-10 h-10 border-t border-accent2/50 bg-gradient-to-t from-accent2/25 to-transparent">
          <div className="absolute inset-x-0 bottom-0 h-px bg-accent2 shadow-[0_0_16px_rgb(var(--accent2))]" />
          <div className="flex h-full items-center justify-center">
            <span className="min-h-[1.5rem] rounded-md bg-void/70 px-3 py-0.5 font-mono text-lg tracking-widest text-white">{e.buffer || <span className="text-slate-500">type a word…</span>}</span>
          </div>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
        <span>
          Type a word to lock on and destroy it · <span className="kbd">Space</span> releases the lock · a leaked word hurts the shield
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

function InvaderView({ v, buffer, locked }: { v: Invader; buffer: string; locked: boolean }) {
  const n = buffer.length
  return (
    <div
      className={`absolute z-[5] -translate-x-1/2 whitespace-nowrap rounded-lg border px-3 py-1 font-mono text-lg ${locked ? 'border-accent2 bg-accent2/15 shadow-glow2' : 'border-white/15 bg-ink-700/80'}`}
      style={{ left: `${v.x * 100}%`, top: `${v.y * 88}%` }}
    >
      <span className="text-accent2">{v.text.slice(0, n)}</span>
      <span className="text-white">{v.text.slice(n)}</span>
    </div>
  )
}
