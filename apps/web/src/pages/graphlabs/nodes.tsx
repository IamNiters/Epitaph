import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { AlertCircle, ChevronLeft, ChevronRight, Film, Image as ImageIcon, ImagePlus, Inbox, Loader2, Play, Settings, SlidersHorizontal, Type, Upload, Wand2, X } from 'lucide-react'
import { KieModelBrowser, MODEL_OPTION_LABELS } from './KieModelBrowser'
import { OutputMedia } from './OutputMedia'
import { mediaUrl, type CatalogModel, type Media } from '../../api/studio'
import type { VRLDocument } from '../../vrl/core'
import { BlockedControl } from './BlockedControl'
import {
  clampNodeWidth,
  isWide,
  NODE_WIDTH,
  nodeWidth,
  PORT_COLORS,
  PORT_GAP,
  PORT_TOP,
  carryOptions,
  generationInputError,
  generationsOf,
  inputPorts,
  referenceVariantOf,
  outputItems,
  isVideoGenerationNode,
  mediaForInput,
  outputPorts,
  promptFor,
  type GenerateData,
  type Graph,
  type GraphNode,
  type OutputRef,
  type Port,
} from './graph'

export interface PortGrab {
  nodeId: string
  handle: string
  side: 'in' | 'out'
}

interface NodeCardProps {
  node: GraphNode
  graph: Graph
  catalog: CatalogModel[]
  selected: boolean
  /** Port currently compatible with the wire being dragged (highlighted). */
  connectableHandles: Set<string>
  onSelect: () => void
  onDragStart: (event: ReactPointerEvent) => void
  onPortDown: (event: ReactPointerEvent, grab: PortGrab) => void
  onChange: (node: GraphNode) => void
  onAddMediaReference?: (handle: string) => void
  onRun: () => void
  onOpenSettings?: () => void
  /** Shown instead of the run button when generation is not possible (e.g. demo). */
  blockedReason?: string
  videoBlockedReason?: string
  /** The user's library (absent in the demo). */
  media?: Media[]
  /** Uploads a file to the current project and returns the new media. */
  onUploadMedia?: (file: File) => Promise<Media | null>
  account?: string
  onSaveOutputVersion?: (file: File) => Promise<Media | null>
  /** Turns VRL instructions on an output image into new generation nodes. */
  onVrlGenerate?: (sourceId: string, doc: VRLDocument, marked: File) => Promise<void>
  onDelete: () => void
}

const KIND_ICON = { prompt: Type, media: ImagePlus, image: ImageIcon, video: Film, upscale: Wand2, output: Inbox }

const fieldClass =
  'w-full rounded-xl border border-stone-200/80 dark:border-white/10 bg-stone-50/90 dark:bg-white/[0.04] px-2.5 py-2 text-xs text-stone-800 dark:text-stone-100 outline-none focus:border-[#C8B5F5]'

/** Stops canvas panning / node dragging when interacting with form fields. */
const stop = (e: { stopPropagation: () => void }) => e.stopPropagation()

