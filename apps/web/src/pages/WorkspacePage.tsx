import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Aperture,
  ArrowDown,
  ArrowLeft,
  Film,
  FileText,
  PencilRuler,
  Image,
  LayoutGrid,
  LogOut,
  Network,
  Play,
  RotateCcw,
  Workflow,
  Type,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { previewStyle, readWorkspacePreview } from '../design-theme'

import { DocumentsWorkspace } from './DocumentsWorkspace'
import { CanvasWorkspace } from './CanvasWorkspace'

const viewTitles = {
  atelier: 'Atelier créatif',
  gallery: 'Galerie',
  documents: 'Documents et leçons',
  design: 'Canevas design',
}

const images = [
  { file: 'moodboard-blue.jpg', title: 'Moodboard bleu' },
  { file: 'abstract-orange.jpg', title: 'Abstraction orange' },
  { file: 'art-3d-cubes.jpg', title: 'Volumes 3D' },
  { file: 'cyberpunk-city.jpg', title: 'Ville cyberpunk' },
]

const asset = (file: string) => '/graphlab/' + file

interface WorkspaceLocationState {
  initialPrompt?: string
  selectedFile?: string
}

interface WorkspacePageProps {
  initialView: keyof typeof viewTitles
}

export function WorkspacePage({ initialView }: WorkspacePageProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const preview = user?.role === 'admin' ? readWorkspacePreview() : null

  const state = location.state as WorkspaceLocationState | null
  const [selected, setSelected] = useState(
    () => images.find((image) => image.file === state?.selectedFile) ?? images[0],
  )
  const [prompt, setPrompt] = useState(() => state?.initialPrompt ?? '')
  const [result, setResult] = useState<{ image: (typeof images)[number]; prompt: string } | null>(
    () => (state?.initialPrompt ? { image: images[0], prompt: state.initialPrompt } : null),
  )

  useEffect(() => {
    document.title = `EPITAPH — ${viewTitles[initialView]}`
  }, [initialView])

  useEffect(() => {
    if (state?.selectedFile) {
      const next = images.find((image) => image.file === state.selectedFile)
      if (next) {
        setSelected(next)
        setResult(null)
      }
    }
  }, [state?.selectedFile])

  useEffect(() => {
    if (state?.initialPrompt) {
      setPrompt(state.initialPrompt)
      setResult({ image: selected, prompt: state.initialPrompt })
    }
    // Only react when incoming navigation state changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.initialPrompt])

  function reset() {
    setSelected(images[0])
    setPrompt('')
    setResult(null)
  }

  return (
    <div className="epitaph-app" data-ep-theme={preview?.mode} style={preview ? previewStyle(preview.theme, preview.mode) : undefined}>
      {preview && <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=swap" />}
      <header className="top">
        <div className="top-left">
          <Link to="/" className="brand" aria-label="EPITAPH — Retour à l'accueil">
            <Aperture size={23} /> EPITAPH
          </Link>
          <Link to="/" className="back-link">
            <ArrowLeft size={15} />
            <span>Accueil</span>
          </Link>
        </div>

        <div className="top-right">
          {user?.role === 'admin' && <Link to="/admin" className="back-link">Administration</Link>}
          {user ? (
            <>
              <span className="local">
                <i /> {user.displayName}
              </span>
              <button
                type="button"
                className="secondary"
                onClick={signOut}
                title="Se déconnecter"
              >
                <LogOut size={15} />
              </button>
            </>
          ) : (
            <span className="local">
              <i /> Mode local
            </span>
          )}
        </div>
      </header>

      <div className="layout">
        <aside>
          <nav aria-label="Espace créatif">
            <Link
              to="/app"
              aria-current={initialView === 'atelier' ? 'page' : undefined}
            >
              <Network size={18} /> Atelier
            </Link>
            <Link
              to="/app/gallery"
              aria-current={initialView === 'gallery' ? 'page' : undefined}
            >
              <LayoutGrid size={18} /> Galerie
            </Link>
            <Link to="/app/documents" aria-current={initialView === 'documents' ? 'page' : undefined}>
              <FileText size={18} /> Documents
            </Link>
            <Link to="/app/design" aria-current={initialView === 'design' ? 'page' : undefined}>
              <PencilRuler size={18} /> Design
            </Link>
            <Link to="/apps/graphlabs/studio">
              <Workflow size={18} /> GraphLabs
            </Link>
          </nav>
        </aside>

        <main>
          {initialView === 'documents' && <DocumentsWorkspace />}
          {initialView === 'design' && <CanvasWorkspace />}
          {initialView === 'atelier' && (
            <>
              <div className="intro">
                <div>
                  <h1>Atelier créatif</h1>
                  <p>Choisissez une image, ajoutez une consigne et lancez un aperçu local.</p>
                </div>
                <button type="button" className="secondary" onClick={reset}>
                  <RotateCcw size={16} /> Réinitialiser
                </button>
              </div>
              <div className="workspace">
                <form
                  className="workflow"
                  onSubmit={(event) => {
                    event.preventDefault()
                    setResult({ image: selected, prompt: prompt.trim() })
                  }}
                >
                  <section className="node">
                    <label htmlFor="source">
                      <Image size={17} /> Image source
                    </label>
                    <select
                      id="source"
                      value={selected.file}
                      onChange={(event) =>
                        setSelected(
                          images.find((image) => image.file === event.target.value) ?? images[0],
                        )
                      }
                    >
                      {images.map((image) => (
                        <option key={image.file} value={image.file}>
                          {image.title}
                        </option>
                      ))}
                    </select>
                  </section>
                  <ArrowDown className="connector" size={18} aria-hidden="true" />
                  <section className="node">
                    <label htmlFor="prompt">
                      <Type size={17} /> Consigne
                    </label>
                    <textarea
                      id="prompt"
                      rows={3}
                      value={prompt}
                      onChange={(event) => setPrompt(event.target.value)}
                      placeholder="Ex. Une affiche minimaliste aux contrastes marqués"
                    />
                  </section>
                  <ArrowDown className="connector" size={18} aria-hidden="true" />
                  <section className="node">
                    <h2>
                      <Play size={16} /> Aperçu local
                    </h2>
                    <button className="primary" type="submit">
                      Lancer l’aperçu
                    </button>
                  </section>
                </form>
                <section className="result" aria-label="Résultat" aria-live="polite">
                  <div className="result-bar">
                    <h2>{result ? 'Résultat de la démo' : 'Image source'}</h2>
                    <span>Sans génération IA</span>
                  </div>
                  <img
                    className="preview"
                    src={asset((result?.image ?? selected).file)}
                    alt={(result?.image ?? selected).title}
                  />
                  <div className="caption">
                    <strong>{(result?.image ?? selected).title}</strong>
                    {result?.prompt && <p>{result.prompt}</p>}
                  </div>
                </section>
              </div>
            </>
          )}
          {initialView === 'gallery' && (
            <>
              <div className="intro">
                <div>
                  <h1>Galerie</h1>
                  <p>Médias de démonstration issus de GraphLab.</p>
                </div>
              </div>
              <div className="gallery">
                {images.map((image) => (
                  <article className="media" key={image.file}>
                    <img src={asset(image.file)} alt={image.title} loading="lazy" />
                    <div className="caption">
                      <strong>{image.title}</strong>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => {
                          setSelected(image)
                          setResult(null)
                          navigate('/app', { state: { selectedFile: image.file } })
                        }}
                      >
                        Utiliser
                      </button>
                    </div>
                  </article>
                ))}
                <article className="media">
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={asset('demo-video-1.mp4')}
                    aria-label="Vidéo de démonstration GraphLab"
                  />
                  <div className="caption">
                    <strong>
                      <Film size={16} /> Vidéo de démonstration
                    </strong>
                  </div>
                </article>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  )
}


