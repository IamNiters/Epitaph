import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, CalendarClock, ChevronDown, ChevronUp, ClipboardList, FileImage, Layers, Pencil, Send, Sparkles, Trash2, Undo2 } from 'lucide-react'
import {
  deleteAssignment,
  documentThumbnailUrl,
  getClass,
  listProjectDocuments,
  listSubmissions,
  reviewSubmission,
  submitAssignment,
  updateAssignment,
  withdrawSubmission,
  type Assignment,
  type Submission,
} from '../../api/education'
import { listMedia, listProjects, mediaUrl } from '../../api/studio'
import {
  Badge,
  Button,
  Card,
  Empty,
  ErrorNote,
  Field,
  Loading,
  Modal,
  SectionTitle,
  Select,
  formatDateTime,
  fromLocalInput,
  toLocalInput,
  useAction,
  useLoad,
} from './ui'

export function AssignmentPage({ assignment }: { assignment: ReturnType<typeof useLoad<Assignment | null>> }) {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const current = assignment.data?.id === id ? assignment.data : null
  const classId = current?.classId
  const cls = useLoad(() => (classId ? getClass(classId) : Promise.resolve(null)), [classId])
  const teacher = cls.data?.myRole === 'teacher'

  const [editOpen, setEditOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [instructions, setInstructions] = useState('')
  const [due, setDue] = useState('')
  const edit = useAction()
  const onEdit = async () => {
    const ok = await edit.run(async () =>
      assignment.setData(await updateAssignment(id, { title: title.trim(), instructions: instructions.trim(), dueAt: fromLocalInput(due) })),
    )
    if (ok) setEditOpen(false)
  }
  const remove = useAction()
  const onDelete = async () => {
    if (!window.confirm('Supprimer ce devoir et tous ses rendus ?')) return
    if (await remove.run(() => deleteAssignment(id))) navigate(`/apps/aula/espace/classes/${classId}`)
  }

  if (assignment.loading && !current) return <Loading />
  if (assignment.error || !current) return <ErrorNote message={assignment.error ?? 'Devoir introuvable.'} />
  const a = current
  const late = a.dueAt !== null && new Date(a.dueAt).getTime() < Date.now()

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Link
          to={`/apps/aula/espace/classes/${a.classId}?vue=devoirs`}
          className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 w-fit"
        >
          <ArrowLeft size={14} /> {cls.data?.name ?? 'Classe'}
        </Link>
        <div className="aula-highlight flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <span className="aula-label"><ClipboardList size={15} /> Devoir{cls.data ? ` · ${cls.data.name}` : ''}</span>
            <h1 className="mt-3 break-words text-2xl md:text-3xl font-semibold tracking-tight">{a.title}</h1>
            <p className={`mt-2 inline-flex items-center gap-1.5 text-sm ${late ? 'text-amber-700 dark:text-amber-300' : 'text-stone-500'}`}>
              <CalendarClock size={14} /> {a.dueAt ? `${late ? 'Échéance passée : ' : 'À rendre le '}${formatDateTime(a.dueAt)}` : 'Sans échéance'}
            </p>
          </div>
          {teacher && (
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  setTitle(a.title)
                  setInstructions(a.instructions)
                  setDue(toLocalInput(a.dueAt))
                  setEditOpen(true)
                }}
              >
                <Pencil size={14} /> Modifier
              </Button>
              <Button variant="danger" onClick={onDelete} pending={remove.pending}>
                <Trash2 size={14} /> Supprimer
              </Button>
            </div>
          )}
        </div>
        <ErrorNote message={remove.error} />
      </div>

      <Card className="p-5">
        <SectionTitle>Consignes</SectionTitle>
        {a.instructions ? (
          <p className="whitespace-pre-wrap leading-relaxed">{a.instructions}</p>
        ) : (
          <p className="text-sm text-stone-500">Aucune consigne détaillée.</p>
        )}
      </Card>

      {cls.loading && !cls.data ? <Loading /> : teacher ? <TeacherSubmissions assignment={a} /> : <StudentSubmission assignment={a} />}

      <Modal title="Modifier le devoir" open={editOpen} onClose={() => setEditOpen(false)} onSubmit={onEdit} submitLabel="Enregistrer" pending={edit.pending} error={edit.error}>
        <Field label="Titre" value={title} onChange={setTitle} required maxLength={200} autoFocus />
        <Field label="Consignes" value={instructions} onChange={setInstructions} multiline maxLength={10000} />
        <Field label="Échéance (vide : sans échéance)" type="datetime-local" value={due} onChange={setDue} />
      </Modal>
    </div>
  )
}