export function NodeCard(props: NodeCardProps) {
  const { node, graph, catalog, selected, connectableHandles, onSelect, onDragStart, onPortDown, onDelete } =
    props
  const inputs = inputPorts(node, catalog)
  const outputs = outputPorts(node)
  const iconKey = node.type === 'generate' ? node.data.kind : node.type === 'image' ? 'media' : node.type
  const Icon = KIND_ICON[iconKey]
  const accent =
    node.type === 'prompt'
      ? PORT_COLORS.prompt
      : node.type === 'image'
        ? PORT_COLORS.image
        : node.type === 'video'
          ? PORT_COLORS.video
      : node.type === 'generate'
        ? PORT_COLORS[node.data.kind === 'video' ? 'video' : 'image']
        : '#F5D99A'
  const running = node.type === 'generate' && (node.data.status === 'running' || node.data.status === 'queued')

  return (
    <div
      data-node-id={node.id}
      className="absolute select-none"
      style={{ left: node.position.x, top: node.position.y, width: nodeWidth(node) }}
      onPointerDown={(e) => {
        stop(e)
        onSelect()
      }}
    >
      <div
        className={`glass-panel relative rounded-2xl border shadow-xl bg-white/95 dark:bg-[#191920]/95 transition-shadow ${
          running ? 'gl-generating-ring border-transparent' : 'border-white/90 dark:border-white/12'
        } ${selected ? 'ring-2 ring-[#C8B5F5] ring-offset-2 ring-offset-[#F9F8F6] dark:ring-offset-[#0F0F13]' : ''}`}
      >
        {/* Header = drag handle */}
        <div
          className="flex items-center justify-between gap-2 h-10 px-3.5 rounded-t-2xl cursor-grab active:cursor-grabbing border-b border-stone-200/60 dark:border-white/[0.06]"
          onPointerDown={(e) => {
            stop(e)
            onSelect()
            onDragStart(e)
          }}
        >
          <span className="inline-flex items-center gap-2 text-[10px] font-semibold tracking-wider uppercase text-stone-500 dark:text-stone-400">
            <span
              className="w-5 h-5 rounded-md flex items-center justify-center text-stone-900"
              style={{ backgroundColor: accent }}
            >
              <Icon size={11} />
            </span>
            {node.label}
            {node.type === 'generate' && <StatusDot data={node.data} />}
          </span>
          <button
            type="button"
            aria-label={`Supprimer ${node.label}`}
            title="Supprimer le nœud (Suppr)"
            onPointerDown={stop}
            onClick={onDelete}
            className="w-6 h-6 rounded-lg flex items-center justify-center text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10"
          >
            <X size={13} />
          </button>
        </div>

        <div className="p-3.5">
          {node.type === 'prompt' && <PromptBody {...props} node={node} />}
          {(node.type === 'image' || node.type === 'video') && <MediaBody {...props} node={node} />}
          {node.type === 'generate' && <GenerateBody {...props} node={node} graph={graph} />}
          {node.type === 'output' && <OutputBody {...props} node={node} />}
        </div>

        <ResizeHandle
          node={node}
          zoom={graph.viewport.zoom}
          onResize={(width) =>
            props.onChange(
              node.type === 'output'
                ? { ...node, width, data: { ...node.data, width: undefined } }
                : { ...node, width },
            )
          }
        />

        {inputs.map((port, i) => (
          <PortHandle
            key={port.id}
            port={port}
            side="in"
            index={i}
            highlighted={connectableHandles.has(`${node.id}:${port.id}`)}
            connected={graph.edges.some((e) => e.target === node.id && e.targetHandle === port.id)}
            onPointerDown={(e) => onPortDown(e, { nodeId: node.id, handle: port.id, side: 'in' })}
            nodeId={node.id}
          />
        ))}
        {outputs.map((port, i) => (
          <PortHandle
            key={port.id}
            port={port}
            side="out"
            index={i}
            highlighted={false}
            connected={graph.edges.some((e) => e.source === node.id && e.sourceHandle === port.id)}
            onPointerDown={(e) => onPortDown(e, { nodeId: node.id, handle: port.id, side: 'out' })}
            nodeId={node.id}
          />
        ))}
      </div>
    </div>
  )
}

function PortHandle({
  port,
  side,
  index,
  highlighted,
  connected,
  onPointerDown,
  nodeId,
}: {
  port: Port
  side: 'in' | 'out'
  index: number
  highlighted: boolean
  connected: boolean
  onPointerDown: (e: ReactPointerEvent) => void
  nodeId: string
}) {
  const PortIcon = port.type === 'prompt' ? Type : port.type === 'video' ? Film : ImageIcon
  return (
    <span
      role="button"
      tabIndex={-1}
      aria-label={`${side === 'in' ? 'Entrée' : 'Sortie'} ${port.label}`}
      title={`${side === 'in' ? 'Entrée' : 'Sortie'} ${port.label} — glissez pour brancher`}
      data-port-node={nodeId}
      data-port-handle={port.id}
      data-port-side={side}
      onPointerDown={(e) => {
        stop(e)
        onPointerDown(e)
      }}
      className={`absolute flex items-center justify-center w-6 h-6 rounded-full border-2 border-white dark:border-stone-900 shadow-md cursor-crosshair transition-transform duration-200 hover:scale-125 ${
        highlighted ? 'scale-125 ring-4 ring-[#C8B5F5]/50' : connected ? 'scale-110' : 'opacity-90'
      }`}
      style={{
        top: PORT_TOP + index * PORT_GAP - 12,
        [side === 'in' ? 'left' : 'right']: -12,
        backgroundColor: PORT_COLORS[port.type],
      }}
    >
      <PortIcon size={10} className="text-stone-900 pointer-events-none" />
    </span>
  )
}

