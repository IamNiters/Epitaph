import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  CloudOff,
  FolderPlus,
  Loader2,
  LogOut,
  Moon,
  PanelLeft,
  Play,
  Plus,
  Sparkles,
  Sun,
  Upload,
  Workflow as WorkflowIcon,
} from 'lucide-react'
import { isApiError } from '../../api/client'
import {
  createProject,
  createWorkflow,
  fetchCatalog,
  fetchGeneration,
  fetchWorkflow,
  listMedia,
  listProjects,
  listWorkflows,
  mediaUrl,
  saveWorkflow,
  startGeneration,
  uploadMedia,
  type CatalogModel,
  type Media,
  type Project,
  type WorkflowSummary,
} from '../../api/studio'
import { defaults, previewStyle, readWorkspacePreview } from '../../design-theme'
import { GraphLabsDemo } from './GraphLabsDemo'
import '../../styles/graphlabs-studio.css'
import { AuthModal } from '../../components/AuthModal'
import { useAuth } from '../../context/AuthContext'
import { GraphCanvas } from './GraphCanvas'
import { normalizeGraph, promptFor, starterGraph, updateNode, type Graph, type GraphNode } from './graph'
import { useTheme } from './useTheme'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

const POLL_MS = 3000
const AUTOSAVE_MS = 900

const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Une erreur est survenue.')

