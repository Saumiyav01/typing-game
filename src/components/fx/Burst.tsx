import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useRef, useState } from 'react'

export interface BurstItem {
  id: number
  x: number // 0–100 %
  y: number
  color: string
  big: boolean
}

/** Fire-and-forget particle bursts ("energy" on correct words). Capped so it can't pile up. */
export function useBursts() {
  const [items, setItems] = useState<BurstItem[]>([])
  const id = useRef(0)
  const fire = useCallback((x = 50, y = 50, opts: { color?: string; big?: boolean } = {}) => {
    const item: BurstItem = { id: ++id.current, x, y, color: opts.color ?? 'rgb(var(--accent2))', big: !!opts.big }
    setItems((prev) => [...prev.slice(-5), item])
    window.setTimeout(() => setItems((prev) => prev.filter((p) => p.id !== item.id)), 750)
  }, [])
  return { items, fire }
}

export function BurstLayer({ items }: { items: BurstItem[] }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden>
      <AnimatePresence>
        {items.map((b) => {
          const n = b.big ? 16 : 9
          return (
            <div key={b.id} className="absolute" style={{ left: `${b.x}%`, top: `${b.y}%` }}>
              {Array.from({ length: n }, (_, i) => {
                const a = (i / n) * Math.PI * 2 + b.id
                const d = (b.big ? 90 : 48) * (0.6 + ((i * 37) % 10) / 14)
                return (
                  <motion.span
                    key={i}
                    className="absolute h-1.5 w-1.5 rounded-full"
                    style={{ background: b.color, boxShadow: `0 0 8px ${b.color}` }}
                    initial={{ x: 0, y: 0, opacity: 1, scale: 1 }}
                    animate={{ x: Math.cos(a) * d, y: Math.sin(a) * d, opacity: 0, scale: 0.2 }}
                    transition={{ duration: 0.6, ease: 'easeOut' }}
                  />
                )
              })}
            </div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
