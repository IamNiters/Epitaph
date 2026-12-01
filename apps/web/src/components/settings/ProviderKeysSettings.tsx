// "Clés API & budgets": personal KIE key, keys of the classes and
// organizations the user manages, and per-member monthly budgets.
// Reusable from any app's settings (GraphLabs, Mon espace…).

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Building2, ChevronDown, ChevronUp, ExternalLink, KeyRound, Loader2, Trash2, Users, Wallet } from 'lucide-react'
import {
  deleteKey,
  fetchBalance,
  fetchKey,
  fetchMemberUsage,
  fetchSources,
  formatCredits,
  saveKey,
  setMemberLimit,
  type BillingScope,
  type MemberUsage,
  type PaymentSource,
  type ProviderKey,
} from '../../api/billing'
import { listClasses, listOrganizations } from '../../api/education'

const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Une erreur est survenue.')

/** "" → null (no cap); otherwise a number of credits. */
const parseLimit = (v: string): number | null => {
  const t = v.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) && n >= 0 ? n : NaN
}

const input =
  'w-full rounded-xl border border-stone-300/80 dark:border-white/15 bg-white/80 dark:bg-white/5 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#C8B5F5]/70'

const SCOPE_LABEL: Record<BillingScope, string> = {
  user: 'Ma clé',
  class: 'Classe',
  organization: 'Établissement',
}

