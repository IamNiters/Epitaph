import { createCanvas, ctx2d, type Adjustment, type DocState, type Layer, type ShapeLayer, type TextLayer } from './model'

/** Oriented box: centre, size, rotation (radians). Used by free transform. */
export interface Box {
  cx: number
  cy: number
  w: number
  h: number
  rotation: number
}

// --- Text measurement ------------------------------------------------------------

let measureCtx: CanvasRenderingContext2D | null = null

export function fontOf(layer: TextLayer): string {
  return `${layer.italic ? 'italic ' : ''}${layer.fontWeight} ${layer.fontSize}px "${layer.fontFamily}", sans-serif`
}

/** Natural (unscaled) size of a text layer. */
export function measureText(layer: TextLayer): { w: number; h: number; lines: string[]; widths: number[] } {
  measureCtx ??= ctx2d(createCanvas(1, 1))
  measureCtx.font = fontOf(layer)
  const lines = layer.text.split('\n')
  const widths = lines.map((l) => measureCtx!.measureText(l || ' ').width)
  return {
    w: Math.max(1, ...widths),
    h: Math.max(1, lines.length * layer.fontSize * layer.lineHeight),
    lines,
    widths,
  }
}

export function layerBox(layer: Layer, doc: Pick<DocState, 'width' | 'height'>): Box {
  switch (layer.kind) {
    case 'raster':
      return { cx: layer.x + layer.canvas.width / 2, cy: layer.y + layer.canvas.height / 2, w: layer.canvas.width, h: layer.canvas.height, rotation: 0 }
    case 'text': {
      const m = measureText(layer)
      const w = m.w * layer.scaleX
      const h = m.h * layer.scaleY
      return { cx: layer.x + w / 2, cy: layer.y + h / 2, w, h, rotation: layer.rotation }
    }
    case 'shape':
      return { cx: layer.x + layer.w / 2, cy: layer.y + layer.h / 2, w: layer.w, h: layer.h, rotation: layer.rotation }
    case 'adjustment':
      return { cx: doc.width / 2, cy: doc.height / 2, w: doc.width, h: doc.height, rotation: 0 }
  }
}

/** Applies a transformed box to a vector layer (raster is handled destructively). */
export function withBox(layer: Layer, box: Box): Layer {
  if (layer.kind === 'text') {
    const m = measureText(layer)
    return {
      ...layer,
      scaleX: box.w / m.w,
      scaleY: box.h / m.h,
      x: box.cx - box.w / 2,
      y: box.cy - box.h / 2,
      rotation: box.rotation,
    }
  }
  if (layer.kind === 'shape') {
    return { ...layer, w: box.w, h: box.h, x: box.cx - box.w / 2, y: box.cy - box.h / 2, rotation: box.rotation }
  }
  return layer
}

/** Corners of a box in document space (tl, tr, br, bl). */
export function boxCorners(b: Box): [number, number][] {
  const c = Math.cos(b.rotation)
  const s = Math.sin(b.rotation)
  return ([
    [-b.w / 2, -b.h / 2],
    [b.w / 2, -b.h / 2],
    [b.w / 2, b.h / 2],
    [-b.w / 2, b.h / 2],
  ] as [number, number][]).map(([x, y]) => [b.cx + x * c - y * s, b.cy + x * s + y * c])
}

// --- Drawing individual layers --------------------------------------------------

function drawText(ctx: CanvasRenderingContext2D, layer: TextLayer, box?: Box) {
  const m = measureText(layer)
  const b = box ?? layerBox(layer, { width: 0, height: 0 })
  ctx.save()
  ctx.translate(b.cx, b.cy)
  ctx.rotate(b.rotation)
  ctx.scale(b.w / m.w, b.h / m.h)
  ctx.translate(-m.w / 2, -m.h / 2)
  ctx.font = fontOf(layer)
  ctx.fillStyle = layer.color
  ctx.textBaseline = 'top'
  m.lines.forEach((line, i) => {
    const x = layer.align === 'left' ? 0 : layer.align === 'center' ? (m.w - m.widths[i]) / 2 : m.w - m.widths[i]
    ctx.fillText(line, x, i * layer.fontSize * layer.lineHeight + (layer.fontSize * (layer.lineHeight - 1)) / 2)
  })
  ctx.restore()
}

function drawShape(ctx: CanvasRenderingContext2D, layer: ShapeLayer, box?: Box) {
  const b = box ?? layerBox(layer, { width: 0, height: 0 })
  ctx.save()
  ctx.translate(b.cx, b.cy)
  ctx.rotate(b.rotation)
  ctx.beginPath()
  if (layer.shape === 'ellipse') {
    ctx.ellipse(0, 0, Math.abs(b.w) / 2, Math.abs(b.h) / 2, 0, 0, Math.PI * 2)
  } else if (layer.radius > 0) {
    ctx.roundRect(-b.w / 2, -b.h / 2, b.w, b.h, Math.min(layer.radius, Math.abs(b.w) / 2, Math.abs(b.h) / 2))
  } else {
    ctx.rect(-b.w / 2, -b.h / 2, b.w, b.h)
  }
  if (layer.fill) {
    ctx.fillStyle = layer.fill
    ctx.fill()
  }
  if (layer.stroke && layer.strokeWidth > 0) {
    ctx.strokeStyle = layer.stroke
    ctx.lineWidth = layer.strokeWidth
    ctx.stroke()
  }
  ctx.restore()
}

