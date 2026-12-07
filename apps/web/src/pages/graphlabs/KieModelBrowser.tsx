import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Image as ImageIcon, Loader2, Search, X } from 'lucide-react'
import { formatCredits } from '../../api/billing'
import {
  fetchKieMarket,
  fetchKieMarketVariants,
  type CatalogModel,
  type KieMarketModel,
  type KieMarketVariant,
} from '../../api/studio'

const TASK_LABELS: Record<string, string> = {
  'Text to Image': 'Texte vers image',
  'Image to Image': 'Retouche d’image',
  'Text to Video': 'Texte vers vidéo',
  'Image to Video': 'Image vers vidéo',
  'Video to Video': 'Vidéo vers vidéo',
  'Image Editing': 'Édition d’image',
  'Image Upscale': 'Agrandissement d’image',
  'Video Upscale': 'Agrandissement vidéo',
  'Text to Speech': 'Synthèse vocale',
  'Speech to Text': 'Transcription',
  'Text to Music': 'Texte vers musique',
  'Lip Sync': 'Synchronisation labiale',
  'Audio to Audio': 'Audio vers audio',
  'Speech to Video': 'Voix vers vidéo',
  'Video Editing': 'Édition vidéo',
  'Content Moderation': 'Modération',
  Chat: 'Chat',
}

export const MODEL_OPTION_LABELS: Record<string, string> = {
  aspectRatio: 'Format',
  aspect_ratio: 'Format',
  outputFormat: 'Fichier',
  output_format: 'Fichier',
  background: 'Fond',
  resolution: 'Résolution',
  quality: 'Qualité',
  duration: 'Durée (s)',
  sound: 'Audio',
  upscaleFactor: 'Agrandissement',
  prompt: 'Prompt',
}

const fieldClass = 'min-w-0 rounded-lg border border-stone-200 dark:border-white/15 bg-white dark:bg-stone-900 px-2.5 py-2 text-sm'
const mutedClass = 'text-stone-600 dark:text-stone-400'
const pageSize = 24
const dollars = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'USD', maximumFractionDigits: 4 })
const alphabetical = new Intl.Collator('fr', { sensitivity: 'base', numeric: true })

interface Props {
  models: CatalogModel[]
  selectedId?: string
  initialTask?: string
  onSelect: (id: string) => void
  onClose: () => void
}

interface Entry extends KieMarketModel {
  live: boolean
  choices: CatalogModel[]
}

function isFeatured(entry: Entry): boolean {
  return entry.choices.some((model) => model.featured)
}

function localTasks(model: CatalogModel): string[] {
  if (model.kind === 'upscale') return ['Image Upscale']
  const output = model.kind === 'image' ? 'Image' : 'Video'
  return [
    ...(model.imageInputs.min === 0 ? [`Text to ${output}`] : []),
    ...(model.imageInputs.max > 0 ? [`Image to ${output}`, ...(model.kind === 'image' ? ['Image Editing'] : [])] : []),
    ...(model.requiresReferenceVideo ? ['Video to Video'] : []),
  ]
}

