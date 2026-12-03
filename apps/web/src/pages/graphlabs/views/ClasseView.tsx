import { useEffect, useState, type FormEvent } from 'react'
import {
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Loader2,
  Lock,
  MonitorPlay,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react'
import { joinClass, type Classroom } from '../../../api/education'
import { listClassGallery, mediaUrl, type ClassmateGallery, type Media } from '../../../api/studio'

interface ClasseViewProps {
  classes: Classroom[]
  currentUserId: string
  galleryPublic: boolean
  onToggleGalleryPublic: (next: boolean) => Promise<void>
  onClassesChange: (next: Classroom[]) => void
  /** Opens a supervised student's workspace (teachers, administrators). */
  onOpenWorkspace?: (userId: string) => void
}

export function ClasseView({
  classes,
  currentUserId,
  galleryPublic,
  onToggleGalleryPublic,
  onClassesChange,
  onOpenWorkspace,
}: ClasseViewProps) {
  const [selectedClassId, setSelectedClassId] = useState<string | null>(classes[0]?.id ?? null)
  const [galleries, setGalleries] = useState<ClassmateGallery[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null)
  const [joinCode, setJoinCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [privacyBusy, setPrivacyBusy] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [lightbox, setLightbox] = useState<Media | null>(null)

  useEffect(() => {
    if (!selectedClassId && classes.length > 0) {
      setSelectedClassId(classes[0].id)
    }
  }, [classes, selectedClassId])

  useEffect(() => {
    if (!selectedClassId) {
      setGalleries([])
      return
    }
    let active = true
    setLoading(true)
    listClassGallery(selectedClassId)
      .then((list) => {
        if (!active) return
        setGalleries(list)
        if (!selectedMemberId || !list.some((m) => m.userId === selectedMemberId)) {
          const firstPublic =
            list.find((m) => m.userId !== currentUserId && (m.galleryPublic || m.supervised)) ?? list[0]
          setSelectedMemberId(firstPublic?.userId ?? null)
        }
      })
      .catch((err) => {
        if (active) setFeedback(err instanceof Error ? err.message : 'Impossible de charger la classe.')
      })
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClassId, galleryPublic])

  async function handleJoin(e: FormEvent) {
    e.preventDefault()
    if (!joinCode.trim() || joining) return
    setJoining(true)
    setFeedback(null)
    try {
      const joined = await joinClass(joinCode.trim())
      const merged = classes.some((c) => c.id === joined.id) ? classes : [joined, ...classes]
      onClassesChange(merged)
      setSelectedClassId(joined.id)
      setJoinCode('')
      setFeedback(`Classe « ${joined.name} » rejointe.`)
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Code de classe invalide.')
    } finally {
      setJoining(false)
    }
  }

  async function handlePrivacyToggle() {
    setPrivacyBusy(true)
    setFeedback(null)
    try {
      await onToggleGalleryPublic(!galleryPublic)
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.')
    } finally {
      setPrivacyBusy(false)
    }
  }

  const selectedMember = galleries.find((g) => g.userId === selectedMemberId) ?? null
  const activeClass = classes.find((c) => c.id === selectedClassId) ?? null

  return (
    <div className="flex-1 overflow-y-auto p-5 md:p-8">
      <div className="max-w-6xl mx-auto flex flex-col gap-6">
        {/* Header + Global Gallery Privacy Control */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#7456F1] dark:text-[#C8B5F5] mb-1.5">
              <Users size={13} /> Espace Classe
            </div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Camarades &amp; galeries partagées
            </h1>
            <p className="text-xs md:text-sm text-stone-500 dark:text-stone-400 mt-1">
              Découvrez les créations publiques de votre classe et contrôlez la visibilité de votre galerie.
            </p>
          </div>

          {/* Global Privacy Switch */}
          <div className="mat-surface rounded-2xl p-3.5 border border-stone-200/80 dark:border-white/10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  galleryPublic
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-stone-200/80 dark:bg-white/10 text-stone-600 dark:text-stone-300'
                }`}
              >
                {galleryPublic ? <Eye size={16} /> : <EyeOff size={16} />}
              </span>
              <div>
                <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                  {galleryPublic ? 'Ma galerie est visible par la classe' : 'Ma galerie est en privé'}
                </div>
                <div className="text-[11px] text-stone-400">
                  Vos enseignants voient toujours vos projets, workflows et médias.
                </div>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={galleryPublic}
              disabled={privacyBusy}
              onClick={handlePrivacyToggle}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors shrink-0 ${
                galleryPublic
                  ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900'
                  : 'bg-[#C8B5F5]/40 dark:bg-[#C8B5F5]/20 text-stone-900 dark:text-white border border-[#C8B5F5]/70'
              }`}
            >
              {privacyBusy ? '…' : galleryPublic ? 'Passer en privé' : 'Rendre publique'}
            </button>
          </div>
        </div>

        {/* Class tabs + Join by code */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {classes.map((cls) => (
              <button
                key={cls.id}
                type="button"
                onClick={() => setSelectedClassId(cls.id)}
                className={`px-4 py-2 rounded-full text-xs font-medium border transition-colors ${
                  cls.id === selectedClassId
                    ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 border-transparent'
                    : 'bg-white/80 dark:bg-white/[0.04] text-stone-700 dark:text-stone-300 border-stone-200/80 dark:border-white/10 hover:border-[#C8B5F5]'
                }`}
              >
                {cls.name} · {cls.studentCount}
              </button>
            ))}
          </div>

          <form onSubmit={handleJoin} className="flex items-center gap-2">
            <div className="relative">
              <KeyRound size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="Code classe (ex: B1-2026)"
                className="pl-8 pr-3 py-2 rounded-full border border-stone-200/80 dark:border-white/10 bg-white/85 dark:bg-white/[0.05] text-xs text-stone-900 dark:text-stone-100 outline-none focus:border-[#C8B5F5] w-48"
              />
            </div>
            <button
              type="submit"
              disabled={joining || !joinCode.trim()}
              className="btn-secondary px-4 py-2 rounded-full text-xs font-medium disabled:opacity-45"
            >
              {joining ? '…' : 'Rejoindre'}
            </button>
          </form>
        </div>

        {feedback && (
          <div className="rounded-xl px-4 py-2.5 text-xs bg-[#C8B5F5]/20 border border-[#C8B5F5]/50 text-stone-800 dark:text-stone-100">
            {feedback}
          </div>
        )}

        {classes.length === 0 ? (
          <div className="mat-surface rounded-3xl p-10 text-center border border-stone-200/80 dark:border-white/10">
            <GraduationCap size={28} className="mx-auto text-stone-400 mb-3" />
            <h2 className="text-base font-semibold text-stone-900 dark:text-stone-100 mb-1">
              Vous n&apos;avez pas encore rejoint de classe
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 max-w-md mx-auto">
              Saisissez le code fourni par votre enseignant ci-dessus pour accéder aux galeries de vos camarades, aux rendus et au Battle Prompt.
            </p>
          </div>
        ) : loading ? (
          <div className="py-16 flex items-center justify-center text-sm text-stone-500">
            <Loader2 size={16} className="animate-spin mr-2" /> Chargement des camarades…
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Classmates roster */}
            <div className="lg:col-span-4 mat-surface rounded-2xl p-4 border border-stone-200/80 dark:border-white/10 flex flex-col gap-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-xs font-bold uppercase tracking-widest text-stone-400">
                  Membres · {galleries.length}
                </h2>
                {activeClass?.joinCode && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#C8B5F5]/25 text-stone-800 dark:text-[#ece6ff]">
                    Code : {activeClass.joinCode}
                  </span>
                )}
              </div>
              <ul className="flex flex-col gap-1.5">
                {galleries.map((member) => {
                  const isMe = member.userId === currentUserId
                  const selected = member.userId === selectedMemberId
                  return (
                    <li key={member.userId}>
                      <button
                        type="button"
                        onClick={() => setSelectedMemberId(member.userId)}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all ${
                          selected
                            ? 'bg-white dark:bg-white/10 border border-[#C8B5F5]/80 shadow-sm'
                            : 'hover:bg-stone-100/80 dark:hover:bg-white/[0.05] border border-transparent'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-8 h-8 rounded-xl bg-[#C8B5F5]/30 dark:bg-[#C8B5F5]/20 flex items-center justify-center text-xs font-bold text-stone-900 dark:text-white shrink-0">
                            {member.displayName.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                              {member.displayName} {isMe && <span className="text-stone-400">(Vous)</span>}
                            </div>
                            <div className="text-[10px] text-stone-400">
                              {member.role === 'teacher' ? 'Enseignant' : 'Étudiant'}
                            </div>
                          </div>
                        </div>
                        {member.galleryPublic || member.supervised ? (
                          <span
                            className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full shrink-0 ${
                              member.galleryPublic
                                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                : 'bg-stone-200/70 dark:bg-white/10 text-stone-600 dark:text-stone-300'
                            }`}
                            title={member.galleryPublic ? undefined : 'Galerie privée, visible par vous en tant qu’enseignant'}
                          >
                            {!member.galleryPublic && <Lock size={10} />}
                            {member.media.length} média{member.media.length > 1 ? 's' : ''}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-stone-200/70 dark:bg-white/10 text-stone-500 dark:text-stone-400 shrink-0">
                            <Lock size={10} /> Privée
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>

            {/* Selected Classmate Gallery */}
            <div className="lg:col-span-8 mat-surface rounded-2xl p-5 border border-stone-200/80 dark:border-white/10 flex flex-col gap-4">
              {selectedMember ? (
                <>
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-stone-200/70 dark:border-white/[0.08]">
                    <div>
                      <h2 className="text-base font-semibold text-stone-900 dark:text-stone-50">
                        Galerie de {selectedMember.displayName}
                      </h2>
                      <p className="text-xs text-stone-400">
                        {selectedMember.supervised
                          ? `${selectedMember.media.length} création(s)${
                              selectedMember.galleryPublic ? '' : ' · galerie privée, visible par vous en tant qu’enseignant'
                            }`
                          : selectedMember.galleryPublic
                            ? `${selectedMember.media.length} création(s) partagée(s) avec la classe`
                            : 'Cet utilisateur a choisi de garder sa galerie privée.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                    {onOpenWorkspace && selectedMember.supervised && selectedMember.userId !== currentUserId && (
                      <button
                        type="button"
                        onClick={() => onOpenWorkspace(selectedMember.userId)}
                        className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-medium"
                      >
                        <MonitorPlay size={13} /> Ouvrir son espace
                      </button>
                    )}
                    {selectedMember.galleryPublic ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300">
                        <ShieldCheck size={13} /> Galerie publique
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-medium px-3 py-1 rounded-full bg-stone-100 dark:bg-white/10 text-stone-500 dark:text-stone-400">
                        <Lock size={13} /> Galerie privée
                      </span>
                    )}
                    </div>
                  </div>

                  {!selectedMember.galleryPublic && !selectedMember.supervised ? (
                    <div className="py-16 text-center flex flex-col items-center gap-2 text-stone-400">
                      <Lock size={26} />
                      <p className="text-sm font-medium text-stone-600 dark:text-stone-300">
                        Galerie privée
                      </p>
                      <p className="text-xs max-w-sm">
                        Les créations de {selectedMember.displayName} ne sont pas affichées aux camarades.
                      </p>
                    </div>
                  ) : selectedMember.media.length === 0 ? (
                    <div className="py-16 text-center text-xs text-stone-400">
                      Aucune création publique dans cette galerie pour le moment.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {selectedMember.media.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setLightbox(item)}
                          className="group relative aspect-square rounded-2xl overflow-hidden border border-stone-200/80 dark:border-white/10 bg-stone-100 dark:bg-stone-900 text-left"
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
                              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          )}
                          {item.isPublic === false && (
                            <span className="absolute top-2 left-2 inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-black/60 text-white">
                              <Lock size={10} /> Privé
                            </span>
                          )}
                          <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/70 via-black/25 to-transparent text-white opacity-0 group-hover:opacity-100 transition-opacity">
                            <div className="text-[11px] font-medium truncate">{item.originalFilename}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <div className="py-16 text-center text-xs text-stone-400">
                  Sélectionnez un camarade pour explorer sa galerie.
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-3xl w-full rounded-3xl overflow-hidden bg-white dark:bg-[#17171d] border border-white/15 shadow-2xl"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-stone-200 dark:border-white/10">
              <span className="text-xs font-semibold text-stone-800 dark:text-stone-100 truncate">
                {lightbox.originalFilename}
              </span>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label="Fermer"
                className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-stone-100 dark:hover:bg-white/10"
              >
                <X size={15} />
              </button>
            </div>
            <div className="bg-stone-950 flex items-center justify-center max-h-[75vh]">
              {lightbox.kind === 'video' ? (
                <video src={mediaUrl(lightbox.id)} controls className="max-h-[75vh] w-auto" />
              ) : (
                <img
                  src={mediaUrl(lightbox.id)}
                  alt={lightbox.originalFilename}
                  className="max-h-[75vh] w-auto object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
