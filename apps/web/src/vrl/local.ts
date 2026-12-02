import { anchorOffset, bounds, MAX_PIXELS, type Annotation, type Region } from './core'
import { localCapabilities, type ExecutionPlan } from './compiler'

export type Pixels = { width: number; height: number; data: Uint8ClampedArray }

function segmentDistance(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const length = dx * dx + dy * dy
  const t = length ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length)) : 0
  return Math.hypot(x - ax - t * dx, y - ay - t * dy)
}

function opacity(region: Region, x: number, y: number, w: number, h: number, feather: number) {
  if (region.kind === 'global') return 1
  if (region.kind === 'mask') throw new Error('Masque externe indisponible.')
  let distance: number
  if (region.kind === 'polygon') {
    let inside = false
    distance = Infinity
    for (let i = 0, j = region.points.length - 1; i < region.points.length; j = i++) {
      const a = region.points[j]
      const b = region.points[i]
      if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside
      if (feather) distance = Math.min(distance, segmentDistance(x * w, y * h, a.x * w, a.y * h, b.x * w, b.y * h))
    }
    if (!inside) return 0
  } else if (region.kind === 'ellipse') {
    const rx = region.width / 2
    const ry = region.height / 2
    const radial = Math.hypot((x - region.x - rx) / rx, (y - region.y - ry) / ry)
    distance = (1 - radial) * Math.min(rx * w, ry * h)
  } else {
    distance = Math.min((x - region.x) * w, (region.x + region.width - x) * w,
      (y - region.y) * h, (region.y + region.height - y) * h)
  }
  return distance < 0 ? 0 : feather ? Math.min(1, distance / feather) : 1
}

function visit(region: Region, pixels: Pixels, feather: number, run: (x: number, y: number, i: number, weight: number) => void) {
  const { width: w, height: h } = pixels
  const b = bounds(region)
  const featherPixels = feather * Math.min(w, h)
  const right = Math.min(w, Math.ceil((b.x + b.width) * w))
  const bottom = Math.min(h, Math.ceil((b.y + b.height) * h))
  for (let y = Math.floor(b.y * h); y < bottom; y++) {
    for (let x = Math.floor(b.x * w); x < right; x++) {
      const weight = opacity(region, (x + 0.5) / w, (y + 0.5) / h, w, h, featherPixels)
      if (weight > 0) run(x, y, y * w + x, weight)
    }
  }
}

function blur(data: Uint8ClampedArray, x: number, y: number, c: number, w: number, h: number) {
  let total = 0
  for (let dy = -1; dy <= 1; dy++) {
    const row = Math.max(0, Math.min(h - 1, y + dy))
    for (let dx = -1; dx <= 1; dx++) {
      const column = Math.max(0, Math.min(w - 1, x + dx))
      total += data[(row * w + column) * 4 + c]
    }
  }
  return total / 9
}

function applyCorrection(pixels: Pixels, a: Annotation, protectedPixels: Uint8Array) {
  const { width: w, height: h, data } = pixels
  const amount = 'amount' in a.params ? a.params.amount / 100 : 0
  const exposure = a.op === 'dodge' || a.op === 'burn' ? 2 ** a.params.ev : 1
  const color = a.op === 'recolor' ? [1, 3, 5].map((c) => parseInt(a.params.color.slice(c, c + 2), 16)) : []
  const snapshot = ['clone', 'sharpen', 'soften'].includes(a.op) ? data.slice() : data
  let affected = false

  if (a.op === 'clone') {
    const offset = anchorOffset(a)
    const dx = Math.round(offset.x * w)
    const dy = Math.round(offset.y * h)
    if (dx === 0 && dy === 0) throw new Error('Déplacez l’ancre de destination de la duplication.')
    const destination = (x: number, y: number) => (y + dy) * w + x + dx
    visit(a.region, pixels, 0, (x, y, i) => {
      if (x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) throw new Error('Destination de duplication hors image.')
      if (protectedPixels[i] || protectedPixels[destination(x, y)]) throw new Error('La duplication touche une région protégée.')
    })
    visit(a.region, pixels, a.feather, (x, y, i, weight) => {
      affected = true
      const target = destination(x, y) * 4
      for (let c = 0; c < 4; c++) data[target + c] += (snapshot[i * 4 + c] - data[target + c]) * weight
    })
    return affected
  }

  visit(a.region, pixels, a.feather, (x, y, pixel, weight) => {
    if (protectedPixels[pixel]) return
    affected = true
    const i = pixel * 4
    const luminance = snapshot[i] * 0.2126 + snapshot[i + 1] * 0.7152 + snapshot[i + 2] * 0.0722
    for (let c = 0; c < 3; c++) {
      const value = snapshot[i + c]
      let next = value
      switch (a.op) {
        case 'dodge':
        case 'burn': next = value * exposure; break
        case 'contrast_up': next = 128 + (value - 128) * (1 + amount); break
        case 'contrast_down': next = 128 + (value - 128) * (1 - amount); break
        case 'saturate': next = value + (value - luminance) * amount; break
        case 'desaturate': next = value + (luminance - value) * amount; break
        case 'warm':
        case 'cool': next = value + (1 - c) * (a.op === 'warm' ? 1 : -1) * amount * 48; break
        case 'soften': next = value + (blur(snapshot, x, y, c, w, h) - value) * amount; break
        case 'sharpen': next = value + (value - blur(snapshot, x, y, c, w, h)) * amount; break
        case 'recolor': next = value + (color[c] - value) * amount; break
      }
      data[i + c] = value + (Math.max(0, Math.min(255, next)) - value) * weight
    }
  })
  return affected
}

