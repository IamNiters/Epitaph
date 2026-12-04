// GraphLabs graph model. The whole graph is stored as JSON by the API
// (`/projects/{id}/workflows`), which only requires `nodes[].id`,
// `edges[].id/source/target` to be consistent; everything else is ours.

import type { CatalogModel, JobStatus } from '../../api/studio'

export type PortType = 'prompt' | 'image' | 'video'

/** Same pastel palette as the landing page GraphLabs section. */
export const PORT_COLORS: Record<PortType, string> = {
  prompt: '#7ED8C9',
  image: '#C8B5F5',
  video: '#A9D9F5',
}

export const PORT_LABELS: Record<PortType, string> = {
  prompt: 'Prompt',
  image: 'Image',
  video: 'Vidéo',
}

export const ACCENT = '#C8B5F5'

export type NodeType = 'prompt' | 'image' | 'generate' | 'output'

export interface Point {
  x: number
  y: number
}

export interface PromptData {
  text: string
}

/** A media item from the user's library, used as input of generators. */
export interface MediaData {
  mediaId?: string
  name?: string
}

export interface OutputRef {
  id: string
  kind: 'image' | 'video'
}

export interface GenerateData {
  kind: 'image' | 'video' | 'upscale'
  model: string
  options: Record<string, string>
  jobId?: string
  status?: JobStatus
  error?: string | null
  /** The generation currently shown and fed downstream. */
  outputs?: OutputRef[]
  /** Every successful generation of this node, oldest first. */
  history?: Generation[]
}

export interface Generation {
  jobId: string
  outputs: OutputRef[]
}

/**
 * `received`: everything that reached this Sorties node, kept after its
 * wires are removed. `dismissed`: items the user removed from it.
 */
export type OutputData = {
  width?: number
  versions?: OutputRef[]
  received?: OutputRef[]
  dismissed?: string[]
}

/** `width`: set when the user resized the node (default `NODE_WIDTH`). */
type NodeBase = { id: string; label: string; position: Point; width?: number }

export type GraphNode =
  | (NodeBase & { type: 'prompt'; data: PromptData })
  | (NodeBase & { type: 'image' | 'video'; data: MediaData })
  | (NodeBase & { type: 'generate'; data: GenerateData })
  | (NodeBase & { type: 'output'; data: OutputData })

export function isVideoGenerationNode(node: GraphNode, catalog: CatalogModel[]): boolean {
  if (node.type !== 'generate') return false
  const { kind, model } = node.data
  return kind === 'video' || catalog.some((item) => item.id === model && item.kind === 'video')
}

export interface GraphEdge {
  id: string
  source: string
  sourceHandle: string
  target: string
  targetHandle: string
}

export interface Viewport {
  x: number
  y: number
  zoom: number
}

export interface Graph {
  nodes: GraphNode[]
  edges: GraphEdge[]
  /**
   * Wires kept from before a model change that the current model cannot take
   * (port gone or full). Drawn apart, never used; they come back into `edges`
   * when the node takes them again.
   */
  dormantEdges?: GraphEdge[]
  nodeCounters: Record<string, number>
  viewport: Viewport
}

export interface Port {
  id: string
  type: PortType
  /** Accepted types for inputs (outputs have exactly `type`). */
  accepts: PortType[]
  label: string
  max?: number
}

// --- Layout constants (ports sit at fixed offsets so wires need no DOM measuring)

export const NODE_WIDTH = 288
export const MAX_NODE_WIDTH = 960
export const clampNodeWidth = (width: number) => Math.round(Math.max(NODE_WIDTH, Math.min(MAX_NODE_WIDTH, width)))
export const nodeWidth = (node: GraphNode) => {
  // Older Sorties nodes stored their width in `data`.
  const width = node.width ?? (node.type === 'output' ? node.data.width : undefined)
  return typeof width === 'number' && Number.isFinite(width) ? clampNodeWidth(width) : NODE_WIDTH
}
/** Resized wider than the default: show images whole instead of cropped. */
export const isWide = (node: GraphNode) => nodeWidth(node) > NODE_WIDTH
export const PORT_TOP = 58
export const PORT_GAP = 30

