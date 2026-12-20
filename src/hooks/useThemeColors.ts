import { themeById } from '../game/themes'
import { useStore } from '../storage/store'

/** Resolved rgb() strings for chart libraries, which cannot read CSS variables in SVG attributes. */
export function useThemeColors() {
  const { profile } = useStore()
  const t = themeById(profile.theme)
  const rgb = (triplet: string) => `rgb(${triplet.trim().split(/\s+/).join(',')})`
  return { accent: rgb(t.accent), accent2: rgb(t.accent2), good: '#3df5a7', bad: '#ff4d6d', warn: '#ffb347', grid: 'rgba(255,255,255,0.08)', axis: '#7c8399' }
}
