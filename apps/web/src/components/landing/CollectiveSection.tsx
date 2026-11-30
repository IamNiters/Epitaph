import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  ArrowRight,
  Bell,
  Bookmark,
  ChevronDown,
  Compass,
  Film,
  FolderOpen,
  Globe,
  GraduationCap,
  Hash,
  Headphones,
  Heart,
  Layers,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Orbit,
  Paperclip,
  PenTool,
  Pin,
  Search,
  Send,
  Sparkles,
  Users,
  Video,
} from 'lucide-react'

gsap.registerPlugin(ScrollTrigger)

function fallbackImage(localFile: string) {
  return (event: SyntheticEvent<HTMLImageElement>) => {
    const target = event.currentTarget
    if (target.dataset.fallbackApplied) return
    target.dataset.fallbackApplied = '1'
    target.src = `/graphlab/${localFile}`
  }
}

type CollectiveView = 'chat' | 'workspace' | 'community'

const FEATURES = [
  {
    title: "Communication d'équipe",
    detail: 'Échangez en temps réel dans des conversations organisées.',
    icon: MessagesSquare,
  },
  {
    title: 'Espaces collaboratifs',
    detail: 'Rassemblez vos équipes, vos fichiers et vos ressources.',
    icon: FolderOpen,
  },
  {
    title: 'Communautés & réseau',
    detail: 'Partagez vos réalisations et développez votre réseau professionnel.',
    icon: Globe,
  },
]

const STORY_STEPS = [
  {
    step: 1,
    label: '1. Équipe',
    caption: 'Espace Studio Atlas — canaux créatifs actifs et discussions d’équipe.',
  },
  {
    step: 2,
    label: '2. Message',
    caption: 'Un nouveau message d’Alice arrive dans #direction-artistique avec notification.',
  },
  {
    step: 3,
    label: '3. Création',
    caption: 'Un visuel conçu avec GraphLabs & Forma est partagé directement dans le fil.',
  },
  {
    step: 4,
    label: '4. Réactions',
    caption: 'L’équipe réagit en direct et commente dans le fil de discussion.',
  },
  {
    step: 5,
    label: '5. Projet Orbit',
    caption: 'La tâche Orbit associée s’affiche pour relier échange et suivi de production.',
  },
  {
    step: 6,
    label: '6. Communauté',
    caption: 'Passage au fil communautaire professionnel pour découvrir et partager des projets.',
  },
]

const CHANNELS = [
  { name: 'direction-artistique', unread: true, active: true },
  { name: 'produit-forma', unread: false, active: false },
  { name: 'montage-reels', unread: false, active: false },
  { name: 'lancements-campagne', unread: false, active: false },
  { name: 'veille-ia', unread: false, active: false },
]

const DIRECT_MESSAGES = [
  { initials: 'AB', name: 'Alice Bernard', role: 'DA', online: true, bg: 'bg-[#EDE3FC] text-[#5B3B9E]' },
  { initials: 'ML', name: 'Marc Lefèvre', role: 'Lead', online: true, bg: 'bg-[#DCEEFB] text-[#24597E]' },
  { initials: 'SB', name: 'Sofia Benali', role: 'Motion', online: true, bg: 'bg-[#FCE6DC] text-[#8B4229]' },
  { initials: 'TR', name: 'Théo Robert', role: 'Dev', online: false, bg: 'bg-[#E3F3E8] text-[#2C6846]' },
]

const ECOSYSTEM_SHORTCUTS = [
  { name: 'GraphLabs', role: 'Création IA', icon: Sparkles },
  { name: 'Layer', role: 'Édition graphique', icon: Layers },
  { name: 'Forma', role: 'Design collaboratif', icon: PenTool },
  { name: 'Motion', role: 'Montage vidéo', icon: Film },
  { name: 'Campaign', role: 'Campagnes', icon: Megaphone },
  { name: 'Orbit', role: 'Gestion de projets', icon: Orbit },
  { name: 'Aula', role: 'Éducation', icon: GraduationCap },
]

const SHARED_FILES = [
  { name: 'Concept_Atlas_Lumiere_v4.png', app: 'GraphLabs', author: 'Alice B.', time: '10:18' },
  { name: 'Design_System_Atlas.forma', app: 'Forma', author: 'Marc L.', time: 'Hier' },
  { name: 'Teaser_Lancement_9x16.motion', app: 'Motion', author: 'Sofia B.', time: 'Hier' },
  { name: 'Kit_Campagne_Print_Social.cmp', app: 'Campaign', author: 'Théo R.', time: '12 déc' },
]