export function inputPorts(node: GraphNode, catalog: CatalogModel[]): Port[] {
  switch (node.type) {
    case 'prompt':
    case 'image':
    case 'video':
      return []
    case 'generate': {
      const model = catalog.find((m) => m.id === node.data.model)
      const acceptsPrompt = model ? model.promptRequired || model.requiresReferenceVideo : node.data.kind !== 'upscale'
      const ports: Port[] = acceptsPrompt ? [{ id: 'prompt', type: 'prompt', accepts: ['prompt'], label: 'Prompt' }] : []
      const images = model?.imageInputs ?? { min: node.data.kind === 'upscale' ? 1 : 0, max: 1 }
      if (images.max > 0) {
        ports.push({
          id: 'images',
          type: 'image',
          accepts: ['image'],
          label: model?.frameInputs ? 'Image de début' : node.data.kind === 'upscale' ? 'Image à agrandir' : 'Images de référence',
          max: model?.frameInputs ? 1 : images.max,
        })
      }
      if (model?.frameInputs === 2) {
        ports.push({ id: 'endFrame', type: 'image', accepts: ['image'], label: 'Image de fin', max: 1 })
      }
      if (model?.requiresReferenceVideo) {
        ports.push({ id: 'referenceVideo', type: 'video', accepts: ['video'], label: 'Vidéo de référence', max: 1 })
      }
      return ports
    }
    case 'output':
      return [{ id: 'media', type: 'image', accepts: ['image', 'video'], label: 'Médias' }]
  }
}

export function outputPorts(node: GraphNode): Port[] {
  switch (node.type) {
    case 'prompt':
      return [{ id: 'prompt', type: 'prompt', accepts: ['prompt'], label: 'Prompt' }]
    case 'image':
    case 'video':
      return [{ id: node.type, type: node.type, accepts: [node.type], label: PORT_LABELS[node.type] }]
    case 'generate': {
      const type: PortType = node.data.kind === 'video' ? 'video' : 'image'
      return [{ id: type, type, accepts: [type], label: PORT_LABELS[type] }]
    }
    case 'output':
      return []
  }
}

export function portPosition(node: GraphNode, index: number, side: 'in' | 'out'): Point {
  return {
    x: node.position.x + (side === 'out' ? nodeWidth(node) : 0),
    y: node.position.y + PORT_TOP + index * PORT_GAP,
  }
}

export function bezier(a: Point, b: Point): string {
  const dx = Math.max(Math.abs(b.x - a.x) * 0.48, 42)
  return `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`
}

// --- Construction --------------------------------------------------------------

export function uid(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return `${prefix}-${random}`
}

const NODE_TITLES: Record<string, string> = {
  prompt: 'TEXT',
  image: 'IMAGE GEN',
  video: 'VIDEO GEN',
  upscale: 'UPSCALE',
  media: 'IMAGE',
  videoMedia: 'VIDÉO',
  output: 'SORTIES',
}

export function nextLabel(graph: Graph, key: string): [string, Record<string, number>] {
  const n = (graph.nodeCounters[key] ?? 0) + 1
  return [`${NODE_TITLES[key] ?? key.toUpperCase()} #${n}`, { ...graph.nodeCounters, [key]: n }]
}

export function defaultModel(catalog: CatalogModel[], kind: GenerateData['kind']) {
  return catalog.find((m) => m.kind === kind && m.available) ?? catalog.find((m) => m.kind === kind)
}

export function defaultOptions(model: CatalogModel | undefined): Record<string, string> {
  const options: Record<string, string> = {}
  for (const opt of model?.options ?? []) {
    if (opt.default) options[opt.name] = opt.default
  }
  return options
}

/** Options for `model`, keeping the previous values it still accepts. */
export function carryOptions(model: CatalogModel | undefined, previous: Record<string, string>): Record<string, string> {
  const options: Record<string, string> = {}
  for (const opt of model?.options ?? []) {
    const kept = previous[opt.name]
    options[opt.name] = kept && (!opt.values || opt.values.includes(kept)) ? kept : (opt.default ?? '')
  }
  return options
}

