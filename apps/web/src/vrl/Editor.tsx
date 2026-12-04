import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Download, GitBranchPlus, ImagePlus, Loader2, Redo2, Sparkles, Undo2, Upload, X } from 'lucide-react'
import { acceptsRegion, createAnnotation, fieldsFor, MAX_ANNOTATIONS, operations, parseDocument, serializeDocument, validateDocument,
  type Annotation, type Operation, type Point, type Region, type VRLDocument } from './core'
import { compileDocument, unsupportedReason } from './compiler'
import { renderLocal } from './local'
import { downloadJson, encodePng, readPixels } from './browser'
import { loadDocument, saveDocument } from './storage'
import { Glyph } from './glyphs'
import { Overlay } from './Overlay'
import { Viewport } from './Viewport'
import { renderMarked } from './annotate'

const globalRegion: Region = { kind: 'global' }
const kinds = [['global', 'Image entière'], ['rect', 'Rectangle'], ['ellipse', 'Ellipse'], ['polygon', 'Polygone']] as const
const operationsByGroup = new Map<string, Operation[]>()
for (const op of Object.keys(operations) as Operation[]) {
  const group = operations[op].group
  operationsByGroup.set(group, [...(operationsByGroup.get(group) ?? []), op])
}
const button = 'btn-secondary rounded-lg px-2.5 py-1.5 text-xs disabled:opacity-40'
const field = 'rounded-md border border-stone-300 bg-transparent p-1.5 text-sm dark:border-white/20'

type Preview = { url: string; png: Blob; manifest: Awaited<ReturnType<typeof renderLocal>>['manifest'] }
/** An image of the user's gallery, offered as reference for « Générer ici » zones. */
export type GalleryImage = { id: string; name: string; url: string }
type Props = {
  sourceUrl: string
  assetId: string
  name: string
  storageKey: string
  onSave: (png: File, manifest: Preview['manifest']) => Promise<void>
  onDocumentChange: () => void
  /** Full-page layout: the image fills the space in a pan & zoom canvas. */
  fullscreen?: boolean
  /** Turns the instructions into a new generation (marked reference image + prompt). */
  onCreateGeneration?: (doc: VRLDocument, marked: File) => Promise<void>
  /** Images that « Générer ici » zones can take as reference (generation only). */
  gallery?: GalleryImage[]
}

