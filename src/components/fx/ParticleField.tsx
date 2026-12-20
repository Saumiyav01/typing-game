import { useEffect, useRef } from 'react'

/**
 * Lightweight drifting-particle background. One canvas, ~70 dots, paused when the tab is hidden
 * or the user prefers reduced motion. It never touches React state.
 */
export function ParticleField({ density = 70, className = '' }: { density?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let w = 0
    let h = 0
    let raf = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const dots = Array.from({ length: density }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00006,
      vy: -0.00004 - Math.random() * 0.00008,
      r: 0.6 + Math.random() * 1.6,
      hue: Math.random() < 0.5 ? 0 : 1,
    }))
    const resize = () => {
      w = canvas.clientWidth
      h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    const color = (i: number) => {
      const cs = getComputedStyle(document.documentElement)
      return cs.getPropertyValue(i ? '--accent2' : '--accent').trim().split(/\s+/).join(',')
    }
    let c0 = color(0)
    let c1 = color(1)
    const draw = (dt: number) => {
      ctx.clearRect(0, 0, w, h)
      for (const d of dots) {
        d.x += d.vx * dt
        d.y += d.vy * dt
        if (d.y < -0.02) d.y = 1.02
        if (d.x < -0.02) d.x = 1.02
        if (d.x > 1.02) d.x = -0.02
        ctx.beginPath()
        ctx.fillStyle = `rgba(${d.hue ? c1 : c0},${0.25 + d.r * 0.2})`
        ctx.arc(d.x * w, d.y * h, d.r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    let last = performance.now()
    const loop = (t: number) => {
      const dt = Math.min(64, t - last)
      last = t
      draw(dt)
      raf = requestAnimationFrame(loop)
    }
    resize()
    if (reduce) draw(0)
    else raf = requestAnimationFrame(loop)
    const onVis = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden && !reduce) {
        last = performance.now()
        c0 = color(0)
        c1 = color(1)
        raf = requestAnimationFrame(loop)
      }
    }
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [density])

  return <canvas ref={ref} className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} aria-hidden />
}
