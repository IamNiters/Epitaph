import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import {
  Film,
  Hand,
  Image as ImageIcon,
  ImagePlus,
  Inbox,
  Maximize,
  Minus,
  MousePointer2,
  Plus,
  Scissors,
  Type,
  Wand2,
} from 'lucide-react'
import type { CatalogModel, Media } from '../../api/studio'
import {
  NODE_WIDTH,
  PORT_COLORS,
  bezier,
  canConnect,
  connect,
  defaultModel,
  defaultOptions,
  inputPorts,
  nextLabel,
  outputPorts,
  portPosition,
  pruneEdges,
  removeNode,
  uid,
  type Graph,
  type GraphNode,
  type Point,
} from './graph'
import { NodeCard, type PortGrab } from './nodes'

type Tool = 'select' | 'hand' | 'cut'

interface GraphCanvasProps {
  graph: Graph
  catalog: CatalogModel[]
  preferredModels?: { image: string; video: string; upscale: string }
  onOpenSettings?: () => void
  onChange: (graph: Graph) => void
  onRun: (nodeId: string) => void
  /** Disables generation with this explanation (demo). */
  blockedReason?: string
  /** The user's media and an upload handler, for IMAGE nodes. */
  media?: Media[]
  onUploadImage?: (file: File) => Promise<Media | null>
}

type Drag =
  | { kind: 'pan'; start: Point; origin: Point }
  | { kind: 'node'; nodeId: string; start: Point; origin: Point }
  | { kind: 'wire'; grab: PortGrab; from: Point; cursor: Point }

const ADDABLE = [
  { key: 'prompt', label: 'Texte (prompt)', icon: Type },
  { key: 'media', label: 'Image (galerie ou import)', icon: ImagePlus },
  { key: 'image', label: 'Génération d’image', icon: ImageIcon },
  { key: 'video', label: 'Génération vidéo', icon: Film },
  { key: 'upscale', label: 'Agrandissement', icon: Wand2 },
  { key: 'output', label: 'Sorties', icon: Inbox },
] as const

/** How many images a generator's image input accepts. */
function maxImagesOf(graph: Graph, catalog: CatalogModel[], nodeId: string): number {
  const node = graph.nodes.find((n) => n.id === nodeId)
  if (node?.type !== 'generate') return 1
  return catalog.find((m) => m.id === node.data.model)?.imageInputs.max ?? 1
}

const MIN_ZOOM = 0.35
const MAX_ZOOM = 1.8

