import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileText,
  Film,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  Orbit,
  PenTool,
  PlayCircle,
  Search,
  Sparkles,
  Users,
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

const FEATURES = [
  {
    title: 'Gestion des classes',
    detail: 'Centralisez vos étudiants, vos groupes et vos enseignements.',
    icon: Users,
  },
  {
    title: 'Parcours pédagogiques',
    detail: 'Créez des cours, partagez des ressources et suivez les apprentissages.',
    icon: BookOpen,
  },
  {
    title: 'Projets & évaluations',
    detail: 'Organisez les travaux, collectez les rendus et évaluez les compétences.',
    icon: ClipboardCheck,
  },
]

const STORY_STEPS = [
  {
    step: 1,
    label: '1. Classes',
    caption: 'Tableau de bord enseignant — 3 promotions actives en Design & Création Numérique.',
  },
  {
    step: 2,
    label: '2. Cours & Groupes',
    caption: 'Ouverture de B3 Direction Créative : modules vidéo, ressources et groupes projets.',
  },
  {
    step: 3,
    label: '3. Projet',
    caption: 'Devoir « Projet — Campagne créative assistée par IA » et grille d’évaluation.',
  },
  {
    step: 4,
    label: '4. Outils studio',
    caption: 'Accès direct à GraphLabs, Forma, Motion, Campaign et Orbit depuis la consigne.',
  },
  {
    step: 5,
    label: '5. Rendus',
    caption: 'Aperçu du rendu étudiant, progression mise à jour et validation des compétences.',
  },
]

const CLASSES = [
  {
    id: 'b3',
    name: 'B3 — Direction Créative',
    students: 28,
    groups: 6,
    teacher: 'Claire Moreau',
    projects: 3,
    progress: 82,
    tag: 'Semestre 5',
    featured: true,
  },
  {
    id: 'b2',
    name: "B2 — Design d'Interfaces",
    students: 32,
    groups: 8,
    teacher: 'Julien Fabre',
    projects: 2,
    progress: 69,
    tag: 'Semestre 3',
    featured: false,
  },
  {
    id: 'm1',
    name: 'M1 — Motion & Storytelling',
    students: 24,
    groups: 6,
    teacher: 'Claire Moreau',
    projects: 4,
    progress: 91,
    tag: 'Mastère 1',
    featured: false,
  },
]

const COURSES = [
  {
    title: 'Direction Artistique & IA',
    modules: '6 modules · 4 vidéos · 2 ateliers',
    progress: 88,
    image: '/graphlab/abstract-orange.jpg',
    fallback: 'moodboard-blue.jpg',
    badge: 'Cours actif',
  },
  {
    title: 'Systèmes Visuels Multiformats',
    modules: '5 modules · 3 vidéos · 4 fiches',
    progress: 74,
    image: '/graphlab/moodboard-blue.jpg',
    fallback: 'art-3d-cubes.jpg',
    badge: 'Atelier',
  },
  {
    title: 'Récits Animés & Réseaux Sociaux',
    modules: '4 modules · 5 vidéos · 1 jury',
    progress: 62,
    image: '/graphlab/cyberpunk-city.jpg',
    fallback: 'abstract-orange.jpg',
    badge: 'Module 4',
  },
]

const STUDENT_GROUPS = [
  {
    name: 'Groupe A · Studio Sol',
    members: ['LM', 'KA', 'NT', 'DR'],
    project: 'Identité « Lumina »',
    status: 'En révision',
    progress: 78,
  },
  {
    name: 'Groupe B · Collectif Nova',
    members: ['EL', 'SR', 'MP', 'CV'],
    project: 'Campagne « Solis »',
    status: 'Rendu déposé',
    progress: 94,
  },
  {
    name: 'Groupe C · Atelier Nord',
    members: ['JB', 'AC', 'HL', 'PO'],
    project: 'Lancement « Kora »',
    status: 'En cours',
    progress: 64,
  },
]

