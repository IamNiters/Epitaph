import { fieldsFor, MAX_ANNOTATIONS, operations, type Operation } from './core'

const closed = (properties: Record<string, unknown>, required = Object.keys(properties)) =>
  ({ type: 'object', additionalProperties: false, properties, required })
const number = (minimum: number, maximum: number) => ({ type: 'number', minimum, maximum })
const unit = number(0, 1)
const positive = { type: 'number', exclusiveMinimum: 0, maximum: 1 }
const id = { type: 'string', minLength: 1, maxLength: 128 }
const tagged = (kind: string, fields: Record<string, unknown> = {}) => closed({ kind: { const: kind }, ...fields })
const ref = (name: string) => ({ $ref: '#/$defs/' + name })
const box = { x: unit, y: unit, width: positive, height: positive }
const shapes = {
  global: tagged('global'),
  rect: tagged('rect', box),
  ellipse: tagged('ellipse', box),
  polygon: tagged('polygon', { points: { type: 'array', minItems: 3, maxItems: 256, items: ref('point') } }),
  mask: tagged('mask', { assetId: id }),
}

const annotationSchemas = (Object.keys(operations) as Operation[]).map((op) => {
  const shape = operations[op].region
  const allowed = shape === 'any' ? Object.keys(shapes) : shape === 'local'
    ? ['rect', 'ellipse', 'polygon', 'mask']
    : [shape]
  const params = closed(Object.fromEntries(Object.entries(fieldsFor(op)).map(([key, spec]) => {
    switch (spec.type) {
      case 'number': return [key, number(spec.min, spec.max)]
      case 'point': return [key, ref('point')]
      case 'color': return [key, { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' }]
      case 'fill': return [key, { const: 'content_aware' }]
      case 'text': return [key, { type: 'string', maxLength: spec.maxLength }]
      case 'media': return [key, { type: 'string', maxLength: 128 }]
    }
  })))
  return closed({
    id: ref('id'), op: { const: op }, region: { oneOf: allowed.map(ref) }, params,
    order: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER },
    enabled: { type: 'boolean' }, feather: unit, note: { type: 'string', maxLength: 500 },
  }, ['id', 'op', 'region', 'params', 'order', 'enabled', 'feather'])
})

const dimension = { type: 'integer', minimum: 1, maximum: 8192 }
export const schema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  title: 'Visual Retouching Language 1.0',
  $defs: { ...shapes, point: closed({ x: unit, y: unit }), id },
  ...closed({
    schemaVersion: { const: '1.0' },
    id,
    revision: { type: 'integer', minimum: 0, maximum: Number.MAX_SAFE_INTEGER },
    source: closed({ assetId: id, width: dimension, height: dimension }),
    annotations: { type: 'array', maxItems: MAX_ANNOTATIONS, items: { oneOf: annotationSchemas } },
  }),
}
