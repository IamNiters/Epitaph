import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Hand, Maximize, Minus, Plus } from 'lucide-react'

type View = { x: number; y: number; scale: number }
type Props = {
  /** Natural image size; unknown until the image has loaded. */
  size?: { width: number; height: number }
  src: string
  children: ReactNode
}

const MAX_SCALE = 8
const MINIMAP = 168
const tool = 'size-8 inline-flex items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100 aria-pressed:bg-violet-500/20 aria-pressed:text-violet-700 dark:text-stone-300 dark:hover:bg-white/10 dark:aria-pressed:text-violet-200'

/**
 * Small pan & zoom canvas around the image: wheel zooms at the pointer, the
 * hand tool, Space, middle or right drag pan, and the minimap recenters.
 * Children are laid out over the image at its displayed size.
 */
export function Viewport({ size, src, children }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const [view, setView] = useState<View>({ x: 0, y: 0, scale: 1 })
  const [frame, setFrame] = useState({ width: 0, height: 0 })
  const [hand, setHand] = useState(false)
  const [space, setSpace] = useState(false)
  const pan = useRef<{ x: number; y: number; from: View } | null>(null)
  const fitted = useRef(false)

  const fitScale = size && frame.width ? Math.min(frame.width / size.width, frame.height / size.height) * 0.94 : 1
  const minScale = Math.min(fitScale * 0.5, 1)

  const fit = useCallback(() => {
    if (!size || !frame.width) return
    const scale = Math.min(frame.width / size.width, frame.height / size.height) * 0.94
    setView({ scale, x: (frame.width - size.width * scale) / 2, y: (frame.height - size.height * scale) / 2 })
  }, [size, frame])

  useLayoutEffect(() => {
    const element = box.current
    if (!element) return
    const observer = new ResizeObserver(([entry]) =>
      setFrame({ width: entry.contentRect.width, height: entry.contentRect.height }))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!fitted.current && size && frame.width) {
      fitted.current = true
      fit()
    }
  }, [size, frame, fit])

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !(e.target as HTMLElement).closest('input,textarea,select,[contenteditable]')) {
        e.preventDefault()
        setSpace(true)
      }
    }
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') setSpace(false) }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    setView((v) => {
      const scale = Math.min(MAX_SCALE, Math.max(minScale, v.scale * factor))
      const px = cx ?? frame.width / 2
      const py = cy ?? frame.height / 2
      return { scale, x: px - ((px - v.x) * scale) / v.scale, y: py - ((py - v.y) * scale) / v.scale }
    })
  }, [frame, minScale])

  // Non-passive wheel listener so the page does not scroll.
  useEffect(() => {
    const element = box.current
    if (!element) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = element.getBoundingClientRect()
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
        zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top)
      } else setView((v) => ({ ...v, x: v.x - e.deltaX }))
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [zoomAt])

  const panning = hand || space
  const visible = size && {
    x: -view.x / view.scale, y: -view.y / view.scale,
    width: frame.width / view.scale, height: frame.height / view.scale,
  }
  const mini = size ? MINIMAP / Math.max(size.width, size.height) : 0

  function recenter(clientX: number, clientY: number, target: HTMLElement) {
    if (!size) return
    const rect = target.getBoundingClientRect()
    const ix = ((clientX - rect.left) / rect.width) * size.width
    const iy = ((clientY - rect.top) / rect.height) * size.height
    setView((v) => ({ ...v, x: frame.width / 2 - ix * v.scale, y: frame.height / 2 - iy * v.scale }))
  }

  return (
    <div ref={box}
      className="relative h-full min-h-[320px] overflow-hidden rounded-xl bg-stone-100 dark:bg-stone-950"
      style={{
        backgroundImage: 'radial-gradient(rgba(148,134,185,.35) 1px, transparent 1px)',
        backgroundSize: `${20 * Math.max(0.5, Math.min(2, view.scale))}px ${20 * Math.max(0.5, Math.min(2, view.scale))}px`,
        backgroundPosition: `${view.x}px ${view.y}px`,
        cursor: pan.current ? 'grabbing' : panning ? 'grab' : undefined,
      }}
      onContextMenu={(e) => e.preventDefault()}
      onPointerDownCapture={(e) => {
        if (!(panning || e.button === 1 || e.button === 2)) return
        e.preventDefault()
        e.stopPropagation()
        pan.current = { x: e.clientX, y: e.clientY, from: view }
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        const p = pan.current
        if (p) setView({ ...p.from, x: p.from.x + e.clientX - p.x, y: p.from.y + e.clientY - p.y })
      }}
      onPointerUp={() => { pan.current = null }}
      onPointerCancel={() => { pan.current = null }}>
      <div className="absolute shadow-2xl" style={size
        ? { left: view.x, top: view.y, width: size.width * view.scale, height: size.height * view.scale, pointerEvents: panning ? 'none' : undefined }
        : { left: 0, top: 0, width: 1024, visibility: 'hidden' }}>
        {children}
      </div>

      <div className="absolute left-3 top-3 flex items-center gap-0.5 rounded-xl border border-stone-200 bg-white/90 p-1 shadow-sm backdrop-blur dark:border-white/10 dark:bg-stone-900/90"
        onPointerDownCapture={(e) => e.stopPropagation()}>
        <button type="button" className={tool} aria-pressed={hand} title="Déplacer la vue (ou maintenir Espace, clic molette ou clic droit)" aria-label="Déplacer la vue"
          onClick={() => setHand((h) => !h)}><Hand size={15} /></button>
        <button type="button" className={tool} title="Zoom arrière" aria-label="Zoom arrière" onClick={() => zoomAt(1 / 1.25)}><Minus size={15} /></button>
        <button type="button" className="h-8 min-w-12 rounded-lg px-1.5 text-[11px] font-medium tabular-nums hover:bg-stone-100 dark:hover:bg-white/10"
          title="Taille réelle (100 %)" onClick={() => zoomAt(1 / view.scale)}>{Math.round(view.scale * 100)} %</button>
        <button type="button" className={tool} title="Zoom avant" aria-label="Zoom avant" onClick={() => zoomAt(1.25)}><Plus size={15} /></button>
        <button type="button" className={tool} title="Ajuster à l’écran" aria-label="Ajuster à l’écran" onClick={fit}><Maximize size={15} /></button>
      </div>

      {size && visible && (
        <div className="absolute bottom-3 right-3 overflow-hidden rounded-lg border border-stone-200 bg-stone-900 shadow-lg dark:border-white/15"
          style={{ width: size.width * mini, height: size.height * mini }}
          aria-label="Minimap : cliquez pour recentrer"
          onPointerDownCapture={(e) => {
            e.stopPropagation()
            recenter(e.clientX, e.clientY, e.currentTarget)
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => { if (e.buttons & 1) recenter(e.clientX, e.clientY, e.currentTarget) }}>
          <img src={src} alt="" draggable={false} className="pointer-events-none size-full object-cover opacity-80" />
          <div className="pointer-events-none absolute border-2 border-violet-400 bg-violet-400/10"
            style={{
              left: Math.max(0, visible.x) * mini, top: Math.max(0, visible.y) * mini,
              width: Math.max(0, Math.min(size.width, visible.x + visible.width) - Math.max(0, visible.x)) * mini,
              height: Math.max(0, Math.min(size.height, visible.y + visible.height) - Math.max(0, visible.y)) * mini,
            }} />
        </div>
      )}
    </div>
  )
}
