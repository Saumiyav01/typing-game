import * as L from 'lucide-react'
import type { LucideProps } from 'lucide-react'
import type { ModeId } from '../../engine/types'

/** Resolve an icon by its lucide name (achievements store names, not components). */
export function Icon({ name, ...props }: { name: string } & LucideProps) {
  const C = (L as unknown as Record<string, React.ComponentType<LucideProps>>)[name] ?? L.Circle
  return <C {...props} />
}

export const MODE_ICON: Record<ModeId, string> = {
  'neural-rush': 'BrainCircuit',
  'code-breaker': 'Terminal',
  'time-collapse': 'Hourglass',
  precision: 'Crosshair',
  'word-invasion': 'Rocket',
  blindfold: 'EyeOff',
}
