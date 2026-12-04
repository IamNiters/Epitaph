import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Send,
  Settings,
  Sparkles,
  Sun,
  Swords,
  UserRoundPlus,
  Users,
  Workflow as WorkflowIcon,
} from 'lucide-react'
import type { Project, SharedWorkflow } from '../../../api/studio'

export type GraphLabsSectionId =
  | 'dashboard'
  | 'classe'
  | 'studio'
  | 'galerie'
  | 'rendus'
  | 'battle'
  | 'parametres'

interface NavItem {
  id: GraphLabsSectionId
  label: string
  icon: typeof LayoutDashboard
  badge?: string
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'classe', label: 'Classe', icon: Users },
  { id: 'studio', label: 'AI Studio', icon: WorkflowIcon },
  { id: 'galerie', label: 'Galerie', icon: ImageIcon },
  { id: 'rendus', label: 'Rendus', icon: Send },
  { id: 'battle', label: 'Battle Prompt', icon: Swords, badge: 'Duel' },
  { id: 'parametres', label: 'Paramètres', icon: Settings },
]

interface GraphLabsSidebarProps {
  activeSection: GraphLabsSectionId
  onSelectSection: (section: GraphLabsSectionId) => void
  projects: Project[]
  selectedProjectId: string | null
  onSelectProject: (projectId: string | null) => void
  onCreateProject: (name: string) => Promise<void>
  /** Workflows classmates shared with the user, and the one open. */
  shared?: SharedWorkflow[]
  activeSharedId?: string | null
  onOpenShared?: (workflow: SharedWorkflow) => void
  theme: string
  toggleTheme?: () => void
  collapsed: boolean
  onToggleCollapse: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
  userName: string
  userRole: string
  isAuthenticated: boolean
  onSignOut?: () => void
  onOpenAuth?: () => void
}

