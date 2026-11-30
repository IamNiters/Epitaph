import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, CheckCircle2, X } from 'lucide-react'
import { joinWaitlist, type WaitlistAudience } from '../api/client'

interface WaitlistModalProps {
  open: boolean
  initialAudience?: WaitlistAudience
  onClose: () => void
  onOpenWorkspace: () => void
}

const AUDIENCE_LABELS: Record<WaitlistAudience, string> = {
  student: 'Étudiant',
  creator: 'Créateur',
  teacher: 'Enseignant',
  institution: 'Établissement',
  other: 'Autre',
}

export function WaitlistModal({
  open,
  initialAudience = 'creator',
  onClose,
  onOpenWorkspace,
}: WaitlistModalProps) {
  const [email, setEmail] = useState('')
  const [audience, setAudience] = useState<WaitlistAudience>(initialAudience)
  const [submitting, setSubmitting] = useState(false)
  const [registered, setRegistered] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setAudience(initialAudience)
      setRegistered(false)
      setError(null)
    }
  }, [open, initialAudience])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await joinWaitlist(email.trim(), audience)
      setRegistered(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-stone-950/50 backdrop-blur-sm px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="waitlist-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="mat-surface relative w-full max-w-md rounded-3xl p-8 text-stone-900 dark:text-stone-100">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer la fenêtre"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full text-stone-400 transition-colors hover:bg-stone-100 dark:hover:bg-white/10 hover:text-stone-900 dark:hover:text-white"
        >
          <X size={18} />
        </button>

        {registered ? (
          <div className="flex flex-col items-center py-4 text-center">
            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 dark:bg-white/10 text-stone-900 dark:text-white">
              <CheckCircle2 size={24} />
            </div>
            <h2 id="waitlist-modal-title" className="text-2xl font-medium tracking-tight">
              Inscription enregistrée
            </h2>
            <p className="mt-2 text-sm text-stone-500 dark:text-stone-400">
              Nous vous préviendrons dès l’ouverture complète de votre espace{' '}
              <span className="font-medium text-stone-800 dark:text-stone-100">
                {AUDIENCE_LABELS[audience]}
              </span>
              .
            </p>
            <button
              type="button"
              onClick={onOpenWorkspace}
              className="btn-primary mt-6 flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-medium"
            >
              Essayer l’atelier local
              <ArrowRight size={16} />
            </button>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2">
                ACCÈS ANTICIPÉ
              </div>
              <h2 id="waitlist-modal-title" className="text-2xl font-medium tracking-tight">
                Rejoindre EPITAPH
              </h2>
              <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                Inscrivez-vous sur la liste d’attente ou lancez directement le prototype d’atelier.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
                Adresse e-mail
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="vous@exemple.fr"
                  className="rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-white/[0.05] px-3.5 py-2.5 text-sm text-stone-900 dark:text-white outline-none transition-colors focus:border-stone-400 focus:bg-white dark:focus:bg-white/10"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
                Votre profil
                <select
                  value={audience}
                  onChange={(e) => setAudience(e.target.value as WaitlistAudience)}
                  className="rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-[#1e1e24] px-3.5 py-2.5 text-sm text-stone-900 dark:text-white outline-none transition-colors focus:border-stone-400"
                >
                  {Object.entries(AUDIENCE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary mt-2 flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-medium disabled:opacity-60"
              >
                {submitting ? 'Enregistrement...' : 'Demander un accès'}
                <ArrowRight size={16} />
              </button>
            </form>

            <div className="mt-5 border-t border-stone-100 dark:border-white/10 pt-4 text-center">
              <button
                type="button"
                onClick={onOpenWorkspace}
                className="text-xs font-medium text-stone-500 dark:text-stone-400 transition-colors hover:text-stone-900 dark:hover:text-white"
              >
                Ouvrir immédiatement l’atelier créatif →
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
