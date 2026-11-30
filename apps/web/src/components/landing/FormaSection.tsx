import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlignHorizontalSpaceAround,
  ArrowRight,
  Component,
  Frame,
  Layers,
  LayoutTemplate,
  MessageSquare,
  MousePointer2,
  Pencil,
  PenTool,
  Play,
  Presentation,
  Share2,
  Smartphone,
  Square,
  StickyNote,
  Type,
} from 'lucide-react'

const FEATURES = [
  {
    title: 'Design & Prototypes',
    detail: 'Maquettes UI, composants auto-layout et prototypes interactifs précis.',
    icon: LayoutTemplate,
  },
  {
    title: 'Présentations & Slides',
    detail: 'Créez des decks éditoriaux et présentez vos projets directement depuis le canevas.',
    icon: Presentation,
  },
  {
    title: 'Tableau blanc & Idéation',
    detail: 'Croquis à main levée, post-its, schémas et collaboration en temps réel.',
    icon: StickyNote,
  },
]

const TOP_TOOLS = [
  { id: 'select', label: 'Sélection (V)', icon: MousePointer2 },
  { id: 'frame', label: 'Frame / Artboard (F)', icon: Frame },
  { id: 'slide', label: 'Nouvelle Slide (S)', icon: Presentation },
  { id: 'sketch', label: 'Croquis libre (D)', icon: Pencil },
  { id: 'sticky', label: 'Post-it (N)', icon: StickyNote },
  { id: 'text', label: 'Texte (T)', icon: Type },
  { id: 'comment', label: 'Commentaire (C)', icon: MessageSquare },
] as const

const LAYER_TREE = [
  { id: 'desktop', label: 'Desktop — Accueil', kind: 'frame', depth: 0 },
  { id: 'target-card', label: 'Carte Produit · Actif', kind: 'component', depth: 1 },
  { id: 'mobile', label: 'Mobile — Détail', kind: 'frame', depth: 0 },
  { id: 'slide-02', label: 'Slide 02 — Pitch Deck', kind: 'slide', depth: 0 },
  { id: 'whiteboard', label: 'Tableau blanc · Notes', kind: 'sticky', depth: 0 },
] as const

interface ProtoGeometry {
  path: string
  x1: number
  y1: number
  x2: number
  y2: number
  midX: number
  midY: number
}

