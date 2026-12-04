// Small shared building blocks for the Aula pages, on top of the landing
// design tokens (epitaph-landing, mat-surface, btn-primary / btn-secondary).

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { AlertCircle, Loader2, X } from 'lucide-react'

export const ACCENT = '#F5E5AD'

export const errorMessage = (err: unknown) => (err instanceof Error ? err.message : 'Une erreur est survenue.')

/** Loads data on mount and whenever `deps` change; `reload` refetches. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const seq = useRef(0)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps)

  const reload = useCallback(async () => {
    const id = ++seq.current
    setLoading(true)
    try {
      const value = await run()
      if (id === seq.current) {
        setData(value)
        setError(null)
      }
    } catch (err) {
      if (id === seq.current) setError(errorMessage(err))
    } finally {
      if (id === seq.current) setLoading(false)
    }
  }, [run])

  useEffect(() => {
    void reload()
  }, [reload])

  return { data, setData, error, loading, reload }
}

/** Wraps an async action with a pending flag and an error message. */
export function useAction() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = useCallback(async (action: () => Promise<unknown>) => {
    setPending(true)
    setError(null)
    try {
      await action()
      return true
    } catch (err) {
      setError(errorMessage(err))
      return false
    } finally {
      setPending(false)
    }
  }, [])
  return { pending, error, setError, run }
}

const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const dateTimeFmt = new Intl.DateTimeFormat('fr-FR', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

export const formatDate = (iso: string) => dateFmt.format(new Date(iso))
export const formatDateTime = (iso: string) => dateTimeFmt.format(new Date(iso))

/** ISO string -> value for <input type="datetime-local"> (local time). */
export function toLocalInput(iso: string | null) {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const fromLocalInput = (value: string) => (value ? new Date(value).toISOString() : null)

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`mat-surface rounded-2xl ${className}`}>{children}</div>
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">{children}</h2>
      {action}
    </div>
  )
}

type ButtonProps = {
  children: ReactNode
  onClick?: () => void
  type?: 'button' | 'submit'
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  disabled?: boolean
  pending?: boolean
  className?: string
  title?: string
}

export function Button({
  children,
  onClick,
  type = 'button',
  variant = 'secondary',
  disabled,
  pending,
  className = '',
  title,
}: ButtonProps) {
  const look = {
    primary: 'btn-primary',
    secondary: 'btn-secondary dark:text-stone-900',
    ghost: 'text-stone-600 dark:text-stone-300 hover:bg-stone-900/5 dark:hover:bg-white/10',
    danger: 'text-red-700 dark:text-red-300 hover:bg-red-500/10',
  }[variant]
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || pending}
      title={title}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium disabled:opacity-50 disabled:pointer-events-none ${look} ${className}`}
    >
      {pending && <Loader2 size={14} className="animate-spin" />}
      {children}
    </button>
  )
}

const inputClass =
  'w-full rounded-xl border border-stone-300/80 dark:border-white/15 bg-white/80 dark:bg-white/5 px-3 py-2 text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-[#E8CF6E]/70'

export function Field({
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  required,
  multiline,
  maxLength,
  autoFocus,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  placeholder?: string
  required?: boolean
  multiline?: boolean
  maxLength?: number
  autoFocus?: boolean
}) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-stone-700 dark:text-stone-300">{label}</span>
      {multiline ? (
        <textarea
          className={`${inputClass} min-h-28 resize-y`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          maxLength={maxLength}
          autoFocus={autoFocus}
        />
      ) : (
        <input
          className={inputClass}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          maxLength={maxLength}
          autoFocus={autoFocus}
        />
      )}
    </label>
  )
}

export function VideoGenerationSetting({ blocked, onChange }: { blocked: boolean; onChange: (blocked: boolean) => void }) {
  return (
    <label className="flex items-start gap-3 rounded-xl border border-stone-200 p-3 dark:border-white/15">
      <input
        type="checkbox"
        role="switch"
        checked={blocked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 accent-stone-900 dark:accent-[#F5E5AD]"
      />
      <span className="flex flex-col gap-1">
        <span className="text-sm font-medium">Bloquer la génération vidéo</span>
        <span className="text-xs text-stone-500">S’applique aux élèves dans leur espace GraphLabs.</span>
      </span>
    </label>
  )
}

export function Select<T extends string>({
  label,
  value,
  onChange,
  options,
  hideLabel,
}: {
  label: string
  hideLabel?: boolean
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  const select = (
    <select className={inputClass} value={value} onChange={(e) => onChange(e.target.value as T)} aria-label={label}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
  if (hideLabel) return select
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-stone-700 dark:text-stone-300">{label}</span>
      {select}
    </label>
  )
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-500/10 text-red-800 dark:text-red-200 px-3 py-2 text-sm">
      <AlertCircle size={16} className="shrink-0 mt-0.5" /> {message}
    </p>
  )
}

export function Loading({ label = 'Chargement…' }: { label?: string }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm text-stone-500 py-6">
      <Loader2 size={16} className="animate-spin" /> {label}
    </p>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-stone-300 dark:border-white/15 px-5 py-8 text-center text-sm text-stone-500 dark:text-stone-400">
      {children}
    </div>
  )
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'ok' | 'warn' }) {
  const look = {
    neutral: 'bg-stone-900/5 dark:bg-white/10 text-stone-600 dark:text-stone-300',
    accent: 'bg-[#F5E5AD]/70 dark:bg-[#F5E5AD]/20 text-stone-900 dark:text-[#F5E5AD]',
    ok: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300',
    warn: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  }[tone]
  return <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${look}`}>{children}</span>
}

export const ROLE_LABELS: Record<string, string> = {
  owner: 'Propriétaire',
  admin: 'Administration',
  teacher: 'Enseignant·e',
  student: 'Élève',
}

/** Dialog with a form; closes on Escape or backdrop click. */
export function Modal({
  title,
  open,
  wide,
  onClose,
  onSubmit,
  children,
  submitLabel,
  pending,
  submitDisabled,
  error,
}: {
  title: string
  open: boolean
  wide?: boolean
  onClose: () => void
  onSubmit: () => void
  children: ReactNode
  submitLabel: string
  pending?: boolean
  submitDisabled?: boolean
  error?: string | null
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  if (!open) return null
  const submit = (e: FormEvent) => {
    e.preventDefault()
    onSubmit()
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-950/40 backdrop-blur-sm" onMouseDown={onClose}>
      <form
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onSubmit={submit}
        onMouseDown={(e) => e.stopPropagation()}
        className={`mat-surface w-full rounded-2xl p-5 flex flex-col gap-4 ${wide ? 'max-w-3xl max-h-[calc(100dvh-2rem)] overflow-y-auto' : 'max-w-lg'}`}
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Fermer" className="p-1.5 rounded-lg hover:bg-stone-900/5 dark:hover:bg-white/10">
            <X size={16} />
          </button>
        </div>
        {children}
        <ErrorNote message={error ?? null} />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" variant="primary" pending={pending} disabled={submitDisabled}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </div>
  )
}
