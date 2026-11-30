import type { Editor } from './editor'
import { createCanvas, ctx2d, newShapeLayer, newTextLayer, type Layer } from './model'
import { boxCorners, drawLayerContent, flatten, layerBox, type Box } from './render'
import * as sel from './selection'

export interface PointerInfo {
  /** Document coordinates. */
  x: number
  y: number
  /** Viewport (screen) coordinates. */
  sx: number
  sy: number
  pressure: number
  pointerType: string
  shift: boolean
  alt: boolean
  ctrl: boolean
}

export interface ToolSession {
  move(p: PointerInfo): void
  up(p: PointerInfo): void
}

const HANDLE = 6

// --- Helpers ---------------------------------------------------------------------------

function selectMode(e: Editor, p: PointerInfo): sel.SelectMode {
  if (p.shift && p.alt) return 'intersect'
  if (p.shift) return 'add'
  if (p.alt) return 'subtract'
  return e.options.selectMode
}

function normRect(x1: number, y1: number, x2: number, y2: number, square: boolean) {
  let w = x2 - x1
  let h = y2 - y1
  if (square) {
    const s = Math.max(Math.abs(w), Math.abs(h))
    w = Math.sign(w || 1) * s
    h = Math.sign(h || 1) * s
  }
  return { x: Math.min(x1, x1 + w), y: Math.min(y1, y1 + h), w: Math.abs(w), h: Math.abs(h) }
}

/** Pixels used by the wand / bucket: active layer content or the merged image. */
function sampleSource(e: Editor): ImageData {
  const { width, height } = e.doc
  if (e.options.sampleMerged) return ctx2d(flatten(e.doc)).getImageData(0, 0, width, height)
  const c = createCanvas(width, height)
  const layer = e.active
  if (layer && layer.kind !== 'adjustment') drawLayerContent(ctx2d(c), layer)
  return ctx2d(c).getImageData(0, 0, width, height)
}

function maskBounds(mask: Uint8Array, width: number) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -1
  let maxY = -1
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p]) continue
    const x = p % width
    const y = (p - x) / width
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
  }
  return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
}

/** Topmost layer with visible content under a document point. */
export function hitLayer(e: Editor, x: number, y: number, kinds?: Layer['kind'][]): Layer | undefined {
  for (let i = e.doc.layers.length - 1; i >= 0; i--) {
    const l = e.doc.layers[i]
    if (!l.visible || l.kind === 'adjustment' || (kinds && !kinds.includes(l.kind))) continue
    if (l.kind === 'raster') {
      const lx = Math.floor(x - l.x)
      const ly = Math.floor(y - l.y)
      if (lx < 0 || ly < 0 || lx >= l.canvas.width || ly >= l.canvas.height) continue
      if (ctx2d(l.canvas).getImageData(lx, ly, 1, 1).data[3] > 10) return l
      continue
    }
    if (insideBox(layerBox(l, e.doc), x, y)) return l
  }
  return undefined
}

function toLocal(b: Box, x: number, y: number): [number, number] {
  const c = Math.cos(-b.rotation)
  const s = Math.sin(-b.rotation)
  const dx = x - b.cx
  const dy = y - b.cy
  return [dx * c - dy * s, dx * s + dy * c]
}

function insideBox(b: Box, x: number, y: number) {
  const [lx, ly] = toLocal(b, x, y)
  return Math.abs(lx) <= Math.abs(b.w) / 2 && Math.abs(ly) <= Math.abs(b.h) / 2
}

// --- Brush engine -----------------------------------------------------------------------

function makeDab(size: number, hardness: number, color: string, aliased: boolean): HTMLCanvasElement {
  const d = Math.max(1, Math.round(size))
  const c = createCanvas(d, d)
  const x = ctx2d(c)
  if (aliased) {
    const img = x.createImageData(d, d)
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16))
    const rad = d / 2
    for (let py = 0; py < d; py++) {
      for (let px = 0; px < d; px++) {
        if ((px + 0.5 - rad) ** 2 + (py + 0.5 - rad) ** 2 <= rad * rad || d <= 2) {
          const i = (py * d + px) * 4
          img.data[i] = r
          img.data[i + 1] = g
          img.data[i + 2] = b
          img.data[i + 3] = 255
        }
      }
    }
    x.putImageData(img, 0, 0)
    return c
  }
  const grad = x.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2)
  grad.addColorStop(0, color)
  grad.addColorStop(Math.min(0.99, Math.max(0, hardness)), color)
  grad.addColorStop(1, color + '00')
  x.fillStyle = grad
  x.beginPath()
  x.arc(d / 2, d / 2, d / 2, 0, Math.PI * 2)
  x.fill()
  return c
}

