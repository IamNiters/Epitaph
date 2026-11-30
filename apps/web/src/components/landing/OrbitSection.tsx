import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  Activity,
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  FileText,
  Filter,
  FolderKanban,
  GitBranch,
  LayoutDashboard,
  Link2,
  MessageSquare,
  Network,
  Orbit,
  Pause,
  Play,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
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

type OrbitTab = 'overview' | 'kanban' | 'roadmap' | 'docs' | 'canvas' | 'simulation'

const TABS: Array<{ id: OrbitTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: "Vue d'ensemble", icon: LayoutDashboard },
  { id: 'kanban', label: 'Kanban', icon: FolderKanban },
  { id: 'roadmap', label: 'Roadmap', icon: Calendar },
  { id: 'docs', label: 'Documents', icon: BookOpen },
  { id: 'canvas', label: 'Canvas', icon: Network },
  { id: 'simulation', label: 'Simulation', icon: Cpu },
]

const FEATURES = [
  {
    title: 'Gestion de projets',
    detail: 'Planifiez vos tâches, organisez vos sprints et suivez votre progression.',
    icon: FolderKanban,
  },
  {
    title: 'Documentation collaborative',
    detail: 'Centralisez vos documents, vos connaissances et vos ressources.',
    icon: BookOpen,
  },
  {
    title: 'Modélisation visuelle',
    detail: 'Concevez des diagrammes, explorez vos systèmes et simulez différents scénarios.',
    icon: Network,
  },
]

const STORY_STEPS: Array<{ step: number; label: string; tab: OrbitTab; caption: string }> = [
  {
    step: 1,
    label: '1. Kanban',
    tab: 'kanban',
    caption: 'ATL-142 passe de « À faire » à « En cours » dans le Sprint 14.',
  },
  {
    step: 2,
    label: '2. Docs',
    tab: 'docs',
    caption: 'La tâche ouvre la spécification collaborative liée au projet.',
  },
  {
    step: 3,
    label: '3. Canvas',
    tab: 'canvas',
    caption: 'Les cartes créatives et dépendances s’interconnectent sur le canvas.',
  },
  {
    step: 4,
    label: '4. Simulation',
    tab: 'simulation',
    caption: 'Les flux de ressources simulent l’équilibre économique en direct.',
  },
  {
    step: 5,
    label: '5. Vue globale',
    tab: 'overview',
    caption: 'Retour au tableau de bord unifié de Projet Atlas — Jeu vidéo.',
  },
]

const TEAM_MEMBERS = [
  { initials: 'AL', name: 'Alice', color: 'bg-[#DCEEE2] text-[#26543A]' },
  { initials: 'MC', name: 'Marc', color: 'bg-[#E5E2FA] text-[#45358F]' },
  { initials: 'SL', name: 'Sofia', color: 'bg-[#FCE6DC] text-[#8B4229]' },
  { initials: 'TR', name: 'Théo', color: 'bg-[#DCEEFB] text-[#24597E]' },
]

interface KanbanCardItem {
  id: string
  title: string
  category: string
  categoryStyle: string
  priority: 'Critique' | 'Haute' | 'Moyenne'
  priorityStyle: string
  due: string
  member: string
  progress: number
  links: string
}

const KANBAN_DATA: Record<'todo' | 'progress' | 'review' | 'done', KanbanCardItem[]> = {
  todo: [
    {
      id: 'ATL-148',
      title: 'Dialogues PNJ — Marché de la Citadelle',
      category: 'Narration',
      categoryStyle: 'bg-[#EFEAFA] text-[#5542A6] dark:bg-[#5542A6]/25 dark:text-[#CFC3FF]',
      priority: 'Moyenne',
      priorityStyle: 'bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300',
      due: '19 déc',
      member: 'SL',
      progress: 15,
      links: '1 doc',
    },
    {
      id: 'ATL-151',
      title: 'Mixage ambiances — Vallée de Verre',
      category: 'Audio',
      categoryStyle: 'bg-[#E2F1FC] text-[#28648C] dark:bg-[#28648C]/25 dark:text-[#AED9F7]',
      priority: 'Moyenne',
      priorityStyle: 'bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300',
      due: '21 déc',
      member: 'TR',
      progress: 0,
      links: '3 pistes',
    },
  ],
  progress: [
    {
      id: 'ATL-139',
      title: 'Shaders lumière volumétrique — Canyon',
      category: 'Art 3D',
      categoryStyle: 'bg-[#FCE8DF] text-[#9A4B31] dark:bg-[#9A4B31]/25 dark:text-[#FFC5B1]',
      priority: 'Haute',
      priorityStyle: 'bg-[#FDF0D5] text-[#8F6117] dark:bg-[#8F6117]/30 dark:text-[#F5D99A]',
      due: '15 déc',
      member: 'AL',
      progress: 72,
      links: '4 assets',
    },
    {
      id: 'ATL-144',
      title: 'Système de quêtes — Embranchements Acte II',
      category: 'Game Design',
      categoryStyle: 'bg-[#E3F3E8] text-[#2C6846] dark:bg-[#2C6846]/30 dark:text-[#B9DFC5]',
      priority: 'Haute',
      priorityStyle: 'bg-[#FDF0D5] text-[#8F6117] dark:bg-[#8F6117]/30 dark:text-[#F5D99A]',
      due: '17 déc',
      member: 'MC',
      progress: 58,
      links: '2 docs · 1 nœud',
    },
  ],
  review: [
    {
      id: 'ATL-132',
      title: 'Arbre de compétences — Classe Alchimiste',
      category: 'Systèmes',
      categoryStyle: 'bg-[#E3F3E8] text-[#2C6846] dark:bg-[#2C6846]/30 dark:text-[#B9DFC5]',
      priority: 'Haute',
      priorityStyle: 'bg-[#FDF0D5] text-[#8F6117] dark:bg-[#8F6117]/30 dark:text-[#F5D99A]',
      due: '14 déc',
      member: 'MC',
      progress: 92,
      links: '1 simu',
    },
  ],
  done: [
    {
      id: 'ATL-121',
      title: 'Architecture inventaire & craft rapide',
      category: 'Code',
      categoryStyle: 'bg-[#E2F1FC] text-[#28648C] dark:bg-[#28648C]/25 dark:text-[#AED9F7]',
      priority: 'Critique',
      priorityStyle: 'bg-[#FADEE4] text-[#943B54] dark:bg-[#943B54]/30 dark:text-[#F5B7C7]',
      due: '11 déc',
      member: 'TR',
      progress: 100,
      links: 'PR #214',
    },
    {
      id: 'ATL-125',
      title: 'Charte UI HUD — Icônes et lisibilité',
      category: 'Art 3D',
      categoryStyle: 'bg-[#FCE8DF] text-[#9A4B31] dark:bg-[#9A4B31]/25 dark:text-[#FFC5B1]',
      priority: 'Moyenne',
      priorityStyle: 'bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300',
      due: '12 déc',
      member: 'AL',
      progress: 100,
      links: 'Forma UI',
    },
  ],
}

const FEATURED_TASK: KanbanCardItem = {
  id: 'ATL-142',
  title: 'Équilibrage économie — Forge d’Atlas',
  category: 'Systèmes',
  categoryStyle: 'bg-[#EAF4EA] text-[#265E3D] dark:bg-[#2C6846]/35 dark:text-[#B9DFC5]',
  priority: 'Critique',
  priorityStyle: 'bg-[#FADEE4] text-[#943B54] dark:bg-[#943B54]/30 dark:text-[#F5B7C7]',
  due: '16 déc',
  member: 'MC',
  progress: 64,
  links: 'Spec v2.4 · Simu',
}

