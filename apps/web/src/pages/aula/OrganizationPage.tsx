import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ChevronRight, Pencil, Plus, Trash2, Users } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import {
  addOrgMember,
  createClass,
  deleteOrganization,
  getOrganization,
  listClasses,
  listOrgMembers,
  removeOrgMember,
  renameOrganization,
  setOrgMemberRole,
  type OrgRole,
} from '../../api/education'
import { Members } from './Members'
import { Badge, Button, Card, Empty, ErrorNote, Field, Loading, Modal, ROLE_LABELS, SectionTitle, useAction, useLoad } from './ui'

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
  const create = useAction()
  const onCreateClass = async () => {
    let classId = ''
    const ok = await create.run(async () => {
      classId = (await createClass(id, className.trim(), classDesc.trim())).id
    })
    if (ok) navigate(`/apps/aula/espace/classes/${classId}`)
  }

  const [renameOpen, setRenameOpen] = useState(false)
  const [name, setName] = useState('')
  const rename = useAction()
  const onRename = async () => {
    if (await rename.run(async () => org.setData(await renameOrganization(id, name.trim())))) setRenameOpen(false)
  }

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
            {isManager && (
              <Button
                onClick={() => {
                  setName(o.name)
                  setRenameOpen(true)
                }}
              >
                <Pencil size={14} /> Renommer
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
        <p className="text-xs text-stone-500">Un code d’accès est créé automatiquement pour que vos élèves rejoignent la classe.</p>
      </Modal>

      <Modal
        title="Renommer l’établissement"
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        onSubmit={onRename}
        submitLabel="Enregistrer"
        pending={rename.pending}
        error={rename.error}
      >
        <Field label="Nom" value={name} onChange={setName} required maxLength={120} autoFocus />
      </Modal>
    </div>
  )
}
