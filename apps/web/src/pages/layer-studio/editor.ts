import { History, pixelPatch, type EditorSnapshot, type Rect } from './history'
import {
  clamp,
  cloneCanvas,
  createCanvas,
  ctx2d,
  newAdjustmentLayer,
  newRasterLayer,
  type Adjustment,
  type DocState,
  type Layer,
  type RasterLayer,
} from './model'
import { composite, drawLayerContent, flatten, layerBox, type Box, type LivePreview } from './render'
import * as sel from './selection'

export type ToolId =
  | 'move'
  | 'marquee-rect'
  | 'marquee-ellipse'
  | 'lasso'
  | 'wand'
  | 'crop'
  | 'brush'
  | 'pencil'
  | 'eraser'
  | 'bucket'
  | 'gradient'
  | 'eyedropper'
  | 'text'
  | 'shape-rect'
  | 'shape-ellipse'
  | 'hand'
  | 'zoom'

export interface ToolOptions {
  size: number
  hardness: number
  opacity: number
  tolerance: number
  contiguous: boolean
  sampleMerged: boolean
  selectMode: sel.SelectMode
  autoSelect: boolean
  shapeStroke: boolean
  strokeWidth: number
  gradient: 'linear' | 'radial'
}

export interface View {
  zoom: number
  x: number
  y: number
}

export type Overlay =
  | { type: 'rect' | 'ellipse'; x: number; y: number; w: number; h: number }
  | { type: 'polygon'; points: [number, number][] }
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number }

export interface SaveTarget {
  documentId: string
  projectId: string
}

export type FilterKind = 'blur' | 'sharpen' | 'vignette' | 'grain' | 'invert' | 'sepia' | 'grayscale' | 'posterize'

const FILTER_LABELS: Record<FilterKind, string> = {
  blur: 'Flou gaussien',
  sharpen: 'Netteté',
  vignette: 'Vignette',
  grain: 'Grain argentique',
  invert: 'Négatif',
  sepia: 'Sépia',
  grayscale: 'Niveaux de gris',
  posterize: 'Postériser',
}

export class Editor {
  doc: DocState = { width: 1200, height: 800, layers: [] }
  activeId: string | null = null
  selection: HTMLCanvasElement | null = null
  selectionEdges: Int32Array = new Int32Array()
  history = new History()

  tool: ToolId = 'brush'
  options: ToolOptions = {
    size: 24,
    hardness: 0.8,
    opacity: 1,
    tolerance: 32,
    contiguous: true,
    sampleMerged: false,
    selectMode: 'replace',
    autoSelect: false,
    shapeStroke: false,
    strokeWidth: 4,
    gradient: 'linear',
  }
  fg = '#1c1b1a'
  bg = '#ffffff'
  /** Paint into the layer pixels or into its mask. */
  target: 'layer' | 'mask' = 'layer'

  view: View = { zoom: 1, x: 0, y: 0 }
  /** Free transform (handles) or a plain move-tool drag (no handles). */
  transform: { layerId: string; original: Box; box: Box; handles: boolean } | null = null
  /** Text layer whose editor field should take focus (text tool). */
  focusTextId: string | null = null
  /** Last painted point, for Shift+click straight lines. */
  lastPaint: { x: number; y: number } | null = null
  crop: Rect | null = null
  preview: LivePreview | null = null
  overlay: Overlay | null = null
  cursorDoc: { x: number; y: number } | null = null
  private cursorListeners = new Set<() => void>()
  subscribeCursor = (fn: () => void) => {
    this.cursorListeners.add(fn)
    return () => this.cursorListeners.delete(fn)
  }
  getCursor = () => this.cursorDoc
  setCursor(p: { x: number; y: number } | null) {
    if (p?.x === this.cursorDoc?.x && p?.y === this.cursorDoc?.y) return
    this.cursorDoc = p
    this.cursorListeners.forEach((fn) => fn())
  }
  message: { text: string; tone: 'info' | 'error' } | null = null

  name = 'Sans titre'
  save: SaveTarget | null = null
  savedRevision = 0
  /** Increments on every document change (dirty tracking). */
  docRevision = 0

  private revision = 0
  /** Increments when a document is loaded (the viewport re-fits on change). */
  loadCount = 0
  private listeners = new Set<() => void>()
  private renderQueued = false
  /** Set by the viewport: draws the composite on screen. */
  onRender: (() => void) | null = null
  clipboard: { canvas: HTMLCanvasElement; x: number; y: number } | null = null

  constructor() {
    this.newDocument(1200, 800, '#ffffff')
  }

  // --- Store plumbing ---------------------------------------------------------------

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  getRevision = () => this.revision

  /** Notifies React; `docChanged` marks the document dirty. */
  changed(docChanged = true) {
    this.revision++
    if (docChanged) this.docRevision++
    this.listeners.forEach((fn) => fn())
    this.requestRender()
  }

