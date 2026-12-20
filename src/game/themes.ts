export interface Theme {
  id: string
  name: string
  unlockLevel: number
  /** space-separated RGB triplets so Tailwind's `/ <alpha>` syntax works */
  accent: string
  accent2: string
  blurb: string
}

export const THEMES: Theme[] = [
  { id: 'violet', name: 'Violet Nebula', unlockLevel: 1, accent: '139 92 246', accent2: '34 211 238', blurb: 'The original: electric violet over cold cyan.' },
  { id: 'cyan', name: 'Cyan Pulse', unlockLevel: 3, accent: '34 211 238', accent2: '129 140 248', blurb: 'Icy cyan with an indigo afterglow.' },
  { id: 'solar', name: 'Solar Flare', unlockLevel: 6, accent: '251 146 60', accent2: '244 63 94', blurb: 'Molten orange fading into crimson.' },
  { id: 'matrix', name: 'Emerald Matrix', unlockLevel: 9, accent: '52 211 153', accent2: '163 230 53', blurb: 'Terminal green, but make it elegant.' },
  { id: 'rose', name: 'Rose Singularity', unlockLevel: 12, accent: '244 114 182', accent2: '167 139 250', blurb: 'Hot rose bending toward lavender.' },
  { id: 'void', name: 'Monochrome Void', unlockLevel: 15, accent: '226 232 240', accent2: '148 163 184', blurb: 'Pure signal. No colour, all focus.' },
]

export const themeById = (id: string): Theme => THEMES.find((t) => t.id === id) ?? THEMES[0]

export function applyTheme(id: string): void {
  const t = themeById(id)
  const root = document.documentElement
  root.style.setProperty('--accent', t.accent)
  root.style.setProperty('--accent2', t.accent2)
}
