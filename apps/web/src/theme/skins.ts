import type { CSSProperties } from 'react'

export const colorMeta = {
  canvas: ['Fond', '#F8F8F6', 'Arrière-plan général'],
  surface: ['Surface', '#FFFFFF', 'Panneaux et cartes'],
  'surface-secondary': ['Surface secondaire', '#F0F0EE', 'Zones en retrait'],
  text: ['Texte principal', '#202020', 'Titres et texte courant'],
  muted: ['Texte secondaire', '#777777', 'Métadonnées et indications'],
  border: ['Bordure', '#E5E5E2', 'Séparateurs et contours'],
  lavender: ['Lavande', '#B9A7F7', 'Studio IA (GraphLabs)'],
  blue: ['Bleu poudré', '#A9D9F5', 'Design collaboratif (Forma)'],
  peach: ['Pêche douce', '#FFC6AE', 'Éditeur graphique (Layer)'],
  sage: ['Vert sauge', '#B9DCC4', 'Gestion de projets (Orbit)'],
  butter: ['Jaune beurre', '#F5E6A3', 'Éducation (Aula)'],
} as const

export type Color = keyof typeof colorMeta
export const colorKeys = Object.keys(colorMeta) as Color[]
export type Mode = 'light' | 'dark'
export const spacing = [4, 8, 12, 16, 24, 32, 48, 64] as const

export const fonts = [
  'Inter',
  'Space Grotesk',
  'Manrope',
  'JetBrains Mono',
  'IBM Plex Mono',
  'Instrument Serif',
  'Système',
] as const

export type FontChoice = (typeof fonts)[number]

export const fontStacks: Record<FontChoice, string> = {
  Inter: 'Inter, system-ui, sans-serif',
  'Space Grotesk': '"Space Grotesk", system-ui, sans-serif',
  Manrope: 'Manrope, Inter, system-ui, sans-serif',
  'JetBrains Mono': '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  'IBM Plex Mono': '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  'Instrument Serif': '"Instrument Serif", Georgia, "Times New Roman", serif',
  Système: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
}

export const limits = {
  radius: [0, 32],
  gap: [4, 32],
  scale: [85, 120],
  duration: [0, 600],
} as const

export type SkinId =
  | 'default'
  | 'terminal'
  | 'cyberpunk'
  | 'liquid-glass'
  | 'skeuomorphic'
  | 'long-shadow'
  | 'neumorphism'
  | 'editorial'
  | 'blueprint'
  | 'neo-brutalist'
  | 'focus'
  | 'retro-os'

export type AppId = 'hub' | 'graphlabs' | 'layer' | 'aula'
export type AppearanceTarget = 'global' | AppId

export const APP_TARGETS: ReadonlyArray<{
  id: AppId
  label: string
  subtitle: string
  accent: Color
}> = [
  { id: 'hub', label: 'Mon espace', subtitle: 'Hub et paramètres', accent: 'lavender' },
  { id: 'graphlabs', label: 'GraphLabs', subtitle: 'Studio IA créatif', accent: 'lavender' },
  { id: 'layer', label: 'Layer', subtitle: 'Éditeur graphique', accent: 'peach' },
  { id: 'aula', label: 'Aula', subtitle: 'Espace éducatif', accent: 'butter' },
]

/** Map every EPITAPH app id (including upcoming preview apps) to its semantic studio color token. */
export const APP_ACCENT_COLOR: Record<string, Color> = {
  hub: 'lavender',
  graphlabs: 'lavender',
  layer: 'peach',
  forma: 'blue',
  motion: 'peach',
  campaign: 'butter',
  orbit: 'sage',
  aula: 'butter',
  collective: 'lavender',
}

export type Palette = Record<Color, string>

export interface SkinMaterials {
  shadowFlat: string
  shadowRaised: string
  shadowFloating: string
  shadowInset: string
  surfaceBackdrop: string
  surfaceHighlight: string
  accentGlow: string
  borderWidth: string
  borderStyle: string
}

export interface SkinDefinition {
  id: SkinId
  name: string
  tagline: string
  category: 'essentiel' | 'expressif' | 'matiere' | 'editorial'
  light: Palette
  dark: Palette
  radius: number
  gap: number
  scale: number
  duration: number
  ui: FontChoice
  heading: FontChoice
  materials: Record<Mode, SkinMaterials>
}

export interface ThemeOverrides {
  light?: Partial<Record<Color, string>>
  dark?: Partial<Record<Color, string>>
  radius?: number
  gap?: number
  scale?: number
  duration?: number
  ui?: FontChoice
  heading?: FontChoice
}

export interface TargetAppearanceConfig {
  mode?: Mode
  skin?: SkinId
  overrides?: ThemeOverrides
}

