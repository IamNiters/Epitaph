import { parseDocument, serializeDocument, type VRLDocument } from './core'

export function documentKey(account: string, assetId: string) {
  return ['epitaph', 'vrl', '1.0', account, assetId].join(':')
}

export function loadDocument(key: string) {
  const raw = localStorage.getItem(key)
  return raw ? parseDocument(JSON.parse(raw)) : null
}

export function saveDocument(key: string, document: VRLDocument, expected: number | null) {
  const previous = loadDocument(key)
  if ((previous?.revision ?? null) !== expected) {
    throw new Error('Ce document a changé dans un autre onglet. Exportez votre travail avant de rouvrir l’éditeur.')
  }
  localStorage.setItem(key, serializeDocument(document))
}
