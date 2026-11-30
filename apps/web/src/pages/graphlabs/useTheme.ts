import { useEffect, useState } from 'react'

/** Shares the landing page theme preference (same storage key). */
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
  const [theme, setTheme] = useState<Theme>(read)
  useEffect(() => {
    try {
      localStorage.setItem(KEY, theme)
    } catch {
      // Ignore storage access errors
    }
  }, [theme])
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))]
}