function MediaBody({ node, media, onUploadMedia, onChange }: NodeCardProps & { node: Extract<GraphNode, { type: 'image' | 'video' }> }) {
  const [picking, setPicking] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const isVideo = node.type === 'video'
  const choose = (m: Media) => {
    onChange({ ...node, data: { mediaId: m.id, name: m.originalFilename } })
    setPicking(false)
  }

  if (!media) {
    return (
      <div className="h-28 rounded-xl border border-dashed border-stone-300/80 dark:border-white/15 flex items-center justify-center text-center px-4 text-[11px] text-stone-400">
        Connectez-vous pour utiliser vos médias (galerie ou import).
      </div>
    )
  }

  const items = media.filter((m) => m.kind === node.type &&
    (!isVideo || ['video/mp4', 'video/quicktime'].includes(m.contentType)))
  const emptyMessage = isVideo ? 'Choisissez ou importez une vidéo MP4 ou MOV.' : 'Choisissez une image de votre galerie ou importez-en une.'

  return (
    <div className="flex flex-col gap-2" onPointerDown={stop}>
      {node.data.mediaId ? isVideo ? (
        <video src={mediaUrl(node.data.mediaId)} controls playsInline preload="metadata" className="w-full aspect-video rounded-xl bg-stone-900" />
      ) : (
        <img
          src={mediaUrl(node.data.mediaId)}
          alt={node.data.name ?? 'Image d’entrée'}
          className={`w-full rounded-xl border border-stone-200/70 dark:border-white/10 bg-stone-100 ${isWide(node) ? 'h-auto' : 'aspect-video object-cover'}`}
        />
      ) : (
        <div className="h-24 rounded-xl border border-dashed border-stone-300/80 dark:border-white/15 flex items-center justify-center text-center px-4 text-[11px] text-stone-400">
          {onUploadMedia ? emptyMessage : 'Aucun média associé à ce bloc.'}
        </div>
      )}
      {node.data.name && <p className="text-[10px] text-stone-500 truncate">{node.data.name}</p>}
      {onUploadMedia && (
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setPicking((p) => !p)}
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 dark:border-white/10 px-2 py-1.5 text-[11px] font-medium hover:bg-stone-50 dark:hover:bg-white/5"
          >
            <ImageIcon size={12} /> Galerie
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-stone-200 dark:border-white/10 px-2 py-1.5 text-[11px] font-medium hover:bg-stone-50 dark:hover:bg-white/5 disabled:opacity-50"
          >
            {uploading ? <Loader2 size={12} className="animate-spin" /> : <Upload size={12} />} Importer
          </button>
          <input
            ref={fileRef}
            type="file"
            accept={isVideo ? 'video/mp4,video/quicktime,.mov,.mp4' : 'image/png,image/jpeg,image/webp'}
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              setUploading(true)
              setError(null)
              try {
                const created = await onUploadMedia(file)
                if (created) choose(created)
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Import impossible.')
              } finally {
                setUploading(false)
              }
            }}
          />
        </div>
      )}
      {onUploadMedia && error && <p className="text-[10px] text-red-600">{error}</p>}
      {onUploadMedia && picking && (
        <div className="max-h-40 overflow-y-auto grid grid-cols-3 gap-1.5 rounded-xl border border-stone-200 dark:border-white/10 p-1.5" onWheel={stop}>
          {items.length === 0 ? (
            <p className="col-span-3 text-[10px] text-stone-400 text-center py-3">Aucun média compatible dans votre galerie.</p>
          ) : (
            items.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => choose(m)}
                title={m.originalFilename}
                className={`rounded-lg overflow-hidden border ${m.id === node.data.mediaId ? 'border-[#7456F1] ring-1 ring-[#7456F1]' : 'border-transparent'}`}
              >
                {isVideo ? (
                  <span className="flex items-center gap-1 p-1 text-[10px]"><Film size={12} className="shrink-0" /><span className="truncate">{m.originalFilename}</span></span>
                ) : (
                  <img src={mediaUrl(m.id)} alt={m.originalFilename} loading="lazy" className="w-full aspect-square object-cover" />
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}

function StatusDot({ data }: { data: GenerateData }) {
  const cls =
    data.status === 'running' || data.status === 'queued'
      ? 'bg-amber-400 animate-pulse'
      : data.status === 'succeeded'
        ? 'bg-emerald-400'
        : data.status === 'failed'
          ? 'bg-red-400'
          : 'bg-stone-300 dark:bg-stone-600'
  return <span aria-hidden="true" className={`w-2 h-2 rounded-full ${cls}`} />
}

function PromptBody({ node, onChange }: NodeCardProps & { node: Extract<GraphNode, { type: 'prompt' }> }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[11px] font-semibold text-stone-700 dark:text-stone-200">Direction créative</span>
      <textarea
        rows={5}
        value={node.data.text}
        maxLength={4000}
        onPointerDown={stop}
        onKeyDown={stop}
        onChange={(e) => onChange({ ...node, data: { text: e.target.value } })}
        placeholder="Décrivez l’image ou la vidéo : sujet, lumière, cadrage, matières…"
        className={`${fieldClass} resize-none leading-relaxed`}
      />
    </label>
  )
}

function GenerateBody({
  node,
  graph,
  catalog,
  onChange,
  onAddMediaReference,
  onRun,
  onOpenSettings,
  blockedReason,
  videoBlockedReason,
}: NodeCardProps & { node: Extract<GraphNode, { type: 'generate' }> }) {
  const models = catalog.filter((m) => m.kind === node.data.kind)
  const [browse, setBrowse] = useState(false)
  const restriction = isVideoGenerationNode(node, catalog) ? videoBlockedReason : undefined
  useEffect(() => {
    if (restriction) setBrowse(false)
  }, [restriction])
  const model = catalog.find((m) => m.id === node.data.model)
  const running = node.data.status === 'running' || node.data.status === 'queued'
  const prompt = promptFor(graph, node.id)
  const mediaPorts = model ? inputPorts(node, catalog).filter((port) => port.type !== 'prompt') : []
  const inputError = model && generationInputError(graph, node.id, model)
  const referenceVariant = referenceVariantOf(model, models)
  const dormant = (graph.dormantEdges ?? []).filter((edge) => edge.target === node.id).length
  const modelTip = (item: CatalogModel) => {
    const { min, max } = item.imageInputs
    const inputs = max === 0 ? 'Entrée texte seule.' : `Images en entrée : ${min === max ? max : `${min} à ${max}`}.`
    return `${item.description} ${inputs}`
  }
  const reason = restriction ?? blockedReason
  const blocker = reason
    ? reason
    : !model
    ? 'Choisissez un modèle.'
    : !model.available
      ? 'Ce modèle n’est pas disponible pour le moment.'
      : model.promptRequired && !prompt?.trim()
        ? 'Branchez un nœud TEXT rempli sur l’entrée Prompt.'
        : inputError ?? (model.options.some((o) => o.required && !node.data.options[o.name]?.trim())
          ? 'Renseignez les options obligatoires.'
          : null)

  function setModel(id: string) {
    const options = carryOptions(catalog.find((m) => m.id === id), node.data.options)
    onChange({ ...node, data: { ...node.data, model: id, options } })
  }

  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-haspopup="dialog"
          title={model && modelTip(model)}
          disabled={running || Boolean(restriction)}
          onPointerDown={stop}
          onClick={() => setBrowse(true)}
          className={`${fieldClass} min-w-0 flex-1 flex items-center justify-between gap-1.5 text-left disabled:opacity-60`}
        >
          <span className="truncate">{model?.label ?? 'Choisir un modèle…'}</span>
          <SlidersHorizontal size={13} className="shrink-0" />
        </button>
        {browse && !restriction && (
          <KieModelBrowser models={models} selectedId={node.data.model}
            initialTask={node.data.kind === 'upscale' ? 'Image Upscale' : ''}
            onClose={() => setBrowse(false)} onSelect={(id) => {
              if (id !== node.data.model) setModel(id)
              setBrowse(false)
            }} />
        )}
        {onOpenSettings && (
          <button
            type="button"
            onPointerDown={stop}
            onClick={onOpenSettings}
            disabled={Boolean(restriction)}
            title="Modèles par défaut"
            aria-label="Paramètres des modèles par défaut"
            className="shrink-0 rounded-lg p-2 text-stone-500 hover:bg-stone-200/60 dark:hover:bg-white/10 disabled:opacity-50"
          >
            <Settings size={13} />
          </button>
        )}
      </div>

      {dormant > 0 && (
        <p className="text-[11px] leading-snug text-[#B8692A] dark:text-[#F0B57A]">
          {dormant === 1 ? '1 branchement du modèle précédent est conservé' : `${dormant} branchements du modèle précédent sont conservés`} en pointillés orange : ce modèle ne les utilise pas.
        </p>
      )}
      {referenceVariant && (
        <button type="button" onPointerDown={stop} onClick={() => setModel(referenceVariant.id)} disabled={running || Boolean(restriction)}
          className="self-start text-left text-[11px] font-medium text-violet-700 underline dark:text-violet-300 disabled:opacity-50">
          Passer au mode avec image de référence
        </button>
      )}
      {mediaPorts.map((port) => {
        const kind = port.type === 'video' ? 'video' : 'image'
        const ids = mediaForInput(graph, node.id, port.id, kind)
        const connections = graph.edges.filter((edge) => edge.target === node.id && edge.targetHandle === port.id).length
        return (
          <div key={port.id} className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 dark:text-stone-400">
              <span>{port.label}</span>
              <span>{ids.length} / {port.max}</span>
            </div>
            {kind === 'image' && ids.length > 0 && (
              <div className="grid grid-cols-6 gap-1">
                {ids.map((id, index) => (
                  <img
                    key={`${id}-${index}`}
                    src={mediaUrl(id)}
                    alt={`${port.label} ${index + 1}`}
                    className="aspect-square w-full rounded-md object-cover"
                  />
                ))}
              </div>
            )}
            {kind === 'video' && ids[0] && (
              <video src={mediaUrl(ids[0])} muted playsInline preload="metadata" aria-label={port.label} className="w-24 rounded-md bg-stone-900" />
            )}
            {onAddMediaReference && connections < (port.max ?? 1) && (
              <button
                type="button"
                onPointerDown={stop}
                onClick={() => onAddMediaReference(port.id)}
                disabled={running || Boolean(restriction)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-2 py-1.5 text-left text-[11px] font-medium hover:bg-stone-50 disabled:opacity-50 dark:border-white/10 dark:hover:bg-white/5"
              >
                {kind === 'video' ? <Film size={13} /> : <ImagePlus size={13} />}
                {port.id === 'images' && !model?.frameInputs
                  ? (model?.kind === 'upscale' ? 'Ajouter une image' : 'Ajouter une image de référence')
                  : `Ajouter une ${port.label.toLowerCase()}`}
              </button>
            )}
          </div>
        )
      })}

      {model && model.options.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {model.options.map((opt) => (
            <label
              key={opt.name}
              title={OPTION_HINTS[opt.name]}
              className={`flex flex-col gap-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400 ${
                opt.values ? '' : 'col-span-2'
              }`}
            >
              {MODEL_OPTION_LABELS[opt.name] ?? opt.name}
              {opt.values ? (
                <select
                  disabled={Boolean(restriction)}
                  value={node.data.options[opt.name] || opt.default || ''}
                  onPointerDown={stop}
                  onChange={(e) =>
                    onChange({
                      ...node,
                      data: { ...node.data, options: { ...node.data.options, [opt.name]: e.target.value } },
                    })
                  }
                  className={`${fieldClass} normal-case tracking-normal font-medium`}
                >
                  {opt.values.map((v) => (
                    <option key={v} value={v}>
                      {opt.name === 'sound' ? (v === 'true' ? 'Avec audio' : 'Sans audio') : v === 'adaptive' ? 'Auto' : v}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="url"
                  disabled={Boolean(restriction)}
                  value={node.data.options[opt.name] ?? ''}
                  placeholder="https://… (URL publique)"
                  onPointerDown={stop}
                  onKeyDown={stop}
                  onChange={(e) =>
                    onChange({
                      ...node,
                      data: { ...node.data, options: { ...node.data.options, [opt.name]: e.target.value } },
                    })
                  }
                  className={`${fieldClass} normal-case tracking-normal font-medium`}
                />
              )}
            </label>
          ))}
        </div>
      )}

      <Preview data={node.data} running={running} wide={isWide(node)}
        onPick={(outputs) => onChange({ ...node, data: { ...node.data, outputs } })} />

      {node.data.status === 'failed' && node.data.error && (
        <p role="alert" className="flex items-start gap-1.5 text-[11px] text-red-600 dark:text-red-300">
          <AlertCircle size={13} className="shrink-0 mt-px" />
          {node.data.error}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] text-stone-400 leading-snug">
          {restriction ?? (running ? 'Génération en cours… (peut prendre plusieurs minutes)' : (blocker ?? model?.description))}
        </span>
        <BlockedControl reason={restriction}>
          <button
            type="button"
            onPointerDown={stop}
            onClick={onRun}
            disabled={Boolean(blocker) || running}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8B5F5]/35 dark:bg-[#C8B5F5]/25 border border-[#C8B5F5] text-stone-900 dark:text-white text-[11px] font-semibold hover:bg-[#C8B5F5]/55 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {running ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
            Générer
          </button>
        </BlockedControl>
      </div>
    </div>
  )
}

const OPTION_HINTS: Record<string, string> = {
  aspectRatio: 'Rapport largeur / hauteur de la sortie.',
  outputFormat: 'Type de fichier de l’image générée.',
  background: 'Fond opaque, transparent ou choisi par le modèle.',
  resolution: 'Définition de la sortie.',
  duration: 'Longueur de la vidéo en secondes.',
  sound: 'Génère une piste audio avec la vidéo.',
  upscaleFactor: 'Facteur d’agrandissement de l’image.',
}

function Preview({ data, running, wide, onPick }: {
  data: GenerateData
  running: boolean
  wide: boolean
  /** Makes another generation the current one (shown and fed downstream). */
  onPick: (outputs: OutputRef[]) => void
}) {
  const outputs = data.outputs ?? []
  const generations = generationsOf(data)
  const found = generations.findIndex((g) => g.outputs.some((o) => o.id === outputs[0]?.id))
  const index = found >= 0 ? found : generations.length - 1
  if (outputs.length > 0) {
    const go = (i: number) => onPick(generations[i].outputs)
    return (
      <div className="relative flex flex-col gap-1.5">
        <MediaGrid items={outputs} wide={wide} />
        {running && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-stone-950/75 px-1.5 py-0.5 text-[10px] font-medium text-white">
            <Loader2 size={11} className="animate-spin" /> Nouvelle génération…
          </span>
        )}
        {generations.length > 1 && (
          <div className="flex items-center gap-1.5" onPointerDown={stop}>
            <button type="button" aria-label="Génération précédente" disabled={index <= 0} onClick={() => go(index - 1)}
              className="size-6 shrink-0 inline-flex items-center justify-center rounded-md border border-stone-200 disabled:opacity-35 dark:border-white/15"><ChevronLeft size={13} /></button>
            <input type="range" min={0} max={generations.length - 1} value={index} aria-label="Choisir la génération"
              onChange={(e) => go(+e.target.value)} className="min-w-0 flex-1 accent-[#7456F1]" />
            <button type="button" aria-label="Génération suivante" disabled={index >= generations.length - 1} onClick={() => go(index + 1)}
              className="size-6 shrink-0 inline-flex items-center justify-center rounded-md border border-stone-200 disabled:opacity-35 dark:border-white/15"><ChevronRight size={13} /></button>
            <span className="shrink-0 text-[10px] font-medium tabular-nums text-stone-500 dark:text-stone-400">{index + 1} / {generations.length}</span>
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="h-36 rounded-xl border border-stone-200/70 dark:border-white/10 flex flex-col items-center justify-center gap-2 text-center p-4 bg-gradient-to-br from-[#C8B5F5]/18 via-transparent to-[#A9D9F5]/15">
      <span className="w-9 h-9 rounded-2xl bg-[#C8B5F5]/30 border border-[#C8B5F5]/60 flex items-center justify-center text-stone-800 dark:text-[#C8B5F5]">
        {running ? <Loader2 size={16} className="animate-spin" /> : data.kind === 'video' ? <Film size={16} /> : <ImageIcon size={16} />}
      </span>
      <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
        {running ? 'Le modèle travaille…' : 'Le résultat apparaîtra ici'}
      </span>
    </div>
  )
}

export function MediaGrid({ items, wide = false }: { items: OutputRef[]; wide?: boolean }) {
  return (
    <div className={`grid gap-2 ${items.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
      {items.map((item) =>
        item.kind === 'video' ? (
          <video
            key={item.id}
            src={mediaUrl(item.id)}
            controls
            muted
            playsInline
            preload="metadata"
            onPointerDown={stop}
            className="w-full rounded-xl border border-stone-200/70 dark:border-white/10 bg-stone-900"
          />
        ) : (
          <a
            key={item.id}
            href={mediaUrl(item.id)}
            target="_blank"
            rel="noreferrer"
            onPointerDown={stop}
            title="Ouvrir en taille réelle"
          >
            <img
              src={mediaUrl(item.id)}
              alt="Résultat généré"
              loading="lazy"
              className={`w-full rounded-xl border border-stone-200/70 dark:border-white/10 ${wide ? 'h-auto' : 'aspect-square object-cover'}`}
            />
          </a>
        ),
      )}
    </div>
  )
}

function OutputBody({ node, graph, media, account, onChange, onSaveOutputVersion, onVrlGenerate }: NodeCardProps & { node: Extract<GraphNode, { type: 'output' }> }) {
  const items = outputItems(graph, node)
  return items.length > 0 ? (
    <OutputMedia node={node} items={items} media={media} account={account}
      onResize={(width) => onChange({ ...node, width: clampNodeWidth(width), data: { ...node.data, width: undefined } })}
      onDismiss={(id) => onChange({
        ...node,
        data: {
          ...node.data,
          received: node.data.received?.filter((o) => o.id !== id),
          versions: node.data.versions?.filter((o) => o.id !== id),
          dismissed: [...new Set([...(node.data.dismissed ?? []), id])],
        },
      })}
      onSaveVersion={onSaveOutputVersion} onVrlGenerate={onVrlGenerate} />
  ) : (
    <div className="h-28 rounded-xl border border-dashed border-stone-300/80 dark:border-white/15 flex items-center justify-center text-center px-4 text-[11px] text-stone-400">
      Branchez des générateurs : leurs résultats se rassemblent ici.
    </div>
  )
}

/** Bottom-right grip: drag to widen or narrow the node (images grow with it). */
function ResizeHandle({ node, zoom, onResize }: { node: GraphNode; zoom: number; onResize: (width: number) => void }) {
  const drag = useRef<{ start: number; width: number } | null>(null)
  const width = nodeWidth(node)
  const move = (e: ReactPointerEvent) => {
    if (drag.current) onResize(clampNodeWidth(drag.current.width + (e.clientX - drag.current.start) / zoom))
  }
  return (
    <button
      type="button"
      aria-label={`Redimensionner ${node.label}`}
      title="Glisser pour redimensionner · double-clic : taille par défaut"
      className="absolute -bottom-1 -right-1 z-20 w-5 h-5 flex items-end justify-end p-0.5 cursor-nwse-resize touch-none text-stone-400 hover:text-[#7456F1] dark:hover:text-[#C8B5F5] focus-visible:text-[#7456F1] outline-none"
      onPointerDown={(e) => {
        stop(e)
        if (e.button !== 0) return
        drag.current = { start: e.clientX, width }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={move}
      onPointerUp={(e) => {
        move(e)
        drag.current = null
      }}
      onPointerCancel={() => {
        drag.current = null
      }}
      onDoubleClick={() => onResize(NODE_WIDTH)}
      onKeyDown={(e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
        e.preventDefault()
        e.stopPropagation()
        onResize(clampNodeWidth(width + (e.key === 'ArrowRight' ? 32 : -32)))
      }}
    >
      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
        <path d="M9 1 L1 9 M9 5 L5 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </button>
  )
}