function StudentSubmission({ assignment }: { assignment: Assignment }) {
  const mine = useLoad(() => listSubmissions(assignment.id).then((s) => s[0] ?? null), [assignment.id])
  const projects = useLoad(() => listProjects(), [])
  const [projectId, setProjectId] = useState('')
  const [note, setNote] = useState('')
  const [editing, setEditing] = useState(false)
  const action = useAction()

  useEffect(() => {
    if (!projectId && projects.data?.length) setProjectId(mine.data?.projectId ?? projects.data[0].id)
  }, [projects.data, mine.data, projectId])

  const submit = async () => {
    const ok = await action.run(async () => mine.setData(await submitAssignment(assignment.id, projectId, note.trim())))
    if (ok) setEditing(false)
  }
  const withdraw = () => {
    if (window.confirm('Retirer votre rendu ? La correction éventuelle sera perdue.')) {
      void action.run(async () => {
        await withdrawSubmission(assignment.id)
        mine.setData(null)
      })
    }
  }

  if (mine.loading && mine.data === null && !mine.error) return <Loading />
  const s = mine.data
  const showForm = !s || editing

  return (
    <section className="flex flex-col gap-4">
      <SectionTitle>Mon rendu</SectionTitle>
      <ErrorNote message={mine.error} />
      {s && !editing && (
        <Card className="p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-semibold">{s.projectName}</p>
              <p className="text-xs text-stone-500">Rendu le {formatDateTime(s.submittedAt)}</p>
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  setProjectId(s.projectId)
                  setNote(s.note)
                  setEditing(true)
                }}
              >
                <Send size={14} /> Rendre une nouvelle version
              </Button>
              <Button variant="danger" onClick={withdraw} pending={action.pending}>
                <Undo2 size={14} /> Retirer
              </Button>
            </div>
          </div>
          {s.note && <p className="text-sm whitespace-pre-wrap text-stone-600 dark:text-stone-400">« {s.note} »</p>}
          <ProjectPreview projectId={s.projectId} />
          <div className="rounded-xl bg-[#F5E5AD]/35 dark:bg-[#F5E5AD]/10 border border-[#E8CF6E]/50 dark:border-[#F5E5AD]/20 p-4">
            {s.reviewedAt ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold">Correction</p>
                  {s.grade && <Badge tone="accent">{s.grade}</Badge>}
                  <span className="text-xs text-stone-500">le {formatDateTime(s.reviewedAt)}</span>
                </div>
                {s.feedback ? <p className="text-sm whitespace-pre-wrap">{s.feedback}</p> : <p className="text-sm text-stone-500">Pas de commentaire.</p>}
              </div>
            ) : (
              <p className="text-sm text-stone-600 dark:text-stone-400">En attente de correction.</p>
            )}
          </div>
        </Card>
      )}

      {showForm && (
        <Card className="p-5 flex flex-col gap-4">
          {projects.loading && !projects.data ? (
            <Loading />
          ) : (projects.data ?? []).length === 0 ? (
            <Empty>
              <p>Vous n’avez encore aucun projet à rendre.</p>
              <p className="mt-3 flex flex-wrap justify-center gap-2">
                <Link to="/apps/layer/studio" className="btn-secondary dark:text-stone-900 rounded-xl px-3 py-1.5 inline-flex items-center gap-1.5">
                  <Layers size={14} /> Créer dans Layer
                </Link>
                <Link to="/apps/graphlabs/studio" className="btn-secondary dark:text-stone-900 rounded-xl px-3 py-1.5 inline-flex items-center gap-1.5">
                  <Sparkles size={14} /> Créer dans GraphLabs
                </Link>
              </p>
            </Empty>
          ) : (
            <>
              <Select
                label="Projet à rendre"
                value={projectId}
                onChange={setProjectId}
                options={(projects.data ?? []).map((p) => ({ value: p.id, label: `${p.name} (${p.mediaCount} média${p.mediaCount > 1 ? 's' : ''})` }))}
              />
              <p className="text-xs text-stone-500 -mt-2">
                Votre enseignant·e pourra consulter ce projet (médias et aperçus des documents Layer), sans pouvoir le modifier.
              </p>
              <Field label="Message (facultatif)" value={note} onChange={setNote} multiline maxLength={2000} placeholder="Une précision sur votre travail…" />
              <ErrorNote message={action.error} />
              <div className="flex justify-end gap-2">
                {editing && (
                  <Button variant="ghost" onClick={() => setEditing(false)}>
                    Annuler
                  </Button>
                )}
                <Button variant="primary" onClick={() => void submit()} pending={action.pending} disabled={!projectId}>
                  <Send size={14} /> {s ? 'Remplacer mon rendu' : 'Rendre le devoir'}
                </Button>
              </div>
              {s && <p className="text-xs text-stone-500 text-right">Un nouveau rendu remplace le précédent et efface la correction.</p>}
            </>
          )}
        </Card>
      )}
    </section>
  )
}