export function ProviderKeysSettings() {
  const [managed, setManaged] = useState<{ scope: BillingScope; id: string; name: string; detail: string }[] | null>(null)
  const [sources, setSources] = useState<PaymentSource[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const loadSources = useCallback(() => {
    fetchSources()
      .then(setSources)
      .catch((e) => setError(errorText(e)))
  }, [])

  useEffect(() => {
    loadSources()
    Promise.all([listClasses(), listOrganizations()])
      .then(([classes, orgs]) =>
        setManaged([
          ...orgs
            .filter((o) => o.myRole === 'owner' || o.myRole === 'admin')
            .map((o) => ({ scope: 'organization' as const, id: o.id, name: o.name, detail: `${o.memberCount} membres` })),
          ...classes
            .filter((c) => c.myRole === 'teacher' && !c.archived)
            .map((c) => ({ scope: 'class' as const, id: c.id, name: c.name, detail: c.organizationName })),
        ]),
      )
      .catch(() => setManaged([]))
  }, [loadSources])

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <SectionHeading icon={<KeyRound size={15} />} title="Ma clé API KIE">
          Les générations sont payées avec des crédits KIE. Créez une clé sur{' '}
          <a href="https://kie.ai/api-key" target="_blank" rel="noreferrer" className="underline underline-offset-2 inline-flex items-center gap-0.5">
            kie.ai <ExternalLink size={11} />
          </a>{' '}
          : elle est vérifiée, chiffrée sur le serveur et n’est plus jamais affichée.
        </SectionHeading>
        <KeyEditor scope="user" title="Clé personnelle" onChanged={loadSources} />
      </section>

      <section className="flex flex-col gap-3">
        <SectionHeading icon={<Wallet size={15} />} title="Mes sources de paiement">
          Les clés avec lesquelles vous pouvez générer, et ce qu’il vous reste ce mois-ci. Dans GraphLabs, vous choisissez laquelle utiliser.
        </SectionHeading>
        {error && <ErrorLine message={error} />}
        {!sources ? (
          <Spinner />
        ) : sources.length === 0 ? (
          <p className="text-sm text-stone-500">Aucune clé disponible : ajoutez la vôtre, ou demandez à votre intervenant·e d’en configurer une pour votre classe.</p>
        ) : (
          <ul className="mat-surface rounded-2xl divide-y divide-stone-200/80 dark:divide-white/10">
            {sources.map((s) => (
              <li key={`${s.scope}-${s.scopeId}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0">
                  <span className="font-medium">{s.name}</span>{' '}
                  <span className="text-xs text-stone-500">
                    {SCOPE_LABEL[s.scope]} · {s.hint}
                  </span>
                </span>
                <span className="text-xs font-medium shrink-0">
                  {s.remaining === null ? 'Sans plafond' : `${formatCredits(s.remaining)} crédits restants`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {managed && managed.length > 0 && (
        <section className="flex flex-col gap-3">
          <SectionHeading icon={<Building2 size={15} />} title="Clés de mes classes et établissements">
            Une clé de classe ou d’établissement paie les générations de ses membres. Fixez un budget mensuel global et un budget par élève, ajustable
            individuellement.
          </SectionHeading>
          {managed.map((m) => (
            <ManagedKey key={`${m.scope}-${m.id}`} {...m} onChanged={loadSources} />
          ))}
        </section>
      )}
    </div>
  )
}

function ManagedKey({
  scope,
  id,
  name,
  detail,
  onChanged,
}: {
  scope: BillingScope
  id: string
  name: string
  detail: string
  onChanged: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mat-surface rounded-2xl">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left"
      >
        <span className="min-w-0">
          <span className="font-medium">{name}</span>{' '}
          <span className="text-xs text-stone-500">
            {SCOPE_LABEL[scope]} · {detail}
          </span>
        </span>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>
      {open && (
        <div className="px-4 pb-4">
          <KeyEditor scope={scope} id={id} title={`Clé de ${name}`} memberBudgets onChanged={onChanged} bare />
        </div>
      )}
    </div>
  )
}

function KeyEditor({
  scope,
  id,
  title,
  memberBudgets,
  onChanged,
  bare,
}: {
  scope: BillingScope
  id?: string
  title: string
  memberBudgets?: boolean
  onChanged: () => void
  bare?: boolean
}) {
  const [key, setKey] = useState<ProviderKey | null | undefined>(undefined)
  const [apiKey, setApiKey] = useState('')
  const [monthly, setMonthly] = useState('')
  const [member, setMember] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showMembers, setShowMembers] = useState(false)

  const apply = (k: ProviderKey | null) => {
    setKey(k)
    setMonthly(k?.monthlyLimit == null ? '' : String(k.monthlyLimit))
    setMember(k?.memberMonthlyLimit == null ? '' : String(k.memberMonthlyLimit))
  }

  useEffect(() => {
    fetchKey(scope, id)
      .then(apply)
      .catch((e) => {
        setKey(null)
        setError(errorText(e))
      })
  }, [scope, id])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await action()
    } catch (e) {
      setError(errorText(e))
    } finally {
      setBusy(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const monthlyLimit = parseLimit(monthly)
    const memberMonthlyLimit = parseLimit(member)
    if (Number.isNaN(monthlyLimit) || Number.isNaN(memberMonthlyLimit)) {
      setError('Les budgets sont des nombres de crédits positifs (laisser vide pour aucun plafond).')
      return
    }
    void run(async () => {
      const saved = await saveKey(scope, id, {
        ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
        monthlyLimit,
        ...(memberBudgets ? { memberMonthlyLimit } : {}),
      })
      apply(saved)
      setApiKey('')
      setNotice(apiKey.trim() ? 'Clé vérifiée et enregistrée.' : 'Budgets enregistrés.')
      onChanged()
    })
  }

  const remove = () => {
    if (!window.confirm('Supprimer cette clé ? Les générations en cours payées avec elle échoueront.')) return
    void run(async () => {
      await deleteKey(scope, id)
      apply(null)
      setNotice('Clé supprimée.')
      onChanged()
    })
  }

  const balance = () =>
    void run(async () => {
      const b = await fetchBalance(scope, id)
      setNotice(`Solde du compte KIE : ${formatCredits(b.credits)} crédits.`)
    })

  if (key === undefined) return <Spinner />

  return (
    <div className={`flex flex-col gap-4 ${bare ? '' : 'mat-surface rounded-2xl p-4'}`}>
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{title}</p>
        {key ? (
          <span className="text-xs text-stone-500">
            {key.hint} · {formatCredits(key.spentThisMonth)} crédits utilisés ce mois-ci
          </span>
        ) : (
          <span className="text-xs text-stone-500">Aucune clé enregistrée</span>
        )}
      </div>
      <div className={`grid gap-3 ${memberBudgets ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-stone-700 dark:text-stone-300">{key ? 'Remplacer la clé' : 'Clé API KIE'}</span>
          <input
            type="password"
            autoComplete="off"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder={key ? 'Laisser vide pour la garder' : 'Collez votre clé'}
            required={!key}
            className={input}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium text-stone-700 dark:text-stone-300">Budget mensuel {memberBudgets ? 'total' : ''}</span>
          <input inputMode="decimal" value={monthly} onChange={(e) => setMonthly(e.target.value)} placeholder="Sans plafond" className={input} />
        </label>
        {memberBudgets && (
          <label className="flex flex-col gap-1.5 text-sm">
            <span className="font-medium text-stone-700 dark:text-stone-300">Budget mensuel par membre</span>
            <input inputMode="decimal" value={member} onChange={(e) => setMember(e.target.value)} placeholder="Sans plafond" className={input} />
          </label>
        )}
      </div>
      <p className="text-xs text-stone-500">
        Budgets en crédits KIE (1 crédit ≈ 0,005 $), remis à zéro chaque mois. Exemples : une image Flux Kontext Pro ≈ 5 crédits, une vidéo Veo 3 Fast ≈ 60.
      </p>
      {error && <ErrorLine message={error} />}
      {notice && <p className="text-xs text-emerald-700 dark:text-emerald-300">{notice}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" disabled={busy} className="btn-primary rounded-full px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50">
          {busy && <Loader2 size={13} className="animate-spin" />} Enregistrer
        </button>
        {key && (
          <>
            <button type="button" onClick={balance} disabled={busy} className="btn-secondary dark:text-stone-900 rounded-full px-4 py-2 text-xs font-medium">
              Voir le solde KIE
            </button>
            {memberBudgets && (
              <button
                type="button"
                onClick={() => setShowMembers((v) => !v)}
                className="btn-secondary dark:text-stone-900 rounded-full px-4 py-2 text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Users size={13} /> {showMembers ? 'Masquer les membres' : 'Budgets par membre'}
              </button>
            )}
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className="ml-auto rounded-full px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-500/10 inline-flex items-center gap-1.5"
            >
              <Trash2 size={13} /> Supprimer la clé
            </button>
          </>
        )}
      </div>
    </form>
    {key && memberBudgets && showMembers && id && <MemberBudgets scope={scope} id={id} />}
    </div>
  )
}

function MemberBudgets({ scope, id }: { scope: BillingScope; id: string }) {
  const [rows, setRows] = useState<MemberUsage[] | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchMemberUsage(scope, id)
      .then(setRows)
      .catch((e) => setError(errorText(e)))
  }, [scope, id])

  const save = async (userId: string, value: string | null) => {
    const limit = value === null ? null : parseLimit(value)
    if (Number.isNaN(limit)) {
      setError('Le budget est un nombre de crédits positif.')
      return
    }
    setError(null)
    try {
      setRows(await setMemberLimit(scope, id, userId, limit))
      setDrafts(({ [userId]: _, ...rest }) => rest)
    } catch (e) {
      setError(errorText(e))
    }
  }

  if (error && !rows) return <ErrorLine message={error} />
  if (!rows) return <Spinner />
  return (
    <div className="flex flex-col gap-2">
      {error && <ErrorLine message={error} />}
      <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-white/10">
        <table className="w-full text-sm">
          <thead className="text-xs text-stone-500 bg-stone-50 dark:bg-white/5">
            <tr>
              <th className="text-left font-medium px-3 py-2">Membre</th>
              <th className="text-right font-medium px-3 py-2">Utilisé ce mois-ci</th>
              <th className="text-left font-medium px-3 py-2">Budget mensuel</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200/80 dark:divide-white/10">
            {rows.map((m) => {
              const draft = drafts[m.userId]
              return (
                <tr key={m.userId}>
                  <td className="px-3 py-2">
                    <span className="font-medium">{m.displayName}</span>
                    <span className="block text-xs text-stone-500">{m.email}</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatCredits(m.spent)}
                    {m.monthlyLimit !== null && <span className="text-stone-500"> / {formatCredits(m.monthlyLimit)}</span>}
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <input
                        inputMode="decimal"
                        aria-label={`Budget mensuel de ${m.displayName}`}
                        value={draft ?? (m.overridden && m.monthlyLimit !== null ? String(m.monthlyLimit) : '')}
                        onChange={(e) => setDrafts((d) => ({ ...d, [m.userId]: e.target.value }))}
                        placeholder={m.overridden ? '' : 'Budget par défaut'}
                        className={`${input} w-36 py-1.5`}
                      />
                      {draft !== undefined && (
                        <button type="button" onClick={() => void save(m.userId, draft)} className="text-xs font-medium underline underline-offset-2">
                          Enregistrer
                        </button>
                      )}
                      {m.overridden && draft === undefined && (
                        <button type="button" onClick={() => void save(m.userId, null)} className="text-xs text-stone-500 underline underline-offset-2">
                          Revenir au défaut
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function SectionHeading({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight">
        {icon} {title}
      </h2>
      <p className="text-sm text-stone-500 dark:text-stone-400 max-w-3xl">{children}</p>
    </div>
  )
}

function ErrorLine({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-xl bg-red-500/10 text-red-800 dark:text-red-200 px-3 py-2 text-sm">
      {message}
    </p>
  )
}

function Spinner() {
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-stone-500 py-2">
      <Loader2 size={15} className="animate-spin" /> Chargement…
    </p>
  )
}
