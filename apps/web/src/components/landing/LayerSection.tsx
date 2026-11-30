import { useState, type SyntheticEvent } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Blend,
  Crop,
  Eraser,
  Eye,
  EyeOff,
  Layers,
  Lock,
  MousePointer2,
  Paintbrush,
  PenTool,
  Pipette,
  SlidersHorizontal,
  Sparkles,
  SquareDashedMousePointer,
  Type,
  Wand2,
} from 'lucide-react'

function fallbackImage(localFile: string) {
  return (event: SyntheticEvent<HTMLImageElement>) => {
    const target = event.currentTarget
    if (target.dataset.fallbackApplied) return
    target.dataset.fallbackApplied = '1'
    target.src = `/graphlab/${localFile}`
  }
}

const TOOLS = [
  { id: 'move', label: 'Déplacement (V)', icon: MousePointer2 },
  { id: 'marquee', label: 'Sélection (M)', icon: SquareDashedMousePointer },
  { id: 'brush', label: 'Pinceau doux (B)', icon: Paintbrush },
  { id: 'pen', label: 'Plume vectorielle (P)', icon: PenTool },
  { id: 'eraser', label: 'Gomme (E)', icon: Eraser },
  { id: 'mask', label: 'Masque de fusion', icon: Blend },
  { id: 'eyedropper', label: 'Pipette (I)', icon: Pipette },
  { id: 'crop', label: 'Recadrage (C)', icon: Crop },
  { id: 'type', label: 'Texte (T)', icon: Type },
] as const

interface EditorLayer {
  id: string
  name: string
  meta: string
  hasMask?: boolean
  hasFx?: boolean
  locked?: boolean
  swatch: string
}

const INITIAL_LAYERS: EditorLayer[] = [
  {
    id: 'curves',
    name: 'Courbes · Lumière chaude',
    meta: 'Réglage · 100%',
    swatch: 'linear-gradient(135deg, #FFC5B1, #F5D99A)',
  },
  {
    id: 'subject-mask',
    name: 'Masque de fusion · Sujet',
    meta: 'Normal · 94%',
    hasMask: true,
    hasFx: true,
    swatch: 'linear-gradient(135deg, #FF9E7D, #FFC5B1)',
  },
  {
    id: 'typo',
    name: 'Typographie · Édition 26',
    meta: 'Incrustation · 86%',
    hasFx: true,
    swatch: 'linear-gradient(135deg, #2A2928, #6B6A68)',
  },
  {
    id: 'grain',
    name: 'Grain argentique fin',
    meta: 'Produit · 24%',
    swatch: 'linear-gradient(135deg, #D6D3D1, #A8A29E)',
  },
  {
    id: 'bg',
    name: 'Arrière-plan · Studio',
    meta: 'RAW 16-bit',
    locked: true,
    swatch: 'linear-gradient(135deg, #F5B7C7, #FFC5B1)',
  },
]

const CAPABILITIES = [
  {
    title: 'Retouche et composition',
    detail: 'Ajustez lumière, colorimétrie et matières avec une précision non destructive.',
    icon: Wand2,
  },
  {
    title: 'Calques, masques et effets',
    detail: 'Superposez masques vectoriels, modes de fusion et styles en temps réel.',
    icon: Layers,
  },
  {
    title: 'Outils créatifs avancés',
    detail:
      'Pinceaux sensibles, détourage fin, courbes et réglages professionnels dans le navigateur.',
    icon: SlidersHorizontal,
  },
]

