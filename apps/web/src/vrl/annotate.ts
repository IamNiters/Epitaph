import { center, type Region, type VRLDocument } from './core'
import { numbered, opLabel } from './prompt'

function trace(ctx: CanvasRenderingContext2D, region: Region, w: number, h: number) {
  ctx.beginPath()
  if (region.kind === 'global' || region.kind === 'mask') ctx.rect(0, 0, w, h)
  else if (region.kind === 'polygon') {
    region.points.forEach((p, i) => (i ? ctx.lineTo(p.x * w, p.y * h) : ctx.moveTo(p.x * w, p.y * h)))
    ctx.closePath()
  } else if (region.kind === 'ellipse') {
    ctx.ellipse((region.x + region.width / 2) * w, (region.y + region.height / 2) * h, (region.width / 2) * w, (region.height / 2) * h, 0, 0, Math.PI * 2)
  } else ctx.rect(region.x * w, region.y * h, region.width * w, region.height * h)
}

/**
 * The source image with each enabled instruction outlined and numbered like
 * the generated prompt, used as a visual reference by image models.
 */
export async function renderMarked(image: HTMLImageElement, doc: VRLDocument): Promise<Blob> {
  const w = image.naturalWidth
  const h = image.naturalHeight
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas indisponible.')
  ctx.drawImage(image, 0, 0, w, h)
  const unit = Math.max(2, Math.round(Math.min(w, h) / 300))
  numbered(doc).forEach((a, i) => {
    const preserve = a.op === 'preserve'
    const color = preserve ? '#22c55e' : '#a855f7'
    trace(ctx, a.region, w, h)
    ctx.fillStyle = preserve ? 'rgba(34,197,94,.12)' : 'rgba(168,85,247,.14)'
    if (a.region.kind !== 'global') ctx.fill()
    ctx.setLineDash(preserve ? [unit * 4, unit * 3] : [])
    ctx.lineWidth = unit * 2.5
    ctx.strokeStyle = '#fff'
    ctx.stroke()
    ctx.lineWidth = unit * 1.5
    ctx.strokeStyle = color
    ctx.stroke()
    ctx.setLineDash([])

    const p = center(a.region)
    const text = `${i + 1} ${opLabel(a)}`
    ctx.font = `600 ${unit * 9}px system-ui, sans-serif`
    const tw = ctx.measureText(text).width
    const bw = tw + unit * 8
    const bh = unit * 14
    const x = Math.min(w - bw - unit, Math.max(unit, p.x * w - bw / 2))
    const y = Math.min(h - bh - unit, Math.max(unit, p.y * h - bh / 2))
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x, y, bw, bh, unit * 3)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x + unit * 4, y + bh / 2)
  })
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export de l’image annotée impossible.'))), 'image/png'),
  )
}
