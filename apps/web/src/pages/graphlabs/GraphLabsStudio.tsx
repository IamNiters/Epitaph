import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  CloudOff,
  Eye,
  EyeOff,
  LockKeyhole,
  Loader2,
  MessageSquare,
  Moon,
  PanelLeft,
  Play,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  UserRoundPlus,
  X,
} from 'lucide-react'
import { fetchSources, formatCredits, type PaymentSource } from '../../api/billing'
import { isApiError, type UpdateProfilePayload, type User } from '../../api/client'
import { listClasses, type Classroom } from '../../api/education'
import {
  createProject,
  createWorkflow,
  deleteWorkflow,
  fetchCatalog,
  fetchGeneration,
  fetchSupervisedWorkspace,
  fetchGenerationPermissions,
  fetchWorkflow,
  mediaUrl,
  listAllMedia,
  listClassBattles,
  listProjects,
  listSharedWorkflows,
  listWorkflows,
  removeCollaborator,
  saveWorkflow,
  startGeneration,
  uploadMedia,
  type CatalogModel,
  type Media,
  type Project,
  type SharedWorkflow,
  type WorkflowSummary,
} from '../../api/studio'
import { AuthModal } from '../../components/AuthModal'
import { useAuth } from '../../context/AuthContext'
import { defaults, previewStyle, readWorkspacePreview } from '../../design-theme'
import '../../styles/graphlabs-studio.css'
import { defaultOptions, generationInputError, imagesFor, isVideoGenerationNode, mediaForInput, normalizeGraph, promptFor, recordGeneration, starterGraph, syncOutputs, uid, updateNode, type Graph, type GraphNode } from './graph'
import { GraphCanvas } from './GraphCanvas'
import { BlockedControl } from './BlockedControl'
import { ShareWorkflowDialog } from './views/ShareWorkflowDialog'
import { GraphLabsDemo } from './GraphLabsDemo'
import { useTheme } from './useTheme'
import { applyPatch, useLiveWorkflow, type GraphPatch, type LivePeer } from './useLiveWorkflow'
import { AiChatSidebar } from './views/AiChatSidebar'
import { BattlePromptView } from './views/BattlePromptView'
import { ClasseView } from './views/ClasseView'
import { DashboardView } from './views/DashboardView'
import { GalerieView } from './views/GalerieView'
import { QuickGenerateBar, useGalleryJobs } from './views/QuickGenerateBar'
import { GraphLabsSidebar, type GraphLabsSectionId } from './views/GraphLabsSidebar'
import { ParametresView, type ModelPreferences } from './views/ParametresView'
import { RendusView } from './views/RendusView'

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

const POLL_MS = 3000
const AUTOSAVE_MS = 900
const PERMISSIONS_REFRESH_MS = 15_000
const SHARED_REFRESH_MS = 20_000
/** Value of the « ← Mes workflows » entry of the workflow select, while visiting a shared one. */
const MY_WORKFLOWS = '__mine__'
const VIDEO_BLOCK_TOOLTIP = 'votre administrateur à bloqué la génération de vidéo'
const VALID_SECTIONS = new Set<GraphLabsSectionId>([
  'dashboard',
  'classe',
  'studio',
  'galerie',
  'rendus',
  'battle',
  'parametres',
])

const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Une erreur est survenue.')

