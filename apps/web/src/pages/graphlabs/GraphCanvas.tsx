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
import { fetchGeneration, type CatalogModel, type Media } from '../../api/studio'
import {
  NODE_WIDTH,
  PORT_COLORS,
  bezier,
  canConnect,
  carryOptions,
  connect,
  defaultModel,
  defaultOptions,
  generationsOf,
  inputPorts,
  nextLabel,
  nodeWidth,
  outputPorts,
  portPosition,
  reconcileEdges,
  referenceVariantOf,
  removeNode,
  uid,
  type Graph,
  type GraphNode,
  type Point,
} from './graph'
import { NodeCard, type PortGrab } from './nodes'
import type { VRLDocument } from '../../vrl/core'
import { referenceMedia, vrlPrompt } from '../../vrl/prompt'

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
  videoBlockedReason?: string
  /** The user's media and an upload handler for media nodes. */
  media?: Media[]
  onUploadMedia?: (file: File) => Promise<Media | null>
  account?: string
  /** Other people's pointers in the workflow (graph coordinates). */
  remoteCursors?: { connId: string; x: number; y: number; name: string; color: string }[]
  /** Reports the local pointer in graph coordinates (`null` when it leaves). */
  onCursorMove?: (point: Point | null) => void
}

type Drag =
  | { kind: 'pan'; start: Point; origin: Point }
  | { kind: 'node'; nodeId: string; start: Point; origin: Point }
  | { kind: 'wire'; grab: PortGrab; from: Point; cursor: Point }

const ADDABLE = [
  { key: 'prompt', label: 'Texte (prompt)', icon: Type, hint: 'Décrire l’image ou la vidéo' },
  { key: 'media', label: 'Image (galerie ou import)', icon: ImagePlus, hint: 'Une de vos images comme référence' },
  { key: 'videoMedia', label: 'Vidéo (galerie ou import)', icon: Film, hint: 'Une vidéo de référence' },
  { key: 'image', label: 'Génération d’image', icon: ImageIcon, hint: 'Créer ou retoucher une image' },
  { key: 'video', label: 'Génération vidéo', icon: Film, hint: 'Depuis un texte ou des images' },
  { key: 'upscale', label: 'Agrandissement', icon: Wand2, hint: 'Augmenter la résolution' },
  { key: 'output', label: 'Sorties', icon: Inbox, hint: 'Rassembler les résultats' },
] as const

type AddableKey = (typeof ADDABLE)[number]['key']

function inputCapacity(graph: Graph, catalog: CatalogModel[], nodeId: string, handle: string): number {
  const node = graph.nodes.find((n) => n.id === nodeId)
  return node ? inputPorts(node, catalog).find((port) => port.id === handle)?.max ?? 1 : 1
}

const MIN_ZOOM = 0.35
const MAX_ZOOM = 1.8

/** Dashed wires kept from before a model change. */
const DORMANT_COLOR = '#E8A15A'

