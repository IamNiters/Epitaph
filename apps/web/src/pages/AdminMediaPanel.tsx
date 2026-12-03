import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  listAdminMedia,
  listAdminOrganizations,
  type AdminMedia,
  type AdminOrganization,
} from '../api/admin'
import { mediaUrl } from '../api/studio'
import '../styles/admin-media.css'

const PAGE_SIZE = 60

type KindFilter = '' | 'image' | 'video'

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} Ko`
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`
}

/** Every media item of the platform, filterable by establishment and class. */
export function AdminMediaPanel() {
  const [orgs, setOrgs] = useState<AdminOrganization[]>([])
  const [orgId, setOrgId] = useState('')
  const [classId, setClassId] = useState('')
  const [kind, setKind] = useState<KindFilter>('')
  const [items, setItems] = useState<AdminMedia[]>([])
  const [loading, setLoading] = useState(false)
  const [hasMore, setHasMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    listAdminOrganizations()
      .then(setOrgs)
      .catch((e: Error) => setError(e.message))
  }, [])

  const classes = useMemo(
    () => (orgId ? (orgs.find((o) => o.id === orgId)?.classes ?? []) : orgs.flatMap((o) => o.classes)),
    [orgs, orgId],
  )
  const orgName = useMemo(() => new Map(orgs.map((o) => [o.id, o.name])), [orgs])

  const load = useCallback(
    async (before?: string) => {
      setLoading(true)
      setError(null)
      try {
        const page = await listAdminMedia({
          organizationId: orgId || undefined,
          classId: classId || undefined,
          kind: kind || undefined,
          before,
          limit: PAGE_SIZE,
        })
        setItems((prev) => (before ? [...prev, ...page] : page))
        setHasMore(page.length === PAGE_SIZE)
      } catch (e) {
        setError((e as Error).message)
      } finally {
        setLoading(false)
      }
    },
    [orgId, classId, kind],
  )

  useEffect(() => {
    void load()
  }, [load])

  return (
    <section className="studio-panel admin-media">
      <div className="admin-media-head">
        <h2>Médias de la plateforme</h2>
        <div className="admin-media-filters">
          <label>
            Établissement
            <select
              className="studio-field"
              value={orgId}
              onChange={(e) => {
                setOrgId(e.target.value)
                setClassId('')
              }}
            >
              <option value="">Tous</option>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Classe
            <select className="studio-field" value={classId} onChange={(e) => setClassId(e.target.value)}>
              <option value="">Toutes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {orgId ? c.name : `${orgName.get(c.organizationId) ?? '—'} · ${c.name}`}
                  {c.archived ? ' (archivée)' : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            Type
            <select className="studio-field" value={kind} onChange={(e) => setKind(e.target.value as KindFilter)}>
              <option value="">Tous</option>
              <option value="image">Images</option>
              <option value="video">Vidéos</option>
            </select>
          </label>
        </div>
      </div>

      {error && <p role="alert">{error}</p>}
      {!loading && !error && items.length === 0 && <p>Aucun média pour ce filtre.</p>}

      <ul className="admin-media-grid">
        {items.map((m) => (
          <li key={m.id} className="admin-media-card">
            <a href={mediaUrl(m.id)} target="_blank" rel="noreferrer" className="admin-media-thumb">
              {m.kind === 'video' ? (
                <video src={mediaUrl(m.id)} muted preload="metadata" />
              ) : (
                <img src={mediaUrl(m.id)} alt={m.originalFilename} loading="lazy" />
              )}
              {!m.isPublic && <span className="admin-media-badge">Privé</span>}
            </a>
            <div className="admin-media-meta">
              <strong title={m.ownerEmail}>{m.ownerName}</strong>
              <small>{m.projectName}</small>
              <small>
                {new Date(m.createdAt).toLocaleDateString('fr-FR')} · {formatSize(m.sizeBytes)}
                {m.source === 'generation' ? ' · IA' : ''}
              </small>
            </div>
          </li>
        ))}
      </ul>

      {loading && <p role="status">Chargement…</p>}
      {hasMore && !loading && (
        <button type="button" className="studio-item admin-media-more" onClick={() => void load(items.at(-1)?.createdAt)}>
          Charger plus
        </button>
      )}
    </section>
  )
}
