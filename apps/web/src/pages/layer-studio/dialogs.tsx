import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { createProject, listProjects, type Project } from '../../api/studio'
import type { Command } from './commands'
import { listDocuments, thumbnailUrl, type DocumentInfo } from './io'

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  return (
    <div className="ls-backdrop" onPointerDown={(ev) => ev.target === ev.currentTarget && onClose()}>
      <div className="ls-dialog" role="dialog" aria-modal="true" aria-label={title} onKeyDown={(ev) => ev.stopPropagation()}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  )
}

// --- New document ---------------------------------------------------------------------

const PRESETS = [
  { label: 'Web 1200 × 800', w: 1200, h: 800 },
  { label: 'Full HD 1920 × 1080', w: 1920, h: 1080 },
  { label: 'Instagram 1080 × 1080', w: 1080, h: 1080 },
  { label: 'Story 1080 × 1920', w: 1080, h: 1920 },
  { label: 'A4 150 dpi 1240 × 1754', w: 1240, h: 1754 },
]

export function NewDocumentDialog({ onClose, onCreate }: { onClose: () => void; onCreate: (w: number, h: number, bg: string | null) => void }) {
  const [w, setW] = useState(1200)
  const [h, setH] = useState(800)
  const [bg, setBg] = useState<'white' | 'transparent' | 'black'>('white')
  const valid = w >= 1 && h >= 1 && w <= 8192 && h <= 8192
  return (
    <Dialog title="Nouveau document" onClose={onClose}>
      <form
        onSubmit={(ev) => {
          ev.preventDefault()
          if (valid) onCreate(w, h, bg === 'transparent' ? null : bg === 'white' ? '#ffffff' : '#000000')
        }}
      >
        <label>
          Préréglage
          <select
            onChange={(ev) => {
              const p = PRESETS[Number(ev.target.value)]
              if (p) {
                setW(p.w)
                setH(p.h)
              }
            }}
            defaultValue=""
          >
            <option value="">Personnalisé</option>
            {PRESETS.map((p, i) => (
              <option key={p.label} value={i}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <div style={{ display: 'flex', gap: 10 }}>
          <label style={{ flex: 1 }}>
            Largeur (px)
            <input type="number" min={1} max={8192} value={w} onChange={(ev) => setW(Number(ev.target.value))} />
          </label>
          <label style={{ flex: 1 }}>
            Hauteur (px)
            <input type="number" min={1} max={8192} value={h} onChange={(ev) => setH(Number(ev.target.value))} />
          </label>
        </div>
        <label>
          Arrière-plan
          <select value={bg} onChange={(ev) => setBg(ev.target.value as typeof bg)}>
            <option value="white">Blanc</option>
            <option value="transparent">Transparent</option>
            <option value="black">Noir</option>
          </select>
        </label>
        {!valid && <p className="ls-muted">Dimensions entre 1 et 8 192 px.</p>}
        <div className="ls-dialog-actions">
          <button type="button" className="ls-btn" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="ls-btn ls-btn-primary" disabled={!valid}>
            Créer
          </button>
        </div>
      </form>
    </Dialog>
  )
}

// --- Open from project ------------------------------------------------------------------

export function OpenProjectDialog({ onClose, onOpen }: { onClose: () => void; onOpen: (doc: DocumentInfo) => void }) {
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [projectId, setProjectId] = useState<string>('')
  const [docs, setDocs] = useState<DocumentInfo[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listProjects()
      .then((p) => {
        setProjects(p)
        if (p[0]) setProjectId(p[0].id)
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Erreur'))
  }, [])

  useEffect(() => {
    if (!projectId) return
    setDocs(null)
    listDocuments(projectId)
      .then(setDocs)
      .catch((err) => setError(err instanceof Error ? err.message : 'Erreur'))
  }, [projectId])

  return (
    <Dialog title="Ouvrir depuis un projet" onClose={onClose}>
      {error && <p role="alert">{error}</p>}
      {!projects ? (
        <p className="ls-muted" role="status">
          <Loader2 size={14} className="animate-spin" /> Chargement…
        </p>
      ) : projects.length === 0 ? (
        <p className="ls-muted">Aucun projet pour l’instant : enregistrez d’abord un document.</p>
      ) : (
        <>
          <label>
            Projet
            <select value={projectId} onChange={(ev) => setProjectId(ev.target.value)}>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          {!docs ? (
            <p className="ls-muted" role="status">Chargement des documents…</p>
          ) : docs.length === 0 ? (
            <p className="ls-muted">Aucun document Layer dans ce projet.</p>
          ) : (
            <div className="ls-grid">
              {docs.map((d) => (
                <button key={d.id} type="button" className="ls-card" disabled={!d.hasContent} onClick={() => onOpen(d)}>
                  {d.hasThumbnail ? <img src={thumbnailUrl(d.id, d.updatedAt)} alt="" loading="lazy" /> : <div className="ls-card-empty" />}
                  <strong style={{ display: 'block' }}>{d.name}</strong>
                  <span className="ls-muted">
                    {d.width} × {d.height} · {new Date(d.updatedAt).toLocaleDateString('fr-FR')}
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      <div className="ls-dialog-actions">
        <button type="button" className="ls-btn" onClick={onClose}>
          Fermer
        </button>
      </div>
    </Dialog>
  )
}

// --- Save as ------------------------------------------------------------------------------

export function SaveDialog({
  initialName,
  initialProject,
  onClose,
  onSave,
}: {
  initialName: string
  initialProject: string | null
  onClose: () => void
  onSave: (projectId: string, name: string) => Promise<void>
}) {
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [projectId, setProjectId] = useState(initialProject ?? '')
  const [newProject, setNewProject] = useState('')
  const [name, setName] = useState(initialName === 'Sans titre' ? '' : initialName)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listProjects()
      .then((p) => {
        setProjects(p)
        if (!initialProject && p[0]) setProjectId(p[0].id)
        if (p.length === 0) setProjectId('__new')
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Erreur'))
  }, [initialProject])

  async function submit(ev: FormEvent) {
    ev.preventDefault()
    setBusy(true)
    setError(null)
    try {
      let target = projectId
      if (target === '__new') {
        target = (await createProject(newProject.trim() || 'Projet Layer')).id
      }
      await onSave(target, name.trim() || 'Sans titre')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enregistrement impossible.')
      setBusy(false)
    }
  }

  return (
    <Dialog title="Enregistrer dans un projet" onClose={onClose}>
      <form onSubmit={submit}>
        <label>
          Nom du document
          <input type="text" autoFocus maxLength={120} value={name} placeholder="Affiche de rentrée" onChange={(ev) => setName(ev.target.value)} />
        </label>
        <label>
          Projet
          <select value={projectId} onChange={(ev) => setProjectId(ev.target.value)} disabled={!projects}>
            {projects?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
            <option value="__new">+ Nouveau projet…</option>
          </select>
        </label>
        {projectId === '__new' && (
          <label>
            Nom du nouveau projet
            <input type="text" maxLength={120} value={newProject} placeholder="Projet Layer" onChange={(ev) => setNewProject(ev.target.value)} />
          </label>
        )}
        {error && (
          <p role="alert" style={{ color: '#b42323' }}>
            {error}
          </p>
        )}
        <div className="ls-dialog-actions">
          <button type="button" className="ls-btn" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="ls-btn ls-btn-primary" disabled={busy || !projects}>
            {busy && <Loader2 size={13} className="animate-spin" />} Enregistrer
          </button>
        </div>
      </form>
    </Dialog>
  )
}

// --- Command palette -------------------------------------------------------------------------

export function CommandPalette({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const normalize = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
  const results = useMemo(() => {
    const q = normalize(query.trim())
    return commands.filter((c) => (c.enabled?.() ?? true) && (!q || normalize(`${c.menu ?? ''} ${c.label}`).includes(q))).slice(0, 40)
  }, [commands, query])

  useEffect(() => inputRef.current?.focus(), [])

  function run(c: Command | undefined) {
    if (!c) return
    onClose()
    c.run()
  }

  return (
    <Dialog title="Rechercher une commande" onClose={onClose}>
      <input
        ref={inputRef}
        type="search"
        placeholder="Ex. masque, rotation, dupliquer…"
        aria-label="Rechercher une commande"
        value={query}
        style={{ width: '100%' }}
        onChange={(ev) => {
          setQuery(ev.target.value)
          setIndex(0)
        }}
        onKeyDown={(ev) => {
          if (ev.key === 'ArrowDown') {
            ev.preventDefault()
            setIndex((i) => Math.min(results.length - 1, i + 1))
          } else if (ev.key === 'ArrowUp') {
            ev.preventDefault()
            setIndex((i) => Math.max(0, i - 1))
          } else if (ev.key === 'Enter') {
            ev.preventDefault()
            run(results[index])
          }
        }}
      />
      <ul className="ls-palette-list" role="listbox" aria-label="Commandes">
        {results.map((c, i) => (
          <li key={c.id} role="option" aria-selected={i === index}>
            <button type="button" aria-selected={i === index} onMouseEnter={() => setIndex(i)} onClick={() => run(c)}>
              <span>
                <span className="ls-muted">{c.menu} › </span>
                {c.label}
              </span>
              {c.shortcut && <kbd className="ls-kbd">{c.shortcut}</kbd>}
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="ls-muted">Aucune commande.</li>}
      </ul>
    </Dialog>
  )
}
