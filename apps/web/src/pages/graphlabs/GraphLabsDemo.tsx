// Public demo of GraphLabs for visitors without an account: the same layout
// as the real studio (sidebar, AI Studio canvas, prompt assistant), with the
// workflow kept in this browser and every account feature behind sign-in.
// Signed-in users never see it (GraphLabsStudio redirects them).

import { useEffect, useState } from 'react'
import {
  CloudOff,
  GraduationCap,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  MessageSquare,
  PanelLeft,
  Play,
  Send,
  Settings,
  Swords,
} from 'lucide-react'
import { fetchCatalog, type CatalogModel, type Project } from '../../api/studio'
import { useLocalDraft } from '../useLocalDraft'
import { GraphCanvas } from './GraphCanvas'
import { defaultModel, defaultOptions, starterGraph, uid, updateNode, type GraphNode } from './graph'
import { AiChatSidebar } from './views/AiChatSidebar'
import { GraphLabsSidebar, type GraphLabsSectionId } from './views/GraphLabsSidebar'

const samplePrompt = 'Flacon sculptural minimaliste, lumière matinale douce, studio 85 mm.'

const DEMO_PROJECT: Project = {
  id: 'demo',
  ownerId: '',
  name: 'Projet de démonstration',
  description: '',
  mediaCount: 0,
  createdAt: new Date(0).toISOString(),
  updatedAt: new Date(0).toISOString(),
}

/** What each account-only section offers, shown instead of its content. */
const LOCKED: Record<Exclude<GraphLabsSectionId, 'studio'>, { title: string; icon: typeof Lock; text: string }> = {
  dashboard: {
    title: 'Tableau de bord',
    icon: LayoutDashboard,
    text: 'Vos projets, vos dernières créations, vos classes et les duels en cours, réunis au même endroit.',
  },
  classe: {
    title: 'Classe',
    icon: GraduationCap,
    text: 'Rejoignez une classe avec le code de votre intervenant·e et découvrez les galeries que vos camarades choisissent de partager.',
  },
  galerie: {
    title: 'Galerie',
    icon: ImageIcon,
    text: 'Toutes vos images et vidéos générées ou importées, rangées par dossier. Elles restent privées tant que vous ne les partagez pas.',
  },
  rendus: {
    title: 'Rendus',
    icon: Send,
    text: 'Rendez un projet pour un devoir de votre classe et retrouvez la note et le commentaire de votre intervenant·e.',
  },
  battle: {
    title: 'Battle Prompt',
    icon: Swords,
    text: 'Duels en classe : retrouver le prompt d’une image ou relever un brief, puis voter pour la meilleure proposition.',
  },
  parametres: {
    title: 'Paramètres',
    icon: Settings,
    text: 'Votre clé API KIE (vos crédits), vos modèles par défaut et la confidentialité de votre galerie.',
  },
}

function demoGraph(prompt: string) {
  const graph = starterGraph([])
  const node = graph.nodes[0]
  if (node.type === 'prompt') node.data.text = prompt
  return { ...graph, viewport: { x: 16, y: 8, zoom: 0.75 } }
}