function paintSession(e: Editor, p: PointerInfo): ToolSession | null {
  const target = e.paintTarget()
  if ('error' in target) {
    e.toast(target.error, 'error')
    return null
  }
  const { width, height } = e.doc
  const eraser = e.tool === 'eraser'
  const pencil = e.tool === 'pencil'
  const stroke = createCanvas(width, height)
  const sc = ctx2d(stroke)
  const color = target.mask || eraser ? '#000000' : e.fg
  const baseSize = e.options.size
  const dabs = new Map<number, HTMLCanvasElement>()
  const dabFor = (size: number) => {
    const key = Math.max(1, Math.round(size))
    let d = dabs.get(key)
    if (!d) {
      d = makeDab(key, pencil ? 1 : e.options.hardness, color, pencil)
      dabs.set(key, d)
    }
    return d
  }
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const stamp = (x: number, y: number, pressure: number) => {
    const size = baseSize * pressure
    const dab = dabFor(size)
    const px = pencil ? Math.round(x - dab.width / 2) : x - dab.width / 2
    const py = pencil ? Math.round(y - dab.height / 2) : y - dab.height / 2
    sc.drawImage(dab, px, py)
    minX = Math.min(minX, px)
    minY = Math.min(minY, py)
    maxX = Math.max(maxX, px + dab.width)
    maxY = Math.max(maxY, py + dab.height)
  }
  const pressureOf = (q: PointerInfo) => (q.pointerType === 'pen' ? Math.max(0.08, q.pressure || 0.5) : 1)
  let last = { x: p.x, y: p.y }
  let carry = 0
  const lineTo = (x: number, y: number, pressure: number) => {
    const spacing = Math.max(pencil ? 1 : 0.5, baseSize * pressure * (pencil ? 0.25 : 0.12))
    const dx = x - last.x
    const dy = y - last.y
    const dist = Math.hypot(dx, dy)
    let t = spacing - carry
    while (t <= dist) {
      stamp(last.x + (dx * t) / dist, last.y + (dy * t) / dist, pressure)
      t += spacing
    }
    carry = dist - (t - spacing)
    last = { x, y }
  }

  if (p.shift && e.lastPaint) {
    last = { ...e.lastPaint }
    stamp(last.x, last.y, pressureOf(p))
    lineTo(p.x, p.y, pressureOf(p))
  } else {
    stamp(p.x, p.y, pressureOf(p))
  }

  e.preview = {
    layerId: e.activeId!,
    canvas: stroke,
    mode: target.mask && !eraser ? 'mask' : eraser ? 'erase' : 'paint',
    opacity: e.options.opacity,
    maskValue: target.mask ? luminanceOf(e.fg) : undefined,
    selection: e.selection,
  }
  e.requestRender()

  return {
    move(q) {
      lineTo(q.x, q.y, pressureOf(q))
      e.requestRender()
    },
    up() {
      e.preview = null
      e.lastPaint = { ...last }
      const rect = Number.isFinite(minX) ? { x: minX, y: minY, w: maxX - minX, h: maxY - minY } : null
      const label = eraser ? 'Gomme' : pencil ? 'Crayon' : 'Pinceau'
      e.applyToTarget(label, stroke, eraser ? 'erase' : 'paint', e.options.opacity, rect)
    },
  }
}

function luminanceOf(hex: string) {
  const n = parseInt(hex.slice(1, 7), 16)
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
}

// --- Free transform ------------------------------------------------------------------------

type Grab = { kind: 'move' } | { kind: 'rotate' } | { kind: 'scale'; hx: -1 | 0 | 1; hy: -1 | 0 | 1 }

