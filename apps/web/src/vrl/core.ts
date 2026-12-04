export type Point = { x: number; y: number }
export type Region =
  | { kind: 'global' }
  | { kind: 'rect' | 'ellipse'; x: number; y: number; width: number; height: number }
  | { kind: 'polygon'; points: Point[] }
  | { kind: 'mask'; assetId: string }

type NumberField = { type: 'number'; min: number; max: number; initial: number; label: string; step: number }
type TextField = { type: 'text'; label: string; maxLength: number; placeholder: string }
/** An optional image from the user's gallery: its media ID, or '' for none. */
type MediaField = { type: 'media'; label: string }
type Field = NumberField | TextField | MediaField | { type: 'point' | 'color' | 'fill' }
const number = (label: string, min: number, max: number, initial: number, step = 1): NumberField =>
  ({ type: 'number', label, min, max, initial, step })
const amount = { amount: number('Intensité', 0, 100, 20) }
const fraction = (label: string) => number(label, 0, 1, 0, 0.01)
export const MAX_PROMPT = 500

export const operations = {
  dodge: { fr: 'Éclaircir', en: 'Dodge', group: 'Tonalité', region: 'any', fields: { ev: number('Exposition (EV)', 0, 3, 0.5, 0.05) } },
  burn: { fr: 'Assombrir', en: 'Burn', group: 'Tonalité', region: 'any', fields: { ev: number('Exposition (EV)', -3, 0, -0.5, 0.05) } },
  contrast_up: { fr: 'Contraste +', en: 'Contrast up', group: 'Tonalité', region: 'any', fields: amount },
  contrast_down: { fr: 'Contraste −', en: 'Contrast down', group: 'Tonalité', region: 'any', fields: amount },
  saturate: { fr: 'Saturation +', en: 'Saturate', group: 'Couleur', region: 'any', fields: amount },
  desaturate: { fr: 'Saturation −', en: 'Desaturate', group: 'Couleur', region: 'any', fields: amount },
  warm: { fr: 'Réchauffer', en: 'Warmer', group: 'Couleur', region: 'any', fields: amount },
  cool: { fr: 'Refroidir', en: 'Cooler', group: 'Couleur', region: 'any', fields: amount },
  sharpen: { fr: 'Accentuer', en: 'Sharpen', group: 'Texture', region: 'any', fields: amount },
  soften: { fr: 'Adoucir', en: 'Soften', group: 'Texture', region: 'any', fields: amount },
  remove: { fr: 'Supprimer', en: 'Remove', group: 'Retouche générative', region: 'local', fields: { fill: { type: 'fill' } } },
  clone: { fr: 'Dupliquer', en: 'Clone', group: 'Composition', region: 'local', fields: { sourceAnchor: { type: 'point' }, targetAnchor: { type: 'point' } } },
  move: { fr: 'Déplacer', en: 'Move', group: 'Retouche générative', region: 'local', fields: { targetAnchor: { type: 'point' } } },
  crop: { fr: 'Recadrer', en: 'Crop', group: 'Composition', region: 'rect', fields: {} },
  extend: { fr: 'Étendre', en: 'Extend', group: 'Retouche générative', region: 'global', fields: { left: fraction('Gauche'), right: fraction('Droite'), top: fraction('Haut'), bottom: fraction('Bas') } },
  rotate: { fr: 'Pivoter', en: 'Rotate', group: 'Composition', region: 'global', fields: { degrees: number('Angle (°)', -180, 180, 15) } },
  recolor: { fr: 'Recolorer', en: 'Recolor', group: 'Couleur', region: 'any', fields: { color: { type: 'color' }, amount: number('Intensité', 0, 100, 100) } },
  create: { fr: 'Générer ici', en: 'Generate', group: 'Créatif', region: 'any', fields: {
    prompt: { type: 'text', label: 'Ce qu’il faut créer', maxLength: MAX_PROMPT, placeholder: 'Ex. : une montre dorée au poignet' },
    reference: { type: 'media', label: 'Image de référence (galerie)' },
  } },
  preserve: { fr: 'Préserver', en: 'Preserve', group: 'Protection', region: 'any', fields: {} },
} as const satisfies Record<string, { fr: string; en: string; group: string; region: string; fields: Record<string, Field> }>

