import { useState } from 'react'
import { ExternalLink, Film, Play, Video } from 'lucide-react'
import { resourceUrl } from './LessonResource'
import { Button } from './ui'

export type LessonMediaBlock =
  | { type: 'image' | 'gif'; url: string; alt: string; caption: string }
  | { type: 'youtube'; url: string; title: string }

const youtubeOrigins = new Set([
  'https://youtube.com',
  'https://www.youtube.com',
  'https://m.youtube.com',
])

function youtubeStart(time: string) {
  if (/^\d+$/.test(time)) return Number(time)
  const parts = time.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i)
  return parts ? Number(parts[1] ?? 0) * 3600 + Number(parts[2] ?? 0) * 60 + Number(parts[3] ?? 0) : 0
}

export function youtubeVideo(value: string) {
  const url = resourceUrl(value)
  if (!url) return null

  const host = url.origin
  let id: string | null = null
  if (host === 'https://youtu.be') {
    id = url.pathname.match(/^\/([\w-]+)\/?$/)?.[1] ?? null
  } else if (youtubeOrigins.has(host) && url.pathname === '/watch') {
    id = url.searchParams.get('v')
  } else if (youtubeOrigins.has(host)) {
    id = url.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)\/?$/)?.[1] ?? null
  } else if (host === 'https://www.youtube-nocookie.com' || host === 'https://youtube-nocookie.com') {
    id = url.pathname.match(/^\/embed\/([\w-]+)\/?$/)?.[1] ?? null
  }
  if (!id || !/^[\w-]{11}$/.test(id)) return null

  const embed = new URL(`https://www.youtube-nocookie.com/embed/${id}`)
  const watch = new URL(`https://www.youtube.com/watch?v=${id}`)
  const start = youtubeStart(url.searchParams.get('t') ?? url.searchParams.get('start') ?? '')
  if (Number.isSafeInteger(start) && start > 0) {
    embed.searchParams.set('start', String(start))
    watch.searchParams.set('t', String(start))
  }
  return { embed: embed.href, watch: watch.href }
}

export function LessonMedia({ block }: { block: LessonMediaBlock }) {
  if (block.type === 'youtube') {
    const video = youtubeVideo(block.url)
    if (!video) return <p className="aula-media-message">Ajoutez un lien vers une vidéo YouTube.</p>
    return <YoutubePlayer key={video.embed} video={video} title={block.title.trim() || 'Vidéo YouTube'} />
  }

  const url = resourceUrl(block.url)
  if (!url) return <p className="aula-media-message">Ajoutez un lien HTTPS vers le fichier {block.type === 'gif' ? 'GIF' : 'image'}.</p>
  return <LessonImage key={url.href} url={url.href} alt={block.alt.trim()} caption={block.caption.trim()} animated={block.type === 'gif'} />
}

function LessonImage({ url, alt, caption, animated }: { url: string; alt: string; caption: string; animated: boolean }) {
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const visible = !animated || playing
  return <figure className="aula-resource">
    {failed ? <p className="aula-media-message">Le fichier ne s’affiche pas. <a href={url} target="_blank" rel="noopener noreferrer">Ouvrir le lien</a></p> :
      visible && <img className="aula-lesson-image" src={url} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />}
    {animated && !failed && <div className="aula-media-controls">
      {!visible && alt && <p className="text-sm">{alt}</p>}
      <Button onClick={() => setPlaying(current => !current)}><Film size={16} /> {playing ? 'Arrêter le GIF' : 'Afficher le GIF'}</Button>
    </div>}
    {caption && <figcaption className="aula-media-caption">{caption}</figcaption>}
  </figure>
}

function YoutubePlayer({ video, title }: { video: { embed: string; watch: string }; title: string }) {
  const [loaded, setLoaded] = useState(false)

  return <figure className="aula-resource">
    <figcaption className="aula-resource-header">
      <span className="aula-resource-icon"><Video size={20} aria-hidden /></span>
      <strong className="aula-resource-name">{title}</strong>
      <a href={video.watch} target="_blank" rel="noopener noreferrer" aria-label="Ouvrir la vidéo sur YouTube" title="Ouvrir sur YouTube"><ExternalLink size={16} /></a>
    </figcaption>
    {loaded ? <iframe className="aula-youtube-frame" src={video.embed} title={title}
      referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation"
      allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen /> :
      <div className="aula-resource-load"><Button onClick={() => setLoaded(true)}><Play size={16} /> Charger la vidéo YouTube</Button></div>}
  </figure>
}