export function GraphLabsSidebar({
  activeSection,
  onSelectSection,
  projects,
  selectedProjectId,
  onSelectProject,
  onCreateProject,
  shared = [],
  activeSharedId = null,
  onOpenShared,
  theme,
  toggleTheme,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  userName,
  userRole,
  isAuthenticated,
  onSignOut,
  onOpenAuth,
}: GraphLabsSidebarProps) {
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [folderName, setFolderName] = useState('')
  const [busy, setBusy] = useState(false)

  const initials = userName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('') || 'GL'

  async function handleFolderSubmit(e: FormEvent) {
    e.preventDefault()
    if (!folderName.trim() || busy) return
    setBusy(true)
    try {
      await onCreateProject(folderName.trim())
      setFolderName('')
      setCreatingFolder(false)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={onCloseMobile}
          className="fixed inset-0 z-30 bg-black/35 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        aria-label="Navigation GraphLabs"
        className={`${
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } fixed lg:static inset-y-0 left-0 z-40 shrink-0 flex flex-col justify-between border-r border-stone-200/80 dark:border-white/10 bg-[var(--bg-color)] transition-all duration-200 ${
          collapsed ? 'w-[68px]' : 'w-64'
        }`}
      >
        {/* Top brand header (Trame structure, Epitaph design system) */}
        <div className="flex flex-col min-h-0 flex-1">
          <div
            className={`h-14 px-3 flex items-center ${
              collapsed ? 'justify-center' : 'justify-between'
            } border-b border-stone-200/70 dark:border-white/[0.08] shrink-0`}
          >
            {!collapsed && (
              <Link
                to="/apps/graphlabs"
                title="Retour à la présentation GraphLabs"
                className="inline-flex items-center gap-2 min-w-0 group"
              >
                <span className="w-7 h-7 rounded-xl bg-[#C8B5F5]/40 dark:bg-[#C8B5F5]/20 border border-[#C8B5F5]/75 flex items-center justify-center text-stone-900 dark:text-[#ece6ff] shrink-0">
                  <Sparkles size={14} />
                </span>
                <span className="text-sm font-semibold tracking-tight text-stone-900 dark:text-stone-50 truncate">
                  GraphLabs<span className="text-[#8b6ee8] dark:text-[#C8B5F5] font-medium">.studios</span>
                </span>
              </Link>
            )}

            <div className="flex items-center gap-1 shrink-0">
              {!collapsed && toggleTheme && (
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'}
                  title={theme === 'dark' ? 'Mode clair' : 'Mode sombre'}
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 transition-colors"
                >
                  {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
                </button>
              )}
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label={collapsed ? 'Déplier la sidebar' : 'Replier la sidebar'}
                title={collapsed ? 'Déplier la sidebar' : 'Replier la sidebar'}
                className="hidden lg:flex w-7 h-7 rounded-lg items-center justify-center text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 transition-colors"
              >
                {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
              </button>
            </div>
          </div>

          {/* Scrollable navigation + folders */}
          <div className="flex-1 overflow-y-auto px-2.5 py-3 flex flex-col gap-5">
            <nav className="flex flex-col gap-0.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon
                const active = activeSection === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onSelectSection(item.id)
                      onCloseMobile()
                    }}
                    title={collapsed ? item.label : undefined}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full flex items-center ${
                      collapsed ? 'justify-center px-0' : 'justify-between px-3'
                    } py-2 rounded-xl text-[13px] font-medium transition-all ${
                      active
                        ? 'bg-white dark:bg-white/10 text-stone-900 dark:text-white shadow-sm border border-[#C8B5F5]/70 dark:border-[#C8B5F5]/35'
                        : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100/80 dark:hover:bg-white/[0.06] border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        size={16}
                        className={
                          active
                            ? 'text-[#7456F1] dark:text-[#C8B5F5] shrink-0'
                            : 'text-stone-400 dark:text-stone-500 shrink-0'
                        }
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!collapsed && item.badge && (
                      <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#C8B5F5]/35 dark:bg-[#C8B5F5]/20 text-[#5b3ec9] dark:text-[#dfd5ff]">
                        {item.badge}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>

            {/* Dossiers / Projects section */}
            {!collapsed && (
              <section aria-labelledby="gl-folders-heading" className="pt-3 border-t border-stone-200/70 dark:border-white/[0.08]">
                <div className="flex items-center justify-between px-2 mb-2">
                  <h2
                    id="gl-folders-heading"
                    className="text-[10px] font-bold uppercase tracking-widest text-stone-400"
                  >
                    Dossiers
                  </h2>
                  <button
                    type="button"
                    onClick={() => setCreatingFolder((v) => !v)}
                    aria-label="Nouveau dossier"
                    title="Nouveau dossier"
                    className="w-6 h-6 rounded-lg flex items-center justify-center text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10"
                  >
                    <FolderPlus size={13} />
                  </button>
                </div>

                {creatingFolder && (
                  <form onSubmit={handleFolderSubmit} className="mb-2 px-1 flex gap-1.5">
                    <input
                      value={folderName}
                      onChange={(e) => setFolderName(e.target.value)}
                      placeholder="Nom du dossier…"
                      maxLength={80}
                      autoFocus
                      className="flex-1 min-w-0 rounded-lg border border-stone-200 dark:border-white/15 bg-white dark:bg-white/[0.05] px-2.5 py-1.5 text-xs text-stone-900 dark:text-stone-100 outline-none focus:border-[#C8B5F5]"
                    />
                    <button
                      type="submit"
                      disabled={busy || !folderName.trim()}
                      className="px-2.5 py-1.5 rounded-lg bg-stone-900 dark:bg-white text-white dark:text-stone-900 text-[11px] font-semibold disabled:opacity-40"
                    >
                      OK
                    </button>
                  </form>
                )}

                <ul className="flex flex-col gap-0.5">
                  <li>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProject(null)
                        onSelectSection('galerie')
                        onCloseMobile()
                      }}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                        activeSection === 'galerie' && selectedProjectId === null
                          ? 'bg-white dark:bg-white/10 text-stone-900 dark:text-white shadow-xs border border-stone-200/80 dark:border-white/10'
                          : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100/80 dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      <LayoutGrid size={13} className="text-stone-400 shrink-0" />
                      <span className="truncate">Tous les médias</span>
                    </button>
                  </li>
                  {projects.map((p) => {
                    const isSelected = selectedProjectId === p.id
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectProject(p.id)
                            onCloseMobile()
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                            isSelected
                              ? 'bg-[#C8B5F5]/22 dark:bg-[#C8B5F5]/15 text-stone-900 dark:text-white border border-[#C8B5F5]/55'
                              : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100/80 dark:hover:bg-white/[0.05]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Folder size={13} className="text-stone-400 shrink-0" />
                            <span className="truncate">{p.name}</span>
                          </span>
                          <span className="text-[10px] text-stone-400 shrink-0">{p.mediaCount}</span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}

            {!collapsed && shared.length > 0 && (
              <section aria-labelledby="gl-shared-heading" className="pt-3 border-t border-stone-200/70 dark:border-white/[0.08]">
                <h2
                  id="gl-shared-heading"
                  className="px-2 mb-2 text-[10px] font-bold uppercase tracking-widest text-stone-400"
                >
                  Partagés avec moi
                </h2>
                <ul className="flex flex-col gap-0.5">
                  {shared.map((w) => (
                    <li key={w.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onOpenShared?.(w)
                          onCloseMobile()
                        }}
                        title={`${w.name} · ${w.ownerName} · ${w.role === 'editor' ? 'Édition' : 'Lecture seule'}`}
                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-colors ${
                          activeSharedId === w.id
                            ? 'bg-[#C8B5F5]/22 dark:bg-[#C8B5F5]/15 text-stone-900 dark:text-white border border-[#C8B5F5]/55'
                            : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100/80 dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <UserRoundPlus size={13} className="text-stone-400 shrink-0" />
                        <span className="min-w-0 text-left">
                          <span className="block truncate">{w.name}</span>
                          <span className="block truncate text-[10px] font-normal text-stone-400">
                            {w.ownerName} · {w.role === 'editor' ? 'Édition' : 'Lecture'}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>

        {/* User Footer Card */}
        <div className="p-2.5 border-t border-stone-200/70 dark:border-white/[0.08] shrink-0 flex flex-col gap-1.5">
          {!collapsed && (
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-stone-400 hover:text-stone-800 dark:hover:text-stone-200 transition-colors"
            >
              <ArrowLeft size={12} /> Retour EPITAPH STUDIOS
            </Link>
          )}

          {isAuthenticated ? (
            <div
              className={`flex items-center ${
                collapsed ? 'justify-center' : 'justify-between gap-2 px-2.5 py-2'
              } rounded-xl bg-white/85 dark:bg-white/[0.04] border border-stone-200/75 dark:border-white/10`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-[#C8B5F5]/40 dark:bg-[#C8B5F5]/25 border border-[#C8B5F5]/70 flex items-center justify-center text-xs font-bold text-stone-900 dark:text-white shrink-0">
                  {initials}
                </span>
                {!collapsed && (
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                      {userName}
                    </div>
                    <div className="text-[10px] text-stone-400 capitalize truncate">{userRole}</div>
                  </div>
                )}
              </div>
              {!collapsed && onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label="Se déconnecter"
                  title="Se déconnecter"
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 shrink-0"
                >
                  <LogOut size={13} />
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className={`w-full flex items-center ${
                collapsed ? 'justify-center p-2' : 'gap-2.5 px-2.5 py-2'
              } rounded-xl bg-white/85 dark:bg-white/[0.04] border border-stone-200/75 dark:border-white/10 hover:border-[#C8B5F5] text-left transition-colors`}
            >
              <span className="w-8 h-8 rounded-xl bg-stone-200/80 dark:bg-white/10 flex items-center justify-center text-xs font-bold text-stone-600 dark:text-stone-200 shrink-0">
                ?
              </span>
              {!collapsed && (
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                    Mode aperçu
                  </div>
                  <div className="text-[10px] text-stone-400">Cliquer pour se connecter</div>
                </div>
              )}
            </button>
          )}
        </div>
      </aside>
    </>
  )
}
