import { useCallback, useEffect, useRef, useState } from 'react'
import { liveWorkflowUrl } from '../../api/studio'
import type { Graph, GraphEdge, GraphNode, Point } from './graph'

export interface LivePeer {
  connId: string
  userId: string
  name: string
  role: 'owner' | 'supervisor'
  color: string
  invisible: boolean
}

export interface RemoteCursor extends Point {
  connId: string
  name: string
  color: string
}

/** Changes to a workflow since the last patch: nodes are sent whole. */
export interface GraphPatch {
  upsert: GraphNode[]
  remove: string[]
  edges?: GraphEdge[]
  dormantEdges?: GraphEdge[]
  nodeCounters?: Graph['nodeCounters']
  name?: string
}

type Incoming =
  | { t: 'welcome'; you: LivePeer }
  | { t: 'presence'; peers: LivePeer[] }
  | { t: 'cursor'; connId: string; x: number | null; y: number | null }
  | { t: 'patch'; connId: string; patch: GraphPatch }
  | { t: 'resync' }
  | { t: 'access' }

const CURSOR_MS = 40
const PATCH_MS = 60

/** Nodes, edges and counters of `next` that differ from `base` (viewport excluded). */
export function diffGraph(base: Graph, next: Graph): GraphPatch | null {
  const before = new Map(base.nodes.map((n) => [n.id, n]))
  const upsert = next.nodes.filter((n) => before.get(n.id) !== n)
  const ids = new Set(next.nodes.map((n) => n.id))
  const remove = base.nodes.filter((n) => !ids.has(n.id)).map((n) => n.id)
  const edges = base.edges !== next.edges ? next.edges : undefined
  const dormantEdges = base.dormantEdges !== next.dormantEdges ? next.dormantEdges ?? [] : undefined
  const nodeCounters = base.nodeCounters !== next.nodeCounters ? next.nodeCounters : undefined
  if (!upsert.length && !remove.length && !edges && !dormantEdges && !nodeCounters) return null
  return { upsert, remove, edges, dormantEdges, nodeCounters }
}

/** Applies a remote patch, keeping the local viewport. */
export function applyPatch(graph: Graph, patch: GraphPatch): Graph {
  const removed = new Set(patch.remove)
  const incoming = new Map(patch.upsert.map((n) => [n.id, n]))
  const nodes = graph.nodes
    .filter((n) => !removed.has(n.id))
    .map((n) => {
      const next = incoming.get(n.id)
      if (next) incoming.delete(n.id)
      return next ?? n
    })
  nodes.push(...incoming.values())
  return {
    ...graph,
    nodes,
    edges: patch.edges ?? graph.edges.filter((e) => !removed.has(e.source) && !removed.has(e.target)),
    dormantEdges: (patch.dormantEdges ?? graph.dormantEdges ?? [])
      .filter((e) => !removed.has(e.source) && !removed.has(e.target)),
    nodeCounters: patch.nodeCounters ?? graph.nodeCounters,
  }
}

interface Options {
  workflowId: string | null
  /** Join hidden (supervisors only; the server ignores it for owners). */
  invisible: boolean
  onPatch: (patch: GraphPatch) => void
  onResync: () => void
  /** The owner changed or revoked this user's invitation: reload the access. */
  onAccess?: () => void
}

/**
 * Joins a workflow's live room: presence of the owner and supervisors,
 * cursors in graph coordinates and node-level patches.
 */
