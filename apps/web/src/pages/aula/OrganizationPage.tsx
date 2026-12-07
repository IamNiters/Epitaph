import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronRight, Pencil, Plus, Trash2, Users } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import {
  addOrgMember,
  assignClassStudent,
  createClass,
  deleteOrganization,
  getOrganization,
  listClasses,
  listOrgMembers,
  removeOrgMember,
  renameOrgMember,
  updateOrganization,
  setOrgMemberRole,
  type OrgRole,
} from '../../api/education'
import { Members } from './Members'
import { Badge, Button, Card, Empty, ErrorNote, Field, Loading, Modal, ROLE_LABELS, SectionTitle, VideoGenerationSetting, useAction, useLoad } from './ui'

const ORG_ROLES: OrgRole[] = ['owner', 'admin', 'teacher', 'student']

export function OrganizationPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const org = useLoad(() => getOrganization(id), [id])
  const classes = useLoad(() => listClasses(id), [id])
  const role = org.data?.myRole
  const isManager = role === 'owner' || role === 'admin'
  const canSeeMembers = role !== undefined && role !== 'student'
  const members = useLoad(() => (canSeeMembers ? listOrgMembers(id) : Promise.resolve([])), [id, canSeeMembers])

  const [classOpen, setClassOpen] = useState(false)
  const [className, setClassName] = useState('')
  const [classDesc, setClassDesc] = useState('')
  const [classCode, setClassCode] = useState('')
  const create = useAction()
  const onCreateClass = async () => {
    let classId = ''
    const ok = await create.run(async () => {
      classId = (await createClass(id, className.trim(), classDesc.trim(), classCode.trim() || undefined)).id
    })
    if (ok) navigate(`/apps/aula/espace/classes/${classId}`)
  }

  const [renameOpen, setRenameOpen] = useState(false)
  const [name, setName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [videoBlocked, setVideoBlocked] = useState(false)
  const rename = useAction()
  const onRename = async () => {
    if (!isManager && videoBlocked === org.data?.videoGenerationBlocked) {
      setRenameOpen(false)
      return
    }
    if (await rename.run(async () => org.setData(await updateOrganization(id, {
      ...(isManager ? { name: name.trim(), joinCode: joinCode.trim() || null } : {}),
      videoGenerationBlocked: videoBlocked === org.data?.videoGenerationBlocked ? undefined : videoBlocked,
    })))) setRenameOpen(false)
  }

  const [studentId, setStudentId] = useState('')
  const [targetClass, setTargetClass] = useState('')
  const [assignmentNotice, setAssignmentNotice] = useState('')
  const assign = useAction()
  const students = (members.data ?? []).filter((member) => member.role === 'student')
  const teachableClasses = (classes.data ?? []).filter((classroom) => classroom.myRole === 'teacher' && !classroom.archived)

  const remove = useAction()
  const onDelete = async () => {
    if (!window.confirm('Supprimer cet établissement, toutes ses classes, devoirs et rendus ? Cette action est définitive.')) return
    if (await remove.run(() => deleteOrganization(id))) navigate('/apps/aula/espace')
  }

  if (org.loading && !org.data) return <Loading />
  if (org.error || !org.data) return <ErrorNote message={org.error ?? 'Établissement introuvable.'} />
  const o = org.data

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Link to="/apps/aula/espace" className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 w-fit">
          <ArrowLeft size={14} /> Mon espace
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Établissement</p>
            <h1 className="text-3xl md:text-4xl font-semibold tracking-tighter">{o.name}</h1>
            <div className="mt-2 flex items-center gap-2 text-sm text-stone-500">
              <Badge tone="accent">{ROLE_LABELS[o.myRole]}</Badge>
              <span>
                {o.classCount} classe{o.classCount > 1 ? 's' : ''} · {o.memberCount} membre{o.memberCount > 1 ? 's' : ''}
              </span>
            </div>
          </div>
          <div className="flex gap-2">
            {(isManager || role === 'teacher') && (
              <Button
                onClick={() => {
                  setName(o.name)
                  setJoinCode(o.joinCode ?? '')
                  setVideoBlocked(o.videoGenerationBlocked)
                  setRenameOpen(true)
                }}
              >
                <Pencil size={14} /> Paramètres
              </Button>
            )}
            {role === 'owner' && (
              <Button variant="danger" onClick={onDelete} pending={remove.pending}>
                <Trash2 size={14} /> Supprimer
              </Button>
            )}
          </div>
        </div>
        <ErrorNote message={remove.error} />
      </div>

      {isManager && (
        <Card className="flex flex-col gap-2 p-4">
          <h2 className="font-semibold">Code d’inscription de l’établissement</h2>
          {o.joinCode ? <>
            <code className="w-fit rounded-lg bg-[#F5E5AD]/60 px-3 py-1 font-mono dark:bg-[#F5E5AD]/15">{o.joinCode}</code>
            <p className="text-sm text-stone-500">Communiquez ce code aux élèves. Ils pourront rejoindre l’établissement à l’inscription ou depuis Aula.</p>
          </> : <p className="text-sm text-stone-500">Ajoutez un code dans les paramètres pour activer les inscriptions.</p>}
        </Card>
      )}

      <section>
        <SectionTitle
          action={
            role !== 'student' && (
              <Button variant="primary" onClick={() => setClassOpen(true)}>
                <Plus size={14} /> Nouvelle classe
              </Button>
            )
          }
        >
          Classes
        </SectionTitle>
        {classes.loading && !classes.data ? (
          <Loading />
        ) : classes.error ? (
          <ErrorNote message={classes.error} />
        ) : (classes.data ?? []).length === 0 ? (
          <Empty>Aucune classe dans cet établissement pour l’instant.</Empty>
        ) : (
          <Card className="divide-y divide-stone-200/80 dark:divide-white/10">
            {(classes.data ?? []).map((c) => (
              <Link
                key={c.id}
                to={`/apps/aula/espace/classes/${c.id}`}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-stone-900/[0.03] dark:hover:bg-white/5 first:rounded-t-2xl last:rounded-b-2xl"
              >
                <div className="min-w-0">
                  <p className="font-medium truncate">{c.name}</p>
                  <p className="text-xs text-stone-500 inline-flex items-center gap-1">
                    <Users size={12} /> {c.studentCount} élève{c.studentCount > 1 ? 's' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {c.archived && <Badge>Archivée</Badge>}
                  <ChevronRight size={15} className="text-stone-400" />
                </div>
              </Link>
            ))}
          </Card>
        )}
      </section>

      {canSeeMembers && (
        <section>
          <SectionTitle>Membres</SectionTitle>
          {teachableClasses.length > 0 && students.length > 0 && (
            <Card className="mb-4 p-4">
              <form className="grid gap-3" onSubmit={(event) => {
                event.preventDefault()
                setAssignmentNotice('')
                void assign.run(async () => {
                  await assignClassStudent(targetClass, studentId)
                  await classes.reload()
                  setAssignmentNotice('Élève affecté à la classe.')
                })
              }}>
                <h3 className="font-semibold">Affecter un élève à une classe</h3>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-sm">Élève
                    <select className="rounded-xl border border-stone-300 bg-white p-2 dark:border-white/15 dark:bg-stone-900" value={studentId} onChange={(event) => setStudentId(event.target.value)} required>
                      <option value="">Sélectionner un élève</option>
                      {students.map((student) => <option key={student.userId} value={student.userId}>{student.displayName} · {student.email}</option>)}
                    </select>
                  </label>
                  <label className="grid gap-1 text-sm">Classe
                    <select className="rounded-xl border border-stone-300 bg-white p-2 dark:border-white/15 dark:bg-stone-900" value={targetClass} onChange={(event) => setTargetClass(event.target.value)} required>
                      <option value="">Sélectionner une classe</option>
                      {teachableClasses.map((classroom) => <option key={classroom.id} value={classroom.id}>{classroom.name}</option>)}
                    </select>
                  </label>
                </div>
                <div><Button type="submit" variant="primary" pending={assign.pending}>Affecter</Button></div>
                {assignmentNotice && <p role="status" className="text-sm">{assignmentNotice}</p>}
                <ErrorNote message={assign.error} />
              </form>
            </Card>
          )}
          {members.loading && !members.data ? (
            <Loading />
          ) : members.error ? (
            <ErrorNote message={members.error} />
          ) : (
            <Members
              members={members.data ?? []}
              currentUserId={user?.id ?? ''}
              canManage={isManager}
              roles={ORG_ROLES}
              addHint="Ajoutez un compte EPITAPH existant par son adresse e-mail. Les enseignant·es peuvent créer des classes ; l’administration gère les membres et toutes les classes."
              onAdd={async (email, r) => members.setData(await addOrgMember(id, email, r))}
              onChangeRole={async (userId, r) => members.setData(await setOrgMemberRole(id, userId, r))}
              onRename={async (userId, name) => members.setData(await renameOrgMember(id, userId, name))}
              onRemove={async (userId) => {
                await removeOrgMember(id, userId)
                if (userId === user?.id) navigate('/apps/aula/espace')
                else await Promise.all([members.reload(), org.reload()])
              }}
            />
          )}
        </section>
      )}

      <Modal
        title="Nouvelle classe"
        open={classOpen}
        onClose={() => setClassOpen(false)}
        onSubmit={onCreateClass}
        submitLabel="Créer la classe"
        pending={create.pending}
        error={create.error}
      >
        <Field label="Nom" value={className} onChange={setClassName} placeholder="B3 — Direction créative" required maxLength={120} autoFocus />
        <Field label="Description (facultatif)" value={classDesc} onChange={setClassDesc} multiline maxLength={2000} />
        <Field label="Code d’inscription des élèves (facultatif)" value={classCode} onChange={(value) => setClassCode(value.toUpperCase())} maxLength={32} placeholder="Ex. DESIGN-B3" />
        <p className="text-xs text-stone-500">De 8 à 32 caractères : lettres, chiffres et tirets. Un code est généré si le champ reste vide.</p>
      </Modal>

      <Modal
        title="Paramètres de l’établissement"
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        onSubmit={onRename}
        submitLabel="Enregistrer"
        pending={rename.pending}
        error={rename.error}
      >
        {isManager && <>
          <Field label="Nom" value={name} onChange={setName} required maxLength={120} autoFocus />
          <Field label="Code d’inscription des élèves" value={joinCode} onChange={(value) => setJoinCode(value.toUpperCase())} maxLength={32} />
          <p className="text-xs text-stone-500">Effacez le code pour désactiver les nouvelles adhésions par invitation.</p>
        </>}
        <VideoGenerationSetting blocked={videoBlocked} onChange={setVideoBlocked} />
      </Modal>
    </div>
  )
}
