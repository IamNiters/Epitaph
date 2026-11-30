// Document file format (stored by the API as an opaque JSON blob):
// { format: "epitaph-layer", version: 1, width, height, layers: [...] }
// Raster pixels and masks are embedded as PNG data URLs.

import { apiRequest } from '../../api/client'
import { createCanvas, ctx2d, type DocState, type Layer } from './model'
import { flatten } from './render'

const API_BASE = import.meta.env.VITE_API_URL ?? ''
const FORMAT = 'epitaph-layer'

type SerializedLayer = Record<string, unknown> & { kind: Layer['kind'] }

function toDataUrl(c: HTMLCanvasElement) {
  return c.toDataURL('image/png')
}

export function serialize(doc: DocState): string {
  const layers = doc.layers.map((l) => {
    const { mask, ...rest } = l as Layer & { canvas?: HTMLCanvasElement }
    const out: SerializedLayer = { ...rest }
    if (l.kind === 'raster') out.canvas = toDataUrl(l.canvas)
    if (mask) out.mask = { enabled: mask.enabled, data: toDataUrl(mask.canvas) }
    return out
  })
  return JSON.stringify({ format: FORMAT, version: 1, width: doc.width, height: doc.height, layers })
}

async function canvasFromDataUrl(url: string): Promise<HTMLCanvasElement> {
  const img = new Image()
  img.src = url
  await img.decode()
  const c = createCanvas(img.naturalWidth, img.naturalHeight)
  ctx2d(c).drawImage(img, 0, 0)
  return c
}

export async function deserialize(json: string): Promise<DocState> {
  const raw = JSON.parse(json)
  if (raw?.format !== FORMAT || !Array.isArray(raw.layers)) throw new Error('Ce fichier n’est pas un document Layer.')
  const layers: Layer[] = []
  for (const l of raw.layers as SerializedLayer[]) {
    const mask = l.mask as { enabled: boolean; data: string } | undefined
    const layer = {
      ...l,
      mask: mask ? { enabled: mask.enabled, canvas: await canvasFromDataUrl(mask.data) } : null,
    } as Layer & { canvas?: unknown }
    if (l.kind === 'raster') layer.canvas = await canvasFromDataUrl(l.canvas as string)
    layers.push(layer as Layer)
  }
  return { width: raw.width, height: raw.height, layers }
}

export function canvasToBlob(c: HTMLCanvasElement, type = 'image/png', quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    c.toBlob((b) => (b ? resolve(b) : reject(new Error('Export impossible.'))), type, quality),
  )
}

export async function thumbnailBlob(doc: DocState, max = 320): Promise<Blob> {
  const flat = flatten(doc)
  const k = Math.min(1, max / Math.max(doc.width, doc.height))
  const c = createCanvas(doc.width * k, doc.height * k)
  const x = ctx2d(c)
  x.imageSmoothingQuality = 'high'
  x.drawImage(flat, 0, 0, c.width, c.height)
  return canvasToBlob(c)
}

export function loadImageFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Image illisible (PNG, JPEG, WebP, GIF ou AVIF).'))
    }
    img.src = url
  })
}

// --- API: /projects/{id}/documents, /documents/{id} ---------------------------------------

export interface DocumentInfo {
  id: string
  projectId: string
  name: string
  width: number
  height: number
  contentSize: number
  hasContent: boolean
  hasThumbnail: boolean
  createdAt: string
  updatedAt: string
}

export const listDocuments = (projectId: string) => apiRequest<DocumentInfo[]>(`/projects/${projectId}/documents`)

export const createDocument = (projectId: string, name: string, width: number, height: number) =>
  apiRequest<DocumentInfo>(`/projects/${projectId}/documents`, {
    method: 'POST',
    body: JSON.stringify({ name, width, height }),
  })

export const updateDocument = (id: string, patch: { name?: string; width?: number; height?: number }) =>
  apiRequest<DocumentInfo>(`/documents/${id}`, { method: 'PATCH', body: JSON.stringify(patch) })

export const thumbnailUrl = (id: string, version: string) =>
  `${API_BASE}/api/v1/documents/${id}/thumbnail?v=${encodeURIComponent(version)}`

async function putRaw(path: string, body: Blob | string, contentType: string) {
  const res = await fetch(`${API_BASE}/api/v1${path}`, {
    method: 'PUT',
    credentials: 'include',
    headers: { 'Content-Type': contentType },
    body,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => null)
    throw Object.assign(new Error(err?.error?.message ?? `Enregistrement impossible (${res.status}).`), {
      status: res.status,
    })
  }
}

/** Saves content + size + thumbnail of an existing document. */
export async function saveDocument(id: string, doc: DocState, name: string) {
  await putRaw(`/documents/${id}/content`, serialize(doc), 'application/json')
  await updateDocument(id, { name, width: doc.width, height: doc.height })
  await putRaw(`/documents/${id}/thumbnail`, await thumbnailBlob(doc), 'image/png')
}

export async function fetchDocumentContent(id: string): Promise<DocState> {
  const res = await fetch(`${API_BASE}/api/v1/documents/${id}/content`, { credentials: 'include' })
  if (!res.ok) throw new Error(res.status === 404 ? 'Document introuvable ou vide.' : `Ouverture impossible (${res.status}).`)
  return deserialize(await res.text())
}
