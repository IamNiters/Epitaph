import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Film,
  Hand,
  Image as ImageIcon,
  Layers,
  MousePointer2,
  Pause,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Scissors,
  Send,
  Sparkles,
  Type,
  Undo2,
  Workflow,
  Zap,
} from 'lucide-react'

// Authentic GraphLabs models (from lib/modelConfig.ts), curated for the showcase
const IMAGE_MODELS = [
  {
    id: 'nano-banana-2',
    name: 'Nano Banana 2',
    provider: 'Google',
    ratio: '4:5',
    quality: '4K',
    outputImage: '/graphlab/abstract-orange.jpg',
    batchImages: ['/graphlab/abstract-orange.jpg', '/graphlab/art-3d-cubes.jpg', '/graphlab/cyberpunk-city.jpg'],
  },
  {
    id: 'flux-2-flex',
    name: 'Flux 2 Flex Pro',
    provider: 'Black Forest Labs',
    ratio: '16:9',
    quality: '4K',
    outputImage: '/graphlab/art-3d-cubes.jpg',
    batchImages: ['/graphlab/art-3d-cubes.jpg', '/graphlab/moodboard-blue.jpg', '/graphlab/abstract-orange.jpg'],
  },
  {
    id: 'seedream-5-pro',
    name: 'Seedream 5.0 Pro',
    provider: 'ByteDance',
    ratio: '1:1',
    quality: '2K',
    outputImage: '/graphlab/cyberpunk-city.jpg',
    batchImages: ['/graphlab/cyberpunk-city.jpg', '/graphlab/abstract-orange.jpg', '/graphlab/moodboard-blue.jpg'],
  },
] as const

const VIDEO_MODELS = [
  { id: 'kling-3', name: 'Kling 3.0', provider: 'Kling', duration: '5s', format: '9:16' },
  { id: 'veo-3-1', name: 'Veo 3.1 Quality', provider: 'Google', duration: '6s', format: '16:9' },
  { id: 'seedance-2-5', name: 'Seedance 2.5', provider: 'ByteDance', duration: '5s', format: '9:16' },
] as const

// Pastel re-adaptation of GraphLabs lib/edgeStyles.ts handle & wire colors
const PORT_COLORS = {
  prompt: '#7ED8C9', // Mint pastel (GraphLabs prompt teal)
  resource: '#FFC6AE', // Peach pastel (GraphLabs image/resource orange)
  imageOut: '#C8B5F5', // Soft Lavender (GraphLabs startFrame/image indigo)
  videoOut: '#A9D9F5', // Powder Blue (GraphLabs video cyan)
} as const

type FactoryStage =
  | 0 // Entrées prêtes (Prompt + Image)
  | 1 // Branchement câble 1 : TEXT #1 -> IMAGE GEN #1
  | 2 // Branchement câble 2 : IMAGE #1 -> IMAGE GEN #1
  | 3 // Branchement câble 3 : IMAGE GEN #1 -> VIDEO GEN #1 (startFrame)
  | 4 // Génération IMAGE GEN #1 en cours
  | 5 // Génération VIDEO GEN #1 en cours
  | 6 // IA Factory terminée : lot multi-contenus prêt

const STAGE_META: Array<{
  step: number
  label: string
  caption: string
  durationMs: number
}> = [
  {
    step: 1,
    label: 'Entrées',
    caption: '1. Préparez un prompt avec @IMAGE #1 et une référence visuelle.',
    durationMs: 1700,
  },
  {
    step: 2,
    label: 'Brancher',
    caption: '2. Tirez un câble du port Prompt vers le générateur d’images.',
    durationMs: 1750,
  },
  {
    step: 2,
    label: 'Brancher',
    caption: '2. Reliez votre référence visuelle au port Image pour guider le style.',
    durationMs: 1750,
  },
  {
    step: 2,
    label: 'Brancher',
    caption: '2. Chaînez la sortie Image vers le port Start Frame de Vidéo Gen.',
    durationMs: 1850,
  },
  {
    step: 3,
    label: 'Générer',
    caption: '3. Le flux s’exécute : Nano Banana 2 génère le visuel 4K et ses variantes.',
    durationMs: 2100,
  },
  {
    step: 3,
    label: 'Générer',
    caption: '3. L’image générée alimente automatiquement la synthèse vidéo.',
    durationMs: 2200,
  },
  {
    step: 4,
    label: 'IA Factory',
    caption: '4. Usine prête : 3 visuels HD + 1 vidéo animée synchronisés dans le studio.',
    durationMs: 3600,
  },
]

const CAPABILITIES = [
  {
    title: "Génération d'images et de vidéos",
    detail: 'Produisez visuels 4K et séquences animées depuis une seule chaîne nodale.',
    icon: ImageIcon,
  },
  {
    title: 'Workflows IA multimodèles',
    detail: 'Reliez Nano Banana, Flux, Kling ou Veo avec des ports typés et visuels.',
    icon: Workflow,
  },
  {
    title: 'Automatisation créative',
    detail: 'Transformez un brief en véritable usine à contenus multi-variantes.',
    icon: Zap,
  },
]

interface WireGeometry {
  id: 'promptToImg' | 'refToImg' | 'imgToVid' | 'promptToVid'
  x1: number
  y1: number
  x2: number
  y2: number
  path: string
  srcColor: string
  tgtColor: string
}