export function LayerSection() {
  const [activeTool, setActiveTool] = useState<string>('brush')
  const [selectedLayerId, setSelectedLayerId] = useState<string>('subject-mask')
  const [hiddenLayers, setHiddenLayers] = useState<Record<string, boolean>>({})
  const [manualSplit, setManualSplit] = useState<number | null>(null)

  function toggleLayerVisibility(id: string) {
    setHiddenLayers((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <section
      id="app-layer"
      aria-labelledby="layer-heading"
      className="w-full relative z-20 py-24 md:py-32 px-4 md:px-8 overflow-hidden bg-[var(--bg-color)]"
    >
      {/* Subtle architectural background texture pattern */}
      <div
        aria-hidden="true"
        className="bg-subtle-pattern pointer-events-none absolute inset-0 opacity-75 dark:opacity-65"
      />

      {/* Soft Peach ambient radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-[6%] -translate-y-1/2 w-[680px] h-[680px] rounded-full blur-3xl bg-[#FFC5B1]/24 dark:bg-[#FFC5B1]/10"
      />

      <div className="max-w-7xl mx-auto flex flex-col gap-12 relative z-10">
        {/* Top Editorial Row — matching GraphLabs structure */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          {/* Left: Animated H2 Layer + Headline + Description */}
          <div className="layer-copy-item lg:col-span-6 flex flex-col items-start">
            <div className="overflow-hidden mb-3">
              <h2
                id="layer-heading"
                className="layer-title layer-title-shimmer text-5xl md:text-6xl xl:text-7xl font-semibold tracking-tighter leading-[1.02] inline-flex items-center gap-3.5"
              >
                <span>Layer</span>
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-3 rounded-full bg-[#FFC5B1] shadow-[0_0_20px_rgba(255,197,177,0.95)] animate-pulse"
                />
              </h2>
            </div>

            <p className="text-2xl md:text-3xl font-medium tracking-tight text-stone-800 dark:text-stone-200 leading-tight mb-4">
              Chaque détail compte.
            </p>

            <p className="text-base md:text-lg text-stone-600 dark:text-stone-400 font-light leading-relaxed max-w-xl">
              Retouchez, composez et transformez vos visuels dans un environnement graphique pensé
              pour garder le contrôle sur chaque création.
            </p>
          </div>

          {/* Right: 3 Capabilities */}
          <div className="layer-copy-item lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon
              return (
                <div
                  key={cap.title}
                  className="mat-surface rounded-2xl p-4 border border-stone-200/75 dark:border-white/10 flex flex-col gap-3"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#FFC5B1]/45 dark:bg-[#FFC5B1]/20 border border-[#FFC5B1]/80 dark:border-[#FFC5B1]/35 flex items-center justify-center text-stone-900 dark:text-[#FFC5B1]">
                    <Icon size={16} />
                  </span>
                  <div>
                    <h3 className="text-xs font-semibold tracking-tight text-stone-900 dark:text-stone-100 leading-snug">
                      {cap.title}
                    </h3>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 font-light leading-relaxed mt-1">
                      {cap.detail}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Full-Width Dominant Realistic Graphic Editor Interface */}
        <div className="layer-window">
          <div className="mat-surface rounded-[2.25rem] p-3.5 md:p-5 border border-[#FFC5B1]/65 dark:border-[#FFC5B1]/25 shadow-2xl overflow-hidden relative bg-white/95 dark:bg-[#151519]">
            {/* Top Editing Bar (Photoshop / Photopea inspired) */}
            <div className="layer-panel-in flex flex-wrap items-center justify-between gap-2.5 pb-3.5 mb-3.5 border-b border-stone-200/80 dark:border-white/10 px-1.5">
              <div className="flex items-center gap-3">
                <div className="flex gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                </div>

                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFC5B1]/45 dark:bg-[#FFC5B1]/20 border border-[#FFC5B1]/80 dark:border-[#FFC5B1]/35 text-stone-900 dark:text-[#ffe3d9] text-[11px] font-semibold">
                  <Layers size={12} />
                  Layer
                </span>

                <div className="hidden md:flex items-center gap-4 text-[11px] text-stone-500 dark:text-stone-400 font-medium">
                  <span>Fichier</span>
                  <span>Édition</span>
                  <span>Image</span>
                  <span className="text-stone-900 dark:text-stone-100 font-semibold">Calque</span>
                  <span>Sélection</span>
                  <span>Filtre</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-100/90 dark:bg-white/[0.06] text-[10px] font-medium text-stone-600 dark:text-stone-300">
                  Pinceau doux · 24 px · Dureté 85%
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#FFC5B1]/30 dark:bg-[#FFC5B1]/15 border border-[#FFC5B1]/60 text-[10px] font-bold text-stone-800 dark:text-[#ffd9cb]">
                  RVB · 16 bits
                </span>
              </div>
            </div>

            {/* Editor Workspace Grid: Left Toolbar + Wide Central Canvas + Right Layers Panel */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch min-h-[540px]">
              {/* LEFT VERTICAL TOOLBAR */}
              <div className="layer-toolbar layer-panel-in hidden md:flex md:col-span-1 flex-col items-center justify-between py-3 px-1 rounded-2xl bg-stone-50/90 dark:bg-[#1a1a20] border border-stone-200/75 dark:border-white/10 shadow-inner">
                <div className="flex flex-col items-center gap-1.5">
                  {TOOLS.map((tool) => {
                    const Icon = tool.icon
                    const isActive = activeTool === tool.id
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        title={tool.label}
                        aria-label={tool.label}
                        aria-pressed={isActive}
                        onClick={() => setActiveTool(tool.id)}
                        className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                          isActive
                            ? 'bg-[#FFC5B1] text-stone-900 shadow-sm'
                            : 'text-stone-500 dark:text-stone-400 hover:bg-white dark:hover:bg-white/10 hover:text-stone-900 dark:hover:text-white'
                        }`}
                      >
                        <Icon size={15} />
                      </button>
                    )
                  })}
                </div>

                {/* Foreground / Background color swatches */}
                <div className="relative w-7 h-7 mt-3" title="Couleurs premier plan / arrière-plan">
                  <span className="absolute bottom-0 right-0 w-4.5 h-4.5 rounded-md bg-stone-900 dark:bg-stone-200 border border-white dark:border-stone-800 shadow-xs" />
                  <span className="absolute top-0 left-0 w-4.5 h-4.5 rounded-md bg-[#FFC5B1] border border-white dark:border-stone-800 shadow-sm" />
                </div>
              </div>

              {/* CENTRAL CANVAS WITH 3D LAYER SEPARATION + BEFORE/AFTER + FLOATING PROPERTIES */}
              <div className="layer-canvas-stage layer-panel-in md:col-span-8 rounded-2xl bg-[#F3F2EF] dark:bg-[#0f0f13] border border-stone-200/80 dark:border-white/10 p-4 sm:p-5 flex flex-col justify-between gap-4 relative overflow-hidden">
                {/* Document Tab Strip */}
                <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400 px-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-stone-800 dark:text-stone-100">
                      Composition_Atelier_02.lay
                    </span>
                    <span className="hidden sm:inline text-[10px] px-2 py-0.5 rounded-md bg-white/80 dark:bg-white/[0.06] border border-stone-200/70 dark:border-white/10">
                      Importé depuis GraphLabs
                    </span>
                  </div>
                  <span className="tabular-nums text-[10px]">100% · 3200 × 2400 px</span>
                </div>

                {/* 3D Perspective Stage for Layered Planes */}
                <div
                  className="relative flex-1 min-h-[320px] sm:min-h-[360px] flex items-center justify-center my-1"
                  style={{ perspective: '1200px' }}
                >
                  <div
                    className="layer-stack-3d relative w-full h-full max-w-[580px] min-h-[310px] sm:min-h-[350px]"
                    style={{ transformStyle: 'preserve-3d' }}
                  >
                    {/* PLANE 1: Base Artwork + Before / After Enhancement Comparison */}
                    <div className="layer-plane-base absolute inset-0 rounded-2xl overflow-hidden border border-white/85 dark:border-white/15 shadow-2xl bg-stone-200 dark:bg-stone-900">
                      {/* BEFORE (Original flat / muted look) */}
                      <img
                        src="/graphlab/abstract-orange.jpg"
                        onError={fallbackImage('moodboard-blue.jpg')}
                        alt="Visuel original avant retouche dans Layer"
                        loading="lazy"
                        className="absolute inset-0 w-full h-full object-cover"
                        style={{ filter: 'saturate(0.32) contrast(0.88) brightness(0.92)' }}
                      />

                      {/* AFTER (Enhanced rich visual revealed via clip-path) */}
                      <div
                        className="layer-ba-after absolute inset-0 overflow-hidden"
                        style={
                          manualSplit !== null
                            ? { clipPath: `inset(0 ${100 - manualSplit}% 0 0)` }
                            : { clipPath: 'inset(0 38% 0 0)' }
                        }
                      >
                        <img
                          src="/graphlab/abstract-orange.jpg"
                          onError={fallbackImage('moodboard-blue.jpg')}
                          alt="Visuel retouché dans Layer"
                          loading="lazy"
                          className="w-full h-full object-cover"
                          style={{ filter: 'saturate(1.22) contrast(1.08) brightness(1.03)' }}
                        />
                        {!hiddenLayers['curves'] && (
                          <div className="absolute inset-0 bg-gradient-to-tr from-[#FFC5B1]/20 via-transparent to-[#F5D99A]/18 mix-blend-soft-light pointer-events-none" />
                        )}
                      </div>

                      {/* Before / After Labels */}
                      <span className="absolute top-3 left-3 z-20 px-2.5 py-0.5 rounded-full bg-white/88 dark:bg-stone-950/75 backdrop-blur-md text-[9px] font-bold uppercase tracking-wider text-stone-800 dark:text-stone-100 border border-white/70 dark:border-white/10">
                        Retouché
                      </span>
                      <span className="absolute top-3 right-3 z-20 px-2.5 py-0.5 rounded-full bg-black/50 backdrop-blur-md text-[9px] font-bold uppercase tracking-wider text-white/90 border border-white/15">
                        Original
                      </span>

                      {/* Before / After Vertical Divider Handle */}
                      <div
                        className="layer-ba-divider absolute top-0 bottom-0 z-20 w-0.5 bg-white shadow-[0_0_12px_rgba(0,0,0,0.45)] pointer-events-none"
                        style={manualSplit !== null ? { left: `${manualSplit}%` } : { left: '62%' }}
                      >
                        <span className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white text-stone-900 shadow-lg border-2 border-[#FFC5B1] flex items-center justify-center text-[10px] font-bold">
                          ↔
                        </span>
                      </div>

                      {/* Interactive Before / After scrubber */}
                      <input
                        type="range"
                        aria-label="Comparer avant et après la retouche"
                        min={12}
                        max={88}
                        value={manualSplit ?? 62}
                        onChange={(e) => setManualSplit(Number(e.target.value))}
                        className="absolute inset-0 z-30 w-full h-full opacity-0 cursor-ew-resize"
                      />
                    </div>

                    {/* PLANE 2: Subtle 3D Vector Mask & Selection Layer */}
                    {!hiddenLayers['subject-mask'] && (
                      <div
                        aria-hidden="true"
                        className="layer-plane-mask pointer-events-none absolute inset-4 rounded-xl border border-dashed border-[#FFC5B1]/95 bg-[#FFC5B1]/8 shadow-[0_12px_30px_rgba(0,0,0,0.12)] flex items-end justify-between p-3"
                      >
                        <span className="px-2 py-0.5 rounded-md bg-[#FFC5B1]/90 text-stone-900 text-[9px] font-bold shadow-xs">
                          Masque de fusion · Sujet
                        </span>
                        <span className="w-2.5 h-2.5 rounded-xs bg-white border border-[#FFC5B1] shadow-xs" />
                      </div>
                    )}

                    {/* PLANE 3: Floating Typography & FX Layer */}
                    {!hiddenLayers['typo'] && (
                      <div
                        aria-hidden="true"
                        className="layer-plane-fx pointer-events-none absolute inset-x-8 bottom-9 rounded-xl px-4 py-3 bg-white/88 dark:bg-stone-950/75 backdrop-blur-md border border-white/80 dark:border-white/15 shadow-xl flex items-center justify-between"
                      >
                        <div>
                          <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-stone-500 dark:text-stone-400">
                            Calque Texte · fx
                          </div>
                          <div className="text-base sm:text-lg font-semibold tracking-tight text-stone-900 dark:text-white leading-tight">
                            Atelier Lumière 26
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-md bg-[#FFC5B1]/45 text-stone-900 dark:text-[#ffe1d6] text-[9px] font-bold border border-[#FFC5B1]/70">
                          Incrustation
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Floating Image Adjustments Property Bar */}
                <div className="layer-floating-props glass-panel rounded-2xl p-3.5 border border-white/90 dark:border-white/10 shadow-lg bg-white/90 dark:bg-[#191920]/90 grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                  {[
                    { label: 'Exposition', value: '+0,45', pct: '68%' },
                    { label: 'Contraste', value: '+18', pct: '62%' },
                    { label: 'Vibrance', value: '+26', pct: '76%' },
                    { label: 'Chaleur', value: '+12', pct: '58%' },
                  ].map((ctrl) => (
                    <div key={ctrl.label} className="flex flex-col gap-1.5">
                      <div className="flex justify-between text-[9px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                        <span>{ctrl.label}</span>
                        <span className="text-stone-800 dark:text-stone-100">{ctrl.value}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-stone-200/90 dark:bg-white/10 relative overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#FFC5B1] to-[#ff9b79]"
                          style={{ width: ctrl.pct }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* RIGHT LAYERS PANEL */}
              <div className="layer-panel-layers layer-panel-in md:col-span-3 rounded-2xl bg-stone-50/95 dark:bg-[#191920] border border-stone-200/80 dark:border-white/10 p-3 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-stone-200/70 dark:border-white/10">
                    <span className="text-[11px] font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                      <Layers size={13} className="text-[#e08b6f] dark:text-[#FFC5B1]" />
                      Calques
                    </span>
                    <span className="text-[10px] font-medium text-stone-400">5 calques</span>
                  </div>

                  {/* Blend Mode & Opacity Row */}
                  <div className="grid grid-cols-2 gap-1.5 mb-3">
                    <div className="rounded-lg bg-white dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10 px-2 py-1.5 text-[10px] font-medium text-stone-700 dark:text-stone-200 truncate">
                      Incrustation
                    </div>
                    <div className="rounded-lg bg-white dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10 px-2 py-1.5 text-[10px] font-medium text-stone-700 dark:text-stone-200 flex justify-between">
                      <span className="text-stone-400">Opacité</span>
                      <span>86%</span>
                    </div>
                  </div>

                  {/* Layer Stack Items */}
                  <div className="flex flex-col gap-1.5">
                    {INITIAL_LAYERS.map((layer) => {
                      const isSelected = selectedLayerId === layer.id
                      const isHidden = Boolean(hiddenLayers[layer.id])
                      return (
                        <div
                          key={layer.id}
                          onClick={() => setSelectedLayerId(layer.id)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              setSelectedLayerId(layer.id)
                            }
                          }}
                          className={`rounded-xl p-2 border transition-all flex items-center gap-2 cursor-pointer ${
                            isSelected
                              ? 'bg-[#FFC5B1]/28 dark:bg-[#FFC5B1]/18 border-[#FFC5B1] shadow-xs'
                              : 'bg-white/85 dark:bg-white/[0.04] border-stone-200/65 dark:border-white/10 hover:border-[#FFC5B1]/60'
                          } ${isHidden ? 'opacity-45' : 'opacity-100'}`}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              toggleLayerVisibility(layer.id)
                            }}
                            aria-label={
                              isHidden
                                ? `Afficher le calque ${layer.name}`
                                : `Masquer le calque ${layer.name}`
                            }
                            className="text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white shrink-0"
                          >
                            {isHidden ? <EyeOff size={12} /> : <Eye size={12} />}
                          </button>

                          <span
                            className="w-6 h-6 rounded-md border border-white/70 dark:border-white/15 shrink-0 shadow-xs"
                            style={{ background: layer.swatch }}
                          />

                          {layer.hasMask && (
                            <span
                              title="Masque de fusion"
                              className="w-4 h-6 rounded-xs bg-gradient-to-b from-white via-stone-300 to-stone-900 border border-stone-300 dark:border-white/20 shrink-0"
                            />
                          )}

                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-semibold text-stone-800 dark:text-stone-100 truncate">
                              {layer.name}
                            </div>
                            <div className="text-[9px] text-stone-400 truncate">{layer.meta}</div>
                          </div>

                          {layer.hasFx && (
                            <span className="px-1.5 py-0.5 rounded bg-stone-900/10 dark:bg-white/10 text-[8px] font-bold italic text-stone-700 dark:text-stone-200 shrink-0">
                              fx
                            </span>
                          )}
                          {layer.locked && (
                            <Lock size={11} className="text-stone-400 shrink-0" />
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Bottom Layers Status */}
                <div className="pt-2.5 border-t border-stone-200/70 dark:border-white/10 flex items-center justify-between text-[10px] text-stone-500 dark:text-stone-400">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles size={11} className="text-[#e08b6f] dark:text-[#FFC5B1]" />
                    Effets non destructifs
                  </span>
                  <span className="font-semibold text-stone-800 dark:text-stone-200">
                    Synchronisé
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom CTA Container Div with Large Button — matching GraphLabs structure */}
        <div className="layer-copy-item mat-surface rounded-[1.75rem] p-5 sm:p-6 md:px-8 border border-[#FFC5B1]/70 dark:border-[#FFC5B1]/30 bg-gradient-to-r from-white/95 via-[#FFC5B1]/14 to-[#FFC5B1]/28 dark:from-[#17171B] dark:via-[#221a18] dark:to-[#FFC5B1]/15 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-5 shadow-lg">
          <div className="flex items-center gap-4">
            <span className="w-12 h-12 rounded-2xl bg-[#FFC5B1]/45 dark:bg-[#FFC5B1]/25 border border-[#FFC5B1]/80 flex items-center justify-center text-stone-900 dark:text-[#ffe3d9] shrink-0">
              <Layers size={20} />
            </span>
            <div>
              <div className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                Prêt à affiner chaque visuel ?
              </div>
              <div className="text-sm text-stone-500 dark:text-stone-400 font-light">
                Retouchez et composez vos créations dans l&apos;éditeur graphique Layer.
              </div>
            </div>
          </div>

          <Link
            to="/apps/layer"
            className="btn-primary magnetic-btn px-9 py-4 rounded-2xl text-sm md:text-base font-semibold inline-flex items-center justify-center gap-3 shrink-0 active:scale-[0.98]"
          >
            Explorer Layer
            <ArrowRight size={18} />
          </Link>
        </div>
      </div>
    </section>
  )
}
