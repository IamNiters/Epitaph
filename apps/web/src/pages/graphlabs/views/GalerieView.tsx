import { useState } from 'react'
import {
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  Lock,
  Trash2,
  Upload,
} from 'lucide-react'
import {
  deleteMedia,
  mediaUrl,
  updateMediaVisibility,
  type Media,
  type Project,
} from '../../../api/studio'

interface GalerieViewProps {
  media: Media[]
  projects: Project[]
  selectedProjectId: string | null
  galleryPublic: boolean
  uploading: boolean
  onSelectProject: (projectId: string | null) => void
  onUpload: (files: FileList | null) => Promise<void>
  onMediaChange: (updater: (list: Media[]) => Media[]) => void
  onToggleGlobalPrivacy: (next: boolean) => Promise<void>
}

export function GalerieView({
  media,
  projects,
  selectedProjectId,
  galleryPublic,
  uploading,
  onSelectProject,
  onUpload,
  onMediaChange,
  onToggleGlobalPrivacy,
}: GalerieViewProps) {
  const [filterKind, setFilterKind] = useState<'all' | 'image' | 'video'>('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const filtered = media.filter((m) => {
    if (selectedProjectId && m.projectId !== selectedProjectId) return false
    if (filterKind !== 'all' && m.kind !== filterKind) return false
    return true
  })

  async function toggleItemVisibility(item: Media) {
    setBusyId(item.id)
    setError(null)
    try {
      const next = !(item.isPublic ?? false)
      const updated = await updateMediaVisibility(item.id, next)
      onMediaChange((list) => list.map((m) => (m.id === item.id ? updated : m)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.')
    } finally {
      setBusyId(null)
    }
  }

  async function handleDelete(item: Media) {
    setBusyId(item.id)
    setError(null)
    try {
      await deleteMedia(item.id)
      onMediaChange((list) => list.filter((m) => m.id !== item.id))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Suppression impossible.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-5 md:p-8">
      <div className="max-w-6xl mx-auto flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#7456F1] dark:text-[#C8B5F5] mb-1.5">
              <ImageIcon size={13} /> Galerie
            </div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Toutes vos créations
            </h1>
            <p className="text-xs md:text-sm text-stone-500 dark:text-stone-400 mt-1">
              Filtrez par dossier et importez vos visuels. Ils restent privés par défaut : rendez visibles à votre classe ceux que vous voulez partager.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void onToggleGlobalPrivacy(!galleryPublic)}
              className="btn-secondary px-4 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5"
            >
              {galleryPublic ? <Eye size={13} /> : <Lock size={13} />}
              {galleryPublic ? 'Galerie publique (classe)' : 'Galerie privée'}
            </button>

            <label className="btn-primary px-4 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
              {uploading ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
              Importer
              <input
                type="file"
                multiple
                className="sr-only"
                accept="image/png,image/jpeg,image/webp,image/gif,image/avif,video/mp4,video/webm,video/quicktime"
                onChange={(e) => {
                  void onUpload(e.target.files)
                  e.target.value = ''
                }}
              />
            </label>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onSelectProject(null)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                selectedProjectId === null
                  ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 border-transparent'
                  : 'bg-white/80 dark:bg-white/[0.04] text-stone-600 dark:text-stone-300 border-stone-200/80 dark:border-white/10'
              }`}
            >
              Tous ({media.length})
            </button>
            {projects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProject(p.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  selectedProjectId === p.id
                    ? 'bg-[#C8B5F5]/40 dark:bg-[#C8B5F5]/20 text-stone-900 dark:text-white border-[#C8B5F5]'
                    : 'bg-white/80 dark:bg-white/[0.04] text-stone-600 dark:text-stone-300 border-stone-200/80 dark:border-white/10'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 rounded-full bg-stone-100/90 dark:bg-white/[0.05] p-1 border border-stone-200/70 dark:border-white/10">
            {(
              [
                { id: 'all', label: 'Tout' },
                { id: 'image', label: 'Images' },
                { id: 'video', label: 'Vidéos' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterKind(tab.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-medium transition-colors ${
                  filterKind === tab.id
                    ? 'bg-white dark:bg-white/15 text-stone-900 dark:text-white shadow-xs'
                    : 'text-stone-500 dark:text-stone-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="rounded-xl px-4 py-2.5 text-xs bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="mat-surface rounded-3xl p-12 text-center border border-stone-200/80 dark:border-white/10 text-xs text-stone-400">
            Aucun média dans cette sélection. Générez un visuel dans AI Studio ou importez un fichier.
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {filtered.map((item) => {
              const isPublic = item.isPublic ?? false
              const effectivePublic = galleryPublic && isPublic
              return (
                <article
                  key={item.id}
                  className="mat-surface rounded-2xl overflow-hidden border border-stone-200/80 dark:border-white/10 flex flex-col"
                >
                  <a
                    href={mediaUrl(item.id)}
                    target="_blank"
                    rel="noreferrer"
                    className="relative aspect-square bg-stone-100 dark:bg-stone-900 block overflow-hidden"
                  >
                    {item.kind === 'video' ? (
                      <video
                        src={mediaUrl(item.id)}
                        muted
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={mediaUrl(item.id)}
                        alt={item.originalFilename}
                        loading="lazy"
                        className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                      />
                    )}
                    <span
                      className={`absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-semibold backdrop-blur-md ${
                        effectivePublic
                          ? 'bg-white/85 text-emerald-700'
                          : 'bg-stone-900/80 text-stone-200'
                      }`}
                    >
                      {effectivePublic ? 'Visible classe' : 'Privé'}
                    </span>
                  </a>
                  <div className="p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-stone-800 dark:text-stone-100 truncate">
                        {item.originalFilename}
                      </div>
                      <div className="text-[10px] text-stone-400">
                        {item.source === 'generation' ? 'Généré IA' : 'Importé'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void toggleItemVisibility(item)}
                        title={isPublic ? 'Masquer cette image à la classe' : 'Rendre visible à la classe'}
                        aria-label={isPublic ? 'Masquer à la classe' : 'Rendre visible'}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10"
                      >
                        {isPublic ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDelete(item)}
                        title="Supprimer"
                        aria-label="Supprimer ce média"
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-stone-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
