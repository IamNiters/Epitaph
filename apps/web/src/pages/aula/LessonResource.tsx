import { useState } from 'react'
import { BookMarked, ExternalLink, FileText, Monitor, Play, Presentation, Terminal } from 'lucide-react'
import { Button } from './ui'

export type ResourceType = 'bookmark' | 'embed' | 'terminal'

export function resourceUrl(value: string) {
  try {
    const url = new URL(value.trim())
    return url.protocol === 'https:' && !url.username && !url.password ? url : null
  } catch {
    return null
  }
}

function googleResource(url: URL) {
  if (url.origin === 'https://docs.google.com' && url.pathname.startsWith('/presentation/')) return 'Google Slides'
  if (url.origin === 'https://drive.google.com') return 'Google Drive'
  return null
}

export function lessonEmbedUrl(url: URL) {
  const { origin, pathname } = url
  const slides = origin === 'https://docs.google.com' && pathname.match(/^\/presentation\/d\/(e\/)?([\w-]+)(?:\/|$)/)
  const file = origin === 'https://drive.google.com' && pathname.match(/^\/file\/d\/([\w-]+)(?:\/|$)/)
  const driveId = file ? file[1] : origin === 'https://drive.google.com' && pathname === '/open' ? url.searchParams.get('id') : null
  const pen = origin === 'https://codepen.io' && pathname.match(/^\/([\w-]+)\/pen\/([\w-]+)\/?$/)
  const sandbox = origin === 'https://codesandbox.io' && pathname.match(/^\/s\/([\w-]+)\/?$/)
  const frame = new URL(url)

  if (slides) {
    frame.pathname = `/presentation/d/${slides[1] ?? ''}${slides[2]}/embed`
    frame.hash = ''
  } else if (driveId && /^[\w-]+$/.test(driveId)) {
    frame.pathname = `/file/d/${driveId}/preview`
    frame.hash = ''
  } else if (pen) {
    frame.pathname = `/${pen[1]}/embed/${pen[2]}`
    frame.searchParams.set('default-tab', 'js,result')
  } else if (sandbox) {
    frame.pathname = `/embed/${sandbox[1]}`
  } else if (origin === 'https://stackblitz.com' && /^\/(edit|github)\//.test(pathname)) {
    frame.searchParams.set('embed', '1')
  } else if (origin === 'https://replit.com' && pathname.startsWith('/@')) {
    frame.searchParams.set('embed', 'true')
  }

  return frame.href
}

const interactiveOrigins = new Set([
  'https://codepen.io',
  'https://codesandbox.io',
  'https://stackblitz.com',
  'https://replit.com',
  'https://docs.google.com',
  'https://drive.google.com',
])

export function LessonResource({ type, title, url: value }: { type: ResourceType; title: string; url: string }) {
  const url = resourceUrl(value)
  if (!url) return null
  return <ResourceCard key={url.href} type={type} title={title.trim()} url={url} />
}

function ResourceCard({ type, title, url }: { type: ResourceType; title: string; url: URL }) {
  const [loaded, setLoaded] = useState(false)
  const google = googleResource(url)
  const label = google ?? (type === 'terminal' ? 'Terminal' : type === 'embed' ? 'Éditeur ou contenu intégré' : 'Lien web')
  const name = title || google || url.hostname
  const Icon = type === 'terminal' ? Terminal : google === 'Google Slides' ? Presentation : google ? FileText : type === 'embed' ? Monitor : BookMarked
  const allowSameOrigin = interactiveOrigins.has(url.origin) && url.origin !== window.location.origin
  const header = <>
    <span className="aula-resource-icon"><Icon size={20} aria-hidden /></span>
    <span className="aula-resource-name"><strong>{name}</strong><small>{label} · {url.hostname}</small></span>
  </>

  if (type === 'bookmark') return <a className="aula-resource aula-resource-header" href={url.href} target="_blank" rel="noopener noreferrer">
    {header}<ExternalLink size={16} aria-label="Ouvrir dans un nouvel onglet" />
  </a>

  return <figure className="aula-resource">
    <figcaption className="aula-resource-header">
      {header}
      <a href={url.href} target="_blank" rel="noopener noreferrer" title="Ouvrir dans un nouvel onglet" aria-label={`Ouvrir ${name} dans un nouvel onglet`}><ExternalLink size={16} /></a>
    </figcaption>
    {loaded ? <iframe className="aula-resource-frame" title={name} src={lessonEmbedUrl(url)} referrerPolicy="no-referrer"
      sandbox={allowSameOrigin ? 'allow-scripts allow-forms allow-same-origin' : 'allow-scripts allow-forms'} /> :
      <div className="aula-resource-load"><Button onClick={() => setLoaded(true)}><Play size={15} /> Charger {type === 'terminal' ? 'le terminal' : 'le contenu'}</Button></div>}
  </figure>
}
