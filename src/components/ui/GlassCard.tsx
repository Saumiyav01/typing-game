import type { HTMLAttributes } from 'react'

interface Props extends HTMLAttributes<HTMLDivElement> {
  glow?: boolean
}

export function GlassCard({ className = '', glow = false, children, ...rest }: Props) {
  return (
    <div
      className={`rounded-2xl border border-white/10 bg-ink-800/70 backdrop-blur-md ${glow ? 'shadow-glow' : ''} ${className}`}
      {...rest}
    >
      {children}
    </div>
  )
}