export function Editor({ sourceUrl, assetId, name, storageKey, onSave, onDocumentChange, fullscreen = false, onCreateGeneration, gallery = [] }: Props) {
  const img = useRef<HTMLImageElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const controller = useRef<AbortController | null>(null)
  const uploadPending = useRef(false)
  const savedRevision = useRef<number | null>(null)
  const [doc, setDoc] = useState<VRLDocument | null>(null)
  const [past, setPast] = useState<Annotation[][]>([])
  const [future, setFuture] = useState<Annotation[][]>([])
  const [selected, setSelected] = useState<string>()
  const [picking, setPicking] = useState<string>()
  const [tool, setTool] = useState<Operation>()
  const [kind, setKind] = useState<(typeof kinds)[number][0]>('rect')
  const [region, setRegion] = useState<Region>()
  const [draft, setDraft] = useState<Region>()
  const [polygon, setPolygon] = useState<Point[]>([])
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [natural, setNatural] = useState<{ width: number; height: number }>()
  const [creating, setCreating] = useState(false)
  const [created, setCreated] = useState(false)
  const [start, setStart] = useState<Point>()
  const [replaceRegion, setReplaceRegion] = useState(false)
  const [preview, setPreview] = useState<Preview>()
  const [progress, setProgress] = useState<number>()
  const [accepted, setAccepted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [storageError, setStorageError] = useState('')
  const [cropConfirmed, setCropConfirmed] = useState(false)
  const [imported, setImported] = useState<VRLDocument>()
  const active = doc?.annotations.find((a) => a.id === selected)
  const busy = progress !== undefined || saving || creating

  useEffect(() => () => { controller.current?.abort() }, [])
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url) }, [preview])

  function ready(image: HTMLImageElement) {
    setNatural({ width: image.naturalWidth, height: image.naturalHeight })
    if (doc) return
    const source = { assetId, width: image.naturalWidth, height: image.naturalHeight }
    try {
      const previous = loadDocument(storageKey)
      savedRevision.current = previous?.revision ?? null
      if (previous && (previous.source.assetId !== assetId ||
          previous.source.width !== source.width || previous.source.height !== source.height)) {
        throw new Error('Le document enregistré correspond à une image différente.')
      }
      if (previous) { setDoc(previous); return }
    } catch (e) {
      setStorageError(message(e))
    }
    const next = { schemaVersion: '1.0' as const, id: crypto.randomUUID(), revision: 0, source, annotations: [] }
    try { setDoc(parseDocument(next)) } catch (e) { setError(message(e)) }
  }

  function store(next: VRLDocument) {
    setDoc(next)
    setCreated(false)
    setPreview(undefined)
    setAccepted(false)
    setCropConfirmed(false)
    try {
      saveDocument(storageKey, next, savedRevision.current)
      savedRevision.current = next.revision
      setStorageError('')
      onDocumentChange()
    } catch (e) { setStorageError(message(e)) }
  }

  function commit(annotations: Annotation[]) {
    if (!doc) return
    setPast((list) => [...list.slice(-49), doc.annotations])
    setFuture([])
    store({ ...doc, revision: doc.revision + 1, annotations: annotations.map((a, order) => ({ ...a, order })) })
  }

  function undo(redo = false) {
    const stack = redo ? future : past
    if (!doc || !stack.length) return
    if (redo) {
      setFuture(stack.slice(0, -1))
      setPast([...past, doc.annotations])
    } else {
      setPast(stack.slice(0, -1))
      setFuture([...future, doc.annotations])
    }
    store({ ...doc, revision: doc.revision + 1, annotations: stack[stack.length - 1] })
  }

  function edit(patch: Partial<Pick<Annotation, 'region' | 'feather' | 'note' | 'enabled'>>) {
    if (doc) commit(doc.annotations.map((a) => a.id === selected ? { ...a, ...patch } : a))
  }

  function param(key: string, value: string | number | Point) {
    if (doc) commit(doc.annotations.map((a) => a.id === selected
      ? { ...a, params: { ...a.params, [key]: value } } as Annotation : a))
  }

  function add(op: Operation, shape: Region) {
    if (!doc || doc.annotations.length >= MAX_ANNOTATIONS) { setError('Limite de 64 instructions atteinte.'); return }
    if (!acceptsRegion(op, shape)) { setError('Cette opération requiert une autre forme de sélection.'); return }
    const annotation = createAnnotation(op, shape, doc.annotations.length)
    commit([...doc.annotations, annotation])
    setSelected(annotation.id)
    setTool(undefined)
    setRegion(undefined)
    setError('')
  }

  function selectTool(op: Operation) {
    setError('')
    setReplaceRegion(false)
    const expected = operations[op].region
    if (expected === 'global') { add(op, globalRegion); return }
    if (region && acceptsRegion(op, region)) { add(op, region); return }
    if (kind === 'global' && acceptsRegion(op, globalRegion)) { add(op, globalRegion); return }
    if (expected === 'rect' || kind === 'global') setKind('rect')
    setTool(op)
  }

  function finish(shape: Region) {
    if (replaceRegion && active && acceptsRegion(active.op, shape)) {
      edit({ region: shape })
      setReplaceRegion(false)
    } else if (tool) add(tool, shape)
    else setRegion(shape)
    setDraft(undefined)
  }

  function coordinates(event: PointerEvent<HTMLElement>): Point {
    const box = event.currentTarget.getBoundingClientRect()
    return { x: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)),
      y: Math.max(0, Math.min(1, (event.clientY - box.top) / box.height)) }
  }

  function dragRegion(from: Point, to: Point): Region {
    return { kind: kind === 'ellipse' ? 'ellipse' : 'rect', x: Math.min(from.x, to.x), y: Math.min(from.y, to.y),
      width: Math.abs(from.x - to.x), height: Math.abs(from.y - to.y) }
  }

  function reorder(index: number, offset: number) {
    if (!doc) return
    const next = [...doc.annotations]
    const destination = index + offset
    if (destination < 0 || destination >= next.length) return
    const [item] = next.splice(index, 1)
    next.splice(destination, 0, item)
    commit(next)
  }

  // A « Générer ici » zone needs a description before it can drive a generation.
  const missingPrompt = !!doc?.annotations.some((a) => a.enabled && a.op === 'create' && !a.params.prompt.trim())
  let validation = ''
  let cropNeedsConfirmation = false
  let warnings: string[] = []
  if (doc?.annotations.some((a) => a.enabled && a.op !== 'preserve')) {
    try {
      const plan = compileDocument(doc)
      warnings = plan.warnings
      cropNeedsConfirmation = plan.transform?.op === 'crop' && plan.protection.length > 0
    } catch (e) { validation = message(e) }
  }
  // « Générer ici » is not an error: it goes through a generation model.
  const generativeOnly = validation === unsupportedReason.create

  async function render() {
    if (!doc || !img.current || controller.current || saving) return
    const abort = new AbortController()
    controller.current = abort
    setProgress(0)
    setError('')
    setPreview(undefined)
    setAccepted(false)
    try {
      const plan = compileDocument(doc)
      if (cropNeedsConfirmation && !cropConfirmed) throw new Error('Confirmez le recadrage avec zones protégées.')
      const sourceImage = img.current
      await new Promise<void>((resolve) => setTimeout(resolve, 0))
      const result = await renderLocal(readPixels(sourceImage), plan, abort.signal, (done, total) => setProgress(done / total))
      const png = await encodePng(result.pixels)
      abort.signal.throwIfAborted()
      setPreview({ png, url: URL.createObjectURL(png), manifest: result.manifest })
    } catch (e) {
      if (!abort.signal.aborted) setError(message(e))
    } finally {
      controller.current = null
      setProgress(undefined)
    }
  }

  async function accept() {
    if (!preview || uploadPending.current || accepted) return
    uploadPending.current = true
    setSaving(true)
    setError('')
    try {
      const filename = name.replace(/\.[^.]+$/, '').slice(0, 100) + '-vrl.png'
      await onSave(new File([preview.png], filename, { type: 'image/png' }), preview.manifest)
      setAccepted(true)
    } catch (e) { setError(message(e)) }
    finally { uploadPending.current = false; setSaving(false) }
  }

  async function createGeneration() {
    if (!doc || !img.current || !onCreateGeneration || creating) return
    setCreating(true)
    setError('')
    try {
      const png = await renderMarked(img.current, doc)
      const filename = name.replace(/\.[^.]+$/, '').slice(0, 100) + '-vrl-marques.png'
      await onCreateGeneration(doc, new File([png], filename, { type: 'image/png' }))
      setCreated(true)
    } catch (e) { setError(message(e)) }
    finally { setCreating(false) }
  }

  async function importFile(selectedFile?: File) {
    if (!selectedFile || !doc) return
    setError('')
    setImported(undefined)
    try {
      if (selectedFile.size > 2_000_000) throw new Error('Document VRL trop volumineux.')
      const candidate = parseDocument(JSON.parse(await selectedFile.text()))
      if (candidate.source.width !== doc.source.width || candidate.source.height !== doc.source.height) {
        throw new Error('Les dimensions du document importé diffèrent de l’image ouverte.')
      }
      if (candidate.source.assetId !== assetId) setImported(candidate)
      else commit(candidate.annotations)
    } catch (e) { setError(message(e)) }
  }

  const previewPanel = preview ? (
    <section className="space-y-2" aria-label="Comparaison avant après">
        <div className="grid grid-cols-2 gap-2">
          {[['Avant', sourceUrl], ['Après', preview.url]].map(([label, url]) => <figure key={label} className="min-w-0">
            <figcaption className="text-sm font-semibold">{label}</figcaption>
            <img className={(fullscreen ? 'max-h-[60dvh]' : 'max-h-[45vh]') + ' w-full rounded-lg bg-stone-950 object-contain'} src={url} alt={label} />
          </figure>)}
        </div>
        {preview.manifest.warnings.filter((warning) => !warnings.includes(warning)).map((warning) =>
          <p key={warning} className="text-xs text-amber-700 dark:text-amber-300">{warning}</p>)}
        <button type="button" className={button} disabled={saving || accepted} onClick={() => void accept()}>{accepted ? 'Version ajoutée aux sorties' : saving ? 'Enregistrement…' : 'Accepter comme nouvelle version'}</button>
        <button type="button" className={button} disabled={saving} onClick={() => setPreview(undefined)}>{accepted ? 'Fermer l’aperçu' : 'Rejeter'}</button>
      </section>
  ) : null

  return (
    <section className={'flex flex-col gap-3' + (fullscreen ? ' h-full min-h-0' : '')} onKeyDown={(event) => {
      if (busy || (event.target as HTMLElement).closest('input,textarea,select,[contenteditable]')) return
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        event.stopPropagation()
        undo(event.shiftKey)
      } else if (event.key === 'Delete' && active && doc) {
        event.stopPropagation()
        commit(doc.annotations.filter((a) => a.id !== active.id))
      } else if (event.key === 'Escape' && (tool || start || polygon.length || replaceRegion)) {
        event.preventDefault()
        event.stopPropagation()
        setTool(undefined); setStart(undefined); setDraft(undefined); setPolygon([]); setReplaceRegion(false)
      } else if (event.key.toLowerCase() === 'v') {
        setTool(undefined); setKind('rect')
      }
    }}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} title="Annuler" aria-label="Annuler" disabled={busy || !past.length} onClick={() => undo()}><Undo2 size={16} /></button>
        <button type="button" className={button} title="Rétablir" aria-label="Rétablir" disabled={busy || !future.length} onClick={() => undo(true)}><Redo2 size={16} /></button>
        <button type="button" className={button} disabled={!doc || busy} onClick={() => file.current?.click()}><Upload size={13} className="inline" /> Importer VRL</button>
        <input ref={file} type="file" accept=".json,application/json" hidden onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = '' }} />
        <button type="button" className={button} disabled={!doc || busy} onClick={() => {
          try { if (doc) downloadJson(serializeDocument(doc), 'retouche.vrl.json') } catch (e) { setError(message(e)) }
        }}><Download size={13} className="inline" /> Exporter VRL</button>
        <span className="text-xs text-stone-500">Rendu local · aucun crédit</span>
      </div>
      {(error || storageError || (validation && !generativeOnly)) && <p role="alert" className="rounded-lg bg-red-500/10 p-2 text-sm text-red-700 dark:text-red-300">{[error, storageError, generativeOnly ? '' : validation].filter(Boolean).join(' ')}</p>}
      {imported && <div className="flex flex-wrap items-center gap-2 text-sm">Associer ces instructions à l’image ouverte ?
        <button type="button" className={button} onClick={() => { commit(imported.annotations); setImported(undefined) }}>Associer</button>
        <button type="button" className={button} onClick={() => setImported(undefined)}>Annuler</button>
      </div>}
      <fieldset disabled={busy || !doc} className={'grid min-w-0 gap-3 ' + (fullscreen
        ? 'min-h-0 flex-1 items-stretch lg:grid-cols-[11rem_minmax(0,1fr)_17rem]'
        : 'items-start lg:grid-cols-[11rem_minmax(0,1fr)_15rem]')}>
        <div className={'grid content-start gap-2 sm:grid-cols-3 lg:grid-cols-1' + (fullscreen ? ' min-h-0 overflow-y-auto pr-1' : '')}>
          {[...operationsByGroup].map(([group, list]) => (
            <div key={group}>
              <p className="mb-1 text-[11px] font-semibold text-stone-500 dark:text-stone-400">{group}</p>
              <div className="grid grid-cols-3 gap-1">
                {list.map((op) => (
                  <button type="button" key={op} title={operations[op].fr + ' / ' + operations[op].en + (unsupportedReason[op] ? ' — ' + unsupportedReason[op] : '')}
                    aria-label={operations[op].fr} aria-pressed={tool === op || active?.op === op}
                    className="flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg border border-stone-200 px-0.5 text-center text-[9px] leading-tight hover:bg-violet-500/10 aria-pressed:bg-violet-500/20 dark:border-white/15"
                    onClick={() => selectTool(op)}><Glyph op={op} size={23} /><span>{operations[op].fr}</span></button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className={'min-w-0 ' + (fullscreen ? 'flex min-h-0 flex-col gap-2' : 'space-y-2')}>
          <div className="flex flex-wrap items-center gap-2">
            <label className="text-xs">Sélection <select className={field} value={kind} onChange={(e) => {
              const next = e.target.value as typeof kind
              setKind(next); setRegion(undefined); setPolygon([])
              if (next === 'global') finish(globalRegion)
            }}>{kinds.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
            {kind === 'polygon' && <button type="button" className={button} disabled={polygon.length < 3}
              onClick={() => { finish({ kind: 'polygon', points: polygon }); setPolygon([]) }}>Fermer le polygone</button>}
            {(tool || replaceRegion) && <span className="text-xs text-violet-700 dark:text-violet-300">{tool ? operations[tool].fr : 'Nouvelle région'} · tracez la zone</span>}
          </div>
          {preview && fullscreen ? <div className="min-h-0 flex-1 overflow-auto">{previewPanel}</div> : <div className={fullscreen ? 'min-h-0 flex-1' : 'h-[55vh]'}>
          <Viewport size={natural} src={sourceUrl}>
            <div className="relative size-full cursor-crosshair touch-none select-none"
              aria-label="Surface de sélection de l’image"
              onPointerDown={(e) => {
                if (!doc || busy || e.button !== 0 || kind === 'global') return
                const p = coordinates(e)
                if (kind === 'polygon') { setPolygon((points) => points.length < 256 ? [...points, p] : points); return }
                setStart(p); e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onPointerMove={(e) => { if (start) setDraft(dragRegion(start, coordinates(e))) }}
              onPointerUp={(e) => {
                if (!start) return
                const shape = dragRegion(start, coordinates(e))
                setStart(undefined)
                setDraft(undefined)
                if ('width' in shape && shape.width > 0.002 && shape.height > 0.002) finish(shape)
              }}
              onPointerCancel={() => { setStart(undefined); setDraft(undefined) }}>
              <img ref={img} src={sourceUrl} alt={name} draggable={false} className="block h-auto w-full"
                onLoad={(e) => ready(e.currentTarget)} onError={() => setError('Impossible de charger l’image source.')} />
              <Overlay annotations={doc?.annotations ?? []} selected={selected} hidden={hidden}
                draft={draft ?? (polygon.length ? { kind: 'polygon', points: polygon } : region)} />
            </div>
          </Viewport>
          </div>}
          <p className="text-xs text-stone-500 dark:text-stone-400">Tracez une zone puis choisissez un glyphe, ou choisissez le glyphe d’abord.</p>
        </div>
        <div className={'min-w-0 space-y-2' + (fullscreen ? ' min-h-0 overflow-y-auto pr-1' : '')}>
          <h3 className="text-sm font-semibold">Instructions VRL</h3>
          {!doc?.annotations.length && <p className="text-xs text-stone-500">Aucune instruction.</p>}
          <ol className={'space-y-1 overflow-auto' + (fullscreen ? ' max-h-[40dvh]' : ' max-h-44')}>
            {doc?.annotations.map((a, index) => (
              <li key={a.id} className="flex flex-wrap items-center gap-1 rounded-lg border border-stone-200 p-1 dark:border-white/10">
                <button type="button" className="inline-flex min-w-0 flex-1 items-center gap-1 rounded text-left text-xs aria-pressed:bg-violet-500/15"
                  aria-pressed={a.id === selected} onClick={() => { setSelected(a.id); setReplaceRegion(false) }}><Glyph op={a.op} size={16} />{operations[a.op].fr}</button>
                <button type="button" className="px-1 text-xs disabled:opacity-30" aria-label={'Monter ' + operations[a.op].fr} disabled={index === 0} onClick={() => reorder(index, -1)}>↑</button>
                <button type="button" className="px-1 text-xs disabled:opacity-30" aria-label={'Descendre ' + operations[a.op].fr} disabled={index === doc.annotations.length - 1} onClick={() => reorder(index, 1)}>↓</button>
                {!a.enabled && <span className="text-[10px] text-stone-500">Inactive</span>}
              </li>
            ))}
          </ol>
          {active && doc && <div className="space-y-2 rounded-xl border border-stone-200 p-2 dark:border-white/10">
            <h4 className="text-xs font-semibold">{operations[active.op].fr}</h4>
            {unsupportedReason[active.op] && active.op !== 'create' && <p className="text-xs text-amber-700 dark:text-amber-300">{unsupportedReason[active.op]}</p>}
            {Object.entries(fieldsFor(active.op)).map(([key, spec]) => {
              const value = (active.params as Record<string, unknown>)[key]
              if (spec.type === 'number') return <label key={key} className="flex items-center justify-between gap-2 text-xs">{spec.label}
                <input className={field + ' w-20'} type="number" min={spec.min} max={spec.max} step={spec.step} value={value as number}
                  onChange={(e) => { if (e.target.value !== '') param(key, +e.target.value) }} /></label>
              if (spec.type === 'text') return <label key={key} className="block text-xs font-medium">{spec.label}
                <textarea rows={3} maxLength={spec.maxLength} placeholder={spec.placeholder} className={field + ' mt-1 w-full'}
                  value={value as string} onChange={(e) => param(key, e.target.value)} /></label>
              if (spec.type === 'media') {
                const chosen = value ? gallery.find((g) => g.id === value) : undefined
                return <div key={key} className="space-y-1 text-xs">
                  <p className="font-medium">{spec.label}</p>
                  {value ? <div className="flex items-center gap-2">
                    {chosen ? <img src={chosen.url} alt={chosen.name} className="h-12 w-12 rounded-md object-cover" />
                      : <span className="flex h-12 w-12 items-center justify-center rounded-md bg-stone-100 text-[10px] text-stone-500 dark:bg-white/10">Image</span>}
                    <span className="min-w-0 flex-1 truncate">{chosen?.name ?? 'Image choisie'}</span>
                    <button type="button" className={button} onClick={() => setPicking(key)} disabled={!gallery.length || !onCreateGeneration}>Changer</button>
                    <button type="button" className="rounded-md p-1 text-stone-500 hover:bg-stone-100 dark:hover:bg-white/10" aria-label="Retirer l’image de référence"
                      onClick={() => param(key, '')}><X size={14} /></button>
                  </div> : <button type="button" className={button + ' inline-flex items-center gap-1.5'} disabled={!gallery.length || !onCreateGeneration}
                    onClick={() => setPicking(key)}><ImagePlus size={14} /> Choisir dans ma galerie</button>}
                  <p className="text-[11px] text-stone-500">{gallery.length && onCreateGeneration
                    ? 'Optionnel : l’objet à reproduire dans la zone (ex. la photo d’une montre).'
                    : 'Aucune image disponible dans votre galerie.'}</p>
                  {picking === key && <div role="dialog" aria-label="Choisir une image de la galerie" className="rounded-lg border border-stone-200 p-2 dark:border-white/10">
                    <div className="mb-1.5 flex items-center justify-between"><span className="font-medium">Ma galerie</span>
                      <button type="button" className="rounded-md p-1 hover:bg-stone-100 dark:hover:bg-white/10" aria-label="Fermer" onClick={() => setPicking(undefined)}><X size={14} /></button></div>
                    <div className="grid max-h-56 grid-cols-3 gap-1.5 overflow-y-auto">
                      {gallery.map((g) => <button key={g.id} type="button" title={g.name}
                        className={'overflow-hidden rounded-md border-2 ' + (g.id === value ? 'border-violet-500' : 'border-transparent hover:border-violet-300')}
                        onClick={() => { param(key, g.id); setPicking(undefined) }}>
                        <img src={g.url} alt={g.name} loading="lazy" className="aspect-square w-full object-cover" /></button>)}
                    </div>
                  </div>}
                </div>
              }
              if (spec.type === 'color') return <label key={key} className="flex items-center justify-between text-xs">Couleur
                <input type="color" value={value as string} onChange={(e) => param(key, e.target.value)} /></label>
              if (spec.type === 'point') {
                const p = value as Point
                return <div key={key} className="text-xs">
                  <p>{key === 'sourceAnchor' ? 'Ancre source' : 'Ancre destination'}</p>
                  <div className="flex gap-2">{(['x', 'y'] as const).map((axis) => <label key={axis}>{axis.toUpperCase()} <input type="number" className={field + ' w-16'}
                    min="0" max="1" step="0.01" value={p[axis]} onChange={(e) => { if (e.target.value !== '') param(key, { ...p, [axis]: +e.target.value }) }} /></label>)}</div>
                </div>
              }
              return null
            })}
            {active.op !== 'preserve' && !['crop', 'rotate', 'extend'].includes(active.op) &&
              <label className="flex items-center justify-between gap-2 text-xs">Contour progressif<input type="number" className={field + ' w-20'}
                min="0" max="1" step="0.01" value={active.feather} onChange={(e) => { if (e.target.value !== '') edit({ feather: +e.target.value }) }} /></label>}
            <label className="block text-xs">Note de retouche
              <textarea rows={2} maxLength={500} className={field + ' mt-1 w-full'} value={active.note ?? ''} onChange={(e) => edit({ note: e.target.value })} /></label>
            <div className="flex flex-wrap gap-2 text-xs">
              <label><input type="checkbox" checked={active.enabled} onChange={(e) => edit({ enabled: e.target.checked })} /> Active</label>
              <label><input type="checkbox" checked={!hidden.has(active.id)} onChange={(e) => setHidden((previous) => {
                const next = new Set(previous)
                if (e.target.checked) next.delete(active.id); else next.add(active.id)
                return next
              })} /> Visible</label>
            </div>
            <div className="flex flex-wrap gap-1">
              {operations[active.op].region !== 'global' && <button type="button" className={button} onClick={() => {
                setTool(undefined); setReplaceRegion(true); setKind(active.op === 'crop' ? 'rect' : kind === 'global' ? 'rect' : kind)
              }}>Redessiner</button>}
              <button type="button" className={button} disabled={doc.annotations.length >= MAX_ANNOTATIONS}
                onClick={() => { const copy = { ...active, id: crypto.randomUUID() }; commit([...doc.annotations, copy]); setSelected(copy.id) }}>Dupliquer</button>
              <button type="button" className={button} onClick={() => commit(doc.annotations.filter((a) => a.id !== active.id))}>Supprimer</button>
            </div>
          </div>}
        </div>
      </fieldset>
      {warnings.map((warning) => <p key={warning} className="text-xs text-amber-700 dark:text-amber-300">{warning}</p>)}
      {missingPrompt && <p className="text-xs text-amber-700 dark:text-amber-300">Décrivez ce qu’il faut créer dans chaque zone « Générer ici ».</p>}
      {generativeOnly && !missingPrompt && <p className="text-xs text-violet-700 dark:text-violet-300">Les zones « Générer ici » passent par un modèle d’image : utilisez « Générer depuis ces annotations ».</p>}
      {cropNeedsConfirmation && <label className="text-xs"><input type="checkbox" checked={cropConfirmed} onChange={(e) => setCropConfirmed(e.target.checked)} /> Confirmer le recadrage avec zones protégées</label>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="btn-primary inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm disabled:opacity-40"
          disabled={busy || !!validation || !doc?.annotations.some((a) => a.enabled && a.op !== 'preserve') || (cropNeedsConfirmation && !cropConfirmed)}
          onClick={() => void render()}><Sparkles size={16} /> Retouche IA</button>
        {onCreateGeneration && <button type="button"
          className="btn-secondary inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm disabled:opacity-40"
          title="Ajoute au workflow l’image d’origine, l’image annotée et un prompt qui décrit vos instructions, reliés à un nouveau nœud de génération."
          // Generative models handle what the local renderer cannot (e.g. removal): only structure matters.
          disabled={busy || !doc || validateDocument(doc).length > 0 || !doc.annotations.some((a) => a.enabled) || missingPrompt}
          onClick={() => void createGeneration()}>
          {creating ? <Loader2 size={16} className="animate-spin" /> : <GitBranchPlus size={16} />}
          {created ? 'Nœud créé dans le workflow' : 'Générer depuis ces annotations'}</button>}
        {progress !== undefined && <>
          <progress aria-label="Progression du rendu local" value={progress} max={1} />
          <button type="button" className={button} onClick={() => controller.current?.abort()}>Annuler le rendu</button>
        </>}
      </div>
      {!fullscreen && previewPanel}
    </section>
  )
}

function message(error: unknown) {
  return error instanceof Error ? error.message : 'La retouche a échoué.'
}