const COMMUNITY_POSTS = [
  {
    author: 'Atelier Solis',
    handle: '@ateliersolis · Direction artistique & IA',
    initials: 'AS',
    time: 'Il y a 24 min',
    title: 'Identité lumineuse & capsules génératives pour la Biennale de Lyon',
    excerpt:
      'De la recherche de matières sur GraphLabs jusqu’aux déclinaisons sociales et affiches grand format — retour sur 3 semaines de création collective.',
    image: '/graphlab/art-3d-cubes.jpg',
    fallback: 'moodboard-blue.jpg',
    tools: ['GraphLabs', 'Layer', 'Campaign'],
    likes: '184',
    comments: '29',
  },
  {
    author: 'Léa Moreau',
    handle: '@leamoreau · Product Designer',
    initials: 'LM',
    time: 'Il y a 2 h',
    title: 'Kit d’interfaces tactiles & prototypes interactifs — Edition 2026',
    excerpt:
      'Partage d’un système modulaire pensé dans Forma avec ses règles d’animation prêtes à être reprises par toute l’équipe produit.',
    image: '/graphlab/abstract-orange.jpg',
    fallback: 'cyberpunk-city.jpg',
    tools: ['Forma', 'Motion'],
    likes: '132',
    comments: '17',
  },
]