/** Draws a non-adjustment layer's own content in document space (no mask, no opacity). */
export function drawLayerContent(ctx: CanvasRenderingContext2D, layer: Layer, box?: Box) {
  if (layer.kind === 'raster') {
    if (box) {
      ctx.save()
      ctx.translate(box.cx, box.cy)
      ctx.rotate(box.rotation)
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(layer.canvas, -box.w / 2, -box.h / 2, box.w, box.h)
      ctx.restore()
    } else {
      ctx.drawImage(layer.canvas, layer.x, layer.y)
    }
  } else if (layer.kind === 'text') {
    drawText(ctx, layer, box)
  } else if (layer.kind === 'shape') {
    drawShape(ctx, layer, box)
  }
}

// --- Adjustments ------------------------------------------------------------------

function lut(fn: (v: number) => number): Uint8ClampedArray {
  const t = new Uint8ClampedArray(256)
  for (let i = 0; i < 256; i++) t[i] = fn(i)
  return t
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) / 6 : max === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6
  return [h, s, l]
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l * 255, l * 255, l * 255]
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const f = (t: number) => {
    if (t < 0) t += 1
    if (t > 1) t -= 1
    if (t < 1 / 6) return p + (q - p) * 6 * t
    if (t < 1 / 2) return q
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6
    return p
  }
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255]
}

export function applyAdjustment(data: ImageData, adj: Adjustment) {
  const d = data.data
  switch (adj.type) {
    case 'invert':
      for (let i = 0; i < d.length; i += 4) {
        d[i] = 255 - d[i]
        d[i + 1] = 255 - d[i + 1]
        d[i + 2] = 255 - d[i + 2]
      }
      return
    case 'blackWhite':
      for (let i = 0; i < d.length; i += 4) {
        const y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
        d[i] = d[i + 1] = d[i + 2] = y
      }
      return
    case 'brightnessContrast': {
      const c = adj.contrast / 100
      const factor = c >= 0 ? 1 / Math.max(0.01, 1 - c) : 1 + c
      const t = lut((v) => (v + adj.brightness * 1.5 - 128) * factor + 128)
      for (let i = 0; i < d.length; i += 4) {
        d[i] = t[d[i]]
        d[i + 1] = t[d[i + 1]]
        d[i + 2] = t[d[i + 2]]
      }
      return
    }
    case 'levels': {
      const range = Math.max(1, adj.inWhite - adj.inBlack)
      const t = lut((v) => {
        const n = Math.min(1, Math.max(0, (v - adj.inBlack) / range))
        return adj.outBlack + Math.pow(n, 1 / Math.max(0.01, adj.gamma)) * (adj.outWhite - adj.outBlack)
      })
      for (let i = 0; i < d.length; i += 4) {
        d[i] = t[d[i]]
        d[i + 1] = t[d[i + 1]]
        d[i + 2] = t[d[i + 2]]
      }
      return
    }
    case 'hueSaturation': {
      const dh = adj.hue / 360
      const ds = adj.saturation / 100
      const dl = adj.lightness / 100
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] === 0) continue
        let [h, s, l] = rgbToHsl(d[i], d[i + 1], d[i + 2])
        h = (h + dh + 1) % 1
        s = Math.min(1, Math.max(0, ds >= 0 ? s + (1 - s) * ds * s * 1.5 : s * (1 + ds)))
        l = dl >= 0 ? l + (1 - l) * dl : l * (1 + dl)
        const [r, g, b] = hslToRgb(h, s, l)
        d[i] = r
        d[i + 1] = g
        d[i + 2] = b
      }
    }
  }
}

// --- Compositor -------------------------------------------------------------------

export interface LivePreview {
  layerId: string
  /** Document-space canvas painted by the current tool. */
  canvas: HTMLCanvasElement
  mode: 'paint' | 'erase' | 'mask'
  opacity: number
  /** For mask painting: grey level 0..1 of the paint colour. */
  maskValue?: number
  /** Restricts the preview to the selection. */
  selection: HTMLCanvasElement | null
}

export interface RenderOptions {
  preview?: LivePreview | null
  /** Free transform in progress. */
  transform?: { layerId: string; box: Box } | null
}

const scratch = new Map<string, HTMLCanvasElement>()

function scratchCanvas(name: string, w: number, h: number): HTMLCanvasElement {
  let c = scratch.get(name)
  if (!c || c.width !== w || c.height !== h) {
    c = createCanvas(w, h)
    scratch.set(name, c)
  }
  return c
}

