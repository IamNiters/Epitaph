// Retractable dock, centered at the bottom of every studio, to jump from one
// app to another without going back through "Mon espace".

import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronDown, ChevronUp, LayoutGrid } from 'lucide-react'
import { APP_LAUNCH } from '../apps'
import { useAuth } from '../context/AuthContext'
import { APP_ACCENT_COLOR } from '../theme/skins'
import { HUB_APPS } from './landing/EpitaphHubShowcase'

const STORAGE_KEY = 'epitaph.dock.open'

/** Routes where the dock is shown (signed-in studios only). */
const DOCK_ROUTES = ['/apps/graphlabs/studio', '/apps/layer', '/apps/aula/espace']

const DOCK_APPS = HUB_APPS.filter((app) => APP_LAUNCH[app.id])

function readOpen(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === 'true'
  } catch {
    return false
  }
}

export function AppDock() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(readOpen)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(open))
    } catch {
      // Ignore storage access errors
    }
  }, [open])

  if (!user || !DOCK_ROUTES.some((route) => pathname.startsWith(route))) return null

  const current = DOCK_APPS.find((app) => pathname.startsWith(`/apps/${app.id}`))?.id

  if (!open) {
    return (
      <div className="fixed bottom-2 left-1/2 -translate-x-1/2 z-40 print:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          aria-label="Afficher les applications"
          title="Applications"
          className="glass-panel group flex items-center gap-1.5 rounded-full pl-2.5 pr-2 h-7 text-[11px] font-medium text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 transition-colors"
        >
          <span className="flex items-center gap-1" aria-hidden>
            {DOCK_APPS.map((app) => (
              <span
                key={app.id}
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: `var(--ep-${APP_ACCENT_COLOR[app.id] ?? 'lavender'}, ${app.accent})` }}
              />
            ))}
          </span>
          Apps
          <ChevronUp size={13} className="transition-transform group-hover:-translate-y-px" />
        </button>
      </div>
    )
  }

  return (
    <nav
      aria-label="Applications EPITAPH"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false)
      }}
      className="app-dock glass-panel fixed bottom-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1 rounded-2xl p-1.5 print:hidden"
    >
      <DockItem to="/espace" label="Mon espace" active={false}>
        <span className="w-10 h-10 rounded-xl flex items-center justify-center bg-stone-900/[0.06] dark:bg-white/10 text-stone-700 dark:text-stone-200">
          <LayoutGrid size={18} />
        </span>
      </DockItem>

      <span className="w-px h-7 mx-1 bg-stone-300/70 dark:bg-white/15" aria-hidden />

      {DOCK_APPS.map((app) => {
        const color = APP_ACCENT_COLOR[app.id] ?? 'lavender'
        return (
          <DockItem key={app.id} to={APP_LAUNCH[app.id]} label={app.name} active={current === app.id}>
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{
                backgroundColor: `var(--ep-${color}, ${app.accent})`,
                color: `var(--ep-on-${color}, #18181B)`,
              }}
            >
              <app.icon size={18} />
            </span>
          </DockItem>
        )
      })}

      <span className="w-px h-7 mx-1 bg-stone-300/70 dark:bg-white/15" aria-hidden />

      <button
        type="button"
        onClick={() => setOpen(false)}
        aria-expanded
        aria-label="Masquer les applications"
        title="Masquer"
        className="w-7 h-10 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-800 dark:hover:text-stone-100 hover:bg-stone-900/[0.05] dark:hover:bg-white/[0.06] transition-colors"
      >
        <ChevronDown size={16} />
      </button>
    </nav>
  )
}

function DockItem({
  to,
  label,
  active,
  children,
}: {
  to: string
  label: string
  active: boolean
  children: ReactNode
}) {
  return (
    <Link
      to={to}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className="group relative flex flex-col items-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-stone-900/40 dark:focus-visible:ring-white/50"
    >
      <span className="transition-transform duration-150 group-hover:-translate-y-1 group-hover:scale-105">
        {children}
      </span>
      {/* Tooltip */}
      <span className="pointer-events-none absolute -top-8 whitespace-nowrap rounded-md bg-stone-900 dark:bg-stone-100 px-2 py-1 text-[11px] font-medium text-white dark:text-stone-900 opacity-0 translate-y-1 transition-all group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0">
        {label}
      </span>
      {/* Current app indicator */}
      <span
        className={`absolute -bottom-1 w-1 h-1 rounded-full bg-stone-700 dark:bg-stone-200 ${active ? '' : 'opacity-0'}`}
        aria-hidden
      />
    </Link>
  )
}
