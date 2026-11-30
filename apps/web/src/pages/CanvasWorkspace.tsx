import { useState, type PointerEvent } from 'react'
import { useLocalDraft } from './useLocalDraft'

type Point = { x: number; y: number }
const tools = { select: 'Sélection', rectangle: 'Rectangle', ellipse: 'Ellipse', text: 'Texte', pen: 'Crayon' }
type Tool = keyof typeof tools
type Layer = Point & { width?: number; height?: number; id: string; kind: Exclude<Tool, 'select'>; color: string; text?: string; points?: Point[] }
type Gesture = { pointerId: number; start: Point; layer: Layer; drawing: boolean }

export function CanvasWorkspace() {
  const { value: layers, setValue: setLayers, saveFailed } = useLocalDraft<Layer[]>('epitaph.canvas.v1', [])
  const [tool, setTool] = useState<Tool>('select')
  const [activeId, setActiveId] = useState<string>()
  const [gesture, setGesture] = useState<Gesture>()
  const [color, setColor] = useState('#ad97ff')
  const active = layers.find(({ id }) => id === activeId)

  function updateLayer(id: string, change: Partial<Layer>) {
    setLayers((current) => current.map((layer) => layer.id === id ? { ...layer, ...change } : layer))
  }

  function point(event: PointerEvent<SVGSVGElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: (event.clientX - rect.left) * 800 / rect.width, y: (event.clientY - rect.top) * 480 / rect.height }
  }

  function start(event: PointerEvent<SVGSVGElement>) {
    if (event.button !== 0 || !event.isPrimary) return
    const location = point(event)
    if (tool === 'select') {
      const id = (event.target as Element).closest('[data-layer]')?.getAttribute('data-layer')
      const layer = layers.find((item) => item.id === id)
      setActiveId(layer?.id)
      if (!layer) return
      setGesture({ pointerId: event.pointerId, start: location, layer, drawing: false })
    } else {
      const layer: Layer = { ...location, id: crypto.randomUUID(), kind: tool, color }
      if (tool === 'text') layer.text = 'Texte'
      if (tool === 'pen') layer.points = [{ x: 0, y: 0 }]
      setActiveId(layer.id)
      if (tool !== 'pen') {
        layer.x = Math.min(layer.x, tool === 'text' ? 730 : 680)
        layer.y = Math.min(layer.y, tool === 'text' ? 450 : 408)
        setLayers((current) => [...current, layer])
        setTool('select')
        return
      }
      setGesture({ pointerId: event.pointerId, start: location, layer, drawing: true })
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function move(event: PointerEvent<SVGSVGElement>) {
    const current = point(event)
    setGesture((previous) => {
      if (!previous || previous.pointerId !== event.pointerId) return previous
      const { layer, start, drawing } = previous
      const x = current.x - start.x
      const y = current.y - start.y
      const next = drawing
        ? { ...layer, points: [...(layer.points ?? []), { x, y }] }
        : { ...layer, x: Math.max(0, Math.min(780, layer.x + x)), y: Math.max(0, Math.min(460, layer.y + y)) }
      return { ...previous, layer: next, start: drawing ? start : current }
    })
  }

  function finish(event: PointerEvent<SVGSVGElement>) {
    if (!gesture || gesture.pointerId !== event.pointerId) return
    if (gesture.drawing) setLayers((current) => [...current, gesture.layer])
    else updateLayer(gesture.layer.id, gesture.layer)
    setGesture(undefined)
  }

  const visibleLayers = gesture
    ? gesture.drawing
      ? [...layers, gesture.layer]
      : layers.map((layer) => layer.id === gesture.layer.id ? gesture.layer : layer)
    : layers

  return (
    <>
      <div className="intro">
        <div><h1>Canevas design</h1><p role="status">{saveFailed ? 'Sauvegarde locale indisponible.' : 'Enregistré dans ce navigateur.'}</p></div>
      </div>
      <div className="studio-columns studio-board-columns">
        <section className="studio-panel studio-board">
          <div className="studio-actions" role="group" aria-label="Outils du canevas">
            {(Object.keys(tools) as Tool[]).map((item) => (
              <button key={item} type="button" className="secondary" aria-pressed={tool === item} onClick={() => { setTool(item); if (item !== 'select') setActiveId(undefined) }}>{tools[item]}</button>
            ))}
            <label className="studio-color">Couleur <input type="color" value={active?.color ?? color} onChange={(event) => {
              const next = event.target.value
              setColor(next)
              if (active) updateLayer(active.id, { color: next })
            }} /></label>
          </div>
          <p>{tool === 'select' ? 'Sélectionnez un calque et faites-le glisser.' : tool === 'pen' ? 'Tracez à main levée sur le canevas.' : 'Cliquez sur le canevas pour placer l’élément.'}</p>
          <svg className="studio-surface" viewBox="0 0 800 480" preserveAspectRatio="none" role="img" aria-label="Canevas de design et de dessin" data-tool={tool}
            onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={() => setGesture(undefined)} onLostPointerCapture={() => setGesture(undefined)}>
            {visibleLayers.map((layer) => (
              <g key={layer.id} data-layer={layer.id} data-active={activeId === layer.id} transform={`translate(${layer.x} ${layer.y})`} color={layer.color}>
                {layer.kind === 'rectangle' && <rect width={layer.width ?? 120} height={layer.height ?? 72} rx="8" fill="currentColor" />}
                {layer.kind === 'ellipse' && <ellipse cx={(layer.width ?? 120) / 2} cy={(layer.height ?? 72) / 2} rx={(layer.width ?? 120) / 2} ry={(layer.height ?? 72) / 2} fill="currentColor" />}
                {layer.kind === 'text' && <text y="23" fontSize="24" fill="currentColor">{layer.text || 'Texte'}</text>}
                {layer.kind === 'pen' && (layer.points?.length === 1
                  ? <circle r="2" fill="currentColor" />
                  : <polyline fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" points={layer.points?.map(({ x, y }) => `${x},${y}`).join(' ')} />)}
              </g>
            ))}
          </svg>
        </section>
        <section className="studio-panel studio-list" aria-label="Calques">
          <h2>Calques</h2>
          {layers.length === 0 && <p>Ajoutez une forme, du texte ou un trait.</p>}
          {[...layers].reverse().map((layer) => (
            <button type="button" key={layer.id} className="studio-item" aria-pressed={activeId === layer.id} onClick={() => { setActiveId(layer.id); setTool('select') }}>
              {layer.kind === 'text' ? layer.text || 'Texte' : tools[layer.kind]}
            </button>
          ))}
          {active && (
            <>
              {active.kind === 'text' && <input className="studio-field" aria-label="Texte du calque" value={active.text} onChange={(event) => updateLayer(active.id, { text: event.target.value })} />}
              <div className="studio-geometry">
                {(['x', 'y', 'width', 'height'] as const).map((dimension) => {
                  const size = dimension === 'width' || dimension === 'height'
                  if (size && active.kind !== 'rectangle' && active.kind !== 'ellipse') return null
                  const min = size ? 1 : 0
                  const max = dimension === 'y' || dimension === 'height' ? 480 : 800
                  const labels = { x: 'X', y: 'Y', width: 'Largeur', height: 'Hauteur' }
                  return (
                    <label key={dimension}>{labels[dimension]}
                      <input className="studio-field" type="number" min={min} max={max} value={Math.round(active[dimension] ?? (dimension === 'width' ? 120 : 72))} onChange={(event) => {
                        const value = event.target.valueAsNumber
                        if (Number.isFinite(value)) updateLayer(active.id, { [dimension]: Math.max(min, Math.min(max, value)) })
                      }} />
                    </label>
                  )
                })}
              </div>
              <button type="button" className="secondary" onClick={() => {
                setLayers((current) => current.filter(({ id }) => id !== active.id))
                setActiveId(undefined)
              }}>Supprimer le calque</button>
            </>
          )}
        </section>
      </div>
    </>
  )
}
