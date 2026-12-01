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

/** An image of the user's media library, used as input of generators. */
export interface ImageData {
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
  outputs?: OutputRef[]
}

export type OutputData = Record<string, never>

export type GraphNode =
  | { id: string; type: 'prompt'; label: string; position: Point; data: PromptData }
  | { id: string; type: 'image'; label: string; position: Point; data: ImageData }
  | { id: string; type: 'generate'; label: string; position: Point; data: GenerateData }
  | { id: string; type: 'output'; label: string; position: Point; data: OutputData }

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
  nodeCounters: Record<string, number>
  viewport: Viewport
}

export interface Port {
  id: string
  type: PortType
  /** Accepted types for inputs (outputs have exactly `type`). */
  accepts: PortType[]
  label: string
}

// --- Layout constants (ports sit at fixed offsets so wires need no DOM measuring)

export const NODE_WIDTH = 288
export const PORT_TOP = 58
export const PORT_GAP = 30

export function inputPorts(node: GraphNode, catalog: CatalogModel[]): Port[] {
  switch (node.type) {
    case 'prompt':
    case 'image':
      return []
    case 'generate': {
      const model = catalog.find((m) => m.id === node.data.model)
      const needsPrompt = model ? model.promptRequired : node.data.kind !== 'upscale'
      const ports: Port[] = needsPrompt ? [{ id: 'prompt', type: 'prompt', accepts: ['prompt'], label: 'Prompt' }] : []
      const images = model?.imageInputs ?? { min: node.data.kind === 'upscale' ? 1 : 0, max: 1 }
      if (images.max > 0) {
        ports.push({
          id: 'images',
          type: 'image',
          accepts: ['image'],
          label: images.min > 0 ? 'Image' : images.max > 1 ? `Images (option, ${images.max} max)` : 'Image (option)',
        })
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
      return [{ id: 'image', type: 'image', accepts: ['image'], label: 'Image' }]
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
    x: node.position.x + (side === 'out' ? NODE_WIDTH : 0),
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
  return {
    nodes: Array.isArray(g.nodes) ? (g.nodes as GraphNode[]).filter((n) => n && n.id && n.position) : [],
    edges: Array.isArray(g.edges) ? g.edges : [],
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
  if (t.type === 'generate' && inp.id === 'images') {
    const max = catalog.find((model) => model.id === t.data.model)?.imageInputs.max ?? 1
    const count = graph.edges.filter((edge) => edge.target === t.id && edge.targetHandle === inp.id).length
    if (max > 1 && count >= max) return false
  }
  return true
}

/** Media ids wired into a generator's image input: image nodes, and the
 *  first image produced by upstream generators (e.g. IMAGE GEN → UPSCALE). */
export function imagesFor(graph: Graph, nodeId: string): string[] {
  return graph.edges
    .filter((e) => e.target === nodeId && e.targetHandle === 'images')
    .flatMap((e) => {
      const source = graph.nodes.find((n) => n.id === e.source)
      if (source?.type === 'image') return source.data.mediaId ? [source.data.mediaId] : []
      if (source?.type === 'generate') {
        const first = source.data.outputs?.find((o) => o.kind === 'image')
        return first ? [first.id] : []
      }
      return []
    })
}

/** Adds an edge; single-input ports replace their previous wire. SORTIES and
 *  multi-image inputs (`maxImages` > 1) collect several wires. */
export function connect(graph: Graph, edge: Omit<GraphEdge, 'id'>, maxImages = 1): Graph {
  const target = graph.nodes.find((n) => n.id === edge.target)
  const sameInput = graph.edges.filter((e) => e.target === edge.target && e.targetHandle === edge.targetHandle)
  const multi = target?.type === 'output' || (edge.targetHandle === 'images' && maxImages > 1)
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
  }
}

/** Removes wires whose ports no longer exist (e.g. after a model change). */
export function pruneEdges(graph: Graph, catalog: CatalogModel[]): Graph {
  const edges = graph.edges.filter((e) => {
    const s = graph.nodes.find((n) => n.id === e.source)
    const t = graph.nodes.find((n) => n.id === e.target)
    return (
      s &&
      t &&
      outputPorts(s).some((p) => p.id === e.sourceHandle) &&
      inputPorts(t, catalog).some((p) => p.id === e.targetHandle)
    )
  })
  return edges.length === graph.edges.length ? graph : { ...graph, edges }
}

export function updateNode(graph: Graph, nodeId: string, patch: (node: GraphNode) => GraphNode): Graph {
  return { ...graph, nodes: graph.nodes.map((n) => (n.id === nodeId ? patch(n) : n)) }
}
