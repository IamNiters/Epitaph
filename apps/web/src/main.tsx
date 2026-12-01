import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { AppErrorBoundary, reloadForNewVersion } from './components/AppErrorBoundary'
import './styles/index.css'

// After a deployment, an open tab may ask for code of the previous version
// that no longer exists: reload once to get the new version instead of
// failing (the error boundary shows a reload button if it happens again).
window.addEventListener('vite:preloadError', (event) => {
  if (reloadForNewVersion()) event.preventDefault()
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
)