  requestRender() {
    if (this.renderQueued) return
    this.renderQueued = true
    requestAnimationFrame(() => {
      this.renderQueued = false
      this.onRender?.()
    })
  }

  get dirty() {
    return this.docRevision !== this.savedRevision
  }

  toast(text: string, tone: 'info' | 'error' = 'info') {
    this.message = { text, tone }
    this.changed(false)
    window.setTimeout(() => {
      if (this.message?.text === text) {
        this.message = null
        this.changed(false)
      }
    }, 3500)
  }

  // --- History ------------------------------------------------------------------------

  snapshot(): EditorSnapshot {
    return { doc: { ...this.doc, layers: [...this.doc.layers] }, selection: this.selection, activeId: this.activeId }
  }

  restore(s: EditorSnapshot) {
    this.doc = { ...s.doc, layers: [...s.doc.layers] }
    this.setSelectionRaw(s.selection)
    this.activeId = s.activeId && this.doc.layers.some((l) => l.id === s.activeId) ? s.activeId : (this.doc.layers.at(-1)?.id ?? null)
    this.transform = null
    this.crop = null
    if (this.target === 'mask' && !this.active?.mask) this.target = 'layer'
  }

  /** Runs a structural change and records it (undoable). */
  commit(label: string, mutate: () => void, mergeKey?: string) {
    const before = this.snapshot()
    mutate()
    const after = this.snapshot()
    this.history.push({
      label,
      mergeKey,
      undo: () => {
        this.restore(before)
        this.changed()
      },
      redo: () => {
        this.restore(after)
        this.changed()
      },
    })
    this.changed()
  }

  /** Runs a pixel change on `canvas` inside `rect` and records it. */
  editPixels(label: string, canvas: HTMLCanvasElement, rect: Rect | null, mutate: () => void) {
    const patch = pixelPatch(canvas, rect)
    mutate()
    const p = patch.commit()
    if (p) {
      this.history.push({
        label,
        undo: () => {
          p.undo()
          this.changed()
        },
        redo: () => {
          p.redo()
          this.changed()
        },
      })
    }
    this.changed()
  }

  undo() {
    this.cancelTransientState()
    this.history.undo()
  }

  redo() {
    this.cancelTransientState()
    this.history.redo()
  }

  private cancelTransientState() {
    this.transform = null
    this.crop = null
    this.preview = null
    this.overlay = null
  }

  // --- Accessors ------------------------------------------------------------------------

  get active(): Layer | undefined {
    return this.doc.layers.find((l) => l.id === this.activeId)
  }

  indexOf(id: string) {
    return this.doc.layers.findIndex((l) => l.id === id)
  }

  setActive(id: string, target: 'layer' | 'mask' = 'layer') {
    this.activeId = id
    this.target = target === 'mask' && this.active?.mask ? 'mask' : 'layer'
    this.changed(false)
  }

  private replaceLayer(next: Layer) {
    this.doc = { ...this.doc, layers: this.doc.layers.map((l) => (l.id === next.id ? next : l)) }
  }

  updateLayer(id: string, patch: Partial<Layer>, label = 'Propriétés du calque', mergeKey?: string) {
    const layer = this.doc.layers.find((l) => l.id === id)
    if (!layer) return
    this.commit(label, () => this.replaceLayer({ ...layer, ...patch } as Layer), mergeKey ? `${mergeKey}:${id}` : undefined)
  }

  // --- Documents ------------------------------------------------------------------------

  newDocument(width: number, height: number, background: string | null) {
    const bgLayer = newRasterLayer('Arrière-plan', width, height)
    if (background) {
      const c = ctx2d(bgLayer.canvas)
      c.fillStyle = background
      c.fillRect(0, 0, width, height)
    }
    this.load({ width, height, layers: [bgLayer] }, 'Sans titre', null)
  }

  /** Replaces the whole editor state (open / new document). */
  load(doc: DocState, name: string, save: SaveTarget | null) {
    this.doc = doc
    this.name = name
    this.save = save
    this.activeId = doc.layers.at(-1)?.id ?? null
    this.target = 'layer'
    this.setSelectionRaw(null)
    this.history.clear()
    this.cancelTransientState()
    this.docRevision++
    // A freshly opened or created document has nothing to lose yet.
    this.savedRevision = this.docRevision
    this.loadCount++
    this.changed(false)
  }

  openImage(image: CanvasImageSource & { width: number; height: number }, name: string) {
    const layer = newRasterLayer('Arrière-plan', image.width, image.height)
    ctx2d(layer.canvas).drawImage(image, 0, 0)
    this.load({ width: layer.canvas.width, height: layer.canvas.height, layers: [layer] }, name, null)
  }

