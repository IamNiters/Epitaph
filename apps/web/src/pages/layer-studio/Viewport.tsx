import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Check, Grid3x3, Maximize2, Minus, Plus, Ruler, X } from 'lucide-react'
import type { Editor } from './editor'
import { ctx2d } from './model'
import { boxCorners, composite } from './render'
import { drawAnts } from './selection'
import { RulersOverlay } from './studioPanels'
import { beginTool, transformCursor, transformGrab, type PointerInfo, type ToolSession } from './tools'

interface ViewportProps {
  editor: Editor
  revision: number
  onDropFiles: (files: File[]) => void
  /** Space bar held: temporary hand tool. */
  spaceHeld: boolean
  showRulers: boolean
  showGrid: boolean
  compareOriginal: boolean
  onToggleRulers: () => void
  onToggleGrid: () => void
  onZoom: (factor: number) => void
  onFit: (actualPixels?: boolean) => void
}

const PAINT_TOOLS = new Set(['brush', 'pencil', 'eraser'])

export function Viewport({
  editor: e,
  revision,
  onDropFiles,
  spaceHeld,
  showRulers,
  showGrid,
  compareOriginal,
  onToggleRulers,
  onToggleGrid,
  onZoom,
  onFit,
}: ViewportProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const docCanvas = useRef<HTMLCanvasElement>(null)
  const antsCanvas = useRef<HTMLCanvasElement>(null)
  const overlayRef = useRef<HTMLCanvasElement>(null)
  const brushRingRef = useRef<HTMLDivElement>(null)
  const session = useRef<ToolSession | null>(null)
  const pointer = useRef<{ sx: number; sy: number } | null>(null)
  const [cursor, setCursor] = useState('default')
  const [dragOver, setDragOver] = useState(false)
  const [vpSize, setVpSize] = useState({ w: 0, h: 0 })
  const fitted = useRef('')

  const getDocProjection = useCallback(() => {
    const wrap = wrapRef.current
    const doc = docCanvas.current
    if (!wrap) return { ox: e.view.x, oy: e.view.y, sx: e.view.zoom, sy: e.view.zoom, w: 0, h: 0 }
    const wrapRect = wrap.getBoundingClientRect()
    const docRect = doc?.getBoundingClientRect()
    if (docRect && docRect.width > 0 && docRect.height > 0 && e.doc.width > 0 && e.doc.height > 0) {
      return {
        ox: docRect.left - wrapRect.left,
        oy: docRect.top - wrapRect.top,
        sx: docRect.width / e.doc.width,
        sy: docRect.height / e.doc.height,
        w: wrapRect.width,
        h: wrapRect.height,
      }
    }
    return { ox: e.view.x, oy: e.view.y, sx: e.view.zoom, sy: e.view.zoom, w: wrapRect.width, h: wrapRect.height }
  }, [e])

  const toInfo = useCallback(
    (ev: { clientX: number; clientY: number; pressure?: number; pointerType?: string; shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean }): PointerInfo => {
      const rect = wrapRef.current!.getBoundingClientRect()
      const sx = ev.clientX - rect.left
      const sy = ev.clientY - rect.top
      const docRect = docCanvas.current?.getBoundingClientRect()
      const x =
        docRect && docRect.width > 0 && e.doc.width > 0
          ? ((ev.clientX - docRect.left) / docRect.width) * e.doc.width
          : (sx - e.view.x) / e.view.zoom
      const y =
        docRect && docRect.height > 0 && e.doc.height > 0
          ? ((ev.clientY - docRect.top) / docRect.height) * e.doc.height
          : (sy - e.view.y) / e.view.zoom
      return {
        sx,
        sy,
        x,
        y,
        pressure: ev.pressure ?? 0.5,
        pointerType: ev.pointerType ?? 'mouse',
        shift: ev.shiftKey,
        alt: ev.altKey,
        ctrl: ev.ctrlKey || ev.metaKey,
      }
    },
    [e],
  )

  const syncBrushRing = useCallback(() => {
    const ring = brushRingRef.current
    if (!ring) return
    const p = pointer.current
    if (!p || !PAINT_TOOLS.has(e.tool) || spaceHeld || e.transform?.handles) {
      ring.style.display = 'none'
      return
    }
    const proj = getDocProjection()
    const diameter = e.options.size * proj.sx
    if (diameter <= 6) {
      ring.style.display = 'none'
      return
    }
    ring.style.display = 'block'
    ring.style.width = `${diameter}px`
    ring.style.height = `${diameter}px`
    ring.style.transform = `translate3d(${p.sx - diameter / 2}px, ${p.sy - diameter / 2}px, 0)`
  }, [e, spaceHeld, getDocProjection])

  // --- Overlay (screen space) -------------------------------------------------------------

  const drawOverlay = useCallback(() => {
    syncBrushRing()
    const canvas = overlayRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return
    const dpr = window.devicePixelRatio || 1
    const proj = getDocProjection()
    const w = proj.w || wrap.clientWidth
    const h = proj.h || wrap.clientHeight
    if (w < 1 || h < 1) return
    const bw = Math.max(1, Math.round(w * dpr))
    const bh = Math.max(1, Math.round(h * dpr))
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw
      canvas.height = bh
    }
    const c = ctx2d(canvas)
    c.setTransform(bw / w, 0, 0, bh / h, 0, 0)
    c.clearRect(0, 0, w, h)
    const zoom = proj.sx
    const vx = proj.ox
    const vy = proj.oy
    const S = (x: number, y: number): [number, number] => [x * proj.sx + vx, y * proj.sy + vy]

    // Optional composition grid over document bounds.
    if (showGrid) {
      const [dx1, dy1] = S(0, 0)
      const [dx2, dy2] = S(e.doc.width, e.doc.height)
      const step = zoom >= 3 ? 16 : zoom >= 1 ? 64 : zoom >= 0.45 ? 128 : 256
      c.save()
      c.beginPath()
      c.rect(dx1, dy1, dx2 - dx1, dy2 - dy1)
      c.clip()
      c.lineWidth = 1
      c.strokeStyle = 'rgba(255, 130, 101, 0.28)'
      c.beginPath()
      for (let gx = step; gx < e.doc.width; gx += step) {
        const sx = Math.round(gx * zoom + vx) + 0.5
        c.moveTo(sx, dy1)
        c.lineTo(sx, dy2)
      }
      for (let gy = step; gy < e.doc.height; gy += step) {
        const sy = Math.round(gy * zoom + vy) + 0.5
        c.moveTo(dx1, sy)
        c.lineTo(dx2, sy)
      }
      c.stroke()
      c.restore()
    }
    const dashed = (draw: () => void) => {
      c.lineWidth = 1
      c.setLineDash([])
      c.strokeStyle = '#000'
      draw()
      c.stroke()
      c.setLineDash([4, 4])
      c.strokeStyle = '#fff'
      c.stroke()
      c.setLineDash([])
    }

    // Crop: dim outside, frame + thirds.
    if (e.crop) {
      const [x1, y1] = S(e.crop.x, e.crop.y)
      const [x2, y2] = S(e.crop.x + e.crop.w, e.crop.y + e.crop.h)
      c.fillStyle = 'rgba(10,10,12,0.5)'
      c.beginPath()
      c.rect(0, 0, w, h)
      c.rect(x1, y1, x2 - x1, y2 - y1)
      c.fill('evenodd')
      c.strokeStyle = '#fff'
      c.lineWidth = 1.5
      c.strokeRect(x1, y1, x2 - x1, y2 - y1)
      c.lineWidth = 0.75
      c.strokeStyle = 'rgba(255,255,255,0.6)'
      for (const k of [1 / 3, 2 / 3]) {
        c.beginPath()
        c.moveTo(x1 + (x2 - x1) * k, y1)
        c.lineTo(x1 + (x2 - x1) * k, y2)
        c.moveTo(x1, y1 + (y2 - y1) * k)
        c.lineTo(x2, y1 + (y2 - y1) * k)
        c.stroke()
      }
    }

    // Tool preview shapes.
    const o = e.overlay
    if (o) {
      dashed(() => {
        c.beginPath()
        if (o.type === 'rect') {
          const [x1, y1] = S(o.x, o.y)
          c.rect(x1 + 0.5, y1 + 0.5, o.w * zoom, o.h * zoom)
        } else if (o.type === 'ellipse') {
          const [cx, cy] = S(o.x + o.w / 2, o.y + o.h / 2)
          c.ellipse(cx, cy, (o.w * zoom) / 2, (o.h * zoom) / 2, 0, 0, Math.PI * 2)
        } else if (o.type === 'polygon') {
          o.points.forEach(([px, py], i) => {
            const [x, y] = S(px, py)
            if (i === 0) c.moveTo(x, y)
            else c.lineTo(x, y)
          })
        } else if (o.type === 'line') {
          const [x1, y1] = S(o.x1, o.y1)
          const [x2, y2] = S(o.x2, o.y2)
          c.moveTo(x1, y1)
          c.lineTo(x2, y2)
        }
      })
    }

    // Free transform box + handles.
    const t = e.transform
    if (t?.handles) {
      const pts = boxCorners(t.box).map(([x, y]) => S(x, y))
      c.strokeStyle = '#ff8265'
      c.lineWidth = 1.5
      c.beginPath()
      pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)))
      c.closePath()
      c.stroke()
      const mids = pts.map(([x, y], i) => {
        const [nx, ny] = pts[(i + 1) % 4]
        return [(x + nx) / 2, (y + ny) / 2]
      })
      for (const [x, y] of [...pts, ...mids]) {
        c.fillStyle = '#fff'
        c.fillRect(x - 4, y - 4, 8, 8)
        c.strokeRect(x - 4, y - 4, 8, 8)
      }
      const [cx, cy] = S(t.box.cx, t.box.cy)
      c.beginPath()
      c.arc(cx, cy, 3, 0, Math.PI * 2)
      c.stroke()
    }

    // Small brush crosshair fallback (larger rings are rendered via .ls-brush-cursor DOM element).
    const p = pointer.current
    if (p && PAINT_TOOLS.has(e.tool) && !spaceHeld && !e.transform?.handles) {
      const r = (e.options.size * zoom) / 2
      if (r <= 3) {
        c.strokeStyle = '#000'
        c.beginPath()
        c.moveTo(p.sx - 6, p.sy)
        c.lineTo(p.sx + 6, p.sy)
        c.moveTo(p.sx, p.sy - 6)
        c.lineTo(p.sx, p.sy + 6)
        c.stroke()
      }
    }
  }, [e, spaceHeld, showGrid, getDocProjection, syncBrushRing])

  // Composite + overlay on every editor render request.
  useEffect(() => {
    e.onRender = () => {
      if (docCanvas.current) {
        const renderDoc =
          compareOriginal && e.doc.layers.length > 0 ? { ...e.doc, layers: [{ ...e.doc.layers[0], visible: true, opacity: 1 }] } : e.doc
        composite(docCanvas.current, renderDoc, compareOriginal ? undefined : { preview: e.preview, transform: e.transform })
      }
      drawOverlay()
    }
    e.requestRender()
    return () => {
      e.onRender = null
    }
  }, [e, drawOverlay, compareOriginal])

  // Marching ants.
  useEffect(() => {
    const ants = antsCanvas.current
    if (!ants) return
    ants.width = e.doc.width
    ants.height = e.doc.height
    const edges = e.selectionEdges
    if (edges.length === 0) {
      ctx2d(ants).clearRect(0, 0, ants.width, ants.height)
      return
    }
    let phase = 0
    drawAnts(ants, edges, e.doc.width, phase)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || edges.length > 400_000) return
    const id = window.setInterval(() => {
      phase = (phase + 1) % 8
      drawAnts(ants, edges, e.doc.width, phase)
    }, 160)
    return () => window.clearInterval(id)
  }, [e, e.selectionEdges, e.doc.width, e.doc.height])

  // Keep brush ring synced after any React render (zoom, tool switch, size change).
  useLayoutEffect(() => {
    syncBrushRing()
  }, [revision, syncBrushRing])

  // Fit the document when a new one is loaded or its size changes.
  useLayoutEffect(() => {
    const wrap = wrapRef.current
    const key = `${e.doc.width}x${e.doc.height}:${e.loadCount}`
    if (!wrap || fitted.current === key) return
    fitted.current = key
    e.fit(wrap.clientWidth, wrap.clientHeight)
  }, [e, revision])

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const syncSize = () => {
      setVpSize({ w: wrap.clientWidth, h: wrap.clientHeight })
      drawOverlay()
    }
    syncSize()
    const ro = new ResizeObserver(syncSize)
    ro.observe(wrap)
    return () => ro.disconnect()
  }, [drawOverlay])

  // Wheel: Ctrl/⌘ or Alt + wheel zooms, otherwise scrolls.
  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault()
      const rect = wrap.getBoundingClientRect()
      if (ev.ctrlKey || ev.metaKey || ev.altKey) {
        e.zoomAt(Math.exp(-ev.deltaY * 0.0025), ev.clientX - rect.left, ev.clientY - rect.top)
      } else {
        const dx = ev.shiftKey ? ev.deltaY : ev.deltaX
        const dy = ev.shiftKey ? 0 : ev.deltaY
        e.setView({ ...e.view, x: e.view.x - dx, y: e.view.y - dy })
      }
    }
    wrap.addEventListener('wheel', onWheel, { passive: false })
    return () => wrap.removeEventListener('wheel', onWheel)
  }, [e])

  // --- Pointer handling ------------------------------------------------------------------

  function cursorFor(info: PointerInfo | null): string {
    if (spaceHeld || e.tool === 'hand') return session.current ? 'grabbing' : 'grab'
    if (info && e.transform?.handles) return transformCursor(transformGrab(e, info))
    switch (e.tool) {
      case 'brush':
      case 'pencil':
      case 'eraser':
        return (e.options.size * e.view.zoom) / 2 > 3 ? 'none' : 'crosshair'
      case 'move':
        return 'move'
      case 'zoom':
        return info?.alt ? 'zoom-out' : 'zoom-in'
      case 'text':
        return 'text'
      case 'eyedropper':
        return 'copy'
      default:
        return 'crosshair'
    }
  }

  function onPointerDown(ev: ReactPointerEvent<HTMLDivElement>) {
    if (ev.button === 2) return
    wrapRef.current?.setPointerCapture(ev.pointerId)
    const info = toInfo(ev)
    pointer.current = { sx: info.sx, sy: info.sy }
    syncBrushRing()
    if (ev.button === 1 || spaceHeld) {
      const v0 = { ...e.view }
      session.current = {
        move: (q) => e.setView({ ...v0, x: v0.x + q.sx - info.sx, y: v0.y + q.sy - info.sy }),
        up: () => {},
      }
    } else {
      session.current = beginTool(e, info)
    }
    setCursor(cursorFor(info))
  }

  function onPointerMove(ev: ReactPointerEvent<HTMLDivElement>) {
    const info = toInfo(ev)
    pointer.current = { sx: info.sx, sy: info.sy }
    e.setCursor({ x: Math.floor(info.x), y: Math.floor(info.y) })
    if (session.current) {
      // Coalesced events give smoother strokes with pens; filter out bogus/0,0 driver points.
      const raw = ev.nativeEvent.getCoalescedEvents?.() ?? []
      const valid = raw.filter(
        (ce) =>
          Number.isFinite(ce.clientX) &&
          Number.isFinite(ce.clientY) &&
          !(ce.clientX === 0 && ce.clientY === 0 && (ev.clientX !== 0 || ev.clientY !== 0)) &&
          Math.hypot(ce.clientX - ev.clientX, ce.clientY - ev.clientY) < 400,
      )
      if (valid.length > 1) {
        for (const ce of valid) session.current.move(toInfo(ce))
      } else {
        session.current.move(info)
      }
    } else {
      setCursor(cursorFor(info))
    }
    drawOverlay()
  }

  function onPointerUp(ev: ReactPointerEvent<HTMLDivElement>) {
    const s = session.current
    session.current = null
    if (s) s.up(toInfo(ev))
    setCursor(cursorFor(toInfo(ev)))
  }

  const pixelated = e.view.zoom >= 2

  return (
    <div
      ref={wrapRef}
      className="ls-viewport"
      style={{ cursor }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={() => {
        pointer.current = null
        if (!session.current) e.setCursor(null)
        drawOverlay()
      }}
      onContextMenu={(ev) => ev.preventDefault()}
      onDragOver={(ev) => {
        if (ev.dataTransfer.types.includes('Files')) {
          ev.preventDefault()
          setDragOver(true)
        }
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(ev) => {
        ev.preventDefault()
        setDragOver(false)
        const files = Array.from(ev.dataTransfer.files).filter((f) => f.type.startsWith('image/'))
        if (files.length) onDropFiles(files)
      }}
      aria-label="Zone de travail"
      role="application"
    >
      <div
        className="ls-doc"
        data-pixelated={pixelated}
        style={{
          width: e.doc.width,
          height: e.doc.height,
          transform: `translate(${e.view.x}px, ${e.view.y}px) scale(${e.view.zoom})`,
        }}
      >
        <canvas ref={docCanvas} width={e.doc.width} height={e.doc.height} />
        <canvas ref={antsCanvas} width={e.doc.width} height={e.doc.height} style={{ imageRendering: 'pixelated' }} />
      </div>
      <canvas ref={overlayRef} className="ls-overlay" />
      <div ref={brushRingRef} className="ls-brush-cursor" aria-hidden="true" />
      {showRulers && <RulersOverlay editor={e} width={vpSize.w} height={vpSize.h} revision={revision} />}

      {compareOriginal && <div className="ls-compare-badge">Aperçu calque d’origine</div>}

      {/* Floating bottom-left Canvas Zoom & Guides HUD */}
      <div className="ls-canvas-hud" data-rulers={showRulers} onPointerDown={(ev) => ev.stopPropagation()}>
        <button type="button" className="ls-hud-btn" title="Zoom arrière (Ctrl+-)" aria-label="Zoom arrière" onClick={() => onZoom(0.8)}>
          <Minus size={13} />
        </button>
        <button type="button" className="ls-hud-btn" title="Pixels réels 100 % (Ctrl+1)" onClick={() => onFit(true)}>
          {Math.round(e.view.zoom * 100)}%
        </button>
        <button type="button" className="ls-hud-btn" title="Zoom avant (Ctrl++)" aria-label="Zoom avant" onClick={() => onZoom(1.25)}>
          <Plus size={13} />
        </button>
        <span className="ls-hud-sep" />
        <button type="button" className="ls-hud-btn" title="Ajuster à l’écran (Ctrl+0)" aria-label="Ajuster à l’écran" onClick={() => onFit(false)}>
          <Maximize2 size={12} />
        </button>
        <button
          type="button"
          className="ls-hud-btn"
          aria-pressed={showRulers}
          title="Règles (Ctrl+R)"
          aria-label="Afficher ou masquer les règles"
          onClick={onToggleRulers}
        >
          <Ruler size={12} />
        </button>
        <button
          type="button"
          className="ls-hud-btn"
          aria-pressed={showGrid}
          title="Grille de composition"
          aria-label="Afficher ou masquer la grille"
          onClick={onToggleGrid}
        >
          <Grid3x3 size={12} />
        </button>
      </div>

      {e.transform?.handles && (
        <div className="ls-transformbar" onPointerDown={(ev) => ev.stopPropagation()}>
          <span className="ls-muted">Transformation — Maj : proportions / 15°</span>
          <button type="button" className="ls-btn ls-btn-primary" onClick={() => e.commitTransform()}>
            <Check size={13} /> Valider (Entrée)
          </button>
          <button type="button" className="ls-btn" onClick={() => e.cancelTransform()}>
            <X size={13} /> Annuler
          </button>
        </div>
      )}
      {e.crop && e.crop.w > 1 && (
        <div className="ls-transformbar" onPointerDown={(ev) => ev.stopPropagation()}>
          <span className="ls-muted">
            Recadrage {e.crop.w} × {e.crop.h} px
          </span>
          <button type="button" className="ls-btn ls-btn-primary" onClick={() => e.cropTo(e.crop!)}>
            <Check size={13} /> Recadrer (Entrée)
          </button>
          <button
            type="button"
            className="ls-btn"
            onClick={() => {
              e.crop = null
              e.changed(false)
            }}
          >
            <X size={13} /> Annuler
          </button>
        </div>
      )}
      {dragOver && <div className="ls-drop">Déposez l’image pour l’ajouter comme calque</div>}
      {e.message && (
        <div role="status" className="ls-toast" data-tone={e.message.tone}>
          {e.message.text}
        </div>
      )}
    </div>
  )
}
