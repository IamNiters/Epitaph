import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { resetPassword } from '../api/client'

function readTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem('epitaph.landing.theme') === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

const inputClass =
  'rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-white/[0.05] px-3.5 py-2.5 text-sm text-stone-900 dark:text-white outline-none transition-colors focus:border-stone-400 focus:bg-white dark:focus:bg-white/10'

/** Target of the link sent by `POST /auth/password/forgot`: /reset-password?token=… */
export function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token')?.trim() ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  useEffect(() => {
    document.title = 'EPITAPH — Nouveau mot de passe'
  }, [])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (password !== confirm) {
      setError('Les deux mots de passe ne correspondent pas.')
      return
    }
    setSubmitting(true)
    try {
      await resetPassword(token, password)
      setDone(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      data-theme={readTheme()}
      className="epitaph-landing min-h-screen flex flex-col items-center justify-center px-4 py-16"
    >
      <main className="mat-surface w-full max-w-md rounded-3xl p-8 text-stone-900 dark:text-stone-100">
        <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2">
          EPITAPH
        </div>
        <h1 className="text-2xl font-medium tracking-tight text-stone-900 dark:text-stone-50">
          Nouveau mot de passe
        </h1>

        {!token ? (
          <p role="alert" className="mt-4 text-sm text-stone-600 dark:text-stone-300">
            Ce lien est incomplet. Demandez un nouveau lien depuis « Mot de passe oublié ? » dans
            la fenêtre de connexion.
          </p>
        ) : done ? (
          <div className="mt-4 flex flex-col gap-4">
            <p
              role="status"
              className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-800 dark:text-emerald-200"
            >
              Votre mot de passe a été modifié. Pour votre sécurité, toutes vos sessions ont été
              fermées : connectez-vous avec le nouveau mot de passe.
            </p>
            <Link
              to="/"
              className="btn-primary flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-medium"
            >
              Retour à l’accueil
              <ArrowRight size={16} />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
              Nouveau mot de passe
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 caractères"
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
              Confirmer le mot de passe
              <input
                type="password"
                required
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className={inputClass}
              />
            </label>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
              >
                {error === 'invalid or expired reset token'
                  ? 'Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau.'
                  : error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary mt-2 flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-medium disabled:opacity-60"
            >
              {submitting ? 'Patientez...' : 'Enregistrer'}
              <ArrowRight size={16} />
            </button>
          </form>
        )}
      </main>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-stone-900 dark:hover:text-white"
      >
        <ArrowLeft size={14} /> Accueil
      </Link>
    </div>
  )
}