function TeacherSubmissions({ assignment }: { assignment: Assignment }) {
  const subs = useLoad(() => listSubmissions(assignment.id), [assignment.id])
  const [open, setOpen] = useState<string | null>(null)

  return (
    <section>
      <SectionTitle>Rendus ({subs.data?.length ?? assignment.submissionCount})</SectionTitle>
      {subs.loading && !subs.data ? (
        <Loading />
      ) : subs.error ? (
        <ErrorNote message={subs.error} />
      ) : (subs.data ?? []).length === 0 ? (
        <Empty>Aucun rendu pour l’instant.</Empty>
      ) : (
        <Card className="divide-y divide-stone-200/80 dark:divide-white/10">
          {(subs.data ?? []).map((s) => (
            <div key={s.id}>
              <button
                type="button"
                onClick={() => setOpen(open === s.id ? null : s.id)}
                aria-expanded={open === s.id}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-stone-900/[0.03] dark:hover:bg-white/5"
              >
                <div className="min-w-0">
                  <p className="font-medium truncate">{s.studentName}</p>
                  <p className="text-xs text-stone-500 truncate">
                    {s.projectName} · {formatDateTime(s.submittedAt)}
                    {assignment.dueAt && new Date(s.submittedAt) > new Date(assignment.dueAt) && ' · en retard'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {s.reviewedAt ? <Badge tone="ok">{s.grade || 'Corrigé'}</Badge> : <Badge tone="warn">À corriger</Badge>}
                  {open === s.id ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
                </div>
              </button>
              {open === s.id && (
                <ReviewPanel
                  submission={s}
                  onSaved={(updated) => subs.setData((subs.data ?? []).map((x) => (x.id === updated.id ? updated : x)))}
                />
              )}
            </div>
          ))}
        </Card>
      )}
    </section>
  )
}

function ReviewPanel({ submission: s, onSaved }: { submission: Submission; onSaved: (s: Submission) => void }) {
  const [grade, setGrade] = useState(s.grade ?? '')
  const [feedback, setFeedback] = useState(s.feedback ?? '')
  const [saved, setSaved] = useState(false)
  const save = useAction()
  const onSave = async () => {
    setSaved(false)
    if (await save.run(async () => onSaved(await reviewSubmission(s.id, feedback.trim(), grade.trim())))) setSaved(true)
  }
  return (
    <div className="px-4 pb-5 pt-1 flex flex-col gap-4">
      {s.note && <p className="text-sm whitespace-pre-wrap text-stone-600 dark:text-stone-400">« {s.note} »</p>}
      <ProjectPreview projectId={s.projectId} />
      <div className="grid gap-3 md:grid-cols-[10rem_1fr]">
        <Field label="Note" value={grade} onChange={setGrade} maxLength={50} placeholder="16/20, A, Acquis…" />
        <Field label="Commentaire" value={feedback} onChange={setFeedback} multiline maxLength={10000} />
      </div>
      <ErrorNote message={save.error} />
      <div className="flex items-center justify-end gap-3">
        {saved && <span className="text-xs text-emerald-700 dark:text-emerald-300">Correction enregistrée, visible par l’élève.</span>}
        <Button variant="primary" onClick={() => void onSave()} pending={save.pending}>
          Enregistrer la correction
        </Button>
      </div>
    </div>
  )
}

/** Read-only gallery of a project's media and Layer document thumbnails. */
function ProjectPreview({ projectId }: { projectId: string }) {
  const data = useLoad(async () => {
    const [media, documents] = await Promise.all([listMedia(projectId), listProjectDocuments(projectId)])
    return { media, documents }
  }, [projectId])

  if (data.loading && !data.data) return <Loading label="Chargement du projet…" />
  if (data.error) return <ErrorNote message={data.error} />
  const { media, documents } = data.data ?? { media: [], documents: [] }
  if (media.length === 0 && documents.length === 0) {
    return <p className="text-sm text-stone-500">Ce projet ne contient encore ni média ni document.</p>
  }
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {documents.map((d) => (
        <figure key={d.id} className="rounded-xl overflow-hidden border border-stone-200 dark:border-white/10 bg-stone-100 dark:bg-white/5">
          {d.hasThumbnail ? (
            <img src={documentThumbnailUrl(d.id)} alt={d.name} loading="lazy" className="aspect-[4/3] w-full object-contain bg-[repeating-conic-gradient(#e7e5e4_0_25%,#fafaf9_0_50%)] bg-[length:16px_16px]" />
          ) : (
            <div className="aspect-[4/3] flex items-center justify-center text-stone-400">
              <FileImage size={22} />
            </div>
          )}
          <figcaption className="px-2.5 py-1.5 text-xs truncate flex items-center gap-1">
            <Layers size={11} /> {d.name} · {d.width}×{d.height}
          </figcaption>
        </figure>
      ))}
      {media.map((m) => (
        <a
          key={m.id}
          href={mediaUrl(m.id)}
          target="_blank"
          rel="noreferrer"
          className="rounded-xl overflow-hidden border border-stone-200 dark:border-white/10 bg-stone-100 dark:bg-white/5 block"
        >
          {m.kind === 'video' ? (
            <video src={mediaUrl(m.id)} muted preload="metadata" className="aspect-[4/3] w-full object-cover" />
          ) : (
            <img src={mediaUrl(m.id)} alt={m.originalFilename} loading="lazy" className="aspect-[4/3] w-full object-cover" />
          )}
          <span className="block px-2.5 py-1.5 text-xs truncate">{m.originalFilename}</span>
        </a>
      ))}
    </div>
  )
}
