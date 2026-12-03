import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Archive, Building2, ChevronRight, GraduationCap, KeyRound, Plus, Users } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { createOrganization, joinClass, joinOrganization, type Classroom, type Organization } from '../../api/education'
import { Badge, Button, Card, Empty, ErrorNote, Field, Loading, Modal, ROLE_LABELS, SectionTitle, useAction, useLoad } from './ui'

export function HomePage({ classes, orgs }: { classes: ReturnType<typeof useLoad<Classroom[]>>; orgs: ReturnType<typeof useLoad<Organization[]>> }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [showArchived, setShowArchived] = useState(false)

  const [code, setCode] = useState('')
  const [kind, setKind] = useState<'class' | 'organization'>('class')
  const join = useAction()
  const onJoin = async (e: FormEvent) => {
    e.preventDefault()
    await join.run(async () => {
      if (kind === 'class') {
        const classroom = await joinClass(code.trim())
        navigate(`/apps/aula/espace/classes/${classroom.id}`)
      } else {
        const organization = await joinOrganization(code.trim())
        navigate(`/apps/aula/espace/organisations/${organization.id}`)
      }
    })
  }

  const [orgOpen, setOrgOpen] = useState(false)
  const [orgName, setOrgName] = useState('')
  const [orgCode, setOrgCode] = useState('')
  const createOrg = useAction()
  const onCreateOrg = async () => {
    let id = ''
    const ok = await createOrg.run(async () => {
      id = (await createOrganization(orgName.trim(), orgCode.trim() || undefined)).id
    })
    if (ok) navigate(`/apps/aula/espace/organisations/${id}`)
  }

  const all = classes.data ?? []
  const visible = all.filter((c) => showArchived || !c.archived)
  const archivedCount = all.filter((c) => c.archived).length
  // Students join classes; creating an organization is for teachers and staff
  // (the API allows any account, the hint only declutters the student view).
  const canCreateOrg = user?.role !== 'student'
  const teaching = all.some((c) => c.myRole === 'teacher') || (orgs.data ?? []).some((o) => o.myRole !== 'student')

  return (
    <div className="flex flex-col gap-10">
      <section className="aula-highlight flex flex-col gap-2">
        <span className="aula-label"><GraduationCap size={15} /> Tableau de bord</span>
        <h1 className="text-3xl md:text-4xl font-semibold tracking-tighter">Bonjour {user?.displayName}</h1>
        <p className="text-stone-600 dark:text-stone-400 max-w-2xl">
          {teaching
            ? 'Retrouvez vos classes, publiez vos cours et suivez les devoirs de vos élèves.'
            : 'Retrouvez vos classes, reprenez vos cours et consultez vos devoirs.'}
        </p>
      </section>

      <div className={`grid gap-4 ${canCreateOrg ? 'md:grid-cols-2' : ''}`}>
        <Card className="p-5">
          <form onSubmit={onJoin} className="flex flex-col gap-3">
            <div className="flex items-center gap-2 font-semibold">
              <KeyRound size={16} /> Rejoindre avec un code Aula
            </div>
            <p className="text-sm text-stone-500 dark:text-stone-400">Saisissez le code communiqué par votre enseignant·e.</p>
            <label className="flex flex-col gap-1 text-sm">
              Type d’invitation
              <select className="rounded-xl border border-stone-300 bg-white px-3 py-2 dark:border-white/15 dark:bg-stone-900" value={kind} onChange={(e) => setKind(e.target.value === 'organization' ? 'organization' : 'class')}>
                <option value="class">Classe</option>
                <option value="organization">Établissement</option>
              </select>
            </label>
            <div className="flex gap-2">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="Ex. 7KQ2MP9X"
                aria-label="Code d’inscription Aula"
                maxLength={32}
                required
                className="flex-1 min-w-0 rounded-xl border border-stone-300/80 dark:border-white/15 bg-white/80 dark:bg-white/5 px-3 py-2 text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-[#E8CF6E]/70"
              />
              <Button type="submit" variant="primary" pending={join.pending}>
                Rejoindre
              </Button>
            </div>
            <ErrorNote message={join.error} />
          </form>
        </Card>
        {canCreateOrg && (
          <Card className="p-5 flex flex-col gap-3">
            <div className="flex items-center gap-2 font-semibold">
              <Building2 size={16} /> Créer un établissement
            </div>
            <p className="text-sm text-stone-500 dark:text-stone-400">
              École, département ou atelier : l’établissement regroupe vos enseignant·es et vos classes. Vous en serez propriétaire.
            </p>
            <div>
              <Button onClick={() => setOrgOpen(true)}>
                <Plus size={14} /> Nouvel établissement
              </Button>
            </div>
          </Card>
        )}
      </div>

      <section id="classes" className="scroll-mt-24">
        <SectionTitle
          action={
            archivedCount > 0 && (
              <Button variant="ghost" onClick={() => setShowArchived((v) => !v)}>
                <Archive size={14} /> {showArchived ? 'Masquer les archives' : `Archives (${archivedCount})`}
              </Button>
            )
          }
        >
          Mes classes
        </SectionTitle>
        {classes.loading && !classes.data ? (
          <Loading />
        ) : classes.error ? (
          <ErrorNote message={classes.error} />
        ) : visible.length === 0 ? (
          <Empty>Aucune classe pour l’instant. Rejoignez-en une avec un code, ou créez-la depuis un établissement.</Empty>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((c) => (
              <Link key={c.id} to={`/apps/aula/espace/classes/${c.id}`} className="group">
                <Card className="p-4 h-full flex flex-col gap-3 transition-transform group-hover:-translate-y-0.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-semibold tracking-tight truncate">{c.name}</h3>
                      <p className="text-xs text-stone-500 truncate">{c.organizationName}</p>
                    </div>
                    <Badge tone={c.myRole === 'teacher' ? 'accent' : 'neutral'}>{ROLE_LABELS[c.myRole]}</Badge>
                  </div>
                  {c.description && <p className="text-sm text-stone-600 dark:text-stone-400 line-clamp-2">{c.description}</p>}
                  <div className="mt-auto flex items-center justify-between text-xs text-stone-500">
                    <span className="inline-flex items-center gap-1">
                      <Users size={13} /> {c.studentCount} élève{c.studentCount > 1 ? 's' : ''}
                    </span>
                    {c.archived ? <Badge>Archivée</Badge> : <ChevronRight size={15} />}
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section id="etablissements" className="scroll-mt-24">
        <SectionTitle>Mes établissements</SectionTitle>
        {orgs.loading && !orgs.data ? (
          <Loading />
        ) : orgs.error ? (
          <ErrorNote message={orgs.error} />
        ) : (orgs.data ?? []).length === 0 ? (
          <Empty>Vous ne faites partie d’aucun établissement.</Empty>
        ) : (
          <Card className="divide-y divide-stone-200/80 dark:divide-white/10">
            {(orgs.data ?? []).map((o) => (
              <Link
                key={o.id}
                to={`/apps/aula/espace/organisations/${o.id}`}
                className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-stone-900/[0.03] dark:hover:bg-white/5 first:rounded-t-2xl last:rounded-b-2xl"
              >
                <div className="min-w-0">
                  <p className="font-medium truncate">{o.name}</p>
                  <p className="text-xs text-stone-500">
                    {o.classCount} classe{o.classCount > 1 ? 's' : ''} · {o.memberCount} membre{o.memberCount > 1 ? 's' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={o.myRole === 'student' ? 'neutral' : 'accent'}>{ROLE_LABELS[o.myRole]}</Badge>
                  <ChevronRight size={15} className="text-stone-400" />
                </div>
              </Link>
            ))}
          </Card>
        )}
      </section>

      <Modal
        title="Nouvel établissement"
        open={orgOpen}
        onClose={() => setOrgOpen(false)}
        onSubmit={onCreateOrg}
        submitLabel="Créer"
        pending={createOrg.pending}
        error={createOrg.error}
      >
        <Field label="Nom" value={orgName} onChange={setOrgName} placeholder="École de design de Lyon" required maxLength={120} autoFocus />
        <Field label="Code d’inscription des élèves (facultatif)" value={orgCode} onChange={(value) => setOrgCode(value.toUpperCase())} maxLength={32} placeholder="Ex. ECOLE-LYON" />
        <p className="text-xs text-stone-500">De 8 à 32 caractères : lettres, chiffres et tirets. Un code est généré si le champ reste vide.</p>
      </Modal>
    </div>
  )
}
