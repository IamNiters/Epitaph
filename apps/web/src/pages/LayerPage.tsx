import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowDown, ArrowLeft, ArrowUp, Download, Eye, EyeOff, ImagePlus, Layers, Moon, Square, Sun, Trash2, Type } from 'lucide-react'
import { Link } from 'react-router-dom'
import { defaults, previewStyle, readWorkspacePreview, type Mode } from '../design-theme'
import { useAuth } from '../context/AuthContext'
import '../styles/layer.css'

const width = 1200
const height = 800
const themeKey = 'epitaph.landing.theme'
type Common = { id: string; name: string; x: number; y: number; opacity: number; visible: boolean }
type Layer = Common & (
  | { kind: 'image'; image: HTMLImageElement; brightness: number; contrast: number; saturation: number }
  | { kind: 'text'; text: string; color: string }
  | { kind: 'shape'; color: string }
)

function layerBase(name: string, x: number, y: number): Common {
  return { id: crypto.randomUUID(), name, x, y, opacity: 100, visible: true }
}

async function loadImage(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

function layerSize(layer: Layer, context: CanvasRenderingContext2D) {
  if (layer.kind === 'image') {
    const scale = Math.min(width / layer.image.naturalWidth, height / layer.image.naturalHeight)
    return { w: layer.image.naturalWidth * scale, h: layer.image.naturalHeight * scale }
  }
  if (layer.kind === 'shape') return { w: 340, h: 220 }
  context.font = '700 80px Manrope, Inter, sans-serif'
  return { w: context.measureText(layer.text).width, h: 100 }
}

function paint(canvas: HTMLCanvasElement, layers: Layer[]) {
  const context = canvas.getContext('2d')
  if (!context) return
  context.clearRect(0, 0, width, height)
  for (const layer of layers) {
    if (!layer.visible) continue
    context.save()
    context.globalAlpha = layer.opacity / 100
    const { w, h } = layerSize(layer, context)
    const x = layer.x - w / 2
    const y = layer.y - h / 2
    if (layer.kind === 'image') {
      context.filter = `brightness(${layer.brightness}%) contrast(${layer.contrast}%) saturate(${layer.saturation}%)`
      context.drawImage(layer.image, x, y, w, h)
    } else {
      context.fillStyle = layer.color
      if (layer.kind === 'text') {
        context.textBaseline = 'middle'
        context.fillText(layer.text, x, layer.y)
      } else {
        context.fillRect(x, y, w, h)
      }
    }
    context.restore()
  }
}

function initialMode(): Mode {
  try {
    const saved = localStorage.getItem(themeKey)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // Use the system preference when storage is unavailable.
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function LayerPage() {
  const { user } = useAuth()
  const preview = user?.role === 'admin' ? readWorkspacePreview() : null
  const [mode, setMode] = useState(initialMode)
  const [layers, setLayers] = useState<Layer[]>([])
  const [selectedId, setSelectedId] = useState<string>()
  const [message, setMessage] = useState('')
  const canvas = useRef<HTMLCanvasElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const drag = useRef<{ id: string; pointer: number; offsetX: number; offsetY: number } | null>(null)
  const selected = layers.find((layer) => layer.id === selectedId)
  const currentMode = preview?.mode ?? mode

  useEffect(() => {
    document.title = 'Layer — EPITAPH STUDIOS'
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    if (canvas.current) paint(canvas.current, layers)
  }, [layers])

  function add(layer: Layer) {
    setLayers((current) => [...current, layer])
    setSelectedId(layer.id)
    setMessage('')
  }

  async function addImage(src: string, name: string) {
    try {
      const image = await loadImage(src)
      add({ ...layerBase(name, width / 2, height / 2), kind: 'image', image, brightness: 100, contrast: 100, saturation: 100 })
    } catch {
      setMessage('Impossible de lire cette image.')
    }
  }

  async function importFile(file?: File) {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) {
      setMessage('Choisissez une image PNG, JPEG ou WebP de 20 Mo maximum.')
      return
    }
    const url = URL.createObjectURL(file)
    try {
      await addImage(url, file.name)
    } finally {
      URL.revokeObjectURL(url)
    }
  }

  function edit(id: string, change: (layer: Layer) => Layer) {
    setLayers((current) => current.map((layer) => layer.id === id ? change(layer) : layer))
  }

  function reorder(id: string, direction: number) {
    setLayers((current) => {
      const from = current.findIndex((layer) => layer.id === id)
      const to = from + direction
      if (from < 0 || to < 0 || to >= current.length) return current
      const next = [...current]
      next[from] = current[to]
      next[to] = current[from]
      return next
    })
  }

  function coordinates(event: PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: (event.clientX - rect.left) * width / rect.width, y: (event.clientY - rect.top) * height / rect.height }
  }

  function startMove(event: PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0 || !event.isPrimary) return
    const context = event.currentTarget.getContext('2d')
    if (!context) return
    const { x, y } = coordinates(event)
    const hit = [...layers].reverse().find((layer) => {
      const { w, h } = layerSize(layer, context)
      return layer.visible && layer.opacity > 0 && Math.abs(layer.x - x) <= w / 2 && Math.abs(layer.y - y) <= h / 2
    })
    setSelectedId(hit?.id)
    if (!hit) return
    drag.current = { id: hit.id, pointer: event.pointerId, offsetX: hit.x - x, offsetY: hit.y - y }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const active = drag.current
    if (!active || active.pointer !== event.pointerId) return
    const { x, y } = coordinates(event)
    edit(active.id, (layer) => ({ ...layer, x: Math.round(Math.max(0, Math.min(width, x + active.offsetX))), y: Math.round(Math.max(0, Math.min(height, y + active.offsetY))) }))
  }

  function exportPng() {
    canvas.current?.toBlob((blob) => {
      if (!blob) {
        setMessage('Impossible de produire le fichier PNG.')
        return
      }
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'epitaph-layer.png'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    }, 'image/png')
  }

  return (
    <div className="epitaph-landing layer-editor" data-theme={currentMode} style={previewStyle(preview?.theme ?? defaults, currentMode)}>
      <header className="layer-header">
        <Link className="layer-home" to="/"><ArrowLeft size={16} /> EPITAPH STUDIOS</Link>
        <div className="layer-header-actions">
          <button type="button" className="layer-icon" disabled={!!preview} aria-label={currentMode === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'} onClick={() => setMode(currentMode === 'dark' ? 'light' : 'dark')}>
            {currentMode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button type="button" className="layer-button layer-primary" disabled={!layers.some((layer) => layer.visible)} onClick={exportPng}><Download size={17} /> Exporter PNG</button>
        </div>
      </header>
      <main className="layer-main">
        <div className="layer-intro">
          <span className="layer-mark"><Layers size={26} /></span>
          <div><h1>Layer</h1><p>Éditeur graphique</p></div>
        </div>
        <div className="layer-workbench">
          <section className="layer-work" aria-label="Composition">
            <div className="layer-toolbar" role="group" aria-label="Ajouter un calque">
              <input ref={input} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
                const file = event.currentTarget.files?.[0]
                event.currentTarget.value = ''
                void importFile(file)
              }} />
              <button type="button" className="layer-button" onClick={() => input.current?.click()}><ImagePlus size={17} /> Importer</button>
              <button type="button" className="layer-button" onClick={() => add({ ...layerBase('Texte', 600, 400), kind: 'text', text: 'Votre titre', color: '#202020' })}><Type size={17} /> Texte</button>
              <button type="button" className="layer-button" onClick={() => add({ ...layerBase('Rectangle', 600, 400), kind: 'shape', color: '#ffc6ae' })}><Square size={17} /> Rectangle</button>
            </div>
            <div className="layer-stage">
              <canvas ref={canvas} width={width} height={height} aria-label="Composition graphique de 1 200 par 800 pixels"
                onPointerDown={startMove} onPointerMove={move}
                onLostPointerCapture={() => { drag.current = null }} />
              {layers.length === 0 && (
                <div className="layer-empty">
                  <p>Importez une image ou essayez un exemple GraphLab.</p>
                  <button type="button" className="layer-button" onClick={() => void addImage('/graphlab/abstract-orange.jpg', 'Abstraction orange')}>Charger l’exemple</button>
                </div>
              )}
            </div>
            <div className="layer-footer"><span>1 200 × 800 px</span><span>{layers.length} {layers.length > 1 ? 'calques' : 'calque'}</span></div>
            {message && <p role="status" className="layer-message">{message}</p>}
          </section>
          <aside className="layer-inspector" aria-label="Calques et réglages">
            <section>
              <h2><Layers size={17} /> Calques</h2>
              {layers.length === 0 && <p>Aucun calque.</p>}
              <ul className="layer-list">
                {[...layers].reverse().map((layer) => (
                  <li key={layer.id} data-selected={layer.id === selectedId}>
                    <button className="layer-select" type="button" aria-pressed={layer.id === selectedId} onClick={() => setSelectedId(layer.id)}>{layer.name}</button>
                    <button type="button" className="layer-icon" aria-label={`${layer.visible ? 'Masquer' : 'Afficher'} ${layer.name}`} onClick={() => edit(layer.id, (item) => ({ ...item, visible: !item.visible }))}>
                      {layer.visible ? <Eye size={16} /> : <EyeOff size={16} />}
                    </button>
                  </li>
                ))}
              </ul>
              {selected && <div className="layer-order">
                <button type="button" className="layer-icon" title="Monter" aria-label="Monter le calque" disabled={layers.at(-1)?.id === selected.id} onClick={() => reorder(selected.id, 1)}><ArrowUp size={16} /></button>
                <button type="button" className="layer-icon" title="Descendre" aria-label="Descendre le calque" disabled={layers[0]?.id === selected.id} onClick={() => reorder(selected.id, -1)}><ArrowDown size={16} /></button>
                <button type="button" className="layer-icon" title="Supprimer" aria-label="Supprimer le calque" onClick={() => {
                  setLayers((current) => current.filter(({ id }) => id !== selected.id))
                  setSelectedId(undefined)
                }}><Trash2 size={16} /></button>
              </div>}
            </section>
            <section className="layer-settings">
              <h2>Propriétés</h2>
              {selected ? (
                <>
                  <div className="layer-position">
                    {(['x', 'y'] as const).map((axis) => <label key={axis}>{axis.toUpperCase()}<input type="number" min={0} max={axis === 'x' ? width : height} value={selected[axis]} onChange={(event) => {
                      const value = event.currentTarget.valueAsNumber
                      const max = axis === 'x' ? width : height
                      if (Number.isFinite(value)) edit(selected.id, (item) => ({ ...item, [axis]: Math.min(max, Math.max(0, value)) }))
                    }} /></label>)}
                  </div>
                  <label>Opacité <output>{selected.opacity}%</output><input type="range" min={0} max={100} value={selected.opacity} onChange={(event) => {
                    const opacity = event.currentTarget.valueAsNumber
                    edit(selected.id, (item) => ({ ...item, opacity }))
                  }} /></label>
                  {selected.kind === 'image' ? (
                    ([['brightness', 'Luminosité'], ['contrast', 'Contraste'], ['saturation', 'Saturation']] as const).map(([field, label]) => (
                      <label key={field}>{label} <output>{selected[field]}%</output><input type="range" min={0} max={200} value={selected[field]} onChange={(event) => {
                        const value = event.currentTarget.valueAsNumber
                        edit(selected.id, (item) => item.kind === 'image' ? { ...item, [field]: value } : item)
                      }} /></label>
                    ))
                  ) : (
                    <>
                      <label>Couleur<input type="color" value={selected.color} onChange={(event) => {
                        const color = event.currentTarget.value
                        edit(selected.id, (item) => item.kind === 'image' ? item : { ...item, color })
                      }} /></label>
                      {selected.kind === 'text' && <label>Texte<input type="text" maxLength={100} value={selected.text} onChange={(event) => {
                        const text = event.currentTarget.value
                        edit(selected.id, (item) => item.kind === 'text' ? { ...item, text } : item)
                      }} /></label>}
                    </>
                  )}
                </>
              ) : <p>Sélectionnez un calque.</p>}
            </section>
          </aside>
        </div>
      </main>
    </div>
  )
}