  /** New layer above the active one, made active. */
  addLayer(layer: Layer, label = 'Nouveau calque') {
    this.commit(label, () => {
      const idx = this.activeId ? this.indexOf(this.activeId) + 1 : this.doc.layers.length
      const layers = [...this.doc.layers]
      layers.splice(idx, 0, layer)
      this.doc = { ...this.doc, layers }
      this.activeId = layer.id
      this.target = 'layer'
    })
  }

  newEmptyLayer() {
    const n = this.doc.layers.filter((l) => l.name.startsWith('Calque')).length + 1
    this.addLayer(newRasterLayer(`Calque ${n}`, this.doc.width, this.doc.height))
  }

  importImageLayer(image: CanvasImageSource & { width: number; height: number }, name: string) {
    const layer = newRasterLayer(name, image.width, image.height)
    layer.x = Math.round((this.doc.width - image.width) / 2)
    layer.y = Math.round((this.doc.height - image.height) / 2)
    ctx2d(layer.canvas).drawImage(image, 0, 0)
    this.addLayer(layer, 'Importer une image')
  }

  addAdjustment(adjustment: Adjustment) {
    this.addLayer(newAdjustmentLayer(adjustment), 'Calque de réglage')
  }

  removeLayer(id = this.activeId) {
    if (!id) return
    const idx = this.indexOf(id)
    if (idx < 0) return
    this.commit('Supprimer le calque', () => {
      const layers = this.doc.layers.filter((l) => l.id !== id)
      this.doc = { ...this.doc, layers }
      this.activeId = layers[Math.min(idx, layers.length - 1)]?.id ?? layers.at(-1)?.id ?? null
      this.target = 'layer'
    })
  }

  duplicateLayer(id = this.activeId) {
    const layer = this.doc.layers.find((l) => l.id === id)
    if (!layer) return
    const copy: Layer = {
      ...layer,
      id: crypto.randomUUID(),
      name: `${layer.name} copie`,
      mask: layer.mask ? { ...layer.mask, canvas: cloneCanvas(layer.mask.canvas) } : null,
      ...(layer.kind === 'raster' ? { canvas: cloneCanvas(layer.canvas) } : {}),
    } as Layer
    this.addLayer(copy, 'Dupliquer le calque')
  }

  moveLayer(id: string, toIndex: number) {
    const from = this.indexOf(id)
    const to = clamp(toIndex, 0, this.doc.layers.length - 1)
    if (from < 0 || from === to) return
    this.commit('Ordre des calques', () => {
      const layers = [...this.doc.layers]
      const [l] = layers.splice(from, 1)
      layers.splice(to, 0, l)
      this.doc = { ...this.doc, layers }
    })
  }

  /** Renders a layer (with mask and opacity, without blend) into a new document-sized raster layer. */
  private bake(layer: Layer): RasterLayer {
    const out = newRasterLayer(layer.name, this.doc.width, this.doc.height)
    const c = ctx2d(out.canvas)
    if (layer.kind === 'adjustment') return out
    drawLayerContent(c, layer)
    if (layer.mask?.enabled) {
      c.globalCompositeOperation = 'destination-in'
      c.drawImage(layer.mask.canvas, 0, 0)
    }
    return out
  }

  rasterize(id = this.activeId) {
    const layer = this.doc.layers.find((l) => l.id === id)
    if (!layer || layer.kind === 'raster' || layer.kind === 'adjustment') return
    const baked = newRasterLayer(layer.name, this.doc.width, this.doc.height)
    drawLayerContent(ctx2d(baked.canvas), layer)
    this.commit('Pixelliser le calque', () =>
      this.replaceLayer({ ...baked, id: layer.id, opacity: layer.opacity, blend: layer.blend, visible: layer.visible, mask: layer.mask, locked: layer.locked }),
    )
  }

  mergeDown(id = this.activeId) {
    const idx = id ? this.indexOf(id) : -1
    if (idx <= 0) return
    const top = this.doc.layers[idx]
    const below = this.doc.layers[idx - 1]
    const merged = newRasterLayer(below.name, this.doc.width, this.doc.height)
    composite(merged.canvas, { ...this.doc, layers: [{ ...below, blend: 'source-over' }, top] })
    this.commit('Fusionner avec le calque inférieur', () => {
      const layers = [...this.doc.layers]
      layers.splice(idx - 1, 2, { ...merged, id: below.id, blend: below.blend, visible: true })
      this.doc = { ...this.doc, layers }
      this.activeId = below.id
      this.target = 'layer'
    })
  }

  flattenImage() {
    const flat = newRasterLayer('Arrière-plan', this.doc.width, this.doc.height)
    ctx2d(flat.canvas).drawImage(flatten(this.doc), 0, 0)
    this.commit('Aplatir l’image', () => {
      this.doc = { ...this.doc, layers: [flat] }
      this.activeId = flat.id
      this.target = 'layer'
    })
  }