export type Operation = keyof typeof operations
type FieldValue<T> = T extends { type: 'number' } ? number : T extends { type: 'point' } ? Point : T extends { type: 'fill' } ? 'content_aware' : string
type Params<K extends Operation> = { -readonly [P in keyof typeof operations[K]['fields']]: FieldValue<typeof operations[K]['fields'][P]> }
export type Annotation = { [K in Operation]: {
  id: string; op: K; region: Region; params: Params<K>; order: number; enabled: boolean; feather: number; note?: string
} }[Operation]
export type VRLDocument = {
  schemaVersion: '1.0'; id: string; revision: number
  source: { assetId: string; width: number; height: number }
  annotations: Annotation[]
}

export const MAX_PIXELS = 16_000_000
export const MAX_ANNOTATIONS = 64
export const geometry = new Set<Operation>(['crop', 'extend', 'rotate'])
export const fieldsFor = (op: Operation): Record<string, Field> => operations[op].fields
export const inRange = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max
const text = (v: unknown, max = 128): v is string => typeof v === 'string' && v.length > 0 && v.length <= max
const int = (v: unknown, min: number, max: number) => inRange(v, min, max) && Number.isSafeInteger(v)
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const keys = (v: Record<string, unknown>, allowed: string[]) => Object.keys(v).every((k) => allowed.includes(k))
const point = (v: unknown): v is Point => record(v) && keys(v, ['x', 'y']) && inRange(v.x, 0, 1) && inRange(v.y, 0, 1)

function validRegion(v: unknown): v is Region {
  if (!record(v)) return false
  switch (v.kind) {
    case 'global': return keys(v, ['kind'])
    case 'mask': return keys(v, ['kind', 'assetId']) && text(v.assetId)
    case 'rect':
    case 'ellipse':
      return keys(v, ['kind', 'x', 'y', 'width', 'height']) &&
        inRange(v.x, 0, 1) && inRange(v.y, 0, 1) && inRange(v.width, Number.EPSILON, 1) &&
        inRange(v.height, Number.EPSILON, 1) && v.x + v.width <= 1 + Number.EPSILON && v.y + v.height <= 1 + Number.EPSILON
    case 'polygon': {
      if (!keys(v, ['kind', 'points']) || !Array.isArray(v.points) || v.points.length < 3 || v.points.length > 256 || !v.points.every(point)) return false
      const [a, ...rest] = v.points
      const b = rest.find((p) => p.x !== a.x || p.y !== a.y)
      return !!b && rest.some((p) => Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) > Number.EPSILON)
    }
    default: return false
  }
}

export function acceptsRegion(op: Operation, region: Region) {
  const expected = operations[op].region
  return expected === 'any' || (expected === 'local' ? region.kind !== 'global' : region.kind === expected)
}

