// Last-resort error screen, so a rendering error never leaves a blank page.
// Most often after a deployment: an open tab asks for code from the previous
// version (see the `vite:preloadError` handler in main.tsx).

import { Component, type ErrorInfo, type ReactNode } from 'react'

const RELOAD_KEY = 'epitaph.reloadedForNewVersion'

/** Reloads once to pick up a new deployment; returns false if it already did. */
export function reloadForNewVersion(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
    // Avoid reload loops: at most one automatic reload per 30 seconds.
    if (Date.now() - last < 30_000) return false
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
  } catch {
    // Storage unavailable: reload anyway, the user can still use the button.
  }
  window.location.reload()
  return true
}

const isChunkError = (error: unknown) =>
  error instanceof Error &&
  /dynamically imported module|Importing a module script failed|error loading dynamically imported|Failed to fetch/i.test(
    error.message,
  )

export class AppErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled rendering error', error, info.componentStack)
    if (isChunkError(error)) reloadForNewVersion()
  }

  render() {
    if (!this.state.error) return this.props.children
    const update = isChunkError(this.state.error)
    return (
      <div
        role="alert"
        style={{
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 16,
          padding: 24,
          textAlign: 'center',
          fontFamily: 'Manrope, Inter, system-ui, sans-serif',
          background: '#f7f7f5',
          color: '#1c1b1a',
        }}
      >
        <h1 style={{ fontSize: 24, fontWeight: 600, margin: 0 }}>
          {update ? 'Une nouvelle version d’EPITAPH est disponible' : 'Cette page a rencontré un problème'}
        </h1>
        <p style={{ maxWidth: 440, margin: 0, color: '#6b6a68', fontSize: 14 }}>
          {update
            ? 'Rechargez la page pour continuer. Vos projets enregistrés ne sont pas perdus.'
            : 'Rechargez la page. Si le problème persiste, revenez à l’accueil.'}
        </p>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ padding: '10px 20px', borderRadius: 999, border: 0, background: '#1c1b1a', color: '#fff', fontSize: 14, cursor: 'pointer' }}
          >
            Recharger
          </button>
          <a href="/" style={{ padding: '10px 20px', borderRadius: 999, border: '1px solid #d6d3d1', color: '#1c1b1a', fontSize: 14, textDecoration: 'none' }}>
            Accueil
          </a>
        </div>
      </div>
    )
  }
}