  // --- Masks ----------------------------------------------------------------------------

  addMask(mode: 'reveal' | 'hide' | 'selection') {
    const layer = this.active
    if (!layer || layer.mask) return
    const canvas = createCanvas(this.doc.width, this.doc.height)
    const c = ctx2d(canvas)
    if (mode === 'reveal' || (mode === 'selection' && !this.selection)) {
      c.fillStyle = '#000'
      c.fillRect(0, 0, canvas.width, canvas.height)
    } else if (mode === 'selection' && this.selection) {
      c.drawImage(this.selection, 0, 0)
    }
    this.commit('Ajouter un masque', () => {
      this.replaceLayer({ ...layer, mask: { canvas, enabled: true } })
      this.target = 'mask'
    })
  }

  deleteMask() {
    const layer = this.active
    if (!layer?.mask) return
    this.commit('Supprimer le masque', () => {
      this.replaceLayer({ ...layer, mask: null })
      this.target = 'layer'
    })
  }

  toggleMask() {
    const layer = this.active
    if (!layer?.mask) return
    this.commit(layer.mask.enabled ? 'Désactiver le masque' : 'Activer le masque', () =>
      this.replaceLayer({ ...layer, mask: { ...layer.mask!, enabled: !layer.mask!.enabled } }),
    )
  }

  applyMask() {
    const layer = this.active
    if (!layer?.mask || layer.kind === 'adjustment') return
    const baked = this.bake(layer)
    this.commit('Appliquer le masque', () => {
      this.replaceLayer({ ...baked, id: layer.id, opacity: layer.opacity, blend: layer.blend, visible: layer.visible, locked: layer.locked, mask: null })
      this.target = 'layer'
    })
  }

  // --- Selection ------------------------------------------------------------------------

  private setSelectionRaw(s: HTMLCanvasElement | null) {
    this.selection = s
    this.selectionEdges = s ? sel.edgePixels(s) : new Int32Array()
  }

  setSelection(s: HTMLCanvasElement | null, label = 'Sélection') {
    if (s === this.selection) return
    this.commit(label, () => this.setSelectionRaw(s))
  }

  selectAll() {
    this.setSelection(sel.selectAll(this.doc.width, this.doc.height), 'Tout sélectionner')
  }

  deselect() {
    if (this.selection) this.setSelection(null, 'Désélectionner')
  }

  invertSelection() {
    this.setSelection(sel.invert(this.selection, this.doc.width, this.doc.height), 'Intervertir la sélection')
  }

  /** Selects the opaque pixels of a layer (Ctrl+click on its thumbnail). */
  selectLayerPixels(id: string) {
    const layer = this.doc.layers.find((l) => l.id === id)
    if (!layer || layer.kind === 'adjustment') return
    const c = createCanvas(this.doc.width, this.doc.height)
    drawLayerContent(ctx2d(c), layer)
    this.setSelection(c, 'Sélectionner les pixels du calque')
  }

  // --- Pixel operations on the active target -----------------------------------------------

  /** The canvas pixel tools write to, with its document offset; explains why if none. */
  paintTarget(): { canvas: HTMLCanvasElement; x: number; y: number; mask: boolean } | { error: string } {
    const layer = this.active
    if (!layer) return { error: 'Aucun calque actif.' }
    if (layer.locked) return { error: 'Le calque est verrouillé.' }
    if (this.target === 'mask' && layer.mask) return { canvas: layer.mask.canvas, x: 0, y: 0, mask: true }
    if (layer.kind !== 'raster') {
      return { error: 'Ce calque n’est pas pixellisé : Calque › Pixelliser le calque, ou peignez sur un nouveau calque.' }
    }
    if (!layer.visible) return { error: 'Le calque est masqué.' }
    return { canvas: layer.canvas, x: layer.x, y: layer.y, mask: false }
  }

  /**
   * Applies a document-space source (stroke, fill, gradient) to the active
   * target, clipped to the selection, as one undoable step.
   */
  applyToTarget(label: string, source: HTMLCanvasElement, mode: 'paint' | 'erase', opacity: number, rect: Rect | null) {
    const t = this.paintTarget()
    if ('error' in t) {
      this.toast(t.error, 'error')
      return
    }
    let src = source
    if (this.selection) {
      src = cloneCanvas(source)
      const s = ctx2d(src)
      s.globalCompositeOperation = 'destination-in'
      s.drawImage(this.selection, 0, 0)
    }
    const local = rect ? { x: rect.x - t.x, y: rect.y - t.y, w: rect.w, h: rect.h } : null
    this.editPixels(label, t.canvas, local, () => {
      const c = ctx2d(t.canvas)
      c.save()
      c.translate(-t.x, -t.y)
      if (t.mask && mode === 'paint') {
        // Mask: grey level of the foreground colour decides hide/reveal.
        const v = maskValue(this.fg)
        c.globalCompositeOperation = 'destination-out'
        c.globalAlpha = opacity
        c.drawImage(src, 0, 0)
        c.globalCompositeOperation = 'lighter'
        c.globalAlpha = opacity * v
        c.drawImage(src, 0, 0)
      } else {
        c.globalCompositeOperation = mode === 'erase' ? 'destination-out' : 'source-over'
        c.globalAlpha = opacity
        c.drawImage(src, 0, 0)
      }
      c.restore()
    })
  }