/** Mask with a live mask-painting stroke applied (mask = mask·(1−s) + v·s). */
function liveMask(layer: Layer, preview: LivePreview | null | undefined, w: number, h: number): HTMLCanvasElement | null {
  if (!layer.mask?.enabled) return null
  if (!preview || preview.layerId !== layer.id || preview.mode !== 'mask') return layer.mask.canvas
  const m = scratchCanvas('mask', w, h)
  const c = ctx2d(m)
  c.globalCompositeOperation = 'copy'
  c.globalAlpha = 1
  c.drawImage(layer.mask.canvas, 0, 0)
  const stroke = maskedStroke(preview, w, h)
  c.globalCompositeOperation = 'destination-out'
  c.globalAlpha = preview.opacity
  c.drawImage(stroke, 0, 0)
  c.globalCompositeOperation = 'lighter'
  c.globalAlpha = preview.opacity * (preview.maskValue ?? 1)
  c.drawImage(stroke, 0, 0)
  c.globalCompositeOperation = 'source-over'
  c.globalAlpha = 1
  return m
}

/** Stroke canvas clipped to the selection. */
export function maskedStroke(preview: Pick<LivePreview, 'canvas' | 'selection'>, w: number, h: number): HTMLCanvasElement {
  if (!preview.selection) return preview.canvas
  const s = scratchCanvas('stroke', w, h)
  const c = ctx2d(s)
  c.globalCompositeOperation = 'copy'
  c.drawImage(preview.canvas, 0, 0)
  c.globalCompositeOperation = 'destination-in'
  c.drawImage(preview.selection, 0, 0)
  c.globalCompositeOperation = 'source-over'
  return s
}

export function composite(target: HTMLCanvasElement, doc: DocState, opts: RenderOptions = {}) {
  const { width: w, height: h } = doc
  if (target.width !== w || target.height !== h) {
    target.width = w
    target.height = h
  }
  const out = ctx2d(target)
  out.globalCompositeOperation = 'source-over'
  out.globalAlpha = 1
  out.clearRect(0, 0, w, h)
  const tmp = scratchCanvas('layer', w, h)
  const t = ctx2d(tmp)

  for (const layer of doc.layers) {
    if (!layer.visible || layer.opacity <= 0) continue
    const mask = liveMask(layer, opts.preview, w, h)
    t.globalCompositeOperation = 'source-over'
    t.globalAlpha = 1
    t.clearRect(0, 0, w, h)

    if (layer.kind === 'adjustment') {
      const data = out.getImageData(0, 0, w, h)
      applyAdjustment(data, layer.adjustment)
      t.putImageData(data, 0, 0)
    } else {
      const box = opts.transform?.layerId === layer.id ? opts.transform.box : undefined
      drawLayerContent(t, layer, box)
      const p = opts.preview
      if (p && p.layerId === layer.id && p.mode !== 'mask') {
        t.globalAlpha = p.opacity
        t.globalCompositeOperation = p.mode === 'erase' ? 'destination-out' : 'source-over'
        t.drawImage(maskedStroke(p, w, h), 0, 0)
        t.globalAlpha = 1
        t.globalCompositeOperation = 'source-over'
      }
    }
    if (mask) {
      t.globalCompositeOperation = 'destination-in'
      t.drawImage(mask, 0, 0)
      t.globalCompositeOperation = 'source-over'
    }
    out.globalAlpha = layer.opacity
    out.globalCompositeOperation = layer.kind === 'adjustment' ? 'source-over' : layer.blend
    out.drawImage(tmp, 0, 0)
  }
  out.globalAlpha = 1
  out.globalCompositeOperation = 'source-over'
}

/** Flattened copy of the document (optionally on a background colour). */
export function flatten(doc: DocState, background?: string): HTMLCanvasElement {
  const c = createCanvas(doc.width, doc.height)
  composite(c, doc)
  if (!background) return c
  const out = createCanvas(doc.width, doc.height)
  const o = ctx2d(out)
  o.fillStyle = background
  o.fillRect(0, 0, doc.width, doc.height)
  o.drawImage(c, 0, 0)
  return out
}

/** Small preview of one layer's content (or of its mask). */
export function thumbnail(layer: Layer, doc: DocState, size: number, which: 'content' | 'mask'): HTMLCanvasElement {
  const scale = Math.min(size / doc.width, size / doc.height)
  const c = createCanvas(doc.width * scale, doc.height * scale)
  const x = ctx2d(c)
  if (which === 'mask') {
    if (!layer.mask) return c
    x.fillStyle = '#000'
    x.fillRect(0, 0, c.width, c.height)
    const white = createCanvas(c.width, c.height)
    const wx = ctx2d(white)
    wx.drawImage(layer.mask.canvas, 0, 0, c.width, c.height)
    wx.globalCompositeOperation = 'source-in'
    wx.fillStyle = '#fff'
    wx.fillRect(0, 0, c.width, c.height)
    x.drawImage(white, 0, 0)
    return c
  }
  if (layer.kind === 'adjustment') return c
  x.scale(scale, scale)
  drawLayerContent(x, layer)
  return c
}
