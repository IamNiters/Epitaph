import { bounds, geometry, parseDocument, type Annotation, type Operation, type VRLDocument } from './core'

export const localCapabilities = {
  id: 'vrl-local/1.0',
  operations: new Set<Operation>([
    'dodge', 'burn', 'contrast_up', 'contrast_down', 'saturate', 'desaturate', 'warm', 'cool',
    'sharpen', 'soften', 'clone', 'crop', 'rotate', 'recolor', 'preserve',
  ]),
  masks: false,
  cancellation: 'between-steps',
  external: false,
} as const

export const unsupportedReason: Partial<Record<Operation, string>> = {
  remove: 'La reconstruction du fond exige un moteur d’inpainting avec masque vérifié.',
  move: 'Le comblement de la zone source exige un moteur d’inpainting avec masque vérifié.',
  extend: 'La génération de pixels hors cadre exige un moteur d’extension compatible.',
  create: 'La création de contenu passe par un modèle de génération : utilisez « Générer depuis ces annotations ».',
}

export type ExecutionPlan = {
  document: VRLDocument
  steps: Annotation[]
  protection: Annotation[]
  transform?: Annotation
  warnings: string[]
}

const opposites: Partial<Record<Operation, Operation>> = {
  dodge: 'burn', contrast_up: 'contrast_down', saturate: 'desaturate', warm: 'cool', sharpen: 'soften',
}

export function compileDocument(input: unknown, capabilities = localCapabilities): ExecutionPlan {
  const document = parseDocument(input)
  const active = document.annotations.filter((a) => a.enabled).sort((a, b) => a.order - b.order)
  if (!active.some((a) => a.op !== 'preserve')) throw new Error('Ajoutez au moins une correction active.')
  for (const a of active) {
    if (!capabilities.operations.has(a.op)) throw new Error(unsupportedReason[a.op] ?? 'Opération non prise en charge.')
    if (a.region.kind === 'mask' && !capabilities.masks) throw new Error('Le moteur local ne prend pas en charge les fichiers de masque.')
  }
  const steps = active.filter((a) => a.op !== 'preserve' && !geometry.has(a.op))
  const protection = active.filter((a) => a.op === 'preserve')
  const transform = active.find((a) => geometry.has(a.op))
  const warnings: string[] = []
  steps.forEach((a) => {
    const box = bounds(a.region)
    if (steps.some((b) => {
      if (opposites[a.op] !== b.op) return false
      const other = bounds(b.region)
      return box.x < other.x + other.width && box.x + box.width > other.x &&
        box.y < other.y + other.height && box.y + box.height > other.y
    })) warnings.push('Des corrections opposées peuvent se superposer.')
  })
  if (transform?.op === 'crop' && protection.length) {
    warnings.push('Le recadrage peut exclure une zone protégée.')
  }
  return { document, steps, protection, transform, warnings: [...new Set(warnings)] }
}