/** Screen-space hit test against the transform box handles. */
export function transformGrab(e: Editor, p: PointerInfo): Grab | null {
  const t = e.transform
  if (!t?.handles) return null
  const { zoom, x: vx, y: vy } = e.view
  const toScreen = ([x, y]: [number, number]) => [x * zoom + vx, y * zoom + vy]
  const b = t.box
  for (const hx of [-1, 0, 1] as const) {
    for (const hy of [-1, 0, 1] as const) {
      if (hx === 0 && hy === 0) continue
      const lx = (hx * b.w) / 2
      const ly = (hy * b.h) / 2
      const dx = b.cx + lx * Math.cos(b.rotation) - ly * Math.sin(b.rotation)
      const dy = b.cy + lx * Math.sin(b.rotation) + ly * Math.cos(b.rotation)
      const [sx, sy] = toScreen([dx, dy])
      if (Math.abs(sx - p.sx) <= HANDLE + 3 && Math.abs(sy - p.sy) <= HANDLE + 3) return { kind: 'scale', hx, hy }
    }
  }
  if (insideBox(b, p.x, p.y)) return { kind: 'move' }
  return { kind: 'rotate' }
}

export function transformCursor(grab: Grab | null): string {
  if (!grab) return 'default'
  if (grab.kind === 'move') return 'move'
  if (grab.kind === 'rotate') return 'alias'
  return grab.hx !== 0 && grab.hy !== 0 ? (grab.hx === grab.hy ? 'nwse-resize' : 'nesw-resize') : grab.hx !== 0 ? 'ew-resize' : 'ns-resize'
}

function transformSession(e: Editor, p: PointerInfo, grab: Grab): ToolSession {
  const t = e.transform!
  const start = { ...t.box }
  const startAngle = Math.atan2(p.y - start.cy, p.x - start.cx)
  return {
    move(q) {
      let box: Box
      if (grab.kind === 'move') {
        box = { ...start, cx: start.cx + q.x - p.x, cy: start.cy + q.y - p.y }
      } else if (grab.kind === 'rotate') {
        let r = start.rotation + Math.atan2(q.y - start.cy, q.x - start.cx) - startAngle
        if (q.shift) r = Math.round(r / (Math.PI / 12)) * (Math.PI / 12)
        box = { ...start, rotation: r }
      } else {
        // Anchor = opposite handle, in box-local coordinates.
        const ax = (-grab.hx * start.w) / 2
        const ay = (-grab.hy * start.h) / 2
        const [lx, ly] = toLocal(start, q.x, q.y)
        let w = grab.hx === 0 ? start.w : (lx - ax) * grab.hx
        let h = grab.hy === 0 ? start.h : (ly - ay) * grab.hy
        if (q.shift && grab.hx !== 0 && grab.hy !== 0) {
          const k = Math.max(w / start.w, h / start.h)
          w = start.w * k
          h = start.h * k
        }
        w = Math.max(1, w)
        h = Math.max(1, h)
        // New centre: anchor + half the new size towards the dragged handle.
        const cxl = ax + (grab.hx === 0 ? 0 : (grab.hx * w) / 2)
        const cyl = ay + (grab.hy === 0 ? 0 : (grab.hy * h) / 2)
        const ccx = grab.hx === 0 ? 0 : cxl
        const ccy = grab.hy === 0 ? 0 : cyl
        const c = Math.cos(start.rotation)
        const s = Math.sin(start.rotation)
        box = { ...start, w, h, cx: start.cx + ccx * c - ccy * s, cy: start.cy + ccx * s + ccy * c }
      }
      e.transform = { ...t, box }
      e.changed(false)
    },
    up() {
      if (!t.handles) e.commitTransform()
    },
  }
}

// --- Entry point --------------------------------------------------------------------------