const ECOSYSTEM_TOOLS = [
  {
    name: 'GraphLabs',
    role: 'Génération IA',
    accentBg: 'bg-[#F2EEFE] dark:bg-[#B9A7F7]/15',
    accentBorder: 'border-[#D8CCF8] dark:border-[#B9A7F7]/30',
    accentText: 'text-[#5941B8] dark:text-[#D5C9FF]',
    icon: Sparkles,
  },
  {
    name: 'Forma',
    role: 'Design collaboratif',
    accentBg: 'bg-[#EBF6FD] dark:bg-[#B2DBF5]/15',
    accentBorder: 'border-[#C5E4F7] dark:border-[#B2DBF5]/30',
    accentText: 'text-[#286A94] dark:text-[#B2DBF5]',
    icon: PenTool,
  },
  {
    name: 'Motion',
    role: 'Montage vidéo',
    accentBg: 'bg-[#FDF0F4] dark:bg-[#F5B7C7]/15',
    accentBorder: 'border-[#F7CFD9] dark:border-[#F5B7C7]/30',
    accentText: 'text-[#9C425E] dark:text-[#F5B7C7]',
    icon: Film,
  },
  {
    name: 'Campaign',
    role: 'Communication visuelle',
    accentBg: 'bg-[#FDF6E7] dark:bg-[#F5D99A]/15',
    accentBorder: 'border-[#F5E0B0] dark:border-[#F5D99A]/30',
    accentText: 'text-[#8E6418] dark:text-[#F5D99A]',
    icon: Megaphone,
  },
  {
    name: 'Orbit',
    role: 'Gestion de projets',
    accentBg: 'bg-[#EAF4EA] dark:bg-[#B9DFC5]/15',
    accentBorder: 'border-[#C5E4CE] dark:border-[#B9DFC5]/30',
    accentText: 'text-[#2C6846] dark:text-[#B9DFC5]',
    icon: Orbit,
  },
]