function makeBezier(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(Math.abs(x2 - x1) * 0.48, 42)
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`
}

interface GraphLabsSectionProps {
  onDiscover: (prompt?: string) => void
}

export function GraphLabsSection({ onDiscover }: GraphLabsSectionProps) {
  const [stage, setStage] = useState<FactoryStage>(6)
  const [autoPlay, setAutoPlay] = useState<boolean>(true)
  const [activeTool, setActiveTool] = useState<'select' | 'hand' | 'cut'>('select')
  const [imageModelIdx, setImageModelIdx] = useState<number>(0)
  const [videoModelIdx, setVideoModelIdx] = useState<number>(0)
  const [wires, setWires] = useState<WireGeometry[]>([])
  const [cursorArrived, setCursorArrived] = useState<boolean>(false)

  const canvasRef = useRef<HTMLDivElement>(null)
  const promptOutRef = useRef<HTMLSpanElement>(null)
  const refOutRef = useRef<HTMLSpanElement>(null)
  const imgPromptInRef = useRef<HTMLSpanElement>(null)
  const imgRefInRef = useRef<HTMLSpanElement>(null)
  const imgOutRef = useRef<HTMLSpanElement>(null)
  const vidFrameInRef = useRef<HTMLSpanElement>(null)
  const vidPromptInRef = useRef<HTMLSpanElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const hasStartedDemoRef = useRef<boolean>(false)

  const activeImageModel = IMAGE_MODELS[imageModelIdx]
  const activeVideoModel = VIDEO_MODELS[videoModelIdx]

  // Measure real handle positions inside the canvas so Bezier wires & drag cursor align pixel-perfectly
  const measureWires = useCallback(() => {
    const root = canvasRef.current
    if (!root) return
    const rootRect = root.getBoundingClientRect()
    if (rootRect.width === 0 || rootRect.height === 0) return

    const centerOf = (el: HTMLElement | null) => {
      if (!el) return null
      const r = el.getBoundingClientRect()
      return {
        x: r.left - rootRect.left + r.width / 2,
        y: r.top - rootRect.top + r.height / 2,
      }
    }

    const pOut = centerOf(promptOutRef.current)
    const rOut = centerOf(refOutRef.current)
    const iPromptIn = centerOf(imgPromptInRef.current)
    const iRefIn = centerOf(imgRefInRef.current)
    const iOut = centerOf(imgOutRef.current)
    const vFrameIn = centerOf(vidFrameInRef.current)
    const vPromptIn = centerOf(vidPromptInRef.current)

    const next: WireGeometry[] = []
    if (pOut && iPromptIn) {
      next.push({
        id: 'promptToImg',
        x1: pOut.x,
        y1: pOut.y,
        x2: iPromptIn.x,
        y2: iPromptIn.y,
        path: makeBezier(pOut.x, pOut.y, iPromptIn.x, iPromptIn.y),
        srcColor: PORT_COLORS.prompt,
        tgtColor: PORT_COLORS.prompt,
      })
    }
    if (rOut && iRefIn) {
      next.push({
        id: 'refToImg',
        x1: rOut.x,
        y1: rOut.y,
        x2: iRefIn.x,
        y2: iRefIn.y,
        path: makeBezier(rOut.x, rOut.y, iRefIn.x, iRefIn.y),
        srcColor: PORT_COLORS.resource,
        tgtColor: PORT_COLORS.resource,
      })
    }
    if (iOut && vFrameIn) {
      next.push({
        id: 'imgToVid',
        x1: iOut.x,
        y1: iOut.y,
        x2: vFrameIn.x,
        y2: vFrameIn.y,
        path: makeBezier(iOut.x, iOut.y, vFrameIn.x, vFrameIn.y),
        srcColor: PORT_COLORS.imageOut,
        tgtColor: PORT_COLORS.videoOut,
      })
    }
    if (pOut && vPromptIn) {
      next.push({
        id: 'promptToVid',
        x1: pOut.x,
        y1: pOut.y,
        x2: vPromptIn.x,
        y2: vPromptIn.y,
        path: makeBezier(pOut.x, pOut.y, vPromptIn.x, vPromptIn.y),
        srcColor: PORT_COLORS.prompt,
        tgtColor: PORT_COLORS.prompt,
      })
    }
    setWires(next)
  }, [])

  useLayoutEffect(() => {
    measureWires()
    const root = canvasRef.current
    if (!root || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(() => measureWires())
    ro.observe(root)
    window.addEventListener('resize', measureWires)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measureWires)
    }
  }, [measureWires])

  // Start the live wiring & generation choreography once the section enters the viewport
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) {
      setStage(6)
      setAutoPlay(false)
      return
    }
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !hasStartedDemoRef.current) {
          hasStartedDemoRef.current = true
          setStage(0)
          setAutoPlay(true)
        }
      },
      { threshold: 0.28 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // Animate the virtual pointer dragging from source port -> target port on each wiring stage
  useEffect(() => {
    if (stage !== 1 && stage !== 2 && stage !== 3) {
      setCursorArrived(false)
      return
    }
    setCursorArrived(false)
    let raf2 = 0
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => setCursorArrived(true))
    })
    return () => {
      cancelAnimationFrame(raf1)
      cancelAnimationFrame(raf2)
    }
  }, [stage])

  // Advance stages smoothly when autoPlay is enabled
  useEffect(() => {
    if (!autoPlay) return
    const ms = STAGE_META[stage].durationMs
    const timer = window.setTimeout(() => {
      setStage((prev) => ((prev + 1) % STAGE_META.length) as FactoryStage)
    }, ms)
    return () => window.clearTimeout(timer)
  }, [stage, autoPlay])

  // Derived connection & execution states
  const promptWireConnected = stage >= 1
  const refWireConnected = stage >= 2
  const imgToVidConnected = stage >= 3
  const imgRunning = stage === 4
  const imgDone = stage >= 5
  const vidRunning = stage === 5
  const vidDone = stage >= 6

  // Which wire is actively being dragged/connected right now?
  const activeWiringId: WireGeometry['id'] | null =
    stage === 1 ? 'promptToImg' : stage === 2 ? 'refToImg' : stage === 3 ? 'imgToVid' : null
  const activeWire = wires.find((w) => w.id === activeWiringId) ?? null

  function triggerReplay() {
    setStage(0)
    setAutoPlay(true)
  }

  function jumpToPhase(stepNumber: number) {
    setAutoPlay(false)
    if (stepNumber === 1) setStage(0)
    else if (stepNumber === 2) setStage(1)
    else if (stepNumber === 3) setStage(4)
    else setStage(6)
  }

  function handleRunGenerate() {
    setStage(4)
    setAutoPlay(true)
  }

  const currentMeta = STAGE_META[stage]

  return (
    <section
      ref={sectionRef}
      id="app-graphlabs"
      aria-labelledby="graphlabs-heading"
      className="w-full relative z-20 py-28 md:py-36 px-4 md:px-8 overflow-hidden bg-[var(--bg-color)]"
    >
      {/* Subtle architectural background texture pattern */}
      <div
        aria-hidden="true"
        className="bg-subtle-pattern pointer-events-none absolute inset-0 opacity-75 dark:opacity-65"
      />

      {/* Subtle lavender ambient halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 right-[6%] -translate-y-1/2 w-[680px] h-[680px] rounded-full blur-3xl bg-[#C8B5F5]/22 dark:bg-[#C8B5F5]/10"
      />

      <div className="max-w-7xl mx-auto flex flex-col gap-12 relative z-10">
        {/* Top Asymmetric Editorial Row */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          {/* Left: Animated H2 GraphLabs + Headline + Description */}
          <div className="graphlabs-copy lg:col-span-6 flex flex-col items-start">
            <div className="overflow-hidden mb-3">
              <h2
                id="graphlabs-heading"
                className="graphlabs-title graphlabs-title-shimmer text-5xl md:text-6xl xl:text-7xl font-semibold tracking-tighter leading-[1.02] inline-flex items-center gap-3.5"
              >
                <span>GraphLabs</span>
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-3 rounded-full bg-[#C8B5F5] shadow-[0_0_20px_rgba(200,181,245,0.9)] animate-pulse"
                />
              </h2>
            </div>

            <p className="text-2xl md:text-3xl font-medium tracking-tight text-stone-800 dark:text-stone-200 leading-tight mb-4">
              Imaginez sans limites.
            </p>

            <p className="text-base md:text-lg text-stone-600 dark:text-stone-400 font-light leading-relaxed max-w-xl">
              Générez des images, créez des vidéos et orchestrez vos intelligences artificielles
              dans un espace de création unique.
            </p>
          </div>

          {/* Right: 3 Capabilities */}
          <div className="graphlabs-copy lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon
              return (
                <div
                  key={cap.title}
                  className="mat-surface rounded-2xl p-4 border border-stone-200/75 dark:border-white/10 flex flex-col gap-3"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#C8B5F5]/35 dark:bg-[#C8B5F5]/20 border border-[#C8B5F5]/70 dark:border-[#C8B5F5]/35 flex items-center justify-center text-stone-900 dark:text-[#C8B5F5]">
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

        {/* Large Interactive GraphLabs AI Content Factory Showcase Card */}
        <div className="graphlabs-canvas mat-surface rounded-[2.25rem] p-3.5 md:p-5 border border-[#C8B5F5]/60 dark:border-[#C8B5F5]/25 shadow-2xl overflow-hidden relative bg-white/95 dark:bg-[#151519]">
          {/* Studio Top Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-3.5 border-b border-stone-200/80 dark:border-white/10 px-1">
            <div className="flex items-center gap-2.5">
              <div className="flex gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
              </div>
              <span className="ml-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#C8B5F5]/35 dark:bg-[#C8B5F5]/20 border border-[#C8B5F5]/65 text-stone-900 dark:text-[#ebe4ff] text-[11px] font-semibold">
                <Sparkles size={12} />
                GraphLabs · IA Factory
              </span>
              <span className="text-xs font-medium text-stone-400 hidden sm:inline">
                Usine_Campagne_Produits.graph
              </span>
            </div>

            {/* Interactive 4-Step Workflow Guide Switcher */}
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { step: 1, label: '1. Entrées' },
                { step: 2, label: '2. Brancher' },
                { step: 3, label: '3. Générer' },
                { step: 4, label: '4. Sorties' },
              ].map((item) => {
                const active = currentMeta.step === item.step
                return (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => jumpToPhase(item.step)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-all border ${
                      active
                        ? 'bg-stone-900 text-white border-stone-900 dark:bg-[#C8B5F5] dark:text-stone-950 dark:border-[#C8B5F5] shadow-xs'
                        : 'bg-stone-100/80 dark:bg-white/[0.05] text-stone-600 dark:text-stone-300 border-stone-200/70 dark:border-white/10 hover:border-[#C8B5F5]'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}

              <button
                type="button"
                onClick={() => setAutoPlay((p) => !p)}
                aria-label={autoPlay ? 'Mettre en pause la démonstration' : 'Lire la démonstration'}
                title={autoPlay ? 'Pause' : 'Lecture'}
                className="w-7 h-7 rounded-full border border-stone-200/80 dark:border-white/15 bg-white dark:bg-white/[0.06] flex items-center justify-center text-stone-600 dark:text-stone-300 hover:border-[#C8B5F5]"
              >
                {autoPlay ? <Pause size={12} /> : <Play size={12} className="ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={triggerReplay}
                aria-label="Rejouer le branchement du workflow"
                title="Rejouer le branchement"
                className="w-7 h-7 rounded-full border border-stone-200/80 dark:border-white/15 bg-white dark:bg-white/[0.06] flex items-center justify-center text-stone-600 dark:text-stone-300 hover:border-[#C8B5F5]"
              >
                <RotateCcw size={12} />
              </button>
            </div>
          </div>

          {/* Live Pedagogical Banner explaining the active animation step */}
          <div className="mb-3.5 px-3.5 py-2 rounded-2xl bg-[#C8B5F5]/18 dark:bg-[#C8B5F5]/10 border border-[#C8B5F5]/45 dark:border-[#C8B5F5]/25 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-xs text-stone-800 dark:text-stone-100">
              <span className="w-2 h-2 rounded-full bg-[#8e6ff0] dark:bg-[#C8B5F5] animate-pulse shrink-0" />
              <span className="font-medium">{currentMeta.caption}</span>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-semibold text-stone-500 dark:text-stone-400">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: PORT_COLORS.prompt }} />
                Prompt
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: PORT_COLORS.resource }} />
                Image réf.
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: PORT_COLORS.imageOut }} />
                Start Frame
              </span>
            </div>
          </div>

          {/* Infinite Dotted Node Canvas (adapted from GraphLabs WorkflowCanvas + CanvasToolbar) */}
          <div
            ref={canvasRef}
            className="relative rounded-2xl border border-stone-200/80 dark:border-white/10 bg-[#F9F8F6] dark:bg-[#0F0F13] p-4 sm:p-6 md:pl-[74px] overflow-hidden min-h-[540px] flex flex-col justify-between gap-5"
            style={{
              backgroundImage: 'radial-gradient(rgba(148, 134, 185, 0.30) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          >
            {/* Docked Left Floating CanvasToolbar (from GraphLabs CanvasToolbar.tsx, Epitaph Studios style) */}
            <div
              aria-label="Barre d'outils du canevas GraphLabs"
              className="hidden md:flex flex-col items-center gap-1 p-1.5 rounded-2xl glass-panel border border-white/90 dark:border-white/10 shadow-xl absolute left-3.5 top-1/2 -translate-y-1/2 z-30"
            >
              <button
                type="button"
                onClick={triggerReplay}
                title="Ajouter un nœud (A)"
                aria-label="Ajouter un nœud"
                className="w-8 h-8 rounded-xl bg-[#C8B5F5]/40 dark:bg-[#C8B5F5]/25 border border-[#C8B5F5]/70 text-stone-900 dark:text-[#ece6ff] flex items-center justify-center hover:scale-105 transition-transform"
              >
                <Plus size={15} strokeWidth={2.4} />
              </button>
              <span className="w-4 h-px bg-stone-200 dark:bg-white/10 my-0.5" />
              {(
                [
                  { id: 'select', icon: MousePointer2, label: 'Sélection (V)' },
                  { id: 'hand', icon: Hand, label: 'Déplacer (H)' },
                  { id: 'cut', icon: Scissors, label: 'Couper un câble (C)' },
                ] as const
              ).map((tool) => {
                const Icon = tool.icon
                const isAct = activeTool === tool.id
                return (
                  <button
                    key={tool.id}
                    type="button"
                    title={tool.label}
                    aria-label={tool.label}
                    onClick={() => setActiveTool(tool.id)}
                    className={`w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${
                      isAct
                        ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 shadow-xs'
                        : 'text-stone-500 dark:text-stone-400 hover:bg-stone-100 dark:hover:bg-white/10'
                    }`}
                  >
                    <Icon size={14} />
                  </button>
                )
              })}
              <span className="w-4 h-px bg-stone-200 dark:bg-white/10 my-0.5" />
              <button
                type="button"
                onClick={() => setStage((s) => (Math.max(0, s - 1) as FactoryStage))}
                title="Étape précédente"
                aria-label="Étape précédente"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 transition-colors"
              >
                <Undo2 size={14} />
              </button>
              <button
                type="button"
                onClick={() => setStage((s) => (Math.min(6, s + 1) as FactoryStage))}
                title="Étape suivante"
                aria-label="Étape suivante"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100 dark:hover:bg-white/10 transition-colors"
              >
                <Redo2 size={14} />
              </button>
              <span className="w-4 h-px bg-stone-200 dark:bg-white/10 my-0.5" />
              <button
                type="button"
                onClick={() => onDiscover()}
                title="Exporter le workflow (.zip)"
                aria-label="Exporter le workflow"
                className="w-8 h-8 rounded-xl flex items-center justify-center text-stone-500 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10 transition-colors"
              >
                <Download size={14} />
              </button>
            </div>

            {/* Live Measured SVG Bezier Wires (adapted from CuttableEdge.tsx + edgeStyles.ts) */}
            <svg
              aria-hidden="true"
              className="hidden md:block absolute inset-0 w-full h-full pointer-events-none z-10 overflow-visible"
            >
              <defs>
                {wires.map((w) => (
                  <linearGradient
                    key={w.id}
                    id={`ep-gl-grad-${w.id}`}
                    gradientUnits="userSpaceOnUse"
                    x1={w.x1}
                    y1={w.y1}
                    x2={w.x2}
                    y2={w.y2}
                  >
                    <stop offset="0%" stopColor={w.srcColor} />
                    <stop offset="100%" stopColor={w.tgtColor} />
                  </linearGradient>
                ))}
              </defs>

              {wires.map((w) => {
                const isVisible =
                  (w.id === 'promptToImg' && promptWireConnected) ||
                  (w.id === 'refToImg' && refWireConnected) ||
                  (w.id === 'imgToVid' && imgToVidConnected) ||
                  (w.id === 'promptToVid' && imgToVidConnected)

                const isFlowing =
                  (w.id === 'promptToImg' && (imgRunning || stage === 1)) ||
                  (w.id === 'refToImg' && (imgRunning || stage === 2)) ||
                  (w.id === 'imgToVid' && (vidRunning || stage === 3)) ||
                  (w.id === 'promptToVid' && vidRunning)

                return (
                  <g key={w.id}>
                    {/* Soft ambient wire glow */}
                    <path
                      d={w.path}
                      fill="none"
                      stroke={`url(#ep-gl-grad-${w.id})`}
                      strokeWidth={isFlowing ? 6 : 4}
                      strokeLinecap="round"
                      style={{
                        opacity: isVisible ? (isFlowing ? 0.32 : 0.14) : 0,
                        transition: 'opacity 420ms ease',
                      }}
                    />
                    {/* Crisp main Bezier cable */}
                    <path
                      d={w.path}
                      fill="none"
                      stroke={`url(#ep-gl-grad-${w.id})`}
                      strokeWidth={w.id === 'refToImg' || w.id === 'imgToVid' ? 2.6 : 2.2}
                      strokeLinecap="round"
                      pathLength={100}
                      strokeDasharray={100}
                      strokeDashoffset={isVisible ? 0 : 100}
                      style={{
                        opacity: isVisible ? (w.id === 'promptToVid' ? 0.55 : 0.95) : 0,
                        transition: 'stroke-dashoffset 780ms cubic-bezier(0.22, 1, 0.36, 1), opacity 300ms ease',
                      }}
                    />
                    {/* Animated flowing data dashes during generation or wiring */}
                    {isVisible && isFlowing && (
                      <path
                        d={w.path}
                        fill="none"
                        stroke="#ffffff"
                        strokeOpacity={0.85}
                        strokeWidth={2}
                        strokeLinecap="round"
                        className="gl-wire-flow"
                      />
                    )}
                  </g>
                )
              })}
            </svg>

            {/* Animated Virtual Wiring Pointer showing HOW to plug one node into another */}
            {activeWire && (
              <div
                aria-hidden="true"
                className="hidden md:flex items-center gap-1.5 pointer-events-none absolute z-30"
                style={{
                  left: `${cursorArrived ? activeWire.x2 : activeWire.x1}px`,
                  top: `${cursorArrived ? activeWire.y2 : activeWire.y1}px`,
                  transform: 'translate(-6px, -6px)',
                  transition: cursorArrived
                    ? 'left 820ms cubic-bezier(0.22, 1, 0.36, 1), top 820ms cubic-bezier(0.22, 1, 0.36, 1)'
                    : 'none',
                }}
              >
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center shadow-lg border-2 border-white dark:border-stone-900"
                  style={{ backgroundColor: cursorArrived ? activeWire.tgtColor : activeWire.srcColor }}
                >
                  <MousePointer2 size={13} className="text-stone-900 fill-stone-900" />
                </span>
                <span className="px-2 py-0.5 rounded-full bg-stone-900 dark:bg-white text-white dark:text-stone-900 text-[9px] font-bold shadow-md whitespace-nowrap">
                  {cursorArrived ? 'Connecté !' : 'Branchement…'}
                </span>
              </div>
            )}

            {/* 3-Column GraphLabs Node Pipeline: INPUTS -> IMAGE GEN -> VIDEO GEN */}
            <div className="relative z-20 grid grid-cols-1 md:grid-cols-12 gap-6 xl:gap-8 items-center pt-5">
              {/* COLUMN 1: INPUT NODES (TEXT #1 + IMAGE #1) */}
              <div className="md:col-span-4 flex flex-col gap-7">
                {/* NODE: TEXT #1 (GraphLabs PromptNode with @mention chip) */}
                <div className="graphlabs-node relative">
                  <div className="text-[10px] font-semibold tracking-wider uppercase text-stone-400 mb-1.5 flex items-center justify-between px-0.5">
                    <span>TEXT #1</span>
                    <span className="text-[9px] font-medium text-stone-400">Prompt structuré</span>
                  </div>

                  <div className="glass-panel rounded-2xl p-3.5 border border-white/90 dark:border-white/12 shadow-lg relative bg-white/90 dark:bg-[#191920]/95">
                    <div className="flex items-center gap-2 mb-2 text-[11px] font-semibold text-stone-700 dark:text-stone-200">
                      <span
                        className="w-5 h-5 rounded-md flex items-center justify-center text-stone-900"
                        style={{ backgroundColor: PORT_COLORS.prompt }}
                      >
                        <Type size={11} />
                      </span>
                      <span>Direction créative</span>
                    </div>

                    <p className="text-xs leading-relaxed text-stone-700 dark:text-stone-200 bg-stone-50/90 dark:bg-white/[0.04] rounded-xl p-2.5 border border-stone-200/70 dark:border-white/10">
                      Flacon architectural inspiré de{' '}
                      <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-[#FFC6AE]/45 dark:bg-[#FFC6AE]/25 text-stone-900 dark:text-[#ffd9c7] font-semibold text-[11px]">
                        @IMAGE #1
                      </span>
                      , lumière dorée matinale, rendu studio 85 mm, textures minérales.
                    </p>

                    {/* Right Output Handle: Prompt (Mint) */}
                    <span
                      ref={promptOutRef}
                      title="Sortie Prompt"
                      className={`hidden md:flex items-center justify-center absolute top-1/2 -right-3 -translate-y-1/2 w-6 h-6 rounded-full border-2 border-white dark:border-stone-900 shadow-md transition-transform duration-300 ${
                        promptWireConnected ? 'scale-110' : 'scale-100'
                      }`}
                      style={{ backgroundColor: PORT_COLORS.prompt }}
                    >
                      <Type size={10} className="text-stone-900" />
                    </span>
                  </div>
                </div>

                {/* NODE: IMAGE #1 (GraphLabs ImageInputNode) */}
                <div className="graphlabs-node relative">
                  <div className="text-[10px] font-semibold tracking-wider uppercase text-stone-400 mb-1.5 flex items-center justify-between px-0.5">
                    <span>IMAGE #1</span>
                    <span className="text-[9px] font-medium text-stone-400">Référence style</span>
                  </div>

                  <div className="glass-panel rounded-2xl p-3 border border-white/90 dark:border-white/12 shadow-lg relative bg-white/90 dark:bg-[#191920]/95">
                    <div className="relative h-32 rounded-xl overflow-hidden border border-stone-200/70 dark:border-white/10">
                      <img
                        src="/graphlab/moodboard-blue.jpg"
                        alt="Référence visuelle Moodboard"
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-white/90 dark:bg-stone-950/80 text-[9px] font-semibold text-stone-800 dark:text-stone-100 shadow-xs">
                        moodboard-blue.jpg
                      </span>
                    </div>

                    {/* Right Output Handle: Image Reference (Peach) */}
                    <span
                      ref={refOutRef}
                      title="Sortie Image de référence"
                      className={`hidden md:flex items-center justify-center absolute top-1/2 -right-3 -translate-y-1/2 w-6 h-6 rounded-full border-2 border-white dark:border-stone-900 shadow-md transition-transform duration-300 ${
                        refWireConnected ? 'scale-110' : 'scale-100'
                      }`}
                      style={{ backgroundColor: PORT_COLORS.resource }}
                    >
                      <ImageIcon size={10} className="text-stone-900" />
                    </span>
                  </div>
                </div>
              </div>

              {/* COLUMN 2: IMAGE GEN #1 (GraphLabs GenerateNode with real models + generating border sweep) */}
              <div className="md:col-span-4 relative">
                <div className="text-[10px] font-semibold tracking-wider uppercase text-stone-400 mb-1.5 flex items-center justify-between px-0.5">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        imgRunning
                          ? 'bg-amber-400 animate-pulse'
                          : imgDone
                            ? 'bg-emerald-400'
                            : 'bg-stone-300 dark:bg-stone-600'
                      }`}
                    />
                    IMAGE GEN #1
                  </span>
                  <span className="text-[9px] font-medium text-stone-400">
                    {activeImageModel.provider}
                  </span>
                </div>

                <div
                  className={`graphlabs-node glass-panel rounded-2xl p-3.5 border shadow-xl relative bg-white/95 dark:bg-[#191920]/95 transition-all ${
                    imgRunning
                      ? 'gl-generating-ring border-transparent'
                      : 'border-white/90 dark:border-white/12'
                  }`}
                >
                  {/* Left Input Handle 1: Prompt */}
                  <span
                    ref={imgPromptInRef}
                    title="Entrée Prompt"
                    className={`hidden md:flex items-center justify-center absolute top-[32%] -left-3 -translate-y-1/2 w-6 h-6 rounded-full border-2 border-white dark:border-stone-900 shadow-md transition-all duration-300 ${
                      promptWireConnected ? 'scale-110 opacity-100' : 'opacity-65'
                    }`}
                    style={{ backgroundColor: PORT_COLORS.prompt }}
                  >
                    <Type size={10} className="text-stone-900" />
                  </span>

                  {/* Left Input Handle 2: Reference Image */}
                  <span
                    ref={imgRefInRef}
                    title="Entrée Image de référence"
                    className={`hidden md:flex items-center justify-center absolute top-[68%] -left-3 -translate-y-1/2 w-6 h-6 rounded-full border-2 border-white dark:border-stone-900 shadow-md transition-all duration-300 ${
                      refWireConnected ? 'scale-110 opacity-100' : 'opacity-65'
                    }`}
                    style={{ backgroundColor: PORT_COLORS.resource }}
                  >
                    <ImageIcon size={10} className="text-stone-900" />
                  </span>

                  {/* Preview canvas inside GenerateNode */}
                  <div className="relative h-48 rounded-xl overflow-hidden border border-stone-200/70 dark:border-white/10 bg-stone-100 dark:bg-stone-900 mb-3">
                    {imgDone ? (
                      <>
                        <img
                          src={activeImageModel.outputImage}
                          alt={`Visuel généré par ${activeImageModel.name}`}
                          className="w-full h-full object-cover transition-all duration-500"
                        />
                        <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-white/90 dark:bg-stone-950/80 text-[9px] font-bold text-stone-800 dark:text-stone-100 shadow-xs">
                          {activeImageModel.quality} · {activeImageModel.ratio}
                        </span>
                      </>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2.5 p-4 text-center bg-gradient-to-br from-[#C8B5F5]/18 via-transparent to-[#FFC6AE]/15">
                        <span className="w-10 h-10 rounded-2xl bg-[#C8B5F5]/30 border border-[#C8B5F5]/60 flex items-center justify-center text-stone-800 dark:text-[#C8B5F5]">
                          <Sparkles size={18} className={imgRunning ? 'animate-spin' : ''} />
                        </span>
                        <div className="text-[11px] font-semibold text-stone-700 dark:text-stone-200">
                          {imgRunning
                            ? `Génération ${activeImageModel.quality} en cours…`
                            : promptWireConnected && refWireConnected
                              ? 'Prêt à générer'
                              : 'En attente de branchement…'}
                        </div>
                        {imgRunning && (
                          <div className="w-36 h-1.5 rounded-full bg-stone-200 dark:bg-white/10 overflow-hidden">
                            <div className="h-full w-3/4 rounded-full bg-gradient-to-r from-[#C8B5F5] to-[#A9D9F5] animate-pulse" />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Real GraphLabs model selector pills + GenerateButton */}
                  <div className="flex flex-wrap gap-1 mb-2.5">
                    {IMAGE_MODELS.map((m, idx) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setImageModelIdx(idx)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors border ${
                          idx === imageModelIdx
                            ? 'bg-[#C8B5F5]/35 dark:bg-[#C8B5F5]/25 border-[#C8B5F5] text-stone-900 dark:text-white'
                            : 'bg-stone-50 dark:bg-white/[0.04] border-stone-200/70 dark:border-white/10 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                        }`}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200/70 dark:border-white/10">
                    <span className="text-[10px] font-medium text-stone-500 dark:text-stone-400">
                      Lot ×3 variantes
                    </span>
                    <button
                      type="button"
                      onClick={handleRunGenerate}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8B5F5]/35 dark:bg-[#C8B5F5]/25 border border-[#C8B5F5] text-stone-900 dark:text-white text-[11px] font-semibold hover:bg-[#C8B5F5]/55 transition-colors"
                    >
                      <Send size={10} />
                      Générer
                    </button>
                  </div>

                  {/* Right Output Handle: startFrameOut (Soft Lavender) */}
                  <span
                    ref={imgOutRef}
                    title="Sortie Image / Start Frame"
                    className={`hidden md:flex items-center justify-center absolute top-1/2 -right-3 -translate-y-1/2 w-6 h-6 rounded-full border-2 border-white dark:border-stone-900 shadow-md transition-transform duration-300 ${
                      imgToVidConnected ? 'scale-110' : 'scale-100'
                    }`}
                    style={{ backgroundColor: PORT_COLORS.imageOut }}
                  >
                    <ImageIcon size={10} className="text-stone-900" />
                  </span>
                </div>
              </div>

              {/* COLUMN 3: VIDEO GEN #1 (GraphLabs VideoGeneratorNode with live MP4 playback) */}
              <div className="md:col-span-4 relative">
                <div className="text-[10px] font-semibold tracking-wider uppercase text-stone-400 mb-1.5 flex items-center justify-between px-0.5">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        vidRunning
                          ? 'bg-amber-400 animate-pulse'
                          : vidDone
                            ? 'bg-emerald-400'
                            : 'bg-stone-300 dark:bg-stone-600'
                      }`}
                    />
                    VIDEO GEN #1
                  </span>
                  <span className="text-[9px] font-medium text-stone-400">
                    {activeVideoModel.duration} · {activeVideoModel.format}
                  </span>
                </div>

                <div
                  className={`graphlabs-node glass-panel rounded-2xl p-3.5 border shadow-xl relative bg-white/95 dark:bg-[#191920]/95 transition-all ${
                    vidRunning
                      ? 'gl-generating-ring border-transparent'
                      : 'border-white/90 dark:border-white/12'
                  }`}
                >
                  {/* Left Input Handle 1: Start Frame (from IMAGE GEN #1) */}
                  <span
                    ref={vidFrameInRef}
                    title="Entrée Start Frame"
                    className={`hidden md:flex items-center justify-center absolute top-[40%] -left-3 -translate-y-1/2 w-6 h-6 rounded-full border-2 border-white dark:border-stone-900 shadow-md transition-all duration-300 ${
                      imgToVidConnected ? 'scale-110 opacity-100' : 'opacity-65'
                    }`}
                    style={{ backgroundColor: PORT_COLORS.videoOut }}
                  >
                    <Film size={10} className="text-stone-900" />
                  </span>

                  {/* Left Input Handle 2: Prompt */}
                  <span
                    ref={vidPromptInRef}
                    title="Entrée Prompt Vidéo"
                    className={`hidden md:flex items-center justify-center absolute top-[72%] -left-3 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white dark:border-stone-900 shadow-md transition-all duration-300 ${
                      imgToVidConnected ? 'scale-105 opacity-100' : 'opacity-50'
                    }`}
                    style={{ backgroundColor: PORT_COLORS.prompt }}
                  >
                    <Type size={9} className="text-stone-900" />
                  </span>

                  {/* Video Output Viewport */}
                  <div className="relative h-48 rounded-xl overflow-hidden border border-stone-200/70 dark:border-white/10 bg-[#141418] mb-3">
                    {vidDone ? (
                      <>
                        <video
                          src="/graphlab/demo-video-1.mp4"
                          autoPlay
                          loop
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-x-2 bottom-2 flex items-center justify-between px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-sm text-[9px] text-white">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Play size={9} className="fill-white" /> {activeVideoModel.name}
                          </span>
                          <span>60 ips · Prêt</span>
                        </div>
                      </>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2.5 p-4 text-center bg-gradient-to-br from-[#A9D9F5]/15 via-[#16161c] to-[#F5B7C7]/15 text-stone-300">
                        <span className="w-10 h-10 rounded-2xl bg-[#A9D9F5]/20 border border-[#A9D9F5]/45 flex items-center justify-center text-[#A9D9F5]">
                          <Film size={18} className={vidRunning ? 'animate-pulse' : ''} />
                        </span>
                        <div className="text-[11px] font-semibold text-white/90">
                          {vidRunning
                            ? `Synthèse ${activeVideoModel.name}…`
                            : imgToVidConnected
                              ? 'Branché sur IMAGE GEN #1'
                              : 'Connectez une Start Frame'}
                        </div>
                        {vidRunning && (
                          <div className="w-36 h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div className="h-full w-4/5 rounded-full bg-gradient-to-r from-[#A9D9F5] to-[#F5B7C7] animate-pulse" />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Real GraphLabs video model switcher */}
                  <div className="flex flex-wrap gap-1 mb-2.5">
                    {VIDEO_MODELS.map((m, idx) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setVideoModelIdx(idx)}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors border ${
                          idx === videoModelIdx
                            ? 'bg-[#A9D9F5]/35 dark:bg-[#A9D9F5]/25 border-[#A9D9F5] text-stone-900 dark:text-white'
                            : 'bg-stone-50 dark:bg-white/[0.04] border-stone-200/70 dark:border-white/10 text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                        }`}
                      >
                        {m.name}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200/70 dark:border-white/10 text-[10px] text-stone-500 dark:text-stone-400">
                    <span>Mouvement caméra : Travelling</span>
                    <span className="font-semibold text-stone-800 dark:text-stone-200">
                      {vidDone ? 'MP4 prêt' : 'Auto'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom IA Factory Output Strip — Batch Content Production */}
            <div className="relative z-20 rounded-2xl bg-white/90 dark:bg-white/[0.05] border border-stone-200/80 dark:border-white/10 p-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-xl bg-[#C8B5F5]/35 dark:bg-[#C8B5F5]/20 flex items-center justify-center text-stone-900 dark:text-[#C8B5F5]">
                  <Layers size={15} />
                </span>
                <div>
                  <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 flex items-center gap-1.5">
                    <span>Sorties de l&apos;IA Factory</span>
                    {vidDone && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold">
                        <CheckCircle2 size={10} /> 4 contenus prêts
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400">
                    Déclinables directement dans Layer, Motion et Campaign.
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {activeImageModel.batchImages.map((src, i) => (
                  <div
                    key={src + i}
                    className={`w-12 h-12 rounded-xl overflow-hidden border transition-all duration-500 ${
                      imgDone
                        ? 'opacity-100 scale-100 border-[#C8B5F5]/70 shadow-xs'
                        : 'opacity-30 scale-95 border-stone-200 dark:border-white/10'
                    }`}
                  >
                    <img src={src} alt={`Variante ${i + 1}`} className="w-full h-full object-cover" />
                  </div>
                ))}
                <div
                  className={`w-12 h-12 rounded-xl overflow-hidden border relative transition-all duration-500 flex items-center justify-center bg-stone-900 ${
                    vidDone
                      ? 'opacity-100 scale-100 border-[#A9D9F5] shadow-xs'
                      : 'opacity-30 scale-95 border-stone-200 dark:border-white/10'
                  }`}
                >
                  <Film size={15} className="text-[#A9D9F5]" />
                  <span className="absolute bottom-0.5 right-1 text-[7px] font-bold text-white">
                    MP4
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom CTA Container Div with Large Button */}
        <div className="graphlabs-copy mat-surface rounded-[1.75rem] p-5 sm:p-6 md:px-8 border border-[#C8B5F5]/65 dark:border-[#C8B5F5]/30 bg-gradient-to-r from-white/95 via-[#C8B5F5]/12 to-[#C8B5F5]/25 dark:from-[#17171B] dark:via-[#1b1924] dark:to-[#C8B5F5]/15 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-5 shadow-lg">
          <div className="flex items-center gap-4">
            <span className="w-12 h-12 rounded-2xl bg-[#C8B5F5]/40 dark:bg-[#C8B5F5]/25 border border-[#C8B5F5]/75 flex items-center justify-center text-stone-900 dark:text-[#ece6ff] shrink-0">
              <Sparkles size={20} />
            </span>
            <div>
              <div className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                Prêt à lancer votre studio IA ?
              </div>
              <div className="text-sm text-stone-500 dark:text-stone-400 font-light">
                Testez les workflows nodaux dans l&apos;atelier GraphLabs.
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              onDiscover(
                'Flacon sculptural minimaliste inspiré de @IMAGE #1, lumière matinale douce, studio 85mm',
              )
            }
            className="btn-primary magnetic-btn px-9 py-4 rounded-2xl text-sm md:text-base font-semibold inline-flex items-center justify-center gap-3 shrink-0"
          >
            Découvrir GraphLabs
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </section>
  )
}
