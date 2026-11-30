// Selections are document-sized canvases whose alpha is the selection
// strength (opaque = selected). A new canvas is created for every change so
// history snapshots can keep the previous one by reference.

import { createCanvas, ctx2d } from './model'

export type SelectMode = 'replace' | 'add' | 'subtract' | 'intersect'

export type ShapeSpec =
  | { type: 'rect'; x: number; y: number; w: number; h: number }
  | { type: 'ellipse'; x: number; y: number; w: number; h: number }
  | { type: 'polygon'; points: [number, number][] }

export function shapeCanvas(spec: ShapeSpec, width: number, height: number): HTMLCanvasElement {
  const c = createCanvas(width, height)
  const x = ctx2d(c)
  x.fillStyle = '#000'
  x.beginPath()
  if (spec.type === 'rect') x.rect(spec.x, spec.y, spec.w, spec.h)
  else if (spec.type === 'ellipse') x.ellipse(spec.x + spec.w / 2, spec.y + spec.h / 2, Math.abs(spec.w / 2), Math.abs(spec.h / 2), 0, 0, Math.PI * 2)
  else {
    spec.points.forEach(([px, py], i) => (i === 0 ? x.moveTo(px, py) : x.lineTo(px, py)))
    x.closePath()
  }
  x.fill()
  return c
}

/** Combines a new shape with the current selection. Returns null for an empty result. */
export function combine(
  current: HTMLCanvasElement | null,
  shape: HTMLCanvasElement,
  mode: SelectMode,
): HTMLCanvasElement | null {
  if (mode === 'replace') return isEmpty(shape) ? null : shape
  if (!current) return mode === 'add' ? shape : null
  const out = createCanvas(current.width, current.height)
  const x = ctx2d(out)
  x.drawImage(current, 0, 0)
  x.globalCompositeOperation = mode === 'add' ? 'source-over' : mode === 'subtract' ? 'destination-out' : 'destination-in'
  x.drawImage(shape, 0, 0)
  return isEmpty(out) ? null : out
}

export function selectAll(width: number, height: number): HTMLCanvasElement {
  const c = createCanvas(width, height)
  const x = ctx2d(c)
  x.fillStyle = '#000'
  x.fillRect(0, 0, width, height)
  return c
}

export function invert(current: HTMLCanvasElement | null, width: number, height: number): HTMLCanvasElement | null {
  const all = selectAll(width, height)
  if (!current) return all
  const x = ctx2d(all)
  x.globalCompositeOperation = 'destination-out'
  x.drawImage(current, 0, 0)
  return isEmpty(all) ? null : all
}

export function bounds(sel: HTMLCanvasElement): { x: number; y: number; w: number; h: number } | null {
  const { width, height } = sel
  const d = ctx2d(sel).getImageData(0, 0, width, height).data
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (d[(y * width + x) * 4 + 3] > 0) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
}

function isEmpty(c: HTMLCanvasElement): boolean {
  return bounds(c) === null
}

/**
 * Flood fill on RGBA data. Returns a 0/255 mask of matching pixels.
 * `contiguous: false` selects every pixel within tolerance (Photoshop's
 * "Contiguous" unchecked).
 */
export function floodMask(
  data: ImageData,
  sx: number,
  sy: number,
  tolerance: number,
  contiguous: boolean,
): Uint8Array {
  const { width, height } = data
  const d = data.data
  const mask = new Uint8Array(width * height)
  if (sx < 0 || sy < 0 || sx >= width || sy >= height) return mask
  const i0 = (sy * width + sx) * 4
  const [r0, g0, b0, a0] = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]]
  const tol = tolerance
  const match = (p: number) => {
    const i = p * 4
    return (
      Math.abs(d[i] - r0) <= tol &&
      Math.abs(d[i + 1] - g0) <= tol &&
      Math.abs(d[i + 2] - b0) <= tol &&
      Math.abs(d[i + 3] - a0) <= tol
    )
  }
  if (!contiguous) {
    for (let p = 0; p < width * height; p++) if (match(p)) mask[p] = 255
    return mask
  }
  // Scanline fill.
  const stack: number[] = [sx, sy]
  while (stack.length) {
    const y = stack.pop()!
    let x = stack.pop()!
    let p = y * width + x
    while (x >= 0 && !mask[p] && match(p)) {
      x--
      p--
    }
    x++
    p++
    let up = false
    let down = false
    while (x < width && !mask[p] && match(p)) {
      mask[p] = 255
      if (y > 0) {
        const q = p - width
        if (!mask[q] && match(q)) {
          if (!up) {
            stack.push(x, y - 1)
            up = true
          }
        } else up = false
      }
      if (y < height - 1) {
        const q = p + width
        if (!mask[q] && match(q)) {
          if (!down) {
            stack.push(x, y + 1)
            down = true
          }
        } else down = false
      }
      x++
      p++
    }
  }
  return mask
}

export function maskToCanvas(mask: Uint8Array, width: number, height: number): HTMLCanvasElement {
  const c = createCanvas(width, height)
  const img = new ImageData(width, height)
  for (let p = 0; p < mask.length; p++) img.data[p * 4 + 3] = mask[p]
  ctx2d(c).putImageData(img, 0, 0)
  return c
}

/** Boundary pixels of a selection (alpha ≥ 128 next to < 128), for marching ants. */
export function edgePixels(sel: HTMLCanvasElement): Int32Array {
  const { width, height } = sel
  const d = ctx2d(sel).getImageData(0, 0, width, height).data
  const on = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && d[(y * width + x) * 4 + 3] >= 128
  const out: number[] = []
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (on(x, y) && (!on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1))) out.push(y * width + x)
    }
  }
  return Int32Array.from(out)
}

/** Draws animated ants (alternating black/white dashes) into a document-sized canvas. */
export function drawAnts(target: HTMLCanvasElement, edges: Int32Array, width: number, phase: number) {
  const x = ctx2d(target)
  const img = x.createImageData(target.width, target.height)
  const d = img.data
  for (let k = 0; k < edges.length; k++) {
    const p = edges[k]
    const px = p % width
    const py = (p - px) / width
    const v = ((px + py + phase) >> 2) & 1 ? 255 : 0
    const i = p * 4
    d[i] = d[i + 1] = d[i + 2] = v
    d[i + 3] = 255
  }
  x.putImageData(img, 0, 0)
}
