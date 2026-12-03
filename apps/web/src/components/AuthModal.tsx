import { useEffect, useState, type FormEvent } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { isApiError, requestPasswordReset, type UserRole } from '../api/client'
import { useAuth } from '../context/AuthContext'

type AuthMode = 'login' | 'register' | 'forgot'

interface AuthModalProps {
  open: boolean
  initialMode?: 'login' | 'register'
  initialRole?: UserRole
  onClose: () => void
  onSuccess: () => void
  onContinueLocal: () => void
}

export function AuthModal({
  open,
  initialMode = 'login',
  initialRole = 'creator',
  onClose,
  onSuccess,
  onContinueLocal,
}: AuthModalProps) {
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [role, setRole] = useState<UserRole>(initialRole)
  const [aulaKind, setAulaKind] = useState<'organization' | 'class'>('organization')
  const [aulaCode, setAulaCode] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [resetRequested, setResetRequested] = useState(false)

  useEffect(() => {
    if (open) {
      setMode(initialMode)
      setRole(initialRole)
      setAulaKind('organization')
      setAulaCode('')
      setError(null)
      setResetRequested(false)
    }
  }, [open, initialMode, initialRole])

  function switchMode(next: AuthMode) {
    setMode(next)
    setError(null)
    setResetRequested(false)
  }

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
      if (mode === 'forgot') {
        await requestPasswordReset(email.trim())
        setResetRequested(true)
        return
      }
      if (mode === 'login') {
        await signIn(email.trim(), password)
      } else {
        await signUp({
          email: email.trim(),
          password,
          displayName: displayName.trim(),
          role,
          aulaInvite: role === 'student' && aulaCode.trim() ? { kind: aulaKind, code: aulaCode.trim() } : undefined,
        })
      }
      onSuccess()
    } catch (err) {
      if (mode === 'forgot' && isApiError(err) && err.status === 503) {
        setError('La réinitialisation est momentanément indisponible. Réessayez plus tard.')
      } else {
        setError(err instanceof Error ? err.message : 'Une erreur est survenue.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-stone-950/50 backdrop-blur-sm px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="mat-surface relative w-full max-w-md rounded-3xl p-8 text-stone-900 dark:text-stone-100">
        <button
          type="button"
          onClick={onClose}
          aria-label="Fermer la fenêtre de connexion"
          className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full text-stone-400 transition-colors hover:bg-stone-100 dark:hover:bg-white/10 hover:text-stone-900 dark:hover:text-white"
        >
          <X size={18} />
        </button>

        <div className="mb-6">
          <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2">
            EPITAPH
          </div>
          <h2
            id="auth-modal-title"
            className="text-2xl font-medium tracking-tight text-stone-900 dark:text-stone-50"
          >
            {mode === 'login'
              ? 'Connexion à votre espace'
              : mode === 'register'
                ? 'Créer un compte'
                : 'Mot de passe oublié'}
          </h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            {mode === 'login'
              ? 'Retrouvez vos projets et votre atelier créatif.'
              : mode === 'register'
                ? 'Rejoignez EPITAPH pour enregistrer vos créations.'
                : 'Indiquez votre adresse : nous vous enverrons un lien pour choisir un nouveau mot de passe.'}
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-1 rounded-2xl bg-stone-100 dark:bg-white/[0.06] p-1">
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`rounded-xl py-2 text-xs font-medium transition-all ${
              mode !== 'register'
                ? 'bg-white dark:bg-white/15 text-stone-900 dark:text-white shadow-sm'
                : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            Connexion
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`rounded-xl py-2 text-xs font-medium transition-all ${
              mode === 'register'
                ? 'bg-white dark:bg-white/15 text-stone-900 dark:text-white shadow-sm'
                : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
            }`}
          >
            Inscription
          </button>
        </div>

        {mode === 'forgot' && resetRequested ? (
          <div className="flex flex-col gap-4">
            <p
              role="status"
              className="rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-800 dark:text-emerald-200"
            >
              Si un compte est associé à {email.trim()}, vous devriez recevoir un lien valable une
              heure. Pensez à vérifier vos courriers indésirables.
            </p>
            <button
              type="button"
              onClick={() => switchMode('login')}
              className="btn-primary flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-medium"
            >
              Retour à la connexion
              <ArrowRight size={16} />
            </button>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {mode === 'register' && (
            <>
              <label className="flex flex-col gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
                Nom affiché
                <input
                  type="text"
                  required
                  minLength={1}
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Camille Laurent"
                  className="rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-white/[0.05] px-3.5 py-2.5 text-sm text-stone-900 dark:text-white outline-none transition-colors focus:border-stone-400 focus:bg-white dark:focus:bg-white/10"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
                Profil
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-[#1e1e24] px-3.5 py-2.5 text-sm text-stone-900 dark:text-white outline-none transition-colors focus:border-stone-400"
                >
                  <option value="creator">Créateur</option>
                  <option value="student">Étudiant</option>
                  <option value="teacher">Enseignant</option>
                </select>
              </label>
              {role === 'student' && (
                <fieldset className="grid gap-2 rounded-xl border border-stone-200 p-3 dark:border-white/15">
                  <legend className="px-1 text-xs font-medium">Invitation Aula (facultatif)</legend>
                  <label className="flex flex-col gap-1 text-xs">
                    Type d’invitation
                    <select className="rounded-lg border border-stone-200 bg-stone-50 p-2 text-sm dark:border-white/15 dark:bg-[#1e1e24]" value={aulaKind} onChange={(e) => setAulaKind(e.target.value === 'class' ? 'class' : 'organization')}>
                      <option value="organization">Établissement</option>
                      <option value="class">Classe</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-xs">
                    Code d’inscription Aula
                    <input className="rounded-lg border border-stone-200 bg-stone-50 p-2 font-mono text-sm dark:border-white/15 dark:bg-white/5" value={aulaCode} maxLength={32} autoComplete="off" onChange={(e) => setAulaCode(e.target.value.toUpperCase())} />
                  </label>
                  {aulaKind === 'class' && <p className="text-xs text-stone-500">Le code de classe vous inscrit aussi dans son établissement.</p>}
                </fieldset>
              )}
            </>
          )}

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

          {mode !== 'forgot' && (
          <div className="flex flex-col gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300">
            <div className="flex items-center justify-between">
              <label htmlFor="auth-password">Mot de passe</label>
              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="text-xs font-medium text-stone-500 dark:text-stone-400 underline-offset-2 hover:text-stone-900 hover:underline dark:hover:text-white"
                >
                  Mot de passe oublié ?
                </button>
              )}
            </div>
            <input
              id="auth-password"
              type="password"
              required
              minLength={8}
              maxLength={128}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 caractères"
              className="rounded-xl border border-stone-200 dark:border-white/15 bg-stone-50 dark:bg-white/[0.05] px-3.5 py-2.5 text-sm text-stone-900 dark:text-white outline-none transition-colors focus:border-stone-400 focus:bg-white dark:focus:bg-white/10"
            />
          </div>
          )}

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
            {submitting
              ? 'Patientez...'
              : mode === 'login'
                ? 'Se connecter'
                : mode === 'register'
                  ? 'Créer mon compte'
                  : 'Envoyer le lien'}
            <ArrowRight size={16} />
          </button>
        </form>
        )}

        <div className="mt-5 border-t border-stone-100 dark:border-white/10 pt-4 text-center">
          <button
            type="button"
            onClick={onContinueLocal}
            className="text-xs font-medium text-stone-500 dark:text-stone-400 transition-colors hover:text-stone-900 dark:hover:text-white"
          >
            Ou ouvrir directement l’atelier en mode local →
          </button>
        </div>
      </div>
    </div>
  )
}