export function OrbitSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const [scrollStep, setScrollStep] = useState<number>(1)
  const [manualTab, setManualTab] = useState<OrbitTab | null>(null)
  const [cardMoved, setCardMoved] = useState<boolean>(false)
  const [simTick, setSimTick] = useState<number>(42)

  const currentStory = STORY_STEPS[Math.min(Math.max(scrollStep, 1), 5) - 1]
  const activeTab: OrbitTab = manualTab ?? currentStory.tab

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        setCardMoved(true)
        return
      }

      // 1. Entrance animations (matching GraphLabs rhythm, reversible on upward scroll)
      gsap.fromTo(
        '.orbit-title',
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
        '.orbit-copy',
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
        '.orbit-feature-card',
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
        '.orbit-window',
        { y: 45, opacity: 0, scale: 0.97 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.orbit-window',
            start: 'top 78%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      // Subtle parallax on orbital background pattern
      gsap.fromTo(
        '.orbit-bg-pattern',
        { y: -22 },
        {
          y: 22,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 1.2,
          },
        },
      )

      // 5-Step scroll-driven storytelling sequence (reversible when scrolling upward)
      ScrollTrigger.create({
        trigger: '.orbit-window',
        start: 'top 74%',
        end: 'bottom 22%',
        scrub: 0.45,
        onUpdate: (self) => {
          const p = self.progress
          // Step 1 sub-beat: move task card smoothly from À faire -> En cours
          setCardMoved(p >= 0.09)
          const nextStep = p < 0.24 ? 1 : p < 0.44 ? 2 : p < 0.64 ? 3 : p < 0.84 ? 4 : 5
          setScrollStep((prev) => (prev === nextStep ? prev : nextStep))
          // Subtle live simulation step counter in Step 4
          if (p >= 0.64 && p < 0.84) {
            const sub = (p - 0.64) / 0.2
            setSimTick(Math.round(28 + sub * 36))
          } else if (p >= 0.84) {
            setSimTick(64)
          } else {
            setSimTick(42)
          }
        },
      })
    }, el)

    return () => ctx.revert()
  }, [])

  // Animate view-specific micro-transitions cleanly when activeTab changes
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) return

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.orbit-view-stage',
        { opacity: 0.4, y: 10 },
        { opacity: 1, y: 0, duration: 0.4, ease: 'power2.out' },
      )

      if (activeTab === 'docs') {
        gsap.fromTo(
          '.orbit-doc-slide',
          { x: 24, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.55, ease: 'power3.out' },
        )
      }

      if (activeTab === 'canvas') {
        gsap.fromTo(
          '.orbit-canvas-edge',
          { strokeDashoffset: 120 },
          { strokeDashoffset: 0, duration: 0.85, stagger: 0.12, ease: 'power2.out' },
        )
        gsap.fromTo(
          '.orbit-canvas-node',
          { scale: 0.95, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.45, stagger: 0.06, ease: 'power2.out' },
        )
      }

      if (activeTab === 'simulation') {
        gsap.fromTo(
          '.orbit-sim-token-1',
          { x: 0, opacity: 0.3 },
          { x: 118, opacity: 1, duration: 1.5, repeat: -1, ease: 'power1.inOut' },
        )
        gsap.fromTo(
          '.orbit-sim-token-2',
          { x: 0, opacity: 0.3 },
          { x: 126, opacity: 1, duration: 1.7, delay: 0.35, repeat: -1, ease: 'power1.inOut' },
        )
        gsap.fromTo(
          '.orbit-sim-token-3',
          { y: 0, opacity: 0.3 },
          { y: 58, opacity: 1, duration: 1.4, delay: 0.6, repeat: -1, ease: 'power1.inOut' },
        )
      }
    }, el)

    return () => ctx.revert()
  }, [activeTab])

  function handleSelectTab(tab: OrbitTab) {
    setManualTab(tab)
    if (tab === 'kanban') setCardMoved(true)
  }

  function handleSelectStoryStep(step: number) {
    setManualTab(null)
    setScrollStep(step)
    setCardMoved(step >= 1)
  }

  return (
    <section
      ref={sectionRef}
      id="app-orbit"
      aria-labelledby="orbit-heading"
      className="w-full relative z-20 py-24 md:py-32 px-4 md:px-8 overflow-hidden bg-[#F8FAF7] dark:bg-[#0F1410]"
    >
      {/* Unique Orbital Diagrams & Interconnected Systems Background Pattern */}
      <div
        aria-hidden="true"
        className="orbit-bg-pattern bg-orbit-orbital pointer-events-none absolute -inset-y-14 inset-x-0 opacity-95"
      />

      {/* Restrained Soft Sage-Green Ambient Illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[16%] left-[8%] w-[560px] h-[560px] rounded-full blur-3xl bg-[#B9DFC5]/24 dark:bg-[#B9DFC5]/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[10%] right-[8%] w-[480px] h-[480px] rounded-full blur-3xl bg-[#EAF4EA]/65 dark:bg-[#B9DFC5]/8"
      />

      <div className="max-w-7xl mx-auto flex flex-col gap-12 relative z-10">
        {/* TOP AREA — Matching GraphLabs exact hierarchy & proportions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          {/* Left: Large Application Name + Headline + Concise Description */}
          <div className="orbit-copy lg:col-span-6 flex flex-col items-start">
            <div className="overflow-hidden mb-3">
              <h2
                id="orbit-heading"
                className="orbit-title orbit-title-shimmer text-5xl md:text-6xl xl:text-7xl font-semibold tracking-tighter leading-[1.02] inline-flex items-center gap-3.5"
              >
                <span>Orbit</span>
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-3 rounded-full bg-[#B9DFC5] shadow-[0_0_20px_rgba(185,223,197,0.95)] animate-pulse"
                />
              </h2>
            </div>

            <p className="text-2xl md:text-3xl font-medium tracking-tight text-stone-800 dark:text-stone-200 leading-tight mb-4">
              Structurez vos idées. Donnez-leur vie.
            </p>

            <p className="text-base md:text-lg text-stone-600 dark:text-stone-400 font-light leading-relaxed max-w-xl">
              Organisez vos projets, centralisez vos connaissances et modélisez vos systèmes dans un
              espace de travail collaboratif.
            </p>
          </div>

          {/* Right: Three Floating Feature Cards aligned horizontally */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {FEATURES.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className="orbit-feature-card rounded-2xl bg-white/90 dark:bg-[#161D18]/88 backdrop-blur-md border border-[#B9DFC5]/55 dark:border-[#B9DFC5]/20 p-4 flex flex-col gap-2.5 shadow-[0_14px_30px_-14px_rgba(24,42,30,0.12),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.06)] hover:-translate-y-1 transition-transform duration-300"
                >
                  <div className="w-8 h-8 rounded-xl bg-[#EAF4EA] dark:bg-[#B9DFC5]/15 border border-[#B9DFC5]/60 dark:border-[#B9DFC5]/25 flex items-center justify-center text-[#2F6E49] dark:text-[#B9DFC5]">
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

        {/* CENTER AREA — Unified Orbit Project Management & Systems Modeling Window */}
        <div className="orbit-window rounded-[2rem] bg-white/95 dark:bg-[#141A16]/95 backdrop-blur-xl border border-stone-200/90 dark:border-white/10 shadow-[0_32px_70px_-24px_rgba(18,36,24,0.18),0_12px_28px_-12px_rgba(18,36,24,0.08),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_32px_70px_-24px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden">
          {/* Application Window Top Chrome */}
          <div className="px-4 md:px-6 py-3 border-b border-stone-200/80 dark:border-white/10 bg-[#FCFEFC] dark:bg-[#18201B] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="hidden sm:flex items-center gap-1.5" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
              </div>

              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#EAF4EA] dark:bg-[#B9DFC5]/15 border border-[#B9DFC5]/60 dark:border-[#B9DFC5]/25 text-[#265A3B] dark:text-[#B9DFC5] text-xs font-semibold shrink-0">
                <Orbit size={13} />
                <span>Orbit</span>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400 truncate">
                <span className="hidden md:inline">Epitaph Studio</span>
                <ChevronRight size={13} className="hidden md:inline text-stone-300 dark:text-stone-600" />
                <span className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                  Projet Atlas — Jeu vidéo
                </span>
              </div>
            </div>

            {/* Global Search, Team Avatars & Notification Indicator */}
            <div className="flex items-center gap-2.5">
              <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-100/90 dark:bg-white/[0.06] border border-stone-200/70 dark:border-white/10 text-[11px] text-stone-400 w-52">
                <Search size={12} />
                <span className="truncate">Rechercher tâches, docs...</span>
                <span className="ml-auto text-[10px] font-mono px-1 py-0.5 rounded bg-white dark:bg-white/10 text-stone-500 dark:text-stone-400">
                  ⌘K
                </span>
              </div>

              <div className="hidden sm:flex items-center -space-x-1.5" aria-label="Membres connectés">
                {TEAM_MEMBERS.map((m) => (
                  <div
                    key={m.initials}
                    title={m.name}
                    className={`w-6 h-6 rounded-full ${m.color} border-2 border-white dark:border-[#18201B] flex items-center justify-center text-[9px] font-bold`}
                  >
                    {m.initials}
                  </div>
                ))}
                <div className="w-6 h-6 rounded-full bg-stone-100 dark:bg-white/10 border-2 border-white dark:border-[#18201B] flex items-center justify-center text-[9px] font-semibold text-stone-500 dark:text-stone-300">
                  +6
                </div>
              </div>

              <div
                aria-label="3 notifications"
                className="relative w-7 h-7 rounded-lg bg-white dark:bg-white/[0.06] border border-stone-200/80 dark:border-white/10 flex items-center justify-center text-stone-600 dark:text-stone-300"
              >
                <Bell size={13} />
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#4F9E6E] ring-2 ring-white dark:ring-[#18201B]" />
              </div>
            </div>
          </div>

          {/* Story Sequence Bar + Main Application Horizontal Tab Navigation */}
          <div className="px-4 md:px-6 py-2.5 border-b border-stone-200/80 dark:border-white/10 bg-white dark:bg-[#141A16] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
            {/* Horizontal Tab Navigation */}
            <div
              role="tablist"
              aria-label="Vues du projet Orbit"
              className="flex items-center gap-1 overflow-x-auto pb-0.5 lg:pb-0"
            >
              {TABS.map((tab) => {
                const TabIcon = tab.icon
                const isActive = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleSelectTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#EAF4EA] dark:bg-[#B9DFC5]/18 text-[#225236] dark:text-[#D5F0DD] border border-[#B9DFC5]/75 dark:border-[#B9DFC5]/30 shadow-xs'
                        : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-100 hover:bg-stone-100/70 dark:hover:bg-white/[0.05] border border-transparent'
                    }`}
                  >
                    <TabIcon size={13} />
                    <span>{tab.label}</span>
                  </button>
                )
              })}
            </div>

            {/* Interactive 5-step Story Indicator */}
            <div className="hidden md:flex items-center gap-1 bg-stone-100/80 dark:bg-white/[0.05] p-1 rounded-xl border border-stone-200/70 dark:border-white/10">
              {STORY_STEPS.map((s) => {
                const isCurrent = !manualTab && scrollStep === s.step
                return (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => handleSelectStoryStep(s.step)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-medium transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-stone-900 text-white dark:bg-[#B9DFC5] dark:text-stone-950 shadow-xs'
                        : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
                    }`}
                  >
                    {s.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Workspace Body — Consistent Dimensions Across All Views */}
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[545px]">
            {/* Left Workspace Sidebar */}
            <aside className="hidden lg:flex lg:col-span-3 flex-col justify-between border-r border-stone-200/80 dark:border-white/10 bg-[#FAFDF9] dark:bg-[#111713] p-4 gap-5">
              <div className="flex flex-col gap-4">
                {/* Workspace Selector */}
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10 shadow-2xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-7 h-7 rounded-lg bg-[#EAF4EA] dark:bg-[#B9DFC5]/15 border border-[#B9DFC5]/60 flex items-center justify-center text-[#275C3D] dark:text-[#B9DFC5] font-bold text-xs">
                      A
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                        Atelier Atlas
                      </div>
                      <div className="text-[10px] text-stone-500 dark:text-stone-400">
                        10 créateurs · Studio
                      </div>
                    </div>
                  </div>
                  <ChevronDown size={13} className="text-stone-400 shrink-0" />
                </div>

                {/* Active Project Card */}
                <div className="rounded-xl p-3 bg-white dark:bg-white/[0.04] border border-[#B9DFC5]/60 dark:border-[#B9DFC5]/20">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#35734E] dark:text-[#B9DFC5]">
                      Projet actif
                    </span>
                    <span className="text-[10px] font-semibold text-stone-600 dark:text-stone-300">
                      68 %
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 mb-2">
                    Projet Atlas — Jeu vidéo
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-stone-100 dark:bg-white/10 overflow-hidden mb-2">
                    <div className="h-full w-[68%] rounded-full bg-[#7EC496] dark:bg-[#B9DFC5]" />
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-stone-400">
                    Jalon : Alpha jouable · 22 déc
                  </div>
                </div>

                {/* Navigation Tree */}
                <nav aria-label="Navigation du projet" className="flex flex-col gap-1">
                  <div className="px-2 text-[10px] font-semibold uppercase tracking-wider text-stone-400 mb-1">
                    Espaces liés
                  </div>
                  {[
                    { label: "Vue d'ensemble", tab: 'overview' as OrbitTab, badge: 'Live' },
                    { label: 'Sprint 14 — Économie', tab: 'kanban' as OrbitTab, badge: '12' },
                    { label: 'Feuille de route Q4', tab: 'roadmap' as OrbitTab, badge: '4' },
                    { label: 'Wiki & Spécifications', tab: 'docs' as OrbitTab, badge: '42' },
                    { label: 'Pipeline & Dépendances', tab: 'canvas' as OrbitTab, badge: '5' },
                    { label: 'Boucle Forge (Simu)', tab: 'simulation' as OrbitTab, badge: 'OK' },
                  ].map((nav) => {
                    const selected = activeTab === nav.tab
                    return (
                      <button
                        key={nav.label}
                        type="button"
                        onClick={() => handleSelectTab(nav.tab)}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition-colors text-left cursor-pointer ${
                          selected
                            ? 'bg-[#EAF4EA] dark:bg-[#B9DFC5]/15 text-[#225236] dark:text-[#D5F0DD] font-semibold'
                            : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100/80 dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <span className="truncate">{nav.label}</span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                            selected
                              ? 'bg-white/90 dark:bg-black/25 text-[#2B6644] dark:text-[#B9DFC5]'
                              : 'bg-stone-100 dark:bg-white/10 text-stone-500 dark:text-stone-400'
                          }`}
                        >
                          {nav.badge}
                        </span>
                      </button>
                    )
                  })}
                </nav>

                {/* Disciplines */}
                <div className="flex flex-col gap-1.5 px-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                    Disciplines
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: 'Game Design', dot: 'bg-[#7EC496]' },
                      { label: 'Art 3D', dot: 'bg-[#F5B097]' },
                      { label: 'Code', dot: 'bg-[#8CC5EB]' },
                      { label: 'Narration', dot: 'bg-[#B9A7F7]' },
                    ].map((d) => (
                      <span
                        key={d.label}
                        className="inline-flex items-center gap-1.5 text-[10px] px-2 py-0.5 rounded-md bg-white dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10 text-stone-600 dark:text-stone-300"
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${d.dot}`} />
                        {d.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Live Ecosystem Sync Footer */}
              <div className="rounded-xl p-2.5 bg-[#EAF4EA]/75 dark:bg-[#B9DFC5]/10 border border-[#B9DFC5]/50 dark:border-[#B9DFC5]/20 flex items-center gap-2.5">
                <span className="w-2 h-2 rounded-full bg-[#4F9E6E] animate-pulse shrink-0" />
                <div className="text-[10px] text-stone-600 dark:text-stone-300 leading-snug">
                  Synchronisé avec <span className="font-semibold">Forma</span>,{' '}
                  <span className="font-semibold">Layer</span> &amp;{' '}
                  <span className="font-semibold">GraphLabs</span>
                </div>
              </div>
            </aside>

            {/* Right Main Workspace Stage */}
            <div className="lg:col-span-9 flex flex-col bg-white dark:bg-[#141A16]">
              {/* Contextual Toolbar */}
              <div className="px-4 md:px-5 py-2.5 border-b border-stone-100 dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2 bg-[#FCFEFC]/80 dark:bg-[#161D18]/60">
                <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-[#7EC496] shrink-0" />
                  <span className="font-medium truncate">
                    {manualTab
                      ? `Vue active : ${TABS.find((t) => t.id === manualTab)?.label}`
                      : currentStory.caption}
                  </span>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-white/[0.05] border border-stone-200/80 dark:border-white/10 text-[11px] text-stone-600 dark:text-stone-300">
                    <Filter size={11} />
                    <span>Sprint 14</span>
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-white/[0.05] border border-stone-200/80 dark:border-white/10 text-[11px] text-stone-600 dark:text-stone-300">
                    <SlidersHorizontal size={11} />
                    <span>Affichage</span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-stone-900 dark:bg-[#B9DFC5] text-white dark:text-stone-950 text-[11px] font-medium">
                    <Plus size={11} />
                    <span>Nouveau</span>
                  </span>
                </div>
              </div>

              {/* Active View Stage */}
              <div className="orbit-view-stage flex-1 p-4 md:p-5 flex flex-col">
                {/* VIEW 1 — KANBAN (Step 1) */}
                {activeTab === 'kanban' && (
                  <div className="flex-1 flex flex-col gap-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 flex-1">
                      {(
                        [
                          { key: 'todo', label: 'À faire', dot: 'bg-stone-400', count: cardMoved ? 2 : 3 },
                          {
                            key: 'progress',
                            label: 'En cours',
                            dot: 'bg-[#54A874]',
                            count: cardMoved ? 3 : 2,
                          },
                          { key: 'review', label: 'En révision', dot: 'bg-[#E5A94C]', count: 1 },
                          { key: 'done', label: 'Terminé', dot: 'bg-[#86B89A]', count: 2 },
                        ] as const
                      ).map((col) => {
                        const showFeaturedHere =
                          (col.key === 'todo' && !cardMoved) ||
                          (col.key === 'progress' && cardMoved)

                        return (
                          <div
                            key={col.key}
                            className={`rounded-2xl p-2.5 flex flex-col gap-2.5 border transition-colors ${
                              col.key === 'progress' && cardMoved
                                ? 'bg-[#F3F9F4] dark:bg-[#19241C] border-[#B9DFC5]/75 dark:border-[#B9DFC5]/30'
                                : 'bg-stone-50/85 dark:bg-white/[0.03] border-stone-200/70 dark:border-white/[0.08]'
                            }`}
                          >
                            <div className="flex items-center justify-between px-1">
                              <div className="flex items-center gap-1.5">
                                <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                                <span className="text-[11px] font-semibold text-stone-800 dark:text-stone-100">
                                  {col.label}
                                </span>
                              </div>
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-white dark:bg-white/10 text-stone-500 dark:text-stone-300">
                                {col.count}
                              </span>
                            </div>

                            {showFeaturedHere && (
                              <div
                                className={`rounded-xl p-3 bg-white dark:bg-[#1A241E] border transition-all duration-500 shadow-[0_10px_24px_-12px_rgba(38,94,61,0.28)] ${
                                  cardMoved
                                    ? 'border-[#6AB988] dark:border-[#B9DFC5] ring-2 ring-[#B9DFC5]/45'
                                    : 'border-stone-200 dark:border-white/15'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1 mb-1.5">
                                  <span className="text-[9px] font-mono font-semibold text-[#33724C] dark:text-[#B9DFC5]">
                                    {FEATURED_TASK.id}
                                  </span>
                                  <span
                                    className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-md ${FEATURED_TASK.priorityStyle}`}
                                  >
                                    {FEATURED_TASK.priority}
                                  </span>
                                </div>
                                <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 leading-snug mb-2">
                                  {FEATURED_TASK.title}
                                </div>
                                <div className="flex flex-wrap items-center gap-1 mb-2.5">
                                  <span
                                    className={`text-[9px] font-medium px-1.5 py-0.5 rounded-md ${FEATURED_TASK.categoryStyle}`}
                                  >
                                    {FEATURED_TASK.category}
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-[9px] text-stone-500 dark:text-stone-400 px-1.5 py-0.5 rounded-md bg-stone-100/80 dark:bg-white/10">
                                    <Link2 size={9} />
                                    {FEATURED_TASK.links}
                                  </span>
                                </div>
                                <div className="w-full h-1 rounded-full bg-stone-100 dark:bg-white/10 overflow-hidden mb-2">
                                  <div
                                    className="h-full rounded-full bg-[#59AA78] dark:bg-[#B9DFC5] transition-all duration-500"
                                    style={{ width: cardMoved ? '64%' : '22%' }}
                                  />
                                </div>
                                <div className="flex items-center justify-between text-[10px] text-stone-500 dark:text-stone-400">
                                  <span className="inline-flex items-center gap-1">
                                    <span className="w-4 h-4 rounded-full bg-[#E5E2FA] text-[#45358F] flex items-center justify-center text-[8px] font-bold">
                                      {FEATURED_TASK.member}
                                    </span>
                                    <span>{FEATURED_TASK.due}</span>
                                  </span>
                                  {cardMoved && (
                                    <span className="text-[9px] font-semibold text-[#2E734B] dark:text-[#B9DFC5]">
                                      Déplacé →
                                    </span>
                                  )}
                                </div>
                              </div>
                            )}

                            {KANBAN_DATA[col.key].map((card) => (
                              <div
                                key={card.id}
                                className="rounded-xl p-3 bg-white dark:bg-[#19201B] border border-stone-200/80 dark:border-white/10 shadow-2xs flex flex-col gap-2"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-[9px] font-mono text-stone-400">
                                    {card.id}
                                  </span>
                                  <span
                                    className={`text-[9px] font-medium px-1.5 py-0.5 rounded-md ${card.priorityStyle}`}
                                  >
                                    {card.priority}
                                  </span>
                                </div>
                                <div className="text-[11px] font-medium text-stone-800 dark:text-stone-100 leading-snug">
                                  {card.title}
                                </div>
                                <div className="flex flex-wrap items-center gap-1">
                                  <span
                                    className={`text-[9px] font-medium px-1.5 py-0.5 rounded-md ${card.categoryStyle}`}
                                  >
                                    {card.category}
                                  </span>
                                  <span className="text-[9px] text-stone-400 ml-auto">
                                    {card.links}
                                  </span>
                                </div>
                                <div className="w-full h-1 rounded-full bg-stone-100 dark:bg-white/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-stone-300 dark:bg-[#B9DFC5]/60"
                                    style={{ width: `${card.progress}%` }}
                                  />
                                </div>
                                <div className="flex items-center justify-between text-[10px] text-stone-400">
                                  <span>{card.due}</span>
                                  <span className="w-4 h-4 rounded-full bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-stone-200 flex items-center justify-center text-[8px] font-bold">
                                    {card.member}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}

                {/* VIEW 2 — DOCUMENTATION COLLABORATIVE (Step 2) */}
                {activeTab === 'docs' && (
                  <div className="orbit-doc-slide flex-1 grid grid-cols-1 md:grid-cols-12 gap-4">
                    {/* Nested Pages Tree */}
                    <div className="md:col-span-4 rounded-2xl bg-[#FAFDF9] dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 p-3.5 flex flex-col gap-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-stone-800 dark:text-stone-100">
                          Wiki Projet Atlas
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-[#EAF4EA] dark:bg-[#B9DFC5]/15 text-[#2A6241] dark:text-[#B9DFC5] font-medium">
                          v2.4
                        </span>
                      </div>

                      <div className="flex flex-col gap-1 text-xs">
                        <div className="px-2 py-1 text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                          <ChevronDown size={12} />
                          <span className="font-medium">01 · Game Design</span>
                        </div>
                        <div className="pl-5 flex flex-col gap-1">
                          <div className="px-2.5 py-1.5 rounded-lg bg-[#EAF4EA] dark:bg-[#B9DFC5]/18 text-[#225236] dark:text-[#D5F0DD] font-semibold flex items-center gap-1.5">
                            <FileText size={12} />
                            <span>Boucle Forge &amp; Économie</span>
                          </div>
                          <div className="px-2.5 py-1 rounded-lg text-stone-600 dark:text-stone-400 flex items-center gap-1.5">
                            <FileText size={12} />
                            <span>Arbre d&apos;artisanat</span>
                          </div>
                          <div className="px-2.5 py-1 rounded-lg text-stone-600 dark:text-stone-400 flex items-center gap-1.5">
                            <FileText size={12} />
                            <span>Courbe de progression XP</span>
                          </div>
                        </div>
                        <div className="px-2 py-1 text-stone-500 dark:text-stone-400 flex items-center gap-1.5 mt-1">
                          <ChevronRight size={12} />
                          <span>02 · Direction Artistique</span>
                        </div>
                        <div className="px-2 py-1 text-stone-500 dark:text-stone-400 flex items-center gap-1.5">
                          <ChevronRight size={12} />
                          <span>03 · Architecture Technique</span>
                        </div>
                      </div>

                      {/* Linked Knowledge Box */}
                      <div className="mt-auto rounded-xl p-2.5 bg-white dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10">
                        <div className="text-[10px] font-semibold text-stone-400 uppercase tracking-wider mb-1.5">
                          Liens connectés
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-[#EAF4EA] dark:bg-[#B9DFC5]/15 text-[#265A3B] dark:text-[#B9DFC5] font-medium">
                            #ATL-142
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300">
                            Simu Forge
                          </span>
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300">
                            Canvas Acte II
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Rich Collaborative Document Panel */}
                    <div className="md:col-span-8 rounded-2xl bg-white dark:bg-[#19201B] border border-[#B9DFC5]/70 dark:border-[#B9DFC5]/25 p-4 md:p-5 flex flex-col gap-3.5 shadow-[0_14px_30px_-18px_rgba(32,76,49,0.22)]">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#EAF4EA] dark:bg-[#B9DFC5]/15 text-[#265A3B] dark:text-[#B9DFC5] font-semibold">
                            Lié à ATL-142
                          </span>
                          <span className="text-[11px] text-stone-400">Modifié il y a 2 min</span>
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-[10px] px-2 py-0.5 rounded-full bg-[#EAF4EA] dark:bg-[#B9DFC5]/15 text-[#265A3B] dark:text-[#B9DFC5]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#4F9E6E] animate-pulse" />
                          <span>Alice édite en direct</span>
                        </div>
                      </div>

                      <div>
                        <h3 className="text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-50 mb-1">
                          Spécification — Boucle d&apos;économie &amp; Forge d&apos;Atlas
                        </h3>
                        <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
                          L&apos;économie de l&apos;Acte II repose sur un cycle équilibré entre
                          extraction de minerai, conversion énergétique et création d&apos;artefacts
                          rares. Objectif : maintenir une tension positive sans blocage au tour 40.
                        </p>
                      </div>

                      {/* Spec Parameters Grid + Embedded Visual Media */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-7 rounded-xl bg-stone-50/90 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 p-3 flex flex-col gap-2">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                            Paramètres de référence
                          </div>
                          {[
                            { k: 'Ratio Minerai → Artefact', v: '3 : 1' },
                            { k: 'Réserve Énergie max', v: '100 unités' },
                            { k: 'Rendement XP Forge', v: '+24 XP / craft' },
                          ].map((row) => (
                            <div
                              key={row.k}
                              className="flex items-center justify-between text-[11px] py-1 border-b last:border-0 border-stone-200/60 dark:border-white/[0.07]"
                            >
                              <span className="text-stone-600 dark:text-stone-300">{row.k}</span>
                              <span className="font-semibold text-stone-900 dark:text-stone-100 font-mono">
                                {row.v}
                              </span>
                            </div>
                          ))}
                        </div>

                        <div className="sm:col-span-5 rounded-xl overflow-hidden border border-stone-200/80 dark:border-white/10 relative min-h-[115px] bg-stone-100 dark:bg-stone-900">
                          <img
                            src="/graphlab/art-3d-cubes.jpg"
                            onError={fallbackImage('abstract-orange.jpg')}
                            alt="Aperçu visuel intégré — Architecture Forge d'Atlas"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute bottom-1.5 left-1.5 right-1.5 px-2 py-1 rounded-lg bg-black/55 backdrop-blur-sm text-[9px] text-white flex items-center justify-between">
                            <span>Forge_Concept_v4.png</span>
                            <span>Layer</span>
                          </div>
                        </div>
                      </div>

                      {/* Collaborative Comment */}
                      <div className="mt-auto rounded-xl p-3 bg-[#F4FAF5] dark:bg-[#B9DFC5]/10 border border-[#B9DFC5]/60 dark:border-[#B9DFC5]/20 flex items-start gap-2.5">
                        <MessageSquare size={14} className="text-[#35734E] dark:text-[#B9DFC5] mt-0.5 shrink-0" />
                        <div className="text-[11px] text-stone-700 dark:text-stone-300 leading-relaxed">
                          <span className="font-semibold text-stone-900 dark:text-stone-100">
                            Marc :
                          </span>{' '}
                          « Le nouveau ratio 3:1 stabilise la réserve d&apos;énergie sur 100 cycles.
                          Je lance la vérification sur le Canvas et le simulateur. »
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* VIEW 3 — VISUAL CANVAS (Step 3) */}
                {activeTab === 'canvas' && (
                  <div className="flex-1 rounded-2xl relative overflow-hidden border border-stone-200/80 dark:border-white/10 bg-[#FCFDFB] dark:bg-[#111713] p-4 flex flex-col justify-between min-h-[430px]">
                    {/* Subtle dotted infinite canvas background */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-60 dark:opacity-25"
                      style={{
                        backgroundImage:
                          'radial-gradient(circle, rgba(86,140,104,0.28) 1px, transparent 1px)',
                        backgroundSize: '20px 20px',
                      }}
                    />

                    {/* Progressive SVG Dependency Connections */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 820 340"
                      className="hidden md:block pointer-events-none absolute inset-0 w-full h-full"
                      preserveAspectRatio="none"
                    >
                      <path
                        d="M 215 95 C 280 95, 290 155, 345 155"
                        fill="none"
                        stroke="#6AB587"
                        strokeWidth="2"
                        strokeDasharray="120"
                        className="orbit-canvas-edge"
                      />
                      <path
                        d="M 215 245 C 280 245, 290 185, 345 185"
                        fill="none"
                        stroke="#99A8D8"
                        strokeWidth="2"
                        strokeDasharray="120"
                        className="orbit-canvas-edge"
                      />
                      <path
                        d="M 525 155 C 580 155, 585 95, 635 95"
                        fill="none"
                        stroke="#6AB587"
                        strokeWidth="2"
                        strokeDasharray="120"
                        className="orbit-canvas-edge"
                      />
                      <path
                        d="M 525 185 C 580 185, 585 245, 635 245"
                        fill="none"
                        stroke="#E0A56E"
                        strokeWidth="2"
                        strokeDasharray="120"
                        className="orbit-canvas-edge"
                      />
                    </svg>

                    {/* Interconnected Canvas Cards */}
                    <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4 items-center my-auto">
                      {/* Column 1: Inputs */}
                      <div className="flex flex-col gap-4">
                        <div className="orbit-canvas-node rounded-2xl p-3.5 bg-white dark:bg-[#19221C] border border-stone-200/90 dark:border-white/10 shadow-sm">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[9px] font-semibold uppercase tracking-wider text-[#9A4B31] dark:text-[#FFC5B1]">
                              Direction artistique
                            </span>
                            <span className="w-2 h-2 rounded-full bg-[#F5B097]" />
                          </div>
                          <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 mb-1">
                            Biome — Vallée de Verre
                          </div>
                          <p className="text-[10px] text-stone-500 dark:text-stone-400">
                            4 concepts validés · Lié à Layer
                          </p>
                        </div>

                        <div className="orbit-canvas-node rounded-2xl p-3.5 bg-white dark:bg-[#19221C] border border-stone-200/90 dark:border-white/10 shadow-sm">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[9px] font-semibold uppercase tracking-wider text-[#5542A6] dark:text-[#CFC3FF]">
                              Narration
                            </span>
                            <span className="w-2 h-2 rounded-full bg-[#B9A7F7]" />
                          </div>
                          <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 mb-1">
                            Quête Principale · Acte II
                          </div>
                          <p className="text-[10px] text-stone-500 dark:text-stone-400">
                            3 embranchements · 12 dialogues
                          </p>
                        </div>
                      </div>

                      {/* Column 2: Central Hub Node */}
                      <div className="orbit-canvas-node rounded-2xl p-4 bg-white dark:bg-[#1B261F] border-2 border-[#7AC496] dark:border-[#B9DFC5] shadow-[0_18px_36px_-16px_rgba(38,94,61,0.3)]">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[9px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#EAF4EA] dark:bg-[#B9DFC5]/20 text-[#265A3B] dark:text-[#B9DFC5]">
                            NOYAU · ATL-142
                          </span>
                          <GitBranch size={13} className="text-[#4F9E6E] dark:text-[#B9DFC5]" />
                        </div>
                        <div className="text-sm font-semibold text-stone-900 dark:text-stone-50 mb-1">
                          Boucle Forge &amp; Économie
                        </div>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400 leading-relaxed mb-2.5">
                          Relie les ressources du biome, les récompenses de quête et l&apos;arbre de
                          compétences.
                        </p>
                        <div className="flex items-center justify-between text-[10px] text-[#2F6E49] dark:text-[#B9DFC5] font-medium pt-2 border-t border-stone-100 dark:border-white/10">
                          <span>4 dépendances actives</span>
                          <span>Synchronisé</span>
                        </div>
                      </div>

                      {/* Column 3: Downstream Outputs */}
                      <div className="flex flex-col gap-4">
                        <div className="orbit-canvas-node rounded-2xl p-3.5 bg-white dark:bg-[#19221C] border border-[#B9DFC5]/80 dark:border-[#B9DFC5]/25 shadow-sm">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[9px] font-semibold uppercase tracking-wider text-[#2C6846] dark:text-[#B9DFC5]">
                              Systèmes
                            </span>
                            <span className="w-2 h-2 rounded-full bg-[#6AB587]" />
                          </div>
                          <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 mb-1">
                            Simulateur Économique
                          </div>
                          <p className="text-[10px] text-stone-500 dark:text-stone-400">
                            Modèle 6 nœuds · Prêt à simuler
                          </p>
                        </div>

                        <div className="orbit-canvas-node rounded-2xl p-3.5 bg-white dark:bg-[#19221C] border border-stone-200/90 dark:border-white/10 shadow-sm">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[9px] font-semibold uppercase tracking-wider text-[#8F6117] dark:text-[#F5D99A]">
                              Livraison Alpha
                            </span>
                            <span className="w-2 h-2 rounded-full bg-[#F5D99A]" />
                          </div>
                          <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 mb-1">
                            Build Jouable v0.8
                          </div>
                          <p className="text-[10px] text-stone-500 dark:text-stone-400">
                            Test interne prévu · 22 déc
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Canvas Bottom Controls */}
                    <div className="relative z-10 mt-4 flex items-center justify-between text-[10px] text-stone-500 dark:text-stone-400">
                      <span className="px-2.5 py-1 rounded-lg bg-white/90 dark:bg-white/[0.06] border border-stone-200/80 dark:border-white/10">
                        Canvas infini · 5 nœuds reliés
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-1 rounded-lg bg-white/90 dark:bg-white/[0.06] border border-stone-200/80 dark:border-white/10">
                          100 %
                        </span>
                        <span className="px-2 py-1 rounded-lg bg-[#EAF4EA] dark:bg-[#B9DFC5]/15 text-[#265A3B] dark:text-[#B9DFC5] font-medium">
                          Auto-aligner
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* VIEW 4 — SYSTEMS MODELING & SIMULATION (Step 4) */}
                {activeTab === 'simulation' && (
                  <div className="flex-1 flex flex-col gap-3.5">
                    {/* Simulation Controls & Live Result Indicator */}
                    <div className="rounded-2xl px-3.5 py-2.5 bg-[#F5FAF6] dark:bg-[#18221B] border border-[#B9DFC5]/75 dark:border-[#B9DFC5]/25 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-stone-900 dark:bg-[#B9DFC5] text-white dark:text-stone-950 text-[11px] font-semibold">
                          <Play size={11} />
                          <span>Simulation active</span>
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-white/10 border border-stone-200/80 dark:border-white/10 text-[11px] text-stone-600 dark:text-stone-300 font-mono">
                          <Pause size={10} />
                          <span>Cycle {simTick} / 100</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-white/[0.06] border border-[#B9DFC5]/80 dark:border-[#B9DFC5]/30 text-[#225A38] dark:text-[#B9DFC5] font-semibold">
                          <Activity size={12} />
                          <span>Stabilité : +14,2 % · Équilibre optimal</span>
                        </span>
                      </div>
                    </div>

                    {/* Machinations-inspired Node Diagram */}
                    <div className="flex-1 rounded-2xl relative overflow-hidden border border-stone-200/80 dark:border-white/10 bg-[#FCFDFB] dark:bg-[#111713] p-4 md:p-5 flex flex-col justify-between min-h-[345px]">
                      {/* Subtle orbital micro-grid */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 opacity-50 dark:opacity-20"
                        style={{
                          backgroundImage:
                            'linear-gradient(to right, rgba(86,140,104,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(86,140,104,0.12) 1px, transparent 1px)',
                          backgroundSize: '28px 28px',
                        }}
                      />

                      {/* Animated Resource Flows SVG */}
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 760 220"
                        className="hidden md:block pointer-events-none absolute inset-0 w-full h-full"
                        preserveAspectRatio="none"
                      >
                        <line
                          x1="175"
                          y1="72"
                          x2="310"
                          y2="72"
                          stroke="#59AA78"
                          strokeWidth="2"
                          className="orbit-flow-line"
                        />
                        <line
                          x1="440"
                          y1="72"
                          x2="580"
                          y2="72"
                          stroke="#59AA78"
                          strokeWidth="2"
                          className="orbit-flow-line"
                        />
                        <line
                          x1="375"
                          y1="108"
                          x2="375"
                          y2="164"
                          stroke="#7AA6D8"
                          strokeWidth="2"
                          className="orbit-flow-line"
                        />
                        <circle cx="182" cy="72" r="4.5" fill="#469666" className="orbit-sim-token-1" />
                        <circle cx="448" cy="72" r="4.5" fill="#469666" className="orbit-sim-token-2" />
                        <circle cx="375" cy="112" r="4.5" fill="#5D92CC" className="orbit-sim-token-3" />
                      </svg>

                      {/* Systems Nodes Grid */}
                      <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                        {/* Node 1: Source */}
                        <div className="rounded-2xl p-3.5 bg-white dark:bg-[#19221C] border border-[#B9DFC5]/80 dark:border-[#B9DFC5]/30 shadow-sm">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-[#2E6E47] dark:text-[#B9DFC5]">
                              Source
                            </span>
                            <span className="text-[10px] font-mono font-semibold text-[#2E6E47] dark:text-[#B9DFC5]">
                              +12 / cycle
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                            Extraction Minerai
                          </div>
                          <div className="text-[10px] text-stone-500 dark:text-stone-400 mt-1">
                            Variable : Taux drop ×1,4
                          </div>
                        </div>

                        {/* Node 2: Converter / Pool */}
                        <div className="rounded-2xl p-3.5 bg-white dark:bg-[#1B261F] border-2 border-[#68B687] dark:border-[#B9DFC5] shadow-[0_14px_28px_-14px_rgba(38,94,61,0.3)]">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-[#225838] dark:text-[#B9DFC5]">
                              Convertisseur
                            </span>
                            <span className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-[#EAF4EA] dark:bg-[#B9DFC5]/20 text-[#225838] dark:text-[#B9DFC5]">
                              3 : 1
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                            Forge d&apos;Atlas
                          </div>
                          <div className="text-[10px] text-stone-500 dark:text-stone-400 mt-1">
                            Énergie : {Math.min(96, 62 + Math.round(simTick * 0.45))} / 100
                          </div>
                        </div>

                        {/* Node 3: Pool Output */}
                        <div className="rounded-2xl p-3.5 bg-white dark:bg-[#19221C] border border-[#B9DFC5]/80 dark:border-[#B9DFC5]/30 shadow-sm">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[9px] font-bold uppercase tracking-wider text-[#2E6E47] dark:text-[#B9DFC5]">
                              Réserve
                            </span>
                            <span className="text-[10px] font-mono font-semibold text-stone-800 dark:text-stone-100">
                              {Math.round(simTick * 0.68)} unités
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                            Artefacts Forgés
                          </div>
                          <div className="text-[10px] text-stone-500 dark:text-stone-400 mt-1">
                            Drain améliorations : -4 / cycle
                          </div>
                        </div>
                      </div>

                      {/* Bottom Row: XP Register & System Indicators */}
                      <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
                        <div className="rounded-xl p-3 bg-white/90 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10">
                          <div className="text-[10px] text-stone-400 mb-0.5">Variables actives</div>
                          <div className="text-xs font-semibold text-stone-800 dark:text-stone-100 font-mono">
                            Coût=3 · Rendement=1,4×
                          </div>
                        </div>
                        <div className="rounded-xl p-3 bg-[#EFF8F1] dark:bg-[#1A261E] border border-[#B9DFC5]/80 dark:border-[#B9DFC5]/30">
                          <div className="text-[10px] text-[#2F6E49] dark:text-[#B9DFC5] font-semibold mb-0.5">
                            Registre Progression XP
                          </div>
                          <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                            Niveau {11 + Math.floor(simTick / 16)} atteint sans pénurie
                          </div>
                        </div>
                        <div className="rounded-xl p-3 bg-white/90 dark:bg-white/[0.04] border border-stone-200/80 dark:border-white/10">
                          <div className="text-[10px] text-stone-400 mb-0.5">Diagnostic système</div>
                          <div className="text-xs font-semibold text-[#2E734B] dark:text-[#B9DFC5] inline-flex items-center gap-1">
                            <CheckCircle2 size={12} />
                            <span>0 goulot détecté</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* VIEW 5 — PROJECT OVERVIEW DASHBOARD (Step 5) */}
                {activeTab === 'overview' && (
                  <div className="flex-1 flex flex-col gap-4">
                    {/* KPI Strip */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        { label: 'Sprint 14', value: '74 %', hint: '+9 % cette semaine' },
                        { label: 'Tâches actives', value: '18', hint: '1 critique en cours' },
                        { label: 'Docs synchronisés', value: '42', hint: 'Wiki Atlas v2.4' },
                        { label: 'Systèmes validés', value: '6 / 6', hint: 'Simulation stable' },
                      ].map((kpi) => (
                        <div
                          key={kpi.label}
                          className="rounded-2xl p-3.5 bg-[#FAFDF9] dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10"
                        >
                          <div className="text-[10px] font-medium text-stone-500 dark:text-stone-400">
                            {kpi.label}
                          </div>
                          <div className="text-xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 my-0.5">
                            {kpi.value}
                          </div>
                          <div className="text-[10px] text-[#32724C] dark:text-[#B9DFC5] font-medium">
                            {kpi.hint}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Overview Details Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 flex-1">
                      {/* Disciplines Progress */}
                      <div className="md:col-span-7 rounded-2xl p-4 bg-white dark:bg-[#19201B] border border-stone-200/80 dark:border-white/10 flex flex-col justify-between gap-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                              Avancement par discipline
                            </div>
                            <div className="text-[10px] text-stone-500 dark:text-stone-400">
                              Jalon Alpha jouable · Projet Atlas — Jeu vidéo
                            </div>
                          </div>
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#EAF4EA] dark:bg-[#B9DFC5]/15 text-[#265A3B] dark:text-[#B9DFC5] font-semibold">
                            Dans les temps
                          </span>
                        </div>

                        <div className="flex flex-col gap-3">
                          {[
                            { name: 'Game Design & Systèmes', pct: 84, bar: 'bg-[#6DBB8B]' },
                            { name: 'Art 3D & Environnements', pct: 72, bar: 'bg-[#F0A88E]' },
                            { name: 'Ingénierie & Gameplay', pct: 68, bar: 'bg-[#86C0E8]' },
                            { name: 'Narration & Audio', pct: 59, bar: 'bg-[#B5A3F2]' },
                          ].map((row) => (
                            <div key={row.name} className="flex flex-col gap-1">
                              <div className="flex justify-between text-[11px]">
                                <span className="text-stone-700 dark:text-stone-300 font-medium">
                                  {row.name}
                                </span>
                                <span className="font-mono text-stone-500 dark:text-stone-400">
                                  {row.pct} %
                                </span>
                              </div>
                              <div className="w-full h-2 rounded-full bg-stone-100 dark:bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${row.bar}`}
                                  style={{ width: `${row.pct}%` }}
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Unified Recent Activity across Kanban, Docs, Canvas & Simulation */}
                      <div className="md:col-span-5 rounded-2xl p-4 bg-[#FAFDF9] dark:bg-white/[0.03] border border-[#B9DFC5]/60 dark:border-[#B9DFC5]/20 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                            Activité unifiée
                          </span>
                          <Sparkles size={13} className="text-[#4F9E6E] dark:text-[#B9DFC5]" />
                        </div>

                        <div className="flex flex-col gap-2.5 text-[11px]">
                          {[
                            {
                              tag: 'Kanban',
                              text: 'ATL-142 déplacée vers En cours',
                              time: 'À l’instant',
                            },
                            {
                              tag: 'Docs',
                              text: 'Spec Forge v2.4 validée par Marc',
                              time: 'Il y a 4 min',
                            },
                            {
                              tag: 'Canvas',
                              text: '4 dépendances Acte II reliées',
                              time: 'Il y a 12 min',
                            },
                            {
                              tag: 'Simu',
                              text: 'Équilibre économie +14,2 % confirmé',
                              time: 'Il y a 18 min',
                            },
                          ].map((item) => (
                            <div
                              key={item.text}
                              className="rounded-xl p-2.5 bg-white dark:bg-[#19201B] border border-stone-200/70 dark:border-white/10 flex flex-col gap-0.5"
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-[9px] font-semibold uppercase tracking-wider text-[#2E6E47] dark:text-[#B9DFC5]">
                                  {item.tag}
                                </span>
                                <span className="text-[9px] text-stone-400">{item.time}</span>
                              </div>
                              <div className="text-stone-700 dark:text-stone-200 font-medium">
                                {item.text}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* BONUS VIEW — ROADMAP TAB */}
                {activeTab === 'roadmap' && (
                  <div className="flex-1 rounded-2xl bg-[#FAFDF9] dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 p-4 flex flex-col justify-between gap-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                          Feuille de route — Projet Atlas
                        </div>
                        <div className="text-[11px] text-stone-500 dark:text-stone-400">
                          Synchronisée avec les sprints Kanban et jalons de production
                        </div>
                      </div>
                      <span className="text-[10px] px-2.5 py-1 rounded-lg bg-[#EAF4EA] dark:bg-[#B9DFC5]/15 text-[#265A3B] dark:text-[#B9DFC5] font-semibold">
                        T4 · T1
                      </span>
                    </div>

                    <div className="flex flex-col gap-3 my-auto">
                      {[
                        {
                          label: 'Sprint 13 · Prototypage Combat',
                          range: 'left-[4%] w-[28%]',
                          color: 'bg-[#CFE7D7] text-[#225236] dark:bg-[#B9DFC5]/30 dark:text-[#E5F7EA]',
                          status: 'Terminé',
                        },
                        {
                          label: 'Sprint 14 · Économie & Forge (ATL-142)',
                          range: 'left-[26%] w-[36%]',
                          color: 'bg-[#6EB98B] text-white dark:bg-[#B9DFC5] dark:text-stone-950',
                          status: 'En cours',
                        },
                        {
                          label: 'Jalon Alpha Jouable · Acte I & II',
                          range: 'left-[54%] w-[28%]',
                          color: 'bg-[#F5D99A]/85 text-stone-900',
                          status: '22 déc',
                        },
                        {
                          label: 'Bêta Fermée & Équilibrage Live',
                          range: 'left-[74%] w-[24%]',
                          color: 'bg-[#DCEEFB] text-[#24597E] dark:bg-[#8CC5EB]/30 dark:text-[#D9EEFD]',
                          status: 'Janvier',
                        },
                      ].map((bar) => (
                        <div key={bar.label} className="flex flex-col gap-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="font-medium text-stone-700 dark:text-stone-200">
                              {bar.label}
                            </span>
                            <span className="text-stone-400">{bar.status}</span>
                          </div>
                          <div className="relative h-7 rounded-xl bg-white dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 overflow-hidden">
                            <div
                              className={`absolute top-1 bottom-1 rounded-lg px-2.5 flex items-center text-[10px] font-semibold truncate ${bar.range} ${bar.color}`}
                            >
                              {bar.status}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-stone-400 pt-2 border-t border-stone-200/70 dark:border-white/10">
                      <span>Novembre</span>
                      <span>Décembre</span>
                      <span>Janvier</span>
                      <span>Février</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM AREA — Full-width Horizontal CTA Banner (Exact GraphLabs structure) */}
        <div className="rounded-[2rem] bg-[#EAF4EA]/85 dark:bg-[#151E18]/90 backdrop-blur-md border border-[#B9DFC5]/75 dark:border-[#B9DFC5]/25 px-6 py-6 md:px-10 md:py-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[0_20px_50px_-24px_rgba(32,74,48,0.18),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_20px_50px_-24px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="flex items-center gap-4 md:gap-5">
            <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#1C2820] border border-[#B9DFC5]/80 dark:border-[#B9DFC5]/30 flex items-center justify-center text-[#2C6B46] dark:text-[#B9DFC5] shadow-[0_10px_24px_-12px_rgba(38,94,61,0.35),inset_0_1px_0_rgba(255,255,255,0.95)] shrink-0">
              <Orbit size={26} />
            </div>
            <div>
              <h3 className="text-lg md:text-xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 leading-snug">
                Prêt à donner une nouvelle dimension à vos projets ?
              </h3>
              <p className="text-sm text-stone-600 dark:text-stone-400 font-light mt-0.5">
                Planifiez, documentez et explorez vos idées avec Orbit.
              </p>
            </div>
          </div>

          <Link
            to="/apps/orbit"
            className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-950 px-7 py-3.5 text-sm font-medium tracking-tight shadow-[0_14px_30px_-10px_rgba(20,30,24,0.45)] hover:shadow-[0_20px_38px_-10px_rgba(20,30,24,0.58)] hover:-translate-y-0.5 transition-all duration-300 shrink-0 w-full md:w-auto"
          >
            <span>Découvrir Orbit</span>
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
