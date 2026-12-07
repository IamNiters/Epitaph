import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Archive, ArchiveRestore, ArrowLeft, CalendarClock, Check, ChevronRight, Copy, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import {
  addClassMember,
  createAssignment,
  deleteClass,
  getClass,
  listAssignments,
  listClassMembers,
  regenerateJoinCode,
  removeClassMember,
  renameClassMember,
  updateClass,
  type Assignment,
  type ClassRole,
} from '../../api/education'
import { Members } from './Members'
import { ClassCourses } from './ClassCourses'
import {
  Badge,
  Button,
  Card,
  Empty,
  ErrorNote,
  Field,
  Loading,
  Modal,
  ROLE_LABELS,
  SectionTitle,
  VideoGenerationSetting,
  formatDateTime,
  fromLocalInput,
  useAction,
  useLoad,
} from './ui'

const CLASS_ROLES: ClassRole[] = ['teacher', 'student']

export function ClassPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const cls = useLoad(() => getClass(id), [id])
  const assignments = useLoad(() => listAssignments(id), [id])
  const members = useLoad(() => listClassMembers(id), [id])
  const [params, setParams] = useSearchParams()
  const view = params.get('vue')
  const tab = view === 'devoirs' || view === 'membres' ? view : 'cours'
  const teacher = cls.data?.myRole === 'teacher'

  const [copied, setCopied] = useState(false)
  const code = useAction()
  const copyCode = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard unavailable: the code stays visible to copy by hand
    }
  }
  const newCode = () => {
    if (window.confirm('Générer un nouveau code ? L’ancien ne permettra plus de rejoindre la classe.')) {
      void code.run(async () => cls.setData(await regenerateJoinCode(id)))
    }
  }

  const [editOpen, setEditOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [classCode, setClassCode] = useState('')
  const [videoBlocked, setVideoBlocked] = useState(false)
  const edit = useAction()
  const onEdit = async () => {
    if (await edit.run(async () => cls.setData(await updateClass(id, {
      name: name.trim(), description: description.trim(), joinCode: classCode.trim(),
      videoGenerationBlocked: videoBlocked === cls.data?.videoGenerationBlocked ? undefined : videoBlocked,
    })))) {
      setEditOpen(false)
    }
  }
  const manage = useAction()
  const toggleArchive = (archived: boolean) => void manage.run(async () => cls.setData(await updateClass(id, { archived })))
  const onDelete = async () => {
    if (!window.confirm('Supprimer la classe avec ses devoirs et ses rendus ? Cette action est définitive.')) return
    if (await manage.run(() => deleteClass(id))) navigate('/apps/aula/espace')
  }

  const [newOpen, setNewOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [instructions, setInstructions] = useState('')
  const [due, setDue] = useState('')
  const create = useAction()
  const onCreate = async () => {
    let created: Assignment | null = null
    const ok = await create.run(async () => {
      created = await createAssignment(id, { title: title.trim(), instructions: instructions.trim(), dueAt: fromLocalInput(due) })
    })
    if (ok && created) navigate(`/apps/aula/espace/devoirs/${(created as Assignment).id}`)
  }

  if (cls.loading && !cls.data) return <Loading />
  if (cls.error || !cls.data) return <ErrorNote message={cls.error ?? 'Classe introuvable.'} />
  const c = cls.data

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Link to="/apps/aula/espace" className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 w-fit">
          <ArrowLeft size={14} /> Mon espace
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <Link
              to={`/apps/aula/espace/organisations/${c.organizationId}`}
              className="text-xs font-semibold uppercase tracking-wide text-stone-500 hover:underline"
            >
              {c.organizationName}
            </Link>
            <h1 className="text-3xl md:text-4xl font-semibold tracking-tighter">{c.name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-stone-500">
              <Badge tone={teacher ? 'accent' : 'neutral'}>{ROLE_LABELS[c.myRole]}</Badge>
              {c.archived && <Badge tone="warn">Archivée</Badge>}
              <span>
                {c.studentCount} élève{c.studentCount > 1 ? 's' : ''}
              </span>
            </div>
            {c.description && <p className="mt-3 max-w-2xl whitespace-pre-wrap text-stone-600 dark:text-stone-400">{c.description}</p>}
          </div>
          {teacher && (
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  setName(c.name)
                  setDescription(c.description)
                  setClassCode(c.joinCode ?? '')
                  setVideoBlocked(c.videoGenerationBlocked)
                  setEditOpen(true)
                }}
              >
                <Pencil size={14} /> Paramètres
              </Button>
              <Button onClick={() => toggleArchive(!c.archived)} pending={manage.pending}>
                {c.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />} {c.archived ? 'Désarchiver' : 'Archiver'}
              </Button>
              <Button variant="danger" onClick={onDelete}>
                <Trash2 size={14} /> Supprimer
              </Button>
            </div>
          )}
        </div>
        <ErrorNote message={manage.error} />
      </div>

      {teacher && c.joinCode && (
        <Card className="p-4 flex flex-wrap items-center justify-between gap-4 border-[#E8CF6E]/60">
          <div>
            <p className="text-sm font-medium">Code d’accès de la classe</p>
            <p className="text-xs text-stone-500">
              {c.archived
                ? 'La classe est archivée : le code ne permet plus de la rejoindre.'
                : 'Les élèves peuvent saisir ce code à l’inscription ou depuis Aula. Il donne aussi accès à l’établissement.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <code className="rounded-xl bg-[#F5E5AD]/60 dark:bg-[#F5E5AD]/15 px-4 py-2 font-mono text-lg tracking-[0.3em]">{c.joinCode}</code>
            <Button variant="ghost" onClick={() => void copyCode(c.joinCode ?? '')} title="Copier le code">
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span className="sr-only">Copier le code</span>
            </Button>
            <Button variant="ghost" onClick={newCode} pending={code.pending} title="Nouveau code">
              <RefreshCw size={14} />
              <span className="sr-only">Générer un nouveau code</span>
            </Button>
          </div>
          <ErrorNote message={code.error} />
        </Card>
      )}

      <div role="tablist" aria-label="Sections de la classe" className="flex gap-1 border-b border-stone-200/80 dark:border-white/10">
        {(['cours', 'devoirs', 'membres'] as const).map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setParams(t === 'cours' ? {} : { vue: t })}
            className={`px-4 py-2 text-sm font-medium -mb-px border-b-2 ${
              tab === t ? 'border-stone-900 dark:border-[#F5E5AD] text-stone-900 dark:text-stone-100' : 'border-transparent text-stone-500 hover:text-stone-800 dark:hover:text-stone-200'
            }`}
          >
            {t === 'cours' ? 'Cours' : t === 'devoirs' ? `Devoirs${assignments.data ? ` (${assignments.data.length})` : ''}` : `Membres${members.data ? ` (${members.data.length})` : ''}`}
          </button>
        ))}
      </div>

      {tab === 'cours' ? <ClassCourses key={id} classId={id} teacher={teacher} /> : tab === 'devoirs' ? (
        <section>
          <SectionTitle
            action={
              teacher && (
                <Button variant="primary" onClick={() => setNewOpen(true)}>
                  <Plus size={14} /> Nouveau devoir
                </Button>
              )
            }
          >
            Devoirs
          </SectionTitle>
          {assignments.loading && !assignments.data ? (
            <Loading />
          ) : assignments.error ? (
            <ErrorNote message={assignments.error} />
          ) : (assignments.data ?? []).length === 0 ? (
            <Empty>{teacher ? 'Aucun devoir publié. Créez le premier.' : 'Aucun devoir pour l’instant.'}</Empty>
          ) : (
            <Card className="divide-y divide-stone-200/80 dark:divide-white/10">
              {(assignments.data ?? []).map((a) => (
                <AssignmentRow key={a.id} a={a} teacher={teacher} studentCount={c.studentCount} />
              ))}
            </Card>
          )}
        </section>
      ) : (
        <section>
          {members.loading && !members.data ? (
            <Loading />
          ) : members.error ? (
            <ErrorNote message={members.error} />
          ) : (
            <Members
              members={members.data ?? []}
              currentUserId={user?.id ?? ''}
              canManage={teacher}
              roles={CLASS_ROLES}
              addHint="Ajoutez un compte EPITAPH existant par son adresse e-mail, ou partagez le code d’accès."
              onAdd={async (email, r) => {
                members.setData(await addClassMember(id, email, r))
                await cls.reload()
              }}
              onRename={async (userId, name) => members.setData(await renameClassMember(id, userId, name))}
              onRemove={async (userId) => {
                await removeClassMember(id, userId)
                if (userId === user?.id) navigate('/apps/aula/espace')
                else await Promise.all([members.reload(), cls.reload()])
              }}
            />
          )}
        </section>
      )}

      <Modal title="Paramètres de la classe" open={editOpen} onClose={() => setEditOpen(false)} onSubmit={onEdit} submitLabel="Enregistrer" pending={edit.pending} error={edit.error}>
        <Field label="Nom" value={name} onChange={setName} required maxLength={120} autoFocus />
        <Field label="Description" value={description} onChange={setDescription} multiline maxLength={2000} />
        <Field label="Code d’inscription des élèves" value={classCode} onChange={(value) => setClassCode(value.toUpperCase())} required maxLength={32} />
        <VideoGenerationSetting blocked={videoBlocked} onChange={setVideoBlocked} />
      </Modal>

      <Modal title="Nouveau devoir" open={newOpen} onClose={() => setNewOpen(false)} onSubmit={onCreate} submitLabel="Publier" pending={create.pending} error={create.error}>
        <Field label="Titre" value={title} onChange={setTitle} placeholder="Affiche — campagne créative" required maxLength={200} autoFocus />
        <Field label="Consignes" value={instructions} onChange={setInstructions} multiline maxLength={10000} placeholder="Objectifs, livrables attendus, critères d’évaluation…" />
        <Field label="Échéance (facultatif)" type="datetime-local" value={due} onChange={setDue} />
      </Modal>
    </div>
  )
}