export interface AppearancePreferences {
  version: 1
  global: {
    mode: Mode
    skin: SkinId
    overrides?: ThemeOverrides
  }
  apps: Partial<Record<AppId, TargetAppearanceConfig>>
}

/** Optional future tenant/white-label layer applied between the base skin and user prefs. */
export interface TenantAppearancePolicy {
  skin?: SkinId
  mode?: Mode
  overrides?: ThemeOverrides
  lockSkin?: boolean
}

export interface ResolvedTheme {
  light: Palette
  dark: Palette
  radius: number
  gap: number
  scale: number
  duration: number
  ui: FontChoice
  heading: FontChoice
}

export interface ResolvedAppearance {
  skin: SkinId
  skinDef: SkinDefinition
  mode: Mode
  theme: ResolvedTheme
  overrides: ThemeOverrides
}

export const DEFAULT_PREFERENCES: AppearancePreferences = {
  version: 1,
  global: { mode: 'light', skin: 'default' },
  apps: {},
}

export const SKINS: readonly SkinDefinition[] = [
  {
    id: 'default',
    name: 'Défaut',
    tagline: 'Pastels doux, surfaces aérées et profondeur subtile.',
    category: 'essentiel',
    light: {
      canvas: '#F8F8F6',
      surface: '#FFFFFF',
      'surface-secondary': '#F0F0EE',
      text: '#202020',
      muted: '#777777',
      border: '#E5E5E2',
      lavender: '#B9A7F7',
      blue: '#A9D9F5',
      peach: '#FFC6AE',
      sage: '#B9DCC4',
      butter: '#F5E6A3',
    },
    dark: {
      canvas: '#19181C',
      surface: '#222126',
      'surface-secondary': '#2C2B31',
      text: '#F5F3FA',
      muted: '#B9B5C2',
      border: '#403D47',
      lavender: '#B9A7F7',
      blue: '#A9D9F5',
      peach: '#FFC6AE',
      sage: '#B9DCC4',
      butter: '#F5E6A3',
    },
    radius: 16,
    gap: 16,
    scale: 100,
    duration: 280,
    ui: 'Inter',
    heading: 'Space Grotesk',
    materials: {
      light: {
        shadowFlat: 'none',
        shadowRaised: '0 2px 4px #27203708, 0 9px 24px #2720370b',
        shadowFloating: '0 4px 10px #27203713, 0 20px 46px #27203721',
        shadowInset: 'inset 0 1px 2px rgba(28, 27, 26, 0.05)',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.7)',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
      dark: {
        shadowFlat: 'none',
        shadowRaised: '0 3px 14px #00000055',
        shadowFloating: '0 12px 36px #00000088',
        shadowInset: 'inset 0 1px 3px rgba(0, 0, 0, 0.35)',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
    },
  },
  {
    id: 'terminal',
    name: 'Terminal',
    tagline: 'Minimalisme TUI, monospace, traits 1px et inversion vidéo.',
    category: 'essentiel',
    light: {
      canvas: '#F4F4F0',
      surface: '#FFFFFF',
      'surface-secondary': '#EAEAE4',
      text: '#111111',
      muted: '#575752',
      border: '#2A2A26',
      lavender: '#5B3FD6',
      blue: '#0E639C',
      peach: '#B8421B',
      sage: '#1F6E43',
      butter: '#8A6100',
    },
    dark: {
      canvas: '#0A0A0B',
      surface: '#111113',
      'surface-secondary': '#18181B',
      text: '#EAEAE6',
      muted: '#989890',
      border: '#323236',
      lavender: '#C4A7FF',
      blue: '#56CCF2',
      peach: '#FF8A65',
      sage: '#6FCF97',
      butter: '#F2C94C',
    },
    radius: 0,
    gap: 12,
    scale: 96,
    duration: 60,
    ui: 'JetBrains Mono',
    heading: 'JetBrains Mono',
    materials: {
      light: {
        shadowFlat: 'none',
        shadowRaised: 'none',
        shadowFloating: '4px 4px 0 rgba(17, 17, 17, 0.14)',
        shadowInset: 'none',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
      dark: {
        shadowFlat: 'none',
        shadowRaised: 'none',
        shadowFloating: '0 0 0 1px #4A4A52',
        shadowInset: 'none',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
    },
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    tagline: 'HUD synth-tech, bordures nettes et néons calibrés par studio.',
    category: 'expressif',
    light: {
      canvas: '#F2F5F9',
      surface: '#FFFFFF',
      'surface-secondary': '#E4EBF3',
      text: '#0D1321',
      muted: '#4A5872',
      border: '#9FB2C9',
      lavender: '#7C3AED',
      blue: '#0284C7',
      peach: '#EA580C',
      sage: '#059669',
      butter: '#CA8A04',
    },
    dark: {
      canvas: '#07080F',
      surface: '#0E1120',
      'surface-secondary': '#15192E',
      text: '#EDF2FF',
      muted: '#8D9BC2',
      border: '#283359',
      lavender: '#C084FC',
      blue: '#22D3EE',
      peach: '#FF6B4A',
      sage: '#34D399',
      butter: '#FACC15',
    },
    radius: 2,
    gap: 16,
    scale: 100,
    duration: 160,
    ui: 'Space Grotesk',
    heading: 'Space Grotesk',
    materials: {
      light: {
        shadowFlat: 'none',
        shadowRaised: '0 2px 10px rgba(13, 19, 33, 0.08)',
        shadowFloating: '0 10px 28px rgba(13, 19, 33, 0.16)',
        shadowInset: 'inset 0 1px 3px rgba(13, 19, 33, 0.08)',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.9)',
        accentGlow: '0 0 14px color-mix(in srgb, var(--ep-lavender) 35%, transparent)',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
      dark: {
        shadowFlat: 'none',
        shadowRaised: '0 0 0 1px rgba(192, 132, 252, 0.18), 0 8px 24px rgba(0, 0, 0, 0.55)',
        shadowFloating: '0 0 22px rgba(192, 132, 252, 0.24), 0 14px 36px rgba(0, 0, 0, 0.72)',
        shadowInset: 'inset 0 1px 4px rgba(0, 0, 0, 0.65)',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'inset 0 1px 0 rgba(192, 132, 252, 0.22)',
        accentGlow: '0 0 18px color-mix(in srgb, var(--ep-lavender) 48%, transparent)',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
    },
  },
  {
    id: 'liquid-glass',
    name: 'LiquidGlass',
    tagline: 'Verre réfractif translucide, reflets spéculaires et halos doux.',
    category: 'matiere',
    light: {
      canvas: '#EDF1F7',
      surface: '#FFFFFF',
      'surface-secondary': '#E6ECF5',
      text: '#141923',
      muted: '#576275',
      border: '#CFD9E8',
      lavender: '#9B84F7',
      blue: '#66B8F2',
      peach: '#FF9B7A',
      sage: '#72C899',
      butter: '#ECCB63',
    },
    dark: {
      canvas: '#0C0F17',
      surface: '#171C29',
      'surface-secondary': '#1E2536',
      text: '#F3F6FC',
      muted: '#9CA8C0',
      border: '#333D54',
      lavender: '#BBA6FF',
      blue: '#79CEFF',
      peach: '#FFA98B',
      sage: '#8CE0B0',
      butter: '#F5DA78',
    },
    radius: 22,
    gap: 18,
    scale: 100,
    duration: 320,
    ui: 'Manrope',
    heading: 'Space Grotesk',
    materials: {
      light: {
        shadowFlat: 'none',
        shadowRaised: '0 8px 30px -6px rgba(31, 41, 71, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.85)',
        shadowFloating: '0 18px 48px -8px rgba(31, 41, 71, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.92)',
        shadowInset: 'inset 0 1px 3px rgba(31, 41, 71, 0.08)',
        surfaceBackdrop: 'blur(20px) saturate(180%)',
        surfaceHighlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.88)',
        accentGlow: '0 8px 24px color-mix(in srgb, var(--ep-lavender) 28%, transparent)',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
      dark: {
        shadowFlat: 'none',
        shadowRaised: '0 10px 32px -8px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
        shadowFloating: '0 20px 54px -10px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.18)',
        shadowInset: 'inset 0 1px 4px rgba(0, 0, 0, 0.45)',
        surfaceBackdrop: 'blur(22px) saturate(170%)',
        surfaceHighlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.16)',
        accentGlow: '0 8px 26px color-mix(in srgb, var(--ep-lavender) 26%, transparent)',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
    },
  },
  {
    id: 'skeuomorphic',
    name: 'Skeuomorphic',
    tagline: 'Matière tactile, biseaux lumineux et contrôles physiques.',
    category: 'matiere',
    light: {
      canvas: '#E9E8E3',
      surface: '#F6F5F1',
      'surface-secondary': '#DDDCD5',
      text: '#1D1C1A',
      muted: '#636059',
      border: '#C7C5BC',
      lavender: '#8A72DF',
      blue: '#4A98C9',
      peach: '#DF7452',
      sage: '#4F9B71',
      butter: '#C49B33',
    },
    dark: {
      canvas: '#1A1B1E',
      surface: '#25272C',
      'surface-secondary': '#141518',
      text: '#F0EFEA',
      muted: '#9B9EA6',
      border: '#3A3D45',
      lavender: '#B6A1F7',
      blue: '#7BC8F0',
      peach: '#F59B7B',
      sage: '#7ED1A2',
      butter: '#EBC96E',
    },
    radius: 12,
    gap: 16,
    scale: 100,
    duration: 200,
    ui: 'Inter',
    heading: 'Space Grotesk',
    materials: {
      light: {
        shadowFlat: 'inset 0 1px 0 rgba(255, 255, 255, 0.75)',
        shadowRaised: '0 2px 5px rgba(29, 28, 26, 0.12), 0 6px 14px rgba(29, 28, 26, 0.08), inset 0 1px 0 rgba(255, 255, 255, 0.92), inset 0 -1px 0 rgba(29, 28, 26, 0.08)',
        shadowFloating: '0 10px 26px rgba(29, 28, 26, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.95)',
        shadowInset: 'inset 0 2px 5px rgba(29, 28, 26, 0.14), inset 0 -1px 0 rgba(255, 255, 255, 0.8)',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.9)',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
      dark: {
        shadowFlat: 'inset 0 1px 0 rgba(255, 255, 255, 0.06)',
        shadowRaised: '0 3px 8px rgba(0, 0, 0, 0.45), 0 8px 18px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.12), inset 0 -1px 0 rgba(0, 0, 0, 0.45)',
        shadowFloating: '0 14px 34px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
        shadowInset: 'inset 0 2px 6px rgba(0, 0, 0, 0.6), inset 0 -1px 0 rgba(255, 255, 255, 0.06)',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.11)',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
    },
  },
  {
    id: 'long-shadow',
    name: 'LongShadow',
    tagline: 'Flat 2.0 géométrique avec ombres portées diagonales nettes.',
    category: 'expressif',
    light: {
      canvas: '#F6F4EC',
      surface: '#FFFFFF',
      'surface-secondary': '#ECE8DA',
      text: '#1A1A1A',
      muted: '#5C5A52',
      border: '#222220',
      lavender: '#8E75F5',
      blue: '#3FA9E8',
      peach: '#F27852',
      sage: '#46B37A',
      butter: '#E6B830',
    },
    dark: {
      canvas: '#141519',
      surface: '#1D1F26',
      'surface-secondary': '#262933',
      text: '#F7F7F2',
      muted: '#A6A9B6',
      border: '#454A5C',
      lavender: '#B49DFF',
      blue: '#6CC8FF',
      peach: '#FF9675',
      sage: '#6CD99D',
      butter: '#F7D25C',
    },
    radius: 8,
    gap: 18,
    scale: 100,
    duration: 120,
    ui: 'Space Grotesk',
    heading: 'Space Grotesk',
    materials: {
      light: {
        shadowFlat: 'none',
        shadowRaised: '5px 5px 0 color-mix(in srgb, var(--ep-border) 28%, transparent)',
        shadowFloating: '8px 8px 0 color-mix(in srgb, var(--ep-border) 34%, transparent)',
        shadowInset: 'inset 2px 2px 0 color-mix(in srgb, var(--ep-border) 14%, transparent)',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '1.5px',
        borderStyle: 'solid',
      },
      dark: {
        shadowFlat: 'none',
        shadowRaised: '5px 5px 0 #070709',
        shadowFloating: '8px 8px 0 #050507',
        shadowInset: 'inset 2px 2px 0 #0A0B0E',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '1.5px',
        borderStyle: 'solid',
      },
    },
  },
  {
    id: 'neumorphism',
    name: 'Neumorphism',
    tagline: 'Surfaces douces extrudées et creusées dans la même matière.',
    category: 'matiere',
    light: {
      canvas: '#E8EAEF',
      surface: '#E8EAEF',
      'surface-secondary': '#DFE2E9',
      text: '#222630',
      muted: '#646B7A',
      border: '#D2D6E0',
      lavender: '#8D77EB',
      blue: '#4EA2DE',
      peach: '#EB8260',
      sage: '#52AD7B',
      butter: '#D4A93B',
    },
    dark: {
      canvas: '#1F2229',
      surface: '#1F2229',
      'surface-secondary': '#191B21',
      text: '#EEF0F6',
      muted: '#98A0B0',
      border: '#2D313B',
      lavender: '#B6A2FA',
      blue: '#79CAFA',
      peach: '#FFA486',
      sage: '#82D8A8',
      butter: '#F2D479',
    },
    radius: 18,
    gap: 20,
    scale: 100,
    duration: 240,
    ui: 'Manrope',
    heading: 'Space Grotesk',
    materials: {
      light: {
        shadowFlat: 'none',
        shadowRaised: '6px 6px 14px color-mix(in srgb, var(--ep-canvas) 80%, #000), -6px -6px 14px color-mix(in srgb, var(--ep-canvas) 65%, #fff)',
        shadowFloating: '10px 10px 22px color-mix(in srgb, var(--ep-canvas) 76%, #000), -10px -10px 22px color-mix(in srgb, var(--ep-canvas) 55%, #fff)',
        shadowInset: 'inset 4px 4px 9px color-mix(in srgb, var(--ep-canvas) 80%, #000), inset -4px -4px 9px color-mix(in srgb, var(--ep-canvas) 62%, #fff)',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
      dark: {
        shadowFlat: 'none',
        shadowRaised: '6px 6px 14px color-mix(in srgb, var(--ep-canvas) 58%, #000), -5px -5px 12px color-mix(in srgb, var(--ep-canvas) 90%, #fff)',
        shadowFloating: '10px 10px 22px color-mix(in srgb, var(--ep-canvas) 50%, #000), -8px -8px 18px color-mix(in srgb, var(--ep-canvas) 88%, #fff)',
        shadowInset: 'inset 4px 4px 9px color-mix(in srgb, var(--ep-canvas) 56%, #000), inset -4px -4px 9px color-mix(in srgb, var(--ep-canvas) 90%, #fff)',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
    },
  },
  {
    id: 'editorial',
    name: 'Éditorial',
    tagline: 'Carnet typographique, titres serif et filets fins de revue.',
    category: 'editorial',
    light: {
      canvas: '#FBF9F4',
      surface: '#FFFFFF',
      'surface-secondary': '#F2EFE7',
      text: '#1B1917',
      muted: '#68635A',
      border: '#DDD8CC',
      lavender: '#6B52B8',
      blue: '#2B6E99',
      peach: '#C25634',
      sage: '#2F7A52',
      butter: '#9E7419',
    },
    dark: {
      canvas: '#161412',
      surface: '#1F1C19',
      'surface-secondary': '#292521',
      text: '#F4EFE6',
      muted: '#ACA395',
      border: '#3D3730',
      lavender: '#C2B0F5',
      blue: '#8EC5E8',
      peach: '#F0A389',
      sage: '#95CCA9',
      butter: '#E8CE82',
    },
    radius: 4,
    gap: 16,
    scale: 102,
    duration: 260,
    ui: 'Inter',
    heading: 'Instrument Serif',
    materials: {
      light: {
        shadowFlat: 'none',
        shadowRaised: '0 1px 2px rgba(27, 25, 23, 0.05)',
        shadowFloating: '0 12px 30px rgba(27, 25, 23, 0.1)',
        shadowInset: 'none',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
      dark: {
        shadowFlat: 'none',
        shadowRaised: '0 1px 3px rgba(0, 0, 0, 0.35)',
        shadowFloating: '0 12px 32px rgba(0, 0, 0, 0.55)',
        shadowInset: 'none',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
    },
  },
  {
    id: 'blueprint',
    name: 'Blueprint',
    tagline: 'Plan d’architecte, quadrillage millimétré et tracés CAD.',
    category: 'editorial',
    light: {
      canvas: '#F3F6FA',
      surface: '#FFFFFF',
      'surface-secondary': '#E5EDF6',
      text: '#0F2442',
      muted: '#4A6588',
      border: '#B6C9E0',
      lavender: '#5D4AD9',
      blue: '#0E6BB8',
      peach: '#C9522B',
      sage: '#1B7D54',
      butter: '#9E720A',
    },
    dark: {
      canvas: '#0B1A30',
      surface: '#102442',
      'surface-secondary': '#163057',
      text: '#E8F1FC',
      muted: '#8EB0D9',
      border: '#2B5185',
      lavender: '#B9A8FF',
      blue: '#6CD3FF',
      peach: '#FF9B73',
      sage: '#6CE0AE',
      butter: '#F7D774',
    },
    radius: 2,
    gap: 16,
    scale: 98,
    duration: 140,
    ui: 'IBM Plex Mono',
    heading: 'Space Grotesk',
    materials: {
      light: {
        shadowFlat: 'none',
        shadowRaised: '0 2px 6px rgba(15, 36, 66, 0.07)',
        shadowFloating: '0 10px 24px rgba(15, 36, 66, 0.14)',
        shadowInset: 'none',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
      dark: {
        shadowFlat: 'none',
        shadowRaised: '0 0 0 1px rgba(108, 211, 255, 0.18)',
        shadowFloating: '0 10px 28px rgba(3, 10, 22, 0.65)',
        shadowInset: 'none',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
    },
  },
  {
    id: 'neo-brutalist',
    name: 'Neo-Brutalist',
    tagline: 'Contours épais 2px, contrastes francs et accents pop.',
    category: 'expressif',
    light: {
      canvas: '#FFFDF5',
      surface: '#FFFFFF',
      'surface-secondary': '#F4EFE0',
      text: '#111111',
      muted: '#4A4A45',
      border: '#111111',
      lavender: '#A78BFA',
      blue: '#38BDF8',
      peach: '#FB923C',
      sage: '#4ADE80',
      butter: '#FACC15',
    },
    dark: {
      canvas: '#121212',
      surface: '#1C1C1C',
      'surface-secondary': '#262626',
      text: '#FAFAFA',
      muted: '#B5B5AE',
      border: '#F5F5F0',
      lavender: '#C4B5FD',
      blue: '#7DD3FC',
      peach: '#FDBA74',
      sage: '#86EFAC',
      butter: '#FDE047',
    },
    radius: 0,
    gap: 16,
    scale: 100,
    duration: 90,
    ui: 'Space Grotesk',
    heading: 'Space Grotesk',
    materials: {
      light: {
        shadowFlat: 'none',
        shadowRaised: '4px 4px 0 #111111',
        shadowFloating: '6px 6px 0 #111111',
        shadowInset: 'none',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '2px',
        borderStyle: 'solid',
      },
      dark: {
        shadowFlat: 'none',
        shadowRaised: '4px 4px 0 #F5F5F0',
        shadowFloating: '6px 6px 0 #F5F5F0',
        shadowInset: 'none',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '2px',
        borderStyle: 'solid',
      },
    },
  },
  {
    id: 'focus',
    name: 'Focus / E-Ink',
    tagline: 'Contraste maximal AAA, zéro distraction et zéro animation.',
    category: 'editorial',
    light: {
      canvas: '#FFFFFF',
      surface: '#FFFFFF',
      'surface-secondary': '#F2F2F0',
      text: '#000000',
      muted: '#3F3F3C',
      border: '#1F1F1D',
      lavender: '#4C2FC2',
      blue: '#0A568C',
      peach: '#A63814',
      sage: '#17633A',
      butter: '#7A5400',
    },
    dark: {
      canvas: '#000000',
      surface: '#0D0D0D',
      'surface-secondary': '#1A1A1A',
      text: '#FFFFFF',
      muted: '#D4D4CE',
      border: '#A3A39E',
      lavender: '#D1C2FF',
      blue: '#8AE0FF',
      peach: '#FFB094',
      sage: '#94F0BC',
      butter: '#FFE580',
    },
    radius: 4,
    gap: 20,
    scale: 104,
    duration: 0,
    ui: 'Inter',
    heading: 'Inter',
    materials: {
      light: {
        shadowFlat: 'none',
        shadowRaised: 'none',
        shadowFloating: '0 0 0 2px #000000',
        shadowInset: 'none',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '1.5px',
        borderStyle: 'solid',
      },
      dark: {
        shadowFlat: 'none',
        shadowRaised: 'none',
        shadowFloating: '0 0 0 2px #FFFFFF',
        shadowInset: 'none',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'none',
        accentGlow: 'none',
        borderWidth: '1.5px',
        borderStyle: 'solid',
      },
    },
  },
  {
    id: 'retro-os',
    name: 'Retro OS',
    tagline: 'Workstation 90s, biseaux pixel 1px et fenêtres classiques.',
    category: 'expressif',
    light: {
      canvas: '#D6D6D0',
      surface: '#ECECE8',
      'surface-secondary': '#C8C8C0',
      text: '#141414',
      muted: '#4D4D48',
      border: '#5A5A54',
      lavender: '#7C68D6',
      blue: '#3A85C4',
      peach: '#D16A47',
      sage: '#3E8C60',
      butter: '#B89028',
    },
    dark: {
      canvas: '#1E2229',
      surface: '#2A2F38',
      'surface-secondary': '#161920',
      text: '#EAECE8',
      muted: '#A0A6B0',
      border: '#606875',
      lavender: '#B5A4FA',
      blue: '#75C6F0',
      peach: '#F29A7A',
      sage: '#7AD4A2',
      butter: '#EDD074',
    },
    radius: 0,
    gap: 12,
    scale: 98,
    duration: 0,
    ui: 'IBM Plex Mono',
    heading: 'IBM Plex Mono',
    materials: {
      light: {
        shadowFlat: 'none',
        shadowRaised: 'inset 1px 1px 0 #FFFFFF, inset -1px -1px 0 #7C7C74, 2px 2px 0 rgba(20, 20, 20, 0.18)',
        shadowFloating: 'inset 1px 1px 0 #FFFFFF, inset -1px -1px 0 #7C7C74, 4px 4px 0 rgba(20, 20, 20, 0.28)',
        shadowInset: 'inset 1px 1px 0 #6C6C64, inset -1px -1px 0 #FFFFFF',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'inset 1px 1px 0 #FFFFFF',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
      dark: {
        shadowFlat: 'none',
        shadowRaised: 'inset 1px 1px 0 #4B5260, inset -1px -1px 0 #0D0F14, 2px 2px 0 rgba(0, 0, 0, 0.45)',
        shadowFloating: 'inset 1px 1px 0 #4B5260, inset -1px -1px 0 #0D0F14, 4px 4px 0 rgba(0, 0, 0, 0.65)',
        shadowInset: 'inset 1px 1px 0 #0D0F14, inset -1px -1px 0 #464D5A',
        surfaceBackdrop: 'none',
        surfaceHighlight: 'inset 1px 1px 0 #4B5260',
        accentGlow: 'none',
        borderWidth: '1px',
        borderStyle: 'solid',
      },
    },
  },
] as const

export const SKIN_MAP: Record<SkinId, SkinDefinition> = Object.fromEntries(
  SKINS.map((skin) => [skin.id, skin]),
) as Record<SkinId, SkinDefinition>

export const SKIN_IDS = SKINS.map((s) => s.id) as SkinId[]

export function isSkinId(value: unknown): value is SkinId {
  return typeof value === 'string' && value in SKIN_MAP
}

export function isMode(value: unknown): value is Mode {
  return value === 'light' || value === 'dark'
}

export function isAppId(value: unknown): value is AppId {
  return value === 'hub' || value === 'graphlabs' || value === 'layer' || value === 'aula'
}

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
}

export function contrastRatio(a: string, b: string): number {
  function luminance(hex: string) {
    const channels = hex.slice(1).match(/../g)!.map((pair) => {
      const value = parseInt(pair, 16) / 255
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
    })
    return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
  }
  const values = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (values[0] + 0.05) / (values[1] + 0.05)
}

export function sanitizeOverrides(raw: unknown): ThemeOverrides {
  if (!raw || typeof raw !== 'object') return {}
  const input = raw as Record<string, unknown>
  const out: ThemeOverrides = {}

  for (const mode of ['light', 'dark'] as const) {
    const rawMap = input[mode]
    if (rawMap && typeof rawMap === 'object') {
      const cleanMap: Partial<Record<Color, string>> = {}
      for (const key of colorKeys) {
        const value = (rawMap as Record<string, unknown>)[key]
        if (isHexColor(value)) cleanMap[key] = value.toUpperCase()
      }
      if (Object.keys(cleanMap).length > 0) out[mode] = cleanMap
    }
  }

  for (const key of Object.keys(limits) as (keyof typeof limits)[]) {
    const [min, max] = limits[key]
    const value = input[key]
    if (typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max) {
      out[key] = value
    }
  }

  for (const key of ['ui', 'heading'] as const) {
    const value = input[key]
    if (typeof value === 'string' && (fonts as readonly string[]).includes(value)) {
      out[key] = value as FontChoice
    }
  }

  return out
}

export function sanitizePreferences(raw: unknown): AppearancePreferences {
  const result: AppearancePreferences = {
    version: 1,
    global: { mode: 'light', skin: 'default' },
    apps: {},
  }
  if (!raw || typeof raw !== 'object') return result
  const input = raw as Record<string, unknown>

  const globalRaw = input.global
  if (globalRaw && typeof globalRaw === 'object') {
    const g = globalRaw as Record<string, unknown>
    if (isMode(g.mode)) result.global.mode = g.mode
    if (isSkinId(g.skin)) result.global.skin = g.skin
    const overrides = sanitizeOverrides(g.overrides)
    if (Object.keys(overrides).length > 0) result.global.overrides = overrides
  }

  const appsRaw = input.apps
  if (appsRaw && typeof appsRaw === 'object') {
    for (const [appId, appCfg] of Object.entries(appsRaw as Record<string, unknown>)) {
      if (!isAppId(appId) || !appCfg || typeof appCfg !== 'object') continue
      const cfg = appCfg as Record<string, unknown>
      const clean: TargetAppearanceConfig = {}
      if (isMode(cfg.mode)) clean.mode = cfg.mode
      if (isSkinId(cfg.skin)) clean.skin = cfg.skin
      const overrides = sanitizeOverrides(cfg.overrides)
      if (Object.keys(overrides).length > 0) clean.overrides = overrides
      if (Object.keys(clean).length > 0) result.apps[appId] = clean
    }
  }

  return result
}

export function mergeOverrides(a?: ThemeOverrides, b?: ThemeOverrides): ThemeOverrides {
  const out: ThemeOverrides = { ...a, ...b }
  const light = { ...a?.light, ...b?.light }
  const dark = { ...a?.dark, ...b?.dark }
  if (Object.keys(light).length > 0) out.light = light
  else delete out.light
  if (Object.keys(dark).length > 0) out.dark = dark
  else delete out.dark
  return out
}

/**
 * Resolves the effective skin, mode, and merged tokens for a given app target
 * using the cascade: Base Skin -> Optional Tenant Policy -> Global Prefs -> App Override.
 */
export function resolveAppearance(
  prefs: AppearancePreferences,
  target: AppearanceTarget = 'global',
  tenant?: TenantAppearancePolicy,
): ResolvedAppearance {
  const appCfg = target === 'global' ? undefined : prefs.apps[target]

  const skin: SkinId = tenant?.lockSkin && tenant.skin
    ? tenant.skin
    : (appCfg?.skin ?? prefs.global.skin ?? tenant?.skin ?? 'default')

  const mode: Mode = appCfg?.mode ?? prefs.global.mode ?? tenant?.mode ?? 'light'

  // Only inherit global overrides when the app uses the same skin as global;
  // if the app picks a different skin, start clean from that skin's defaults + app overrides.
  const inheritGlobalOverrides =
    target === 'global' || !appCfg?.skin || appCfg.skin === prefs.global.skin

  const combinedOverrides = mergeOverrides(
    mergeOverrides(tenant?.overrides, inheritGlobalOverrides ? prefs.global.overrides : undefined),
    appCfg?.overrides,
  )

  const skinDef = SKIN_MAP[skin] ?? SKIN_MAP.default

  const theme: ResolvedTheme = {
    light: { ...skinDef.light, ...combinedOverrides.light },
    dark: { ...skinDef.dark, ...combinedOverrides.dark },
    radius: combinedOverrides.radius ?? skinDef.radius,
    gap: combinedOverrides.gap ?? skinDef.gap,
    scale: combinedOverrides.scale ?? skinDef.scale,
    duration: combinedOverrides.duration ?? skinDef.duration,
    ui: combinedOverrides.ui ?? skinDef.ui,
    heading: combinedOverrides.heading ?? skinDef.heading,
  }

  return { skin, skinDef, mode, theme, overrides: combinedOverrides }
}

export function buildCssVariables(resolved: ResolvedAppearance, modeOverride?: Mode): Record<string, string> {
  const mode = modeOverride ?? resolved.mode
  const swatches = resolved.theme[mode]
  const mat = resolved.skinDef.materials[mode]

  const onAccent = (hex: string) =>
    contrastRatio(hex, '#18181B') >= contrastRatio(hex, '#FFFFFF') ? '#18181B' : '#FFFFFF'

  return {
    ...Object.fromEntries(colorKeys.map((key) => ['--ep-' + key, swatches[key]])),
    ...Object.fromEntries(spacing.map((size) => ['--ep-space-' + size, `${size}px`])),
    '--ep-on-accent': onAccent(swatches.lavender),
    '--ep-on-lavender': onAccent(swatches.lavender),
    '--ep-on-blue': onAccent(swatches.blue),
    '--ep-on-peach': onAccent(swatches.peach),
    '--ep-on-sage': onAccent(swatches.sage),
    '--ep-on-butter': onAccent(swatches.butter),
    '--ep-shadow-flat': mat.shadowFlat,
    '--ep-shadow-raised': mat.shadowRaised,
    '--ep-shadow-floating': mat.shadowFloating,
    '--ep-shadow-inset': mat.shadowInset,
    '--ep-surface-backdrop': mat.surfaceBackdrop,
    '--ep-surface-highlight': mat.surfaceHighlight,
    '--ep-accent-glow': mat.accentGlow,
    '--ep-border-width': mat.borderWidth,
    '--ep-border-style': mat.borderStyle,
    '--ep-radius': `${resolved.theme.radius}px`,
    '--ep-gap': `${resolved.theme.gap}px`,
    '--ep-scale': String(resolved.theme.scale / 100),
    '--ep-duration': `${resolved.theme.duration}ms`,
    '--ep-font-ui': fontStacks[resolved.theme.ui],
    '--ep-font-heading': fontStacks[resolved.theme.heading],
  }
}

export function resolvedInlineStyle(resolved: ResolvedAppearance, modeOverride?: Mode): CSSProperties {
  const mode = modeOverride ?? resolved.mode
  return {
    ...buildCssVariables(resolved, mode),
    colorScheme: mode,
  } as CSSProperties
}

export function exportResolvedThemeCss(resolved: ResolvedAppearance): string {
  return (['light', 'dark'] as const)
    .map((mode) => {
      const declarations = Object.entries(buildCssVariables(resolved, mode)).map(
        ([key, value]) => `  ${key}: ${value};`,
      )
      const selector =
        mode === 'light'
          ? `:root[data-skin="${resolved.skin}"], [data-skin="${resolved.skin}"][data-theme="light"]`
          : `[data-skin="${resolved.skin}"][data-theme="dark"]`
      return `${selector} {\n${declarations.join('\n')}\n}`
    })
    .join('\n\n')
}

export function appIdFromPathname(pathname: string): AppearanceTarget {
  if (pathname.startsWith('/apps/graphlabs')) return 'graphlabs'
  if (pathname.startsWith('/apps/layer')) return 'layer'
  if (pathname.startsWith('/apps/aula')) return 'aula'
  if (pathname.startsWith('/espace')) return 'hub'
  return 'global'
}
