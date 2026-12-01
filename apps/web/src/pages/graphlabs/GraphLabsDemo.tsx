import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, CloudOff, MessageSquare, Sparkles } from 'lucide-react'
import { fetchCatalog, type CatalogModel } from '../../api/studio'
import { useLocalDraft } from '../useLocalDraft'
import { GraphCanvas } from './GraphCanvas'
import { defaultModel, defaultOptions, starterGraph, uid, updateNode, type GraphNode } from './graph'
import { AiChatSidebar } from './views/AiChatSidebar'

const samplePrompt = 'Flacon sculptural minimaliste, lumière matinale douce, studio 85 mm.'

function demoGraph(prompt: string) {
  const graph = starterGraph([])
  const node = graph.nodes[0]
  if (node.type === 'prompt') node.data.text = prompt
  return { ...graph, viewport: { x: 16, y: 8, zoom: 0.75 } }
}

export function GraphLabsDemo({ prompt, themeButton }: { prompt?: string; themeButton: React.ReactNode }) {
  const [catalog, setCatalog] = useState<CatalogModel[]>([])
  const { value: draft, setValue: setDraft, saveFailed } = useLocalDraft('epitaph.graphlabs.demo.v1', demoGraph(samplePrompt))
  const [example, setExample] = useState(() => (prompt ? demoGraph(prompt) : null))
  const [chatOpen, setChatOpen] = useState(true)
  const graph = example ?? draft
  const setGraph = example ? setExample : setDraft

  useEffect(() => {
    let active = true
    fetchCatalog()
      .then(({ models }) => {
        if (active) setCatalog(models.map((model) => ({ ...model, available: false })))
      })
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
      setGraph(
        updateNode(canvasGraph, promptNode.id, (n) => (n.type === 'prompt' ? { ...n, data: { text } } : n)),
      )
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

  return (
    <>
      <header className="gl-demo-header">
        <div className="flex items-center flex-wrap gap-3">
          <Link to="/apps/graphlabs" className="inline-flex items-center gap-2 text-sm">
            <ArrowLeft size={16} /> Présentation
          </Link>
          <h1 className="gl-demo-title">
            <Sparkles size={16} /> GraphLabs
          </h1>
          <span className="text-sm">Démo locale</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setChatOpen((o) => !o)}
            className="btn-secondary px-3 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5"
          >
            <MessageSquare size={13} /> Chat IA
          </button>
          {themeButton}
          <Link to="/apps/graphlabs/studio" className="btn-primary px-4 py-2 rounded-full text-sm font-medium">
            Mes projets
          </Link>
        </div>
      </header>
      <p role="status" className="gl-demo-status">
        <CloudOff size={16} /> Génération IA désactivée dans la démo.
        {example
          ? ' Les modifications de cet exemple sont temporaires.'
          : saveFailed
            ? ' Sauvegarde locale indisponible.'
            : ' Le workflow est conservé dans ce navigateur.'}
      </p>
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        <main className="flex-1 min-w-0 relative" aria-label="Canevas du workflow de démonstration">
          <GraphCanvas graph={canvasGraph} catalog={catalog} onChange={setGraph} onRun={() => {}} />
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
    </>
  )
}
