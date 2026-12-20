import {
  ArrowUpCircle,
  BrainCircuit,
  CalendarCheck,
  Circle,
  Compass,
  Crosshair,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Hourglass,
  Keyboard,
  Medal,
  Radio,
  Rocket,
  Shield,
  Skull,
  Sparkles,
  Target,
  Terminal,
  Zap,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react'
import type { ModeId } from '../../engine/types'

/** Only the icons that achievements and modes refer to by name — keeps the bundle small. */
const ICONS: Record<string, LucideIcon> = {
  ArrowUpCircle,
  BrainCircuit,
  CalendarCheck,
  Compass,
  Crosshair,
  Crown,
  Eye,
  EyeOff,
  Flame,
  Hourglass,
  Keyboard,
  Medal,
  Radio,
  Rocket,
  Shield,
  Skull,
  Sparkles,
  Target,
  Terminal,
  Zap,
}

export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = ICONS[name] ?? Circle
  return <C {...props} />
}

export const iconNames = Object.keys(ICONS)

export const MODE_ICON: Record<ModeId, string> = {
  'neural-rush': 'BrainCircuit',
  'code-breaker': 'Terminal',
  'time-collapse': 'Hourglass',
  precision: 'Crosshair',
  'word-invasion': 'Rocket',
  blindfold: 'EyeOff',
}
