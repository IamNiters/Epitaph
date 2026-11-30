import type { CSSProperties } from 'react'

export const colors = {
  canvas: ['Fond', '#F8F8F6', 'Arrière-plan général'],
  surface: ['Surface', '#FFFFFF', 'Panneaux et cartes'],
  'surface-secondary': ['Surface secondaire', '#F0F0EE', 'Zones en retrait'],
  text: ['Texte principal', '#202020', 'Titres et texte courant'],
  muted: ['Texte secondaire', '#777777', 'Métadonnées et indications'],
  border: ['Bordure', '#E5E5E2', 'Séparateurs et contours'],
  lavender: ['Lavande', '#B9A7F7', 'Studio IA'],
  blue: ['Bleu poudré', '#A9D9F5', 'Design collaboratif'],
  peach: ['Pêche douce', '#FFC6AE', 'Éditeur graphique'],
  sage: ['Vert sauge', '#B9DCC4', 'Gestion de projets'],
  butter: ['Jaune beurre', '#F5E6A3', 'Éducation'],
} as const

export type Color = keyof typeof colors
export type Mode = 'light' | 'dark'
const dark = ['#19181C', '#222126', '#2C2B31', '#F5F3FA', '#B9B5C2', '#403D47']
export const spacing = [4, 8, 12, 16, 24, 32, 48, 64]
export const fonts = ['Inter', 'Space Grotesk', 'Système'] as const
const fontStacks = { Inter: 'Inter, system-ui, sans-serif', 'Space Grotesk': '"Space Grotesk", system-ui, sans-serif', Système: 'system-ui, sans-serif' }
export type Theme = {
  light: Partial<Record<Color, string>>
  dark: Partial<Record<Color, string>>
  radius: number
  gap: number
  scale: number
  duration: number
  ui: typeof fonts[number]
  heading: typeof fonts[number]
}
export const defaults: Theme = { light: {}, dark: {}, radius: 16, gap: 16, scale: 100, duration: 280, ui: 'Inter', heading: 'Space Grotesk' }
export const limits = { radius: [0, 32], gap: [4, 32], scale: [85, 120], duration: [0, 600] } as const
export const storageKey = 'epitaph.design-system.v1'
export const workspaceThemeKey = 'epitaph.design-system.workspace-mode'
export const colorKeys = Object.keys(colors) as Color[]

export function readTheme(): Theme {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    const theme = { ...defaults, light: {}, dark: {} } as Theme
    for (const mode of ['light', 'dark'] as const) {
      for (const key of colorKeys) {
        const value = saved?.[mode]?.[key]
        if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) theme[mode][key] = value
      }
    }
    for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
      const [min, max] = limits[key]
      const value = saved?.[key]
      if (Number.isInteger(value) && value >= min && value <= max) theme[key] = value
    }
    for (const key of ['ui', 'heading'] as const) {
      if (fonts.includes(saved?.[key])) theme[key] = saved[key]
    }
    return theme
  } catch {
    return defaults
  }
}

export function palette(theme: Theme, mode: Mode) {
  return Object.fromEntries(colorKeys.map((key, index) => [
    key, theme[mode][key] ?? (mode === 'dark' ? dark[index] : undefined) ?? colors[key][1],
  ])) as Record<Color, string>
}

export function variables(theme: Theme, mode: Mode) {
  const swatches = palette(theme, mode)
  return {
    ...Object.fromEntries(colorKeys.map(key => ['--ep-' + key, swatches[key]])),
    ...Object.fromEntries(spacing.map(size => ['--ep-space-' + size, size + 'px'])),
    '--ep-on-accent': contrast(swatches.lavender, '#202020') >= contrast(swatches.lavender, '#FFFFFF') ? '#202020' : '#FFFFFF',
    '--ep-shadow-raised': mode === 'dark' ? '0 3px 14px #0005' : '0 2px 4px #27203708, 0 9px 24px #2720370b',
    '--ep-shadow-floating': mode === 'dark' ? '0 12px 36px #0008' : '0 4px 10px #27203713, 0 20px 46px #27203721',
    '--ep-radius': theme.radius + 'px',
    '--ep-gap': theme.gap + 'px',
    '--ep-scale': theme.scale / 100,
    '--ep-duration': theme.duration + 'ms',
    '--ep-font-ui': fontStacks[theme.ui],
    '--ep-font-heading': fontStacks[theme.heading],
  }
}

export function previewStyle(theme: Theme, mode: Mode): CSSProperties {
  return { ...variables(theme, mode), colorScheme: mode } as CSSProperties
}

export function exportTheme(theme: Theme) {
  return (['light', 'dark'] as const).map(mode => {
    const declarations = Object.entries(variables(theme, mode)).map(([key, value]) => '  ' + key + ': ' + value + ';')
    const selector = mode === 'light' ? ':root, [data-ep-theme="light"]' : '[data-ep-theme="dark"]'
    return selector + ' {\n' + declarations.join('\n') + '\n}'
  }).join('\n\n')
}

export function contrast(a: string, b: string) {
  function luminance(hex: string) {
    const channels = hex.slice(1).match(/../g)!.map(pair => {
      const value = parseInt(pair, 16) / 255
      return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4
    })
    return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722
  }
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (values[0] + .05) / (values[1] + .05)
}

export function readWorkspacePreview(): { mode: Mode; theme: Theme } | null {
  try {
    const mode = localStorage.getItem(workspaceThemeKey)
    if (mode === 'light' || mode === 'dark') return { mode, theme: readTheme() }
  } catch {
    // The workspace can render without access to local storage.
  }
  return null
}

