import { useEffect, useState } from 'react'

/** Tween a number from 0 to `value`. Respects reduced motion by jumping straight to the end. */
export function CountUp({ value, duration = 900, decimals = 0, className = '' }: { value: number; duration?: number; decimals?: number; className?: string }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduce || duration <= 0) {
      setV(value)
      return
    }
    let raf = 0
    const t0 = performance.now()
    const loop = (t: number) => {
      const k = Math.min(1, (t - t0) / duration)
      setV(value * (1 - Math.pow(1 - k, 3)))
      if (k < 1) raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return <span className={`tabular-nums ${className}`}>{decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString()}</span>
}