export function GraphCanvas({
  graph,
  catalog,
  preferredModels,
  onOpenSettings,
  onChange,
  onRun,
  blockedReason,
  media,
  onUploadImage,
}: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const graphRef = useRef(graph)
  graphRef.current = graph
  const [tool, setTool] = useState<Tool>('select')
  const [selectedNode, setSelectedNode] = useState<string | null>(null)
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const { viewport } = graph

  const toGraph = useCallback((clientX: number, clientY: number): Point => {
    const rect = containerRef.current?.getBoundingClientRect()
    const v = graphRef.current.viewport
    return {
      x: (clientX - (rect?.left ?? 0) - v.x) / v.zoom,
      y: (clientY - (rect?.top ?? 0) - v.y) / v.zoom,
    }
  }, [])

  // --- Pointer drags (window listeners so drags survive leaving the canvas) -----

  useEffect(() => {
    if (!drag) return
    const move = (e: PointerEvent) => {
      const g = graphRef.current
      if (drag.kind === 'pan') {
        onChange({
          ...g,
          viewport: {
            ...g.viewport,
            x: drag.origin.x + (e.clientX - drag.start.x),
            y: drag.origin.y + (e.clientY - drag.start.y),
          },
        })
      } else if (drag.kind === 'node') {
        const dx = (e.clientX - drag.start.x) / g.viewport.zoom
        const dy = (e.clientY - drag.start.y) / g.viewport.zoom
        onChange({
          ...g,
          nodes: g.nodes.map((n) =>
            n.id === drag.nodeId
              ? { ...n, position: { x: Math.round(drag.origin.x + dx), y: Math.round(drag.origin.y + dy) } }
              : n,
          ),
        })
      } else {
        setDrag({ ...drag, cursor: toGraph(e.clientX, e.clientY) })
      }
    }
    const up = (e: PointerEvent) => {
      if (drag.kind === 'wire') {
        const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-port-node]')
        const target = el && {
          nodeId: el.dataset.portNode!,
          handle: el.dataset.portHandle!,
          side: el.dataset.portSide as 'in' | 'out',
        }
        if (target && target.side !== drag.grab.side) {
          const [source, dest] = drag.grab.side === 'out' ? [drag.grab, target] : [target, drag.grab]
          const g = graphRef.current
          if (canConnect(g, catalog, source, dest)) {
            onChange(
              connect(
                g,
                {
                  source: source.nodeId,
                  sourceHandle: source.handle,
                  target: dest.nodeId,
                  targetHandle: dest.handle,
                },
                maxImagesOf(g, catalog, dest.nodeId),
              ),
            )
          }
        }
      }
      setDrag(null)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [drag, catalog, onChange, toGraph])

  // --- Keyboard shortcuts -----------------------------------------------------

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el.closest('input, textarea, select, [contenteditable="true"]')) return
      if (e.key === 'Delete' || e.key === 'Backspace') {
        const g = graphRef.current
        if (selectedNode) {
          onChange(removeNode(g, selectedNode))
          setSelectedNode(null)
        } else if (selectedEdge) {
          onChange({ ...g, edges: g.edges.filter((x) => x.id !== selectedEdge) })
          setSelectedEdge(null)
        }
      } else if (e.key === 'v' || e.key === 'V') setTool('select')
      else if (e.key === 'h' || e.key === 'H') setTool('hand')
      else if (e.key === 'c' || e.key === 'C') setTool('cut')
      else if (e.key === 'Escape') {
        setSelectedNode(null)
        setSelectedEdge(null)
        setMenuOpen(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedNode, selectedEdge, onChange])

  // --- Zoom ---------------------------------------------------------------------

  const zoomAt = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const g = graphRef.current
      const rect = containerRef.current?.getBoundingClientRect()
      const cx = clientX ?? (rect ? rect.left + rect.width / 2 : 0)
      const cy = clientY ?? (rect ? rect.top + rect.height / 2 : 0)
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, g.viewport.zoom * factor))
      const anchor = toGraph(cx, cy)
      const left = rect?.left ?? 0
      const top = rect?.top ?? 0
      onChange({
        ...g,
        viewport: { zoom, x: cx - left - anchor.x * zoom, y: cy - top - anchor.y * zoom },
      })
    },
    [onChange, toGraph],
  )

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        zoomAt(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX, e.clientY)
      } else {
        const g = graphRef.current
        onChange({ ...g, viewport: { ...g.viewport, x: g.viewport.x - e.deltaX } })
      }
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAt, onChange])

  const fitView = useCallback(() => {
    const g = graphRef.current
    const rect = containerRef.current?.getBoundingClientRect()
    if (!rect || g.nodes.length === 0) {
      onChange({ ...g, viewport: { x: 0, y: 0, zoom: 1 } })
      return
    }
    const minX = Math.min(...g.nodes.map((n) => n.position.x))
    const minY = Math.min(...g.nodes.map((n) => n.position.y))
    const maxX = Math.max(...g.nodes.map((n) => n.position.x + NODE_WIDTH))
    const maxY = Math.max(...g.nodes.map((n) => n.position.y + 360))
    const pad = 80
    const zoom = Math.min(
      MAX_ZOOM,
      Math.max(MIN_ZOOM, Math.min(rect.width / (maxX - minX + pad * 2), rect.height / (maxY - minY + pad * 2))),
    )
    onChange({
      ...g,
      viewport: {
        zoom,
        x: (rect.width - (maxX - minX) * zoom) / 2 - minX * zoom,
        y: (rect.height - (maxY - minY) * zoom) / 2 - minY * zoom,
      },
    })
  }, [onChange])

  // --- Adding nodes -------------------------------------------------------------

  function addNode(key: (typeof ADDABLE)[number]['key']) {
    const g = graphRef.current
    const rect = containerRef.current?.getBoundingClientRect()
    const center = rect ? toGraph(rect.left + rect.width / 2, rect.top + rect.height / 2) : { x: 200, y: 200 }
    const position = {
      x: Math.round(center.x - NODE_WIDTH / 2 + (g.nodes.length % 4) * 24),
      y: Math.round(center.y - 120 + (g.nodes.length % 4) * 24),
    }
    const [label, nodeCounters] = nextLabel(g, key)
    let node: GraphNode
    if (key === 'prompt') {
      node = { id: uid('prompt'), type: 'prompt', label, position, data: { text: '' } }
    } else if (key === 'media') {
      node = { id: uid('img'), type: 'image', label, position, data: {} }
    } else if (key === 'output') {
      node = { id: uid('out'), type: 'output', label, position, data: {} }
    } else {
      const preferredId = preferredModels?.[key]
      const model =
        (preferredId ? catalog.find((m) => m.id === preferredId && m.kind === key) : undefined) ??
        defaultModel(catalog, key)
      node = {
        id: uid('gen'),
        type: 'generate',
        label,
        position,
        data: { kind: key, model: model?.id ?? '', options: defaultOptions(model) },
      }
    }
    onChange({ ...g, nodes: [...g.nodes, node], nodeCounters })
    setSelectedNode(node.id)
    setMenuOpen(false)
  }

  // --- Derived rendering data -----------------------------------------------------

  const nodeById = useMemo(() => new Map(graph.nodes.map((n) => [n.id, n])), [graph.nodes])

  const wires = graph.edges.flatMap((edge) => {
    const s = nodeById.get(edge.source)
    const t = nodeById.get(edge.target)
    if (!s || !t) return []
    const outs = outputPorts(s)
    const ins = inputPorts(t, catalog)
    const oi = outs.findIndex((p) => p.id === edge.sourceHandle)
    const ii = ins.findIndex((p) => p.id === edge.targetHandle)
    if (oi < 0 || ii < 0) return []
    const a = portPosition(s, oi, 'out')
    const b = portPosition(t, ii, 'in')
    const running = s.type === 'generate' && (s.data.status === 'running' || s.data.status === 'queued')
    const targetRunning = t.type === 'generate' && (t.data.status === 'running' || t.data.status === 'queued')
    return [
      {
        edge,
        path: bezier(a, b),
        a,
        b,
        from: PORT_COLORS[outs[oi].type],
        to: PORT_COLORS[ins[ii].type === outs[oi].type ? ins[ii].type : outs[oi].type],
        flowing: running || targetRunning,
      },
    ]
  })

  const connectable = useMemo(() => {
    const set = new Set<string>()
    if (drag?.kind !== 'wire') return set
    for (const n of graph.nodes) {
      const ports = drag.grab.side === 'out' ? inputPorts(n, catalog) : outputPorts(n)
      for (const p of ports) {
        const other = { nodeId: n.id, handle: p.id }
        const ok =
          drag.grab.side === 'out'
            ? canConnect(graph, catalog, drag.grab, other)
            : canConnect(graph, catalog, other, drag.grab)
        if (ok) set.add(`${n.id}:${p.id}`)
      }
    }
    return set
  }, [drag, graph, catalog])

  function startWire(e: ReactPointerEvent, grab: PortGrab) {
    const node = nodeById.get(grab.nodeId)
    if (!node) return
    // Dragging from a connected input detaches its wire and re-grabs it from the source.
    if (grab.side === 'in') {
      const existing = graph.edges.find((x) => x.target === grab.nodeId && x.targetHandle === grab.handle)
      if (existing && node.type !== 'output') {
        const source = nodeById.get(existing.source)
        if (source) {
          const idx = outputPorts(source).findIndex((p) => p.id === existing.sourceHandle)
          onChange({ ...graph, edges: graph.edges.filter((x) => x.id !== existing.id) })
          setDrag({
            kind: 'wire',
            grab: { nodeId: source.id, handle: existing.sourceHandle, side: 'out' },
            from: portPosition(source, Math.max(idx, 0), 'out'),
            cursor: toGraph(e.clientX, e.clientY),
          })
          return
        }
      }
    }
    const ports = grab.side === 'out' ? outputPorts(node) : inputPorts(node, catalog)
    const idx = Math.max(ports.findIndex((p) => p.id === grab.handle), 0)
    setDrag({
      kind: 'wire',
      grab,
      from: portPosition(node, idx, grab.side),
      cursor: toGraph(e.clientX, e.clientY),
    })
  }

  const cursor =
    drag?.kind === 'pan' ? 'grabbing' : tool === 'hand' ? 'grab' : tool === 'cut' ? 'crosshair' : 'default'

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden bg-[var(--ep-canvas,#F9F8F6)] touch-none"
      style={{
        cursor,
        backgroundImage: 'radial-gradient(rgba(148, 134, 185, 0.30) 1px, transparent 1px)',
        backgroundSize: `${20 * viewport.zoom}px ${20 * viewport.zoom}px`,
        backgroundPosition: `${viewport.x}px ${viewport.y}px`,
      }}
      onPointerDown={(e) => {
        if (e.button !== 0 && e.button !== 1) return
        setSelectedNode(null)
        setSelectedEdge(null)
        setMenuOpen(false)
        setDrag({ kind: 'pan', start: { x: e.clientX, y: e.clientY }, origin: { x: viewport.x, y: viewport.y } })
      }}
    >
      {/* Transformed graph layer */}
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})` }}
      >
        <svg className="absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden="true">
          <defs>
            {wires.map((w) => (
              <linearGradient
                key={w.edge.id}
                id={`gl-grad-${w.edge.id}`}
                gradientUnits="userSpaceOnUse"
                x1={w.a.x}
                y1={w.a.y}
                x2={w.b.x}
                y2={w.b.y}
              >
                <stop offset="0%" stopColor={w.from} />
                <stop offset="100%" stopColor={w.to} />
              </linearGradient>
            ))}
          </defs>
          {wires.map((w) => {
            const selected = selectedEdge === w.edge.id
            return (
              <g key={w.edge.id}>
                <path d={w.path} fill="none" stroke={`url(#gl-grad-${w.edge.id})`} strokeWidth={selected ? 7 : 5} strokeLinecap="round" opacity={selected ? 0.4 : w.flowing ? 0.32 : 0.14} />
                <path d={w.path} fill="none" stroke={`url(#gl-grad-${w.edge.id})`} strokeWidth={2.4} strokeLinecap="round" />
                {w.flowing && (
                  <path d={w.path} fill="none" stroke="#ffffff" strokeOpacity={0.85} strokeWidth={2} strokeLinecap="round" className="gl-wire-flow" />
                )}
                {/* Wide invisible hit area to select or cut the wire */}
                <path
                  d={w.path}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={16}
                  style={{ pointerEvents: 'stroke', cursor: tool === 'cut' ? 'crosshair' : 'pointer' }}
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    if (tool === 'cut') {
                      onChange({ ...graph, edges: graph.edges.filter((x) => x.id !== w.edge.id) })
                    } else {
                      setSelectedEdge(w.edge.id)
                      setSelectedNode(null)
                    }
                  }}
                >
                  <title>{tool === 'cut' ? 'Couper ce câble' : 'Sélectionner (Suppr pour retirer)'}</title>
                </path>
              </g>
            )
          })}
          {drag?.kind === 'wire' && (
            <path
              d={drag.grab.side === 'out' ? bezier(drag.from, drag.cursor) : bezier(drag.cursor, drag.from)}
              fill="none"
              stroke="#C8B5F5"
              strokeWidth={2.4}
              strokeDasharray="6 6"
              strokeLinecap="round"
            />
          )}
        </svg>

        {graph.nodes.map((node) => (
          <NodeCard
            key={node.id}
            node={node}
            graph={graph}
            catalog={catalog}
            selected={selectedNode === node.id}
            connectableHandles={connectable}
            onSelect={() => {
              setSelectedNode(node.id)
              setSelectedEdge(null)
            }}
            onDragStart={(e) => {
              if (tool === 'hand') {
                setDrag({ kind: 'pan', start: { x: e.clientX, y: e.clientY }, origin: { x: viewport.x, y: viewport.y } })
              } else {
                setDrag({ kind: 'node', nodeId: node.id, start: { x: e.clientX, y: e.clientY }, origin: node.position })
              }
            }}
            onPortDown={startWire}
            onChange={(next) =>
              onChange(pruneEdges({ ...graph, nodes: graph.nodes.map((n) => (n.id === next.id ? next : n)) }, catalog))
            }
            onRun={() => onRun(node.id)}
            onOpenSettings={onOpenSettings}
            blockedReason={blockedReason}
            media={media}
            onUploadImage={onUploadImage}
            onDelete={() => {
              onChange(removeNode(graph, node.id))
              setSelectedNode(null)
            }}
          />
        ))}
      </div>

      {graph.nodes.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <p className="mat-surface rounded-2xl px-5 py-4 text-sm text-stone-500 dark:text-stone-400 max-w-sm text-center">
            Canevas vide. Ajoutez un nœud avec le bouton <strong>+</strong> à gauche.
          </p>
        </div>
      )}

      {/* Floating toolbar (same pattern as the landing GraphLabs canvas) */}
      <div
        role="toolbar"
        aria-label="Outils du canevas"
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute left-3.5 top-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-1 p-1.5 rounded-2xl glass-panel border border-white/90 dark:border-white/10 shadow-xl"
      >
        <div className="relative">
          <button
            type="button"
            title="Ajouter un nœud"
            aria-label="Ajouter un nœud"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
            className="w-8 h-8 rounded-xl bg-[#C8B5F5]/40 dark:bg-[#C8B5F5]/25 border border-[#C8B5F5]/70 text-stone-900 dark:text-[#ece6ff] flex items-center justify-center hover:scale-105 transition-transform"
          >
            <Plus size={15} strokeWidth={2.4} />
          </button>
          {menuOpen && (
            <div role="menu" className="absolute left-11 top-0 w-52 glass-panel rounded-2xl p-1.5 border border-white/90 dark:border-white/10 shadow-xl flex flex-col">
              {ADDABLE.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  role="menuitem"
                  type="button"
                  onClick={() => addNode(key)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 text-left"
                >
                  <Icon size={14} className="text-stone-500" />
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        <span className="w-4 h-px bg-stone-200 dark:bg-white/10 my-0.5" />
        {(
          [
            { id: 'select', icon: MousePointer2, label: 'Sélection (V)' },
            { id: 'hand', icon: Hand, label: 'Déplacer (H)' },
            { id: 'cut', icon: Scissors, label: 'Couper un câble (C)' },
          ] as const
        ).map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={tool === id}
            onClick={() => setTool(id)}
            className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${
              tool === id
                ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 shadow-xs'
                : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-white/10'
            }`}
          >
            <Icon size={14} />
          </button>
        ))}
        <span className="w-4 h-px bg-stone-200 dark:bg-white/10 my-0.5" />
        <button type="button" title="Zoom avant" aria-label="Zoom avant" onClick={() => zoomAt(1.2)} className="w-8 h-8 rounded-xl flex items-center justify-center text-stone-500 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10">
          <Plus size={14} />
        </button>
        <button type="button" title="Zoom arrière" aria-label="Zoom arrière" onClick={() => zoomAt(1 / 1.2)} className="w-8 h-8 rounded-xl flex items-center justify-center text-stone-500 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10">
          <Minus size={14} />
        </button>
        <button type="button" title="Tout afficher" aria-label="Tout afficher" onClick={fitView} className="w-8 h-8 rounded-xl flex items-center justify-center text-stone-500 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10">
          <Maximize size={14} />
        </button>
      </div>

      {/* Legend + zoom level */}
      <div className="absolute right-3.5 bottom-3.5 z-20 flex items-center gap-3 px-3 py-1.5 rounded-full glass-panel border border-white/90 dark:border-white/10 text-[10px] font-semibold text-stone-500 dark:text-stone-400 pointer-events-none">
        {(['prompt', 'image', 'video'] as const).map((t) => (
          <span key={t} className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: PORT_COLORS[t] }} />
            {t === 'prompt' ? 'Prompt' : t === 'image' ? 'Image' : 'Vidéo'}
          </span>
        ))}
        <span className="pl-2 border-l border-stone-200 dark:border-white/10">{Math.round(viewport.zoom * 100)} %</span>
      </div>
    </div>
  )
}