export function bounds(region: Region) {
  if (region.kind === 'global' || region.kind === 'mask') return { x: 0, y: 0, width: 1, height: 1 }
  if (region.kind !== 'polygon') return region
  const xs = region.points.map((p) => p.x)
  const ys = region.points.map((p) => p.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

export function center(region: Region): Point {
  const b = bounds(region)
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
}

export function anchorOffset(a: Extract<Annotation, { op: 'clone' | 'move' }>) {
  const source = a.op === 'clone' ? a.params.sourceAnchor : center(a.region)
  return { x: a.params.targetAnchor.x - source.x, y: a.params.targetAnchor.y - source.y }
}

export function createAnnotation(op: Operation, region: Region, order: number): Annotation {
  const params = Object.fromEntries(Object.entries(fieldsFor(op)).map(([key, field]) => [
    key, field.type === 'number' ? field.initial : field.type === 'color' ? '#4477AA'
      : field.type === 'fill' ? 'content_aware' : field.type === 'text' || field.type === 'media' ? '' : center(region),
  ]))
  return { id: crypto.randomUUID(), op, region, params, order, enabled: true, feather: 0 } as Annotation
}

export function validateDocument(input: unknown): string[] {
  if (!record(input)) return ['Document VRL invalide.']
  const { source, annotations } = input
  if (input.schemaVersion !== '1.0') return ['Version VRL non prise en charge.']
  if (!keys(input, ['schemaVersion', 'id', 'revision', 'source', 'annotations']) ||
      !text(input.id) || !int(input.revision, 0, Number.MAX_SAFE_INTEGER) || !record(source) ||
      !keys(source, ['assetId', 'width', 'height']) || !text(source.assetId) ||
      !inRange(source.width, 1, 8192) || !inRange(source.height, 1, 8192) ||
      !Number.isInteger(source.width) || !Number.isInteger(source.height) ||
      source.width * source.height > MAX_PIXELS || !Array.isArray(annotations) || annotations.length > MAX_ANNOTATIONS) {
    return ['Métadonnées, dimensions ou nombre d’instructions hors limites.']
  }

  const errors: string[] = []
  const ids = new Set<string>()
  const orders = new Set<number>()
  let transforms = 0
  for (const [index, raw] of annotations.entries()) {
    const prefix = 'Instruction ' + (index + 1) + ' — '
    if (!record(raw) || !keys(raw, ['id', 'op', 'region', 'params', 'order', 'enabled', 'feather', 'note']) ||
        !text(raw.id) || typeof raw.op !== 'string' || !Object.hasOwn(operations, raw.op) ||
        !inRange(raw.order, 0, Number.MAX_SAFE_INTEGER) || !Number.isSafeInteger(raw.order) ||
        typeof raw.enabled !== 'boolean' || !inRange(raw.feather, 0, 1) ||
        (raw.note !== undefined && (typeof raw.note !== 'string' || raw.note.length > 500))) {
      errors.push(prefix + 'champs invalides.')
      continue
    }
    if (ids.has(raw.id) || orders.has(raw.order)) errors.push(prefix + 'ID ou ordre en double.')
    ids.add(raw.id)
    orders.add(raw.order)
    const op = raw.op as Operation
    if (raw.enabled && geometry.has(op)) transforms++
    const { region, params } = raw
    if (!validRegion(region) || !acceptsRegion(op, region)) {
      errors.push(prefix + 'région incompatible ou hors image.')
      continue
    }
    const fields = fieldsFor(op)
    if (!record(params) || !keys(params, Object.keys(fields)) || Object.entries(fields).some(([name, field]) => {
      const value = params[name]
      switch (field.type) {
        case 'number': return !inRange(value, field.min, field.max)
        case 'point': return !point(value)
        case 'color': return typeof value !== 'string' || !/^#[0-9a-f]{6}$/i.test(value)
        case 'fill': return value !== 'content_aware'
        case 'text': return typeof value !== 'string' || value.length > field.maxLength
        case 'media': return typeof value !== 'string' || value.length > 128
      }
    })) {
      errors.push(prefix + 'paramètres invalides.')
      continue
    }
    if (op === 'extend' && Object.values(params).every((v) => v === 0)) errors.push(prefix + 'indiquez une extension positive.')
    if ((op === 'move' || op === 'clone') && region.kind !== 'mask') {
      const offset = anchorOffset(raw as unknown as Extract<Annotation, { op: 'clone' | 'move' }>)
      const b = bounds(region)
      if (b.x + offset.x < -1e-10 || b.y + offset.y < -1e-10 ||
          b.x + b.width + offset.x > 1 + 1e-10 || b.y + b.height + offset.y > 1 + 1e-10) {
        errors.push(prefix + 'destination hors image.')
      }
    }
  }
  if (transforms > 1) errors.push('Activez une seule transformation géométrique par rendu.')
  return errors
}

export function parseDocument(input: unknown): VRLDocument {
  const errors = validateDocument(input)
  if (errors.length) throw new Error(errors.join(' '))
  return input as VRLDocument
}

export function serializeDocument(document: VRLDocument) {
  return JSON.stringify(parseDocument(document), null, 2) + '\n'
}
