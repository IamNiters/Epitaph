// Aula — education space: organizations, classes, assignments and
// submissions, backed by the /api/v1 education endpoints.

import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useMatch } from 'react-router-dom'
import { ChevronRight, GraduationCap, Loader2, LogOut, Moon, Sun } from 'lucide-react'
import { getAssignment, listClasses, listOrganizations } from '../../api/education'
import { AuthModal } from '../../components/AuthModal'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../graphlabs/useTheme'
import { AssignmentPage } from './AssignmentPage'
import { ClassPage } from './ClassPage'
import { courseLibraryUrl } from './ClassCourses'
import { CourseLibrary } from './CourseLibrary'
import { HomePage } from './HomePage'
import { OrganizationPage } from './OrganizationPage'
import { aulaHome, WorkspaceNav } from './WorkspaceNav'
import { Button, Loading, useLoad } from './ui'
import './workspace.css'

const CoursePage = lazy(() => import('./CoursePage').then(module => ({ default: module.CoursePage })))

export function AulaApp() {
  const { user, loading, signOut } = useAuth()
  const [theme, toggleTheme] = useTheme()
  const [authMode, setAuthMode] = useState<'login' | 'register' | null>(null)
  const { pathname, hash } = useLocation()
  const classReading = useMatch('/apps/aula/espace/classes/:id/cours/:courseId/*')
  const libraryReading = useMatch(`${courseLibraryUrl}/:courseId/*`)
  const reading = classReading ?? libraryReading
  const classRoute = useMatch('/apps/aula/espace/classes/:id/*')
  const orgRoute = useMatch('/apps/aula/espace/organisations/:id')
  const assignment = useMatch('/apps/aula/espace/devoirs/:id')
  const assignmentId = assignment?.params.id
  const assignmentDetail = useLoad(() => user && assignmentId ? getAssignment(assignmentId) : Promise.resolve(null), [user?.id, assignmentId])
  const selectedClass = classRoute?.params.id ?? (assignmentId && assignmentDetail.data?.id === assignmentId ? assignmentDetail.data.classId : undefined)
  const contextRoute = classRoute?.params.id ?? orgRoute?.params.id ?? assignmentId
  const classes = useLoad(() => user ? listClasses() : Promise.resolve([]), [user?.id, contextRoute])
  const organizations = useLoad(() => user ? listOrganizations() : Promise.resolve([]), [user?.id, contextRoute])
  const classroom = classes.data?.find(item => item.id === selectedClass)
  const organization = organizations.data?.find(item => item.id === orgRoute?.params.id)

  useEffect(() => {
    document.title = 'Aula — EPITAPH STUDIOS'
  }, [])

  useEffect(() => {
    if (!hash) window.scrollTo(0, 0)
    if (hash === '#classes' || hash === '#etablissements') document.getElementById(hash.slice(1))?.scrollIntoView()
  }, [pathname, hash])

  return (
    <div data-theme={theme} className={`epitaph-landing aula-canvas${reading ? ' aula-canvas-reader' : ''}`}>
      <div className="aula-window">
      <header className="aula-topbar">
        <div className="aula-topbar-inner">
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/espace" className="aula-studios-link hidden sm:inline">
              EPITAPH
            </Link>
            <NavLink
              to="/apps/aula/espace"
              end
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F5E5AD]/70 dark:bg-[#F5E5AD]/20 border border-[#E8CF6E]/70 dark:border-[#F5E5AD]/30 text-stone-900 dark:text-[#F5E5AD] text-xs font-semibold"
            >
              <GraduationCap size={13} /> Aula
            </NavLink>
            <span className="aula-location"><ChevronRight size={14} /> {classroom?.name ?? organization?.name ?? (assignment ? 'Devoir' : 'Espace éducatif')}</span>
          </div>
          <div className="flex items-center gap-2">
            {user && <span className="hidden md:inline text-xs text-stone-500 dark:text-stone-400 truncate max-w-48">{user.displayName}</span>}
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
                onClick={() => void signOut()}
                aria-label="Se déconnecter"
                title="Se déconnecter"
                className="w-8 h-8 rounded-full border border-stone-300/70 dark:border-white/15 flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10"
              >
                <LogOut size={14} />
              </button>
            )}
          </div>
        </div>
      </header>

      <div className={user && !reading ? 'aula-workspace-grid' : 'aula-single'}>
      {user && !reading && <WorkspaceNav user={user} classes={classes.data ?? []} organizations={organizations.data ?? []} classId={selectedClass} assignment={Boolean(assignmentId)} />}
      <main className={reading && user ? 'aula-main aula-main-reader' : 'aula-main'}>
        {loading ? (
          <p role="status" className="flex items-center gap-2 text-sm text-stone-500">
            <Loader2 size={16} className="animate-spin" /> Vérification de la session…
          </p>
        ) : !user ? (
          <SignInGate onSignIn={() => setAuthMode('login')} onSignUp={() => setAuthMode('register')} />
        ) : (
          <Routes>
            <Route index element={<HomePage classes={classes} orgs={organizations} />} />
            <Route path="organisations/:id" element={<OrganizationPage />} />
            <Route path="classes/:id" element={<ClassPage />} />
            <Route path="classes/:id/cours/:courseId/*" element={<Suspense fallback={<Loading />}><CoursePage /></Suspense>} />
            <Route path="bibliotheque" element={<CourseLibrary key={user.id} />} />
            <Route path="bibliotheque/:courseId/*" element={<Suspense fallback={<Loading />}><CoursePage /></Suspense>} />
            <Route path="devoirs/:id" element={<AssignmentPage assignment={assignmentDetail} />} />
            <Route path="*" element={<HomePage classes={classes} orgs={organizations} />} />
          </Routes>
        )}
      </main>
      </div>
      </div>

      <AuthModal
        open={authMode !== null}
        initialMode={authMode ?? 'login'}
        initialRole="student"
        onClose={() => setAuthMode(null)}
        onSuccess={() => setAuthMode(null)}
      />
    </div>
  )
}

function SignInGate({ onSignIn, onSignUp }: { onSignIn: () => void; onSignUp: () => void }) {
  return (
    <div className="max-w-xl mx-auto text-center py-16 flex flex-col items-center gap-5">
      <span className="w-14 h-14 rounded-2xl bg-[#F5E5AD] text-stone-900 flex items-center justify-center shadow-sm">
        <GraduationCap size={26} />
      </span>
      <h1 className="text-4xl md:text-5xl font-semibold tracking-tighter">Votre espace Aula</h1>
      <p className="text-stone-600 dark:text-stone-400">
        Classes, devoirs, rendus et corrections. Vous pouvez utiliser un code d’établissement ou de classe en créant un compte étudiant,
        ou depuis Aula si vous avez déjà un compte.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button variant="primary" onClick={onSignUp}>Créer un compte étudiant</Button>
        <Button onClick={onSignIn}>
          Se connecter
        </Button>
        <Link to="/apps/aula" className="btn-secondary dark:text-stone-900 rounded-xl px-3.5 py-2 text-sm font-medium">
          Découvrir Aula
        </Link>
      </div>
    </div>
  )
}