function AssignmentRow({ a, teacher, studentCount }: { a: Assignment; teacher: boolean; studentCount: number }) {
  const late = a.dueAt !== null && new Date(a.dueAt).getTime() < Date.now()
  let status
  if (teacher) {
    status = (
      <Badge tone={a.submissionCount > 0 ? 'accent' : 'neutral'}>
        {a.submissionCount}/{studentCount} rendu{a.submissionCount > 1 ? 's' : ''}
      </Badge>
    )
  } else if (a.mySubmittedAt) {
    status = <Badge tone="ok">Rendu</Badge>
  } else {
    status = <Badge tone={late ? 'warn' : 'neutral'}>{late ? 'En retard' : 'À rendre'}</Badge>
  }
  return (
    <Link
      to={`/apps/aula/espace/devoirs/${a.id}`}
      className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-stone-900/[0.03] dark:hover:bg-white/5 first:rounded-t-2xl last:rounded-b-2xl"
    >
      <div className="min-w-0">
        <p className="font-medium truncate">{a.title}</p>
        <p className="text-xs text-stone-500 inline-flex items-center gap-1">
          <CalendarClock size={12} /> {a.dueAt ? `À rendre le ${formatDateTime(a.dueAt)}` : 'Sans échéance'}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {status}
        <ChevronRight size={15} className="text-stone-400" />
      </div>
    </Link>
  )
}