export function GraphLabsStudio() {
  const { user, loading, signOut, updateProfile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const demo = new URLSearchParams(location.search).get('mode') === 'demo'
  const example = (location.state as { initialPrompt?: string } | null)?.initialPrompt
  const [theme, toggleTheme] = useTheme()
  const [authOpen, setAuthOpen] = useState(false)
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login')
  const openAuth = (mode: 'login' | 'register') => {
    setAuthMode(mode)
    setAuthOpen(true)
  }
  const preview = user?.role === 'admin' ? readWorkspacePreview() : null
  const mode = preview?.mode ?? theme
  const changeTheme = preview ? undefined : toggleTheme

  useEffect(() => {
    document.title = 'GraphLabs — EPITAPH STUDIOS'
  }, [])

  return (
    <div
      data-theme={mode}
      style={previewStyle(preview?.theme ?? defaults, mode)}
      className="epitaph-landing gl-studio h-dvh flex flex-col overflow-hidden"
    >
      {loading ? (
        <div className="flex-1 flex items-center justify-center text-sm text-stone-500" role="status">
          <Loader2 size={16} className="animate-spin mr-2" /> Vérification de la session…
        </div>
      ) : demo && user ? (
        // Signed in: the demo is replaced by the real studio (the landing
        // prompt, if any, is handed over to the canvas).
        <Navigate to="/apps/graphlabs/studio?tab=studio" replace state={example ? { initialPrompt: example } : null} />
      ) : demo ? (
        <GraphLabsDemo
          key={location.key}
          prompt={example}
          theme={mode}
          toggleTheme={changeTheme}
          onSignIn={() => openAuth('login')}
          onSignUp={() => openAuth('register')}
        />
      ) : !user ? (
        <SignInGate theme={mode} toggleTheme={changeTheme} onSignIn={() => openAuth('login')} />
      ) : (
        <Studio
          theme={mode}
          toggleTheme={changeTheme}
          user={user}
          onSignOut={signOut}
          onUpdateProfile={updateProfile}
        />
      )}
      <AuthModal
        open={authOpen}
        initialMode={authMode}
        onClose={() => setAuthOpen(false)}
        onSuccess={() => setAuthOpen(false)}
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
        <Link
          to="/apps/graphlabs"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-tighter text-stone-900 dark:text-stone-100"
        >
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
            Connectez-vous pour ouvrir GraphLabs
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400 mb-7 leading-relaxed">
            Accédez à votre Dashboard, AI Studio avec Chat IA, galeries de classe, rendus et Battle Prompt.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="btn-primary px-7 py-3.5 rounded-full text-sm font-medium"
          >
            Se connecter
          </button>
          <div className="mt-3">
            <Link
              to="/apps/graphlabs/studio?mode=demo"
              className="btn-secondary inline-flex px-6 py-3 rounded-full text-sm font-medium"
            >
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
  user,
  onSignOut,
  onUpdateProfile,
}: {
  theme: string
  toggleTheme?: () => void
  user: User
  onSignOut: () => Promise<void>
  onUpdateProfile: (patch: UpdateProfilePayload) => Promise<User>
}) {
  const [params, setParams] = useSearchParams()
  const rawTab = params.get('tab') as GraphLabsSectionId | null
  const activeSection: GraphLabsSectionId =
    rawTab && VALID_SECTIONS.has(rawTab) ? rawTab : 'dashboard'
  const projectId = params.get('project')
  const workflowId = params.get('workflow')
  // Supervision: a teacher or administrator browsing a student's workspace.
  const asParam = params.get('as')
  const supervisedId = asParam && asParam !== user.id ? asParam : null
  const supervising = supervisedId !== null
  const [supervisedName, setSupervisedName] = useState('')
  const [invisible, setInvisible] = useState(true)
  // Guest: a classmate's workflow shared with this user (`?shared=<workflowId>`).
  const [shared, setShared] = useState<SharedWorkflow[] | null>(null)
  const sharedParam = params.get('shared')
  const guest = sharedParam !== null && !supervising
  const guestEntry = guest ? shared?.find((w) => w.id === sharedParam) : undefined
  // Not the user's own workspace: no generation, no new workflows, personal viewport.
  const visiting = supervising || guest
  const [shareOpen, setShareOpen] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const loadedViewport = useRef<Graph['viewport'] | null>(null)

  const [catalog, setCatalog] = useState<CatalogModel[]>([])
  const [videoPolicy, setVideoPolicy] = useState<'checking' | 'unavailable' | 'allowed' | 'blocked'>('checking')
  const videoBlockedReason = videoPolicy === 'allowed' ? undefined
    : videoPolicy === 'blocked' ? VIDEO_BLOCK_TOOLTIP
    : videoPolicy === 'unavailable' ? 'Autorisation de génération vidéo indisponible.'
    : 'Vérification de l’autorisation de génération vidéo…'

  useEffect(() => {
    let request: AbortController | undefined
    async function refresh() {
      request?.abort()
      const current = new AbortController()
      request = current
      try {
        const permissions = await fetchGenerationPermissions(current.signal)
        if (!current.signal.aborted) setVideoPolicy(permissions.videoGenerationBlocked ? 'blocked' : 'allowed')
      } catch {
        if (!current.signal.aborted) setVideoPolicy((policy) => policy === 'checking' ? 'unavailable' : policy)
      }
    }
    void refresh()
    const timer = window.setInterval(() => {
      if (!document.hidden) void refresh()
    }, PERMISSIONS_REFRESH_MS)
    window.addEventListener('focus', refresh)
    return () => {
      request?.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [user.id])
  // Payment sources (own key, class keys, organization keys) and the one
  // chosen for generations, remembered per user in this browser.
  const [sources, setSources] = useState<PaymentSource[] | null>(null)
  const payWithKey = `epitaph.graphlabs.payWith.${user.id}`
  const [payWith, setPayWith] = useState<string | null>(() => {
    try {
      return localStorage.getItem(payWithKey)
    } catch {
      return null
    }
  })
  const [projects, setProjects] = useState<Project[]>([])
  const [workflows, setWorkflows] = useState<WorkflowSummary[]>([])
  const [allMedia, setAllMedia] = useState<Media[]>([])
  const [classes, setClasses] = useState<Classroom[]>([])
  const [activeBattleCount, setActiveBattleCount] = useState(0)
  const [graph, setGraph] = useState<Graph | null>(null)
  const [name, setName] = useState('')
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [error, setError] = useState<string | null>(null)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [chatOpen, setChatOpen] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [galleryFolderFilter, setGalleryFolderFilter] = useState<string | null>(null)

  const dirty = useRef(false)

  // Prompt typed on the landing page before signing in: put it in the first
  // empty TEXT node of the workflow that opens (or a new one), once.
  const location = useLocation()
  const handedPrompt = useRef((location.state as { initialPrompt?: string } | null)?.initialPrompt ?? null)
  const withHandedPrompt = (g: Graph): Graph => {
    const text = handedPrompt.current?.trim()
    if (!text) return g
    handedPrompt.current = null
    dirty.current = true
    const empty = g.nodes.find((n) => n.type === 'prompt' && !n.data.text.trim())
    if (empty) return updateNode(g, empty.id, (n) => (n.type === 'prompt' ? { ...n, data: { text } } : n))
    const count = g.nodes.filter((n) => n.type === 'prompt').length
    return {
      ...g,
      nodes: [
        ...g.nodes,
        { id: uid('prompt'), type: 'prompt', label: `TEXT #${count + 1}`, position: { x: 120, y: 420 }, data: { text } },
      ],
    }
  }
  const pendingSave = useRef<Promise<boolean> | null>(null)
  const graphRef = useRef<Graph | null>(null)
  graphRef.current = graph
  const nameRef = useRef(name)
  nameRef.current = name

  const preferredModels: ModelPreferences = useMemo(
    () => ({
      image: user.defaultImageModel ?? 'flux-kontext-pro',
      video: user.defaultVideoModel ?? 'veo3-fast',
      upscale: user.defaultUpscaleModel ?? 'image-upscale',
    }),
    [user.defaultImageModel, user.defaultVideoModel, user.defaultUpscaleModel],
  )

  const galleryPublic = user.galleryPublic ?? false

  const updateUrl = useCallback(
    (patch: { tab?: GraphLabsSectionId; project?: string | null; workflow?: string | null }) => {
      const next = new URLSearchParams(params)
      if (patch.tab !== undefined) next.set('tab', patch.tab)
      if (patch.project !== undefined) {
        if (patch.project) next.set('project', patch.project)
        else next.delete('project')
      }
      if (patch.workflow !== undefined) {
        if (patch.workflow) next.set('workflow', patch.workflow)
        else next.delete('workflow')
      }
      setParams(next, { replace: true })
    },
    [params, setParams],
  )

  const projectsBoot = useRef<Promise<Project[]> | null>(null)
  const workflowsBoot = useRef(new Map<string, Promise<WorkflowSummary[]>>())

  // Bootstrap catalog, classes & active battle count.
  useEffect(() => {
    fetchCatalog()
      .then((c) => setCatalog(c.models))
      .catch((e) => setError(errorMessage(e)))

    listClasses()
      .then((clsList) => {
        setClasses(clsList)
        if (clsList[0]) {
          listClassBattles(clsList[0].id)
            .then((b) => setActiveBattleCount(b.filter((x) => x.status !== 'finished').length))
            .catch(() => {})
        }
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Projects and media: the user's own, or the supervised student's.
  useEffect(() => {
    let active = true
    setProjects([])
    setWorkflows([])
    setAllMedia([])
    const pick = (list: Project[]) => {
      if (!active) return
      setProjects(list)
      if (!projectId || !list.some((p) => p.id === projectId)) {
        updateUrl({ project: list[0]?.id ?? null, workflow: null })
      }
    }
    if (guest) {
      // The shared workflow alone: see the guest effect below.
    } else if (supervisedId) {
      fetchSupervisedWorkspace(supervisedId)
        .then((ws) => {
          if (!active) return
          setSupervisedName(ws.user.displayName)
          setAllMedia(ws.media)
          pick(ws.projects)
        })
        .catch((e) => active && setError(errorMessage(e)))
    } else {
      listAllMedia()
        .then((m) => active && setAllMedia(m))
        .catch(() => {})
      projectsBoot.current ??= listProjects().then(async (list) =>
        list.length > 0 ? list : [await createProject('Projet GraphLabs')],
      )
      projectsBoot.current.then(pick).catch((e) => active && setError(errorMessage(e)))
    }
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supervisedId, guest])

  // Workflows classmates shared with the user (sidebar, guest mode).
  const refreshShared = useCallback(() => {
    listSharedWorkflows()
      .then(setShared)
      .catch(() => setShared([]))
  }, [])
  useEffect(refreshShared, [refreshShared, sharedParam])
  // New invitations and revocations show up without reloading the page.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!document.hidden) refreshShared()
    }, SHARED_REFRESH_MS)
    window.addEventListener('focus', refreshShared)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('focus', refreshShared)
    }
  }, [refreshShared])
  const lastGuest = useRef<SharedWorkflow | null>(null)
  if (guestEntry) lastGuest.current = guestEntry

  // Guest mode: open the shared workflow in its owner's project.
  useEffect(() => {
    if (!guest || shared === null) return
    if (!guestEntry) {
      // Revoked (or the workflow was deleted): leave it, unsaved edits included.
      const was = lastGuest.current?.id === sharedParam ? lastGuest.current : null
      dirty.current = false
      setError(was
        ? `${was.ownerName} a retiré votre accès à « ${was.name} ».`
        : 'Ce workflow n’est plus partagé avec vous.')
      setParams(new URLSearchParams({ tab: 'studio' }), { replace: true })
      return
    }
    const { id, projectId: pid, name: wfName, updatedAt } = guestEntry
    setWorkflows([{ id, projectId: pid, name: wfName, createdAt: updatedAt, updatedAt }])
    if (projectId !== guestEntry.projectId || workflowId !== guestEntry.id) {
      updateUrl({ project: guestEntry.projectId, workflow: guestEntry.id })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest, guestEntry, shared])

  // Workflows of selected project.
  useEffect(() => {
    if (!projectId || catalog.length === 0 || guest) return
    let active = true
    const boot = workflowsBoot.current
    if (!boot.has(projectId)) {
      boot.set(
        projectId,
        listWorkflows(projectId).then(async (list) =>
          list.length > 0 || supervising
            ? list
            : [await createWorkflow(projectId, 'Mon premier workflow', starterGraph(catalog))],
        ),
      )
    }
    boot
      .get(projectId)!
      .then((list) => {
        boot.delete(projectId)
        if (!active) return
        setWorkflows(list)
        if (!workflowId || !list.some((w) => w.id === workflowId)) {
          updateUrl({ project: projectId, workflow: list[0]?.id ?? null })
        }
      })
      .catch((e) => active && setError(errorMessage(e)))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, catalog.length, supervising, guest])

  // Open selected workflow.
  useEffect(() => {
    if (!projectId || !workflowId) return
    let active = true
    setGraph(null)
    dirty.current = false
    fetchWorkflow(projectId, workflowId)
      .then((wf) => {
        if (!active) return
        const loaded = syncOutputs(normalizeGraph(wf.graph))
        loadedViewport.current = loaded.viewport
        liveRef.current.resetBase(loaded)
        setGraph(visiting ? loaded : withHandedPrompt(loaded))
        setName(wf.name)
        setSaveState('saved')
      })
      .catch((e) => active && setError(errorMessage(e)))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, workflowId, reloadKey])

  // Autosave
  const persist = useCallback(async () => {
    if (pendingSave.current) {
      if (!(await pendingSave.current)) return false
    }
    if (!projectId || !workflowId || !dirty.current) return true
    const save = async () => {
      while (dirty.current && graphRef.current) {
        const current = graphRef.current
        dirty.current = false
        setSaveState('saving')
        try {
          const saved = await saveWorkflow(
            projectId,
            workflowId,
            // A visitor's pan and zoom are their own: keep the owner's.
            visiting && loadedViewport.current ? { ...current, viewport: loadedViewport.current } : current,
            // Only the owner (or a supervisor) renames the workflow.
            guest ? undefined : nameRef.current.trim() || undefined,
          )
          setWorkflows((list) =>
            list.map((w) =>
              w.id === saved.id ? { ...w, name: saved.name, updatedAt: saved.updatedAt } : w,
            ),
          )
        } catch (e) {
          dirty.current = true
          setSaveState('error')
          setError(
            isApiError(e) && e.status === 401
              ? 'Session expirée : reconnectez-vous.'
              : errorMessage(e),
          )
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
  }, [projectId, workflowId, visiting, guest])

  useEffect(() => {
    if (!dirty.current) return
    const t = window.setTimeout(persist, AUTOSAVE_MS)
    return () => window.clearTimeout(t)
  }, [graph, name, persist])

  // Live room of the open workflow: presence, cursors, node patches.
  // Invisible supervisors and invited viewers only watch.
  const watchOnly = (supervising && invisible) || (guest && guestEntry?.role !== 'editor')
  const live = useLiveWorkflow({
    workflowId: activeSection === 'studio' ? workflowId : null,
    invisible: supervising && invisible,
    onPatch: (patch: GraphPatch) => {
      liveRef.current.absorb(patch)
      setGraph((g) => (g ? applyPatch(g, patch) : g))
    },
    onResync: () => setReloadKey((k) => k + 1),
    // The owner changed or revoked the invitation: the guest effect follows.
    onAccess: refreshShared,
  })
  const liveRef = useRef(live)
  liveRef.current = live
  const [watchNotice, setWatchNotice] = useState(false)

  const changeGraph = useCallback(
    (next: Graph) => {
      const current = graphRef.current
      const viewportOnly =
        current !== null &&
        next.nodes === current.nodes &&
        next.edges === current.edges &&
        next.dormantEdges === current.dormantEdges &&
        next.nodeCounters === current.nodeCounters
      if (watchOnly && !viewportOnly) {
        // Watchers do not edit: ignore it.
        setWatchNotice(true)
        return
      }
      // Panning and zooming are personal while visiting.
      if (!(visiting && viewportOnly)) dirty.current = true
      // Sorties keep what reached them, even once unwired.
      const synced = viewportOnly ? next : syncOutputs(next)
      setGraph(synced)
      liveRef.current.publish(synced)
    },
    [watchOnly, visiting],
  )

  const patchNode = useCallback((nodeId: string, patch: (n: GraphNode) => GraphNode) => {
    dirty.current = true
    setGraph((g) => {
      if (!g) return g
      const next = syncOutputs(updateNode(g, nodeId, patch))
      liveRef.current.publish(next)
      return next
    })
  }, [])

  const refreshSources = useCallback(() => {
    fetchSources()
      .then(setSources)
      .catch(() => setSources([]))
  }, [])
  useEffect(refreshSources, [refreshSources])
  const addGalleryMedia = useCallback((created: Media[]) => {
    const ids = new Set(created.map((item) => item.id))
    setAllMedia((list) => [...created, ...list.filter((item) => !ids.has(item.id))])
    listProjects().then(setProjects).catch(() => {})
  }, [])
  const galleryJobs = useGalleryJobs(addGalleryMedia, refreshSources)

  // Chosen source if still available; otherwise a class key, else the first.
  const sourceId = (s: PaymentSource) => `${s.scope}:${s.scopeId}`
  const activeSource =
    sources?.find((s) => sourceId(s) === payWith) ??
    sources?.find((s) => s.scope === 'class') ??
    sources?.[0] ??
    null
  const choosePayWith = (id: string) => {
    setPayWith(id)
    try {
      localStorage.setItem(payWithKey, id)
    } catch {
      // Storage unavailable: the choice lasts for this visit
    }
  }

  // Generation
  const run = useCallback(
    async (nodeId: string) => {
      const g = graphRef.current
      const node = g?.nodes.find((n) => n.id === nodeId)
      if (!g || !node || node.type !== 'generate' || !projectId) return
      if (videoBlockedReason && isVideoGenerationNode(node, catalog)) return
      const model = catalog.find((item) => item.id === node.data.model)
      if (!model?.available || generationInputError(g, nodeId, model)) return
      const prompt = promptFor(g, nodeId) ?? ''
      patchNode(nodeId, (n) =>
        n.type === 'generate'
          // The previous result stays visible (and in the history) while this one runs.
          ? { ...n, data: { ...n.data, status: 'queued', error: null } }
          : n,
      )
      try {
        const job = await startGeneration({
          model: node.data.model,
          prompt: prompt.trim(),
          projectId,
          // `imageUrl` was a free-text option before IMAGE nodes existed.
          options: Object.fromEntries(Object.entries(node.data.options).filter(([k]) => k !== 'imageUrl')),
          billing: activeSource ? { scope: activeSource.scope, scopeId: activeSource.scopeId } : undefined,
          inputMediaIds: imagesFor(g, nodeId),
          referenceVideoMediaId: mediaForInput(g, nodeId, 'referenceVideo', 'video')[0],
        })
        refreshSources()
        patchNode(nodeId, (n) =>
          n.type === 'generate'
            ? { ...n, data: { ...n.data, jobId: job.id, status: job.status, error: job.error } }
            : n,
        )
      } catch (e) {
        if (isApiError(e) && e.code === 'video_generation_blocked') {
          setVideoPolicy('blocked')
          patchNode(nodeId, (n) => n.type === 'generate'
            ? {
                ...n,
                data: { ...n.data, status: node.data.status, error: node.data.error },
              }
            : n)
          return
        }
        patchNode(nodeId, (n) =>
          n.type === 'generate'
            ? { ...n, data: { ...n.data, status: 'failed', error: errorMessage(e) } }
            : n,
        )
      }
    },
    [projectId, patchNode, activeSource, refreshSources, catalog, videoBlockedReason],
  )

  const runnable = (g: Graph) =>
    g.nodes.filter((n) => {
      if (n.type !== 'generate' || n.data.status === 'running' || n.data.status === 'queued') return false
      if (videoBlockedReason && isVideoGenerationNode(n, catalog)) return false
      const model = catalog.find((m) => m.id === n.data.model)
      return Boolean(
        model?.available &&
          (!model.promptRequired || promptFor(g, n.id)?.trim()) &&
          !generationInputError(g, n.id, model),
      )
    })

  const runningJobs = (graph?.nodes ?? [])
    .flatMap((n) =>
      n.type === 'generate' && n.data.jobId && (n.data.status === 'running' || n.data.status === 'queued')
        ? [`${n.id}|${n.data.jobId}`]
        : [],
    )
    .join(',')

  useEffect(() => {
    if (!runningJobs || visiting) return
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
                    ...(job.status === 'succeeded'
                      ? recordGeneration(n.data, jobId, job.outputs.map((o) => ({ id: o.id, kind: o.kind })))
                      : n.data),
                    status: job.status,
                    error: job.error,
                  },
                }
              : n,
          )
          if (job.status === 'succeeded') {
            listAllMedia().then(setAllMedia).catch(() => {})
          }
        } catch {
          // Transient error
        }
      }
    }, POLL_MS)
    return () => window.clearInterval(t)
  }, [runningJobs, patchNode, visiting])

  // Apply AI Chat suggested prompt straight into the first TEXT node in AI Studio
  const handleApplyChatPrompt = useCallback(
    (promptText: string) => {
      const current = graphRef.current
      if (!current) return
      const textNode = current.nodes.find((n) => n.type === 'prompt')
      if (textNode) {
        patchNode(textNode.id, (n) =>
          n.type === 'prompt' ? { ...n, data: { text: promptText } } : n,
        )
      } else {
        const nextNode: GraphNode = {
          id: uid('prompt'),
          type: 'prompt',
          label: 'TEXT #1',
          position: { x: 120, y: 120 },
          data: { text: promptText },
        }
        changeGraph({ ...current, nodes: [...current.nodes, nextNode] })
      }
    },
    [patchNode, changeGraph],
  )

  const activePromptContext = useMemo(() => {
    const node = graph?.nodes.find((n) => n.type === 'prompt')
    return node && node.type === 'prompt' ? node.data.text : ''
  }, [graph])

  async function handleCreateProject(folderName: string) {
    if (!(await persist())) return
    const created = await createProject(folderName)
    setProjects((list) => [created, ...list])
    updateUrl({ project: created.id, workflow: null })
  }

  async function handleNewWorkflow() {
    if (!projectId) return
    if (!(await persist())) return
    const wf = await createWorkflow(
      projectId,
      `Workflow ${workflows.length + 1}`,
      starterGraph(catalog),
    )
    setWorkflows((list) => [wf, ...list])
    updateUrl({ project: projectId, workflow: wf.id, tab: 'studio' })
  }

  async function handleDeleteWorkflow() {
    if (!projectId || !workflowId) return
    const current = workflows.find((w) => w.id === workflowId)
    const label = (name.trim() || current?.name) ?? 'ce workflow'
    if (!window.confirm(`Supprimer « ${label} » ? Cette action est définitive.`)) return
    // Drop unsaved edits and let a save in flight finish, so no save reaches a deleted workflow.
    dirty.current = false
    if (pendingSave.current) await pendingSave.current
    try {
      await deleteWorkflow(projectId, workflowId)
      let remaining = workflows.filter((w) => w.id !== workflowId)
      // The studio always shows a workflow: start a fresh one when the last is gone.
      if (remaining.length === 0) {
        remaining = [await createWorkflow(projectId, 'Mon premier workflow', starterGraph(catalog))]
      }
      setWorkflows(remaining)
      updateUrl({ project: projectId, workflow: remaining[0].id })
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  async function handleUpload(files: FileList | null) {
    const targetProject = galleryFolderFilter ?? projectId ?? projects[0]?.id
    if (!targetProject || !files?.length) return
    setUploading(true)
    try {
      for (const file of Array.from(files)) await uploadMedia(targetProject, file)
      setAllMedia(await listAllMedia())
      setProjects(await listProjects())
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setUploading(false)
    }
  }

  async function handleSaveProfile(patch: UpdateProfilePayload) {
    const updated = await onUpdateProfile(patch)
    // Apply changed defaults to idle nodes still using the previous default.
    if (
      graphRef.current &&
      (patch.defaultImageModel || patch.defaultVideoModel || patch.defaultUpscaleModel)
    ) {
      const nextNodes = graphRef.current.nodes.map((n) => {
        if (n.type !== 'generate') return n
        if (n.data.status === 'running' || n.data.status === 'queued') return n
        if (n.data.model !== preferredModels[n.data.kind]) return n
        const chosenId =
          n.data.kind === 'image'
            ? patch.defaultImageModel && updated.defaultImageModel
            : n.data.kind === 'video'
              ? patch.defaultVideoModel && updated.defaultVideoModel
              : patch.defaultUpscaleModel && updated.defaultUpscaleModel
        if (!chosenId || chosenId === n.data.model) return n
        const spec = catalog.find((m) => m.id === chosenId)
        if (!spec) return n
        return { ...n, data: { ...n.data, model: spec.id, options: defaultOptions(spec) } }
      })
      changeGraph({ ...graphRef.current, nodes: nextNodes })
    }
  }

  const readyCount = graph ? runnable(graph).length : 0
  const batchBlockedReason = readyCount === 0 && graph?.nodes.some((node) => isVideoGenerationNode(node, catalog))
    ? videoBlockedReason
    : undefined

  /** Leaves a student's workspace and returns to the class view. */
  async function exitSupervision(tab: GraphLabsSectionId = 'classe') {
    if (!(await persist())) return
    setParams(new URLSearchParams({ tab }), { replace: true })
  }

  /** Leaves a shared workflow for the user's own workspace. */
  async function exitGuest(tab: GraphLabsSectionId = 'studio', project?: string) {
    if (!(await persist())) return
    const next = new URLSearchParams({ tab })
    if (project) next.set('project', project)
    setParams(next, { replace: true })
  }

  async function openShared(w: SharedWorkflow) {
    if (!(await persist())) return
    setParams(new URLSearchParams({ tab: 'studio', shared: w.id, project: w.projectId, workflow: w.id }), { replace: true })
  }

  async function leaveShared() {
    if (!guestEntry) return
    if (!window.confirm(`Quitter « ${guestEntry.name} » ? ${guestEntry.ownerName} devra vous inviter de nouveau.`)) return
    try {
      await removeCollaborator(guestEntry.projectId, guestEntry.id, user.id)
      refreshShared()
      await exitGuest()
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  async function openWorkspace(studentId: string) {
    if (!(await persist())) return
    setInvisible(true)
    setParams(new URLSearchParams({ tab: 'studio', as: studentId }), { replace: true })
  }

  return (
    <div className="flex-1 flex min-h-0 relative overflow-hidden">
      {/* Left Navigation Sidebar (Trame-inspired structure in Epitaph design system) */}
      <GraphLabsSidebar
        activeSection={activeSection}
        onSelectSection={async (section) => {
          if (supervising && section !== 'studio' && section !== 'galerie') {
            await exitSupervision(section)
            return
          }
          if (guest && section !== 'studio') {
            await exitGuest(section)
            return
          }
          if (activeSection === 'studio') await persist()
          updateUrl({ tab: section })
        }}
        projects={projects}
        selectedProjectId={activeSection === 'galerie' ? galleryFolderFilter : projectId}
        onSelectProject={async (id) => {
          if (activeSection === 'galerie') {
            setGalleryFolderFilter(id)
            return
          }
          if (id && guest) {
            await exitGuest('studio', id)
            return
          }
          if (id) {
            if (!(await persist())) return
            updateUrl({ project: id, workflow: null })
          }
        }}
        shared={shared ?? []}
        activeSharedId={guest ? sharedParam : null}
        onOpenShared={(w) => void openShared(w)}
        onCreateProject={async (folderName) => {
          if (visiting) {
            setError('Les dossiers se créent depuis votre propre espace.')
            return
          }
          await handleCreateProject(folderName)
        }}
        theme={theme}
        toggleTheme={toggleTheme}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        userName={user.displayName}
        userRole={user.role}
        isAuthenticated
        onSignOut={async () => {
          if (!(await persist())) return
          await onSignOut()
        }}
      />

      {/* Right Main Area */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Contextual Top Bar */}
        <header className="relative z-30 h-14 px-3 md:px-5 flex items-center justify-between gap-3 border-b border-stone-200/80 dark:border-white/10 bg-[var(--bg-color)]/85 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen((o) => !o)}
              aria-label="Ouvrir la navigation"
              className="lg:hidden w-8 h-8 rounded-xl flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10"
            >
              <PanelLeft size={16} />
            </button>

            {activeSection === 'studio' ? (
              <>
                <select
                  aria-label="Workflow actif"
                  value={guest ? `shared:${sharedParam}` : workflowId ?? ''}
                  onChange={async (e) => {
                    // Read it now: React puts the controlled value back once the handler yields.
                    const next = e.target.value
                    if (next === MY_WORKFLOWS) return void exitGuest()
                    if (next.startsWith('shared:')) {
                      const entry = shared?.find((w) => `shared:${w.id}` === next)
                      if (entry) void openShared(entry)
                      return
                    }
                    if (!(await persist())) return
                    updateUrl({ project: projectId, workflow: next })
                  }}
                  className="hidden sm:block max-w-44 rounded-xl border border-stone-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.05] px-2.5 py-1.5 text-xs font-medium text-stone-800 dark:text-stone-100 outline-none focus:border-[#C8B5F5]"
                >
                  {guest ? (
                    <option value={MY_WORKFLOWS}>← Mes workflows</option>
                  ) : (
                    <WorkflowOptions grouped={!supervising && Boolean(shared?.length)}>
                      {workflows.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.id === workflowId ? name || w.name : w.name}
                        </option>
                      ))}
                    </WorkflowOptions>
                  )}
                  {!supervising && Boolean(shared?.length) && (
                    <optgroup label="Partagés avec moi">
                      {shared?.map((w) => (
                        <option key={w.id} value={`shared:${w.id}`}>
                          {w.name} · {w.ownerName}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                {!visiting && (<>
                <button
                  type="button"
                  onClick={() => void handleNewWorkflow()}
                  title="Nouveau workflow"
                  aria-label="Nouveau workflow"
                  className="w-7 h-7 rounded-lg bg-[#C8B5F5]/35 dark:bg-[#C8B5F5]/20 border border-[#C8B5F5]/65 text-stone-900 dark:text-[#ece6ff] flex items-center justify-center shrink-0"
                >
                  <Plus size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteWorkflow()}
                  disabled={!graph}
                  title="Supprimer ce workflow"
                  aria-label="Supprimer ce workflow"
                  className="w-7 h-7 rounded-lg border border-stone-200/80 dark:border-white/10 text-stone-500 dark:text-stone-400 hover:text-red-600 hover:border-red-300 hover:bg-red-50 dark:hover:text-red-300 dark:hover:border-red-400/40 dark:hover:bg-red-500/10 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center shrink-0"
                >
                  <Trash2 size={13} />
                </button>
                </>)}
                {graph && (
                  <input
                    aria-label="Nom du workflow"
                    value={name}
                    readOnly={watchOnly || guest}
                    maxLength={120}
                    onChange={(e) => {
                      dirty.current = true
                      setName(e.target.value)
                    }}
                    className="min-w-0 w-36 md:w-56 bg-transparent text-sm font-medium tracking-tight text-stone-800 dark:text-stone-100 rounded-lg px-2 py-1 outline-none hover:bg-stone-100 dark:hover:bg-white/[0.06] focus:bg-stone-100 dark:focus:bg-white/[0.06]"
                  />
                )}
                <SaveBadge state={saveState} />
                <PresenceChips peers={live.peers} />
                {!visiting && graph && projectId && workflowId && (
                  <button
                    type="button"
                    onClick={() => setShareOpen(true)}
                    title="Inviter des membres de vos classes sur ce workflow"
                    className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border border-stone-200/80 dark:border-white/10 text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/[0.06] shrink-0"
                  >
                    <UserRoundPlus size={12} /> Partager
                  </button>
                )}
              </>
            ) : (
              <span className="text-xs font-semibold uppercase tracking-widest text-stone-500 dark:text-stone-400">
                {activeSection === 'dashboard' && 'Dashboard'}
                {activeSection === 'classe' && 'Classe & Galeries'}
                {activeSection === 'galerie' && 'Galerie'}
                {activeSection === 'rendus' && 'Rendus'}
                {activeSection === 'battle' && 'Battle Prompt'}
                {activeSection === 'parametres' && 'Paramètres'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!visiting && (activeSection === 'studio' || activeSection === 'galerie') && (
              <>
                {sources && sources.length === 0 && (
                  <Link
                    to="/espace/parametres"
                    className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-white/[0.06] border border-stone-200 dark:border-white/10 hover:bg-stone-200/70"
                    title="Ajoutez votre clé API KIE pour générer"
                  >
                    <CloudOff size={12} /> Aucune clé API
                  </Link>
                )}
                {sources && sources.length > 0 && activeSource && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-stone-500 dark:text-stone-400">
                    <span className="hidden md:inline">Payer avec</span>
                    <select
                      aria-label="Payer avec"
                      value={sourceId(activeSource)}
                      onChange={(e) => choosePayWith(e.target.value)}
                      className="max-w-32 md:max-w-none rounded-full border border-stone-200 dark:border-white/10 bg-white/80 dark:bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-stone-800 dark:text-stone-100 outline-none"
                    >
                      {sources.map((s) => (
                        <option key={sourceId(s)} value={sourceId(s)}>
                          {s.scope === 'user' ? 'Ma clé' : s.name}
                          {s.remaining === null ? '' : ` · ${formatCredits(s.remaining)} crédits`}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}
            {activeSection === 'studio' && !visiting && (
              <>
                <BlockedControl reason={batchBlockedReason}>
                  <button
                    type="button"
                    disabled={!graph || readyCount === 0}
                    onClick={() => graph && runnable(graph).forEach((n) => void run(n.id))}
                    className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Play size={13} /> Tout générer
                  </button>
                </BlockedControl>
                <button
                  type="button"
                  onClick={() => setChatOpen((o) => !o)}
                  aria-pressed={chatOpen}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium border transition-colors ${
                    chatOpen
                      ? 'bg-[#C8B5F5]/35 dark:bg-[#C8B5F5]/20 border-[#C8B5F5]/80 text-stone-900 dark:text-white'
                      : 'bg-white/80 dark:bg-white/[0.05] border-stone-200/80 dark:border-white/10 text-stone-600 dark:text-stone-300'
                  }`}
                >
                  <MessageSquare size={13} />
                  <span className="hidden sm:inline">Chat IA</span>
                </button>
              </>
            )}
          </div>
        </header>

        {supervising && (
          <SupervisionBanner
            name={supervisedName}
            invisible={invisible}
            onToggleInvisible={() => {
              setWatchNotice(false)
              setInvisible((v) => !v)
            }}
            notice={watchNotice && invisible}
            peers={live.peers}
            onExit={() => void exitSupervision()}
          />
        )}

        {guest && guestEntry && (
          <GuestBanner
            workflow={guestEntry}
            notice={watchNotice && watchOnly}
            peers={live.peers}
            onLeave={() => void leaveShared()}
            onExit={() => void exitGuest()}
          />
        )}

        {shareOpen && projectId && workflowId && (
          <ShareWorkflowDialog
            projectId={projectId}
            workflowId={workflowId}
            workflowName={name || 'ce workflow'}
            onClose={() => setShareOpen(false)}
          />
        )}

        {!visiting && videoPolicy === 'blocked' && (
          <div role="status" className="flex shrink-0 items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-900 dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-200">
            <LockKeyhole size={14} aria-hidden />
            Votre administrateur a bloqué la génération de vidéo.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="relative z-30 flex items-center justify-between gap-3 px-5 py-2 text-xs bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border-b border-red-200 dark:border-red-500/20"
          >
            {error}
            <button type="button" onClick={() => setError(null)} className="font-semibold underline">
              Fermer
            </button>
          </div>
        )}

        {/* Active Section Body */}
        {activeSection === 'dashboard' && (
          <DashboardView
            userName={user.displayName}
            projects={projects}
            media={allMedia}
            classes={classes}
            activeBattleCount={activeBattleCount}
            onNavigate={(s) => updateUrl({ tab: s })}
            onSelectProject={(pid) => updateUrl({ project: pid, workflow: null })}
          />
        )}

        {activeSection === 'classe' && (
          <ClasseView
            classes={classes}
            currentUserId={user.id}
            galleryPublic={galleryPublic}
            onToggleGalleryPublic={async (next) => {
              await handleSaveProfile({ galleryPublic: next })
            }}
            onClassesChange={setClasses}
            onOpenWorkspace={(id) => void openWorkspace(id)}
          />
        )}

        {activeSection === 'studio' && (
          <div className="flex-1 flex min-h-0 relative overflow-hidden">
            <main className="flex-1 min-w-0 relative" aria-label="Canevas AI Studio">
              {graph ? (
                <GraphCanvas
                  graph={graph}
                  catalog={catalog}
                  account={user.id}
                  preferredModels={preferredModels}
                  onOpenSettings={() => updateUrl({ tab: 'parametres' })}
                  onChange={changeGraph}
                  onRun={run}
                  blockedReason={
                    supervising
                      ? 'Les générations se lancent depuis le compte de l’élève.'
                      : guest
                        ? `Les générations se lancent depuis le compte de ${guestEntry?.ownerName ?? 'son auteur'}.`
                        : undefined
                  }
                  videoBlockedReason={visiting ? undefined : videoBlockedReason}
                  media={allMedia}
                  onUploadMedia={
                    visiting
                      ? undefined
                      : async (file) => {
                          if (!projectId) return null
                          const created = await uploadMedia(projectId, file)
                          setAllMedia((list) => [created, ...list])
                          return created
                        }
                  }
                  remoteCursors={live.cursors}
                  onCursorMove={watchOnly ? undefined : live.sendCursor}
                />
              ) : supervising && workflows.length === 0 && projects.length > 0 ? (
                <div className="h-full flex items-center justify-center text-sm text-stone-500" role="status">
                  Aucun workflow dans ce dossier.
                </div>
              ) : supervising && projects.length === 0 && supervisedName ? (
                <div className="h-full flex items-center justify-center text-sm text-stone-500" role="status">
                  {supervisedName} n’a encore aucun projet.
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-stone-500" role="status">
                  <Loader2 size={16} className="animate-spin mr-2" /> Chargement du workflow…
                </div>
              )}
            </main>

            {/* Right-hand integrated AI Chat Sidebar */}
            <AiChatSidebar
              open={chatOpen && !visiting}
              projectId={projectId}
              activePromptContext={activePromptContext}
              onClose={() => setChatOpen(false)}
              onApplyPrompt={handleApplyChatPrompt}
            />
          </div>
        )}

        {activeSection === 'galerie' && supervising && (
          <SupervisedGallery
            name={supervisedName}
            media={allMedia}
            projects={projects}
            projectId={galleryFolderFilter}
          />
        )}

        {activeSection === 'galerie' && !supervising && (
          <>
            <GalerieView
              media={allMedia}
              projects={projects}
              selectedProjectId={galleryFolderFilter}
              galleryPublic={galleryPublic}
              uploading={uploading}
              onSelectProject={setGalleryFolderFilter}
              onUpload={handleUpload}
              onMediaChange={setAllMedia}
              onToggleGlobalPrivacy={async (next) => {
                await handleSaveProfile({ galleryPublic: next })
              }}
            />
            <div className="shrink-0 px-4 pb-4 pt-2">
              <QuickGenerateBar
                catalog={catalog}
                projectId={galleryFolderFilter ?? projects.find((project) => project.id === projectId)?.id ?? projects[0]?.id ?? null}
                billing={activeSource ? { scope: activeSource.scope, scopeId: activeSource.scopeId } : undefined}
                noKey={sources !== null && sources.length === 0}
                jobs={galleryJobs}
              />
            </div>
          </>
        )}

        {activeSection === 'rendus' && (
          <RendusView
            classes={classes}
            projects={projects}
            onGoToClasse={() => updateUrl({ tab: 'classe' })}
          />
        )}

        {activeSection === 'battle' && (
          <BattlePromptView
            classes={classes}
            currentUserId={user.id}
            myMedia={allMedia}
            onGoToClasse={() => updateUrl({ tab: 'classe' })}
            onBattlesCountChange={setActiveBattleCount}
          />
        )}

        {activeSection === 'parametres' && (
          <ParametresView
            catalog={catalog}
            preferences={preferredModels}
            galleryPublic={galleryPublic}
            displayName={user.displayName}
            onSavePreferences={handleSaveProfile}
          />
        )}
      </div>
    </div>
  )
}

function PresenceChips({ peers }: { peers: LivePeer[] }) {
  const visible = peers.filter((p) => !p.invisible)
  if (visible.length === 0) return null
  return (
    <span className="hidden sm:inline-flex items-center gap-1.5 pl-1" aria-label="Personnes présentes">
      {visible.map((p) => (
        <span
          key={p.connId}
          title={`${p.name}${p.role === 'supervisor' ? ' (enseignant)' : ''} est sur ce workflow`}
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-white"
          style={{ background: p.color }}
        >
          {p.name.split(' ')[0]}
        </span>
      ))}
    </span>
  )
}

/** Own workflows, under a heading when shared ones follow in the same select. */
function WorkflowOptions({ grouped, children }: { grouped: boolean; children: React.ReactNode }) {
  return grouped ? <optgroup label="Mes workflows">{children}</optgroup> : <>{children}</>
}

function GuestBanner({
  workflow,
  notice,
  peers,
  onLeave,
  onExit,
}: {
  workflow: SharedWorkflow
  notice: boolean
  peers: LivePeer[]
  onLeave: () => void
  onExit: () => void
}) {
  const ownerHere = peers.some((p) => p.role === 'owner')
  return (
    <div className="relative z-30 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 md:px-5 py-2 text-xs border-b border-[#C8B5F5]/60 bg-[#C8B5F5]/20 dark:bg-[#C8B5F5]/10 text-stone-800 dark:text-stone-100">
      <span className="font-semibold">Workflow de {workflow.ownerName}</span>
      <span className="inline-flex items-center gap-1 rounded-full bg-white/70 dark:bg-white/10 px-2 py-0.5 font-medium">
        {workflow.role === 'editor' ? 'Édition' : 'Lecture seule'}
      </span>
      <span className="text-stone-500 dark:text-stone-400">
        {ownerHere ? 'En ligne sur ce workflow' : 'Hors ligne sur ce workflow'}
      </span>
      {notice && (
        <span className="text-[#5b3fd6] dark:text-[#d9ccff]">
          Lecture seule : demandez l’accès en édition pour modifier les nœuds.
        </span>
      )}
      <span className="flex-1" />
      <button
        type="button"
        onClick={onLeave}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium hover:bg-white/60 dark:hover:bg-white/10"
      >
        Ne plus suivre
      </button>
      <button
        type="button"
        onClick={onExit}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium hover:bg-white/60 dark:hover:bg-white/10"
      >
        <X size={13} /> Mes workflows
      </button>
    </div>
  )
}

function SupervisionBanner({
  name,
  invisible,
  onToggleInvisible,
  notice,
  peers,
  onExit,
}: {
  name: string
  invisible: boolean
  onToggleInvisible: () => void
  notice: boolean
  peers: LivePeer[]
  onExit: () => void
}) {
  const studentHere = peers.some((p) => p.role === 'owner')
  return (
    <div className="relative z-30 flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 md:px-5 py-2 text-xs border-b border-[#C8B5F5]/60 bg-[#C8B5F5]/20 dark:bg-[#C8B5F5]/10 text-stone-800 dark:text-stone-100">
      <span className="font-semibold">Espace de {name || '…'}</span>
      <span className="text-stone-500 dark:text-stone-400">
        {studentHere ? 'En ligne sur ce workflow' : 'Hors ligne sur ce workflow'}
      </span>
      {notice && (
        <span className="text-[#5b3fd6] dark:text-[#d9ccff]">
          Mode invisible : passez en visible pour modifier les nœuds.
        </span>
      )}
      <span className="flex-1" />
      <button
        type="button"
        onClick={onToggleInvisible}
        aria-pressed={!invisible}
        title={
          invisible
            ? 'Vous observez sans apparaître. Passez en visible pour que l’élève voie votre curseur et vos modifications.'
            : 'L’élève voit votre curseur et vos modifications.'
        }
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium border ${
          invisible
            ? 'bg-white/80 dark:bg-white/[0.06] border-stone-300/80 dark:border-white/15'
            : 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 border-transparent'
        }`}
      >
        {invisible ? <EyeOff size={13} /> : <Eye size={13} />}
        {invisible ? 'Invisible' : 'Visible · je peux aider'}
      </button>
      <button
        type="button"
        onClick={onExit}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-medium hover:bg-white/60 dark:hover:bg-white/10"
      >
        <X size={13} /> Quitter
      </button>
    </div>
  )
}

function SupervisedGallery({
  name,
  media,
  projects,
  projectId,
}: {
  name: string
  media: Media[]
  projects: Project[]
  projectId: string | null
}) {
  const items = projectId ? media.filter((m) => m.projectId === projectId) : media
  const folder = projects.find((p) => p.id === projectId)
  return (
    <div className="flex-1 overflow-y-auto p-5 md:p-8">
      <div className="max-w-6xl mx-auto flex flex-col gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
            Bibliothèque de {name || '…'}
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {folder ? `Dossier « ${folder.name} » · ` : ''}
            {items.length} média{items.length > 1 ? 's' : ''}, privés compris
          </p>
        </div>
        {items.length === 0 ? (
          <p className="py-16 text-center text-xs text-stone-400">Aucun média.</p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {items.map((item) => (
              <a
                key={item.id}
                href={mediaUrl(item.id)}
                target="_blank"
                rel="noreferrer"
                className="group relative aspect-square rounded-2xl overflow-hidden border border-stone-200/80 dark:border-white/10 bg-stone-100 dark:bg-stone-900"
              >
                {item.kind === 'video' ? (
                  <video src={mediaUrl(item.id)} muted preload="metadata" className="w-full h-full object-cover" />
                ) : (
                  <img src={mediaUrl(item.id)} alt={item.originalFilename} loading="lazy" className="w-full h-full object-cover" />
                )}
                {item.isPublic === false && (
                  <span className="absolute top-2 left-2 text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-black/60 text-white">
                    Privé
                  </span>
                )}
              </a>
            ))}
          </div>
        )}
      </div>
    </div>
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