/** The variant of a text-only model that takes reference images (e.g. Création → Retouche). */
export function referenceVariantOf(model: CatalogModel | undefined, catalog: CatalogModel[]): CatalogModel | undefined {
  if (!model) return undefined
  const id = model.id === 'flux-3/klein-text-to-image'
    ? 'flux-3/klein-edit-image'
    : model.id === 'minimax-h3/text-to-image'
      ? 'minimax-h3/image-edit'
      : model.id.replace(/text-to-(image|video)$/, 'image-to-$1')
  return id !== model.id
    ? catalog.find((item) => item.id === id && item.available && item.imageInputs.max > 0)
    : undefined
}

/** Starter workflow: TEXT #1 → IMAGE GEN #1 → SORTIES #1. */
export function starterGraph(catalog: CatalogModel[]): Graph {
  const model = defaultModel(catalog, 'image')
  const prompt: GraphNode = {
    id: uid('prompt'),
    type: 'prompt',
    label: 'TEXT #1',
    position: { x: 80, y: 140 },
    data: { text: '' },
  }
  const gen: GraphNode = {
    id: uid('gen'),
    type: 'generate',
    label: 'IMAGE GEN #1',
    position: { x: 460, y: 100 },
    data: { kind: 'image', model: model?.id ?? '', options: defaultOptions(model) },
  }
  const out: GraphNode = {
    id: uid('out'),
    type: 'output',
    label: 'SORTIES #1',
    position: { x: 840, y: 140 },
    data: {},
  }
  return {
    nodes: [prompt, gen, out],
    edges: [
      { id: uid('edge'), source: prompt.id, sourceHandle: 'prompt', target: gen.id, targetHandle: 'prompt' },
      { id: uid('edge'), source: gen.id, sourceHandle: 'image', target: out.id, targetHandle: 'media' },
    ],
    nodeCounters: { prompt: 1, image: 1, output: 1 },
    viewport: { x: 0, y: 0, zoom: 1 },
  }
}

/** Accepts anything the API returns and fills in what an older graph may lack. */
export function normalizeGraph(raw: unknown): Graph {
  const g = (raw ?? {}) as Partial<Graph>
  const nodes = Array.isArray(g.nodes) ? g.nodes.filter((n) => n && n.id && n.position) : []
  const edges = Array.isArray(g.edges) ? [...g.edges] : []
  for (const node of nodes) {
    if (node.type !== 'generate' || !['veo3-fast', 'veo3-quality'].includes(node.data.model)) continue
    if (edges.some((edge) => edge.target === node.id && edge.targetHandle === 'endFrame')) continue
    const legacy = edges.filter((edge) => edge.target === node.id && edge.targetHandle === 'images')
    if (legacy.length === 2) {
      const index = edges.indexOf(legacy[1])
      edges[index] = { ...legacy[1], targetHandle: 'endFrame' }
    }
  }
  const dormantEdges = Array.isArray(g.dormantEdges) ? g.dormantEdges.filter((e) => e && e.id && e.source && e.target) : []
  return {
    nodes,
    edges,
    ...(dormantEdges.length ? { dormantEdges } : {}),
    nodeCounters: g.nodeCounters ?? {},
    viewport: g.viewport ?? { x: 0, y: 0, zoom: 1 },
  }
}

// --- Queries -------------------------------------------------------------------

export function incomingEdge(graph: Graph, nodeId: string, handle: string) {
  return graph.edges.find((e) => e.target === nodeId && e.targetHandle === handle)
}

/** Text of the prompt node wired into a generator, if any. */
export function promptFor(graph: Graph, nodeId: string): string | null {
  const edge = incomingEdge(graph, nodeId, 'prompt')
  if (!edge) return null
  const source = graph.nodes.find((n) => n.id === edge.source)
  return source?.type === 'prompt' ? source.data.text : null
}

export function canConnect(
  graph: Graph,
  catalog: CatalogModel[],
  source: { nodeId: string; handle: string },
  target: { nodeId: string; handle: string },
): boolean {
  if (source.nodeId === target.nodeId) return false
  const s = graph.nodes.find((n) => n.id === source.nodeId)
  const t = graph.nodes.find((n) => n.id === target.nodeId)
  if (!s || !t) return false
  const out = outputPorts(s).find((p) => p.id === source.handle)
  const inp = inputPorts(t, catalog).find((p) => p.id === target.handle)
  if (!out || !inp || !inp.accepts.includes(out.type)) return false
  if (inp.max && inp.max > 1) {
    const count = graph.edges.filter((edge) => edge.target === t.id && edge.targetHandle === inp.id).length
    if (count >= inp.max) return false
  }
  return true
}

