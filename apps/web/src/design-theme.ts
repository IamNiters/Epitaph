import type { CSSProperties } from 'react'
import {
  buildCssVariables,
  colorKeys,
  colorMeta,
  contrastRatio,
  fontStacks,
  fonts,
  limits,
  SKIN_MAP,
  spacing,
  type Color,
  type FontChoice,
  type Mode,
  type ResolvedAppearance,
  type SkinId,
} from './theme/skins'

export const colors = colorMeta
export type { Color, FontChoice, Mode, SkinId }
export { colorKeys, fonts, limits, spacing }

export type Theme = {
  light: Partial<Record<Color, string>>
  dark: Partial<Record<Color, string>>
  radius: number
  gap: number
  scale: number
  duration: number
  ui: FontChoice
  heading: FontChoice
}

export const defaults: Theme = {
  light: {},
  dark: {},
  radius: SKIN_MAP.default.radius,
  gap: SKIN_MAP.default.gap,
  scale: SKIN_MAP.default.scale,
  duration: SKIN_MAP.default.duration,
  ui: SKIN_MAP.default.ui,
  heading: SKIN_MAP.default.heading,
}

export const storageKey = 'epitaph.design-system.v1'
export const workspaceThemeKey = 'epitaph.design-system.workspace-mode'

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
      if ((fonts as readonly string[]).includes(saved?.[key])) theme[key] = saved[key]
    }
    return theme
  } catch {
    return defaults
  }
}

export function palette(theme: Theme, mode: Mode, skin: SkinId = 'default') {
  const base = SKIN_MAP[skin]?.[mode] ?? SKIN_MAP.default[mode]
  return Object.fromEntries(
    colorKeys.map((key) => [key, theme[mode][key] ?? base[key]]),
  ) as Record<Color, string>
}

export function variables(theme: Theme, mode: Mode, skin: SkinId = 'default') {
  const skinDef = SKIN_MAP[skin] ?? SKIN_MAP.default
  const resolved: ResolvedAppearance = {
    skin,
    skinDef,
    mode,
    theme: {
      light: palette(theme, 'light', skin),
      dark: palette(theme, 'dark', skin),
      radius: theme.radius,
      gap: theme.gap,
      scale: theme.scale,
      duration: theme.duration,
      ui: theme.ui,
      heading: theme.heading,
    },
    overrides: {},
  }
  return buildCssVariables(resolved, mode)
}

export function previewStyle(theme: Theme, mode: Mode, skin: SkinId = 'default'): CSSProperties {
  return { ...variables(theme, mode, skin), colorScheme: mode } as CSSProperties
}

export function exportTheme(theme: Theme, skin: SkinId = 'default') {
  return (['light', 'dark'] as const)
    .map((mode) => {
      const declarations = Object.entries(variables(theme, mode, skin)).map(
        ([key, value]) => `  ${key}: ${value};`,
      )
      const selector = mode === 'light' ? ':root, [data-ep-theme="light"]' : '[data-ep-theme="dark"]'
      return `${selector} {\n${declarations.join('\n')}\n}`
    })
    .join('\n\n')
}

export const contrast = contrastRatio
export { fontStacks }

export function readWorkspacePreview(): { mode: Mode; theme: Theme } | null {
  try {
    const mode = localStorage.getItem(workspaceThemeKey)
    if (mode === 'light' || mode === 'dark') return { mode, theme: readTheme() }
  } catch {
    // The workspace can render without access to local storage.
  }
  return null
}
