import { useEffect, useState } from 'react'
import { Loader2, UserRoundPlus, X } from 'lucide-react'
import {
  listCollaborators,
  removeCollaborator,
  setCollaborator,
  type Collaborator,
  type CollaboratorRole,
} from '../../../api/studio'

type Access = CollaboratorRole | 'none'

const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Une erreur est survenue.')

const ACCESS_LABELS: Record<Access, string> = {
  none: 'Aucun accès',
  viewer: 'Lecture seule',
  editor: 'Édition',
}

/**
 * The owner invites classmates on a workflow: `viewer` watches it live,
 * `editor` also edits it. Gallery and media visibility do not matter.
 */
export function ShareWorkflowDialog({
  projectId,
  workflowId,
  workflowName,
  onClose,
}: {
  projectId: string
  workflowId: string
  workflowName: string
  onClose: () => void
}) {
  const [people, setPeople] = useState<Collaborator[] | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    listCollaborators(projectId, workflowId)
      .then((list) => active && setPeople(list))
      .catch((e) => active && setError(errorMessage(e)))
    return () => {
      active = false
    }
  }, [projectId, workflowId])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  async function change(person: Collaborator, access: Access) {
    setBusy(person.userId)
    setError(null)
    try {
      if (access === 'none') {
        await removeCollaborator(projectId, workflowId, person.userId)
        setPeople((list) => list?.map((p) => (p.userId === person.userId ? { ...p, role: null } : p)) ?? list)
      } else {
        setPeople(await setCollaborator(projectId, workflowId, person.userId, access))
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const invited = people?.filter((p) => p.role).length ?? 0

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/40 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-workflow-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[80vh] flex flex-col rounded-3xl bg-white dark:bg-[#18181d] border border-stone-200/80 dark:border-white/10 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 p-5 pb-3">
          <div className="min-w-0">
            <h2 id="share-workflow-title" className="flex items-center gap-2 text-base font-semibold tracking-tight text-stone-900 dark:text-white">
              <UserRoundPlus size={17} /> Partager « {workflowName} »
            </h2>
            <p className="mt-1 text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
              Invitez des membres de vos classes. En lecture seule, ils suivent le workflow en direct ; en édition, ils
              modifient aussi les nœuds. Les générations restent lancées depuis votre compte.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-8 h-8 shrink-0 rounded-xl flex items-center justify-center text-stone-500 hover:bg-stone-100 dark:hover:bg-white/10"
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <p role="alert" className="mx-5 mb-2 rounded-xl bg-red-50 dark:bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
            {error}
          </p>
        )}

        <div className="min-h-0 overflow-y-auto px-3 pb-4">
          {people === null && !error ? (
            <p role="status" className="flex items-center gap-2 px-2 py-4 text-xs text-stone-500">
              <Loader2 size={14} className="animate-spin" /> Chargement de vos classes…
            </p>
          ) : people?.length === 0 ? (
            <p className="px-2 py-4 text-xs text-stone-500">
              Personne à inviter : rejoignez une classe pour partager vos workflows avec ses membres.
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {people?.map((p) => (
                <li key={p.userId} className="flex items-center justify-between gap-3 rounded-2xl px-2 py-2 hover:bg-stone-50 dark:hover:bg-white/[0.04]">
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span className="w-8 h-8 shrink-0 rounded-full bg-[#C8B5F5]/35 text-stone-800 dark:text-white flex items-center justify-center text-[11px] font-semibold">
                      {p.displayName.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="truncate text-sm text-stone-800 dark:text-stone-100">{p.displayName}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {busy === p.userId && <Loader2 size={13} className="animate-spin text-stone-400" />}
                    <select
                      aria-label={`Accès de ${p.displayName}`}
                      value={p.role ?? 'none'}
                      disabled={busy !== null}
                      onChange={(e) => void change(p, e.target.value as Access)}
                      className="rounded-full border border-stone-200 dark:border-white/10 bg-white dark:bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-stone-800 dark:text-stone-100 outline-none disabled:opacity-60"
                    >
                      {(Object.keys(ACCESS_LABELS) as Access[]).map((a) => (
                        <option key={a} value={a}>
                          {ACCESS_LABELS[a]}
                        </option>
                      ))}
                    </select>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-stone-100 dark:border-white/10 px-5 py-3 text-[11px] text-stone-500">
          {invited === 0 ? 'Ce workflow n’est partagé avec personne.' : `Partagé avec ${invited} personne${invited > 1 ? 's' : ''}.`}
        </div>
      </div>
    </div>
  )
}
