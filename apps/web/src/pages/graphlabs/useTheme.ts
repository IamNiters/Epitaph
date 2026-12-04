import { useEffect, useState } from 'react'
import { useOptionalAppearance } from '../../theme/AppearanceContext'

/** Shares the theme preference with AppearanceProvider (and falls back locally if unmounted). */
const KEY = 'epitaph.landing.theme'

export type Theme = 'light' | 'dark'

function read(): Theme {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // Ignore storage access errors
  }
  return 'light'
}

export function useTheme(): [Theme, () => void] {
  const appearance = useOptionalAppearance()
  const [fallback, setFallback] = useState<Theme>(read)

  useEffect(() => {
    if (appearance) return
    try {
      localStorage.setItem(KEY, fallback)
    } catch {
      // Ignore storage access errors
    }
  }, [appearance, fallback])

  if (appearance) {
    return [appearance.resolved.mode, appearance.toggleCurrentMode]
  }
  return [fallback, () => setFallback((t) => (t === 'dark' ? 'light' : 'dark'))]
}