  fillSelection(color: string) {
    const area = this.selection ?? sel.selectAll(this.doc.width, this.doc.height)
    const src = createCanvas(this.doc.width, this.doc.height)
    const c = ctx2d(src)
    c.fillStyle = this.target === 'mask' ? '#000' : color
    c.fillRect(0, 0, src.width, src.height)
    const fg = this.fg
    if (this.target === 'mask') this.fg = color
    this.applyToTarget('Remplir', src, 'paint', 1, sel.bounds(area))
    this.fg = fg
  }

  clearSelection() {
    if (!this.selection) {
      this.toast('Faites d’abord une sélection.', 'error')
      return
    }
    const src = sel.selectAll(this.doc.width, this.doc.height)
    if (this.target === 'mask') {
      const fg = this.fg
      this.fg = '#000000'
      this.applyToTarget('Effacer', src, 'paint', 1, sel.bounds(this.selection))
      this.fg = fg
    } else {
      this.applyToTarget('Effacer', src, 'erase', 1, sel.bounds(this.selection))
    }
  }

  /** Applies a destructive raster filter to the active raster layer (respecting any active selection). */
  applyFilter(kind: FilterKind, amount = 50) {
    const layer = this.active
    if (!layer) {
      this.toast('Aucun calque actif.', 'error')
      return
    }
    if (layer.locked) {
      this.toast('Le calque est verrouillé.', 'error')
      return
    }
    if (layer.kind !== 'raster') {
      this.toast('Pixellisez ce calque avant d’appliquer un filtre.', 'error')
      return
    }
    if (!layer.visible) {
      this.toast('Le calque est masqué.', 'error')
      return
    }

    const strength = clamp(amount, 0, 100) / 100
    const canvas = layer.canvas
    const w = canvas.width
    const h = canvas.height
    if (w < 1 || h < 1) return

    const filtered = createCanvas(w, h)
    const fc = ctx2d(filtered)

    if (kind === 'blur') {
      const radius = Math.max(0.5, (amount / 100) * 24)
      fc.filter = `blur(${radius.toFixed(1)}px)`
      fc.drawImage(canvas, 0, 0)
      fc.filter = 'none'
    } else if (kind === 'vignette') {
      fc.drawImage(canvas, 0, 0)
      const cx = w / 2
      const cy = h / 2
      const outer = Math.hypot(cx, cy)
      const inner = outer * (0.25 + (1 - strength) * 0.45)
      const grad = fc.createRadialGradient(cx, cy, inner, cx, cy, outer)
      grad.addColorStop(0, 'rgba(0,0,0,0)')
      grad.addColorStop(1, `rgba(0,0,0,${(0.15 + strength * 0.78).toFixed(3)})`)
      fc.globalCompositeOperation = 'source-atop'
      fc.fillStyle = grad
      fc.fillRect(0, 0, w, h)
      fc.globalCompositeOperation = 'source-over'
    } else {
      fc.drawImage(canvas, 0, 0)
      const img = fc.getImageData(0, 0, w, h)
      const d = img.data

      if (kind === 'sharpen') {
        const src = new Uint8ClampedArray(d)
        const k = strength * 1.6
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const idx = (y * w + x) * 4
            if (src[idx + 3] === 0) continue
            for (let ch = 0; ch < 3; ch++) {
              const center = src[idx + ch]
              const neighbors =
                src[((y - 1) * w + x) * 4 + ch] +
                src[((y + 1) * w + x) * 4 + ch] +
                src[(y * w + x - 1) * 4 + ch] +
                src[(y * w + x + 1) * 4 + ch]
              const lap = 4 * center - neighbors
              d[idx + ch] = clamp(Math.round(center + k * lap), 0, 255)
            }
          }
        }
      } else if (kind === 'grain') {
        const amp = strength * 90
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] === 0) continue
          const n = (Math.random() - 0.5) * amp
          d[i] = clamp(Math.round(d[i] + n), 0, 255)
          d[i + 1] = clamp(Math.round(d[i + 1] + n), 0, 255)
          d[i + 2] = clamp(Math.round(d[i + 2] + n), 0, 255)
        }
      } else if (kind === 'invert') {
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] === 0) continue
          d[i] = Math.round(d[i] + (255 - 2 * d[i]) * strength)
          d[i + 1] = Math.round(d[i + 1] + (255 - 2 * d[i + 1]) * strength)
          d[i + 2] = Math.round(d[i + 2] + (255 - 2 * d[i + 2]) * strength)
        }
      } else if (kind === 'sepia') {
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] === 0) continue
          const r = d[i]
          const g = d[i + 1]
          const b = d[i + 2]
          const sr = Math.min(255, 0.393 * r + 0.769 * g + 0.189 * b)
          const sg = Math.min(255, 0.349 * r + 0.686 * g + 0.168 * b)
          const sb = Math.min(255, 0.272 * r + 0.534 * g + 0.131 * b)
          d[i] = Math.round(r + (sr - r) * strength)
          d[i + 1] = Math.round(g + (sg - g) * strength)
          d[i + 2] = Math.round(b + (sb - b) * strength)
        }
      } else if (kind === 'grayscale') {
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] === 0) continue
          const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]
          d[i] = Math.round(d[i] + (lum - d[i]) * strength)
          d[i + 1] = Math.round(d[i + 1] + (lum - d[i + 1]) * strength)
          d[i + 2] = Math.round(d[i + 2] + (lum - d[i + 2]) * strength)
        }
      } else if (kind === 'posterize') {
        const levels = Math.max(2, Math.round(14 - strength * 11))
        const step = 255 / (levels - 1)
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] === 0) continue
          d[i] = Math.round(Math.round(d[i] / step) * step)
          d[i + 1] = Math.round(Math.round(d[i + 1] / step) * step)
          d[i + 2] = Math.round(Math.round(d[i + 2] / step) * step)
        }
      }
      fc.putImageData(img, 0, 0)
    }

    const selectionBounds = this.selection ? sel.bounds(this.selection) : null
    const localRect = selectionBounds
      ? { x: selectionBounds.x - layer.x, y: selectionBounds.y - layer.y, w: selectionBounds.w, h: selectionBounds.h }
      : null

    const label = `Filtre : ${FILTER_LABELS[kind]}`
    this.editPixels(label, canvas, localRect, () => {
      const c = ctx2d(canvas)
      if (this.selection) {
        const clipped = cloneCanvas(filtered)
        const cc = ctx2d(clipped)
        cc.globalCompositeOperation = 'destination-in'
        cc.drawImage(this.selection, -layer.x, -layer.y)
        c.save()
        c.globalCompositeOperation = 'destination-out'
        c.drawImage(this.selection, -layer.x, -layer.y)
        c.globalCompositeOperation = 'source-over'
        c.drawImage(clipped, 0, 0)
        c.restore()
      } else {
        c.clearRect(0, 0, w, h)
        c.drawImage(filtered, 0, 0)
      }
    })
    this.toast(`${FILTER_LABELS[kind]} appliqué.`)
  }

  copy() {
    const layer = this.active
    if (!layer || layer.kind === 'adjustment') return
    const area = this.selection ? sel.bounds(this.selection) : { x: 0, y: 0, w: this.doc.width, h: this.doc.height }
    if (!area) return
    const full = createCanvas(this.doc.width, this.doc.height)
    const f = ctx2d(full)
    drawLayerContent(f, layer)
    if (this.selection) {
      f.globalCompositeOperation = 'destination-in'
      f.drawImage(this.selection, 0, 0)
    }
    const piece = createCanvas(area.w, area.h)
    ctx2d(piece).drawImage(full, -area.x, -area.y)
    this.clipboard = { canvas: piece, x: area.x, y: area.y }
    this.toast('Copié.')
  }

  cut() {
    this.copy()
    if (this.selection && this.clipboard) this.clearSelection()
  }

  paste() {
    if (!this.clipboard) {
      this.toast('Presse-papiers vide.', 'error')
      return
    }
    const { canvas, x, y } = this.clipboard
    const layer = newRasterLayer('Collage', canvas.width, canvas.height, x, y)
    ctx2d(layer.canvas).drawImage(canvas, 0, 0)
    this.addLayer(layer, 'Coller')
  }

  // --- Image operations -------------------------------------------------------------------

  cropTo(rect: Rect) {
    const r = { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.w), h: Math.round(rect.h) }
    if (r.w < 1 || r.h < 1) return
    this.crop = null
    this.commit('Recadrer', () => {
      const shiftMask = (m: Layer['mask']) => {
        if (!m) return m
        const c = createCanvas(r.w, r.h)
        ctx2d(c).drawImage(m.canvas, -r.x, -r.y)
        return { ...m, canvas: c }
      }
      const layers = this.doc.layers.map((l): Layer => {
        const mask = shiftMask(l.mask)
        if (l.kind === 'adjustment') return { ...l, mask }
        return { ...l, x: l.x - r.x, y: l.y - r.y, mask }
      })
      this.doc = { width: r.w, height: r.h, layers }
      this.setSelectionRaw(null)
    })
  }

  cropToSelection() {
    const b = this.selection && sel.bounds(this.selection)
    if (!b) {
      this.toast('Faites d’abord une sélection.', 'error')
      return
    }
    this.cropTo(b)
  }

  /** Rotates (±90°, 180°) or flips the whole image, all layers included. */
  transformImage(kind: 'cw' | 'ccw' | '180' | 'flipH' | 'flipV') {
    const { width: W, height: H } = this.doc
    const swap = kind === 'cw' || kind === 'ccw'
    const NW = swap ? H : W
    const NH = swap ? W : H
    // Maps a document point to its new position.
    const map = (x: number, y: number): [number, number] => {
      switch (kind) {
        case 'cw':
          return [H - y, x]
        case 'ccw':
          return [y, W - x]
        case '180':
          return [W - x, H - y]
        case 'flipH':
          return [W - x, y]
        case 'flipV':
          return [x, H - y]
      }
    }
    const angle = kind === 'cw' ? Math.PI / 2 : kind === 'ccw' ? -Math.PI / 2 : kind === '180' ? Math.PI : 0
    const apply = (c: CanvasRenderingContext2D) => {
      // Same transform as `map`, as a canvas matrix.
      if (kind === 'cw') c.setTransform(0, 1, -1, 0, H, 0)
      else if (kind === 'ccw') c.setTransform(0, -1, 1, 0, 0, W)
      else if (kind === '180') c.setTransform(-1, 0, 0, -1, W, H)
      else if (kind === 'flipH') c.setTransform(-1, 0, 0, 1, W, 0)
      else c.setTransform(1, 0, 0, -1, 0, H)
    }
    const remapCanvas = (src: HTMLCanvasElement, x: number, y: number) => {
      const corners = [map(x, y), map(x + src.width, y + src.height)]
      const nx = Math.min(corners[0][0], corners[1][0])
      const ny = Math.min(corners[0][1], corners[1][1])
      const out = createCanvas(swap ? src.height : src.width, swap ? src.width : src.height)
      const c = ctx2d(out)
      apply(c)
      // Shift so the remapped layer lands at (0,0) of its own canvas.
      const m = c.getTransform()
      c.setTransform(m.a, m.b, m.c, m.d, m.e - nx, m.f - ny)
      c.drawImage(src, x, y)
      return { canvas: out, x: nx, y: ny }
    }
    this.commit('Rotation de l’image', () => {
      const layers = this.doc.layers.map((l): Layer => {
        const mask = l.mask ? { ...l.mask, canvas: remapCanvas(l.mask.canvas, 0, 0).canvas } : null
        if (l.kind === 'raster') {
          const r = remapCanvas(l.canvas, l.x, l.y)
          return { ...l, canvas: r.canvas, x: r.x, y: r.y, mask }
        }
        if (l.kind === 'adjustment') return { ...l, mask }
        const b = layerBox(l, this.doc)
        const [cx, cy] = map(b.cx, b.cy)
        const flip = kind === 'flipH' || kind === 'flipV'
        const box: Box = { ...b, cx, cy, rotation: flip ? -b.rotation : b.rotation + angle }
        if (l.kind === 'text') {
          return { ...l, x: cx - b.w / 2, y: cy - b.h / 2, rotation: box.rotation, mask }
        }
        return { ...l, x: cx - b.w / 2, y: cy - b.h / 2, rotation: box.rotation, mask }
      })
      this.doc = { width: NW, height: NH, layers }
      this.setSelectionRaw(this.selection ? remapCanvas(this.selection, 0, 0).canvas : null)
    })
  }

  // --- Free transform -----------------------------------------------------------------------

  startTransform() {
    const layer = this.active
    if (!layer || layer.kind === 'adjustment') {
      this.toast('Choisissez un calque d’image, de texte ou de forme.', 'error')
      return
    }
    if (layer.locked) {
      this.toast('Le calque est verrouillé.', 'error')
      return
    }
    const box = layerBox(layer, this.doc)
    this.transform = { layerId: layer.id, original: box, box: { ...box }, handles: true }
    this.changed(false)
  }

  commitTransform() {
    const t = this.transform
    if (!t) return
    this.transform = null
    const layer = this.doc.layers.find((l) => l.id === t.layerId)
    if (!layer) return
    const same = (['cx', 'cy', 'w', 'h', 'rotation'] as const).every((k) => Math.abs(t.box[k] - t.original[k]) < 1e-6)
    if (same) {
      this.changed(false)
      return
    }
    if (layer.kind === 'raster') {
      const pure = Math.abs(t.box.w - t.original.w) < 1e-6 && Math.abs(t.box.h - t.original.h) < 1e-6 && Math.abs(t.box.rotation) < 1e-6
      if (pure) {
        this.commit('Déplacement', () =>
          this.replaceLayer({ ...layer, x: Math.round(t.box.cx - t.box.w / 2), y: Math.round(t.box.cy - t.box.h / 2) }),
        )
        return
      }
      const corners = [
        [-t.box.w / 2, -t.box.h / 2],
        [t.box.w / 2, -t.box.h / 2],
        [t.box.w / 2, t.box.h / 2],
        [-t.box.w / 2, t.box.h / 2],
      ].map(([x, y]) => [
        t.box.cx + x * Math.cos(t.box.rotation) - y * Math.sin(t.box.rotation),
        t.box.cy + x * Math.sin(t.box.rotation) + y * Math.cos(t.box.rotation),
      ])
      const minX = Math.floor(Math.min(...corners.map((c) => c[0])))
      const minY = Math.floor(Math.min(...corners.map((c) => c[1])))
      const maxX = Math.ceil(Math.max(...corners.map((c) => c[0])))
      const maxY = Math.ceil(Math.max(...corners.map((c) => c[1])))
      const out = createCanvas(maxX - minX, maxY - minY)
      const c = ctx2d(out)
      c.translate(-minX, -minY)
      drawLayerContent(c, layer, t.box)
      this.commit('Transformation manuelle', () => this.replaceLayer({ ...layer, canvas: out, x: minX, y: minY }))
      return
    }
    this.commit('Transformation manuelle', () => {
      const m = layer.kind === 'text' ? measureTextLayer(layer, t.box) : null
      if (layer.kind === 'text' && m) this.replaceLayer({ ...layer, ...m })
      else if (layer.kind === 'shape') {
        this.replaceLayer({
          ...layer,
          w: t.box.w,
          h: t.box.h,
          x: t.box.cx - t.box.w / 2,
          y: t.box.cy - t.box.h / 2,
          rotation: t.box.rotation,
        })
      }
    })
  }

  cancelTransform() {
    this.transform = null
    this.changed(false)
  }

  // --- Tools, colours, view ------------------------------------------------------------------

  setTool(tool: ToolId) {
    if (this.transform) this.commitTransform()
    this.tool = tool
    this.overlay = null
    if (tool !== 'crop') this.crop = null
    this.changed(false)
  }

  setOption<K extends keyof ToolOptions>(key: K, value: ToolOptions[K]) {
    this.options = { ...this.options, [key]: value }
    this.changed(false)
  }

  setColor(which: 'fg' | 'bg', color: string) {
    this[which] = color
    this.changed(false)
  }

  swapColors() {
    ;[this.fg, this.bg] = [this.bg, this.fg]
    this.changed(false)
  }

  resetColors() {
    this.fg = '#000000'
    this.bg = '#ffffff'
    this.changed(false)
  }

  setView(view: View) {
    this.view = { ...view, zoom: clamp(view.zoom, 0.02, 32) }
    this.changed(false)
  }

  /** Zooms keeping the document point under (sx, sy) screen coordinates fixed. */
  zoomAt(factor: number, sx: number, sy: number) {
    const z = clamp(this.view.zoom * factor, 0.02, 32)
    const dx = (sx - this.view.x) / this.view.zoom
    const dy = (sy - this.view.y) / this.view.zoom
    this.setView({ zoom: z, x: sx - dx * z, y: sy - dy * z })
  }

  fit(viewW: number, viewH: number, actualPixels = false) {
    const pad = 48
    const z = actualPixels ? 1 : Math.min(1, (viewW - pad) / this.doc.width, (viewH - pad) / this.doc.height)
    this.setView({ zoom: z, x: (viewW - this.doc.width * z) / 2, y: (viewH - this.doc.height * z) / 2 })
  }

  markSaved(save: SaveTarget, name: string) {
    this.save = save
    this.name = name
    this.savedRevision = this.docRevision
    this.changed(false)
  }
}

function maskValue(hex: string) {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16)
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255
}

function measureTextLayer(layer: Extract<Layer, { kind: 'text' }>, box: Box) {
  const probe = createCanvas(1, 1)
  const c = ctx2d(probe)
  c.font = `${layer.italic ? 'italic ' : ''}${layer.fontWeight} ${layer.fontSize}px "${layer.fontFamily}", sans-serif`
  const lines = layer.text.split('\n')
  const w = Math.max(1, ...lines.map((l) => c.measureText(l || ' ').width))
  const h = Math.max(1, lines.length * layer.fontSize * layer.lineHeight)
  return {
    scaleX: box.w / w,
    scaleY: box.h / h,
    x: box.cx - box.w / 2,
    y: box.cy - box.h / 2,
    rotation: box.rotation,
  }
}
