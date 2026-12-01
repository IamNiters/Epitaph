import { useEffect, useState, type FormEvent } from 'react'
import {
  Award,
  CheckCircle2,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  Send,
  Sparkles,
  Swords,
  ThumbsUp,
  Trophy,
  Users,
} from 'lucide-react'
import { listClassMembers, type Classroom, type Member } from '../../../api/education'
import {
  createBattle,
  listClassBattles,
  mediaUrl,
  submitBattleEntry,
  updateBattleStatus,
  voteBattle,
  type BattleMode,
  type BattleView,
  type Media,
} from '../../../api/studio'

interface BattlePromptViewProps {
  classes: Classroom[]
  currentUserId: string
  myMedia: Media[]
  onGoToClasse: () => void
  onBattlesCountChange?: (count: number) => void
}

const STATUS_META = {
  open: { label: 'Participations ouvertes', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  voting: { label: 'Vote de la classe', cls: 'bg-[#C8B5F5]/35 text-[#5b3ec9] dark:text-[#dfd5ff]' },
  finished: { label: 'Manche terminée', cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
} as const

export function BattlePromptView({
  classes,
  currentUserId,
  myMedia,
  onGoToClasse,
  onBattlesCountChange,
}: BattlePromptViewProps) {
  const [selectedClassId, setSelectedClassId] = useState<string | null>(classes[0]?.id ?? null)
  const [battles, setBattles] = useState<BattleView[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [selectedBattleId, setSelectedBattleId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Creation form
  const [createOpen, setCreateOpen] = useState(false)
  const [createMode, setCreateMode] = useState<BattleMode>('guess_prompt')
  const [createTitle, setCreateTitle] = useState('')
  const [createBrief, setCreateBrief] = useState('')
  const [challengerA, setChallengerA] = useState('')
  const [challengerB, setChallengerB] = useState('')
  const [creating, setCreating] = useState(false)

  // Entry submission
  const [promptInput, setPromptInput] = useState('')
  const [selectedMediaId, setSelectedMediaId] = useState<string>('')
  const [submitting, setSubmitting] = useState(false)
  const [votingId, setVotingId] = useState<string | null>(null)

  useEffect(() => {
    if (!selectedClassId && classes.length > 0) setSelectedClassId(classes[0].id)
  }, [classes, selectedClassId])

  useEffect(() => {
    if (!selectedClassId) {
      setBattles([])
      setMembers([])
      return
    }
    let active = true
    setLoading(true)
    setError(null)
    Promise.all([listClassBattles(selectedClassId), listClassMembers(selectedClassId)])
      .then(([list, roster]) => {
        if (!active) return
        setBattles(list)
        setMembers(roster)
        onBattlesCountChange?.(list.filter((b) => b.status !== 'finished').length)
        setSelectedBattleId((cur) => (cur && list.some((b) => b.id === cur) ? cur : list[0]?.id ?? null))
      })
      .catch((err) => active && setError(err instanceof Error ? err.message : 'Chargement impossible.'))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClassId])

  const activeBattle = battles.find((b) => b.id === selectedBattleId) ?? null
  const imageMedia = myMedia.filter((m) => m.kind === 'image')

  function replaceBattle(updated: BattleView) {
    setBattles((list) => {
      const next = list.map((b) => (b.id === updated.id ? updated : b))
      onBattlesCountChange?.(next.filter((b) => b.status !== 'finished').length)
      return next
    })
  }

  async function handleCreate(e: FormEvent) {
    e.preventDefault()
    if (!selectedClassId || creating) return
    setCreating(true)
    setError(null)
    try {
      const created = await createBattle(selectedClassId, {
        mode: createMode,
        title: createTitle.trim() || undefined,
        brief: createMode === 'brief_vote' ? createBrief.trim() || undefined : undefined,
        challengerAId: createMode === 'guess_prompt' && challengerA ? challengerA : null,
        challengerBId: createMode === 'guess_prompt' && challengerB ? challengerB : null,
      })
      setBattles((list) => {
        const next = [created, ...list]
        onBattlesCountChange?.(next.filter((b) => b.status !== 'finished').length)
        return next
      })
      setSelectedBattleId(created.id)
      setCreateTitle('')
      setCreateBrief('')
      setChallengerA('')
      setChallengerB('')
      setCreateOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de créer la manche.')
    } finally {
      setCreating(false)
    }
  }

  async function handleSubmitEntry(e: FormEvent) {
    e.preventDefault()
    if (!activeBattle || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const updated = await submitBattleEntry(activeBattle.id, {
        prompt: promptInput.trim() || undefined,
        mediaId: selectedMediaId || null,
      })
      replaceBattle(updated)
      setPromptInput('')
      setSelectedMediaId('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Soumission impossible.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleVote(entryId: string) {
    if (!activeBattle || votingId) return
    setVotingId(entryId)
    setError(null)
    try {
      const updated = await voteBattle(activeBattle.id, entryId)
      replaceBattle(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vote impossible.')
    } finally {
      setVotingId(null)
    }
  }

  async function handleAdvanceStatus(nextStatus: 'voting' | 'finished') {
    if (!activeBattle) return
    setError(null)
    try {
      const updated = await updateBattleStatus(activeBattle.id, nextStatus)
      replaceBattle(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Changement de phase impossible.')
    }
  }

  const winner =
    activeBattle && activeBattle.status === 'finished' && activeBattle.entries.length > 0
      ? [...activeBattle.entries].sort((a, b) => {
          if (b.voteCount !== a.voteCount) return b.voteCount - a.voteCount
          return (b.aiScore ?? 0) - (a.aiScore ?? 0)
        })[0]
      : null

  return (
    <div className="flex-1 overflow-y-auto p-5 md:p-8">
      <div className="max-w-6xl mx-auto flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#7456F1] dark:text-[#C8B5F5] mb-1.5">
              <Swords size={13} /> Battle Prompt
            </div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Duels créatifs &amp; votes de classe
            </h1>
            <p className="text-xs md:text-sm text-stone-500 dark:text-stone-400 mt-1">
              Tout membre de la classe peut lancer un Duel Image Mystère (score IA + vote classe) ou un Défi Brief.
            </p>
          </div>
          {classes.length > 0 && (
            <button
              type="button"
              onClick={() => setCreateOpen((v) => !v)}
              className="btn-primary px-5 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-2 self-start"
            >
              <Plus size={14} /> Nouvelle Battle
            </button>
          )}
        </div>

        {/* Class tabs */}
        <div className="flex flex-wrap gap-2">
          {classes.map((cls) => (
            <button
              key={cls.id}
              type="button"
              onClick={() => setSelectedClassId(cls.id)}
              className={`px-4 py-2 rounded-full text-xs font-medium border transition-colors ${
                cls.id === selectedClassId
                  ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900 border-transparent'
                  : 'bg-white/80 dark:bg-white/[0.04] text-stone-700 dark:text-stone-300 border-stone-200/80 dark:border-white/10'
              }`}
            >
              {cls.name}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-xl px-4 py-2.5 text-xs bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        {/* New Battle Modal/Form */}
        {createOpen && (
          <form
            onSubmit={handleCreate}
            className="mat-surface rounded-2xl p-5 border border-[#C8B5F5]/75 flex flex-col gap-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                Lancer une nouvelle manche
              </h2>
              <div className="flex gap-1.5 bg-stone-100 dark:bg-white/[0.05] p-1 rounded-full">
                <button
                  type="button"
                  onClick={() => setCreateMode('guess_prompt')}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    createMode === 'guess_prompt'
                      ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  Mode 1 · Duel Image Mystère
                </button>
                <button
                  type="button"
                  onClick={() => setCreateMode('brief_vote')}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                    createMode === 'brief_vote'
                      ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900'
                      : 'text-stone-500 dark:text-stone-400'
                  }`}
                >
                  Mode 2 · Défi Brief + Vote
                </button>
              </div>
            </div>

            <p className="text-xs text-stone-500 dark:text-stone-400">
              {createMode === 'guess_prompt'
                ? 'Une image aléatoire est tirée : deux étudiants écrivent le prompt le plus proche. Si un modèle de langage est configuré, il donne un score indicatif ; la classe vote ensuite pour le gagnant.'
                : 'Un petit brief créatif est proposé (aléatoire ou personnalisé) : les participants déposent une image et la classe vote.'}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <input
                value={createTitle}
                onChange={(e) => setCreateTitle(e.target.value)}
                placeholder="Titre (optionnel — généré automatiquement si vide)"
                maxLength={120}
                className="rounded-xl border border-stone-200 dark:border-white/10 bg-white/85 dark:bg-white/[0.05] px-3 py-2 text-xs text-stone-900 dark:text-stone-100 outline-none focus:border-[#C8B5F5]"
              />
              {createMode === 'guess_prompt' && (
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={challengerA}
                    onChange={(e) => setChallengerA(e.target.value)}
                    aria-label="Participant 1"
                    className="rounded-xl border border-stone-200 dark:border-white/10 bg-white/85 dark:bg-white/[0.05] px-2.5 py-2 text-xs text-stone-900 dark:text-stone-100"
                  >
                    <option value="">Duel ouvert (Joueur 1)</option>
                    {members.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.displayName}
                      </option>
                    ))}
                  </select>
                  <select
                    value={challengerB}
                    onChange={(e) => setChallengerB(e.target.value)}
                    aria-label="Participant 2"
                    className="rounded-xl border border-stone-200 dark:border-white/10 bg-white/85 dark:bg-white/[0.05] px-2.5 py-2 text-xs text-stone-900 dark:text-stone-100"
                  >
                    <option value="">Duel ouvert (Joueur 2)</option>
                    {members.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.displayName}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {createMode === 'brief_vote' && (
              <textarea
                rows={3}
                value={createBrief}
                onChange={(e) => setCreateBrief(e.target.value)}
                placeholder="Brief créatif personnalisé (laissez vide pour tirer un brief créatif aléatoire)…"
                className="rounded-xl border border-stone-200 dark:border-white/10 bg-white/85 dark:bg-white/[0.05] px-3 py-2 text-xs text-stone-900 dark:text-stone-100 outline-none focus:border-[#C8B5F5]"
              />
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="btn-secondary px-4 py-2 rounded-full text-xs font-medium"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={creating}
                className="btn-primary px-5 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Swords size={13} /> {creating ? 'Lancement…' : 'Lancer la manche'}
              </button>
            </div>
          </form>
        )}

        {classes.length === 0 ? (
          <div className="mat-surface rounded-3xl p-10 text-center border border-stone-200/80 dark:border-white/10 flex flex-col items-center gap-3">
            <Users size={28} className="text-stone-400" />
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Rejoignez une classe pour lancer et participer aux Battle Prompts.
            </p>
            <button
              type="button"
              onClick={onGoToClasse}
              className="btn-primary px-5 py-2 rounded-full text-xs font-medium"
            >
              Rejoindre une classe
            </button>
          </div>
        ) : loading ? (
          <div className="py-16 flex items-center justify-center text-sm text-stone-500">
            <Loader2 size={16} className="animate-spin mr-2" /> Chargement des manches…
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Battles list */}
            <div className="lg:col-span-4 flex flex-col gap-2.5">
              {battles.length === 0 ? (
                <div className="mat-surface rounded-2xl p-6 text-center border border-stone-200/80 dark:border-white/10 text-xs text-stone-400">
                  Aucune Battle Prompt en cours dans cette classe. Cliquez sur « Nouvelle Battle » pour démarrer !
                </div>
              ) : (
                battles.map((b) => {
                  const meta = STATUS_META[b.status as keyof typeof STATUS_META] ?? STATUS_META.open
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBattleId(b.id)}
                      className={`text-left mat-surface rounded-2xl p-4 border transition-all flex flex-col gap-2 ${
                        b.id === selectedBattleId
                          ? 'border-[#C8B5F5] shadow-md'
                          : 'border-stone-200/80 dark:border-white/10 hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                          {b.mode === 'guess_prompt' ? 'Mode 1 · Duel' : 'Mode 2 · Brief'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${meta.cls}`}>
                          {meta.label}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        {b.title}
                      </div>
                      <div className="text-[11px] text-stone-400">
                        {b.entries.length} participation(s) · {b.totalVotes} vote(s)
                      </div>
                    </button>
                  )
                })
              )}
            </div>

            {/* Active Battle Stage */}
            <div className="lg:col-span-8 mat-surface rounded-2xl p-5 md:p-6 border border-stone-200/80 dark:border-white/10 flex flex-col gap-5">
              {!activeBattle ? (
                <div className="py-16 text-center text-xs text-stone-400">
                  Sélectionnez une manche à gauche ou lancez-en une nouvelle.
                </div>
              ) : (
                <>
                  {/* Stage Header + Phase Controls */}
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-stone-200/70 dark:border-white/[0.08]">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#C8B5F5]/30 text-[#5b3ec9] dark:text-[#dfd5ff]">
                          {activeBattle.mode === 'guess_prompt'
                            ? 'Mode 1 · Duel Image Mystère'
                            : 'Mode 2 · Défi Brief + Vote Classe'}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                            (STATUS_META[activeBattle.status as keyof typeof STATUS_META] ?? STATUS_META.open).cls
                          }`}
                        >
                          {(STATUS_META[activeBattle.status as keyof typeof STATUS_META] ?? STATUS_META.open).label}
                        </span>
                      </div>
                      <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-50">
                        {activeBattle.title}
                      </h2>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        Lancé par {activeBattle.creatorName}
                        {activeBattle.challengerAName && activeBattle.challengerBName
                          ? ` · Duel ${activeBattle.challengerAName} vs ${activeBattle.challengerBName}`
                          : ''}
                      </p>
                    </div>

                    <div className="flex gap-2">
                      {activeBattle.status === 'open' && activeBattle.entries.length >= 1 && (
                        <button
                          type="button"
                          onClick={() => void handleAdvanceStatus('voting')}
                          className="btn-secondary px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          <Eye size={13} /> Ouvrir le vote
                        </button>
                      )}
                      {activeBattle.status !== 'finished' && activeBattle.entries.length >= 1 && (
                        <button
                          type="button"
                          onClick={() => void handleAdvanceStatus('finished')}
                          className="btn-primary px-3.5 py-1.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          <Trophy size={13} /> Clôturer
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Winner Podium */}
                  {winner && (
                    <div className="rounded-2xl p-4 bg-gradient-to-r from-[#C8B5F5]/25 via-[#F5E5AD]/25 to-[#B9DFC5]/25 border border-[#C8B5F5]/60 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <span className="w-10 h-10 rounded-xl bg-white dark:bg-white/10 flex items-center justify-center text-amber-500 shadow-sm">
                          <Trophy size={20} />
                        </span>
                        <div>
                          <div className="text-[10px] font-bold uppercase tracking-widest text-stone-500 dark:text-stone-300">
                            Vainqueur de la manche
                          </div>
                          <div className="text-sm font-semibold text-stone-900 dark:text-white">
                            {winner.userName} · {winner.voteCount} vote(s)
                            {winner.aiScore !== null ? ` · Score IA ${winner.aiScore}/100` : ''}
                          </div>
                        </div>
                      </div>
                      <Award size={20} className="text-[#7456F1] dark:text-[#C8B5F5] shrink-0" />
                    </div>
                  )}

                  {/* Mode 1: Target Image + Revealed Secret Prompt */}
                  {activeBattle.mode === 'guess_prompt' && activeBattle.targetImageUrl && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center rounded-2xl p-4 bg-stone-50/90 dark:bg-white/[0.03] border border-stone-200/75 dark:border-white/10">
                      <div className="sm:col-span-5 aspect-[4/3] rounded-xl overflow-hidden border border-stone-200 dark:border-white/10 bg-stone-900">
                        <img
                          src={activeBattle.targetImageUrl}
                          alt="Image mystère à reproduire"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="sm:col-span-7 flex flex-col gap-2">
                        <div className="text-[10px] font-bold uppercase tracking-widest text-[#7456F1] dark:text-[#C8B5F5]">
                          Image mystère générée aléatoirement
                        </div>
                        <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                          Observez le sujet, les matières, la lumière et le cadrage, puis rédigez le prompt le plus fidèle possible.
                        </p>
                        {activeBattle.targetPrompt ? (
                          <div className="mt-1 rounded-xl p-3 bg-white dark:bg-white/[0.06] border border-[#C8B5F5]/60">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-1">
                              Prompt d&apos;origine révélé
                            </div>
                            <p className="text-xs font-medium text-stone-800 dark:text-stone-100">
                              « {activeBattle.targetPrompt} »
                            </p>
                          </div>
                        ) : (
                          <div className="text-[11px] text-stone-400 italic">
                            Le prompt secret sera révélé dès l&apos;ouverture du vote de la classe.
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Mode 2: Creative Brief */}
                  {activeBattle.mode === 'brief_vote' && activeBattle.brief && (
                    <div className="rounded-2xl p-4 bg-[#C8B5F5]/14 dark:bg-[#C8B5F5]/10 border border-[#C8B5F5]/55 flex items-start gap-3">
                      <FileText size={18} className="text-[#7456F1] dark:text-[#C8B5F5] shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-widest text-[#5b3ec9] dark:text-[#dfd5ff] mb-1">
                          Brief créatif de la manche
                        </div>
                        <p className="text-xs md:text-sm text-stone-800 dark:text-stone-100 leading-relaxed">
                          {activeBattle.brief}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Submission Form (when open) */}
                  {activeBattle.status === 'open' && (
                    <form
                      onSubmit={handleSubmitEntry}
                      className="rounded-2xl p-4 bg-white/80 dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 flex flex-col gap-3"
                    >
                      <h3 className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                        {activeBattle.mode === 'guess_prompt'
                          ? 'Proposer votre prompt'
                          : 'Déposer votre création pour le vote'}
                      </h3>

                      <textarea
                        rows={3}
                        value={promptInput}
                        onChange={(e) => setPromptInput(e.target.value)}
                        placeholder={
                          activeBattle.mode === 'guess_prompt'
                            ? 'Décrivez précisément l’image mystère (sujet, style, éclairage, couleurs, cadrage)…'
                            : 'Décrivez le prompt ou l’intention derrière votre image…'
                        }
                        className="rounded-xl border border-stone-200 dark:border-white/10 bg-stone-50/90 dark:bg-white/[0.04] px-3 py-2 text-xs text-stone-900 dark:text-stone-100 outline-none focus:border-[#C8B5F5]"
                      />

                      {activeBattle.mode === 'brief_vote' && (
                        <div className="flex flex-col gap-2">
                          <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 inline-flex items-center gap-1.5">
                            <ImageIcon size={12} /> Choisir une image de votre Galerie
                          </span>
                          {imageMedia.length === 0 ? (
                            <p className="text-[11px] text-stone-400">
                              Importez ou générez une image dans AI Studio / Galerie pour l&apos;attacher à ce brief.
                            </p>
                          ) : (
                            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                              {imageMedia.slice(0, 12).map((m) => (
                                <button
                                  key={m.id}
                                  type="button"
                                  onClick={() => setSelectedMediaId(m.id)}
                                  className={`relative aspect-square rounded-xl overflow-hidden border-2 transition-all ${
                                    selectedMediaId === m.id
                                      ? 'border-[#7456F1] ring-2 ring-[#C8B5F5]/60'
                                      : 'border-transparent opacity-80 hover:opacity-100'
                                  }`}
                                >
                                  <img
                                    src={mediaUrl(m.id)}
                                    alt={m.originalFilename}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={
                          submitting ||
                          (activeBattle.mode === 'guess_prompt'
                            ? !promptInput.trim()
                            : !promptInput.trim() && !selectedMediaId)
                        }
                        className="btn-primary px-5 py-2 rounded-full text-xs font-medium self-start inline-flex items-center gap-1.5 disabled:opacity-45"
                      >
                        <Send size={13} /> {submitting ? 'Envoi…' : 'Valider ma participation'}
                      </button>
                    </form>
                  )}

                  {/* Entries + AI Indicative Score + Class Voting */}
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-widest text-stone-400">
                        Participations ({activeBattle.entries.length}) · {activeBattle.totalVotes} vote(s)
                      </h3>
                    </div>

                    {activeBattle.entries.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-stone-200 dark:border-white/10 p-6 text-center text-xs text-stone-400">
                        En attente des premières participations de la classe…
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                        {activeBattle.entries.map((entry) => {
                          const isMine = entry.userId === currentUserId
                          const voted = activeBattle.myVoteEntryId === entry.id
                          const imgSrc = entry.mediaId ? mediaUrl(entry.mediaId) : entry.imageUrl
                          const pct =
                            activeBattle.totalVotes > 0
                              ? Math.round((entry.voteCount / activeBattle.totalVotes) * 100)
                              : 0

                          return (
                            <article
                              key={entry.id}
                              className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 ${
                                voted
                                  ? 'bg-[#C8B5F5]/16 dark:bg-[#C8B5F5]/12 border-[#C8B5F5]'
                                  : 'bg-stone-50/90 dark:bg-white/[0.03] border-stone-200/80 dark:border-white/10'
                              }`}
                            >
                              <div className="flex flex-col gap-2.5">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                                    {entry.userName} {isMine && <span className="text-stone-400">(Vous)</span>}
                                  </span>
                                  {entry.aiScore !== null && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C8B5F5]/35 text-[#5b3ec9] dark:text-[#dfd5ff]">
                                      <Sparkles size={10} /> Score IA : {entry.aiScore}/100
                                    </span>
                                  )}
                                </div>

                                {imgSrc && (
                                  <div className="aspect-[4/3] rounded-xl overflow-hidden border border-stone-200 dark:border-white/10 bg-stone-900">
                                    <img
                                      src={imgSrc}
                                      alt={`Création de ${entry.userName}`}
                                      className="w-full h-full object-cover"
                                    />
                                  </div>
                                )}

                                {entry.prompt && (
                                  <p className="text-xs text-stone-700 dark:text-stone-200 leading-relaxed bg-white/80 dark:bg-white/[0.04] rounded-xl p-2.5 border border-stone-200/60 dark:border-white/[0.06]">
                                    « {entry.prompt} »
                                  </p>
                                )}

                                {entry.aiFeedback && (
                                  <p className="text-[11px] text-stone-500 dark:text-stone-400">
                                    {entry.aiFeedback}
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-col gap-2 pt-2 border-t border-stone-200/60 dark:border-white/[0.08]">
                                <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                                  <span>
                                    {entry.voteCount} vote{entry.voteCount > 1 ? 's' : ''} ({pct} %)
                                  </span>
                                  {activeBattle.status !== 'finished' && !isMine && (
                                    <button
                                      type="button"
                                      disabled={votingId === entry.id}
                                      onClick={() => void handleVote(entry.id)}
                                      className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                                        voted
                                          ? 'bg-stone-900 dark:bg-white text-white dark:text-stone-900'
                                          : 'bg-white dark:bg-white/10 text-stone-800 dark:text-stone-100 border border-stone-200 dark:border-white/15 hover:border-[#C8B5F5]'
                                      }`}
                                    >
                                      {voted ? <CheckCircle2 size={12} /> : <ThumbsUp size={12} />}
                                      {voted ? 'Voté' : 'Voter'}
                                    </button>
                                  )}
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-stone-200/80 dark:bg-white/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#8b6ee8] dark:bg-[#C8B5F5] transition-all duration-300"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            </article>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