export function GraphLabsDemo({
  prompt,
  theme,
  toggleTheme,
  onSignIn,
  onSignUp,
}: {
  prompt?: string
  theme: string
  toggleTheme?: () => void
  onSignIn: () => void
  onSignUp: () => void
}) {
  const [catalog, setCatalog] = useState<CatalogModel[]>([])
  const { value: draft, setValue: setDraft, saveFailed } = useLocalDraft('epitaph.graphlabs.demo.v1', demoGraph(samplePrompt))
  const [example, setExample] = useState(() => (prompt ? demoGraph(prompt) : null))
  const [section, setSection] = useState<GraphLabsSectionId>('studio')
  const [chatOpen, setChatOpen] = useState(true)
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const graph = example ?? draft
  const setGraph = example ? setExample : setDraft

  useEffect(() => {
    let active = true
    fetchCatalog()
      .then(({ models }) => active && setCatalog(models))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const canvasGraph = {
    ...graph,
    nodes: graph.nodes.map((node) => {
      if (node.type !== 'generate' || node.data.model) return node
      const model = defaultModel(catalog, node.data.kind)
      return model ? { ...node, data: { ...node.data, model: model.id, options: defaultOptions(model) } } : node
    }),
  }

  const promptNode = canvasGraph.nodes.find((n) => n.type === 'prompt')
  const activePrompt = promptNode && promptNode.type === 'prompt' ? promptNode.data.text : ''

  function applyPrompt(text: string) {
    if (promptNode) {
      setGraph(updateNode(canvasGraph, promptNode.id, (n) => (n.type === 'prompt' ? { ...n, data: { text } } : n)))
    } else {
      const nextNode: GraphNode = {
        id: uid('prompt'),
        type: 'prompt',
        label: 'TEXT #1',
        position: { x: 120, y: 120 },
        data: { text },
      }
      setGraph({ ...canvasGraph, nodes: [...canvasGraph.nodes, nextNode] })
    }
  }

  const locked = section === 'studio' ? null : LOCKED[section]

  return (
    <div className="flex-1 flex min-h-0">
      <GraphLabsSidebar
        activeSection={section}
        onSelectSection={(s) => {
          setSection(s)
          setMobileOpen(false)
        }}
        projects={[DEMO_PROJECT]}
        selectedProjectId="demo"
        onSelectProject={() => setSection('studio')}
        onCreateProject={async () => onSignUp()}
        theme={theme}
        toggleTheme={toggleTheme}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        userName="Visiteur"
        userRole="Mode démo"
        isAuthenticated={false}
        onOpenAuth={onSignIn}
      />

      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        <header className="relative z-30 h-14 px-3 md:px-5 flex items-center justify-between gap-3 border-b border-stone-200/80 dark:border-white/10 bg-[var(--bg-color)]/85 backdrop-blur-md shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              aria-label="Ouvrir la navigation"
              className="lg:hidden w-8 h-8 rounded-xl flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10"
            >
              <PanelLeft size={16} />
            </button>
            <span className="text-sm font-semibold tracking-tight text-stone-900 dark:text-stone-100 truncate">
              {locked ? locked.title : 'Workflow de démonstration'}
            </span>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium text-stone-600 dark:text-stone-300 bg-stone-100 dark:bg-white/[0.06] border border-stone-200 dark:border-white/10">
              <CloudOff size={12} /> Démo · génération désactivée
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {section === 'studio' && (
              <>
                <button
                  type="button"
                  disabled
                  title="Créez un compte et ajoutez votre clé KIE pour générer"
                  className="btn-primary hidden md:inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium opacity-45 cursor-not-allowed"
                >
                  <Play size={13} /> Tout générer
                </button>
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
            <button type="button" onClick={onSignUp} className="btn-primary px-4 py-2 rounded-full text-xs font-medium">
              Créer mon compte
            </button>
          </div>
        </header>

        {section === 'studio' && (
          <p role="status" className="px-5 py-2 text-xs text-stone-600 dark:text-stone-300 bg-[#C8B5F5]/15 border-b border-[#C8B5F5]/30">
            Démonstration : construisez un workflow librement.{' '}
            {example
              ? 'Les modifications de cet exemple sont temporaires.'
              : saveFailed
                ? 'Sauvegarde locale indisponible.'
                : 'Il est conservé dans ce navigateur.'}{' '}
            Pour générer, créez un compte et ajoutez votre clé API KIE.
          </p>
        )}

        {locked ? (
          <div className="flex-1 overflow-y-auto flex items-center justify-center p-6">
            <div className="max-w-md text-center flex flex-col items-center gap-4">
              <span className="w-12 h-12 rounded-2xl bg-[#C8B5F5]/35 dark:bg-[#C8B5F5]/20 border border-[#C8B5F5]/60 flex items-center justify-center text-stone-900 dark:text-white">
                <locked.icon size={20} />
              </span>
              <h2 className="text-2xl font-semibold tracking-tight">{locked.title}</h2>
              <p className="text-sm text-stone-600 dark:text-stone-400">{locked.text}</p>
              <p className="inline-flex items-center gap-1.5 text-xs text-stone-500">
                <Lock size={12} /> Disponible avec un compte EPITAPH, gratuit.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <button type="button" onClick={onSignUp} className="btn-primary px-5 py-2.5 rounded-full text-sm font-medium">
                  Créer mon compte
                </button>
                <button type="button" onClick={onSignIn} className="btn-secondary dark:text-stone-900 px-5 py-2.5 rounded-full text-sm font-medium">
                  Se connecter
                </button>
                <button type="button" onClick={() => setSection('studio')} className="px-4 py-2.5 rounded-full text-sm text-stone-600 dark:text-stone-300 underline underline-offset-2">
                  Revenir au canevas
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex min-h-0 relative overflow-hidden">
            <main className="flex-1 min-w-0 relative" aria-label="Canevas du workflow de démonstration">
              <GraphCanvas
                graph={canvasGraph}
                catalog={catalog}
                onChange={setGraph}
                onRun={() => {}}
                blockedReason="Démo : créez un compte et ajoutez votre clé KIE pour générer."
              />
            </main>
            <AiChatSidebar
              open={chatOpen}
              projectId={null}
              activePromptContext={activePrompt}
              demoMode
              onClose={() => setChatOpen(false)}
              onApplyPrompt={applyPrompt}
            />
          </div>
        )}
      </div>
    </div>
  )
}
