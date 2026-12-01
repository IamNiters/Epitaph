import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from 'react'
import {
  ArrowLeftRight,
  Contrast,
  Droplets,
  Film,
  Focus,
  Layers,
  Maximize2,
  Minus,
  Palette,
  Plus,
  RotateCcw,
  Sparkles,
  SunMedium,
  Wand2,
  ZoomIn,
} from 'lucide-react'
import type { Editor, FilterKind } from './editor'
import { ADJUSTMENTS, clamp, ctx2d } from './model'
import { composite } from './render'

// =========================================================================================
// 1. RulersOverlay — Photopea / Photoshop pixel rulers synced to e.view & e.cursor
// =========================================================================================

interface RulersOverlayProps {
  editor: Editor
  width: number
  height: number
  revision: number
}

function chooseStep(zoom: number): { major: number; minor: number } {
  const candidates = [5, 10, 25, 50, 100, 200, 250, 500, 1000, 2000]
  for (const major of candidates) {
    if (major * zoom >= 58) {
      const minor = major >= 100 ? major / 5 : major >= 25 ? major / 5 : major / 2
      return { major, minor }
    }
  }
  return { major: 2000, minor: 500 }
}

export function RulersOverlay({ editor: e, width, height, revision }: RulersOverlayProps) {
  const hRef = useRef<HTMLCanvasElement>(null)
  const vRef = useRef<HTMLCanvasElement>(null)
  const cursor = useSyncExternalStore(e.subscribeCursor, e.getCursor)

  useEffect(() => {
    const hCanvas = hRef.current
    const vCanvas = vRef.current
    if (!hCanvas || !vCanvas || width <= 20 || height <= 20) return

    const dpr = window.devicePixelRatio || 1
    const rw = Math.max(1, width - 20)
    const rh = Math.max(1, height - 20)
    const hbw = Math.max(1, Math.round(rw * dpr))
    const hbh = Math.max(1, Math.round(20 * dpr))
    const vbw = Math.max(1, Math.round(20 * dpr))
    const vbh = Math.max(1, Math.round(rh * dpr))

    if (hCanvas.width !== hbw || hCanvas.height !== hbh) {
      hCanvas.width = hbw
      hCanvas.height = hbh
    }
    if (vCanvas.width !== vbw || vCanvas.height !== vbh) {
      vCanvas.width = vbw
      vCanvas.height = vbh
    }

    const styles = getComputedStyle(hCanvas)
    const tickColor = styles.getPropertyValue('--ls-ruler-tick').trim() || 'rgba(128,128,128,0.4)'
    const textColor = styles.getPropertyValue('--ls-ruler-text').trim() || 'rgba(128,128,128,0.75)'
    const accent = styles.getPropertyValue('--ls-accent').trim() || '#ff8265'

    const { zoom, x: vx, y: vy } = e.view
    const { major, minor } = chooseStep(zoom)

    // Horizontal ruler (starts at screen x = 20)
    const hc = ctx2d(hCanvas)
    hc.setTransform(hbw / rw, 0, 0, hbh / 20, 0, 0)
    hc.clearRect(0, 0, rw, 20)
    hc.strokeStyle = tickColor
    hc.fillStyle = textColor
    hc.font = '500 9px Manrope, system-ui, sans-serif'
    hc.textBaseline = 'top'

    const startDocX = Math.floor((20 - vx) / zoom / minor) * minor
    const endDocX = Math.ceil((width - vx) / zoom / minor) * minor
    hc.beginPath()
    for (let dx = startDocX; dx <= endDocX; dx += minor) {
      const sx = dx * zoom + vx - 20
      if (sx < -2 || sx > rw + 2) continue
      const isMajor = Math.abs(Math.round(dx) % major) < 0.001
      const tickH = isMajor ? 10 : 5
      hc.moveTo(Math.round(sx) + 0.5, 20)
      hc.lineTo(Math.round(sx) + 0.5, 20 - tickH)
      if (isMajor) {
        hc.fillText(String(Math.round(dx)), Math.round(sx) + 3, 2)
      }
    }
    hc.stroke()

    if (cursor) {
      const cx = cursor.x * zoom + vx - 20
      if (cx >= 0 && cx <= rw) {
        hc.strokeStyle = accent
        hc.lineWidth = 1.25
        hc.beginPath()
        hc.moveTo(cx, 0)
        hc.lineTo(cx, 20)
        hc.stroke()
        hc.lineWidth = 1
      }
    }

    // Vertical ruler (starts at screen y = 20)
    const vc = ctx2d(vCanvas)
    vc.setTransform(vbw / 20, 0, 0, vbh / rh, 0, 0)
    vc.clearRect(0, 0, 20, rh)
    vc.strokeStyle = tickColor
    vc.fillStyle = textColor
    vc.font = '500 9px Manrope, system-ui, sans-serif'
    vc.textBaseline = 'top'

    const startDocY = Math.floor((20 - vy) / zoom / minor) * minor
    const endDocY = Math.ceil((height - vy) / zoom / minor) * minor
    vc.beginPath()
    for (let dy = startDocY; dy <= endDocY; dy += minor) {
      const sy = dy * zoom + vy - 20
      if (sy < -2 || sy > rh + 2) continue
      const isMajor = Math.abs(Math.round(dy) % major) < 0.001
      const tickW = isMajor ? 10 : 5
      vc.moveTo(20, Math.round(sy) + 0.5)
      vc.lineTo(20 - tickW, Math.round(sy) + 0.5)
      if (isMajor) {
        vc.save()
        vc.translate(2, Math.round(sy) + 3)
        vc.rotate(-Math.PI / 2)
        vc.fillText(String(Math.round(dy)), -24, 0)
        vc.restore()
      }
    }
    vc.stroke()

    if (cursor) {
      const cy = cursor.y * zoom + vy - 20
      if (cy >= 0 && cy <= rh) {
        vc.strokeStyle = accent
        vc.lineWidth = 1.25
        vc.beginPath()
        vc.moveTo(0, cy)
        vc.lineTo(20, cy)
        vc.stroke()
        vc.lineWidth = 1
      }
    }
  }, [e, e.view.x, e.view.y, e.view.zoom, cursor?.x, cursor?.y, width, height, revision])

  return (
    <>
      <div className="ls-ruler-corner" aria-hidden="true">
        px
      </div>
      <canvas ref={hRef} className="ls-ruler-h" aria-hidden="true" />
      <canvas ref={vRef} className="ls-ruler-v" aria-hidden="true" />
    </>
  )
}

