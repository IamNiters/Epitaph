import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Columns2, Expand, GalleryHorizontal, LayoutGrid, Minimize2, Sparkles, X } from 'lucide-react'
import { mediaUrl, type Media } from '../../api/studio'
import type { VRLDocument } from '../../vrl/core'
import { Overlay } from '../../vrl/Overlay'
import { documentKey, loadDocument } from '../../vrl/storage'
import { isWide, nodeWidth, NODE_WIDTH, type GraphNode, type OutputRef } from './graph'

type Props = {
  node: Extract<GraphNode, { type: 'output' }>
  items: OutputRef[]
  media?: Media[]
  account?: string
  onResize: (width: number) => void
  /** Removes one item from this Sorties node. */
  onDismiss?: (id: string) => void
  onSaveVersion?: (file: File) => Promise<Media | null>
  /** Creates generation nodes from VRL instructions on `sourceId`. */
  onVrlGenerate?: (sourceId: string, doc: VRLDocument, marked: File) => Promise<void>
}

const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()
const control = 'inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2 py-1 text-[11px] font-medium hover:bg-violet-500/10 dark:border-white/15'
const Editor = lazy(() => import('../../vrl/Editor').then((module) => ({ default: module.Editor })))

export function OutputMedia({ node, items, media, account, onResize, onDismiss, onSaveVersion, onVrlGenerate }: Props) {
  const images = items.filter((item) => item.kind === 'image')
  const [dialog, setDialog] = useState<{ mode: 'view' | 'vrl' | 'compare'; id: string }>()
  const [second, setSecond] = useState('')
  const [saving, setSaving] = useState(false)
  const [showAnnotations, setShowAnnotations] = useState(true)
  const [, refresh] = useState(0)
  const modal = useRef<HTMLDialogElement>(null)
  const [layout, setLayout] = useState<'viewer' | 'grid'>('viewer')
  const [index, setIndex] = useState(items.length - 1)
  // A new result arriving becomes the one shown.
  const count = useRef(items.length)
  useEffect(() => {
    if (items.length > count.current) setIndex(items.length - 1)
    else if (index > items.length - 1) setIndex(items.length - 1)
    count.current = items.length
  }, [items.length, index])
  const current = items[Math.max(0, Math.min(index, items.length - 1))]
  const currentImage = current?.kind === 'image' ? current : undefined
  const expanded = isWide(node)
  const label = (id: string) => media?.find((item) => item.id === id)?.originalFilename ?? 'Image ' + (images.findIndex((item) => item.id === id) + 1)

  useEffect(() => {
    const element = modal.current
    if (dialog && element && !element.open) element.showModal()
  }, [dialog])

  function annotations(id: string) {
    if (!account) return []
    try { return loadDocument(documentKey(account, id))?.annotations ?? [] } catch { return [] }
  }

  function open(mode: 'view' | 'vrl' | 'compare', id: string) {
    setSecond(images.find((image) => image.id !== id)?.id ?? '')
    setDialog({ mode, id })
  }

  /** One output, with a remove button on hover. */
  function renderItem(item: OutputRef, big = false, onSelect?: () => void) {
    return (
      <div key={item.id} className="group relative min-w-0">
        {item.kind === 'video' ? (
          <video src={mediaUrl(item.id)} controls muted playsInline preload="metadata"
            className="w-full rounded-xl border border-stone-200 bg-stone-950 dark:border-white/10" />
        ) : (
          <button type="button" aria-label={(onSelect ? 'Afficher ' : 'Ouvrir ') + label(item.id)}
            onClick={onSelect ?? (() => open('view', item.id))}
            className="relative block w-full min-w-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-950 dark:border-white/10">
            <img src={mediaUrl(item.id)} alt={label(item.id)} loading="lazy"
              className={'block w-full ' + (expanded || big ? 'h-auto' : 'aspect-square object-cover')} />
            {big && expanded && showAnnotations && <Overlay annotations={annotations(item.id)} />}
          </button>
        )}
        {onDismiss && (
          <button type="button" title="Retirer de cette sortie" aria-label={'Retirer ' + label(item.id) + ' de la sortie'}
            onClick={() => onDismiss(item.id)}
            className="absolute right-1.5 top-1.5 inline-flex size-6 items-center justify-center rounded-md bg-stone-950/70 text-white opacity-0 transition-opacity hover:bg-red-600 focus-visible:opacity-100 group-hover:opacity-100">
            <X size={12} />
          </button>
        )}
      </div>
    )
  }

  function compare(id: string) {
    if (second === id || !images.some((image) => image.id === second)) {
      setSecond(images.find((image) => image.id !== id)?.id ?? '')
    }
    setDialog({ mode: 'compare', id })
  }

  return (
    <div className="space-y-2" onPointerDown={stop}>
      <div className="flex flex-wrap items-center gap-1.5">
        {images.length > 0 && <button type="button" className={control} onClick={() => onResize(expanded ? NODE_WIDTH : images.length > 1 ? 720 : 560)}
          aria-expanded={expanded}>
          {expanded ? <Minimize2 size={12} /> : <Expand size={12} />}{expanded ? 'Réduire' : 'Agrandir'}
        </button>}
        {currentImage && layout === 'viewer' && account && onSaveVersion && <button type="button" className={control} onClick={() => open('vrl', currentImage.id)}>
          <Sparkles size={12} /> Écrire en VRL
        </button>}
        {images.length > 1 && <button type="button" className={control} onClick={() => open('compare', currentImage?.id ?? images[0].id)}>
          <Columns2 size={12} /> Comparer
        </button>}
        {items.length > 1 && <span className="ml-auto inline-flex rounded-lg border border-stone-200 p-0.5 dark:border-white/15">
          {([['viewer', GalleryHorizontal, 'Visionneuse'], ['grid', LayoutGrid, 'Toutes les images']] as const).map(([id, Icon, title]) => (
            <button key={id} type="button" title={title} aria-label={title} aria-pressed={layout === id} onClick={() => setLayout(id)}
              className="inline-flex size-6 items-center justify-center rounded-md text-stone-500 aria-pressed:bg-violet-500/20 aria-pressed:text-violet-700 dark:text-stone-300 dark:aria-pressed:text-violet-200">
              <Icon size={13} />
            </button>
          ))}
        </span>}
        {expanded && layout === 'viewer' && currentImage && annotations(currentImage.id).length > 0 && <label className="inline-flex items-center gap-1 text-[11px]">
          <input type="checkbox" checked={showAnnotations} onChange={(e) => setShowAnnotations(e.target.checked)} /> Annotations VRL
        </label>}
      </div>

      {layout === 'viewer' || items.length === 1 ? current && (
        <>
          {renderItem(current, true)}
          {items.length > 1 && (
            <>
              <div className="flex items-center gap-1.5">
                <button type="button" aria-label="Image précédente" disabled={index <= 0} onClick={() => setIndex(index - 1)}
                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-stone-200 disabled:opacity-35 dark:border-white/15"><ChevronLeft size={13} /></button>
                <input type="range" min={0} max={items.length - 1} value={Math.min(index, items.length - 1)} aria-label="Parcourir les sorties"
                  onChange={(e) => setIndex(+e.target.value)} className="min-w-0 flex-1 accent-[#7456F1]" />
                <button type="button" aria-label="Image suivante" disabled={index >= items.length - 1} onClick={() => setIndex(index + 1)}
                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-stone-200 disabled:opacity-35 dark:border-white/15"><ChevronRight size={13} /></button>
                <span className="shrink-0 text-[10px] font-medium tabular-nums text-stone-500 dark:text-stone-400">{Math.min(index, items.length - 1) + 1} / {items.length}</span>
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1" onWheel={stop}>
                {items.map((item, i) => (
                  <button key={item.id} type="button" aria-label={'Afficher ' + label(item.id)} aria-current={i === index}
                    onClick={() => setIndex(i)}
                    className="relative size-12 shrink-0 overflow-hidden rounded-lg border-2 border-transparent bg-stone-900 aria-[current=true]:border-[#7456F1]">
                    {item.kind === 'video'
                      ? <video src={mediaUrl(item.id)} muted preload="metadata" className="size-full object-cover" />
                      : <img src={mediaUrl(item.id)} alt="" loading="lazy" className="size-full object-cover" />}
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      ) : (
        <div className={'grid gap-2 ' + (nodeWidth(node) >= 560 ? 'grid-cols-3' : 'grid-cols-2')}>
          {items.map((item, i) => renderItem(item, false, () => { setIndex(i); setLayout('viewer') }))}
        </div>
      )}

      {dialog && (
        <dialog ref={modal} aria-labelledby={'output-dialog-' + node.id}
          className={dialog.mode === 'vrl'
            ? 'fixed inset-0 m-0 flex h-dvh max-h-none w-screen max-w-none flex-col overflow-hidden bg-white p-3 text-stone-900 backdrop:bg-black/65 dark:bg-stone-900 dark:text-stone-50 md:p-4'
            : 'fixed inset-0 m-auto max-h-[92dvh] w-[min(96vw,1280px)] max-w-none overflow-auto rounded-2xl bg-white p-3 text-stone-900 shadow-2xl backdrop:bg-black/65 dark:bg-stone-900 dark:text-stone-50 md:p-5'}
          onPointerDown={stop} onWheel={stop}
          onCancel={(e) => { e.preventDefault(); if (!saving) setDialog(undefined) }}>
          <div className="mb-3 flex shrink-0 flex-wrap items-center gap-2">
            <h2 id={'output-dialog-' + node.id} className="mr-auto min-w-0 truncate text-lg font-semibold">
              {dialog.mode === 'compare' ? 'Comparer les sorties' : dialog.mode === 'vrl' ? 'Écrire en VRL' : label(dialog.id)}
            </h2>
            <button type="button" className={control} disabled={saving} onClick={() => setDialog({ ...dialog, mode: 'view' })}>Image</button>
            {images.length > 1 && <button type="button" className={control} disabled={saving} onClick={() => compare(dialog.id)}>
              <Columns2 size={14} /> Comparer
            </button>}
            {account && onSaveVersion && <button type="button" className={control} disabled={saving} onClick={() => setDialog({ ...dialog, mode: 'vrl' })}>
              <Sparkles size={14} /> VRL
            </button>}
            <button type="button" className={control} disabled={saving} aria-label="Fermer" onClick={() => setDialog(undefined)}><X size={16} /></button>
          </div>
          {dialog.mode === 'view' && <img src={mediaUrl(dialog.id)} alt={label(dialog.id)} className="max-h-[76dvh] w-full rounded-xl bg-stone-950 object-contain" />}
          {dialog.mode === 'compare' && (
            <div className="grid grid-cols-2 gap-3">
              {[dialog.id, second].map((id, index) => (
                <figure key={index} className="min-w-0 space-y-2">
                  <label className="flex flex-col gap-1 text-xs font-medium">
                    {index === 0 ? 'Image de gauche' : 'Image de droite'}
                    <select className="w-full rounded-lg border border-stone-200 bg-transparent p-2 dark:border-white/15"
                      value={id} onChange={(e) => {
                        const next = e.target.value
                        if (index === 0) setDialog({ ...dialog, id: next })
                        else setSecond(next)
                      }}>
                      {images.map((image) => <option key={image.id} value={image.id}
                        disabled={image.id === (index === 0 ? second : dialog.id)}>{label(image.id)}</option>)}
                    </select>
                  </label>
                  {id && <img src={mediaUrl(id)} alt={label(id)} className="h-[min(63dvh,650px)] w-full rounded-xl bg-stone-950 object-contain" />}
                  {id && account && onSaveVersion && <button type="button" className={control}
                    onClick={() => open('vrl', id)}><Sparkles size={13} /> Écrire sur cette image</button>}
                </figure>
              ))}
            </div>
          )}
          {dialog.mode === 'vrl' && account && onSaveVersion && (
            <Suspense fallback={<p role="status">Chargement de VRL…</p>}>
              <div className="min-h-0 flex-1">
              <Editor key={dialog.id} assetId={dialog.id} fullscreen
              onCreateGeneration={onVrlGenerate ? async (doc, marked) => {
                await onVrlGenerate(dialog.id, doc, marked)
                setDialog(undefined)
              } : undefined} name={label(dialog.id)} sourceUrl={mediaUrl(dialog.id)}
              gallery={(media ?? []).filter((m) => m.kind === 'image' && m.id !== dialog.id)
                .map((m) => ({ id: m.id, name: m.originalFilename, url: mediaUrl(m.id) }))}
              storageKey={documentKey(account, dialog.id)} onDocumentChange={() => refresh((n) => n + 1)}
              onSave={async (file, manifest) => {
                setSaving(true)
                try {
                  const version = await onSaveVersion(file)
                  if (!version) throw new Error('Impossible d’ajouter la version au projet.')
                  try {
                    localStorage.setItem(documentKey(account, version.id) + ':manifest', JSON.stringify(manifest))
                  } catch { /* The new asset is already saved in GraphLabs. */ }
                } finally { setSaving(false) }
              }} />
              </div>
            </Suspense>
          )}
        </dialog>
      )}
    </div>
  )
}

