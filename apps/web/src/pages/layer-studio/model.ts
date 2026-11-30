// Document model of the Layer studio. Layers are kept bottom → top.
// Raster pixels live in canvases; everything else is plain data, so a
// snapshot of the layer array is enough to undo structural changes.

export type BlendMode =
  | 'source-over'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'color-dodge'
  | 'color-burn'
  | 'hard-light'
  | 'soft-light'
  | 'difference'
  | 'exclusion'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity'

export const BLEND_MODES: { id: BlendMode; label: string }[] = [
  { id: 'source-over', label: 'Normal' },
  { id: 'darken', label: 'Obscurcir' },
  { id: 'multiply', label: 'Produit' },
  { id: 'color-burn', label: 'Densité couleur +' },
  { id: 'lighten', label: 'Éclaircir' },
  { id: 'screen', label: 'Superposition (écran)' },
  { id: 'color-dodge', label: 'Densité couleur −' },
  { id: 'overlay', label: 'Incrustation' },
  { id: 'soft-light', label: 'Lumière tamisée' },
  { id: 'hard-light', label: 'Lumière crue' },
  { id: 'difference', label: 'Différence' },
  { id: 'exclusion', label: 'Exclusion' },
  { id: 'hue', label: 'Teinte' },
  { id: 'saturation', label: 'Saturation' },
  { id: 'color', label: 'Couleur' },
  { id: 'luminosity', label: 'Luminosité' },
]

/** Layer mask: alpha channel of a document-sized canvas (opaque = visible). */
export interface Mask {
  canvas: HTMLCanvasElement
  enabled: boolean
}

interface LayerBase {
  id: string
  name: string
  visible: boolean
  /** 0..1 */
  opacity: number
  blend: BlendMode
  locked: boolean
  mask: Mask | null
}

export interface RasterLayer extends LayerBase {
  kind: 'raster'
  canvas: HTMLCanvasElement
  x: number
  y: number
}

export interface TextLayer extends LayerBase {
  kind: 'text'
  text: string
  /** Top-left of the unrotated, scaled box. */
  x: number
  y: number
  scaleX: number
  scaleY: number
  /** Radians, around the box centre. */
  rotation: number
  fontFamily: string
  fontSize: number
  fontWeight: number
  italic: boolean
  color: string
  align: 'left' | 'center' | 'right'
  lineHeight: number
}

export interface ShapeLayer extends LayerBase {
  kind: 'shape'
  shape: 'rect' | 'ellipse'
  x: number
  y: number
  w: number
  h: number
  rotation: number
  fill: string | null
  stroke: string | null
  strokeWidth: number
  radius: number
}

export type Adjustment =
  | { type: 'brightnessContrast'; brightness: number; contrast: number }
  | { type: 'hueSaturation'; hue: number; saturation: number; lightness: number }
  | { type: 'levels'; inBlack: number; inWhite: number; gamma: number; outBlack: number; outWhite: number }
  | { type: 'invert' }
  | { type: 'blackWhite' }

export interface AdjustmentLayer extends LayerBase {
  kind: 'adjustment'
  adjustment: Adjustment
}

export type Layer = RasterLayer | TextLayer | ShapeLayer | AdjustmentLayer

export interface DocState {
  width: number
  height: number
  layers: Layer[]
}

export const ADJUSTMENTS: { type: Adjustment['type']; label: string; make: () => Adjustment }[] = [
  { type: 'brightnessContrast', label: 'Luminosité/Contraste', make: () => ({ type: 'brightnessContrast', brightness: 0, contrast: 0 }) },
  { type: 'levels', label: 'Niveaux', make: () => ({ type: 'levels', inBlack: 0, inWhite: 255, gamma: 1, outBlack: 0, outWhite: 255 }) },
  { type: 'hueSaturation', label: 'Teinte/Saturation', make: () => ({ type: 'hueSaturation', hue: 0, saturation: 0, lightness: 0 }) },
  { type: 'blackWhite', label: 'Noir et blanc', make: () => ({ type: 'blackWhite' }) },
  { type: 'invert', label: 'Négatif', make: () => ({ type: 'invert' }) },
]

// --- Helpers ---------------------------------------------------------------------

export function uid(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36)
}

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  return canvas
}

export function ctx2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const c = canvas.getContext('2d', { willReadFrequently: false })
  if (!c) throw new Error('Canvas 2D indisponible')
  return c
}

export function cloneCanvas(source: HTMLCanvasElement): HTMLCanvasElement {
  const copy = createCanvas(source.width, source.height)
  ctx2d(copy).drawImage(source, 0, 0)
  return copy
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
}

export function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255
}

export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

const base = (name: string): LayerBase => ({
  id: uid(),
  name,
  visible: true,
  opacity: 1,
  blend: 'source-over',
  locked: false,
  mask: null,
})

export function newRasterLayer(name: string, width: number, height: number, x = 0, y = 0): RasterLayer {
  return { ...base(name), kind: 'raster', canvas: createCanvas(width, height), x, y }
}

export function newTextLayer(name: string, x: number, y: number, color: string): TextLayer {
  return {
    ...base(name),
    kind: 'text',
    text: 'Texte',
    x,
    y,
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    fontFamily: 'Manrope',
    fontSize: 72,
    fontWeight: 600,
    italic: false,
    color,
    align: 'left',
    lineHeight: 1.15,
  }
}

export function newShapeLayer(shape: 'rect' | 'ellipse', x: number, y: number, w: number, h: number, fill: string): ShapeLayer {
  return {
    ...base(shape === 'rect' ? 'Rectangle' : 'Ellipse'),
    kind: 'shape',
    shape,
    x,
    y,
    w,
    h,
    rotation: 0,
    fill,
    stroke: null,
    strokeWidth: 4,
    radius: 0,
  }
}

export function newAdjustmentLayer(adjustment: Adjustment): AdjustmentLayer {
  const label = ADJUSTMENTS.find((a) => a.type === adjustment.type)?.label ?? 'Réglage'
  return { ...base(label), kind: 'adjustment', adjustment }
}

export const FONTS = ['Manrope', 'Inter', 'Georgia', 'Times New Roman', 'Arial', 'Courier New', 'Impact']