export function beginTool(e: Editor, p: PointerInfo): ToolSession | null {
  // An active free transform captures the pointer first.
  const grab = transformGrab(e, p)
  if (grab) return transformSession(e, p, grab)

  switch (e.tool) {
    case 'brush':
    case 'pencil':
    case 'eraser':
      return paintSession(e, p)

    case 'hand': {
      const v0 = { ...e.view }
      return {
        move: (q) => e.setView({ ...v0, x: v0.x + q.sx - p.sx, y: v0.y + q.sy - p.sy }),
        up: () => {},
      }
    }

    case 'zoom':
      e.zoomAt(p.alt ? 1 / 1.5 : 1.5, p.sx, p.sy)
      return null

    case 'eyedropper': {
      const flat = ctx2d(flatten(e.doc))
      const pick = (q: PointerInfo) => {
        const x = Math.floor(q.x)
        const y = Math.floor(q.y)
        if (x < 0 || y < 0 || x >= e.doc.width || y >= e.doc.height) return
        const [r, g, b, a] = flat.getImageData(x, y, 1, 1).data
        if (a === 0) return
        const hex = '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')
        e.setColor(q.alt ? 'bg' : 'fg', hex)
      }
      pick(p)
      return { move: pick, up: () => {} }
    }

    case 'move': {
      if (e.options.autoSelect || p.ctrl) {
        const hit = hitLayer(e, p.x, p.y)
        if (hit) e.setActive(hit.id)
      }
      const layer = e.active
      if (!layer || layer.kind === 'adjustment') return null
      if (layer.locked) {
        e.toast('Le calque est verrouillé.', 'error')
        return null
      }
      const box = layerBox(layer, e.doc)
      e.transform = { layerId: layer.id, original: box, box: { ...box }, handles: false }
      return transformSession(e, p, { kind: 'move' })
    }

    case 'marquee-rect':
    case 'marquee-ellipse': {
      const mode = selectMode(e, p)
      const type = e.tool === 'marquee-rect' ? 'rect' : 'ellipse'
      let r = { x: p.x, y: p.y, w: 0, h: 0 }
      return {
        move(q) {
          r = normRect(p.x, p.y, q.x, q.y, q.shift && mode === 'replace')
          e.overlay = { type, ...r }
          e.changed(false)
        },
        up() {
          e.overlay = null
          if (r.w < 2 || r.h < 2) {
            if (mode === 'replace') e.deselect()
            else e.changed(false)
            return
          }
          const shape = sel.shapeCanvas({ type, ...r }, e.doc.width, e.doc.height)
          e.setSelection(sel.combine(e.selection, shape, mode), type === 'rect' ? 'Rectangle de sélection' : 'Ellipse de sélection')
        },
      }
    }

    case 'lasso': {
      const mode = selectMode(e, p)
      const points: [number, number][] = [[p.x, p.y]]
      return {
        move(q) {
          const [lx, ly] = points[points.length - 1]
          if (Math.hypot(q.x - lx, q.y - ly) * e.view.zoom < 2) return
          points.push([q.x, q.y])
          e.overlay = { type: 'polygon', points: [...points] }
          e.changed(false)
        },
        up() {
          e.overlay = null
          if (points.length < 3) {
            if (mode === 'replace') e.deselect()
            else e.changed(false)
            return
          }
          const shape = sel.shapeCanvas({ type: 'polygon', points }, e.doc.width, e.doc.height)
          e.setSelection(sel.combine(e.selection, shape, mode), 'Lasso')
        },
      }
    }

    case 'wand': {
      const mode = selectMode(e, p)
      const data = sampleSource(e)
      const mask = sel.floodMask(data, Math.floor(p.x), Math.floor(p.y), e.options.tolerance, e.options.contiguous)
      if (!maskBounds(mask, e.doc.width)) return null
      const shape = sel.maskToCanvas(mask, e.doc.width, e.doc.height)
      e.setSelection(sel.combine(e.selection, shape, mode), 'Baguette magique')
      return null
    }

    case 'bucket': {
      const target = e.paintTarget()
      if ('error' in target) {
        e.toast(target.error, 'error')
        return null
      }
      const data = sampleSource(e)
      const mask = sel.floodMask(data, Math.floor(p.x), Math.floor(p.y), e.options.tolerance, e.options.contiguous)
      const rect = maskBounds(mask, e.doc.width)
      if (!rect) return null
      const src = sel.maskToCanvas(mask, e.doc.width, e.doc.height)
      const c = ctx2d(src)
      c.globalCompositeOperation = 'source-in'
      c.fillStyle = target.mask ? '#000' : e.fg
      c.fillRect(0, 0, src.width, src.height)
      e.applyToTarget('Pot de peinture', src, 'paint', e.options.opacity, rect)
      return null
    }

    case 'gradient': {
      const target = e.paintTarget()
      if ('error' in target) {
        e.toast(target.error, 'error')
        return null
      }
      const { width, height } = e.doc
      const canvas = createCanvas(width, height)
      const c = ctx2d(canvas)
      const fg = target.mask ? '#000000' : e.fg
      const bg = target.mask ? '#00000000' : e.bg
      let end = { x: p.x, y: p.y }
      const draw = () => {
        const g =
          e.options.gradient === 'radial'
            ? c.createRadialGradient(p.x, p.y, 0, p.x, p.y, Math.max(1, Math.hypot(end.x - p.x, end.y - p.y)))
            : c.createLinearGradient(p.x, p.y, end.x, end.y)
        g.addColorStop(0, fg)
        g.addColorStop(1, bg)
        c.clearRect(0, 0, width, height)
        c.fillStyle = g
        c.fillRect(0, 0, width, height)
      }
      return {
        move(q) {
          end = { x: q.x, y: q.y }
          if (q.shift) {
            // Snap to 45°.
            const a = Math.round(Math.atan2(end.y - p.y, end.x - p.x) / (Math.PI / 4)) * (Math.PI / 4)
            const d = Math.hypot(end.x - p.x, end.y - p.y)
            end = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d }
          }
          draw()
          e.overlay = { type: 'line', x1: p.x, y1: p.y, x2: end.x, y2: end.y }
          e.preview = {
            layerId: e.activeId!,
            canvas,
            mode: target.mask ? 'mask' : 'paint',
            opacity: e.options.opacity,
            maskValue: target.mask ? luminanceOf(e.fg) : undefined,
            selection: e.selection,
          }
          e.changed(false)
        },
        up() {
          e.overlay = null
          e.preview = null
          if (Math.hypot(end.x - p.x, end.y - p.y) < 2) {
            e.changed(false)
            return
          }
          e.applyToTarget('Dégradé', canvas, 'paint', e.options.opacity, { x: 0, y: 0, w: width, h: height })
        },
      }
    }

    case 'crop': {
      const current = e.crop
      if (current && p.x >= current.x && p.y >= current.y && p.x <= current.x + current.w && p.y <= current.y + current.h) {
        const start = { ...current }
        return {
          move(q) {
            e.crop = { ...start, x: Math.round(start.x + q.x - p.x), y: Math.round(start.y + q.y - p.y) }
            e.changed(false)
          },
          up: () => {},
        }
      }
      return {
        move(q) {
          const r = normRect(p.x, p.y, q.x, q.y, q.shift)
          e.crop = { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.w), h: Math.round(r.h) }
          e.changed(false)
        },
        up() {
          if (e.crop && (e.crop.w < 2 || e.crop.h < 2)) {
            e.crop = null
            e.changed(false)
          }
        },
      }
    }

    case 'text': {
      const hit = hitLayer(e, p.x, p.y, ['text'])
      if (hit) {
        e.setActive(hit.id)
        e.focusTextId = hit.id
        e.changed(false)
        return null
      }
      const layer = newTextLayer('Texte', Math.round(p.x), Math.round(p.y), e.fg)
      layer.fontSize = Math.max(12, Math.round(Math.min(e.doc.width, e.doc.height) / 12))
      e.addLayer(layer, 'Calque de texte')
      e.focusTextId = layer.id
      return null
    }

    case 'shape-rect':
    case 'shape-ellipse': {
      const type = e.tool === 'shape-rect' ? 'rect' : 'ellipse'
      let r = { x: p.x, y: p.y, w: 0, h: 0 }
      return {
        move(q) {
          r = normRect(p.x, p.y, q.x, q.y, q.shift)
          e.overlay = { type, ...r }
          e.changed(false)
        },
        up() {
          e.overlay = null
          if (r.w < 2 || r.h < 2) {
            e.changed(false)
            return
          }
          const layer = newShapeLayer(type, Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h), e.fg)
          if (e.options.shapeStroke) {
            layer.stroke = e.bg
            layer.strokeWidth = e.options.strokeWidth
          }
          e.addLayer(layer, type === 'rect' ? 'Rectangle' : 'Ellipse')
        },
      }
    }
  }
}

export { boxCorners }