/** Media IDs from library nodes or the first matching output of upstream generators. */
export function mediaForInput(graph: Graph, nodeId: string, handle: string, kind: 'image' | 'video'): string[] {
  return graph.edges
    .filter((e) => e.target === nodeId && e.targetHandle === handle && e.sourceHandle === kind)
    .flatMap((e) => {
      const source = graph.nodes.find((n) => n.id === e.source)
      if (source?.type === kind) return source.data.mediaId ? [source.data.mediaId] : []
      if (source?.type === 'generate') {
        const first = source.data.outputs?.find((o) => o.kind === kind)
        return first ? [first.id] : []
      }
      return []
    })
}

export function imagesFor(graph: Graph, nodeId: string): string[] {
  return [
    ...mediaForInput(graph, nodeId, 'images', 'image'),
    ...mediaForInput(graph, nodeId, 'endFrame', 'image'),
  ]
}

export function generationInputError(graph: Graph, nodeId: string, model: CatalogModel): string | null {
  const start = mediaForInput(graph, nodeId, 'images', 'image')
  const end = mediaForInput(graph, nodeId, 'endFrame', 'image')
  if (end.length && !start.length) return 'Ajoutez une image de début avant l’image de fin.'
  const count = start.length + end.length
  if (count < model.imageInputs.min) {
    return model.frameInputs ? 'Ajoutez une image de début.' : `Ajoutez au moins ${model.imageInputs.min} image(s) de référence.`
  }
  if (count > model.imageInputs.max || (model.frameInputs && start.length > 1)) {
    return `Vérifiez les connexions : ce modèle accepte ${model.imageInputs.max} image(s) en entrée.`
  }
  if (model.requiresReferenceVideo && !mediaForInput(graph, nodeId, 'referenceVideo', 'video').length) {
    return 'Ajoutez une vidéo de référence.'
  }
  return null
}

/** Adds an edge; single-input ports replace their previous wire. SORTIES and
 *  multi-image inputs (`maxImages` > 1) collect several wires. */
export function connect(graph: Graph, edge: Omit<GraphEdge, 'id'>, maxImages = 1): Graph {
  const target = graph.nodes.find((n) => n.id === edge.target)
  const sameInput = graph.edges.filter((e) => e.target === edge.target && e.targetHandle === edge.targetHandle)
  const multi = target?.type === 'output' || maxImages > 1
  const duplicate = graph.edges.some(
    (e) =>
      e.source === edge.source &&
      e.sourceHandle === edge.sourceHandle &&
      e.target === edge.target &&
      e.targetHandle === edge.targetHandle,
  )
  if (duplicate) return graph
  if (target?.type === 'generate' && multi && sameInput.length >= maxImages) return graph
  const kept = multi
    ? graph.edges
    : graph.edges.filter((e) => !(e.target === edge.target && e.targetHandle === edge.targetHandle))
  return { ...graph, edges: [...kept, { ...edge, id: uid('edge') }] }
}

export function removeNode(graph: Graph, nodeId: string): Graph {
  return {
    ...graph,
    nodes: graph.nodes.filter((n) => n.id !== nodeId),
    edges: graph.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
    ...(graph.dormantEdges
      ? { dormantEdges: graph.dormantEdges.filter((e) => e.source !== nodeId && e.target !== nodeId) }
      : {}),
  }
}

/**
 * After a model change: wires a node can no longer take (port gone, or more
 * images than the model accepts) become dormant instead of being deleted,
 * and dormant wires it takes again come back. Wires to deleted nodes go.
 */