export function CollectiveSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const [scrollStep, setScrollStep] = useState<number>(1)
  const [manualView, setManualView] = useState<CollectiveView | null>(null)
  const [manualStep, setManualStep] = useState<number | null>(null)

  const activeStep = manualStep ?? scrollStep
  const activeView: CollectiveView = manualView ?? (activeStep === 6 ? 'community' : 'chat')
  const currentStory = STORY_STEPS[Math.min(Math.max(activeStep, 1), 6) - 1]

  const showNewMessage = activeStep >= 2
  const showSharedCreation = activeStep >= 3
  const showCollaboration = activeStep >= 4
  const showOrbitCard = activeStep >= 5

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        setScrollStep(5)
        return
      }

      // 1. Entrance animations (matching GraphLabs rhythm, reversible on upward scroll)
      gsap.fromTo(
        '.collective-title',
        { y: 72, opacity: 0, filter: 'blur(8px)' },
        {
          y: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: 1.05,
          ease: 'power4.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 80%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      gsap.fromTo(
        '.collective-copy',
        { y: 36, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          stagger: 0.12,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 78%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      gsap.fromTo(
        '.collective-feature-card',
        { y: 30, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.85,
          stagger: 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 76%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      gsap.fromTo(
        '.collective-window',
        { y: 45, opacity: 0, scale: 0.97 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.collective-window',
            start: 'top 78%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      // Subtle parallax + soft fade-in on organic collaboration network background
      gsap.fromTo(
        '.collective-network-bg',
        { y: -22, opacity: 0.6 },
        {
          y: 22,
          opacity: 0.95,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 1.2,
          },
        },
      )

      // 6-step scroll storytelling ("De la conversation à la collaboration", reversible)
      ScrollTrigger.create({
        trigger: '.collective-window',
        start: 'top 75%',
        end: 'bottom 20%',
        scrub: 0.45,
        onUpdate: (self) => {
          const p = self.progress
          const next =
            p < 0.16 ? 1 : p < 0.32 ? 2 : p < 0.5 ? 3 : p < 0.67 ? 4 : p < 0.84 ? 5 : 6
          setScrollStep((prev) => (prev === next ? prev : next))
        },
      })
    }, el)

    return () => ctx.revert()
  }, [])

  // Gentle micro-transition when switching main view
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) return

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.collective-view-panel',
        { opacity: 0.5, y: 10 },
        { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' },
      )
    }, el)

    return () => ctx.revert()
  }, [activeView])

  function handleSelectView(view: CollectiveView) {
    setManualView(view)
    if (view === 'chat' && activeStep === 6) {
      setManualStep(5)
    }
  }

  function handleSelectStep(step: number) {
    setManualView(null)
    setManualStep(step)
  }

  return (
    <section
      ref={sectionRef}
      id="app-collective"
      aria-labelledby="collective-heading"
      className="w-full relative z-20 py-24 md:py-32 px-4 md:px-8 overflow-hidden bg-[#FAF8FC] dark:bg-[#121016]"
    >
      {/* Unique Organic Human Connections & Collaboration Network Background Pattern */}
      <div
        aria-hidden="true"
        className="collective-network-bg bg-collective-network pointer-events-none absolute -inset-y-14 inset-x-0"
      />

      {/* Restrained Soft Lilac Ambient Illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[16%] left-[8%] w-[560px] h-[560px] rounded-full blur-3xl bg-[#D8C5F5]/26 dark:bg-[#D8C5F5]/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[12%] right-[8%] w-[460px] h-[460px] rounded-full blur-3xl bg-[#F1E9FF]/65 dark:bg-[#D8C5F5]/8"
      />

      <div className="max-w-7xl mx-auto flex flex-col gap-12 relative z-10">
        {/* TOP AREA — Matching GraphLabs exact hierarchy & proportions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          {/* Left: Large Application Name + Headline + Concise Description */}
          <div className="collective-copy lg:col-span-6 flex flex-col items-start">
            <div className="overflow-hidden mb-3">
              <h2
                id="collective-heading"
                className="collective-title collective-title-shimmer text-5xl md:text-6xl xl:text-7xl font-semibold tracking-tighter leading-[1.02] inline-flex items-center gap-3.5"
              >
                <span>Collective</span>
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-3 rounded-full bg-[#D8C5F5] shadow-[0_0_20px_rgba(216,197,245,0.95)] animate-pulse"
                />
              </h2>
            </div>

            <p className="text-2xl md:text-3xl font-medium tracking-tight text-stone-800 dark:text-stone-200 leading-tight mb-4">
              Créez mieux, ensemble.
            </p>

            <p className="text-base md:text-lg text-stone-600 dark:text-stone-400 font-light leading-relaxed max-w-xl">
              Connectez vos équipes, partagez vos idées et collaborez dans des espaces de travail
              conçus pour faire avancer vos projets.
            </p>
          </div>

          {/* Right: Three Floating Feature Cards aligned horizontally */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {FEATURES.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className="collective-feature-card rounded-2xl bg-white/92 dark:bg-[#191620]/88 backdrop-blur-md border border-[#D8C5F5]/70 dark:border-[#D8C5F5]/22 p-4 flex flex-col gap-2.5 shadow-[0_14px_30px_-14px_rgba(62,40,98,0.13),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.06)] hover:-translate-y-1 transition-transform duration-300"
                >
                  <div className="w-8 h-8 rounded-xl bg-[#F1E9FF] dark:bg-[#D8C5F5]/15 border border-[#D8C5F5]/80 dark:border-[#D8C5F5]/30 flex items-center justify-center text-[#6747A8] dark:text-[#D8C5F5]">
                    <Icon size={16} />
                  </div>
                  <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                    {item.title}
                  </div>
                  <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed">
                    {item.detail}
                  </p>
                </div>
              )
            })}
          </div>
        </div>

        {/* CENTER AREA — Unified Collective Team Communication & Community Window */}
        <div className="collective-window rounded-[2rem] bg-white/95 dark:bg-[#16141C]/95 backdrop-blur-xl border border-stone-200/90 dark:border-white/10 shadow-[0_32px_70px_-24px_rgba(44,28,76,0.18),0_12px_28px_-12px_rgba(44,28,76,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_32px_70px_-24px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden">
          {/* Application Window Top Chrome */}
          <div className="px-4 md:px-6 py-3 border-b border-stone-200/80 dark:border-white/10 bg-[#FDFCFF] dark:bg-[#1B1822] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="hidden sm:flex items-center gap-1.5" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
              </div>

              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#F1E9FF] dark:bg-[#D8C5F5]/18 border border-[#D8C5F5]/80 dark:border-[#D8C5F5]/30 text-[#5B3B9E] dark:text-[#E5D8FA] text-xs font-semibold shrink-0">
                <MessagesSquare size={13} />
                <span>Collective</span>
              </div>

              <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                Studio Atlas — Équipe créative
              </div>
            </div>

            {/* Global Search, Voice Huddle & Animated Notification Bell */}
            <div className="flex items-center gap-2.5">
              <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-100/90 dark:bg-white/[0.06] border border-stone-200/70 dark:border-white/10 text-[11px] text-stone-400 w-56">
                <Search size={12} />
                <span className="truncate">Rechercher canaux, fichiers, créateurs...</span>
              </div>

              <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F1E9FF]/80 dark:bg-[#D8C5F5]/15 border border-[#D8C5F5]/70 dark:border-[#D8C5F5]/25 text-[11px] font-medium text-[#5B3B9E] dark:text-[#E5D8FA]">
                <Headphones size={12} />
                <span>Salon vocal · 3</span>
              </div>

              <div
                aria-label="Notifications Collective"
                className="relative w-7 h-7 rounded-lg bg-white dark:bg-white/[0.06] border border-stone-200/80 dark:border-white/10 flex items-center justify-center text-stone-600 dark:text-stone-300"
              >
                <Bell size={13} />
                <span
                  className={`absolute -top-1 -right-1 min-w-[14px] h-[14px] px-1 rounded-full bg-[#8A63D2] text-white text-[8px] font-bold flex items-center justify-center ring-2 ring-white dark:ring-[#1B1822] transition-all duration-300 ${
                    showNewMessage ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
                  }`}
                >
                  1
                </span>
              </div>

              <div className="w-7 h-7 rounded-full bg-[#EDE3FC] text-[#5B3B9E] border border-[#D8C5F5] flex items-center justify-center text-[10px] font-bold">
                ML
              </div>
            </div>
          </div>

          {/* View Switcher + Interactive 6-Step Storytelling Bar */}
          <div className="px-4 md:px-6 py-2.5 border-b border-stone-200/80 dark:border-white/10 bg-white dark:bg-[#16141C] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
            {/* Primary Mode Tabs */}
            <div role="tablist" aria-label="Vues Collective" className="flex items-center gap-1 overflow-x-auto">
              {(
                [
                  { id: 'chat', label: 'Conversations', icon: MessagesSquare },
                  { id: 'workspace', label: 'Espace partagé', icon: FolderOpen },
                  { id: 'community', label: 'Communauté', icon: Compass },
                ] as const
              ).map((tab) => {
                const TabIcon = tab.icon
                const isActive = activeView === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectView(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#F1E9FF] dark:bg-[#D8C5F5]/18 text-[#4E2F8E] dark:text-[#EAE0FC] border border-[#D8C5F5]/80 dark:border-[#D8C5F5]/30 shadow-xs'
                        : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100/70 dark:hover:bg-white/[0.05] border border-transparent'
                    }`}
                  >
                    <TabIcon size={13} />
                    <span>{tab.label}</span>
                  </button>
                )
              })}
            </div>

            {/* 6-Step Story Indicator */}
            <div className="hidden md:flex items-center gap-1 bg-stone-100/85 dark:bg-white/[0.05] p-1 rounded-xl border border-stone-200/70 dark:border-white/10">
              {STORY_STEPS.map((s) => {
                const isCurrent = !manualView && activeStep === s.step
                return (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => handleSelectStep(s.step)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-medium transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-stone-900 text-white dark:bg-[#D8C5F5] dark:text-stone-950 shadow-xs'
                        : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
                    }`}
                  >
                    {s.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Main Workspace Grid — Consistent Dimensions Across All Views */}
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[560px]">
            {/* Left Sidebar: Channels, DMs, Communities & Epitaph Shortcuts */}
            <aside className="hidden lg:flex lg:col-span-3 flex-col justify-between border-r border-stone-200/80 dark:border-white/10 bg-[#FBF9FD] dark:bg-[#131118] p-4 gap-4">
              <div className="flex flex-col gap-4">
                {/* Team Selector */}
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-white/[0.04] border border-[#D8C5F5]/65 dark:border-[#D8C5F5]/20 shadow-2xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-[#F1E9FF] dark:bg-[#D8C5F5]/20 border border-[#D8C5F5] flex items-center justify-center text-[#5B3B9E] dark:text-[#E5D8FA] font-bold text-xs">
                      SA
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                        Studio Atlas
                      </div>
                      <div className="text-[10px] text-stone-500 dark:text-stone-400">
                        18 créateurs · 6 en ligne
                      </div>
                    </div>
                  </div>
                  <ChevronDown size={13} className="text-stone-400 shrink-0" />
                </div>

                {/* Channels */}
                <div className="flex flex-col gap-1">
                  <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-stone-400 mb-0.5">
                    Canaux d&apos;équipe
                  </div>
                  {CHANNELS.map((ch) => (
                    <button
                      key={ch.name}
                      type="button"
                      onClick={() => handleSelectView('chat')}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                        ch.active && activeView === 'chat'
                          ? 'bg-[#F1E9FF] dark:bg-[#D8C5F5]/18 text-[#4E2F8E] dark:text-[#EAE0FC] font-semibold'
                          : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100/80 dark:hover:bg-white/[0.05]'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <Hash size={12} className="opacity-70 shrink-0" />
                        <span className="truncate">{ch.name}</span>
                      </span>
                      {ch.unread && showNewMessage && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#8A63D2] text-white">
                          1
                        </span>
                      )}
                    </button>
                  ))}
                </div>

                {/* Direct Messages with Presence Indicators */}
                <div className="flex flex-col gap-1">
                  <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-stone-400 mb-0.5">
                    Messages directs
                  </div>
                  {DIRECT_MESSAGES.map((dm) => (
                    <div
                      key={dm.name}
                      className="flex items-center justify-between px-2 py-1 rounded-lg text-xs text-stone-600 dark:text-stone-300"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="relative shrink-0">
                          <span
                            className={`w-5 h-5 rounded-full ${dm.bg} flex items-center justify-center text-[8px] font-bold`}
                          >
                            {dm.initials}
                          </span>
                          <span
                            className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full ring-2 ring-[#FBF9FD] dark:ring-[#131118] ${
                              dm.online ? 'bg-emerald-500' : 'bg-stone-300 dark:bg-stone-600'
                            }`}
                          />
                        </span>
                        <span className="truncate text-[11px]">{dm.name}</span>
                      </div>
                      <span className="text-[9px] text-stone-400">{dm.role}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Conceptual Epitaph Studios Ecosystem Integration Strip */}
              <div className="rounded-xl p-2.5 bg-white dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10">
                <div className="text-[9px] font-semibold uppercase tracking-wider text-stone-400 mb-2">
                  Écosystème connecté
                </div>
                <div className="flex flex-wrap gap-1">
                  {ECOSYSTEM_SHORTCUTS.map((app) => {
                    const AppIcon = app.icon
                    return (
                      <span
                        key={app.name}
                        title={`${app.name} — ${app.role}`}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#FAF7FF] dark:bg-white/[0.05] border border-[#D8C5F5]/60 dark:border-white/10 text-[9px] font-medium text-stone-700 dark:text-stone-300"
                      >
                        <AppIcon size={9} className="text-[#7B55C4] dark:text-[#D8C5F5]" />
                        <span>{app.name}</span>
                      </span>
                    )
                  })}
                </div>
              </div>
            </aside>

            {/* Right Main Stage */}
            <div className="lg:col-span-9 flex flex-col bg-white dark:bg-[#16141C]">
              {/* Contextual Story Subheader */}
              <div className="px-4 md:px-5 py-2.5 border-b border-stone-100 dark:border-white/[0.07] bg-[#FDFCFF]/90 dark:bg-[#191620]/65 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-[#9F7BE3] shrink-0" />
                  <span className="font-medium truncate">
                    {manualView === 'workspace'
                      ? 'Espace partagé — Fichiers créatifs, projets et annonces Studio Atlas'
                      : currentStory.caption}
                  </span>
                </div>

                {activeView === 'chat' && (
                  <div className="flex items-center gap-2 text-[11px] text-stone-500 dark:text-stone-400 shrink-0">
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-100 dark:bg-white/10">
                      <Pin size={10} />
                      <span>2 épinglés</span>
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F1E9FF] dark:bg-[#D8C5F5]/18 text-[#5B3B9E] dark:text-[#E5D8FA] font-medium">
                      <Video size={11} />
                      <span>Visio</span>
                    </span>
                  </div>
                )}
              </div>

              <div className="collective-view-panel flex-1 p-4 md:p-5 flex flex-col">
                {/* VIEW 1 — TEAM COMMUNICATION (Steps 1–5) */}
                {activeView === 'chat' && (
                  <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-4">
                    {/* Main Conversation Stream */}
                    <div className="xl:col-span-8 flex flex-col justify-between gap-3">
                      <div className="flex flex-col gap-3">
                        {/* Channel Title + Pinned Note */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5 text-sm font-semibold text-stone-900 dark:text-stone-100">
                            <Hash size={15} className="text-[#8A63D2] dark:text-[#D8C5F5]" />
                            <span>direction-artistique</span>
                          </div>
                          <span className="text-[10px] text-stone-400">
                            Campagne Atlas · Trimestre 4
                          </span>
                        </div>

                        {/* Base Message 1 — Marc */}
                        <div className="rounded-2xl p-3 bg-[#FAF8FC] dark:bg-white/[0.03] border border-stone-200/75 dark:border-white/10 flex items-start gap-2.5">
                          <div className="w-7 h-7 rounded-full bg-[#DCEEFB] text-[#24597E] flex items-center justify-center text-[10px] font-bold shrink-0">
                            ML
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                                Marc Lefèvre
                              </span>
                              <span className="text-[10px] text-stone-400">10:14</span>
                            </div>
                            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                              On valide la piste chromatique avant midi pour lancer le montage
                              vertical sur <span className="font-medium text-stone-900 dark:text-stone-100">Motion</span>.
                            </p>
                          </div>
                        </div>

                        {/* Step 2 — New Message from Alice + Step 3 Shared Creation + Step 4 Reactions */}
                        <div
                          className={`rounded-2xl p-3.5 border transition-all duration-500 ${
                            showNewMessage
                              ? 'opacity-100 translate-y-0 bg-white dark:bg-[#1B1823] border-[#D8C5F5]/85 dark:border-[#D8C5F5]/30 shadow-[0_14px_30px_-16px_rgba(92,59,158,0.24)]'
                              : 'opacity-30 translate-y-2 bg-stone-50/70 dark:bg-white/[0.02] border-stone-200/60 dark:border-white/[0.06]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <div className="w-7 h-7 rounded-full bg-[#EDE3FC] text-[#5B3B9E] flex items-center justify-center text-[10px] font-bold shrink-0">
                              AB
                            </div>
                            <div className="min-w-0 flex-1 flex flex-col gap-2.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                                    Alice Bernard
                                  </span>
                                  <span className="text-[10px] text-stone-400">10:18</span>
                                </div>
                                {showNewMessage && (
                                  <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-[#F1E9FF] dark:bg-[#D8C5F5]/20 text-[#5B3B9E] dark:text-[#E5D8FA]">
                                    Nouveau message
                                  </span>
                                )}
                              </div>

                              <p className="text-xs text-stone-700 dark:text-stone-200 leading-relaxed">
                                <span className="px-1 py-0.5 rounded bg-[#F1E9FF] dark:bg-[#D8C5F5]/20 text-[#5B3B9E] dark:text-[#E5D8FA] font-medium">
                                  @équipe
                                </span>{' '}
                                voici la piste lumière générée sur GraphLabs et mise en page dans
                                Forma pour validation.
                              </p>

                              {/* Step 3 — Shared Creative Preview Card */}
                              <div
                                className={`rounded-xl overflow-hidden border transition-all duration-500 flex flex-col sm:flex-row bg-[#FAF8FC] dark:bg-white/[0.04] ${
                                  showSharedCreation
                                    ? 'opacity-100 scale-100 border-[#D8C5F5]/80 dark:border-[#D8C5F5]/30'
                                    : 'opacity-25 scale-[0.98] border-stone-200/60 dark:border-white/10'
                                }`}
                              >
                                <div className="sm:w-36 h-24 sm:h-auto relative bg-stone-100 dark:bg-stone-900 shrink-0">
                                  <img
                                    src="/graphlab/moodboard-blue.jpg"
                                    onError={fallbackImage('abstract-orange.jpg')}
                                    alt="Création partagée depuis GraphLabs et Forma"
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="p-3 flex flex-col justify-between gap-1.5 flex-1">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-[10px] font-semibold text-[#5B3B9E] dark:text-[#D8C5F5] inline-flex items-center gap-1">
                                      <Sparkles size={11} />
                                      <span>GraphLabs + Forma</span>
                                    </span>
                                    <span className="text-[9px] font-mono text-stone-400">4K · v4</span>
                                  </div>
                                  <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                                    Concept_Atlas_Lumiere_v4.forma
                                  </div>
                                  <div className="text-[10px] text-stone-500 dark:text-stone-400">
                                    Planche de style + 3 déclinaisons prêtes pour révision
                                  </div>
                                </div>
                              </div>

                              {/* Step 4 — Avatars, Reactions & Thread Reply */}
                              <div
                                className={`flex flex-col gap-2 transition-all duration-500 ${
                                  showCollaboration ? 'opacity-100 translate-y-0' : 'opacity-25 translate-y-1'
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#F1E9FF] dark:bg-[#D8C5F5]/18 border border-[#D8C5F5]/75 text-[#4E2F8E] dark:text-[#E5D8FA] font-medium">
                                      ✨ 6
                                    </span>
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-stone-200 font-medium">
                                      🔥 4
                                    </span>
                                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-stone-200 font-medium">
                                      Validé · 3
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <div className="flex -space-x-1.5">
                                      {DIRECT_MESSAGES.map((m) => (
                                        <span
                                          key={m.initials}
                                          className={`w-5 h-5 rounded-full ${m.bg} border border-white dark:border-[#1B1823] flex items-center justify-center text-[8px] font-bold`}
                                        >
                                          {m.initials}
                                        </span>
                                      ))}
                                    </div>
                                    <span className="text-[10px] text-[#6747A8] dark:text-[#D8C5F5] font-medium">
                                      2 réponses
                                    </span>
                                  </div>
                                </div>

                                <div className="pl-3 border-l-2 border-[#D8C5F5] text-[11px] text-stone-600 dark:text-stone-300">
                                  <span className="font-semibold text-stone-900 dark:text-stone-100">
                                    Sofia Benali :
                                  </span>{' '}
                                  « Super équilibre ! Je récupère les visuels dans Motion pour le
                                  teaser 9:16. »
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Composer Input */}
                      <div className="rounded-xl px-3 py-2 bg-[#FAF8FC] dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10 flex items-center justify-between gap-2 text-xs text-stone-400">
                        <div className="flex items-center gap-2 truncate">
                          <Paperclip size={13} className="shrink-0" />
                          <span className="truncate">
                            Écrire dans #direction-artistique ou partager un fichier studio...
                          </span>
                        </div>
                        <span className="w-7 h-7 rounded-lg bg-stone-900 dark:bg-[#D8C5F5] text-white dark:text-stone-950 flex items-center justify-center shrink-0">
                          <Send size={12} />
                        </span>
                      </div>
                    </div>

                    {/* Right Context Panel — Step 5 Connected Orbit Project Card + Quick Assets */}
                    <div className="xl:col-span-4 flex flex-col gap-3">
                      <div
                        className={`rounded-2xl p-3.5 border transition-all duration-500 flex flex-col gap-2.5 ${
                          showOrbitCard
                            ? 'opacity-100 translate-x-0 bg-[#FAF7FF] dark:bg-[#1D1928] border-[#C6ACEF] dark:border-[#D8C5F5]/45 ring-2 ring-[#D8C5F5]/40 shadow-[0_14px_28px_-14px_rgba(92,59,158,0.28)]'
                            : 'opacity-45 translate-x-1 bg-[#FAF8FC] dark:bg-white/[0.03] border-stone-200/75 dark:border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#EAF4EA] dark:bg-[#B9DFC5]/20 text-[#265A3B] dark:text-[#B9DFC5]">
                            <Orbit size={11} />
                            <span>Projet lié · Orbit</span>
                          </span>
                          <span className="text-[10px] font-mono text-stone-400">ATL-142</span>
                        </div>
                        <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          Direction visuelle — Lancement Atlas
                        </div>
                        <p className="text-[10px] text-stone-500 dark:text-stone-400 leading-relaxed">
                          Tâche synchronisée avec #direction-artistique : 4 livrables attachés,
                          jalon Alpha au 22 décembre.
                        </p>
                        <div className="flex flex-col gap-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="text-stone-500 dark:text-stone-400">Progression</span>
                            <span className="font-semibold text-stone-800 dark:text-stone-100">
                              78 %
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-stone-200/80 dark:bg-white/10 overflow-hidden">
                            <div className="h-full w-[78%] rounded-full bg-[#9B75E2] dark:bg-[#D8C5F5]" />
                          </div>
                        </div>
                      </div>

                      {/* Recent Shared Channel Resources */}
                      <div className="flex-1 rounded-2xl p-3.5 bg-[#FAF8FC] dark:bg-white/[0.03] border border-stone-200/75 dark:border-white/10 flex flex-col gap-2.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                          Ressources du canal
                        </div>
                        {SHARED_FILES.slice(0, 3).map((file) => (
                          <div
                            key={file.name}
                            className="rounded-xl p-2.5 bg-white dark:bg-[#1B1823] border border-stone-200/70 dark:border-white/10 flex flex-col gap-0.5"
                          >
                            <div className="text-[11px] font-medium text-stone-800 dark:text-stone-100 truncate">
                              {file.name}
                            </div>
                            <div className="flex items-center justify-between text-[9px] text-stone-400">
                              <span className="text-[#6B47B0] dark:text-[#D8C5F5] font-medium">
                                {file.app}
                              </span>
                              <span>
                                {file.author} · {file.time}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* VIEW 2 — SHARED WORKSPACE */}
                {activeView === 'workspace' && (
                  <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-4">
                    <div className="md:col-span-7 flex flex-col gap-3">
                      <div className="rounded-2xl p-4 bg-[#FAF7FF] dark:bg-[#1C1826] border border-[#D8C5F5]/75 dark:border-[#D8C5F5]/25">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6747A8] dark:text-[#D8C5F5]">
                          Annonce d&apos;équipe
                        </span>
                        <div className="text-sm font-semibold text-stone-900 dark:text-stone-100 mt-1">
                          Revue créative collective — Vendredi 15h00
                        </div>
                        <p className="text-xs text-stone-600 dark:text-stone-400 mt-1 leading-relaxed">
                          Présentation des visuels finaux GraphLabs, du montage Motion et du pack
                          Campaign avant mise en ligne.
                        </p>
                      </div>

                      <div className="rounded-2xl p-4 bg-white dark:bg-[#1B1823] border border-stone-200/80 dark:border-white/10 flex flex-col gap-2.5 flex-1">
                        <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          Fichiers &amp; ressources partagées
                        </div>
                        {SHARED_FILES.map((f) => (
                          <div
                            key={f.name}
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF8FC] dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-medium text-stone-800 dark:text-stone-100 truncate">
                                {f.name}
                              </div>
                              <div className="text-[10px] text-stone-400">
                                Par {f.author} · {f.time}
                              </div>
                            </div>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#F1E9FF] dark:bg-[#D8C5F5]/18 text-[#5B3B9E] dark:text-[#E5D8FA] shrink-0">
                              {f.app}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="md:col-span-5 rounded-2xl p-4 bg-[#FAF8FC] dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 flex flex-col justify-between gap-4">
                      <div className="flex flex-col gap-2.5">
                        <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                          Membres du Studio Atlas
                        </div>
                        {DIRECT_MESSAGES.map((member) => (
                          <div
                            key={member.name}
                            className="flex items-center justify-between p-2.5 rounded-xl bg-white dark:bg-[#1B1823] border border-stone-200/70 dark:border-white/10"
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className={`w-7 h-7 rounded-full ${member.bg} flex items-center justify-center text-[10px] font-bold`}
                              >
                                {member.initials}
                              </span>
                              <div>
                                <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                                  {member.name}
                                </div>
                                <div className="text-[10px] text-stone-400">{member.role}</div>
                              </div>
                            </div>
                            <span
                              className={`text-[9px] font-semibold px-2 py-0.5 rounded-full ${
                                member.online
                                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                                  : 'bg-stone-100 text-stone-500 dark:bg-white/10 dark:text-stone-400'
                              }`}
                            >
                              {member.online ? 'Actif' : 'Absent'}
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="text-[10px] text-stone-500 dark:text-stone-400 pt-2 border-t border-stone-200/70 dark:border-white/10">
                        Toutes les applications Epitaph Studios partagent la même bibliothèque
                        d&apos;équipe.
                      </div>
                    </div>
                  </div>
                )}

                {/* VIEW 3 — PROFESSIONAL CREATIVE COMMUNITY (Step 6) */}
                {activeView === 'community' && (
                  <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-4">
                    {/* Showcase Social Feed */}
                    <div className="xl:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {COMMUNITY_POSTS.map((post) => (
                        <article
                          key={post.title}
                          className="rounded-2xl overflow-hidden bg-white dark:bg-[#1B1823] border border-stone-200/80 dark:border-white/10 shadow-2xs flex flex-col"
                        >
                          <div className="p-3 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="w-7 h-7 rounded-full bg-[#F1E9FF] text-[#5B3B9E] flex items-center justify-center text-[10px] font-bold shrink-0">
                                {post.initials}
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                                  {post.author}
                                </div>
                                <div className="text-[9px] text-stone-400 truncate">
                                  {post.handle}
                                </div>
                              </div>
                            </div>
                            <span className="text-[9px] text-stone-400 shrink-0">{post.time}</span>
                          </div>

                          <div className="h-36 relative overflow-hidden bg-stone-100 dark:bg-stone-900">
                            <img
                              src={post.image}
                              onError={fallbackImage(post.fallback)}
                              alt={post.title}
                              className="w-full h-full object-cover"
                            />
                          </div>

                          <div className="p-3.5 flex flex-col gap-2 flex-1">
                            <h3 className="text-xs font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                              {post.title}
                            </h3>
                            <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed line-clamp-2">
                              {post.excerpt}
                            </p>

                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {post.tools.map((t) => (
                                <span
                                  key={t}
                                  className="text-[9px] font-medium px-2 py-0.5 rounded-md bg-[#F1E9FF] dark:bg-[#D8C5F5]/18 text-[#5B3B9E] dark:text-[#E5D8FA]"
                                >
                                  {t}
                                </span>
                              ))}
                            </div>

                            <div className="mt-auto pt-2 border-t border-stone-100 dark:border-white/10 flex items-center justify-between text-[10px] text-stone-500 dark:text-stone-400">
                              <div className="flex items-center gap-3">
                                <span className="inline-flex items-center gap-1">
                                  <Heart size={11} className="text-[#8A63D2] dark:text-[#D8C5F5]" />
                                  {post.likes}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <MessageCircle size={11} />
                                  {post.comments}
                                </span>
                              </div>
                              <Bookmark size={11} />
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>

                    {/* Right Discovery Rail: Professional Communities & Network */}
                    <div className="xl:col-span-4 rounded-2xl p-4 bg-[#FAF7FF] dark:bg-white/[0.03] border border-[#D8C5F5]/70 dark:border-[#D8C5F5]/20 flex flex-col justify-between gap-4">
                      <div className="flex flex-col gap-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                            Communautés à suivre
                          </span>
                          <Users size={13} className="text-[#7B55C4] dark:text-[#D8C5F5]" />
                        </div>

                        {[
                          { name: 'Direction Artistique IA', members: '4,2 k créateurs' },
                          { name: 'Design Systems & Forma', members: '6,1 k designers' },
                          { name: 'Motion & Social Craft', members: '2,8 k réalisateurs' },
                        ].map((comm) => (
                          <div
                            key={comm.name}
                            className="rounded-xl p-2.5 bg-white dark:bg-[#1B1823] border border-stone-200/75 dark:border-white/10 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-[11px] font-semibold text-stone-900 dark:text-stone-100 truncate">
                                {comm.name}
                              </div>
                              <div className="text-[9px] text-stone-400">{comm.members}</div>
                            </div>
                            <span className="text-[9px] font-semibold px-2 py-1 rounded-lg bg-[#F1E9FF] dark:bg-[#D8C5F5]/20 text-[#5B3B9E] dark:text-[#E5D8FA] shrink-0">
                              Suivre
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="rounded-xl p-3 bg-white dark:bg-[#1B1823] border border-stone-200/75 dark:border-white/10">
                        <div className="text-[10px] font-semibold text-[#5B3B9E] dark:text-[#D8C5F5] mb-1">
                          Portfolios &amp; Collaborations
                        </div>
                        <p className="text-[10px] text-stone-500 dark:text-stone-400 leading-relaxed">
                          Publiez directement depuis vos projets Epitaph Studios et recevez les
                          retours de votre réseau créatif.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM AREA — Full-width Horizontal CTA Banner (Exact GraphLabs structure) */}
        <div className="rounded-[2rem] bg-[#F1E9FF]/80 dark:bg-[#1A1524]/90 backdrop-blur-md border border-[#D8C5F5]/80 dark:border-[#D8C5F5]/25 px-6 py-6 md:px-10 md:py-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[0_20px_50px_-24px_rgba(74,46,128,0.18),inset_0_1px_0_rgba(255,255,255,0.88)] dark:shadow-[0_20px_50px_-24px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="flex items-center gap-4 md:gap-5">
            <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#241E32] border border-[#D8C5F5]/90 dark:border-[#D8C5F5]/35 flex items-center justify-center text-[#6747A8] dark:text-[#D8C5F5] shadow-[0_10px_24px_-12px_rgba(103,71,168,0.32),inset_0_1px_0_rgba(255,255,255,0.95)] shrink-0">
              <MessagesSquare size={26} />
            </div>
            <div>
              <h3 className="text-lg md:text-xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 leading-snug">
                Prêt à créer de nouvelles connexions ?
              </h3>
              <p className="text-sm text-stone-600 dark:text-stone-400 font-light mt-0.5">
                Rassemblez vos équipes, partagez vos idées et collaborez avec Collective.
              </p>
            </div>
          </div>

          <Link
            to="/apps/collective"
            className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-950 px-7 py-3.5 text-sm font-medium tracking-tight shadow-[0_14px_30px_-10px_rgba(32,20,56,0.45)] hover:shadow-[0_20px_38px_-10px_rgba(32,20,56,0.58)] hover:-translate-y-0.5 transition-all duration-300 shrink-0 w-full md:w-auto"
          >
            <span>Découvrir Collective</span>
            <ArrowRight
              size={16}
              className="transition-transform duration-300 group-hover:translate-x-1"
            />
          </Link>
        </div>
      </div>
    </section>
  )
}
