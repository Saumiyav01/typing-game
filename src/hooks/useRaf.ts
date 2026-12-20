import { useEffect, useRef } from 'react'

/** requestAnimationFrame loop with a stable callback; `dt` is seconds, clamped to avoid jumps after tab switches. */
export function useRaf(cb: (dt: number, now: number) => void, running: boolean) {
  const ref = useRef(cb)
  ref.current = cb
  useEffect(() => {
    if (!running) return
    let id = 0
    let last = performance.now()
    const loop = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000)
      last = t
      ref.current(dt, t)
      id = requestAnimationFrame(loop)
    }
    id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [running])
}