export function GraphLabsStudio() {
  const { user, loading, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const demo = new URLSearchParams(location.search).get('mode') === 'demo'
  const example = (location.state as { initialPrompt?: string } | null)?.initialPrompt
  const [theme, toggleTheme] = useTheme()
  const [authOpen, setAuthOpen] = useState(false)
  const preview = user?.role === 'admin' ? readWorkspacePreview() : null
  const mode = preview?.mode ?? theme
  const changeTheme = preview ? undefined : toggleTheme

  useEffect(() => {
    document.title = 'GraphLabs — EPITAPH STUDIOS'
  }, [])

  return (
    <div data-theme={mode} style={previewStyle(preview?.theme ?? defaults, mode)} className="epitaph-landing gl-studio h-dvh flex flex-col overflow-hidden">
      {demo ? (
        <GraphLabsDemo key={location.key} prompt={example} themeButton={<ThemeButton theme={mode} toggleTheme={changeTheme} />} />
      ) : loading ? (
        <div className="flex-1 flex items-center justify-center text-sm text-stone-500" role="status">
          <Loader2 size={16} className="animate-spin mr-2" /> Vérification de la session…
        </div>
      ) : !user ? (
        <SignInGate theme={mode} toggleTheme={changeTheme} onSignIn={() => setAuthOpen(true)} />
      ) : (
        <Studio theme={mode} toggleTheme={changeTheme} userName={user.displayName} onSignOut={signOut} />
      )}
      <AuthModal
        open={authOpen}
        initialMode="login"
        onClose={() => setAuthOpen(false)}
        onSuccess={() => setAuthOpen(false)}
        onContinueLocal={() => {
          setAuthOpen(false)
          navigate('/app')
        }}
      />
    </div>
  )
}

function ThemeButton({ theme, toggleTheme }: { theme: string; toggleTheme?: () => void }) {
  return (
    <button
      type="button"
      onClick={toggleTheme}
      disabled={!toggleTheme}
      aria-label={theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'}
      className="w-8 h-8 rounded-full border border-stone-300/70 dark:border-white/15 flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10"
    >
      {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
    </button>
  )
}

function BrandPill() {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#C8B5F5]/35 dark:bg-[#C8B5F5]/20 border border-[#C8B5F5]/65 text-stone-900 dark:text-[#ebe4ff] text-[11px] font-semibold">
      <Sparkles size={12} /> GraphLabs
    </span>
  )
}

function SignInGate({
  theme,
  toggleTheme,
  onSignIn,
}: {
  theme: string
  toggleTheme?: () => void
  onSignIn: () => void
}) {
  return (
    <>
      <header className="flex items-center justify-between px-5 py-4">
        <Link to="/apps/graphlabs" className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-tighter text-stone-900 dark:text-stone-100">
          <ArrowLeft size={15} /> GraphLabs
        </Link>
        <ThemeButton theme={theme} toggleTheme={toggleTheme} />
      </header>
      <main className="flex-1 flex items-center justify-center px-4">
        <div className="mat-surface rounded-[2rem] p-8 md:p-10 max-w-md w-full text-center">
          <div className="flex justify-center mb-5">
            <BrandPill />
          </div>
          <h1 className="text-3xl font-medium tracking-tighter text-stone-900 dark:text-stone-50 mb-3">
            Connectez-vous pour ouvrir le studio
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mb-7 leading-relaxed">
            Retrouvez vos projets et vos workflows dans votre espace EPITAPH.
          </p>
          <button type="button" onClick={onSignIn} className="btn-primary px-7 py-3.5 rounded-full text-sm font-medium">
            Se connecter
          </button>
          <div className="mt-3">
            <Link to="/apps/graphlabs/studio?mode=demo" className="btn-secondary inline-flex px-6 py-3 rounded-full text-sm font-medium">
              Essayer sans compte
            </Link>
          </div>
        </div>
      </main>
    </>
  )
}

function Studio({
  theme,
  toggleTheme,
  userName,
  onSignOut,
}: {
  theme: string
  toggleTheme?: () => void
  userName: string
  onSignOut: () => Promise<void>
}) {
  const [params, setParams] = useSearchParams()
  const projectId = params.get('project')
  const workflowId = params.get('workflow')

  const [catalog, setCatalog] = useState<CatalogModel[]>([])
  const [provider, setProvider] = useState<string | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [workflows, setWorkflows] = useState<WorkflowSummary[]>([])
  const [media, setMedia] = useState<Media[]>([])
  const [graph, setGraph] = useState<Graph | null>(null)
  const [name, setName] = useState('')
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [uploading, setUploading] = useState(false)

  const dirty = useRef(false)
  const pendingSave = useRef<Promise<boolean> | null>(null)
  const graphRef = useRef<Graph | null>(null)
  graphRef.current = graph
  const nameRef = useRef(name)
  nameRef.current = name

  const select = useCallback(
    (project: string | null, workflow: string | null) => {
      const next = new URLSearchParams()
      if (project) next.set('project', project)
      if (workflow) next.set('workflow', workflow)
      setParams(next, { replace: true })
    },
    [setParams],
  )

  // One-time bootstraps are shared promises so React StrictMode's double
  // effect run never creates two projects / two starter workflows.
  const projectsBoot = useRef<Promise<Project[]> | null>(null)
  const workflowsBoot = useRef(new Map<string, Promise<WorkflowSummary[]>>())

  // Catalog + projects (first visit: create a project automatically).
  useEffect(() => {
    fetchCatalog()
      .then((c) => {
        setCatalog(c.models)
        setProvider(c.provider)
      })
      .catch((e) => setError(errorMessage(e)))
    projectsBoot.current ??= listProjects().then(async (list) =>
      list.length > 0 ? list : [await createProject('Projet GraphLabs')],
    )
    projectsBoot.current
      .then((list) => {
        setProjects(list)
        if (!projectId || !list.some((p) => p.id === projectId)) select(list[0].id, null)
      })
      .catch((e) => setError(errorMessage(e)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Workflows + media of the selected project (first visit: starter workflow).
  useEffect(() => {
    if (!projectId || catalog.length === 0) return
    let active = true
    listMedia(projectId).then((m) => active && setMedia(m)).catch(() => {})
    const boot = workflowsBoot.current
    if (!boot.has(projectId)) {
      boot.set(
        projectId,
        listWorkflows(projectId).then(async (list) =>
          list.length > 0 ? list : [await createWorkflow(projectId, 'Mon premier workflow', starterGraph(catalog))],
        ),
      )
    }
    boot
      .get(projectId)!
      .then((list) => {
        // Later visits of the project re-read the list (it may have grown).
        boot.delete(projectId)
        if (!active) return
        setWorkflows(list)
        if (!workflowId || !list.some((w) => w.id === workflowId)) select(projectId, list[0].id)
      })
      .catch((e) => active && setError(errorMessage(e)))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, catalog.length])

  // Open the selected workflow.
  useEffect(() => {
    if (!projectId || !workflowId) return
    let active = true
    setGraph(null)
    dirty.current = false
    fetchWorkflow(projectId, workflowId)
      .then((wf) => {
        if (!active) return
        setGraph(normalizeGraph(wf.graph))
        setName(wf.name)
        setSaveState('saved')
      })
      .catch((e) => active && setError(errorMessage(e)))
    return () => {
      active = false
    }
  }, [projectId, workflowId])

  // Autosave (debounced) of the graph and its name.
  const persist = useCallback(async () => {
    if (pendingSave.current) {
      if (!(await pendingSave.current)) return false
    }
    if (!projectId || !workflowId || !dirty.current) return true
    const save = async () => {
      while (dirty.current && graphRef.current) {
        const graph = graphRef.current
        dirty.current = false
        setSaveState('saving')
        try {
          const saved = await saveWorkflow(projectId, workflowId, graph, nameRef.current.trim() || undefined)
          setWorkflows((list) => list.map((w) => (w.id === saved.id ? { ...w, name: saved.name, updatedAt: saved.updatedAt } : w)))
        } catch (e) {
          dirty.current = true
          setSaveState('error')
          setError(isApiError(e) && e.status === 401 ? 'Session expirée : reconnectez-vous.' : errorMessage(e))
          return false
        }
      }
      setSaveState('saved')
      return true
    }
    pendingSave.current = save()
    try {
      return await pendingSave.current
    } finally {
      pendingSave.current = null
    }
  }, [projectId, workflowId])

  useEffect(() => {
    if (!dirty.current) return
    const t = window.setTimeout(persist, AUTOSAVE_MS)
    return () => window.clearTimeout(t)
  }, [graph, name, persist])

  // Warn before leaving while the server has yet to confirm the save.
  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (!dirty.current && !pendingSave.current) return
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [])

  const changeGraph = useCallback((next: Graph) => {
    dirty.current = true
    setGraph(next)
  }, [])

  const patchNode = useCallback((nodeId: string, patch: (n: GraphNode) => GraphNode) => {
    dirty.current = true
    setGraph((g) => (g ? updateNode(g, nodeId, patch) : g))
  }, [])

  // --- Generation -----------------------------------------------------------------

  const run = useCallback(
    async (nodeId: string) => {
      const g = graphRef.current
      const node = g?.nodes.find((n) => n.id === nodeId)
      if (!g || !node || node.type !== 'generate' || !projectId) return
      const prompt = promptFor(g, nodeId) ?? ''
      patchNode(nodeId, (n) =>
        n.type === 'generate' ? { ...n, data: { ...n.data, status: 'queued', error: null, outputs: [] } } : n,
      )
      try {
        const job = await startGeneration({
          model: node.data.model,
          prompt: prompt.trim(),
          projectId,
          options: node.data.options,
        })
        patchNode(nodeId, (n) =>
          n.type === 'generate' ? { ...n, data: { ...n.data, jobId: job.id, status: job.status, error: job.error } } : n,
        )
      } catch (e) {
        patchNode(nodeId, (n) =>
          n.type === 'generate' ? { ...n, data: { ...n.data, status: 'failed', error: errorMessage(e) } } : n,
        )
      }
    },
    [projectId, patchNode],
  )

  const runnable = (g: Graph) =>
    g.nodes.filter((n) => {
      if (n.type !== 'generate' || n.data.status === 'running' || n.data.status === 'queued') return false
      const model = catalog.find((m) => m.id === n.data.model)
      return Boolean(model?.available && (!model.promptRequired || promptFor(g, n.id)?.trim()))
    })

  // Poll running jobs.
  const runningJobs = (graph?.nodes ?? [])
    .flatMap((n) => (n.type === 'generate' && n.data.jobId && (n.data.status === 'running' || n.data.status === 'queued') ? [`${n.id}|${n.data.jobId}`] : []))
    .join(',')

  useEffect(() => {
    if (!runningJobs) return
    const t = window.setInterval(async () => {
      for (const entry of runningJobs.split(',')) {
        const [nodeId, jobId] = entry.split('|')
        try {
          const job = await fetchGeneration(jobId)
          if (job.status === 'running' || job.status === 'queued') continue
          patchNode(nodeId, (n) =>
            n.type === 'generate'
              ? {
                  ...n,
                  data: {
                    ...n.data,
                    status: job.status,
                    error: job.error,
                    outputs: job.outputs.map((o) => ({ id: o.id, kind: o.kind })),
                  },
                }
              : n,
          )
          if (job.status === 'succeeded' && projectId) listMedia(projectId).then(setMedia).catch(() => {})
        } catch {
          // Transient error: try again on the next tick.
        }
      }
    }, POLL_MS)
    return () => window.clearInterval(t)
  }, [runningJobs, patchNode, projectId])

  // --- Sidebar actions --------------------------------------------------------------

  async function newProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = event.currentTarget.elements.namedItem('projectName') as HTMLInputElement
    if (!input.value.trim()) return
    try {
      if (!(await persist())) return
      const p = await createProject(input.value.trim())
      setProjects((list) => [p, ...list])
      input.value = ''
      select(p.id, null)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  async function newWorkflow() {
    if (!projectId) return
    try {
      if (!(await persist())) return
      const wf = await createWorkflow(projectId, `Workflow ${workflows.length + 1}`, starterGraph(catalog))
      setWorkflows((list) => [wf, ...list])
      select(projectId, wf.id)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  async function upload(files: FileList | null) {
    if (!projectId || !files?.length) return
    setUploading(true)
    try {
      for (const file of Array.from(files)) await uploadMedia(projectId, file)
      setMedia(await listMedia(projectId))
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setUploading(false)
    }
  }

  const readyCount = graph ? runnable(graph).length : 0

  return (
    <>
      {/* Top bar */}
      <header className="relative z-40 flex items-center justify-between gap-3 px-3 md:px-5 h-14 border-b border-stone-200/80 dark:border-white/10 bg-[var(--bg-color)]/80 backdrop-blur-md">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            className="lg:hidden w-8 h-8 rounded-xl flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10"
            aria-label="Afficher les projets"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((o) => !o)}
          >
            <PanelLeft size={16} />
          </button>
          <Link
            to="/apps/graphlabs"
            title="Présentation de GraphLabs"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-tighter text-stone-900 dark:text-stone-100 hover:opacity-75"
          >
            <ArrowLeft size={14} /> EPITAPH
          </Link>
          <BrandPill />
          {graph && (
            <input
              aria-label="Nom du workflow"
              value={name}
              maxLength={120}
              onChange={(e) => {
                dirty.current = true
                setName(e.target.value)
              }}
              className="min-w-0 w-40 md:w-64 bg-transparent text-sm font-medium tracking-tight text-stone-800 dark:text-stone-100 rounded-lg px-2 py-1 outline-none hover:bg-stone-100 dark:hover:bg-white/[0.06] focus:bg-stone-100 dark:focus:bg-white/[0.06]"
            />
          )}
          <SaveBadge state={saveState} />
          {saveState === 'error' && (
            <button type="button" className="text-xs underline" onClick={() => void persist()}>Réessayer</button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {provider === null && catalog.length > 0 && (
            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-white/[0.06] border border-stone-200 dark:border-white/10" title="Renseignez KIE_API_KEY côté API pour activer la génération">
              <CloudOff size={12} /> Génération IA non configurée
            </span>
          )}
          <button
            type="button"
            disabled={!graph || readyCount === 0}
            onClick={() => graph && runnable(graph).forEach((n) => void run(n.id))}
            title={readyCount ? `Lancer ${readyCount} générateur(s) prêt(s)` : 'Aucun générateur prêt'}
            className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium disabled:opacity-45 disabled:cursor-not-allowed disabled:transform-none"
          >
            <Play size={13} /> Tout générer
          </button>
          <ThemeButton theme={theme} toggleTheme={toggleTheme} />
          <span className="hidden md:inline text-xs font-medium text-stone-600 dark:text-stone-300 max-w-32 truncate">{userName}</span>
          <button
            type="button"
            onClick={async () => {
              if (!(await persist())) return
              await onSignOut()
            }}
            aria-label="Se déconnecter"
            title="Se déconnecter"
            className="w-8 h-8 rounded-full flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10"
          >
            <LogOut size={14} />
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="relative z-30 flex items-center justify-between gap-3 px-5 py-2 text-xs bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border-b border-red-200 dark:border-red-500/20">
          {error}
          <button type="button" onClick={() => setError(null)} className="font-semibold underline">
            Fermer
          </button>
        </div>
      )}

      <div className="flex-1 flex min-h-0 relative">
        {/* Sidebar */}
        <aside
          className={`${sidebarOpen ? 'flex' : 'hidden'} lg:flex absolute lg:static inset-y-0 left-0 z-30 w-72 shrink-0 flex-col gap-6 p-4 overflow-y-auto border-r border-stone-200/80 dark:border-white/10 bg-[var(--bg-color)]`}
        >
          <section aria-labelledby="gl-projects">
            <h2 id="gl-projects" className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2.5">
              Projets
            </h2>
            <ul className="flex flex-col gap-1 mb-2.5">
              {projects.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!(await persist())) return
                      select(p.id, null)
                      setSidebarOpen(false)
                    }}
                    aria-current={p.id === projectId ? 'true' : undefined}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                      p.id === projectId
                        ? 'bg-white dark:bg-white/10 text-stone-900 dark:text-white shadow-sm border border-stone-200/80 dark:border-white/10'
                        : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    {p.name}
                  </button>
                </li>
              ))}
            </ul>
            <form onSubmit={newProject} className="flex gap-1.5">
              <input
                name="projectName"
                maxLength={120}
                placeholder="Nouveau projet"
                aria-label="Nom du nouveau projet"
                className="flex-1 min-w-0 rounded-xl border border-stone-200/80 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] px-3 py-2 text-xs text-stone-800 dark:text-stone-100 outline-none focus:border-[#C8B5F5]"
              />
              <button type="submit" aria-label="Créer le projet" className="w-8 h-8 shrink-0 rounded-xl bg-stone-900 dark:bg-white text-white dark:text-stone-900 flex items-center justify-center">
                <FolderPlus size={14} />
              </button>
            </form>
          </section>

          <section aria-labelledby="gl-workflows">
            <div className="flex items-center justify-between mb-2.5">
              <h2 id="gl-workflows" className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                Workflows
              </h2>
              <button
                type="button"
                onClick={newWorkflow}
                aria-label="Nouveau workflow"
                title="Nouveau workflow"
                className="w-6 h-6 rounded-lg bg-[#C8B5F5]/40 dark:bg-[#C8B5F5]/25 border border-[#C8B5F5]/70 text-stone-900 dark:text-[#ece6ff] flex items-center justify-center"
              >
                <Plus size={13} />
              </button>
            </div>
            <ul className="flex flex-col gap-1">
              {workflows.map((w) => (
                <li key={w.id}>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!(await persist())) return
                      select(projectId, w.id)
                      setSidebarOpen(false)
                    }}
                    aria-current={w.id === workflowId ? 'true' : undefined}
                    className={`w-full flex items-center gap-2 text-left px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                      w.id === workflowId
                        ? 'bg-[#C8B5F5]/25 dark:bg-[#C8B5F5]/15 text-stone-900 dark:text-white border border-[#C8B5F5]/60'
                        : 'text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <WorkflowIcon size={13} className="shrink-0 text-stone-400" />
                    <span className="truncate">{w.id === workflowId ? name || w.name : w.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="gl-media">
            <div className="flex items-center justify-between mb-2.5">
              <h2 id="gl-media" className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                Médias du projet
              </h2>
              <label
                title="Importer des images ou vidéos"
                className="w-6 h-6 rounded-lg border border-stone-200 dark:border-white/15 flex items-center justify-center text-stone-500 cursor-pointer hover:bg-stone-100 dark:hover:bg-white/10"
              >
                {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />}
                <input
                  type="file"
                  className="sr-only"
                  multiple
                  accept="image/png,image/jpeg,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime"
                  onChange={(e) => {
                    void upload(e.target.files)
                    e.target.value = ''
                  }}
                />
              </label>
            </div>
            {media.length === 0 ? (
              <p className="text-[11px] text-stone-400 leading-relaxed">
                Les images et vidéos générées ou importées apparaissent ici.
              </p>
            ) : (
              <ul className="grid grid-cols-3 gap-1.5">
                {media.map((m) => (
                  <li key={m.id}>
                    <a href={mediaUrl(m.id)} target="_blank" rel="noreferrer" title={m.originalFilename}>
                      {m.kind === 'video' ? (
                        <video src={mediaUrl(m.id)} muted preload="metadata" className="w-full aspect-square object-cover rounded-lg border border-stone-200/70 dark:border-white/10 bg-stone-900" />
                      ) : (
                        <img src={mediaUrl(m.id)} alt={m.originalFilename} loading="lazy" className="w-full aspect-square object-cover rounded-lg border border-stone-200/70 dark:border-white/10" />
                      )}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>

        {/* Canvas */}
        <main className="flex-1 min-w-0 relative" aria-label="Canevas du workflow">
          {graph ? (
            <GraphCanvas graph={graph} catalog={catalog} onChange={changeGraph} onRun={run} />
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-stone-500" role="status">
              <Loader2 size={16} className="animate-spin mr-2" /> Chargement du workflow…
            </div>
          )}
        </main>
      </div>
    </>
  )
}

function SaveBadge({ state }: { state: SaveState }) {
  if (state === 'idle') return null
  const content =
    state === 'saving' ? (
      <>
        <Loader2 size={11} className="animate-spin" /> Enregistrement…
      </>
    ) : state === 'saved' ? (
      <>
        <Check size={11} /> Enregistré
      </>
    ) : (
      <>
        <CloudOff size={11} /> Non enregistré
      </>
    )
  return (
    <span
      role="status"
      className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-medium ${
        state === 'error' ? 'text-red-600 dark:text-red-300' : 'text-stone-400'
      }`}
    >
      {content}
    </span>
  )
}
