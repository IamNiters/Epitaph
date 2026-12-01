import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeftRight,
  Brush,
  ChevronsLeft,
  ChevronsRight,
  Circle,
  Copy,
  Crop,
  Eraser,
  Eye,
  EyeOff,
  FilePlus2,
  Hand,
  Lasso,
  Lock,
  MousePointer2,
  PaintBucket,
  Pencil,
  Pipette,
  SlidersHorizontal,
  Square,
  SquareDashed,
  CircleDashed,
  SquareDashedMousePointer,
  Trash2,
  Type,
  Unlock,
  Wand2,
  Blend,
  ZoomIn,
  RotateCcw,
} from 'lucide-react'
import type { Editor, ToolId } from './editor'
import { ADJUSTMENTS, BLEND_MODES, FONTS, type Adjustment, type Layer } from './model'
import { thumbnail } from './render'

// --- Tool column ------------------------------------------------------------------------

const TOOLS: { id: ToolId; label: string; key: string; icon: typeof Brush }[][] = [
  [
    { id: 'move', label: 'Déplacement', key: 'V', icon: MousePointer2 },
    { id: 'marquee-rect', label: 'Rectangle de sélection', key: 'M', icon: SquareDashed },
    { id: 'marquee-ellipse', label: 'Ellipse de sélection', key: 'M', icon: CircleDashed },
    { id: 'lasso', label: 'Lasso', key: 'L', icon: Lasso },
    { id: 'wand', label: 'Baguette magique', key: 'W', icon: Wand2 },
    { id: 'crop', label: 'Recadrage', key: 'C', icon: Crop },
  ],
  [
    { id: 'brush', label: 'Pinceau', key: 'B', icon: Brush },
    { id: 'pencil', label: 'Crayon', key: 'B', icon: Pencil },
    { id: 'eraser', label: 'Gomme', key: 'E', icon: Eraser },
    { id: 'bucket', label: 'Pot de peinture', key: 'G', icon: PaintBucket },
    { id: 'gradient', label: 'Dégradé', key: 'G', icon: Blend },
    { id: 'eyedropper', label: 'Pipette', key: 'I', icon: Pipette },
  ],
  [
    { id: 'text', label: 'Texte', key: 'T', icon: Type },
    { id: 'shape-rect', label: 'Rectangle', key: 'U', icon: Square },
    { id: 'shape-ellipse', label: 'Ellipse', key: 'U', icon: Circle },
  ],
  [
    { id: 'hand', label: 'Main', key: 'H', icon: Hand },
    { id: 'zoom', label: 'Zoom', key: 'Z', icon: ZoomIn },
  ],
]

const MULTI_KEY_TOOLS = new Set<ToolId>(['marquee-rect', 'marquee-ellipse', 'brush', 'pencil', 'bucket', 'gradient', 'shape-rect', 'shape-ellipse'])

export const TOOL_LABEL: Record<ToolId, string> = Object.fromEntries(TOOLS.flat().map((t) => [t.id, t.label])) as Record<ToolId, string>
const TOOL_ICON: Record<ToolId, typeof Brush> = Object.fromEntries(TOOLS.flat().map((t) => [t.id, t.icon])) as Record<ToolId, typeof Brush>