function searchable(value: string) {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

export function KieModelBrowser({ models, selectedId, initialTask = '', onSelect, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [market, setMarket] = useState<KieMarketModel[] | null>(null)
  const [marketError, setMarketError] = useState(false)
  const [query, setQuery] = useState('')
  const [provider, setProvider] = useState('')
  const [task, setTask] = useState(initialTask)
  const [onlyReady, setOnlyReady] = useState(false)
  const [sort, setSort] = useState('ready')
  const [limit, setLimit] = useState(pageSize)
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null)

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal()
    const request = new AbortController()
    fetchKieMarket(request.signal).then(setMarket).catch(() => {
      if (!request.signal.aborted) setMarketError(true)
    })
    return () => request.abort()
  }, [])

  const entries = useMemo(() => {
    const bySlug = new Map<string, Entry>(market?.map((row) => [row.slug, { ...row, live: true, choices: [] }]))
    for (const model of models) {
      if (!model.available) continue
      const slug = model.marketSlug || model.id
      const existing = bySlug.get(slug)
      if (existing) {
        existing.choices.push(model)
        if (!existing.live) existing.tasks = [...new Set([...existing.tasks, ...localTasks(model)])]
      } else {
        bySlug.set(slug, {
          slug, name: model.label, description: model.description, provider: 'GraphLabs',
          tasks: localTasks(model), coverUrl: null, listedAt: null, startingPriceUsd: null,
          live: false, choices: [model],
        })
      }
    }
    return [...bySlug.values()]
  }, [market, models])

  const providers = [...new Set(entries.map((entry) => entry.provider))].sort(alphabetical.compare)
  const activeProvider = providers.includes(provider) ? provider : ''
  const tasks = [...new Set(entries.flatMap((entry) => entry.tasks))].sort((a, b) =>
    alphabetical.compare(TASK_LABELS[a] ?? a, TASK_LABELS[b] ?? b),
  )
  const terms = searchable(query).trim().split(/\s+/).filter(Boolean)
  const scopedEntries = task ? entries.map((entry) => ({
    ...entry,
    choices: entry.choices.filter((model) => localTasks(model).includes(task)),
  })) : entries
  const filtered = scopedEntries.filter((entry) => {
    if (activeProvider && entry.provider !== activeProvider) return false
    if (task && !entry.tasks.includes(task)) return false
    if (onlyReady && !entry.choices.length) return false
    const haystack = searchable([entry.slug, entry.name, entry.provider, ...entry.choices.map((model) => model.label)].join(' '))
    return terms.every((term) => haystack.includes(term))
  }).sort((a, b) => {
    if (sort === 'name') return alphabetical.compare(a.name, b.name)
    if (sort === 'price') {
      const ap = a.startingPriceUsd ?? Infinity
      const bp = b.startingPriceUsd ?? Infinity
      return ap === bp ? alphabetical.compare(a.name, b.name) : ap - bp
    }
    const availability = Number(Boolean(b.choices.length)) - Number(Boolean(a.choices.length))
    return (sort === 'ready' ? Number(isFeatured(b)) - Number(isFeatured(a)) || availability : 0)
      || (b.listedAt ?? 0) - (a.listedAt ?? 0)
      || alphabetical.compare(a.name, b.name)
  })

  const detail = scopedEntries.find((entry) => entry.slug === selectedSlug)
  const taskChoices = tasks.includes(task) || !task ? tasks : [task, ...tasks]

  return (
    <dialog
      ref={dialog}
      aria-label="Catalogue des modèles KIE"
      onClose={onClose}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
      className="m-auto w-[min(70rem,calc(100%-1.5rem))] max-w-none max-h-[88dvh] overflow-hidden rounded-2xl bg-stone-50 text-stone-900 dark:bg-stone-950 dark:text-stone-100 border border-stone-200 dark:border-white/15 p-0 shadow-2xl backdrop:bg-stone-950/60"
    >
      <div className="flex flex-col max-h-[88dvh]">
        <header className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-stone-200 dark:border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            {detail && (
              <button type="button" onClick={() => setSelectedSlug(null)} aria-label="Retour au catalogue" className="rounded-lg p-2 hover:bg-stone-200 dark:hover:bg-white/10">
                <ArrowLeft size={17} />
              </button>
            )}
            <h2 className="text-base sm:text-lg font-semibold truncate">{detail?.name ?? 'Catalogue des modèles KIE'}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Fermer le catalogue" className="rounded-lg p-2 hover:bg-stone-200 dark:hover:bg-white/10">
            <X size={19} />
          </button>
        </header>

        {detail ? (
          <ModelDetail key={detail.slug} entry={detail} selectedId={selectedId} onSelect={onSelect} />
        ) : (
          <>
            <div className="shrink-0 px-4 sm:px-6 py-3 grid grid-cols-2 sm:grid-cols-4 gap-2 border-b border-stone-200 dark:border-white/10">
              <label className={`${fieldClass} col-span-2 sm:col-span-1 flex items-center gap-2`}>
                <Search size={16} className="shrink-0 text-stone-500" />
                <input autoFocus value={query} onChange={(event) => { setQuery(event.target.value); setLimit(pageSize) }}
                  aria-label="Rechercher un modèle" placeholder="Rechercher un modèle"
                  className="w-full min-w-0 bg-transparent outline-none" />
              </label>
              <select aria-label="Fournisseur" value={activeProvider} onChange={(event) => { setProvider(event.target.value); setLimit(pageSize) }} className={fieldClass}>
                <option value="">Tous les fournisseurs</option>
                {providers.map((value) => <option key={value}>{value}</option>)}
              </select>
              <select aria-label="Usage" value={task} onChange={(event) => { setTask(event.target.value); setLimit(pageSize) }} className={fieldClass}>
                <option value="">Tous les usages</option>
                {taskChoices.map((value) => <option key={value} value={value}>{TASK_LABELS[value] ?? value}</option>)}
              </select>
              <select aria-label="Trier par" value={sort} onChange={(event) => { setSort(event.target.value); setLimit(pageSize) }} className={`${fieldClass} col-span-2 sm:col-span-1`}>
                <option value="ready">Utilisables ici d’abord</option>
                <option value="new">Les plus récents</option>
                <option value="name">Nom de A à Z</option>
                <option value="price">Prix affiché croissant</option>
              </select>
              <label className={`col-span-2 sm:col-span-3 flex items-center gap-2 text-xs ${mutedClass}`}>
                <input type="checkbox" checked={onlyReady} onChange={(event) => { setOnlyReady(event.target.checked); setLimit(pageSize) }} />
                Utilisables dans ce générateur
              </label>
              <p role="status" className={`col-span-2 sm:col-span-1 sm:text-right text-xs ${mutedClass}`}>
                {filtered.length} sur {entries.length} modèles
              </p>
            </div>
            <div className="overflow-y-auto overscroll-contain px-4 sm:px-6 py-4">
              {!market && (
                <p role="status" className={`mb-3 text-xs flex items-center gap-2 ${mutedClass}`}>
                  {!marketError && <Loader2 size={14} className="animate-spin" />}
                  {marketError ? 'KIE ne répond pas. Les modèles intégrés restent disponibles.' : 'Chargement du catalogue KIE…'}
                </p>
              )}
              {filtered.length === 0 && market && <p className={`py-12 text-center text-sm ${mutedClass}`}>Aucun modèle ne correspond à ces filtres.</p>}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {filtered.slice(0, limit).map((entry) => (
                  <button type="button" key={entry.slug} onClick={() => setSelectedSlug(entry.slug)}
                    className="group min-w-0 flex flex-col overflow-hidden text-left rounded-xl border border-stone-200 dark:border-white/15 bg-white dark:bg-stone-900 hover:border-violet-500 focus-visible:outline-2 focus-visible:outline-violet-500">
                    <div className="relative w-full aspect-[16/9] bg-stone-200 dark:bg-stone-800 flex items-center justify-center overflow-hidden">
                      <ImageIcon size={22} className="text-stone-400" />
                      {entry.coverUrl && <img src={entry.coverUrl} loading="lazy" decoding="async" alt="" referrerPolicy="no-referrer"
                        onError={(event) => { event.currentTarget.hidden = true }}
                        className="absolute inset-0 w-full h-full object-cover" />}
                      {isFeatured(entry) && (
                        <span className="absolute left-2 top-2 rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow">
                          À la une
                        </span>
                      )}
                    </div>
                    <div className="w-full px-3 py-2.5">
                      <p className={`text-[11px] truncate ${mutedClass}`}>{entry.provider}</p>
                      <p className="font-semibold text-sm leading-tight mt-0.5">{entry.name}</p>
                      <p className={`text-[11px] line-clamp-1 mt-1 ${mutedClass}`}>{entry.tasks.map((value) => TASK_LABELS[value] ?? value).join(' · ')}</p>
                      <div className="mt-2 flex gap-1.5 flex-wrap items-center justify-between text-[10px]">
                        <span className={entry.choices.length ? 'font-medium text-violet-700 dark:text-violet-300' : mutedClass}>
                          {entry.choices.some((model) => model.id === selectedId) ? 'Modèle actif' : entry.choices.length ? 'Utilisable ici' : 'Aperçu'}
                        </span>
                        {entry.startingPriceUsd !== null && <span className={mutedClass}>Dès {dollars.format(entry.startingPriceUsd)}</span>}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
              {filtered.length > limit && (
                <button type="button" onClick={() => setLimit((value) => value + pageSize)}
                  className="btn-secondary mt-4 mx-auto block rounded-full px-4 py-2 text-sm">
                  Afficher plus de modèles
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </dialog>
  )
}

function ModelDetail({ entry, selectedId, onSelect }: { entry: Entry; selectedId?: string; onSelect: Props['onSelect'] }) {
  const [variants, setVariants] = useState<KieMarketVariant[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [variantIndex, setVariantIndex] = useState<number | null>(null)
  const [exampleIndex, setExampleIndex] = useState(0)
  useEffect(() => {
    if (!entry.live) return
    const request = new AbortController()
    fetchKieMarketVariants(entry.slug, request.signal).then(setVariants).catch(() => {
      if (!request.signal.aborted) setFailed(true)
    })
    return () => request.abort()
  }, [entry.live, entry.slug])

  const selectedVariant = variants?.findIndex((variant) => variant.id === selectedId) ?? -1
  const firstReady = variants?.findIndex((variant) => entry.choices.some((model) => model.id === variant.id)) ?? -1
  const index = variantIndex ?? Math.max(0, selectedVariant >= 0 ? selectedVariant : firstReady)
  const variant = variants?.[index]
  const example = variant?.exampleUrls[exampleIndex]
  const choices = variant && variants?.some((item) => entry.choices.some((model) => model.id === item.id))
    ? entry.choices.filter((model) => model.id === variant.id)
    : entry.choices
  const fallbackModel = choices.find((model) => model.id === selectedId) ?? choices[0]

  return (
    <div className="overflow-y-auto overscroll-contain px-4 sm:px-6 py-4 space-y-4">
      <p className={`text-xs ${mutedClass}`}>{[entry.provider, ...entry.tasks.map((task) => TASK_LABELS[task] ?? task)].join(' · ')}</p>
      {entry.description && <p className={`text-sm leading-relaxed ${mutedClass}`}>{entry.description}</p>}
      {entry.live && (
        <a href={`https://kie.ai/${entry.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-violet-700 dark:text-violet-300">
          Ouvrir la fiche KIE <ArrowUpRight size={14} />
        </a>
      )}
      {entry.live && !variants && (
        <p role="status" className={`flex items-center gap-2 text-sm ${mutedClass}`}>
          {!failed && <Loader2 size={15} className="animate-spin" />}
          {failed ? 'Paramètres KIE indisponibles pour le moment.' : 'Chargement des exemples et paramètres…'}
        </p>
      )}
      {!!variants?.length && variants.length > 1 && (
        <label className="flex flex-col gap-1 text-xs font-medium">
          Variante du modèle
          <select className={`${fieldClass} w-full sm:max-w-sm`} value={index} onChange={(event) => { setVariantIndex(Number(event.target.value)); setExampleIndex(0) }}>
            {variants.map((item, i) => <option key={`${item.id}:${i}`} value={i}>{item.label.replaceAll('-', ' ')}</option>)}
          </select>
        </label>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="min-w-0">
          {(example || entry.coverUrl) && (
            <figure className="overflow-hidden rounded-xl border border-stone-200 dark:border-white/15 bg-stone-100 dark:bg-stone-900">
              {example && variant?.mediaKind === 'video' ? (
                <video key={example} controls preload="metadata" playsInline className="w-full max-h-80 bg-black" src={example} />
              ) : example && variant?.mediaKind === 'audio' ? (
                <audio key={example} controls preload="none" className="w-full" src={example} />
              ) : (
                <img key={example ?? entry.coverUrl} src={example ?? entry.coverUrl!} alt={example ? `Exemple de sortie de ${entry.name}` : `Visuel de ${entry.name}`}
                  referrerPolicy="no-referrer" className="w-full max-h-80 object-contain" />
              )}
              <figcaption className={`px-3 py-2 flex items-center flex-wrap gap-2 text-xs ${mutedClass}`}>
                {example ? 'Exemple fourni par KIE' : 'Visuel du catalogue KIE'}
                {(variant?.exampleUrls.length ?? 0) > 1 && variant?.exampleUrls.map((url, i) => (
                  <button key={url} type="button" aria-label={`Afficher l’exemple ${i + 1}`} aria-pressed={i === exampleIndex}
                    onClick={() => setExampleIndex(i)} className="rounded-md px-2 py-1 bg-stone-200 dark:bg-white/10 aria-pressed:bg-violet-200 dark:aria-pressed:bg-violet-900">
                    {i + 1}
                  </button>
                ))}
              </figcaption>
            </figure>
          )}
          {variant?.pricing && <p className={`text-xs leading-relaxed whitespace-pre-line mt-3 ${mutedClass}`}>{variant.pricing}</p>}
          {variant?.docsUrl && <a className="inline-flex items-center gap-1 mt-3 text-sm text-violet-700 dark:text-violet-300" href={variant.docsUrl} target="_blank" rel="noreferrer">
            Documentation API <ArrowUpRight size={14} />
          </a>}
        </div>
        <div className="min-w-0 space-y-3">
          {choices.length > 0 ? (
            <div className="flex flex-col gap-2">
              {choices.map((model) => (
                <button key={model.id} type="button" className="btn-primary rounded-xl px-3 py-2 text-sm text-left flex items-center justify-between gap-2"
                  onClick={() => onSelect(model.id)}>
                  <span>{model.id === selectedId ? 'Conserver' : 'Utiliser'} {model.label}</span>
                  <span className="shrink-0 text-xs opacity-85">≈ {formatCredits(model.creditsEstimate)} crédits</span>
                </button>
              ))}
            </div>
          ) : <p className={`text-sm ${mutedClass}`}>Cette variante est accessible sur KIE.</p>}
          {(variant?.parameters.length || fallbackModel?.options.length) ? (
            <>
              <h3 className="text-sm font-semibold">Paramètres</h3>
              <dl className="divide-y divide-stone-200 dark:divide-white/10">
                {variant?.parameters.length ? variant.parameters.map((param, i) => (
                  <div key={`${param.name}:${i}`} className="py-2">
                    <dt className="text-sm font-medium">{MODEL_OPTION_LABELS[param.name] ?? param.name} <span className={`text-xs font-normal ${mutedClass}`}>· {param.kind}{param.required ? ' · Requis' : ''}</span></dt>
                    <dd className={`text-xs leading-relaxed break-words ${mutedClass}`}>
                      {param.description && <p>{param.description}</p>}
                      {param.choices.length > 0 && <p>{param.choices.join(' · ')}</p>}
                      {param.defaultValue !== null && <p>Par défaut {param.defaultValue}</p>}
                      {param.maxFiles !== null && <p>{param.maxFiles} fichier(s) maximum</p>}
                      {param.min !== null && param.max !== null && <p>{param.min} à {param.max}</p>}
                    </dd>
                  </div>
                )) : fallbackModel?.options.map((option) => (
                  <div key={option.name} className="py-2">
                    <dt className="text-sm font-medium">{MODEL_OPTION_LABELS[option.name] ?? option.name}</dt>
                    <dd className={`text-xs ${mutedClass}`}>{option.values?.join(' · ')}</dd>
                  </div>
                ))}
              </dl>
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}
