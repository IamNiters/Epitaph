import { useState, type FormEvent } from 'react'
import { UserMinus, UserPlus } from 'lucide-react'
import type { Member } from '../../api/education'
import { Badge, Button, Card, ErrorNote, ROLE_LABELS, Select, formatDate, useAction } from './ui'

/** Member list shared by organizations and classes. */
export function Members<R extends string>({
  members,
  currentUserId,
  canManage,
  roles,
  onAdd,
  onChangeRole,
  onRemove,
  addHint,
}: {
  members: Member[]
  currentUserId: string
  canManage: boolean
  roles: R[]
  onAdd: (email: string, role: R) => Promise<unknown>
  onChangeRole?: (userId: string, role: R) => Promise<unknown>
  onRemove: (userId: string) => Promise<unknown>
  addHint: string
}) {
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<R>(roles[roles.length - 1])
  const add = useAction()
  const change = useAction()
  const options = roles.map((r) => ({ value: r, label: ROLE_LABELS[r] }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (await add.run(() => onAdd(email.trim(), role))) setEmail('')
  }

  const remove = (m: Member) => {
    const self = m.userId === currentUserId
    const ok = window.confirm(self ? 'Quitter ? Vous perdrez l’accès.' : `Retirer ${m.displayName} ?`)
    if (ok) void change.run(() => onRemove(m.userId))
  }

  return (
    <div className="flex flex-col gap-4">
      {canManage && (
        <Card className="p-4">
          <form onSubmit={submit} className="flex flex-col gap-3">
            <p className="text-sm text-stone-500 dark:text-stone-400">{addHint}</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="adresse@ecole.fr"
                aria-label="Adresse e-mail du compte à ajouter"
                required
                className="flex-1 min-w-0 rounded-xl border border-stone-300/80 dark:border-white/15 bg-white/80 dark:bg-white/5 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#E8CF6E]/70"
              />
              <div className="sm:w-44">
                <Select label="Rôle du compte ajouté" hideLabel value={role} onChange={setRole} options={options} />
              </div>
              <Button type="submit" variant="primary" pending={add.pending}>
                <UserPlus size={14} /> Ajouter
              </Button>
            </div>
            <ErrorNote message={add.error} />
          </form>
        </Card>
      )}
      <ErrorNote message={change.error} />
      <Card className="divide-y divide-stone-200/80 dark:divide-white/10">
        {members.map((m) => {
          const self = m.userId === currentUserId
          return (
            <div key={m.userId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="font-medium truncate">
                  {m.displayName} {self && <span className="text-xs text-stone-500">(vous)</span>}
                </p>
                <p className="text-xs text-stone-500 truncate">
                  {m.email} · depuis le {formatDate(m.joinedAt)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {canManage && onChangeRole && !self ? (
                  <div className="w-40">
                    <Select
                      label={`Rôle de ${m.displayName}`}
                      hideLabel
                      value={m.role as R}
                      onChange={(r) => void change.run(() => onChangeRole(m.userId, r))}
                      options={options}
                    />
                  </div>
                ) : (
                  <Badge tone={m.role === 'student' ? 'neutral' : 'accent'}>{ROLE_LABELS[m.role] ?? m.role}</Badge>
                )}
                {(canManage || self) && (
                  <Button variant="danger" onClick={() => remove(m)} title={self ? 'Quitter' : 'Retirer'}>
                    <UserMinus size={14} />
                    <span className="sr-only">{self ? 'Quitter' : `Retirer ${m.displayName}`}</span>
                  </Button>
                )}
              </div>
            </div>
          )
        })}
      </Card>
    </div>
  )
}