export function ToolColumn({ editor: e }: { editor: Editor }) {
  const [cols, setCols] = useState<1 | 2>(1)

  return (
    <nav className="ls-tools" data-cols={cols} aria-label="Outils">
      <div className="ls-tools-head">
        <button
          type="button"
          className="ls-tools-toggle"
          title={cols === 1 ? 'Passer en barre 2 colonnes (mode Photoshop)' : 'Passer en barre 1 colonne'}
          aria-label={cols === 1 ? 'Afficher les outils sur deux colonnes' : 'Afficher les outils sur une colonne'}
          onClick={() => setCols(cols === 1 ? 2 : 1)}
        >
          {cols === 1 ? <ChevronsRight size={13} /> : <ChevronsLeft size={13} />}
        </button>
      </div>
      {TOOLS.map((group, gi) => (
        <div key={gi} style={{ display: 'contents' }}>
          {gi > 0 && <hr />}
          <div className="ls-tool-group">
            {group.map(({ id, label, key, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className="ls-tool"
                title={`${label} (${key})`}
                aria-label={label}
                aria-pressed={e.tool === id}
                onClick={() => e.setTool(id)}
              >
                <Icon size={16} />
                {MULTI_KEY_TOOLS.has(id) && <span className="ls-tool-dot" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="ls-swatches-wrap">
        <div className="ls-swatches" title="Couleurs de premier plan / d’arrière-plan (X : inverser, D : par défaut)">
          <label className="ls-swatch" style={{ left: 0, top: 0, zIndex: 2, background: e.fg }}>
            <span className="sr-only">Couleur de premier plan</span>
            <input type="color" value={e.fg} onChange={(ev) => e.setColor('fg', ev.target.value)} />
          </label>
          <label className="ls-swatch" style={{ left: 12, top: 12, background: e.bg }}>
            <span className="sr-only">Couleur d’arrière-plan</span>
            <input type="color" value={e.bg} onChange={(ev) => e.setColor('bg', ev.target.value)} />
          </label>
        </div>
        <div className="ls-swatch-actions">
          <button type="button" className="ls-swap" title="Inverser (X)" aria-label="Inverser les couleurs" onClick={() => e.swapColors()}>
            <ArrowLeftRight size={12} />
          </button>
          <button type="button" className="ls-swap" title="Couleurs par défaut (D)" aria-label="Couleurs par défaut" onClick={() => e.resetColors()}>
            <RotateCcw size={12} />
          </button>
        </div>
      </div>
    </nav>
  )
}

// --- Options bar --------------------------------------------------------------------------

function Range({ label, min, max, step = 1, value, onChange, suffix = '' }: { label: string; min: number; max: number; step?: number; value: number; onChange: (v: number) => void; suffix?: string }) {
  return (
    <label>
      {label}
      <input type="range" min={min} max={max} step={step} value={value} onChange={(ev) => onChange(Number(ev.target.value))} />
      <input type="number" min={min} max={max} step={step} value={Math.round(value * 100) / 100} onChange={(ev) => onChange(Math.min(max, Math.max(min, Number(ev.target.value) || 0)))} />
      {suffix}
    </label>
  )
}

export function OptionsBar({ editor: e, rightSlot }: { editor: Editor; rightSlot?: ReactNode }) {
  const o = e.options
  const set = e.setOption.bind(e)
  const t = e.tool
  const ActiveIcon = TOOL_ICON[t]
  const selectionModes = (
    <div className="ls-seg" role="group" aria-label="Mode de sélection">
      {(
        [
          ['replace', 'Nouvelle'],
          ['add', 'Ajouter'],
          ['subtract', 'Soustraire'],
          ['intersect', 'Intersection'],
        ] as const
      ).map(([m, label]) => (
        <button key={m} type="button" aria-pressed={o.selectMode === m} onClick={() => set('selectMode', m)} title={label}>
          {label}
        </button>
      ))}
    </div>
  )
  return (
    <div className="ls-options" role="toolbar" aria-label="Options de l’outil">
      <span className="ls-options-tool">
        <ActiveIcon size={13} style={{ color: 'var(--ls-accent)' }} />
        {TOOL_LABEL[t]}
      </span>
      <span className="ls-options-sep" />
      {(t === 'brush' || t === 'pencil' || t === 'eraser') && (
        <>
          <Range label="Taille" min={1} max={500} value={o.size} onChange={(v) => set('size', v)} suffix="px" />
          {t !== 'pencil' && <Range label="Dureté" min={0} max={100} value={Math.round(o.hardness * 100)} onChange={(v) => set('hardness', v / 100)} suffix="%" />}
          <Range label="Opacité" min={1} max={100} value={Math.round(o.opacity * 100)} onChange={(v) => set('opacity', v / 100)} suffix="%" />
          <span className="ls-muted">Maj+clic : ligne · [ ] : taille</span>
        </>
      )}
      {(t === 'marquee-rect' || t === 'marquee-ellipse' || t === 'lasso') && (
        <>
          {selectionModes}
          <span className="ls-muted">Maj : ajouter · Alt : soustraire</span>
        </>
      )}
      {(t === 'wand' || t === 'bucket') && (
        <>
          {t === 'wand' && selectionModes}
          <Range label="Tolérance" min={0} max={255} value={o.tolerance} onChange={(v) => set('tolerance', v)} />
          <label>
            <input type="checkbox" checked={o.contiguous} onChange={(ev) => set('contiguous', ev.target.checked)} /> Contigus
          </label>
          <label>
            <input type="checkbox" checked={o.sampleMerged} onChange={(ev) => set('sampleMerged', ev.target.checked)} /> Tous les calques
          </label>
          {t === 'bucket' && <Range label="Opacité" min={1} max={100} value={Math.round(o.opacity * 100)} onChange={(v) => set('opacity', v / 100)} suffix="%" />}
        </>
      )}
      {t === 'gradient' && (
        <>
          <div className="ls-seg" role="group" aria-label="Type de dégradé">
            <button type="button" aria-pressed={o.gradient === 'linear'} onClick={() => set('gradient', 'linear')}>Linéaire</button>
            <button type="button" aria-pressed={o.gradient === 'radial'} onClick={() => set('gradient', 'radial')}>Radial</button>
          </div>
          <Range label="Opacité" min={1} max={100} value={Math.round(o.opacity * 100)} onChange={(v) => set('opacity', v / 100)} suffix="%" />
          <span className="ls-muted">1er plan → arrière-plan · Maj : 45°</span>
        </>
      )}
      {t === 'move' && (
        <>
          <label>
            <input type="checkbox" checked={o.autoSelect} onChange={(ev) => set('autoSelect', ev.target.checked)} /> Sélection auto
          </label>
          <button type="button" className="ls-btn" onClick={() => e.startTransform()}>
            Transformation (Ctrl+T)
          </button>
        </>
      )}
      {(t === 'shape-rect' || t === 'shape-ellipse') && (
        <>
          <span className="ls-muted">Fond : 1er plan</span>
          <label>
            <input type="checkbox" checked={o.shapeStroke} onChange={(ev) => set('shapeStroke', ev.target.checked)} /> Contour
          </label>
          {o.shapeStroke && <Range label="Épaisseur" min={1} max={100} value={o.strokeWidth} onChange={(v) => set('strokeWidth', v)} suffix="px" />}
        </>
      )}
      {t === 'crop' && <span className="ls-muted">Tracez la zone puis Entrée pour recadrer · Échap pour annuler</span>}
      {t === 'text' && <span className="ls-muted">Cliquez pour créer un texte, ou modifiez-le dans Propriétés</span>}
      {t === 'eyedropper' && <span className="ls-muted">Clic : 1er plan · Alt+clic : arrière-plan</span>}
      {t === 'zoom' && <span className="ls-muted">Clic : zoom avant · Alt+clic : zoom arrière</span>}
      {t === 'hand' && <span className="ls-muted">Maintenez Espace avec n’importe quel outil</span>}
      {e.target === 'mask' && <span className="ls-btn ls-btn-accent">Édition du masque</span>}
      <div className="ls-spacer" />
      {rightSlot}
    </div>
  )
}

// --- Layers panel -------------------------------------------------------------------------

function Thumb({ layer, editor, which, revision }: { layer: Layer; editor: Editor; which: 'content' | 'mask'; revision: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Thumbnails are cheap but not free: refresh at most every ~150 ms.
    const t = window.setTimeout(() => {
      const el = ref.current
      if (!el) return
      el.replaceChildren(thumbnail(layer, editor.doc, 64, which))
    }, 150)
    return () => window.clearTimeout(t)
  }, [layer, editor, which, revision])
  if (layer.kind === 'adjustment' && which === 'content') {
    return (
      <span className="ls-thumb" aria-hidden="true">
        <SlidersHorizontal size={13} />
      </span>
    )
  }
  if (layer.kind === 'text' && which === 'content') {
    return (
      <span className="ls-thumb" aria-hidden="true" style={{ background: 'var(--surface-color)' }}>
        <Type size={13} />
      </span>
    )
  }
  return <div ref={ref} className="ls-thumb" aria-hidden="true" />
}

export function LayersPanel({ editor: e, revision }: { editor: Editor; revision: number }) {
  const active = e.active
  const [renaming, setRenaming] = useState<string | null>(null)
  const [dropIndex, setDropIndex] = useState<number | null>(null)
  const dragId = useRef<string | null>(null)
  const layers = [...e.doc.layers].reverse()

  return (
    <section className="ls-panel" aria-labelledby="ls-layers-title">
      <h2 id="ls-layers-title">Calques</h2>
      <div className="ls-row">
        <select
          className="ls-select"
          aria-label="Mode de fusion"
          disabled={!active || active.kind === 'adjustment'}
          value={active?.blend ?? 'source-over'}
          onChange={(ev) => active && e.updateLayer(active.id, { blend: ev.target.value as Layer['blend'] }, 'Mode de fusion')}
          style={{ flex: 1 }}
        >
          {BLEND_MODES.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <label title="Opacité du calque">
          Opacité
          <input
            className="ls-field"
            type="number"
            min={0}
            max={100}
            disabled={!active}
            value={Math.round((active?.opacity ?? 1) * 100)}
            onChange={(ev) => active && e.updateLayer(active.id, { opacity: Math.min(100, Math.max(0, Number(ev.target.value))) / 100 }, 'Opacité', 'opacity')}
          />
        </label>
        <button
          type="button"
          className="ls-icon"
          aria-pressed={active?.locked ?? false}
          disabled={!active}
          title={active?.locked ? 'Déverrouiller' : 'Verrouiller'}
          aria-label={active?.locked ? 'Déverrouiller le calque' : 'Verrouiller le calque'}
          onClick={() => active && e.updateLayer(active.id, { locked: !active.locked }, active.locked ? 'Déverrouiller' : 'Verrouiller')}
        >
          {active?.locked ? <Lock size={14} /> : <Unlock size={14} />}
        </button>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        aria-label="Opacité du calque"
        disabled={!active}
        value={Math.round((active?.opacity ?? 1) * 100)}
        onChange={(ev) => active && e.updateLayer(active.id, { opacity: Number(ev.target.value) / 100 }, 'Opacité', 'opacity')}
        style={{ width: '100%', accentColor: 'var(--ls-accent)', marginBottom: 8 }}
      />

      <ul className="ls-layers" aria-label="Liste des calques (haut = premier plan)">
        {layers.map((layer, ri) => {
          const index = e.doc.layers.length - 1 - ri
          const isActive = layer.id === e.activeId
          return (
            <li
              key={layer.id}
              className="ls-layer"
              data-active={isActive}
              data-drop={dropIndex === index}
              draggable={renaming !== layer.id}
              onDragStart={() => (dragId.current = layer.id)}
              onDragOver={(ev) => {
                if (!dragId.current) return
                ev.preventDefault()
                setDropIndex(index)
              }}
              onDragLeave={() => setDropIndex(null)}
              onDrop={(ev) => {
                ev.preventDefault()
                if (dragId.current) e.moveLayer(dragId.current, index)
                dragId.current = null
                setDropIndex(null)
              }}
              onDragEnd={() => {
                dragId.current = null
                setDropIndex(null)
              }}
              onClick={() => e.setActive(layer.id, isActive ? e.target : 'layer')}
            >
              <button
                type="button"
                className="ls-icon"
                aria-label={layer.visible ? `Masquer ${layer.name}` : `Afficher ${layer.name}`}
                onClick={(ev) => {
                  ev.stopPropagation()
                  e.updateLayer(layer.id, { visible: !layer.visible }, layer.visible ? 'Masquer le calque' : 'Afficher le calque')
                }}
              >
                {layer.visible ? <Eye size={14} /> : <EyeOff size={14} />}
              </button>
              <button
                type="button"
                className="ls-thumb"
                style={{ padding: 0, border: 0 }}
                data-target={isActive && e.target === 'layer' && Boolean(layer.mask)}
                title="Ctrl+clic : sélectionner les pixels du calque"
                aria-label={`Modifier les pixels de ${layer.name}`}
                onClick={(ev) => {
                  ev.stopPropagation()
                  if (ev.ctrlKey || ev.metaKey) e.selectLayerPixels(layer.id)
                  else e.setActive(layer.id, 'layer')
                }}
              >
                <Thumb layer={layer} editor={e} which="content" revision={revision} />
              </button>
              {layer.mask && (
                <button
                  type="button"
                  className="ls-thumb"
                  style={{ padding: 0, border: 0, opacity: layer.mask.enabled ? 1 : 0.4 }}
                  data-target={isActive && e.target === 'mask'}
                  title="Clic : modifier le masque · Maj+clic : activer/désactiver"
                  aria-label={`Modifier le masque de ${layer.name}`}
                  onClick={(ev) => {
                    ev.stopPropagation()
                    if (ev.shiftKey) {
                      e.setActive(layer.id, 'mask')
                      e.toggleMask()
                    } else e.setActive(layer.id, 'mask')
                  }}
                >
                  <Thumb layer={layer} editor={e} which="mask" revision={revision} />
                </button>
              )}
              {renaming === layer.id ? (
                <input
                  className="ls-field"
                  style={{ flex: 1, width: 'auto' }}
                  autoFocus
                  defaultValue={layer.name}
                  aria-label="Nom du calque"
                  onClick={(ev) => ev.stopPropagation()}
                  onKeyDown={(ev) => {
                    ev.stopPropagation()
                    if (ev.key === 'Enter') ev.currentTarget.blur()
                    if (ev.key === 'Escape') setRenaming(null)
                  }}
                  onBlur={(ev) => {
                    const name = ev.target.value.trim()
                    if (name && name !== layer.name) e.updateLayer(layer.id, { name }, 'Renommer le calque')
                    setRenaming(null)
                  }}
                />
              ) : (
                <span className="ls-layer-name" onDoubleClick={() => setRenaming(layer.id)} title="Double-clic pour renommer">
                  {layer.name}
                </span>
              )}
              {layer.locked && <Lock size={12} className="ls-muted" aria-label="Verrouillé" />}
            </li>
          )
        })}
      </ul>

      <div className="ls-panel-actions">
        <select
          className="ls-select"
          aria-label="Nouveau calque de réglage"
          value=""
          onChange={(ev) => {
            const a = ADJUSTMENTS.find((x) => x.type === ev.target.value)
            if (a) e.addAdjustment(a.make())
          }}
          style={{ marginRight: 'auto', maxWidth: 140 }}
        >
          <option value="">Réglage…</option>
          {ADJUSTMENTS.map((a) => (
            <option key={a.type} value={a.type}>
              {a.label}
            </option>
          ))}
        </select>
        <button type="button" className="ls-icon" title="Ajouter un masque (à partir de la sélection s’il y en a une)" aria-label="Ajouter un masque" disabled={!active || Boolean(active.mask)} onClick={() => e.addMask(e.selection ? 'selection' : 'reveal')}>
          <SquareDashedMousePointer size={15} />
        </button>
        <button type="button" className="ls-icon" title="Nouveau calque (Ctrl+Maj+N)" aria-label="Nouveau calque" onClick={() => e.newEmptyLayer()}>
          <FilePlus2 size={15} />
        </button>
        <button type="button" className="ls-icon" title="Dupliquer (Ctrl+J)" aria-label="Dupliquer le calque" disabled={!active} onClick={() => e.duplicateLayer()}>
          <Copy size={15} />
        </button>
        <button type="button" className="ls-icon" title="Supprimer le calque" aria-label="Supprimer le calque" disabled={!active || e.doc.layers.length < 2} onClick={() => e.removeLayer()}>
          <Trash2 size={15} />
        </button>
      </div>
    </section>
  )
}

// --- Properties panel ---------------------------------------------------------------------

function Slider({ label, min, max, step = 1, value, onChange }: { label: string; min: number; max: number; step?: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="ls-prop">
      <span style={{ width: 84 }}>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(ev) => onChange(Number(ev.target.value))} />
      <output>{Math.round(value * 100) / 100}</output>
    </label>
  )
}

export function PropertiesPanel({ editor: e }: { editor: Editor }) {
  const layer = e.active
  const textRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (layer && e.focusTextId === layer.id && textRef.current) {
      textRef.current.focus()
      textRef.current.select()
      e.focusTextId = null
    }
  })

  if (!layer) {
    return (
      <section className="ls-panel">
        <h2>Propriétés</h2>
        <p className="ls-muted">Aucun calque sélectionné.</p>
      </section>
    )
  }
  const upd = (patch: Partial<Layer>, label: string, merge?: string) => e.updateLayer(layer.id, patch, label, merge)

  return (
    <section className="ls-panel" aria-labelledby="ls-props-title">
      <h2 id="ls-props-title">
        Propriétés
        <span className="ls-muted" style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>
          {e.target === 'mask' ? 'Masque' : layer.kind === 'raster' ? 'Pixels' : layer.kind === 'text' ? 'Texte' : layer.kind === 'shape' ? 'Forme' : 'Réglage'}
        </span>
      </h2>

      {e.target === 'mask' && layer.mask ? (
        <>
          <p className="ls-muted" style={{ marginTop: 0 }}>
            Peignez en noir pour masquer, en blanc pour révéler. Les gris donnent une transparence partielle.
          </p>
          <div className="ls-row">
            <button type="button" className="ls-btn" onClick={() => e.toggleMask()}>
              {layer.mask.enabled ? 'Désactiver' : 'Activer'}
            </button>
            {layer.kind !== 'adjustment' && (
              <button type="button" className="ls-btn" onClick={() => e.applyMask()}>
                Appliquer
              </button>
            )}
            <button type="button" className="ls-btn" onClick={() => e.deleteMask()}>
              Supprimer
            </button>
          </div>
        </>
      ) : layer.kind === 'raster' ? (
        <>
          <div className="ls-row">
            <label>
              X <input className="ls-field" type="number" value={layer.x} onChange={(ev) => upd({ x: Number(ev.target.value) }, 'Position', 'pos')} />
            </label>
            <label>
              Y <input className="ls-field" type="number" value={layer.y} onChange={(ev) => upd({ y: Number(ev.target.value) }, 'Position', 'pos')} />
            </label>
          </div>
          <p className="ls-muted" style={{ margin: 0 }}>
            {layer.canvas.width} × {layer.canvas.height} px
          </p>
        </>
      ) : layer.kind === 'text' ? (
        <>
          <textarea
            ref={textRef}
            className="ls-textarea"
            aria-label="Contenu du texte"
            value={layer.text}
            onKeyDown={(ev) => ev.stopPropagation()}
            onChange={(ev) => upd({ text: ev.target.value }, 'Modifier le texte', 'text')}
          />
          <div className="ls-row">
            <select className="ls-select" aria-label="Police" value={layer.fontFamily} onChange={(ev) => upd({ fontFamily: ev.target.value }, 'Police')} style={{ flex: 1 }}>
              {FONTS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>
            <input className="ls-color" type="color" aria-label="Couleur du texte" value={layer.color} onChange={(ev) => upd({ color: ev.target.value }, 'Couleur du texte', 'color')} />
          </div>
          <div className="ls-row">
            <label>
              Taille <input className="ls-field" type="number" min={4} max={1000} value={layer.fontSize} onChange={(ev) => upd({ fontSize: Math.max(4, Number(ev.target.value)) }, 'Taille du texte', 'fs')} />
            </label>
            <select className="ls-select" aria-label="Graisse" value={layer.fontWeight} onChange={(ev) => upd({ fontWeight: Number(ev.target.value) }, 'Graisse')}>
              {[300, 400, 500, 600, 700, 800].map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
            <button type="button" className="ls-icon" aria-pressed={layer.italic} title="Italique" aria-label="Italique" onClick={() => upd({ italic: !layer.italic }, 'Italique')}>
              <em>I</em>
            </button>
          </div>
          <div className="ls-row">
            <div className="ls-seg" role="group" aria-label="Alignement">
              {(
                [
                  ['left', 'Gauche'],
                  ['center', 'Centre'],
                  ['right', 'Droite'],
                ] as const
              ).map(([a, l]) => (
                <button key={a} type="button" aria-pressed={layer.align === a} onClick={() => upd({ align: a }, 'Alignement')}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <Slider label="Interligne" min={0.8} max={2.5} step={0.05} value={layer.lineHeight} onChange={(v) => upd({ lineHeight: v }, 'Interligne', 'lh')} />
        </>
      ) : layer.kind === 'shape' ? (
        <>
          <div className="ls-row">
            <label>
              <input type="checkbox" checked={layer.fill !== null} onChange={(ev) => upd({ fill: ev.target.checked ? e.fg : null }, 'Fond de la forme')} /> Fond
            </label>
            {layer.fill !== null && <input className="ls-color" type="color" aria-label="Couleur de fond" value={layer.fill} onChange={(ev) => upd({ fill: ev.target.value }, 'Couleur de fond', 'fill')} />}
            <label>
              <input type="checkbox" checked={layer.stroke !== null} onChange={(ev) => upd({ stroke: ev.target.checked ? e.bg : null }, 'Contour de la forme')} /> Contour
            </label>
            {layer.stroke !== null && <input className="ls-color" type="color" aria-label="Couleur du contour" value={layer.stroke} onChange={(ev) => upd({ stroke: ev.target.value }, 'Couleur du contour', 'stroke')} />}
          </div>
          {layer.stroke !== null && <Slider label="Épaisseur" min={1} max={100} value={layer.strokeWidth} onChange={(v) => upd({ strokeWidth: v }, 'Épaisseur du contour', 'sw')} />}
          {layer.shape === 'rect' && <Slider label="Arrondi" min={0} max={300} value={layer.radius} onChange={(v) => upd({ radius: v }, 'Arrondi', 'radius')} />}
          <div className="ls-row">
            <label>
              L <input className="ls-field" type="number" min={1} value={Math.round(layer.w)} onChange={(ev) => upd({ w: Math.max(1, Number(ev.target.value)) }, 'Taille', 'size')} />
            </label>
            <label>
              H <input className="ls-field" type="number" min={1} value={Math.round(layer.h)} onChange={(ev) => upd({ h: Math.max(1, Number(ev.target.value)) }, 'Taille', 'size')} />
            </label>
          </div>
        </>
      ) : (
        <AdjustmentControls adjustment={layer.adjustment} onChange={(a) => upd({ adjustment: a } as Partial<Layer>, 'Réglage', 'adj')} />
      )}
    </section>
  )
}

function AdjustmentControls({ adjustment: a, onChange }: { adjustment: Adjustment; onChange: (a: Adjustment) => void }) {
  switch (a.type) {
    case 'brightnessContrast':
      return (
        <>
          <Slider label="Luminosité" min={-100} max={100} value={a.brightness} onChange={(v) => onChange({ ...a, brightness: v })} />
          <Slider label="Contraste" min={-100} max={100} value={a.contrast} onChange={(v) => onChange({ ...a, contrast: v })} />
        </>
      )
    case 'hueSaturation':
      return (
        <>
          <Slider label="Teinte" min={-180} max={180} value={a.hue} onChange={(v) => onChange({ ...a, hue: v })} />
          <Slider label="Saturation" min={-100} max={100} value={a.saturation} onChange={(v) => onChange({ ...a, saturation: v })} />
          <Slider label="Luminosité" min={-100} max={100} value={a.lightness} onChange={(v) => onChange({ ...a, lightness: v })} />
        </>
      )
    case 'levels':
      return (
        <>
          <Slider label="Noir (entrée)" min={0} max={254} value={a.inBlack} onChange={(v) => onChange({ ...a, inBlack: Math.min(v, a.inWhite - 1) })} />
          <Slider label="Gamma" min={0.1} max={3} step={0.01} value={a.gamma} onChange={(v) => onChange({ ...a, gamma: v })} />
          <Slider label="Blanc (entrée)" min={1} max={255} value={a.inWhite} onChange={(v) => onChange({ ...a, inWhite: Math.max(v, a.inBlack + 1) })} />
          <Slider label="Noir (sortie)" min={0} max={255} value={a.outBlack} onChange={(v) => onChange({ ...a, outBlack: v })} />
          <Slider label="Blanc (sortie)" min={0} max={255} value={a.outWhite} onChange={(v) => onChange({ ...a, outWhite: v })} />
        </>
      )
    default:
      return <p className="ls-muted">Ce réglage n’a pas de paramètre. Utilisez l’opacité et le masque du calque pour le doser.</p>
  }
}

// --- History panel ---------------------------------------------------------------------------

export function HistoryPanel({ editor: e }: { editor: Editor }) {
  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    listRef.current?.querySelector('[aria-current="step"]')?.scrollIntoView({ block: 'nearest' })
  })
  return (
    <section className="ls-panel" aria-labelledby="ls-history-title" style={{ borderBottom: 0 }}>
      <h2 id="ls-history-title">
        Historique <span className="ls-kbd">Ctrl+Z / Ctrl+Maj+Z</span>
      </h2>
      <ul ref={listRef} className="ls-history">
        <li>
          <button type="button" aria-current={e.history.index === 0 ? 'step' : undefined} onClick={() => e.history.goTo(0)}>
            État d’ouverture
          </button>
        </li>
        {e.history.entries.map((entry, i) => (
          <li key={entry.id}>
            <button
              type="button"
              aria-current={e.history.index === i + 1 ? 'step' : undefined}
              data-future={i + 1 > e.history.index}
              onClick={() => e.history.goTo(i + 1)}
            >
              {entry.label}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