export function useLiveWorkflow({ workflowId, invisible, onPatch, onResync, onAccess }: Options) {
  const [me, setMe] = useState<LivePeer | null>(null)
  const [peers, setPeers] = useState<LivePeer[]>([])
  const [cursors, setCursors] = useState<RemoteCursor[]>([])
  const [connected, setConnected] = useState(false)
  const socket = useRef<WebSocket | null>(null)
  const invisibleRef = useRef(invisible)
  const peersRef = useRef<LivePeer[]>([])
  const handlers = useRef({ onPatch, onResync, onAccess })
  handlers.current = { onPatch, onResync, onAccess }

  useEffect(() => {
    if (!workflowId) return
    let closed = false
    let retry = 0
    let timer: number | undefined

    const connect = () => {
      const ws = new WebSocket(liveWorkflowUrl(workflowId, invisibleRef.current))
      socket.current = ws
      ws.onopen = () => {
        retry = 0
        setConnected(true)
      }
      ws.onmessage = (event) => {
        let msg: Incoming
        try {
          msg = JSON.parse(String(event.data)) as Incoming
        } catch {
          return
        }
        if (msg.t === 'welcome') setMe(msg.you)
        else if (msg.t === 'presence') {
          peersRef.current = msg.peers
          setPeers(msg.peers)
          const live = new Set(msg.peers.filter((p) => !p.invisible).map((p) => p.connId))
          setCursors((list) => list.filter((c) => live.has(c.connId)))
        } else if (msg.t === 'cursor') {
          const peer = peersRef.current.find((p) => p.connId === msg.connId)
          setCursors((list) => {
            const others = list.filter((c) => c.connId !== msg.connId)
            if (msg.x === null || msg.y === null || !peer) return others
            return [...others, { connId: msg.connId, x: msg.x, y: msg.y, name: peer.name, color: peer.color }]
          })
        } else if (msg.t === 'patch') handlers.current.onPatch(msg.patch)
        else if (msg.t === 'resync') handlers.current.onResync()
        else if (msg.t === 'access') handlers.current.onAccess?.()
      }
      ws.onclose = () => {
        setConnected(false)
        setPeers([])
        setCursors([])
        if (socket.current === ws) socket.current = null
        if (closed) return
        retry += 1
        timer = window.setTimeout(connect, Math.min(10_000, 500 * 2 ** retry))
      }
    }
    connect()
    return () => {
      closed = true
      window.clearTimeout(timer)
      socket.current?.close()
      socket.current = null
      setMe(null)
    }
  }, [workflowId])

  const send = useCallback((msg: object) => {
    const ws = socket.current
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg))
  }, [])

  // Visibility changes are sent on the open socket (no reconnection).
  useEffect(() => {
    if (invisibleRef.current === invisible) return
    invisibleRef.current = invisible
    send({ t: 'visibility', invisible })
    setMe((m) => (m ? { ...m, invisible } : m))
  }, [invisible, send])

  const lastCursor = useRef(0)
  const pendingCursor = useRef<number | undefined>(undefined)
  const sendCursor = useCallback(
    (point: Point | null) => {
      window.clearTimeout(pendingCursor.current)
      const emit = () => {
        lastCursor.current = Date.now()
        send({ t: 'cursor', x: point?.x ?? null, y: point?.y ?? null })
      }
      const wait = CURSOR_MS - (Date.now() - lastCursor.current)
      if (wait <= 0 || point === null) emit()
      else pendingCursor.current = window.setTimeout(emit, wait)
    },
    [send],
  )

  // Local graph changes are diffed against what peers already have.
  const base = useRef<Graph | null>(null)
  const latest = useRef<Graph | null>(null)
  const patchTimer = useRef<number | undefined>(undefined)
  const flush = useCallback(() => {
    patchTimer.current = undefined
    const from = base.current
    const to = latest.current
    if (!from || !to) return
    const patch = diffGraph(from, to)
    base.current = to
    if (patch) send({ t: 'patch', patch })
  }, [send])

  /** Sets the shared baseline (workflow loaded, remote patch applied). */
  const resetBase = useCallback((graph: Graph | null) => {
    base.current = graph
    latest.current = graph
  }, [])

  /** Records a remote patch in the baseline so it is not sent back. */
  const absorb = useCallback((patch: GraphPatch) => {
    if (base.current) base.current = applyPatch(base.current, patch)
    if (latest.current) latest.current = applyPatch(latest.current, patch)
  }, [])

  /** Queues a local change for the peers. */
  const publish = useCallback(
    (graph: Graph) => {
      latest.current = graph
      if (patchTimer.current === undefined) patchTimer.current = window.setTimeout(flush, PATCH_MS)
    },
    [flush],
  )

  useEffect(() => () => window.clearTimeout(patchTimer.current), [])

  const others = peers.filter((p) => p.connId !== me?.connId)
  return { me, peers: others, cursors, connected, sendCursor, publish, resetBase, absorb }
}