// =========================================================================================
// 2. ColorSwatchesPanel — Interactive HSV picker + HEX/RGB + EPITAPH Swatches
// =========================================================================================

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim()
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean.padEnd(6, '0').slice(0, 6)
  const n = parseInt(full, 16)
  if (Number.isNaN(n)) return [0, 0, 0]
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0'))
      .join('')
  )
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const d = max - min
  let h = 0
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6
    else if (max === gn) h = (bn - rn) / d + 2
    else h = (rn - gn) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  const s = max === 0 ? 0 : d / max
  return [h, s, max]
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = v - c
  let rn = 0
  let gn = 0
  let bn = 0
  if (h < 60) [rn, gn, bn] = [c, x, 0]
  else if (h < 120) [rn, gn, bn] = [x, c, 0]
  else if (h < 180) [rn, gn, bn] = [0, c, x]
  else if (h < 240) [rn, gn, bn] = [0, x, c]
  else if (h < 300) [rn, gn, bn] = [x, 0, c]
  else [rn, gn, bn] = [c, 0, x]
  return [Math.round((rn + m) * 255), Math.round((gn + m) * 255), Math.round((bn + m) * 255)]
}

const STUDIO_SWATCHES = [
  // EPITAPH signature palette
  '#1c1b1a',
  '#44423f',
  '#8a8784',
  '#d7d4ce',
  '#f7f7f5',
  '#ffffff',
  '#ff8265',
  '#ffc5b1',
  '#ffd9c9',
  // Pastel & studio accents
  '#b9e8ce',
  '#22c55e',
  '#0d9488',
  '#c5e5fb',
  '#3b82f6',
  '#6366f1',
  '#ddd2fa',
  '#a855f7',
  '#ec4899',
  // Warm editorial tones
  '#ef4444',
  '#f97316',
  '#f59e0b',
  '#fde047',
  '#84cc16',
  '#06b6d4',
  '#7c2d12',
  '#1e293b',
  '#000000',
]

