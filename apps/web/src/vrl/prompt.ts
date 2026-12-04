import { anchorOffset, bounds, operations, type Annotation, type Region, type VRLDocument } from './core'

/** Enabled instructions, in document order: the numbering shared by the prompt and the marked image. */
export function numbered(doc: VRLDocument): Annotation[] {
  return [...doc.annotations].filter((a) => a.enabled).sort((a, b) => a.order - b.order)
}

const pct = (v: number) => Math.round(v * 100) + '%'

function place(x: number, y: number) {
  const v = y < 1 / 3 ? 'top' : y > 2 / 3 ? 'bottom' : 'middle'
  const h = x < 1 / 3 ? 'left' : x > 2 / 3 ? 'right' : 'center'
  return v === 'middle' && h === 'center' ? 'center' : v + '-' + h
}

/** Plain-language location of a region, with normalized coordinates for precision. */
export function describeRegion(region: Region): string {
  if (region.kind === 'global' || region.kind === 'mask') return 'on the whole image'
  const b = bounds(region)
  const shape = region.kind === 'ellipse' ? 'oval' : region.kind === 'polygon' ? 'freeform' : 'rectangular'
  return `in the ${shape} area at the ${place(b.x + b.width / 2, b.y + b.height / 2)} of the image ` +
    `(from ${pct(b.x)}, ${pct(b.y)} to ${pct(b.x + b.width)}, ${pct(b.y + b.height)} of width/height)`
}

function action(a: Annotation): string {
  const where = describeRegion(a.region)
  switch (a.op) {
    case 'dodge': return `Brighten (+${a.params.ev} EV) ${where}`
    case 'burn': return `Darken (${a.params.ev} EV) ${where}`
    case 'contrast_up': return `Increase contrast by ${a.params.amount}% ${where}`
    case 'contrast_down': return `Reduce contrast by ${a.params.amount}% ${where}`
    case 'saturate': return `Increase color saturation by ${a.params.amount}% ${where}`
    case 'desaturate': return `Reduce color saturation by ${a.params.amount}% ${where}`
    case 'warm': return `Make the colors warmer by ${a.params.amount}% ${where}`
    case 'cool': return `Make the colors cooler by ${a.params.amount}% ${where}`
    case 'sharpen': return `Sharpen details by ${a.params.amount}% ${where}`
    case 'soften': return `Soften / smooth by ${a.params.amount}% ${where}`
    case 'recolor': return `Recolor to ${a.params.color} at ${a.params.amount}% strength ${where}`
    case 'remove': return `Remove what is ${where.replace(/^in the /, 'inside the ')} and fill it naturally with the surrounding background`
    case 'move': {
      const o = anchorOffset(a)
      return `Move the content ${where} by ${pct(o.x)} horizontally and ${pct(o.y)} vertically, filling the vacated area naturally`
    }
    case 'clone': {
      const o = anchorOffset(a)
      return `Duplicate the content ${where} and place the copy ${pct(o.x)} horizontally and ${pct(o.y)} vertically away`
    }
    case 'crop': return `Crop the image to the area ${where.replace(/^in the /, '')}`
    case 'extend': {
      const sides = (['left', 'right', 'top', 'bottom'] as const).filter((s) => a.params[s] > 0)
        .map((s) => `${s} by ${pct(a.params[s])}`)
      return `Extend the canvas (${sides.join(', ')}) and fill the new space consistently with the scene`
    }
    case 'rotate': return `Rotate the image by ${a.params.degrees}°`
    case 'create': return `Generate ${where.replace(/^in the /, 'inside the ')}: ${a.params.prompt.trim() || 'a natural improvement consistent with the scene'}. Blend it seamlessly with the surrounding lighting, perspective and style, and change nothing outside this area`
    case 'preserve': return `Keep everything ${where} exactly unchanged`
  }
}

/** Generation prompt that applies a VRL document; `marked` when the numbered marks image is wired too. */
export function vrlPrompt(doc: VRLDocument, marked: boolean): string {
  const steps = numbered(doc).map((a, i) => `${i + 1}. ${action(a)}.${a.note?.trim() ? ` Note: ${a.note.trim()}` : ''}`)
  return [
    marked
      ? 'Edit the photo in reference image 1. Reference image 2 is the same photo with numbered retouching marks: use it only to locate the areas, and do not reproduce any outline, number or label in the result.'
      : 'Edit the reference photo.',
    'Apply these retouching instructions (VRL), in order:',
    ...steps,
    'Keep everything else identical: same subject, identity, pose, framing, lighting and style, photorealistic.',
  ].join('\n')
}

export const opLabel = (a: Annotation) => operations[a.op].en
