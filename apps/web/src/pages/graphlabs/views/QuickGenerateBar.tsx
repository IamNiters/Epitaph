// Quick image generation from the gallery, without building a workflow:
// prompt, model, format and number of images. Results land in the gallery.

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, Minus, Plus, Send, Sparkles } from 'lucide-react'
import { formatCredits } from '../../../api/billing'
import {
  fetchGeneration,
  startGeneration,
  type CatalogModel,
  type GenerationJob,
  type Media,
} from '../../../api/studio'

const MAX_PROMPT = 4000
const MAX_COUNT = 4
const POLL_MS = 3000

interface QuickGenerateBarProps {
  catalog: CatalogModel[]
  /** Project receiving the images (the selected folder, else the first one). */
  projectId: string | null
  billing?: { scope: 'user' | 'organization' | 'class'; scopeId?: string }
  /** No payment source at all: generation is impossible. */
  noKey: boolean
  jobs: ReturnType<typeof useGalleryJobs>
}

export function useGalleryJobs(onCreated: (media: Media[]) => void, onSpent: () => void) {
  const [pending, setPending] = useState<string[]>([])
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    if (pending.length === 0) return
    let active = true
    let timer: number
    async function poll() {
      const results = await Promise.allSettled(pending.map(fetchGeneration))
      if (!active) return
      const finished = results.flatMap((result) =>
        result.status === 'fulfilled' && (result.value.status === 'succeeded' || result.value.status === 'failed')
          ? [result.value]
          : [],
      )
      if (finished.length === 0) {
        timer = window.setTimeout(poll, POLL_MS)
        return
      }
      const outputs = finished.flatMap((job) => job.status === 'succeeded' ? job.outputs : [])
      if (outputs.length) onCreated(outputs)
      const failed = finished.find((job) => job.status === 'failed')
      if (failed) setFailure(failed.error ?? 'La génération a échoué.')
      onSpent()
      setPending((ids) => ids.filter((id) => !finished.some((job) => job.id === id)))
    }
    timer = window.setTimeout(poll, POLL_MS)
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [pending, onCreated, onSpent])

  function track(started: GenerationJob[]) {
    setPending((ids) => [...ids, ...started.map((job) => job.id)])
    onSpent()
  }

  return { pendingCount: pending.length, failure, clearFailure: () => setFailure(null), track }
}

export function QuickGenerateBar({ catalog, projectId, billing, noKey, jobs }: QuickGenerateBarProps) {
  const models = catalog.filter((m) => m.kind === 'image' && m.available && m.imageInputs.min === 0)
  const [prompt, setPrompt] = useState('')
  const [modelId, setModelId] = useState('')
  const [ratio, setRatio] = useState('')
  const [count, setCount] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const model = models.find((m) => m.id === modelId) ?? models[0]
  const ratioOption = model?.options.find((o) => o.name === 'aspectRatio')
  const ratioValue = ratioOption?.values?.includes(ratio) ? ratio : (ratioOption?.default ?? '')

  async function submit() {
    if (!model || !projectId || !billing || !prompt.trim() || submitting) return
    setSubmitting(true)
    setError(null)
    jobs.clearFailure()
    const options: Record<string, string> = {}
    if (ratioOption && ratioValue) options.aspectRatio = ratioValue
    const started: GenerationJob[] = []
    try {
      for (let i = 0; i < count; i++) {
        started.push(await startGeneration({ model: model.id, prompt: prompt.trim(), projectId, options, billing }))
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Impossible de lancer la génération.'
      setError(started.length ? `${started.length}/${count} demandes lancées. ${message}` : message)
    } finally {
      if (started.length) jobs.track(started)
      setSubmitting(false)
    }
  }

  const estimate = (model?.creditsEstimate ?? 0) * count
  const canSubmit = Boolean(model && projectId && billing && prompt.trim() && !submitting)

  return (
    <div className="w-full max-w-3xl mx-auto rounded-2xl glass-panel border border-white/90 dark:border-white/10 shadow-lg p-3 flex flex-col gap-2.5">
      <textarea
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        maxLength={MAX_PROMPT}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
            e.preventDefault()
            if (canSubmit && !e.repeat) void submit()
          }
        }}
        rows={2}
        placeholder="Décrivez l’image à créer : sujet, lumière, cadrage, matières…"
        aria-label="Prompt de la génération rapide"
        className="w-full resize-none bg-transparent px-1.5 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 outline-none"
      />
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200/80 dark:border-white/10 bg-white/70 dark:bg-white/[0.05] px-2 py-1">
          <Sparkles size={13} className="text-[#7456F1] dark:text-[#C8B5F5]" />
          <select
            value={model?.id ?? ''}
            onChange={(e) => {
              setModelId(e.target.value)
              setRatio('')
            }}
            aria-label="Modèle"
            title={model?.description}
            className="bg-transparent text-xs font-medium text-stone-800 dark:text-stone-100 outline-none"
          >
            {models.length === 0 && <option value="">Aucun modèle</option>}
            {models.map((m) => (
              <option key={m.id} value={m.id} title={m.description}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        {ratioOption?.values && (
          <select
            value={ratioValue}
            onChange={(e) => setRatio(e.target.value)}
            aria-label="Format"
            className="rounded-xl border border-stone-200/80 dark:border-white/10 bg-white/70 dark:bg-white/[0.05] px-2 py-1.5 text-xs font-medium text-stone-800 dark:text-stone-100 outline-none"
          >
            {ratioOption.values.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        )}
        <div className="inline-flex items-center rounded-xl border border-stone-200/80 dark:border-white/10 bg-white/70 dark:bg-white/[0.05]" title="Nombre d’images">
          <button type="button" aria-label="Une image de moins" disabled={count <= 1} onClick={() => setCount((c) => c - 1)} className="px-2 py-1.5 disabled:opacity-30">
            <Minus size={12} />
          </button>
          <span className="text-xs font-medium tabular-nums w-8 text-center">
            {count}/{MAX_COUNT}
          </span>
          <button type="button" aria-label="Une image de plus" disabled={count >= MAX_COUNT} onClick={() => setCount((c) => c + 1)} className="px-2 py-1.5 disabled:opacity-30">
            <Plus size={12} />
          </button>
        </div>
        <span role="status" className="text-[11px] text-stone-500 ml-auto">
          {jobs.pendingCount > 0 ? (
            <span className="inline-flex items-center gap-1">
              <Loader2 size={12} className="animate-spin" /> {jobs.pendingCount} en cours
            </span>
          ) : model ? (
            `≈ ${formatCredits(estimate)} crédits`
          ) : null}
        </span>
        <button
          type="button"
          disabled={!canSubmit}
          onClick={() => void submit()}
          title="Générer (Ctrl+Entrée)"
          className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {submitting ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} Générer
        </button>
      </div>
      {noKey && (
        <p className="text-[11px] text-stone-500 px-1">
          Aucune clé API KIE :{' '}
          <Link to="/espace/parametres" className="underline underline-offset-2">
            ajoutez la vôtre
          </Link>{' '}
          ou demandez-en une à votre classe.
        </p>
      )}
      {(error || jobs.failure) && (
        <p role="alert" className="text-[11px] text-red-600 dark:text-red-300 px-1">
          {error || jobs.failure}
        </p>
      )}
    </div>
  )
}
