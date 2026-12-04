// "Mon espace": where users land after signing up or in. One EPITAPH account
// opens every studio; this page lists them, usable ones first.

import { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { ArrowRight, Loader2, LogOut, Moon, Sun } from 'lucide-react'
import { AuthModal } from '../components/AuthModal'
import { AppearanceSettings } from '../components/settings/AppearanceSettings'
import { ProviderKeysSettings } from '../components/settings/ProviderKeysSettings'
import { HUB_APPS, type HubAppItem } from '../components/landing/EpitaphHubShowcase'
import { useAuth } from '../context/AuthContext'
import { APP_ACCENT_COLOR } from '../theme/skins'
import { useTheme } from './graphlabs/useTheme'

/** Apps with a working, account-backed studio. */
const LAUNCH: Record<string, string> = {
  graphlabs: '/apps/graphlabs/studio',
  layer: '/apps/layer/studio',
  aula: '/apps/aula/espace',
}

const ROLE_LABEL: Record<string, string> = {
  student: 'Étudiant·e',
  teacher: 'Enseignant·e',
  creator: 'Créateur·rice',
  admin: 'Administration',
}

/** `view`: the app list (`/espace`) or keys & budgets (`/espace/parametres`). */
export function HubPage({ view = 'apps' }: { view?: 'apps' | 'settings' }) {
  const { user, loading, signOut } = useAuth()
  const [theme, toggleTheme] = useTheme()
  const [authOpen, setAuthOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    document.title = 'Mon espace — EPITAPH STUDIOS'
  }, [])

  // Education first for students and teachers, creation tools first otherwise.
  const education = user?.role === 'student' || user?.role === 'teacher'
  const available = HUB_APPS.filter((a) => LAUNCH[a.id]).sort((a, b) =>
    education ? Number(b.id === 'aula') - Number(a.id === 'aula') : 0,
  )
  const upcoming = HUB_APPS.filter((a) => !LAUNCH[a.id])

  return (
    <div data-theme={theme} className="epitaph-landing min-h-dvh flex flex-col">
      <header className="border-b border-stone-200/80 dark:border-white/10">
        <div className="mx-auto max-w-6xl flex items-center justify-between gap-3 px-4 md:px-6 h-14">
          <Link to="/" className="text-xs font-semibold uppercase tracking-tighter text-stone-900 dark:text-stone-100">
            Epitaph
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'}
              className="w-8 h-8 rounded-full border border-stone-300/70 dark:border-white/15 flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10"
            >
              {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
            {user && (
              <button
                type="button"
                onClick={async () => {
                  await signOut()
                  navigate('/')
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-stone-300/70 dark:border-white/15 px-3 h-8 text-xs text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10"
              >
                <LogOut size={13} /> Se déconnecter
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full mx-auto max-w-6xl px-4 md:px-6 py-10 flex flex-col gap-10">
        {loading ? (
          <p role="status" className="flex items-center gap-2 text-sm text-stone-500">
            <Loader2 size={16} className="animate-spin" /> Vérification de la session…
          </p>
        ) : !user ? (
          <div className="max-w-xl mx-auto text-center py-16 flex flex-col items-center gap-5">
            <h1 className="text-4xl md:text-5xl font-semibold tracking-tighter">Votre espace EPITAPH</h1>
            <p className="text-stone-600 dark:text-stone-400">Un seul compte pour tous les studios. Connectez-vous ou créez votre compte.</p>
            <button type="button" onClick={() => setAuthOpen(true)} className="btn-primary rounded-full px-6 py-3 text-sm font-medium">
              Se connecter ou s’inscrire
            </button>
          </div>
        ) : (
          <>
            <section className="flex flex-col gap-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
                Mon espace · {ROLE_LABEL[user.role] ?? user.role}
              </p>
              <h1 className="text-4xl md:text-5xl font-semibold tracking-tighter">Bonjour {user.displayName}</h1>
              <p className="text-stone-600 dark:text-stone-400 max-w-2xl">
                Votre compte EPITAPH vous donne accès à tous les studios. Vos projets et vos médias vous suivent de l’un à l’autre.
              </p>
            </section>

            <nav aria-label="Mon espace" className="flex gap-1 border-b border-stone-200/80 dark:border-white/10 -mt-4">
              {[
                { to: '/espace', label: 'Applications' },
                { to: '/espace/parametres', label: 'Paramètres' },
              ].map((tab) => (
                <NavLink
                  key={tab.to}
                  to={tab.to}
                  end
                  className={({ isActive }) =>
                    `px-4 py-2 text-sm font-medium -mb-px border-b-2 ${
                      isActive
                        ? 'border-stone-900 dark:border-stone-100 text-stone-900 dark:text-stone-100'
                        : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
                    }`
                  }
                >
                  {tab.label}
                </NavLink>
              ))}
            </nav>

            {view === 'settings' ? (
              <div className="flex flex-col gap-10">
                <AppearanceSettings />
                <ProviderKeysSettings />
              </div>
            ) : (
            <>

            <section>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400 mb-3">Applications disponibles</h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {available.map((app) => (
                  <AppCard key={app.id} app={app} to={LAUNCH[app.id]} />
                ))}
              </div>
            </section>

            <section>
              <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400 mb-3">Bientôt disponibles</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {upcoming.map((app) => (
                  <Link
                    key={app.id}
                    to={`/apps/${app.id}`}
                    className="mat-surface rounded-2xl p-4 flex items-center gap-3 opacity-80 hover:opacity-100 transition-opacity"
                  >
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `var(--ep-${APP_ACCENT_COLOR[app.id] ?? 'lavender'}, ${app.accent})`,
                        color: `var(--ep-on-${APP_ACCENT_COLOR[app.id] ?? 'lavender'}, #18181B)`,
                      }}
                    >
                      <app.icon size={16} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold truncate">{app.name}</span>
                      <span className="block text-xs text-stone-500 truncate">{app.subtitle}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
            </>
            )}
          </>
        )}
      </main>

      <AuthModal
        open={authOpen}
        initialMode="login"
        onClose={() => setAuthOpen(false)}
        onSuccess={() => setAuthOpen(false)}
      />
    </div>
  )
}

function AppCard({ app, to }: { app: HubAppItem; to: string }) {
  return (
    <Link to={to} className="group mat-surface rounded-2xl p-5 flex flex-col gap-4 transition-transform hover:-translate-y-0.5">
      <div className="flex items-center gap-3">
        <span
          className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
          style={{
            backgroundColor: `var(--ep-${APP_ACCENT_COLOR[app.id] ?? 'lavender'}, ${app.accent})`,
            color: `var(--ep-on-${APP_ACCENT_COLOR[app.id] ?? 'lavender'}, #18181B)`,
          }}
        >
          <app.icon size={20} />
        </span>
        <div className="min-w-0">
          <p className="font-semibold tracking-tight">{app.name}</p>
          <p className="text-xs text-stone-500">{app.subtitle}</p>
        </div>
      </div>
      <p className="text-sm text-stone-600 dark:text-stone-400">{app.description}</p>
      <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-medium">
        Ouvrir {app.name} <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  )
}
