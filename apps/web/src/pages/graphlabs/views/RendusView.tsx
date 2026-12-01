import { useEffect, useState, type FormEvent } from 'react'
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Plus,
  Send,
} from 'lucide-react'
import {
  createAssignment,
  listAssignments,
  listSubmissions,
  reviewSubmission,
  submitAssignment,
  type Assignment,
  type Classroom,
  type Submission,
} from '../../../api/education'
import type { Project } from '../../../api/studio'

interface RendusViewProps {
  classes: Classroom[]
  projects: Project[]
  onGoToClasse: () => void
}

export function RendusView({ classes, projects, onGoToClasse }: RendusViewProps) {
  const [selectedClassId, setSelectedClassId] = useState<string | null>(classes[0]?.id ?? null)
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null)
  const [submissions, setSubmissions] = useState<Submission[]>([])
  const [loading, setLoading] = useState(false)
  const [projectChoice, setProjectChoice] = useState<string>(projects[0]?.id ?? '')
  const [note, setNote] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newInstructions, setNewInstructions] = useState('')
  const [feedback, setFeedback] = useState<string | null>(null)
  const [grades, setGrades] = useState<Record<string, { grade: string; feedback: string }>>({})

  const activeClass = classes.find((c) => c.id === selectedClassId) ?? null
  const activeAssignment = assignments.find((a) => a.id === selectedAssignmentId) ?? null
  const isTeacher = activeClass?.myRole === 'teacher'

  useEffect(() => {
    if (!selectedClassId && classes.length > 0) setSelectedClassId(classes[0].id)
  }, [classes, selectedClassId])

  useEffect(() => {
    if (!projectChoice && projects.length > 0) setProjectChoice(projects[0].id)
  }, [projects, projectChoice])

  useEffect(() => {
    if (!selectedClassId) {
      setAssignments([])
      return
    }
    let active = true
    setLoading(true)
    listAssignments(selectedClassId)
      .then((list) => {
        if (!active) return
        setAssignments(list)
        setSelectedAssignmentId((cur) => (cur && list.some((a) => a.id === cur) ? cur : list[0]?.id ?? null))
      })
      .catch((err) => active && setFeedback(err instanceof Error ? err.message : 'Erreur de chargement.'))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [selectedClassId])

  useEffect(() => {
    if (!selectedAssignmentId) {
      setSubmissions([])
      return
    }
    let active = true
    listSubmissions(selectedAssignmentId)
      .then((list) => {
        if (!active) return
        setSubmissions(list)
        const nextGrades: Record<string, { grade: string; feedback: string }> = {}
        for (const s of list) {
          nextGrades[s.id] = { grade: s.grade ?? '', feedback: s.feedback ?? '' }
        }
        setGrades(nextGrades)
      })
      .catch(() => active && setSubmissions([]))
    return () => {
      active = false
    }
  }, [selectedAssignmentId])

  async function handleSubmitWork(e: FormEvent) {
    e.preventDefault()
    if (!activeAssignment || !projectChoice || submitting) return
    setSubmitting(true)
    setFeedback(null)
    try {
      const sub = await submitAssignment(activeAssignment.id, projectChoice, note.trim())
      setSubmissions((list) => [sub, ...list.filter((x) => x.id !== sub.id)])
      setAssignments((list) =>
        list.map((a) => (a.id === activeAssignment.id ? { ...a, mySubmittedAt: sub.submittedAt } : a)),
      )
      setNote('')
      setFeedback('Rendu enregistré avec succès.')
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Impossible de déposer le rendu.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCreateAssignment(e: FormEvent) {
    e.preventDefault()
    if (!selectedClassId || !newTitle.trim()) return
    setFeedback(null)
    try {
      const created = await createAssignment(selectedClassId, {
        title: newTitle.trim(),
        instructions: newInstructions.trim(),
        dueAt: null,
      })
      setAssignments((list) => [created, ...list])
      setSelectedAssignmentId(created.id)
      setNewTitle('')
      setNewInstructions('')
      setCreating(false)
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Création impossible.')
    }
  }

  async function handleReview(submissionId: string) {
    const entry = grades[submissionId]
    if (!entry) return
    setFeedback(null)
    try {
      const updated = await reviewSubmission(submissionId, entry.feedback, entry.grade)
      setSubmissions((list) => list.map((s) => (s.id === submissionId ? updated : s)))
      setFeedback('Évaluation enregistrée.')
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Échec de la notation.')
    }
  }

  return (
    <div className="flex-1 overflow-y-auto p-5 md:p-8">
      <div className="max-w-6xl mx-auto flex flex-col gap-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#7456F1] dark:text-[#C8B5F5] mb-1.5">
              <Send size={13} /> Rendus de classe
            </div>
            <h1 className="text-2xl md:text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Devoirs &amp; évaluations
            </h1>
            <p className="text-xs md:text-sm text-stone-500 dark:text-stone-400 mt-1">
              Déposez vos dossiers GraphLabs sur les rendus de votre classe. L&apos;enseignant y accède même si votre galerie est privée.
            </p>
          </div>
          {isTeacher && (
            <button
              type="button"
              onClick={() => setCreating((v) => !v)}
              className="btn-primary px-4 py-2 rounded-full text-xs font-medium inline-flex items-center gap-1.5 self-start"
            >
              <Plus size={14} /> Nouveau rendu
            </button>
          )}
        </div>

        {/* Class selector */}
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

        {feedback && (
          <div className="rounded-xl px-4 py-2.5 text-xs bg-[#C8B5F5]/20 border border-[#C8B5F5]/50 text-stone-800 dark:text-stone-100">
            {feedback}
          </div>
        )}

        {creating && isTeacher && (
          <form
            onSubmit={handleCreateAssignment}
            className="mat-surface rounded-2xl p-5 border border-[#C8B5F5]/60 flex flex-col gap-3"
          >
            <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
              Créer un devoir pour {activeClass?.name}
            </h2>
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Titre du rendu (ex : Série visuelle IA — Campagne produit)"
              required
              className="rounded-xl border border-stone-200 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] px-3 py-2 text-xs text-stone-900 dark:text-stone-100 outline-none focus:border-[#C8B5F5]"
            />
            <textarea
              rows={3}
              value={newInstructions}
              onChange={(e) => setNewInstructions(e.target.value)}
              placeholder="Consignes, format attendu et critères d'évaluation…"
              className="rounded-xl border border-stone-200 dark:border-white/10 bg-white/80 dark:bg-white/[0.04] px-3 py-2 text-xs text-stone-900 dark:text-stone-100 outline-none focus:border-[#C8B5F5]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="btn-secondary px-4 py-2 rounded-full text-xs font-medium"
              >
                Annuler
              </button>
              <button type="submit" className="btn-primary px-5 py-2 rounded-full text-xs font-medium">
                Publier le rendu
              </button>
            </div>
          </form>
        )}

        {classes.length === 0 ? (
          <div className="mat-surface rounded-3xl p-10 text-center border border-stone-200/80 dark:border-white/10 flex flex-col items-center gap-3">
            <ClipboardCheck size={28} className="text-stone-400" />
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Rejoignez d&apos;abord une classe pour consulter vos rendus.
            </p>
            <button
              type="button"
              onClick={onGoToClasse}
              className="btn-primary px-5 py-2 rounded-full text-xs font-medium"
            >
              Aller dans Classe
            </button>
          </div>
        ) : loading ? (
          <div className="py-16 flex items-center justify-center text-sm text-stone-500">
            <Loader2 size={16} className="animate-spin mr-2" /> Chargement des rendus…
          </div>
        ) : assignments.length === 0 ? (
          <div className="mat-surface rounded-3xl p-10 text-center border border-stone-200/80 dark:border-white/10 text-xs text-stone-400">
            Aucun rendu publié dans cette classe pour le moment.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 flex flex-col gap-2">
              {assignments.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setSelectedAssignmentId(a.id)}
                  className={`text-left mat-surface rounded-2xl p-4 border transition-all ${
                    a.id === selectedAssignmentId
                      ? 'border-[#C8B5F5] shadow-md'
                      : 'border-stone-200/80 dark:border-white/10 hover:border-stone-300 dark:hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                      {a.title}
                    </span>
                    {a.mySubmittedAt && (
                      <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-[11px] text-stone-400">
                    <span>{a.submissionCount} dépôt(s)</span>
                    {a.dueAt && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={11} /> {new Date(a.dueAt).toLocaleDateString('fr-FR')}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>

            <div className="lg:col-span-8 mat-surface rounded-2xl p-5 border border-stone-200/80 dark:border-white/10 flex flex-col gap-5">
              {activeAssignment && (
                <>
                  <div className="pb-4 border-b border-stone-200/70 dark:border-white/[0.08]">
                    <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-50">
                      {activeAssignment.title}
                    </h2>
                    <p className="text-xs text-stone-600 dark:text-stone-300 mt-2 leading-relaxed whitespace-pre-wrap">
                      {activeAssignment.instructions || 'Aucune consigne supplémentaire.'}
                    </p>
                  </div>

                  {!isTeacher && (
                    <form onSubmit={handleSubmitWork} className="flex flex-col gap-3">
                      <h3 className="text-xs font-bold uppercase tracking-widest text-stone-400">
                        Déposer un dossier GraphLabs
                      </h3>
                      <select
                        value={projectChoice}
                        onChange={(e) => setProjectChoice(e.target.value)}
                        className="rounded-xl border border-stone-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.05] px-3 py-2.5 text-xs text-stone-900 dark:text-stone-100 outline-none focus:border-[#C8B5F5]"
                      >
                        {projects.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.mediaCount} média{p.mediaCount > 1 ? 's' : ''})
                          </option>
                        ))}
                      </select>
                      <textarea
                        rows={3}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="Note d'intention, choix de prompts ou remarque pour l'enseignant…"
                        className="rounded-xl border border-stone-200/80 dark:border-white/10 bg-white/80 dark:bg-white/[0.05] px-3 py-2 text-xs text-stone-900 dark:text-stone-100 outline-none focus:border-[#C8B5F5]"
                      />
                      <button
                        type="submit"
                        disabled={submitting || !projectChoice}
                        className="btn-primary px-5 py-2.5 rounded-full text-xs font-medium self-start inline-flex items-center gap-2 disabled:opacity-45"
                      >
                        <Send size={13} /> {activeAssignment.mySubmittedAt ? 'Mettre à jour mon rendu' : 'Envoyer mon rendu'}
                      </button>
                    </form>
                  )}

                  {submissions.length > 0 && (
                    <div className="flex flex-col gap-3">
                      <h3 className="text-xs font-bold uppercase tracking-widest text-stone-400">
                        {isTeacher ? `Dépôts des étudiants (${submissions.length})` : 'Mon dépôt'}
                      </h3>
                      {submissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="rounded-xl p-4 bg-stone-50/90 dark:bg-white/[0.04] border border-stone-200/75 dark:border-white/10 flex flex-col gap-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                              {sub.studentName} · <span className="text-[#7456F1] dark:text-[#C8B5F5]">{sub.projectName}</span>
                            </span>
                            {sub.grade && (
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                Note : {sub.grade}
                              </span>
                            )}
                          </div>
                          {sub.note && (
                            <p className="text-xs text-stone-600 dark:text-stone-300">{sub.note}</p>
                          )}
                          {sub.feedback && !isTeacher && (
                            <div className="text-xs text-stone-500 dark:text-stone-400 pt-1 border-t border-stone-200/60 dark:border-white/10">
                              Retour enseignant : {sub.feedback}
                            </div>
                          )}
                          {isTeacher && (
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2">
                              <input
                                value={grades[sub.id]?.grade ?? ''}
                                onChange={(e) =>
                                  setGrades((g) => ({
                                    ...g,
                                    [sub.id]: { grade: e.target.value, feedback: g[sub.id]?.feedback ?? '' },
                                  }))
                                }
                                placeholder="Note (ex : 17/20)"
                                className="sm:col-span-3 rounded-lg border border-stone-200 dark:border-white/10 bg-white dark:bg-white/[0.05] px-2.5 py-1.5 text-xs"
                              />
                              <input
                                value={grades[sub.id]?.feedback ?? ''}
                                onChange={(e) =>
                                  setGrades((g) => ({
                                    ...g,
                                    [sub.id]: { grade: g[sub.id]?.grade ?? '', feedback: e.target.value },
                                  }))
                                }
                                placeholder="Commentaire pédagogique…"
                                className="sm:col-span-7 rounded-lg border border-stone-200 dark:border-white/10 bg-white dark:bg-white/[0.05] px-2.5 py-1.5 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => void handleReview(sub.id)}
                                className="sm:col-span-2 rounded-lg bg-stone-900 dark:bg-white text-white dark:text-stone-900 text-xs font-semibold py-1.5"
                              >
                                Valider
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
