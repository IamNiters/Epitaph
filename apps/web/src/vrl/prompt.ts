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

/** Where each image sits among the generator's reference images (1 = the photo to edit). */
export type ReferenceLayout = { marks?: number; media?: Map<string, number> }

function action(a: Annotation, layout: ReferenceLayout): string {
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
    case 'create': {
      const ref = a.params.reference ? layout.media?.get(a.params.reference) : undefined
      return `Generate ${where.replace(/^in the /, 'inside the ')}: ${a.params.prompt.trim() || 'a natural improvement consistent with the scene'}` +
        (ref ? `, using the item shown in reference image ${ref} as the visual model (its look, shape and details), adapted to the scene's angle, scale and lighting` : '') +
        '. Blend it seamlessly with the surrounding lighting, perspective and style, and change nothing outside this area'
    }
    case 'preserve': return `Keep everything ${where} exactly unchanged`
  }
}

/** Gallery images chosen in « Générer ici » zones, in instruction order, without duplicates. */
export function referenceMedia(doc: VRLDocument): string[] {
  return [...new Set(numbered(doc).flatMap((a) => a.op === 'create' && a.params.reference ? [a.params.reference] : []))]
}

/**
 * Generation prompt that applies a VRL document. `layout` gives the position
 * of the numbered marks image and of gallery references among the generator's
 * reference images (`true`: marks as image 2, the original layout).
 */
export function vrlPrompt(doc: VRLDocument, layout: ReferenceLayout | boolean): string {
  const refs: ReferenceLayout = layout === true ? { marks: 2 } : layout === false ? {} : layout
  const steps = numbered(doc).map((a, i) => `${i + 1}. ${action(a, refs)}.${a.note?.trim() ? ` Note: ${a.note.trim()}` : ''}`)
  const several = refs.marks !== undefined || (refs.media?.size ?? 0) > 0
  return [
    several ? 'Edit the photo in reference image 1.' : 'Edit the reference photo.',
    ...(refs.marks !== undefined
      ? [`Reference image ${refs.marks} is the same photo with numbered retouching marks: use it only to locate the areas, and do not reproduce any outline, number or label in the result.`]
      : []),
    'Apply these retouching instructions (VRL), in order:',
    ...steps,
    'Keep everything else identical: same subject, identity, pose, framing, lighting and style, photorealistic.',
  ].join('\n')
}

export const opLabel = (a: Annotation) => operations[a.op].en