export function FormaSection() {
  const [activeTool, setActiveTool] = useState<string>('select')
  const [inspectorTab, setInspectorTab] = useState<'design' | 'prototype'>('design')
  const [selectedTreeId, setSelectedTreeId] = useState<string>('target-card')
  const [protoWire, setProtoWire] = useState<ProtoGeometry | null>(null)

  const stageRef = useRef<HTMLDivElement>(null)
  const sourcePortRef = useRef<HTMLSpanElement>(null)
  const targetPortRef = useRef<HTMLSpanElement>(null)

  const measureProtoWire = useCallback(() => {
    const stage = stageRef.current
    const src = sourcePortRef.current
    const tgt = targetPortRef.current
    if (!stage || !src || !tgt) return

    const sRect = stage.getBoundingClientRect()
    if (sRect.width === 0 || sRect.height === 0) return

    const r1 = src.getBoundingClientRect()
    const r2 = tgt.getBoundingClientRect()

    const x1 = r1.left - sRect.left + r1.width / 2
    const y1 = r1.top - sRect.top + r1.height / 2
    const x2 = r2.left - sRect.left + r2.width / 2
    const y2 = r2.top - sRect.top + r2.height / 2
    const dx = Math.max(Math.abs(x2 - x1) * 0.45, 36)

    setProtoWire({
      x1,
      y1,
      x2,
      y2,
      midX: (x1 + x2) / 2,
      midY: (y1 + y2) / 2 - 12,
      path: `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`,
    })
  }, [])

  useLayoutEffect(() => {
    measureProtoWire()
    const stage = stageRef.current
    if (!stage || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => measureProtoWire())
    ro.observe(stage)
    window.addEventListener('resize', measureProtoWire)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measureProtoWire)
    }
  }, [measureProtoWire])

  return (
    <section
      id="app-forma"
      aria-labelledby="forma-heading"
      className="w-full relative z-20 py-24 md:py-32 px-4 md:px-8 overflow-hidden bg-[#F8FAFC] dark:bg-[#0E1116]"
    >
      {/* Unique Isometric Construction Grid Background (with subtle scroll parallax) */}
      <div
        aria-hidden="true"
        className="forma-iso-bg bg-forma-isometric pointer-events-none absolute -inset-y-16 inset-x-0 opacity-90"
      />

      {/* Restrained Powder-Blue Ambient Illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[18%] right-[10%] w-[560px] h-[560px] rounded-full blur-3xl bg-[#B2DBF5]/22 dark:bg-[#B2DBF5]/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[12%] left-[6%] w-[460px] h-[460px] rounded-full blur-3xl bg-[#DCEFFD]/38 dark:bg-[#B2DBF5]/8"
      />

      <div className="max-w-7xl mx-auto flex flex-col gap-12 relative z-10">
        {/* TOP AREA — Matching GraphLabs exact hierarchy & proportions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          {/* Left: Large Application Name + Short Headline + Concise Description */}
          <div className="forma-copy lg:col-span-6 flex flex-col items-start">
            <div className="overflow-hidden mb-3">
              <h2
                id="forma-heading"
                className="forma-title forma-title-shimmer text-5xl md:text-6xl xl:text-7xl font-semibold tracking-tighter leading-[1.02] inline-flex items-center gap-3.5"
              >
                <span>Forma</span>
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-3 rounded-full bg-[#B2DBF5] shadow-[0_0_20px_rgba(178,219,245,0.95)] animate-pulse"
                />
              </h2>
            </div>

            <p className="text-2xl md:text-3xl font-medium tracking-tight text-stone-800 dark:text-stone-200 leading-tight mb-4">
              Donnez forme à vos idées.
            </p>

            <p className="text-base md:text-lg text-stone-600 dark:text-stone-400 font-light leading-relaxed max-w-xl">
              Concevez des interfaces, créez des présentations, esquissez vos idées sur tableau
              blanc et prototypez en temps réel dans un espace de design partagé.
            </p>
          </div>

          {/* Right: Three small floating feature cards aligned horizontally */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {FEATURES.map((feat) => {
              const Icon = feat.icon
              return (
                <div
                  key={feat.title}
                  className="forma-feature-card mat-surface rounded-2xl p-4 border border-stone-200/75 dark:border-white/10 flex flex-col gap-3"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#DCEFFD] dark:bg-[#B2DBF5]/20 border border-[#B2DBF5] dark:border-[#B2DBF5]/35 flex items-center justify-center text-stone-900 dark:text-[#B2DBF5]">
                    <Icon size={16} />
                  </span>
                  <div>
                    <h3 className="text-xs font-semibold tracking-tight text-stone-900 dark:text-stone-100 leading-snug">
                      {feat.title}
                    </h3>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400 font-light leading-relaxed mt-1">
                      {feat.detail}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* CENTER AREA — Large Realistic Collaborative UI/UX Design Software Window */}
        <div className="forma-window">
          <div className="mat-surface rounded-[2.25rem] p-3.5 md:p-5 border border-[#B2DBF5]/70 dark:border-[#B2DBF5]/25 shadow-2xl overflow-hidden relative bg-white/95 dark:bg-[#14171D]">
            {/* Top Software Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-3.5 border-b border-stone-200/80 dark:border-white/10 px-1">
              <div className="flex items-center gap-2.5">
                <div className="flex gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                </div>

                <span className="ml-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#DCEFFD] dark:bg-[#B2DBF5]/20 border border-[#B2DBF5] dark:border-[#B2DBF5]/35 text-stone-900 dark:text-[#dff1ff] text-[11px] font-semibold">
                  <PenTool size={12} />
                  Forma
                </span>

                <span className="text-xs font-medium text-stone-400 hidden sm:inline">
                  Design_System_App.frm
                </span>
              </div>

              {/* Center Design Tools Pill */}
              <div className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-stone-100/90 dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10">
                {TOP_TOOLS.map((tool) => {
                  const Icon = tool.icon
                  const isAct = activeTool === tool.id
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      title={tool.label}
                      aria-label={tool.label}
                      aria-pressed={isAct}
                      onClick={() => setActiveTool(tool.id)}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                        isAct
                          ? 'bg-[#B2DBF5] text-stone-900 shadow-xs'
                          : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-white/10'
                      }`}
                    >
                      <Icon size={13} />
                    </button>
                  )
                })}
              </div>

              {/* Right Collaborators + Prototype Preview + Share */}
              <div className="flex items-center gap-2.5">
                <div className="hidden sm:flex items-center -space-x-2" title="Collaborateurs en ligne">
                  <span className="w-6 h-6 rounded-full bg-[#B2DBF5] border-2 border-white dark:border-stone-900 text-[9px] font-bold text-stone-900 flex items-center justify-center">
                    A
                  </span>
                  <span className="w-6 h-6 rounded-full bg-[#C8B5F5] border-2 border-white dark:border-stone-900 text-[9px] font-bold text-stone-900 flex items-center justify-center">
                    M
                  </span>
                  <span className="w-6 h-6 rounded-full bg-stone-900 dark:bg-white border-2 border-white dark:border-stone-900 text-[8px] font-bold text-white dark:text-stone-900 flex items-center justify-center">
                    +2
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#DCEFFD] dark:bg-[#B2DBF5]/20 border border-[#B2DBF5] text-stone-900 dark:text-[#dff1ff] text-[10px] font-semibold">
                  <Play size={10} className="fill-current" />
                  Présenter
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-900 dark:bg-white text-white dark:text-stone-900 text-[10px] font-semibold">
                  <Share2 size={10} />
                  Partager
                </span>
              </div>
            </div>

            {/* 3-Pane Design Editor: Left Sidebar + Central Infinite Canvas + Right Properties Inspector */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch min-h-[540px]">
              {/* LEFT SIDEBAR: Pages, Layers & Components */}
              <div className="hidden md:flex md:col-span-2 flex-col justify-between rounded-2xl bg-stone-50/90 dark:bg-[#191D24] border border-stone-200/75 dark:border-white/10 p-3 text-left">
                <div className="flex flex-col gap-4">
                  {/* Pages */}
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-2">
                      Espaces
                    </div>
                    <div className="flex flex-col gap-1 text-[11px]">
                      <div className="px-2 py-1 rounded-lg bg-[#DCEFFD] dark:bg-[#B2DBF5]/20 text-stone-900 dark:text-white font-semibold">
                        Maquettes &amp; Proto
                      </div>
                      <div className="px-2 py-1 rounded-lg text-stone-500 dark:text-stone-400">
                        Deck Slides (6)
                      </div>
                      <div className="px-2 py-1 rounded-lg text-stone-500 dark:text-stone-400">
                        Tableau blanc
                      </div>
                    </div>
                  </div>

                  {/* Layers */}
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-2 flex items-center justify-between">
                      <span>Canevas</span>
                      <Layers size={10} />
                    </div>
                    <div className="flex flex-col gap-1">
                      {LAYER_TREE.map((item) => {
                        const isSel = selectedTreeId === item.id
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => setSelectedTreeId(item.id)}
                            style={{ paddingLeft: `${8 + item.depth * 10}px` }}
                            className={`w-full text-left pr-2 py-1 rounded-lg text-[10px] flex items-center gap-1.5 transition-colors ${
                              isSel
                                ? 'bg-[#B2DBF5]/40 dark:bg-[#B2DBF5]/20 text-stone-900 dark:text-white font-semibold'
                                : 'text-stone-600 dark:text-stone-400 hover:bg-white/70 dark:hover:bg-white/5'
                            }`}
                          >
                            {item.kind === 'component' ? (
                              <Component size={10} className="text-[#4a9cd4] dark:text-[#B2DBF5] shrink-0" />
                            ) : item.kind === 'slide' ? (
                              <Presentation size={10} className="text-[#4a9cd4] dark:text-[#B2DBF5] shrink-0" />
                            ) : item.kind === 'sticky' ? (
                              <StickyNote size={10} className="text-amber-500 shrink-0" />
                            ) : item.kind === 'frame' ? (
                              <Frame size={10} className="text-stone-400 shrink-0" />
                            ) : (
                              <Square size={9} className="text-stone-400 shrink-0" />
                            )}
                            <span className="truncate">{item.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>

                {/* Components library preview */}
                <div className="pt-3 border-t border-stone-200/70 dark:border-white/10">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-2">
                    Composants
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="rounded-lg bg-white dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10 p-1.5 text-center">
                      <div className="h-3 rounded bg-stone-900 dark:bg-[#B2DBF5] mb-1" />
                      <span className="text-[8px] font-medium text-stone-500 dark:text-stone-400">
                        Bouton
                      </span>
                    </div>
                    <div className="rounded-lg bg-white dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10 p-1.5 text-center">
                      <div className="h-3 rounded bg-[#DCEFFD] dark:bg-[#B2DBF5]/30 mb-1" />
                      <span className="text-[8px] font-medium text-stone-500 dark:text-stone-400">
                        Carte UI
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* CENTRAL INFINITE DESIGN CANVAS: Website Artboard + Mobile Artboard + Prototype Connector + Cursors */}
              <div
                ref={stageRef}
                className="md:col-span-7 rounded-2xl bg-[#F3F6FA] dark:bg-[#0D1015] border border-stone-200/80 dark:border-white/10 p-4 sm:p-5 relative overflow-hidden flex flex-col justify-center"
              >
                {/* Faint subtle precision canvas lines */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 opacity-40 dark:opacity-25 bg-forma-isometric"
                />

                {/* Prototype SVG Connection between Desktop Artboard and Mobile Artboard */}
                <svg
                  aria-hidden="true"
                  className="hidden sm:block pointer-events-none absolute inset-0 w-full h-full z-20 overflow-visible"
                  style={{ visibility: protoWire ? 'visible' : 'hidden' }}
                >
                  <defs>
                    <marker
                      id="forma-proto-arrow"
                      markerWidth="8"
                      markerHeight="8"
                      refX="6"
                      refY="4"
                      orient="auto"
                    >
                      <path d="M 0 1 L 7 4 L 0 7 z" fill="#4BA3E3" />
                    </marker>
                  </defs>
                  <path
                    className="forma-proto-wire"
                    d={protoWire?.path ?? 'M 0 0 L 0 0'}
                    fill="none"
                    stroke="#4BA3E3"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    markerEnd="url(#forma-proto-arrow)"
                    pathLength={100}
                    strokeDasharray={100}
                    strokeDashoffset={0}
                  />
                </svg>

                {/* Prototype Interaction Pill */}
                <div
                  aria-hidden="true"
                  className="forma-proto-badge hidden sm:inline-flex items-center gap-1 pointer-events-none absolute z-30 px-2 py-0.5 rounded-full bg-[#4BA3E3] text-white text-[9px] font-semibold shadow-md -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${protoWire?.midX ?? 0}px`,
                    top: `${protoWire?.midY ?? 0}px`,
                    visibility: protoWire ? 'visible' : 'hidden',
                  }}
                >
                  <Play size={8} className="fill-white" />
                  Au clic · 300 ms
                </div>

                {/* Two Artboards Composition: Desktop Website + Mobile App */}
                <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
                  {/* ARTBOARD 1: Website Interface (Desktop) */}
                  <div className="sm:col-span-8 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[10px] font-medium text-stone-400 px-1">
                      <span className="text-[#4a9cd4] dark:text-[#B2DBF5] font-semibold">
                        Desktop — Accueil
                      </span>
                      <span>1440 × 900</span>
                    </div>

                    <div className="rounded-2xl bg-white dark:bg-[#171B22] border border-stone-200/90 dark:border-white/12 shadow-xl p-4 flex flex-col gap-3.5 relative">
                      {/* Mock Website Navbar */}
                      <div className="flex items-center justify-between border-b border-stone-100 dark:border-white/10 pb-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className="w-4 h-4 rounded-md bg-gradient-to-br from-[#B2DBF5] to-[#C8B5F5]" />
                          <span className="text-[10px] font-bold tracking-tight text-stone-900 dark:text-white">
                            SOLARIS
                          </span>
                        </div>
                        <div className="flex gap-2.5 text-[9px] text-stone-400">
                          <span>Studio</span>
                          <span>Collection</span>
                          <span>Journal</span>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-stone-900 dark:bg-white text-white dark:text-stone-900 text-[8px] font-semibold">
                          Essayer
                        </span>
                      </div>

                      {/* Colorful Editorial Hero Banner inside Artboard */}
                      <div className="rounded-xl bg-gradient-to-br from-[#DCEFFD] via-[#F4F8FF] to-[#F5E1EC] dark:from-[#1f2d3a] dark:via-[#1b2230] dark:to-[#2b2031] p-3.5 border border-white/80 dark:border-white/10 flex items-center justify-between gap-3">
                        <div className="max-w-[60%]">
                          <span className="inline-block px-2 py-0.5 rounded-full bg-white/85 dark:bg-white/10 text-[8px] font-bold uppercase tracking-wider text-stone-700 dark:text-[#B2DBF5] mb-1.5">
                            Nouvelle interface
                          </span>
                          <div className="text-sm font-semibold tracking-tight text-stone-900 dark:text-white leading-snug">
                            Système visuel modulaire
                          </div>
                          <div className="text-[9px] text-stone-500 dark:text-stone-300 mt-1">
                            Auto-layout adaptatif &amp; tokens partagés.
                          </div>
                        </div>
                        <div className="w-20 h-20 rounded-xl overflow-hidden shadow-md border border-white/80 shrink-0">
                          <img
                            src="/graphlab/moodboard-blue.jpg"
                            alt="Aperçu interface web dans Forma"
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </div>

                      {/* Bottom Cards Row with Animated Target Component + Smart Alignment Guides */}
                      <div className="grid grid-cols-2 gap-3 relative pt-1">
                        {/* Static Sibling Card */}
                        <div className="rounded-xl bg-stone-50 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 p-3 flex flex-col gap-2">
                          <div className="w-7 h-7 rounded-lg bg-[#FFC6AE]/60 flex items-center justify-center text-[10px] font-bold text-stone-900">
                            01
                          </div>
                          <div className="text-[11px] font-semibold text-stone-800 dark:text-stone-100">
                            Grille fluide
                          </div>
                          <div className="h-1.5 w-4/5 rounded-full bg-stone-200 dark:bg-white/15" />
                        </div>

                        {/* ANIMATED TARGET COMPONENT (Selected + Nudged + Prototype Source) */}
                        <div className="forma-target-card relative rounded-xl bg-gradient-to-br from-[#DCEFFD]/80 to-white dark:from-[#B2DBF5]/20 dark:to-[#1c232d] border border-[#B2DBF5]/80 p-3 flex flex-col gap-2 shadow-sm">
                          {/* Smart Alignment Guides (briefly appear during GSAP nudge) */}
                          <div
                            aria-hidden="true"
                            className="forma-align-guide pointer-events-none absolute -left-3.5 top-1/2 -translate-y-1/2 flex items-center"
                          >
                            <span className="w-3.5 h-px bg-[#e86382]" />
                            <span className="px-1 py-0.5 rounded bg-[#e86382] text-white text-[7px] font-bold -ml-3 -mt-4">
                              16
                            </span>
                          </div>
                          <div
                            aria-hidden="true"
                            className="forma-align-guide pointer-events-none absolute left-1/2 -top-3.5 -translate-x-1/2 flex flex-col items-center"
                          >
                            <span className="h-3.5 w-px bg-[#e86382]" />
                            <span className="px-1 py-0.5 rounded bg-[#e86382] text-white text-[7px] font-bold -mt-3 ml-5">
                              24
                            </span>
                          </div>

                          {/* Blue Selection Outline + 4 Corner Handles */}
                          <div
                            aria-hidden="true"
                            className="forma-selection-box pointer-events-none absolute -inset-0.5 rounded-xl border-2 border-[#4BA3E3]"
                          >
                            <span className="absolute -top-1 -left-1 w-2 h-2 bg-white border border-[#4BA3E3] rounded-[2px]" />
                            <span className="absolute -top-1 -right-1 w-2 h-2 bg-white border border-[#4BA3E3] rounded-[2px]" />
                            <span className="absolute -bottom-1 -left-1 w-2 h-2 bg-white border border-[#4BA3E3] rounded-[2px]" />
                            <span className="absolute -bottom-1 -right-1 w-2 h-2 bg-white border border-[#4BA3E3] rounded-[2px]" />
                          </div>

                          <div className="flex items-center justify-between">
                            <span className="w-7 h-7 rounded-lg bg-[#B2DBF5] flex items-center justify-center text-[10px] font-bold text-stone-900">
                              02
                            </span>
                            <span className="text-[8px] font-bold uppercase tracking-wider text-[#3e8cc4] dark:text-[#B2DBF5]">
                              Auto-layout
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-stone-900 dark:text-white">
                            Carte interactive
                          </div>
                          <div className="h-1.5 w-3/4 rounded-full bg-[#B2DBF5]" />

                          {/* Prototype Output Port */}
                          <span
                            ref={sourcePortRef}
                            aria-hidden="true"
                            className="hidden sm:flex items-center justify-center absolute top-1/2 -right-2.5 -translate-y-1/2 w-4 h-4 rounded-full bg-[#4BA3E3] border-2 border-white dark:border-stone-900 shadow-sm z-20"
                          />
                        </div>
                      </div>

                      {/* Design Comment / Annotation Pin */}
                      <div className="forma-comment-pin absolute -top-3 right-5 z-30 flex items-center gap-1.5 px-2.5 py-1 rounded-full rounded-bl-xs bg-white dark:bg-[#1e242e] border border-[#B2DBF5] shadow-lg text-[9px]">
                        <span className="w-4 h-4 rounded-full bg-[#B2DBF5] text-stone-900 font-bold flex items-center justify-center text-[8px]">
                          A
                        </span>
                        <span className="font-medium text-stone-700 dark:text-stone-200">
                          Aligné sur 24 px !
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* ARTBOARD 2: Mobile App Interface (iOS) */}
                  <div className="sm:col-span-4 flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[10px] font-medium text-stone-400 px-1">
                      <span className="inline-flex items-center gap-1 font-semibold text-stone-600 dark:text-stone-300">
                        <Smartphone size={10} /> Mobile
                      </span>
                      <span>390 × 844</span>
                    </div>

                    <div className="relative rounded-[1.5rem] bg-white dark:bg-[#171B22] border border-stone-200/90 dark:border-white/12 shadow-xl p-3 flex flex-col gap-2.5 min-h-[280px]">
                      {/* Prototype Input Port */}
                      <span
                        ref={targetPortRef}
                        aria-hidden="true"
                        className="hidden sm:block absolute top-1/2 -left-2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white border-2 border-[#4BA3E3] shadow-sm z-20"
                      />

                      {/* Dynamic Island / Status */}
                      <div className="w-12 h-2.5 rounded-full bg-stone-900/85 dark:bg-white/20 mx-auto mb-0.5" />

                      {/* Colorful Mobile Hero Card */}
                      <div className="h-28 rounded-xl overflow-hidden relative border border-white/70 dark:border-white/10">
                        <img
                          src="/graphlab/art-3d-cubes.jpg"
                          alt="Aperçu prototype mobile dans Forma"
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent flex items-end p-2.5">
                          <span className="text-[10px] font-semibold text-white leading-tight">
                            Collection 2026
                          </span>
                        </div>
                      </div>

                      {/* Mobile Interactive Pills */}
                      <div className="flex gap-1.5">
                        <span className="flex-1 py-1 rounded-lg bg-[#DCEFFD] dark:bg-[#B2DBF5]/20 text-[8px] font-bold text-center text-stone-900 dark:text-[#dff1ff]">
                          Aperçu
                        </span>
                        <span className="flex-1 py-1 rounded-lg bg-stone-100 dark:bg-white/[0.05] text-[8px] font-medium text-center text-stone-500 dark:text-stone-400">
                          Tokens
                        </span>
                      </div>

                      {/* Mobile Bottom Action */}
                      <div className="forma-mobile-cta mt-auto rounded-xl bg-stone-900 dark:bg-[#B2DBF5] text-white dark:text-stone-950 py-2 text-center text-[9px] font-semibold transition-shadow">
                        Ouvrir le prototype
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Infinite Canvas Strip: Presentation Slide (Google Slides) + Whiteboard Sticky Notes & Hand-drawn Sketch (Miro / Excalidraw) */}
                <div className="relative z-10 grid grid-cols-1 sm:grid-cols-12 gap-4 mt-5 items-center">
                  {/* Presentation Slide Frame (Google Slides DNA) */}
                  <div className="sm:col-span-7 flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[9px] font-medium text-stone-400 px-1">
                      <span className="inline-flex items-center gap-1 font-semibold text-stone-600 dark:text-stone-300">
                        <Presentation size={10} className="text-[#4a9cd4] dark:text-[#B2DBF5]" />
                        Slide 02 / 06 — Pitch Produit
                      </span>
                      <span>16:9</span>
                    </div>
                    <div className="forma-slide-card rounded-xl bg-white dark:bg-[#171B22] border border-stone-200/90 dark:border-white/12 shadow-md p-3 flex items-center justify-between gap-3 relative">
                      <span
                        aria-hidden="true"
                        className="forma-slide-outline pointer-events-none absolute -inset-0.5 rounded-xl border-2 border-[#4BA3E3] opacity-0"
                      />
                      <div>
                        <div className="text-[8px] font-bold uppercase tracking-widest text-[#4a9cd4] dark:text-[#B2DBF5]">
                          Présentation interactive
                        </div>
                        <div className="text-xs font-semibold text-stone-900 dark:text-white mt-0.5">
                          Lancement Q4 — Identité &amp; Produit
                        </div>
                        <div className="flex items-center gap-1.5 mt-2">
                          <span className="forma-slide-bar h-1.5 w-8 rounded-full bg-[#B2DBF5] origin-left" />
                          <span className="h-1.5 w-4 rounded-full bg-stone-200 dark:bg-white/15" />
                          <span className="h-1.5 w-4 rounded-full bg-stone-200 dark:bg-white/15" />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="w-9 h-7 rounded-md bg-[#DCEFFD] dark:bg-[#B2DBF5]/20 border border-[#B2DBF5]/70" />
                        <span className="w-9 h-7 rounded-md bg-stone-100 dark:bg-white/[0.06] border border-stone-200 dark:border-white/10" />
                      </div>
                    </div>
                  </div>

                  {/* Whiteboard Zone: Miro Sticky Notes + Excalidraw Hand-drawn Sketch */}
                  <div className="sm:col-span-5 flex items-center justify-end gap-2.5 relative pt-2">
                    {/* Excalidraw-style hand-drawn sketchy connector */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 64 36"
                      className="hidden sm:block w-11 h-7 text-stone-400/80 dark:text-stone-500 -mr-2 shrink-0"
                      fill="none"
                    >
                      <path
                        d="M 4 28 Q 22 6, 56 14"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeDasharray="3 3"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 50 9 L 58 14 L 51 19"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>

                    <div className="forma-sticky-note relative w-28 rounded-lg bg-[#FEF3C7] dark:bg-[#3a331d] border border-[#F5D99A] dark:border-[#F5D99A]/35 p-2.5 shadow-sm -rotate-2">
                      <span
                        aria-hidden="true"
                        className="forma-sticky-outline pointer-events-none absolute -inset-0.5 rounded-lg border-2 border-[#7C6EE6] opacity-0"
                      />
                      <div className="text-[9px] font-semibold text-stone-800 dark:text-[#fde68a] leading-snug">
                        Ajouter le flux utilisateur en slide 3
                      </div>
                      <div className="text-[8px] text-stone-500 dark:text-stone-400 mt-1">
                        Atelier · Miro
                      </div>
                    </div>

                    <div className="w-24 rounded-lg bg-[#FCE7F3] dark:bg-[#35202b] border border-[#F5B7C7] dark:border-[#F5B7C7]/35 p-2.5 shadow-sm rotate-2">
                      <div className="text-[9px] font-semibold text-stone-800 dark:text-[#fbcfe8] leading-snug">
                        Croquis libre validé ✓
                      </div>
                      <div className="text-[8px] text-stone-500 dark:text-stone-400 mt-1">
                        Esquisse
                      </div>
                    </div>
                  </div>
                </div>

                {/* Collaborative Cursor 1: Alice */}
                <div
                  aria-hidden="true"
                  className="forma-cursor-alice hidden sm:flex flex-col items-start pointer-events-none absolute z-30 left-[44%] top-[52%] drop-shadow-md"
                >
                  <span className="forma-alice-ping absolute -top-1 -left-1 w-4 h-4 rounded-full border-2 border-[#4BA3E3] opacity-0 scale-50" />
                  <MousePointer2 size={16} className="text-[#4BA3E3] fill-[#4BA3E3]" />
                  <span className="px-2 py-0.5 rounded-full bg-[#4BA3E3] text-white text-[9px] font-bold ml-3 -mt-1 shadow-xs">
                    Alice
                  </span>
                </div>

                {/* Collaborative Cursor 2: Marc */}
                <div
                  aria-hidden="true"
                  className="forma-cursor-marc hidden sm:flex flex-col items-start pointer-events-none absolute z-30 right-[18%] bottom-[22%] drop-shadow-md"
                >
                  <span className="forma-marc-ping absolute -top-1 -left-1 w-4 h-4 rounded-full border-2 border-[#7C6EE6] opacity-0 scale-50" />
                  <MousePointer2 size={16} className="text-[#7C6EE6] fill-[#7C6EE6]" />
                  <span className="px-2 py-0.5 rounded-full bg-[#7C6EE6] text-white text-[9px] font-bold ml-3 -mt-1 shadow-xs">
                    Marc
                  </span>
                </div>
              </div>

              {/* RIGHT PROPERTIES & DESIGN INSPECTOR PANEL */}
              <div className="md:col-span-3 rounded-2xl bg-stone-50/95 dark:bg-[#191D24] border border-stone-200/80 dark:border-white/10 p-3 flex flex-col justify-between gap-3">
                <div className="flex flex-col gap-3.5">
                  {/* Design / Prototype Tabs */}
                  <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-stone-200/70 dark:bg-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setInspectorTab('design')}
                      className={`py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                        inspectorTab === 'design'
                          ? 'bg-white dark:bg-white/15 text-stone-900 dark:text-white shadow-xs'
                          : 'text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      Design
                    </button>
                    <button
                      type="button"
                      onClick={() => setInspectorTab('prototype')}
                      className={`py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                        inspectorTab === 'prototype'
                          ? 'bg-white dark:bg-white/15 text-stone-900 dark:text-white shadow-xs'
                          : 'text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      Prototype
                    </button>
                  </div>

                  {/* Position & Size */}
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">
                      Disposition
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      {[
                        ['X', '48'],
                        ['Y', '124'],
                        ['L', '216'],
                        ['H', '104'],
                      ].map(([k, v]) => (
                        <div
                          key={k}
                          className="rounded-lg bg-white dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10 px-2 py-1 flex justify-between"
                        >
                          <span className="text-stone-400">{k}</span>
                          <span className="font-semibold text-stone-800 dark:text-stone-100 tabular-nums">
                            {v}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Auto-Layout Controls */}
                  <div className="pt-2 border-t border-stone-200/70 dark:border-white/10">
                    <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">
                      <span>Auto-Layout</span>
                      <AlignHorizontalSpaceAround size={11} className="text-[#4a9cd4] dark:text-[#B2DBF5]" />
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <div className="rounded-lg bg-[#DCEFFD]/65 dark:bg-[#B2DBF5]/15 border border-[#B2DBF5]/80 dark:border-[#B2DBF5]/30 px-2 py-1 flex justify-between">
                        <span className="text-stone-500 dark:text-stone-300">Écart</span>
                        <span className="font-semibold text-stone-900 dark:text-white">16 px</span>
                      </div>
                      <div className="rounded-lg bg-white dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10 px-2 py-1 flex justify-between">
                        <span className="text-stone-400">Rayon</span>
                        <span className="font-semibold text-stone-800 dark:text-stone-100">12 px</span>
                      </div>
                    </div>
                  </div>

                  {/* Typography Properties */}
                  <div className="pt-2 border-t border-stone-200/70 dark:border-white/10">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">
                      Typographie
                    </div>
                    <div className="rounded-lg bg-white dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10 px-2.5 py-1.5 text-[10px] font-semibold text-stone-800 dark:text-stone-100 mb-1.5">
                      Manrope
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                      <div className="rounded-lg bg-white dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10 px-2 py-1 text-stone-700 dark:text-stone-200">
                        Medium
                      </div>
                      <div className="rounded-lg bg-white dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10 px-2 py-1 text-stone-700 dark:text-stone-200 tabular-nums">
                        18 px
                      </div>
                    </div>
                  </div>

                  {/* Color & Fill */}
                  <div className="pt-2 border-t border-stone-200/70 dark:border-white/10">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">
                      Remplissage
                    </div>
                    <div className="rounded-lg bg-white dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10 px-2 py-1.5 flex items-center justify-between text-[10px]">
                      <span className="inline-flex items-center gap-2 font-mono text-stone-700 dark:text-stone-200">
                        <span className="w-3.5 h-3.5 rounded bg-[#B2DBF5] border border-black/10" />
                        #B2DBF5
                      </span>
                      <span className="text-stone-400">100%</span>
                    </div>
                  </div>
                </div>

                {/* Prototype Interaction Footer */}
                <div className="pt-2.5 border-t border-stone-200/70 dark:border-white/10 rounded-xl bg-[#DCEFFD]/50 dark:bg-[#B2DBF5]/10 px-2.5 py-2 border border-[#B2DBF5]/50 dark:border-[#B2DBF5]/20">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-[#3e8cc4] dark:text-[#B2DBF5]">
                    Interaction active
                  </div>
                  <div className="text-[10px] font-medium text-stone-700 dark:text-stone-200 mt-0.5">
                    Au clic → Mobile Détail (Ressort)
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM AREA — Full-Width Horizontal CTA Banner matching GraphLabs */}
        <div className="forma-copy mat-surface rounded-[1.75rem] p-5 sm:p-6 md:px-8 border border-[#B2DBF5]/80 dark:border-[#B2DBF5]/30 bg-gradient-to-r from-white/95 via-[#DCEFFD]/55 to-[#B2DBF5]/35 dark:from-[#15181F] dark:via-[#17212D] dark:to-[#B2DBF5]/15 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-5 shadow-lg">
          <div className="flex items-center gap-4">
            <span className="w-12 h-12 rounded-2xl bg-[#DCEFFD] dark:bg-[#B2DBF5]/25 border border-[#B2DBF5] flex items-center justify-center text-stone-900 dark:text-[#dff1ff] shrink-0 shadow-xs">
              <PenTool size={20} />
            </span>
            <div>
              <div className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                Prêt à donner vie à vos interfaces ?
              </div>
              <div className="text-sm text-stone-500 dark:text-stone-400 font-light">
                Concevez vos interfaces, tableaux blancs et présentations avec Forma.
              </div>
            </div>
          </div>

          <Link
            to="/apps/forma"
            className="btn-primary magnetic-btn group px-9 py-4 rounded-2xl text-sm md:text-base font-semibold inline-flex items-center justify-center gap-3 shrink-0 active:scale-[0.98]"
          >
            <span>Découvrir Forma</span>
            <ArrowRight
              size={18}
              className="transition-transform duration-300 group-hover:translate-x-1"
            />
          </Link>
        </div>
      </div>
    </section>
  )
}