export function reconcileEdges(graph: Graph, catalog: CatalogModel[]): Graph {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]))
  const used = new Map<string, number>()
  const active: GraphEdge[] = []
  const dormant: GraphEdge[] = []
  const same = (a: GraphEdge, b: GraphEdge) =>
    a.source === b.source && a.sourceHandle === b.sourceHandle && a.target === b.target && a.targetHandle === b.targetHandle
  const place = (e: GraphEdge) => {
    const s = byId.get(e.source)
    const t = byId.get(e.target)
    if (!s || !t || active.some((x) => same(x, e)) || dormant.some((x) => same(x, e))) return
    const port = outputPorts(s).some((p) => p.id === e.sourceHandle)
      ? inputPorts(t, catalog).find((p) => p.id === e.targetHandle)
      : undefined
    const key = `${t.id}:${e.targetHandle}`
    const count = used.get(key) ?? 0
    const capacity = t.type === 'generate' ? (port?.max ?? 1) : Infinity
    if (port && count < capacity) {
      used.set(key, count + 1)
      active.push(e)
    } else dormant.push(e)
  }
  // Current wires keep priority over dormant ones for the free inputs.
  graph.edges.forEach(place)
  ;(graph.dormantEdges ?? []).forEach(place)
  const ids = (list: GraphEdge[] = []) => list.map((e) => e.id).join(',')
  if (ids(active) === ids(graph.edges) && ids(dormant) === ids(graph.dormantEdges)) return graph
  const { dormantEdges: _previous, ...rest } = graph
  return dormant.length ? { ...rest, edges: active, dormantEdges: dormant } : { ...rest, edges: active }
}

export function updateNode(graph: Graph, nodeId: string, patch: (node: GraphNode) => GraphNode): Graph {
  return { ...graph, nodes: graph.nodes.map((n) => (n.id === nodeId ? patch(n) : n)) }
}

// --- Generation history and Sorties memory ------------------------------------

/** Generations of a node, including outputs saved before history existed. */
export function generationsOf(data: GenerateData): Generation[] {
  const history = data.history ?? []
  const current = data.outputs ?? []
  if (current.length && !history.some((g) => g.outputs.some((o) => o.id === current[0].id))) {
    return [...history, { jobId: data.jobId ?? 'previous', outputs: current }]
  }
  return history
}

/** Records a finished generation and makes it the current one. */
export function recordGeneration(data: GenerateData, jobId: string, outputs: OutputRef[]): GenerateData {
  if (outputs.length === 0) return data
  const history = generationsOf(data).filter((g) => g.jobId !== jobId)
  return { ...data, outputs, history: [...history, { jobId, outputs }] }
}

/** What a Sorties node receives from one upstream node. */
function deliveredBy(node: GraphNode | undefined): OutputRef[] {
  if (node?.type === 'generate') return generationsOf(node.data).flatMap((g) => g.outputs)
  if ((node?.type === 'image' || node?.type === 'video') && node.data.mediaId) {
    return [{ id: node.data.mediaId, kind: node.type }]
  }
  return []
}

/**
 * Copies into each Sorties node every image wired to it so far, so results
 * stay there when wires are removed. Returns `graph` itself when unchanged.
 */
export function syncOutputs(graph: Graph): Graph {
  let changed = false
  const byId = new Map(graph.nodes.map((n) => [n.id, n]))
  const nodes = graph.nodes.map((node) => {
    if (node.type !== 'output') return node
    const known = new Set([...(node.data.received ?? []), ...(node.data.versions ?? [])].map((o) => o.id))
    const dismissed = new Set(node.data.dismissed ?? [])
    const incoming = graph.edges
      .filter((e) => e.target === node.id)
      .flatMap((e) => deliveredBy(byId.get(e.source)))
      .filter((o) => !known.has(o.id) && !dismissed.has(o.id) && (known.add(o.id), true))
    if (incoming.length === 0) return node
    changed = true
    return { ...node, data: { ...node.data, received: [...(node.data.received ?? []), ...incoming] } }
  })
  return changed ? { ...graph, nodes } : graph
}

/** Items a Sorties node shows: kept, still wired and VRL versions, oldest first. */
export function outputItems(graph: Graph, node: Extract<GraphNode, { type: 'output' }>): OutputRef[] {
  const dismissed = new Set(node.data.dismissed ?? [])
  const wired = graph.edges.filter((e) => e.target === node.id).flatMap((e) => deliveredBy(graph.nodes.find((n) => n.id === e.source)))
  const all = [...(node.data.received ?? []), ...wired, ...(node.data.versions ?? [])]
  return [...new Map(all.filter((o) => !dismissed.has(o.id)).map((o) => [o.id, o])).values()]
}
