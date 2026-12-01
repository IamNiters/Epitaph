import { useState, type FormEvent } from 'react'
import {
  Check,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Settings,
  Shield,
  Sliders,
  Wand2,
} from 'lucide-react'
import type { UpdateProfilePayload } from '../../../api/client'
import type { CatalogModel } from '../../../api/studio'
import { ProviderKeysSettings } from '../../../components/settings/ProviderKeysSettings'

export interface ModelPreferences {
  image: string
  video: string
  upscale: string
}

interface ParametresViewProps {
  catalog: CatalogModel[]
  preferences: ModelPreferences
  galleryPublic: boolean
  displayName: string
  onSavePreferences: (patch: UpdateProfilePayload) => Promise<void>
}

export function ParametresView({
  catalog,
  preferences,
  galleryPublic,
  displayName,
  onSavePreferences,
}: ParametresViewProps) {
  const [imageModel, setImageModel] = useState(preferences.image)
  const [videoModel, setVideoModel] = useState(preferences.video)
  const [upscaleModel, setUpscaleModel] = useState(preferences.upscale)
  const [isPublic, setIsPublic] = useState(galleryPublic)
  const [name, setName] = useState(displayName)
  const [saving, setSaving] = useState(false)
  const [savedNotice, setSavedNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const imageModels = catalog.filter((m) => m.kind === 'image')
  const videoModels = catalog.filter((m) => m.kind === 'video')
  const upscaleModels = catalog.filter((m) => m.kind === 'upscale')

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setSavedNotice(null)
    try {
      await onSavePreferences({
        displayName: name.trim() || undefined,
        galleryPublic: isPublic,
        defaultImageModel: imageModel || undefined,
        defaultVideoModel: videoModel || undefined,
        defaultUpscaleModel: upscaleModel || undefined,
      })
      setSavedNotice('Paramètres enregistrés — vos modèles actifs sont appliqués dans AI Studio.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-5 md:p-8">
      <form onSubmit={handleSave} className="max-w-4xl mx-auto flex flex-col gap-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#7456F1] dark:text-[#C8B5F5] mb-1.5">
              <Settings size={13} /> Paramètres
            </div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Modèles IA &amp; confidentialité
            </h1>
            <p className="text-xs md:text-sm text-stone-500 dark:text-stone-400 mt-1">
              Choisissez ici vos modèles IA par défaut pour garder AI Studio épuré et concentré sur la création.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary px-6 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-2 self-start"
          >
            <Check size={14} /> {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>

        {savedNotice && (
          <div className="rounded-xl px-4 py-2.5 text-xs bg-emerald-500/12 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200">
            {savedNotice}
          </div>
        )}
        {error && (
          <div className="rounded-xl px-4 py-2.5 text-xs bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* Model Selection (declutters AI Studio) */}
        <section className="mat-surface rounded-2xl p-5 md:p-6 border border-stone-200/80 dark:border-white/10 flex flex-col gap-5">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#C8B5F5]/35 dark:bg-[#C8B5F5]/20 flex items-center justify-center text-stone-900 dark:text-[#ece6ff]">
              <Sliders size={16} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                Modèles par défaut dans AI Studio
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Les nœuds de génération utilisent automatiquement ces moteurs, sans surcharger les menus du canevas.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Image Models */}
            <div className="flex flex-col gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-800 dark:text-stone-100">
                <ImageIcon size={14} className="text-[#7456F1] dark:text-[#C8B5F5]" /> Génération d&apos;image
              </div>
              <div className="flex flex-col gap-2">
                {imageModels.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setImageModel(m.id)}
                    className={`text-left rounded-xl p-3 border transition-all ${
                      imageModel === m.id
                        ? 'bg-[#C8B5F5]/22 dark:bg-[#C8B5F5]/15 border-[#C8B5F5] shadow-xs'
                        : 'bg-stone-50/80 dark:bg-white/[0.03] border-stone-200/75 dark:border-white/10 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        {m.label}
                      </span>
                      {imageModel === m.id && <Check size={13} className="text-[#7456F1] dark:text-[#C8B5F5]" />}
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1 leading-snug">
                      {m.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Video Models */}
            <div className="flex flex-col gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-800 dark:text-stone-100">
                <Film size={14} className="text-[#7456F1] dark:text-[#C8B5F5]" /> Génération vidéo
              </div>
              <div className="flex flex-col gap-2">
                {videoModels.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setVideoModel(m.id)}
                    className={`text-left rounded-xl p-3 border transition-all ${
                      videoModel === m.id
                        ? 'bg-[#C8B5F5]/22 dark:bg-[#C8B5F5]/15 border-[#C8B5F5] shadow-xs'
                        : 'bg-stone-50/80 dark:bg-white/[0.03] border-stone-200/75 dark:border-white/10 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        {m.label}
                      </span>
                      {videoModel === m.id && <Check size={13} className="text-[#7456F1] dark:text-[#C8B5F5]" />}
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1 leading-snug">
                      {m.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Upscale Models */}
            <div className="flex flex-col gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-800 dark:text-stone-100">
                <Wand2 size={14} className="text-[#7456F1] dark:text-[#C8B5F5]" /> Amélioration
              </div>
              <div className="flex flex-col gap-2">
                {upscaleModels.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setUpscaleModel(m.id)}
                    className={`text-left rounded-xl p-3 border transition-all ${
                      upscaleModel === m.id
                        ? 'bg-[#C8B5F5]/22 dark:bg-[#C8B5F5]/15 border-[#C8B5F5] shadow-xs'
                        : 'bg-stone-50/80 dark:bg-white/[0.03] border-stone-200/75 dark:border-white/10 hover:border-stone-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        {m.label}
                      </span>
                      {upscaleModel === m.id && <Check size={13} className="text-[#7456F1] dark:text-[#C8B5F5]" />}
                    </div>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-1 leading-snug">
                      {m.description}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Gallery Privacy & Profile */}
        <section className="mat-surface rounded-2xl p-5 md:p-6 border border-stone-200/80 dark:border-white/10 flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#B9DFC5]/40 dark:bg-[#B9DFC5]/20 flex items-center justify-center text-stone-900 dark:text-[#d5f0dd]">
              <Shield size={16} />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                Confidentialité &amp; Profil
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Contrôlez la visibilité de votre galerie vis-à-vis de vos camarades de classe.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl p-3.5 bg-stone-50/90 dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/[0.08]">
            <div className="flex items-center gap-2.5">
              {isPublic ? <Eye size={16} className="text-emerald-600" /> : <EyeOff size={16} className="text-stone-400" />}
              <div>
                <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                  {isPublic ? 'Galerie partagée avec ma classe' : 'Galerie privée'}
                </div>
                <div className="text-[11px] text-stone-400">
                  Vous pouvez aussi masquer des images précises directement dans l&apos;onglet Galerie.
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isPublic}
              onClick={() => setIsPublic((v) => !v)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                isPublic
                  ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900'
                  : 'bg-stone-200 dark:bg-white/10 text-stone-700 dark:text-stone-200'
              }`}
            >
              {isPublic ? 'Publique' : 'Privée'}
            </button>
          </div>

          <label className="flex flex-col gap-1.5 max-w-sm">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-stone-400">
              Nom affiché dans la classe
            </span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              className="rounded-xl border border-stone-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.05] px-3 py-2 text-xs text-stone-900 dark:text-stone-100 outline-none focus:border-[#C8B5F5]"
            />
          </label>
        </section>
      </form>
      <section className="max-w-4xl mx-auto mt-10 pt-8 border-t border-stone-200/80 dark:border-white/10">
        <ProviderKeysSettings />
      </section>
    </div>
  )
}