export function GraphCanvas({
  graph,
  catalog,
  preferredModels,
  onOpenSettings,
  onChange,
  onRun,
  blockedReason,
  videoBlockedReason,
  media,
  onUploadMedia,
  account,
  remoteCursors,
  onCursorMove,
}: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const graphRef = useRef(graph)
  graphRef.current = graph
  const [tool, setTool] = useState<Tool>('select')
  const [selectedNode, setSelectedNode] = useState<string | null>(null)
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  // Wire dropped on empty canvas: offer compatible nodes to create there.
  const [connectMenu, setConnectMenu] = useState<{
    grab: PortGrab
    from: Point
    at: Point
    screen: { x: number; y: number }
  } | null>(null)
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
        const hit = document.elementFromPoint(e.clientX, e.clientY)
        const el = hit?.closest<HTMLElement>('[data-port-node]')
        const target = el && {
          nodeId: el.dataset.portNode!,
          handle: el.dataset.portHandle!,
          side: el.dataset.portSide as 'in' | 'out',
        }
        const canvas = containerRef.current
        if (!target && hit && canvas?.contains(hit) && !hit.closest('[data-node-id], button, [role="menu"]')) {
          const rect = canvas.getBoundingClientRect()
          setConnectMenu({
            grab: drag.grab,
            from: drag.from,
            at: toGraph(e.clientX, e.clientY),
            screen: { x: e.clientX - rect.left, y: e.clientY - rect.top },
          })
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
                inputCapacity(g, catalog, dest.nodeId, dest.handle),
              ),
            )
          }
        }
      }
      setDrag(null)
    }
    const cancel = () => setDrag(null)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
    }
  }, [drag, catalog, onChange, toGraph])

  // --- Keyboard shortcuts -----------------------------------------------------

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (el.closest('dialog, input, textarea, select, [contenteditable="true"]')) return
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
        setConnectMenu(null)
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
      if (e.target instanceof Element && e.target.closest('dialog')) return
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
    const maxX = Math.max(...g.nodes.map((n) => n.position.x + nodeWidth(n)))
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

  function addNode(key: AddableKey) {
    if (key === 'video' && videoBlockedReason) return
    const g = graphRef.current
    const rect = containerRef.current?.getBoundingClientRect()
    const center = rect ? toGraph(rect.left + rect.width / 2, rect.top + rect.height / 2) : { x: 200, y: 200 }
    const position = {
      x: Math.round(center.x - NODE_WIDTH / 2 + (g.nodes.length % 4) * 24),
      y: Math.round(center.y - 120 + (g.nodes.length % 4) * 24),
    }
    const [node, nodeCounters] = makeNode(g, key, position)
    onChange({ ...g, nodes: [...g.nodes, node], nodeCounters })
    setSelectedNode(node.id)
    setMenuOpen(false)
  }

  function addMediaReference(targetId: string, handle: string) {
    const g = graphRef.current
    const target = g.nodes.find((node) => node.id === targetId)
    const port = target && inputPorts(target, catalog).find((input) => input.id === handle)
    if (!target || !port?.max || port.type === 'prompt') return
    const max = port.max
    if (g.edges.filter((edge) => edge.target === targetId && edge.targetHandle === handle).length >= max) return

    const position = { x: target.position.x - NODE_WIDTH - 80, y: target.position.y }
    while (g.nodes.some((node) =>
      Math.abs(node.position.x - position.x) < NODE_WIDTH + 24 &&
      Math.abs(node.position.y - position.y) < 280,
    )) {
      position.y += 280
    }
    const [node, nodeCounters] = makeNode(g, port.type === 'video' ? 'videoMedia' : 'media', position)
    const bounds = containerRef.current?.getBoundingClientRect()
    const { x, y, zoom } = g.viewport
    const left = position.x * zoom + x
    const top = position.y * zoom + y
    const viewport = bounds && (left < 0 || left + NODE_WIDTH * zoom > bounds.width || top < 0 || top + 240 * zoom > bounds.height)
      ? { x: (bounds.width - NODE_WIDTH * zoom) / 2 - position.x * zoom, y: bounds.height / 4 - position.y * zoom, zoom }
      : g.viewport
    const next = { ...g, nodes: [...g.nodes, node], nodeCounters, viewport }
    onChange(connect(next, { source: node.id, sourceHandle: port.type, target: targetId, targetHandle: handle }, max))
    setSelectedNode(node.id)
    setSelectedEdge(null)
  }

  /** Creates the chosen node at the drop point and wires it to the dragged port. */
  function addConnected(key: AddableKey) {
    if (!connectMenu || (key === 'video' && videoBlockedReason)) return
    const g = graphRef.current
    const { grab, at } = connectMenu
    // New node beside the drop point: its input on the left when we drag
    // from an output, its output on the right when we drag from an input.
    const position = {
      x: Math.round(grab.side === 'out' ? at.x : at.x - NODE_WIDTH),
      y: Math.round(at.y - 40),
    }
    const [node, nodeCounters] = makeNode(g, key, position)
    let next: Graph = { ...g, nodes: [...g.nodes, node], nodeCounters }
    if (grab.side === 'out') {
      const port = inputPorts(node, catalog).find((p) =>
        canConnect(next, catalog, { nodeId: grab.nodeId, handle: grab.handle }, { nodeId: node.id, handle: p.id }),
      )
      if (port) {
        next = connect(next, { source: grab.nodeId, sourceHandle: grab.handle, target: node.id, targetHandle: port.id }, port.max)
      }
    } else {
      const port = outputPorts(node).find((p) =>
        canConnect(next, catalog, { nodeId: node.id, handle: p.id }, { nodeId: grab.nodeId, handle: grab.handle }),
      )
      if (port) {
        next = connect(
          next,
          { source: node.id, sourceHandle: port.id, target: grab.nodeId, targetHandle: grab.handle },
          inputCapacity(next, catalog, grab.nodeId, grab.handle),
        )
      }
    }
    onChange(next)
    setSelectedNode(node.id)
    setConnectMenu(null)
  }

  /** Node types that can be wired to the dragged port. */
  function connectOptions(grab: PortGrab): AddableKey[] {
    const g = graphRef.current
    const node = g.nodes.find((n) => n.id === grab.nodeId)
    if (!node) return []
    const probe = { x: 0, y: 0 }
    return ADDABLE.map((a) => a.key).filter((key) => {
      const [candidate] = makeNode(g, key, probe)
      const trial: Graph = { ...g, nodes: [...g.nodes, candidate] }
      return grab.side === 'out'
        ? inputPorts(candidate, catalog).some((p) =>
            canConnect(trial, catalog, { nodeId: grab.nodeId, handle: grab.handle }, { nodeId: candidate.id, handle: p.id }),
          )
        : outputPorts(candidate).some((p) =>
            canConnect(trial, catalog, { nodeId: candidate.id, handle: p.id }, { nodeId: grab.nodeId, handle: grab.handle }),
          )
    })
  }

  function makeNode(g: Graph, key: AddableKey, position: Point): [GraphNode, Record<string, number>] {
    const [label, nodeCounters] = nextLabel(g, key)
    let node: GraphNode
    if (key === 'prompt') {
      node = { id: uid('prompt'), type: 'prompt', label, position, data: { text: '' } }
    } else if (key === 'media') {
      node = { id: uid('img'), type: 'image', label, position, data: {} }
    } else if (key === 'videoMedia') {
      node = { id: uid('video'), type: 'video', label, position, data: {} }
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
    return [node, nodeCounters]
  }

  /** Model and options of the generation that produced `mediaId`: its node in this workflow, else its job. */
  async function sourceGeneration(g: Graph, mediaId: string): Promise<{ model: string; options: Record<string, string> } | null> {
    const node = g.nodes.find((n) => n.type === 'generate' &&
      generationsOf(n.data).some((gen) => gen.outputs.some((o) => o.id === mediaId)))
    if (node?.type === 'generate') return { model: node.data.model, options: node.data.options }
    const jobId = media?.find((m) => m.id === mediaId)?.generationJobId
    if (!jobId) return null
    try {
      const job = await fetchGeneration(jobId)
      return { model: job.model, options: job.options }
    } catch {
      return null
    }
  }

  /**
   * VRL → generation: next to a Sorties node, adds the original image, the
   * image with numbered marks, a TEXT node describing the instructions and an
   * IMAGE GEN node wired to them, plus a new Sorties for its results.
   */
  async function createVrlGeneration(outputId: string, sourceId: string, doc: VRLDocument, marked: File) {
    if (!onUploadMedia) throw new Error('Import impossible dans ce workflow.')
    const markedMedia = await onUploadMedia(marked)
    if (!markedMedia) throw new Error('Impossible d’enregistrer l’image annotée.')
    let g = graphRef.current
    const anchor = g.nodes.find((n) => n.id === outputId)
    const x0 = anchor ? anchor.position.x + nodeWidth(anchor) + 140 : 0
    const y0 = anchor?.position.y ?? 0

    // The model and settings that made the source image, in their variant
    // that takes reference images; otherwise an image model taking both
    // references, ideally the preferred one.
    const origin = await sourceGeneration(g, sourceId)
    const takesRefs = (m?: CatalogModel) => Boolean(m?.available && m.kind === 'image' && (m.imageInputs?.max ?? 0) >= 1 && !m.frameInputs)
    const originModel = catalog.find((m) => m.id === origin?.model)
    const fromOrigin = takesRefs(originModel) ? originModel : referenceVariantOf(originModel, catalog)
    const preferred = catalog.find((m) => m.id === preferredModels?.image && m.kind === 'image')
    const twoRefs = (m?: CatalogModel) => takesRefs(m) && (m?.imageInputs?.max ?? 0) >= 2
    const model = (takesRefs(fromOrigin) ? fromOrigin : undefined) ??
      (twoRefs(preferred) ? preferred : catalog.find((m) => m.kind === 'image' && twoRefs(m))) ??
      catalog.find((m) => takesRefs(m)) ?? preferred
    const options = model && model === fromOrigin ? carryOptions(model, origin?.options ?? {}) : defaultOptions(model)
    // Reference images: 1 the photo; then the gallery images chosen in
    // « Générer ici » zones (asked for explicitly) and the marks image, as
    // far as the model takes them.
    const capacity = model?.imageInputs?.max ?? 0
    const gallery = referenceMedia(doc).filter((id) => media?.some((m) => m.id === id && m.kind === 'image'))
      .slice(0, Math.max(0, capacity - 1))
    const withMarks = capacity - 1 - gallery.length >= 1
    const firstRef = withMarks ? 3 : 2
    const layout = { marks: withMarks ? 2 : undefined, media: new Map(gallery.map((id, i) => [id, firstRef + i])) }

    const add = (key: AddableKey, position: Point, patch: (n: GraphNode) => GraphNode = (n) => n) => {
      const [node, nodeCounters] = makeNode(g, key, position)
      const created = patch(node)
      g = { ...g, nodes: [...g.nodes, created], nodeCounters }
      return created
    }
    const name = media?.find((m) => m.id === sourceId)?.originalFilename
    const original = add('media', { x: x0, y: y0 }, (n) => n.type === 'image' ? { ...n, data: { mediaId: sourceId, name } } : n)
    const marks = withMarks
      ? add('media', { x: x0, y: y0 + 300 }, (n) => n.type === 'image'
        ? { ...n, data: { mediaId: markedMedia.id, name: markedMedia.originalFilename } } : n)
      : null
    const refs = gallery.map((id, i) => add('media', { x: x0, y: y0 + (withMarks ? 600 : 300) + i * 300 }, (n) =>
      n.type === 'image' ? { ...n, data: { mediaId: id, name: media?.find((m) => m.id === id)?.originalFilename } } : n))
    const text = add('prompt', { x: x0, y: y0 + (withMarks ? 600 : 300) + refs.length * 300 }, (n) =>
      n.type === 'prompt' ? { ...n, data: { text: vrlPrompt(doc, layout) } } : n)
    const gen = add('image', { x: x0 + NODE_WIDTH + 140, y: y0 + 120 }, (n) =>
      n.type === 'generate' && model ? { ...n, data: { ...n.data, model: model.id, options } } : n)
    const out = add('output', { x: x0 + 2 * (NODE_WIDTH + 140), y: y0 + 120 })

    const ports = inputPorts(gen, catalog)
    const images = ports.find((p) => p.id === 'images')
    if (images) {
      g = connect(g, { source: original.id, sourceHandle: 'image', target: gen.id, targetHandle: 'images' }, images.max)
      if (marks) g = connect(g, { source: marks.id, sourceHandle: 'image', target: gen.id, targetHandle: 'images' }, images.max)
      for (const ref of refs) {
        g = connect(g, { source: ref.id, sourceHandle: 'image', target: gen.id, targetHandle: 'images' }, images.max)
      }
    }
    if (ports.some((p) => p.id === 'prompt')) {
      g = connect(g, { source: text.id, sourceHandle: 'prompt', target: gen.id, targetHandle: 'prompt' })
    }
    const genOut = outputPorts(gen)[0]
    if (genOut) g = connect(g, { source: gen.id, sourceHandle: genOut.id, target: out.id, targetHandle: 'media' })

    // Bring the new nodes into view.
    const rect = containerRef.current?.getBoundingClientRect()
    if (rect) {
      const zoom = Math.min(g.viewport.zoom, 0.8)
      g = { ...g, viewport: { zoom, x: rect.width / 2 - (x0 + NODE_WIDTH * 1.5 + 140) * zoom, y: rect.height / 3 - (y0 + 120) * zoom } }
    }
    onChange(g)
    setSelectedNode(gen.id)
  }

  // --- Derived rendering data -----------------------------------------------------
  const compatibleNodes = connectMenu ? connectOptions(connectMenu.grab) : []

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

  // Wires kept from before a model change: dashed, in their own color, to
  // where the node's ports were (below its inputs when the port is gone).
  const dormantWires = (graph.dormantEdges ?? []).flatMap((edge) => {
    const s = nodeById.get(edge.source)
    const t = nodeById.get(edge.target)
    if (!s || !t) return []
    const outs = outputPorts(s)
    const ins = inputPorts(t, catalog)
    const oi = Math.max(0, outs.findIndex((p) => p.id === edge.sourceHandle))
    const ii = ins.findIndex((p) => p.id === edge.targetHandle)
    const a = portPosition(s, oi, 'out')
    const b = portPosition(t, ii < 0 ? ins.length : ii, 'in')
    return [{ edge, path: bezier(a, b), b }]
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
    // On single-input ports, dragging can move the existing wire.
    const collectsWires = node.type === 'output' ||
      inputCapacity(graph, catalog, node.id, grab.handle) > 1
    if (grab.side === 'in' && !collectsWires) {
      const existing = graph.edges.find((x) => x.target === grab.nodeId && x.targetHandle === grab.handle)
      if (existing) {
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
        setConnectMenu(null)
        setDrag({ kind: 'pan', start: { x: e.clientX, y: e.clientY }, origin: { x: viewport.x, y: viewport.y } })
      }}
      onPointerMove={onCursorMove ? (e) => onCursorMove(toGraph(e.clientX, e.clientY)) : undefined}
      onPointerLeave={onCursorMove ? () => onCursorMove(null) : undefined}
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
          {dormantWires.map((w) => (
            <g key={w.edge.id}>
              <path d={w.path} fill="none" stroke={DORMANT_COLOR} strokeWidth={2} strokeDasharray="5 6" strokeLinecap="round" opacity={0.85} />
              <circle cx={w.b.x} cy={w.b.y} r={4} fill="var(--bg-color, #fff)" stroke={DORMANT_COLOR} strokeWidth={2} strokeDasharray="2 2" />
              <path
                d={w.path}
                fill="none"
                stroke="transparent"
                strokeWidth={14}
                style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                onPointerDown={(e) => {
                  e.stopPropagation()
                  const rest = (graph.dormantEdges ?? []).filter((x) => x.id !== w.edge.id)
                  onChange({ ...graph, dormantEdges: rest })
                }}
              >
                <title>Branchement conservé du modèle précédent, inactif avec ce modèle. Il se rebranche si vous revenez à un modèle compatible. Cliquez pour l’oublier.</title>
              </path>
            </g>
          ))}
          {connectMenu && (
            <path
              d={connectMenu.grab.side === 'out' ? bezier(connectMenu.from, connectMenu.at) : bezier(connectMenu.at, connectMenu.from)}
              fill="none"
              stroke="#C8B5F5"
              strokeWidth={2.4}
              strokeDasharray="6 6"
              strokeLinecap="round"
            />
          )}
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
            onChange={(next) => {
              const current = graphRef.current
              if (!current.nodes.some((n) => n.id === next.id)) return
              const nodes = current.nodes.map((n) =>
                n.id === next.id ? { ...next, position: n.position } : n,
              )
              onChange(reconcileEdges({ ...current, nodes }, catalog))
            }}
            onAddMediaReference={media && onUploadMedia ? (handle) => addMediaReference(node.id, handle) : undefined}
            onRun={() => onRun(node.id)}
            onOpenSettings={onOpenSettings}
            blockedReason={blockedReason}
            videoBlockedReason={videoBlockedReason}
            media={media}
            onUploadMedia={onUploadMedia}
            account={account}
            onSaveOutputVersion={node.type === 'output' && onUploadMedia ? async (file) => {
              const version = await onUploadMedia(file)
              if (!version) return null
              const current = graphRef.current
              const nodes = current.nodes.map((item) => item.id === node.id && item.type === 'output' ? {
                ...item,
                data: { ...item.data, width: NODE_WIDTH, versions: [...(item.data.versions ?? []), { id: version.id, kind: version.kind }] },
              } : item)
              onChange({ ...current, nodes })
              return version
            } : undefined}
            onVrlGenerate={node.type === 'output' && onUploadMedia
              ? (sourceId, doc, marked) => createVrlGeneration(node.id, sourceId, doc, marked)
              : undefined}
            onDelete={() => {
              onChange(removeNode(graph, node.id))
              setSelectedNode(null)
            }}
          />
        ))}
        {remoteCursors?.map((c) => (
          <div
            key={c.connId}
            className="absolute left-0 top-0 pointer-events-none z-50 transition-transform duration-75 ease-linear"
            style={{ transform: `translate(${c.x}px, ${c.y}px) scale(${1 / viewport.zoom})`, transformOrigin: '0 0' }}
            aria-hidden="true"
          >
            <svg width="18" height="20" viewBox="0 0 18 20" style={{ filter: 'drop-shadow(0 1px 1px rgba(0,0,0,.3))' }}>
              <path d="M1 1 L1 16 L5.5 12 L8.5 19 L11 18 L8 11 L14 11 Z" fill={c.color} stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
            <span
              className="absolute left-4 top-4 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium text-white shadow"
              style={{ background: c.color }}
            >
              {c.name}
            </span>
          </div>
        ))}
      </div>

      {graph.nodes.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <p className="mat-surface rounded-2xl px-5 py-4 text-sm text-stone-500 dark:text-stone-400 max-w-sm text-center">
            Canevas vide. Ajoutez un nœud avec le bouton <strong>+</strong> à gauche.
          </p>
        </div>
      )}

      {connectMenu && (
        <div
          role="menu"
          aria-label="Connecter à"
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute z-40 w-64 max-w-[calc(100%-16px)] max-h-[min(20rem,calc(100%-16px))] overflow-auto glass-panel rounded-2xl p-1.5 border border-white/90 dark:border-white/10 shadow-xl"
          style={{
            left: `max(8px, min(${connectMenu.screen.x + 8}px, 100% - 264px))`,
            top: `max(8px, min(${connectMenu.screen.y - 20}px, 100% - ${compatibleNodes.length * 52 + 72}px))`,
          }}
        >
          <p className="px-2.5 pt-1.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400">Connecter à</p>
          {compatibleNodes.map((key) => {
            const item = ADDABLE.find((a) => a.key === key)!
            const Icon = item.icon
            const reason = key === 'video' ? videoBlockedReason : undefined
            return (
              <button
                key={key}
                role="menuitem"
                type="button"
                aria-disabled={Boolean(reason)}
                aria-description={reason}
                title={reason}
                onClick={() => addConnected(key)}
                className="flex w-full items-start gap-2.5 px-2.5 py-2 rounded-xl text-left hover:bg-stone-100 dark:hover:bg-white/10 aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
              >
                <span className="w-7 h-7 rounded-lg bg-stone-100 dark:bg-white/10 flex items-center justify-center shrink-0">
                  <Icon size={14} className="text-stone-600 dark:text-stone-300" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-stone-800 dark:text-stone-100">{item.label}</span>
                  <span className="block text-[10px] text-stone-500">{item.hint}</span>
                </span>
              </button>
            )
          })}
          {compatibleNodes.length === 0 && (
            <p className="px-2.5 py-2 text-[11px] text-stone-500">Aucun nœud compatible avec ce port.</p>
          )}
          <button
            type="button"
            onClick={() => setConnectMenu(null)}
            className="mt-1 px-2.5 py-1.5 rounded-xl text-[11px] text-stone-500 hover:bg-stone-100 dark:hover:bg-white/10 text-left"
          >
            Annuler (Échap)
          </button>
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
                  aria-disabled={key === 'video' && Boolean(videoBlockedReason)}
                  aria-description={key === 'video' ? videoBlockedReason : undefined}
                  title={key === 'video' ? videoBlockedReason : undefined}
                  onClick={() => addNode(key)}
                  className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-white/10 text-left aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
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
