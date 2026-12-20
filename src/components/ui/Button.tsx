import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'

interface Props {
  children: ReactNode
  to?: string
  onClick?: () => void
  variant?: 'primary' | 'ghost' | 'outline'
  size?: 'md' | 'lg' | 'sm'
  className?: string
  disabled?: boolean
  type?: 'button' | 'submit'
  title?: string
}

const VARIANT = {
  primary: 'bg-gradient-to-r from-accent to-accent2 text-void font-semibold shadow-glow hover:brightness-110',
  ghost: 'bg-white/5 text-slate-100 hover:bg-white/10',
  outline: 'border border-white/20 text-slate-100 hover:border-accent/70 hover:bg-white/5',
}
const SIZE = { sm: 'px-3 py-1.5 text-sm', md: 'px-5 py-2.5 text-sm', lg: 'px-8 py-4 text-base' }

export function Button({ children, to, onClick, variant = 'primary', size = 'md', className = '', disabled, type = 'button', title }: Props) {
  const cls = `inline-flex items-center justify-center gap-2 rounded-xl transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent2 disabled:cursor-not-allowed disabled:opacity-40 ${VARIANT[variant]} ${SIZE[size]} ${className}`
  const motionProps = { whileHover: disabled ? undefined : { scale: 1.03 }, whileTap: disabled ? undefined : { scale: 0.97 } }
  if (to) {
    return (
      <motion.span {...motionProps} className="inline-flex">
        <Link to={to} className={cls} title={title}>
          {children}
        </Link>
      </motion.span>
    )
  }
  return (
    <motion.button {...motionProps} type={type} onClick={onClick} disabled={disabled} className={cls} title={title}>
      {children}
    </motion.button>
  )
}
