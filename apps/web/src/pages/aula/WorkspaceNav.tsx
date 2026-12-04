import { BookOpen, Building2, ChevronRight, ClipboardList, GraduationCap, LayoutDashboard, LayoutGrid, Library, Users } from 'lucide-react'
import { Link, NavLink, useLocation, useMatch, useSearchParams } from 'react-router-dom'
import type { Classroom, Organization } from '../../api/education'
import type { User } from '../../api/client'
import { courseLibraryUrl } from './ClassCourses'

export const aulaHome = '/apps/aula/espace'

export function WorkspaceNav({ classes, organizations, user, classId, assignment }: {
  classes: Classroom[]; organizations: Organization[]; user: User; classId?: string; assignment: boolean;
}) {
  const { pathname, hash } = useLocation()
  const [params] = useSearchParams()
  const selectedOrg = useMatch(`${aulaHome}/organisations/:id`)?.params.id
  const classroom = classes.find(item => item.id === classId)
  const currentOrg = organizations.find(item => item.id === (selectedOrg ?? classroom?.organizationId))
  const activeClasses = classes.filter(item => !item.archived && (!currentOrg || item.organizationId === currentOrg.id))
  const canUseLibrary = user.role === 'admin' || user.role === 'teacher'
    || organizations.some(item => item.myRole !== 'student') || classes.some(item => item.myRole === 'teacher')
  const isHome = pathname.replace(/\/$/, '') === aulaHome
  const classPath = classroom && `${aulaHome}/classes/${classroom.id}`
  const view = params.get('vue')
  const classView = assignment ? 'devoirs' : view === 'devoirs' || view === 'membres' ? view : 'cours'
  const initials = user.displayName.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  const role = { admin: 'Administration', teacher: 'Enseignement', student: 'Étudiant', creator: 'Création' }[user.role]

  return <aside className="aula-workspace-rail">
    <div className="aula-context">
      <Building2 size={17} aria-hidden />
      <div><small>Établissement</small>
        {currentOrg ? <Link to={`${aulaHome}/organisations/${currentOrg.id}`}>{currentOrg.name}</Link> :
          <Link to={`${aulaHome}#etablissements`}>Mes établissements</Link>}
      </div>
    </div>
    <nav aria-label="Navigation Aula" className="aula-workspace-links">
      <Link to={aulaHome} aria-current={isHome && !hash ? 'page' : undefined}><LayoutDashboard size={17} /> Tableau de bord</Link>
      <Link to={`${aulaHome}#classes`} aria-current={isHome && hash === '#classes' ? 'location' : undefined}><LayoutGrid size={17} /> Classes & promotions</Link>
      {canUseLibrary && <NavLink to={courseLibraryUrl}><Library size={17} /> Bibliothèque de cours</NavLink>}
      {classPath && <>
        <Link to={classPath} aria-current={classView === 'cours' ? 'page' : undefined}><BookOpen size={17} /> Parcours & cours</Link>
        <Link to={`${classPath}?vue=devoirs`} aria-current={classView === 'devoirs' ? 'page' : undefined}><ClipboardList size={17} /> Projets & devoirs</Link>
        <Link to={`${classPath}?vue=membres`} aria-current={classView === 'membres' ? 'page' : undefined}><Users size={17} /> Membres de la classe</Link>
      </>}
    </nav>
    {activeClasses.length > 0 && <nav aria-label="Mes classes" className="aula-workspace-links aula-class-links">
      <h2>Mes classes</h2>
      {activeClasses.map(item => <Link key={item.id} to={`${aulaHome}/classes/${item.id}`} aria-current={item.id === classId ? 'location' : undefined}>
        <GraduationCap size={16} /><span>{item.name}</span><ChevronRight size={14} className="aula-rail-chevron" />
      </Link>)}
    </nav>}
    <div className="aula-profile">
      <span className="aula-avatar" aria-hidden>{initials}</span>
      <div><strong>{user.displayName}</strong><small>{role}</small></div>
    </div>
  </aside>
}