export function AulaSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const [scrollStep, setScrollStep] = useState<number>(1)
  const [manualStep, setManualStep] = useState<number | null>(null)
  const [classHighlighted, setClassHighlighted] = useState<boolean>(false)

  const activeStep = manualStep ?? scrollStep
  const currentStory = STORY_STEPS[Math.min(Math.max(activeStep, 1), 5) - 1]

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        setClassHighlighted(true)
        return
      }

      // 1. Entrance animations (matching GraphLabs rhythm, reversible on upward scroll)
      gsap.fromTo(
        '.aula-title',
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
        '.aula-copy',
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
        '.aula-feature-card',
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
        '.aula-window',
        { y: 45, opacity: 0, scale: 0.97 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.aula-window',
            start: 'top 78%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      // Extremely subtle parallax on notebook-inspired background pattern
      gsap.fromTo(
        '.aula-notebook-bg',
        { y: -20 },
        {
          y: 20,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 1.2,
          },
        },
      )

      // 5-Step scroll-driven sequence (From class to project, reversible on upward scroll)
      ScrollTrigger.create({
        trigger: '.aula-window',
        start: 'top 74%',
        end: 'bottom 22%',
        scrub: 0.45,
        onUpdate: (self) => {
          const p = self.progress
          setClassHighlighted(p >= 0.08)
          const next = p < 0.22 ? 1 : p < 0.42 ? 2 : p < 0.62 ? 3 : p < 0.8 ? 4 : 5
          setScrollStep((prev) => (prev === next ? prev : next))
        },
      })
    }, el)

    return () => ctx.revert()
  }, [])

  // Smooth stage micro-transitions on step switch
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) return

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.aula-stage-panel',
        { opacity: 0.45, y: 12 },
        { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' },
      )

      if (activeStep === 4) {
        gsap.fromTo(
          '.aula-tool-chip',
          { y: 14, opacity: 0, scale: 0.96 },
          { y: 0, opacity: 1, scale: 1, duration: 0.42, stagger: 0.07, ease: 'power3.out' },
        )
      }

      if (activeStep === 5) {
        gsap.fromTo(
          '.aula-progress-fill',
          { width: '68%' },
          { width: '94%', duration: 0.9, ease: 'power2.out' },
        )
      }
    }, el)

    return () => ctx.revert()
  }, [activeStep])

  const sidebarActiveNav =
    activeStep === 1
      ? 'dashboard'
      : activeStep === 2
        ? 'courses'
        : activeStep === 3 || activeStep === 4
          ? 'assignments'
          : 'evaluations'

  return (
    <section
      ref={sectionRef}
      id="app-aula"
      aria-labelledby="aula-heading"
      className="w-full relative z-20 py-24 md:py-32 px-4 md:px-8 overflow-hidden bg-[#FBFAF5] dark:bg-[#13120D]"
    >
      {/* Unique Notebook Lines, Delicate Margin & Educational Annotation Marks Pattern */}
      <div
        aria-hidden="true"
        className="aula-notebook-bg bg-aula-notebook pointer-events-none absolute -inset-y-14 inset-x-0 opacity-95"
      />

      {/* Soft Butter-Yellow Ambient Illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[16%] left-[8%] w-[560px] h-[560px] rounded-full blur-3xl bg-[#F5E5AD]/28 dark:bg-[#F5E5AD]/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[12%] right-[8%] w-[460px] h-[460px] rounded-full blur-3xl bg-[#FFF3CA]/60 dark:bg-[#F5E5AD]/8"
      />

      <div className="max-w-7xl mx-auto flex flex-col gap-12 relative z-10">
        {/* TOP AREA — Matching GraphLabs exact hierarchy & proportions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          {/* Left: Large Application Name + Headline + Concise Description */}
          <div className="aula-copy lg:col-span-6 flex flex-col items-start">
            <div className="overflow-hidden mb-3">
              <h2
                id="aula-heading"
                className="aula-title aula-title-shimmer text-5xl md:text-6xl xl:text-7xl font-semibold tracking-tighter leading-[1.02] inline-flex items-center gap-3.5"
              >
                <span>Aula</span>
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-3 rounded-full bg-[#F5E5AD] shadow-[0_0_20px_rgba(245,229,173,0.95)] animate-pulse"
                />
              </h2>
            </div>

            <p className="text-2xl md:text-3xl font-medium tracking-tight text-stone-800 dark:text-stone-200 leading-tight mb-4">
              Apprendre autrement.
            </p>

            <p className="text-base md:text-lg text-stone-600 dark:text-stone-400 font-light leading-relaxed max-w-xl">
              Organisez vos enseignements, accompagnez vos étudiants et transformez chaque projet en
              une expérience d&apos;apprentissage collaborative.
            </p>
          </div>

          {/* Right: Three Floating Feature Cards aligned horizontally */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {FEATURES.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.title}
                  className="aula-feature-card rounded-2xl bg-white/92 dark:bg-[#1B1912]/88 backdrop-blur-md border border-[#F5E5AD]/75 dark:border-[#F5E5AD]/22 p-4 flex flex-col gap-2.5 shadow-[0_14px_30px_-14px_rgba(62,50,18,0.12),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_14px_30px_-14px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.06)] hover:-translate-y-1 transition-transform duration-300"
                >
                  <div className="w-8 h-8 rounded-xl bg-[#FFF3CA] dark:bg-[#F5E5AD]/15 border border-[#F5E5AD]/80 dark:border-[#F5E5AD]/30 flex items-center justify-center text-[#7E6015] dark:text-[#F5E5AD]">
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

        {/* CENTER AREA — Modern Educational Management & Learning Interface */}
        <div className="aula-window rounded-[2rem] bg-white/95 dark:bg-[#161510]/95 backdrop-blur-xl border border-stone-200/90 dark:border-white/10 shadow-[0_32px_70px_-24px_rgba(48,38,14,0.16),0_12px_28px_-12px_rgba(48,38,14,0.07),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_32px_70px_-24px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.06)] overflow-hidden">
          {/* Application Window Top Bar */}
          <div className="px-4 md:px-6 py-3 border-b border-stone-200/80 dark:border-white/10 bg-[#FEFDF9] dark:bg-[#1B1913] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="hidden sm:flex items-center gap-1.5" aria-hidden="true">
                <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
              </div>

              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#FFF3CA] dark:bg-[#F5E5AD]/18 border border-[#F5E5AD]/80 dark:border-[#F5E5AD]/30 text-[#6F5310] dark:text-[#F5E5AD] text-xs font-semibold shrink-0">
                <GraduationCap size={13} />
                <span>Aula</span>
              </div>

              <div className="flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400 truncate">
                <span className="hidden md:inline">École Lumière</span>
                <ChevronRight size={13} className="hidden md:inline text-stone-300 dark:text-stone-600" />
                <span className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                  Design &amp; Création Numérique — Bachelor
                </span>
              </div>
            </div>

            {/* Search, Notifications & Teacher Profile */}
            <div className="flex items-center gap-2.5">
              <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-100/90 dark:bg-white/[0.06] border border-stone-200/70 dark:border-white/10 text-[11px] text-stone-400 w-52">
                <Search size={12} />
                <span className="truncate">Rechercher cours, étudiants...</span>
              </div>

              <div
                aria-label="Notifications pédagogiques"
                className="relative w-7 h-7 rounded-lg bg-white dark:bg-white/[0.06] border border-stone-200/80 dark:border-white/10 flex items-center justify-center text-stone-600 dark:text-stone-300"
              >
                <Bell size={13} />
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#C99C28] ring-2 ring-white dark:ring-[#1B1913]" />
              </div>

              <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-stone-200/80 dark:border-white/10">
                <div className="w-6 h-6 rounded-full bg-[#FFF3CA] text-[#6F5310] border border-[#F5E5AD] flex items-center justify-center text-[9px] font-bold">
                  CM
                </div>
                <span className="text-[11px] font-medium text-stone-700 dark:text-stone-200">
                  Claire Moreau
                </span>
              </div>
            </div>
          </div>

          {/* Interactive 5-Step Story Bar ("De la classe au projet") */}
          <div className="px-4 md:px-6 py-2.5 border-b border-stone-200/80 dark:border-white/10 bg-white dark:bg-[#161510] flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300 min-w-0">
              <span className="w-2 h-2 rounded-full bg-[#D9B44A] shrink-0" />
              <span className="font-medium truncate">{currentStory.caption}</span>
            </div>

            <div className="flex items-center gap-1 overflow-x-auto bg-stone-100/85 dark:bg-white/[0.05] p-1 rounded-xl border border-stone-200/70 dark:border-white/10 shrink-0">
              {STORY_STEPS.map((s) => {
                const isCurrent = activeStep === s.step
                return (
                  <button
                    key={s.step}
                    type="button"
                    onClick={() => {
                      setManualStep(s.step)
                      setClassHighlighted(true)
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-medium whitespace-nowrap transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-stone-900 text-white dark:bg-[#F5E5AD] dark:text-stone-950 shadow-xs'
                        : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
                    }`}
                  >
                    {s.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Workspace Body — Consistent Dimensions Across All 5 Steps */}
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[550px]">
            {/* Left Teacher Navigation Sidebar */}
            <aside className="hidden lg:flex lg:col-span-3 flex-col justify-between border-r border-stone-200/80 dark:border-white/10 bg-[#FCFBF7] dark:bg-[#13120D] p-4 gap-5">
              <div className="flex flex-col gap-4">
                {/* Establishment & Class Selector */}
                <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white dark:bg-white/[0.04] border border-[#F5E5AD]/70 dark:border-[#F5E5AD]/20 shadow-2xs">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8C6B18] dark:text-[#F5E5AD]">
                      Établissement
                    </div>
                    <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                      Bachelor Design Numérique
                    </div>
                  </div>
                  <ChevronDown size={13} className="text-stone-400 shrink-0" />
                </div>

                {/* Primary Sidebar Nav */}
                <nav aria-label="Navigation Aula" className="flex flex-col gap-1">
                  {[
                    {
                      id: 'dashboard',
                      label: 'Classes & promotions',
                      icon: LayoutDashboard,
                      badge: '3',
                      step: 1,
                    },
                    {
                      id: 'courses',
                      label: 'Parcours & cours',
                      icon: BookOpen,
                      badge: '12',
                      step: 2,
                    },
                    {
                      id: 'assignments',
                      label: 'Projets & devoirs',
                      icon: FileText,
                      badge: '4',
                      step: 3,
                    },
                    {
                      id: 'evaluations',
                      label: 'Rendus & évaluations',
                      icon: ClipboardCheck,
                      badge: '14/16',
                      step: 5,
                    },
                  ].map((item) => {
                    const NavIcon = item.icon
                    const isSelected = sidebarActiveNav === item.id
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setManualStep(item.step)
                          setClassHighlighted(true)
                        }}
                        className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#FFF3CA] dark:bg-[#F5E5AD]/18 text-[#5E450B] dark:text-[#FFF3CA] font-semibold'
                            : 'text-stone-600 dark:text-stone-400 hover:bg-stone-100/80 dark:hover:bg-white/[0.05]'
                        }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <NavIcon size={13} />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                            isSelected
                              ? 'bg-white/90 dark:bg-black/25 text-[#6F5310] dark:text-[#F5E5AD]'
                              : 'bg-stone-100 dark:bg-white/10 text-stone-500 dark:text-stone-400'
                          }`}
                        >
                          {item.badge}
                        </span>
                      </button>
                    )
                  })}
                </nav>

                {/* Recent Activity */}
                <div className="rounded-xl p-3 bg-white dark:bg-white/[0.04] border border-stone-200/75 dark:border-white/10 flex flex-col gap-2">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                    Activité récente
                  </div>
                  <div className="text-[11px] text-stone-700 dark:text-stone-300 leading-snug">
                    <span className="font-semibold text-stone-900 dark:text-stone-100">
                      Collectif Nova
                    </span>{' '}
                    a déposé son rendu final « Solis ».
                  </div>
                  <div className="text-[10px] text-stone-400 flex items-center gap-1">
                    <Clock size={10} />
                    <span>Il y a 6 min · B3 Direction Créative</span>
                  </div>
                </div>
              </div>

              {/* Teacher Profile Card */}
              <div className="rounded-xl p-2.5 bg-[#FFF9E4] dark:bg-[#F5E5AD]/10 border border-[#F5E5AD]/70 dark:border-[#F5E5AD]/20 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-white dark:bg-[#232016] border border-[#F5E5AD] flex items-center justify-center text-[10px] font-bold text-[#6F5310] dark:text-[#F5E5AD] shrink-0">
                  CM
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 truncate">
                    Claire Moreau
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-stone-400 truncate">
                    Enseignante · Direction artistique
                  </div>
                </div>
              </div>
            </aside>

            {/* Right Main Educational Stage */}
            <div className="lg:col-span-9 p-4 md:p-5 bg-white dark:bg-[#161510] flex flex-col">
              <div className="aula-stage-panel flex-1 flex flex-col gap-4">
                {/* STEP 1 — CLASS DASHBOARD */}
                {activeStep === 1 && (
                  <>
                    {/* Summary KPI Row */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: 'Étudiants suivis', value: '84', sub: '3 promotions actives' },
                        { label: 'Modules publiés', value: '15', sub: 'Vidéos & ateliers' },
                        { label: 'Rendus reçus', value: '14 / 16', sub: 'Campagne IA B3' },
                        { label: 'Progression moy.', value: '81 %', sub: '+6 % ce mois' },
                      ].map((stat) => (
                        <div
                          key={stat.label}
                          className="rounded-2xl p-3 bg-[#FCFBF7] dark:bg-white/[0.03] border border-stone-200/75 dark:border-white/10"
                        >
                          <div className="text-[10px] text-stone-500 dark:text-stone-400">
                            {stat.label}
                          </div>
                          <div className="text-lg font-semibold text-stone-900 dark:text-stone-50 my-0.5">
                            {stat.value}
                          </div>
                          <div className="text-[10px] font-medium text-[#8C6B18] dark:text-[#F5E5AD]">
                            {stat.sub}
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Active Class Cards */}
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                          Classes actives — Bachelor &amp; Mastère
                        </h3>
                        <span className="text-[11px] text-[#8C6B18] dark:text-[#F5E5AD] font-medium">
                          Année 2025–2026
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                        {CLASSES.map((cls) => {
                          const isHighlighted = cls.featured && classHighlighted
                          return (
                            <div
                              key={cls.id}
                              className={`rounded-2xl p-4 border transition-all duration-500 flex flex-col gap-3 ${
                                isHighlighted
                                  ? 'bg-[#FFFDF5] dark:bg-[#211E13] border-[#E4C96C] dark:border-[#F5E5AD] ring-2 ring-[#F5E5AD]/50 shadow-[0_14px_30px_-14px_rgba(142,107,24,0.28)]'
                                  : 'bg-white dark:bg-[#1A1914] border-stone-200/80 dark:border-white/10 shadow-2xs'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-md ${
                                    isHighlighted
                                      ? 'bg-[#FFF3CA] text-[#6F5310] dark:bg-[#F5E5AD]/20 dark:text-[#F5E5AD]'
                                      : 'bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300'
                                  }`}
                                >
                                  {cls.tag}
                                </span>
                                <span className="text-[10px] text-stone-400">
                                  {cls.projects} projets
                                </span>
                              </div>

                              <div>
                                <div className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                                  {cls.name}
                                </div>
                                <div className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                                  {cls.students} étudiants · {cls.groups} groupes
                                </div>
                              </div>

                              <div className="flex flex-col gap-1">
                                <div className="flex justify-between text-[10px] text-stone-500 dark:text-stone-400">
                                  <span>Progression</span>
                                  <span className="font-semibold text-stone-800 dark:text-stone-200">
                                    {cls.progress} %
                                  </span>
                                </div>
                                <div className="w-full h-1.5 rounded-full bg-stone-100 dark:bg-white/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#DFBE56] dark:bg-[#F5E5AD]"
                                    style={{ width: `${cls.progress}%` }}
                                  />
                                </div>
                              </div>

                              <div className="pt-2 border-t border-stone-100 dark:border-white/10 flex items-center justify-between text-[10px] text-stone-500 dark:text-stone-400">
                                <span>{cls.teacher}</span>
                                {isHighlighted && (
                                  <span className="font-semibold text-[#7A5B10] dark:text-[#F5E5AD]">
                                    Sélectionnée →
                                  </span>
                                )}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>

                    {/* Upcoming Assignment Strip */}
                    <div className="mt-auto rounded-2xl p-3.5 bg-[#FFFDF5] dark:bg-white/[0.03] border border-[#F5E5AD]/75 dark:border-[#F5E5AD]/20 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-[#FFF3CA] dark:bg-[#F5E5AD]/15 flex items-center justify-center text-[#7A5B10] dark:text-[#F5E5AD]">
                          <Calendar size={16} />
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                            Prochaine échéance : Projet — Campagne créative assistée par IA
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-stone-400">
                            B3 Direction Créative · 18 décembre · 14 rendus sur 16 déjà déposés
                          </div>
                        </div>
                      </div>
                      <span className="text-[10px] font-semibold px-2.5 py-1 rounded-lg bg-[#FFF3CA] dark:bg-[#F5E5AD]/20 text-[#6F5310] dark:text-[#F5E5AD]">
                        Ouvrir la classe
                      </span>
                    </div>
                  </>
                )}

                {/* STEP 2 — CLASS SELECTION: LEARNING HUB & STUDENT GROUPS */}
                {activeStep === 2 && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-stone-100 dark:border-white/10">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C6B18] dark:text-[#F5E5AD]">
                          Classe ouverte · Semestre 5
                        </span>
                        <h3 className="text-base font-semibold text-stone-900 dark:text-stone-50">
                          B3 — Direction Créative · Parcours &amp; Groupes
                        </h3>
                      </div>
                      <span className="text-[11px] px-2.5 py-1 rounded-lg bg-[#FFF3CA] dark:bg-[#F5E5AD]/18 text-[#6F5310] dark:text-[#F5E5AD] font-medium">
                        28 étudiants · 6 groupes
                      </span>
                    </div>

                    {/* Learning Hub Course Library */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                      {COURSES.map((course) => (
                        <div
                          key={course.title}
                          className="rounded-2xl overflow-hidden bg-white dark:bg-[#1B1A14] border border-stone-200/80 dark:border-white/10 shadow-2xs flex flex-col"
                        >
                          <div className="h-24 relative overflow-hidden bg-stone-100 dark:bg-stone-900">
                            <img
                              src={course.image}
                              onError={fallbackImage(course.fallback)}
                              alt={course.title}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-transparent" />
                            <span className="absolute top-2 left-2 text-[9px] font-semibold px-2 py-0.5 rounded-md bg-white/90 text-stone-800">
                              {course.badge}
                            </span>
                            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 text-[9px] text-white font-medium">
                              <PlayCircle size={11} />
                              <span>Leçons vidéo</span>
                            </span>
                          </div>
                          <div className="p-3 flex flex-col gap-2 flex-1">
                            <div className="text-xs font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                              {course.title}
                            </div>
                            <div className="text-[10px] text-stone-500 dark:text-stone-400">
                              {course.modules}
                            </div>
                            <div className="mt-auto pt-1 flex items-center gap-2">
                              <div className="flex-1 h-1.5 rounded-full bg-stone-100 dark:bg-white/10 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#DFBE56] dark:bg-[#F5E5AD]"
                                  style={{ width: `${course.progress}%` }}
                                />
                              </div>
                              <span className="text-[10px] font-mono text-stone-600 dark:text-stone-300">
                                {course.progress}%
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Collaborative Student Groups */}
                    <div className="mt-auto">
                      <div className="text-[11px] font-semibold text-stone-700 dark:text-stone-300 mb-2">
                        Groupes collaboratifs sur le projet en cours
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {STUDENT_GROUPS.map((grp) => (
                          <div
                            key={grp.name}
                            className="rounded-xl p-3 bg-[#FCFBF7] dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 flex flex-col gap-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                                {grp.name}
                              </span>
                              <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-[#FFF3CA] dark:bg-[#F5E5AD]/20 text-[#6F5310] dark:text-[#F5E5AD]">
                                {grp.status}
                              </span>
                            </div>
                            <div className="text-[10px] text-stone-500 dark:text-stone-400">
                              {grp.project}
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              <div className="flex -space-x-1.5">
                                {grp.members.map((m) => (
                                  <span
                                    key={m}
                                    className="w-5 h-5 rounded-full bg-white dark:bg-[#26241B] border border-stone-200 dark:border-white/15 flex items-center justify-center text-[8px] font-bold text-stone-700 dark:text-stone-200"
                                  >
                                    {m}
                                  </span>
                                ))}
                              </div>
                              <span className="text-[10px] font-semibold text-stone-700 dark:text-stone-300">
                                {grp.progress} %
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* STEPS 3 & 4 — ASSIGNMENT + CONNECTED EPITAPH TOOLS */}
                {(activeStep === 3 || activeStep === 4) && (
                  <>
                    {/* Assignment Header Card */}
                    <div className="rounded-2xl p-4 bg-[#FFFDF5] dark:bg-[#1E1C13] border border-[#F5E5AD]/85 dark:border-[#F5E5AD]/25 flex flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-0.5 rounded-md bg-[#FFF3CA] dark:bg-[#F5E5AD]/20 text-[#6F5310] dark:text-[#F5E5AD]">
                          <FolderOpen size={11} />
                          <span>Devoir collectif · B3 Direction Créative</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-600 dark:text-stone-300">
                          <Clock size={12} className="text-[#A8821D] dark:text-[#F5E5AD]" />
                          <span>Échéance : 18 décembre · 23h59</span>
                        </span>
                      </div>

                      <div>
                        <h3 className="text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                          Projet — Campagne créative assistée par IA
                        </h3>
                        <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed mt-1">
                          Concevez en équipe une campagne de lancement complète pour une marque
                          fictive : direction visuelle générative, système d&apos;identité, teaser
                          vertical 15 secondes et déclinaisons publicitaires prêtes à diffuser.
                        </p>
                      </div>
                    </div>

                    {/* Deliverables & Evaluation Criteria */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
                      <div className="md:col-span-7 rounded-2xl p-3.5 bg-white dark:bg-[#1B1A14] border border-stone-200/80 dark:border-white/10 flex flex-col gap-2">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                          Livrables attendus · 6 groupes assignés
                        </div>
                        {[
                          { label: 'Série de visuels clés 4K & planche de style', done: true },
                          { label: 'Charte interactive et maquettes web/mobile', done: true },
                          { label: 'Teaser social 9:16 avec sous-titres synchronisés', done: true },
                          { label: 'Kit campagne multiformat & dossier de présentation', done: false },
                        ].map((deliv) => (
                          <div
                            key={deliv.label}
                            className="flex items-center gap-2 text-[11px] text-stone-700 dark:text-stone-200"
                          >
                            <CheckCircle2
                              size={13}
                              className={
                                deliv.done
                                  ? 'text-[#B89024] dark:text-[#F5E5AD] shrink-0'
                                  : 'text-stone-300 dark:text-stone-600 shrink-0'
                              }
                            />
                            <span>{deliv.label}</span>
                          </div>
                        ))}
                      </div>

                      <div className="md:col-span-5 rounded-2xl p-3.5 bg-[#FCFBF7] dark:bg-white/[0.03] border border-stone-200/80 dark:border-white/10 flex flex-col gap-2">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                          Critères d&apos;évaluation
                        </div>
                        {[
                          { name: 'Direction artistique & concept', pts: '/ 8 pts' },
                          { name: 'Cohérence multiformat', pts: '/ 6 pts' },
                          { name: 'Méthode & collaboration', pts: '/ 6 pts' },
                        ].map((c) => (
                          <div
                            key={c.name}
                            className="flex items-center justify-between text-[11px] py-1 border-b last:border-0 border-stone-200/60 dark:border-white/[0.07]"
                          >
                            <span className="text-stone-600 dark:text-stone-300">{c.name}</span>
                            <span className="font-mono font-semibold text-stone-800 dark:text-stone-100">
                              {c.pts}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Step 4 Highlight: Connected Epitaph Studios Applications */}
                    <div
                      className={`mt-auto rounded-2xl p-3.5 border transition-all duration-500 ${
                        activeStep === 4
                          ? 'bg-[#FFFDF4] dark:bg-[#221F14] border-[#E4C96C] dark:border-[#F5E5AD] ring-2 ring-[#F5E5AD]/45 shadow-[0_14px_28px_-14px_rgba(142,107,24,0.28)]'
                          : 'bg-[#FCFBF7] dark:bg-white/[0.03] border-stone-200/75 dark:border-white/10 opacity-80'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <div className="text-[11px] font-semibold text-stone-900 dark:text-stone-100">
                          Outils EPITAPH STUDIOS reliés à ce devoir
                        </div>
                        <span className="text-[10px] text-[#7E6015] dark:text-[#F5E5AD] font-medium">
                          Accès direct pour les étudiants
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                        {ECOSYSTEM_TOOLS.map((tool) => {
                          const ToolIcon = tool.icon
                          return (
                            <div
                              key={tool.name}
                              className={`aula-tool-chip rounded-xl p-2.5 border ${tool.accentBg} ${tool.accentBorder} flex flex-col gap-1`}
                            >
                              <div className={`flex items-center gap-1.5 text-xs font-semibold ${tool.accentText}`}>
                                <ToolIcon size={13} />
                                <span>{tool.name}</span>
                              </div>
                              <div className="text-[10px] text-stone-600 dark:text-stone-300 leading-tight">
                                {tool.role}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </>
                )}

                {/* STEP 5 — STUDENT PROGRESS & SUBMISSION PREVIEW */}
                {activeStep === 5 && (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8C6B18] dark:text-[#F5E5AD]">
                          Suivi des rendus · Projet Campagne IA
                        </span>
                        <h3 className="text-base font-semibold text-stone-900 dark:text-stone-50">
                          Rendu déposé — Groupe B · Collectif Nova
                        </h3>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1 rounded-full bg-[#FFF3CA] dark:bg-[#F5E5AD]/20 text-[#6F5310] dark:text-[#F5E5AD] border border-[#F5E5AD]/80 dark:border-[#F5E5AD]/30">
                        <CheckCircle2 size={13} />
                        <span>Rendu complet · Prêt à évaluer</span>
                      </span>
                    </div>

                    {/* Submission Preview Card */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 flex-1">
                      <div className="md:col-span-7 rounded-2xl overflow-hidden bg-[#FCFBF7] dark:bg-[#1B1A14] border border-stone-200/80 dark:border-white/10 flex flex-col">
                        <div className="h-40 relative overflow-hidden bg-stone-100 dark:bg-stone-900">
                          <img
                            src="/graphlab/abstract-orange.jpg"
                            onError={fallbackImage('moodboard-blue.jpg')}
                            alt="Aperçu du rendu étudiant — Campagne Solis"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
                          <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between text-white">
                            <div>
                              <div className="text-[10px] uppercase tracking-wider opacity-85">
                                Campagne « Solis »
                              </div>
                              <div className="text-sm font-semibold">
                                Identité, Teaser 9:16 &amp; 6 formats publicitaires
                              </div>
                            </div>
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-white/20 backdrop-blur-sm">
                              4 fichiers liés
                            </span>
                          </div>
                        </div>

                        <div className="p-3.5 flex flex-wrap gap-1.5 mt-auto">
                          {[
                            'GraphLabs · Visuels 4K',
                            'Forma · Charte & Slides',
                            'Motion · Teaser 15 s',
                            'Campaign · Pack Social',
                          ].map((badge) => (
                            <span
                              key={badge}
                              className="text-[10px] font-medium px-2 py-1 rounded-lg bg-white dark:bg-white/[0.06] border border-stone-200/80 dark:border-white/10 text-stone-700 dark:text-stone-300"
                            >
                              {badge}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Evaluation & Promotion Progress */}
                      <div className="md:col-span-5 rounded-2xl p-4 bg-[#FFFDF5] dark:bg-[#1E1C13] border border-[#F5E5AD]/80 dark:border-[#F5E5AD]/25 flex flex-col justify-between gap-4">
                        <div className="flex flex-col gap-3">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                              Avancement du groupe
                            </span>
                            <span className="text-sm font-semibold font-mono text-[#7A5B10] dark:text-[#F5E5AD]">
                              94 %
                            </span>
                          </div>
                          <div className="w-full h-2.5 rounded-full bg-stone-100 dark:bg-white/10 overflow-hidden">
                            <div
                              className="aula-progress-fill h-full rounded-full bg-[#DFBE56] dark:bg-[#F5E5AD]"
                              style={{ width: '94%' }}
                            />
                          </div>

                          <div className="flex flex-col gap-2 pt-1">
                            {[
                              { skill: 'Direction artistique', level: 'Maîtrisé' },
                              { skill: 'Déclinaison multiformat', level: 'Maîtrisé' },
                              { skill: 'Collaboration studio', level: 'Validé' },
                            ].map((s) => (
                              <div
                                key={s.skill}
                                className="flex items-center justify-between text-[11px] px-2.5 py-1.5 rounded-lg bg-white dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10"
                              >
                                <span className="text-stone-700 dark:text-stone-200">{s.skill}</span>
                                <span className="text-[10px] font-semibold text-[#7A5B10] dark:text-[#F5E5AD]">
                                  {s.level}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="rounded-xl p-3 bg-white dark:bg-white/[0.05] border border-[#F5E5AD]/70 dark:border-[#F5E5AD]/25 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Award size={16} className="text-[#B89024] dark:text-[#F5E5AD]" />
                            <div>
                              <div className="text-[10px] text-stone-400">Évaluation conseillée</div>
                              <div className="text-xs font-semibold text-stone-900 dark:text-stone-100">
                                18 / 20 · Mention Très Bien
                              </div>
                            </div>
                          </div>
                          <span className="text-[10px] font-semibold px-2 py-1 rounded-lg bg-stone-900 dark:bg-[#F5E5AD] text-white dark:text-stone-950">
                            Publier
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM AREA — Full-width Horizontal CTA Banner (Exact GraphLabs structure) */}
        <div className="rounded-[2rem] bg-[#FFF3CA]/72 dark:bg-[#1E1B12]/90 backdrop-blur-md border border-[#F5E5AD]/85 dark:border-[#F5E5AD]/25 px-6 py-6 md:px-10 md:py-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[0_20px_50px_-24px_rgba(92,70,18,0.16),inset_0_1px_0_rgba(255,255,255,0.88)] dark:shadow-[0_20px_50px_-24px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.06)]">
          <div className="flex items-center gap-4 md:gap-5">
            <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#262216] border border-[#F5E5AD]/90 dark:border-[#F5E5AD]/35 flex items-center justify-center text-[#7E6015] dark:text-[#F5E5AD] shadow-[0_10px_24px_-12px_rgba(126,96,21,0.3),inset_0_1px_0_rgba(255,255,255,0.95)] shrink-0">
              <GraduationCap size={26} />
            </div>
            <div>
              <h3 className="text-lg md:text-xl font-semibold tracking-tight text-stone-900 dark:text-stone-50 leading-snug">
                Prêt à réinventer l&apos;apprentissage ?
              </h3>
              <p className="text-sm text-stone-600 dark:text-stone-400 font-light mt-0.5">
                Organisez vos cours, accompagnez vos étudiants et développez vos projets avec Aula.
              </p>
            </div>
          </div>

          <Link
            to="/apps/aula"
            className="group inline-flex items-center justify-center gap-2.5 rounded-full bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-950 px-7 py-3.5 text-sm font-medium tracking-tight shadow-[0_14px_30px_-10px_rgba(32,26,12,0.45)] hover:shadow-[0_20px_38px_-10px_rgba(32,26,12,0.58)] hover:-translate-y-0.5 transition-all duration-300 shrink-0 w-full md:w-auto"
          >
            <span>Découvrir Aula</span>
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