export function ColorSwatchesPanel({ editor: e }: { editor: Editor }) {
  const [slot, setSlot] = useState<'fg' | 'bg'>('fg')
  const [recent, setRecent] = useState<string[]>(['#1c1b1a', '#ff8265', '#ffc5b1', '#b9e8ce', '#ddd2fa', '#c5e5fb'])
  const svRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)

  const currentHex = slot === 'fg' ? e.fg : e.bg
  const [r, g, b] = useMemo(() => hexToRgb(currentHex), [currentHex])
  const [h, s, v] = useMemo(() => rgbToHsv(r, g, b), [r, g, b])
  const [hue, setHue] = useState(h)
  const [hexDraft, setHexDraft] = useState(currentHex)

  useEffect(() => {
    setHexDraft(currentHex)
    if (s > 0.01 && v > 0.01) setHue(h)
  }, [currentHex, h, s, v])

  function applyColor(hex: string, recordRecent = false) {
    e.setColor(slot, hex)
    if (recordRecent) {
      setRecent((prev) => [hex, ...prev.filter((c) => c.toLowerCase() !== hex.toLowerCase())].slice(0, 9))
    }
  }

  function pickSV(ev: ReactPointerEvent<HTMLDivElement>) {
    const el = svRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const ns = clamp((ev.clientX - rect.left) / rect.width, 0, 1)
    const nv = clamp(1 - (ev.clientY - rect.top) / rect.height, 0, 1)
    const [nr, ng, nb] = hsvToRgb(hue, ns, nv)
    applyColor(rgbToHex(nr, ng, nb))
  }

  const pureHueHex = useMemo(() => {
    const [hr, hg, hb] = hsvToRgb(hue, 1, 1)
    return rgbToHex(hr, hg, hb)
  }, [hue])

  return (
    <div className="ls-color-panel">
      {/* 2D Saturation / Value Pad */}
      <div
        ref={svRef}
        className="ls-sv-box"
        style={{
          background: `linear-gradient(0deg, #000, transparent), linear-gradient(90deg, #fff, ${pureHueHex})`,
        }}
        onPointerDown={(ev) => {
          dragging.current = true
          ev.currentTarget.setPointerCapture(ev.pointerId)
          pickSV(ev)
        }}
        onPointerMove={(ev) => {
          if (dragging.current) pickSV(ev)
        }}
        onPointerUp={() => {
          if (dragging.current) {
            dragging.current = false
            applyColor(currentHex, true)
          }
        }}
      >
        <span className="ls-sv-cursor" style={{ left: `${s * 100}%`, top: `${(1 - v) * 100}%` }} />
      </div>

      {/* Hue Slider */}
      <input
        type="range"
        className="ls-hue-slider"
        aria-label="Teinte"
        min={0}
        max={359}
        value={Math.round(hue)}
        onChange={(ev) => {
          const nextH = Number(ev.target.value)
          setHue(nextH)
          const [nr, ng, nb] = hsvToRgb(nextH, Math.max(s, 0.05), Math.max(v, 0.1))
          applyColor(rgbToHex(nr, ng, nb))
        }}
      />

      {/* FG / BG Chips + HEX + Swap/Reset */}
      <div className="ls-color-inputs">
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <button
            type="button"
            className="ls-color-chip-btn"
            style={{ background: e.fg }}
            data-active={slot === 'fg'}
            title="Couleur de premier plan"
            aria-label="Modifier la couleur de premier plan"
            onClick={() => setSlot('fg')}
          />
          <button
            type="button"
            className="ls-color-chip-btn"
            style={{ background: e.bg }}
            data-active={slot === 'bg'}
            title="Couleur d’arrière-plan"
            aria-label="Modifier la couleur d’arrière-plan"
            onClick={() => setSlot('bg')}
          />
        </div>
        <input
          type="text"
          className="ls-field"
          style={{ width: '100%', fontFamily: 'ui-monospace, monospace', fontSize: 11 }}
          aria-label="Code couleur HEX"
          value={hexDraft}
          onChange={(ev) => {
            const val = ev.target.value
            setHexDraft(val)
            if (/^#[0-9a-fA-F]{6}$/.test(val)) applyColor(val, true)
          }}
        />
        <div style={{ display: 'inline-flex', gap: 2 }}>
          <button type="button" className="ls-icon" title="Intervertir (X)" aria-label="Intervertir les couleurs" onClick={() => e.swapColors()}>
            <ArrowLeftRight size={13} />
          </button>
          <button type="button" className="ls-icon" title="Noir / Blanc (D)" aria-label="Réinitialiser les couleurs" onClick={() => e.resetColors()}>
            <RotateCcw size={13} />
          </button>
        </div>
      </div>

      {/* RGB fine sliders */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
        {(
          [
            ['R', r, (val: number) => applyColor(rgbToHex(val, g, b))],
            ['V', g, (val: number) => applyColor(rgbToHex(r, val, b))],
            ['B', b, (val: number) => applyColor(rgbToHex(r, g, val))],
          ] as const
        ).map(([label, val, onChange]) => (
          <label key={label} style={{ display: 'flex', alignItems: 'center', gap: 4, color: 'var(--ls-muted)', fontSize: 10.5 }}>
            {label}
            <input
              type="number"
              className="ls-field"
              style={{ width: '100%', padding: '2px 4px', fontSize: 11 }}
              min={0}
              max={255}
              value={val}
              onChange={(ev) => onChange(clamp(Number(ev.target.value), 0, 255))}
            />
          </label>
        ))}
      </div>

      {/* Curated EPITAPH Nuancier */}
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ls-muted)', marginBottom: 5 }}>
          Nuancier Studio
        </div>
        <div className="ls-swatch-grid">
          {STUDIO_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              className="ls-swatch-cell"
              style={{ background: hex }}
              title={`${hex.toUpperCase()} — Clic : ${slot === 'fg' ? 'premier plan' : 'arrière-plan'}`}
              aria-label={`Choisir la couleur ${hex}`}
              onClick={() => applyColor(hex, true)}
            />
          ))}
        </div>
      </div>

      {/* Recent Colors */}
      {recent.length > 0 && (
        <div>
          <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ls-muted)', marginBottom: 5 }}>
            Récentes
          </div>
          <div className="ls-swatch-grid">
            {recent.map((hex) => (
              <button
                key={hex}
                type="button"
                className="ls-swatch-cell"
                style={{ background: hex }}
                title={hex.toUpperCase()}
                aria-label={`Couleur récente ${hex}`}
                onClick={() => applyColor(hex, false)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// =========================================================================================
// 3. NavigatorInfoPanel — Live interactive minimap + zoom slider + document telemetry
// =========================================================================================

interface NavigatorInfoPanelProps {
  editor: Editor
  revision: number
  onZoom: (factor: number) => void
  onFit: (actualPixels?: boolean) => void
}

export function NavigatorInfoPanel({ editor: e, revision, onZoom, onFit }: NavigatorInfoPanelProps) {
  const miniRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const cursor = useSyncExternalStore(e.subscribeCursor, e.getCursor)

  const maxW = 248
  const maxH = 108
  const scale = Math.min(maxW / Math.max(1, e.doc.width), maxH / Math.max(1, e.doc.height))
  const thumbW = Math.max(12, Math.round(e.doc.width * scale))
  const thumbH = Math.max(12, Math.round(e.doc.height * scale))

  useEffect(() => {
    const canvas = miniRef.current
    if (!canvas) return
    canvas.width = e.doc.width
    canvas.height = e.doc.height
    composite(canvas, e.doc)
  }, [e, revision])

  const vpEl = typeof document !== 'undefined' ? document.querySelector('.ls-viewport') : null
  const vpW = vpEl?.clientWidth ?? 900
  const vpH = vpEl?.clientHeight ?? 600

  // Viewport rectangle in minimap coordinates
  const docLeft = -e.view.x / e.view.zoom
  const docTop = -e.view.y / e.view.zoom
  const docVisW = vpW / e.view.zoom
  const docVisH = vpH / e.view.zoom

  const rectLeft = clamp(docLeft * scale, 0, thumbW)
  const rectTop = clamp(docTop * scale, 0, thumbH)
  const rectRight = clamp((docLeft + docVisW) * scale, 0, thumbW)
  const rectBottom = clamp((docTop + docVisH) * scale, 0, thumbH)

  function centerAt(ev: ReactPointerEvent<HTMLDivElement>) {
    const wrap = miniRef.current?.getBoundingClientRect()
    if (!wrap) return
    const mx = clamp(ev.clientX - wrap.left, 0, wrap.width)
    const my = clamp(ev.clientY - wrap.top, 0, wrap.height)
    const docX = mx / scale
    const docY = my / scale
    e.setView({
      zoom: e.view.zoom,
      x: vpW / 2 - docX * e.view.zoom,
      y: vpH / 2 - docY * e.view.zoom,
    })
  }

  return (
    <div className="ls-nav-panel">
      <div
        ref={stageRef}
        className="ls-nav-stage"
        title="Cliquez ou glissez pour déplacer la vue"
        onPointerDown={(ev) => {
          dragging.current = true
          ev.currentTarget.setPointerCapture(ev.pointerId)
          centerAt(ev)
        }}
        onPointerMove={(ev) => {
          if (dragging.current) centerAt(ev)
        }}
        onPointerUp={() => {
          dragging.current = false
        }}
      >
        <div className="ls-nav-canvas-wrap" style={{ width: thumbW, height: thumbH }}>
          <canvas ref={miniRef} style={{ width: thumbW, height: thumbH, display: 'block' }} />
          <div
            className="ls-nav-rect"
            style={{
              left: rectLeft,
              top: rectTop,
              width: Math.max(8, rectRight - rectLeft),
              height: Math.max(8, rectBottom - rectTop),
            }}
          />
        </div>
      </div>

      {/* Zoom bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <button type="button" className="ls-icon" title="Zoom arrière" aria-label="Zoom arrière" onClick={() => onZoom(0.8)}>
          <Minus size={13} />
        </button>
        <input
          type="range"
          aria-label="Niveau de zoom"
          min={10}
          max={400}
          value={clamp(Math.round(e.view.zoom * 100), 10, 400)}
          onChange={(ev) => {
            const targetZoom = Number(ev.target.value) / 100
            e.zoomAt(targetZoom / e.view.zoom, vpW / 2, vpH / 2)
          }}
          style={{ flex: 1, accentColor: 'var(--ls-accent)' }}
        />
        <button type="button" className="ls-icon" title="Zoom avant" aria-label="Zoom avant" onClick={() => onZoom(1.25)}>
          <Plus size={13} />
        </button>
        <span style={{ width: 38, textAlign: 'right', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{Math.round(e.view.zoom * 100)}%</span>
      </div>

      <div style={{ display: 'flex', gap: 6 }}>
        <button type="button" className="ls-btn" style={{ flex: 1 }} onClick={() => onFit(false)}>
          <Maximize2 size={12} /> Ajuster
        </button>
        <button type="button" className="ls-btn" style={{ flex: 1 }} onClick={() => onFit(true)}>
          <ZoomIn size={12} /> 100 %
        </button>
      </div>

      {/* Live Info Telemetry */}
      <div className="ls-info-grid">
        <div className="ls-info-card">
          <span className="ls-info-label">Curseur</span>
          <span className="ls-info-val">{cursor ? `X ${cursor.x} · Y ${cursor.y}` : '—'}</span>
        </div>
        <div className="ls-info-card">
          <span className="ls-info-label">Document</span>
          <span className="ls-info-val">
            {e.doc.width} × {e.doc.height} px
          </span>
        </div>
        <div className="ls-info-card">
          <span className="ls-info-label">Calque actif</span>
          <span className="ls-info-val">{e.active?.name ?? 'Aucun'}</span>
        </div>
        <div className="ls-info-card">
          <span className="ls-info-label">Empilement</span>
          <span className="ls-info-val">
            {e.doc.layers.length} calque{e.doc.layers.length > 1 ? 's' : ''}
          </span>
        </div>
      </div>
    </div>
  )
}

// =========================================================================================
// 4. FiltersPanel — Photocraft / Photopea filter gallery + quick non-destructive adjustments
// =========================================================================================

const FILTER_DEFS: { id: FilterKind; label: string; icon: typeof Droplets; defaultAmount: number; unit: string }[] = [
  { id: 'blur', label: 'Flou gaussien', icon: Droplets, defaultAmount: 35, unit: '%' },
  { id: 'sharpen', label: 'Netteté', icon: Focus, defaultAmount: 50, unit: '%' },
  { id: 'vignette', label: 'Vignette', icon: SunMedium, defaultAmount: 55, unit: '%' },
  { id: 'grain', label: 'Grain argentique', icon: Film, defaultAmount: 35, unit: '%' },
  { id: 'sepia', label: 'Sépia', icon: Palette, defaultAmount: 85, unit: '%' },
  { id: 'grayscale', label: 'Niveaux de gris', icon: Contrast, defaultAmount: 100, unit: '%' },
  { id: 'invert', label: 'Négatif', icon: Sparkles, defaultAmount: 100, unit: '%' },
  { id: 'posterize', label: 'Postériser', icon: Layers, defaultAmount: 65, unit: '%' },
]

export function FiltersPanel({ editor: e }: { editor: Editor }) {
  const [selected, setSelected] = useState<FilterKind>('blur')
  const [amount, setAmount] = useState(35)
  const active = e.active
  const canFilter = active?.kind === 'raster' && !active.locked && active.visible
  const canRasterize = active?.kind === 'text' || active?.kind === 'shape'

  return (
    <div className="ls-filters-panel">
      {canRasterize && (
        <div className="ls-filter-notice">
          <span>Calque vectoriel sélectionné</span>
          <button type="button" className="ls-btn" onClick={() => e.rasterize()}>
            Pixelliser
          </button>
        </div>
      )}

      <div>
        <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ls-muted)', marginBottom: 6 }}>
          Filtres de pixels
        </div>
        <div className="ls-filter-grid">
          {FILTER_DEFS.map((f) => {
            const Icon = f.icon
            return (
              <button
                key={f.id}
                type="button"
                className="ls-filter-card"
                aria-pressed={selected === f.id}
                onClick={() => {
                  setSelected(f.id)
                  setAmount(f.defaultAmount)
                }}
              >
                <Icon size={14} style={{ color: 'var(--ls-accent)', flexShrink: 0 }} />
                <span>{f.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      <label className="ls-prop" style={{ marginBottom: 2 }}>
        <span>Intensité</span>
        <input type="range" min={5} max={100} value={amount} onChange={(ev) => setAmount(Number(ev.target.value))} />
        <output>{amount}%</output>
      </label>

      <button type="button" className="ls-btn ls-btn-accent" disabled={!canFilter} onClick={() => e.applyFilter(selected, amount)}>
        <Wand2 size={13} /> Appliquer « {FILTER_DEFS.find((x) => x.id === selected)?.label} »
      </button>

      {/* Quick non-destructive adjustment layers */}
      <div style={{ paddingTop: 8, borderTop: '1px solid var(--ls-line)' }}>
        <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--ls-muted)', marginBottom: 6 }}>
          Réglages non destructifs
        </div>
        <div className="ls-quick-adj">
          {ADJUSTMENTS.map((a) => (
            <button key={a.type} type="button" className="ls-chip" onClick={() => e.addAdjustment(a.make())}>
              + {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