function transformImage(pixels: Pixels, transform: Annotation): Pixels {
  const { width: w, height: h, data } = pixels
  if (transform.op === 'crop' && transform.region.kind === 'rect') {
    const r = transform.region
    const x = Math.min(w - 1, Math.round(r.x * w))
    const y = Math.min(h - 1, Math.round(r.y * h))
    const width = Math.max(1, Math.min(w - x, Math.round((r.x + r.width) * w) - x))
    const height = Math.max(1, Math.min(h - y, Math.round((r.y + r.height) * h) - y))
    const output = new Uint8ClampedArray(width * height * 4)
    for (let row = 0; row < height; row++) {
      const from = ((y + row) * w + x) * 4
      output.set(data.subarray(from, from + width * 4), row * width * 4)
    }
    return { width, height, data: output }
  }
  if (transform.op !== 'rotate' || !transform.params.degrees) return pixels
  const angle = transform.params.degrees * Math.PI / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const width = Math.ceil(Math.abs(w * cos) + Math.abs(h * sin) - 1e-10)
  const height = Math.ceil(Math.abs(w * sin) + Math.abs(h * cos) - 1e-10)
  if (width > 8192 || height > 8192 || width * height > MAX_PIXELS) throw new Error('Les dimensions après rotation dépassent la limite du moteur.')
  const output = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x + 0.5 - width / 2
      const dy = y + 0.5 - height / 2
      const sx = Math.floor(dx * cos + dy * sin + w / 2)
      const sy = Math.floor(-dx * sin + dy * cos + h / 2)
      if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue
      const from = (sy * w + sx) * 4
      output.set(data.subarray(from, from + 4), (y * width + x) * 4)
    }
  }
  return { width, height, data: output }
}

export async function renderLocal(input: Pixels, plan: ExecutionPlan, signal?: AbortSignal, progress?: (done: number, total: number) => void) {
  const { width, height } = input
  if (width !== plan.document.source.width || height !== plan.document.source.height || input.data.length !== width * height * 4) {
    throw new Error('Les dimensions de l’image ne correspondent pas au document.')
  }
  const all = [...plan.protection, ...plan.steps]
  const work = all.reduce((sum, a) => {
    const b = bounds(a.region)
    const complexity = a.region.kind === 'polygon' ? a.region.points.length : ['sharpen', 'soften'].includes(a.op) ? 12 : 1
    return sum + Math.ceil(b.width * width) * Math.ceil(b.height * height) * complexity
  }, 0)
  if (work > 220_000_000) throw new Error('Ce rendu est trop volumineux. Réduisez la taille de l’image ou des régions.')
  const pixels = { width, height, data: input.data.slice() }
  const lock = new Uint8Array(width * height)
  const warnings = [...plan.warnings]
  const total = all.length + Number(!!plan.transform)
  let done = 0
  for (const a of all) {
    signal?.throwIfAborted()
    if (a.op === 'preserve') visit(a.region, pixels, 0, (_x, _y, i) => { lock[i] = 1 })
    else if (!applyCorrection(pixels, a, lock)) warnings.push('La correction ' + (a.order + 1) + ' n’affecte aucun pixel.')
    progress?.(++done, total)
    await new Promise<void>((resolve) => setTimeout(resolve, 0))
  }
  signal?.throwIfAborted()
  const output = plan.transform ? transformImage(pixels, plan.transform) : pixels
  progress?.(total, total)
  return { pixels: output, manifest: { engine: localCapabilities.id, document: plan.document, warnings } }
}
