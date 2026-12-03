import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  ArrowRight,
  ArrowUp,
  Layers,
  Moon,
  MousePointer2,
  PenTool,
  Settings,
  SlidersVertical,
  Sun,
} from 'lucide-react'
import type { WaitlistAudience } from '../api/client'
import { AuthModal } from '../components/AuthModal'
import { WaitlistModal } from '../components/WaitlistModal'
import { AulaSection } from '../components/landing/AulaSection'
import { CampaignSection } from '../components/landing/CampaignSection'
import { CollectiveSection } from '../components/landing/CollectiveSection'
import { FormaSection } from '../components/landing/FormaSection'
import { GraphLabsSection } from '../components/landing/GraphLabsSection'
import { HeroAsciiMatrix } from '../components/landing/HeroAsciiMatrix'
import { LandingEndingSections } from '../components/landing/LandingEndingSections'
import { LayerSection } from '../components/landing/LayerSection'
import { MotionSection } from '../components/landing/MotionSection'
import { OrbitSection } from '../components/landing/OrbitSection'
import {
  HERO_ECOSYSTEM_APPS,
  HeroEcosystemScreens,
} from '../components/landing/HeroEcosystemScreens'
import { useAuth } from '../context/AuthContext'

gsap.registerPlugin(ScrollTrigger)

const THEME_STORAGE_KEY = 'epitaph.landing.theme'
type LandingTheme = 'light' | 'dark'

function readInitialTheme(): LandingTheme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    // Ignore storage access errors
  }
  return 'light'
}

type HeroTool = 'select' | 'layers' | 'pen' | 'sliders'

const HERO_TOOL_LABELS: Record<HeroTool, string> = {
  select: 'Génération du contexte...',
  layers: 'Composition des calques...',
  pen: 'Tracé vectoriel actif...',
  sliders: 'Ajustement des paramètres...',
}

const DETAIL_LABELS = ['Bas', 'Moyen', 'Élevé'] as const

interface AppTransitionBandProps {
  ariaLabel: string
  title: string
  description: string
  bgFromLight: string
  bgToLight: string
  bgFromDark: string
  bgToDark: string
  accentFrom: string
  accentTo: string
  patternFrom: string
  patternTo: string
}

function AppTransitionBand({
  ariaLabel,
  title,
  description,
  bgFromLight,
  bgToLight,
  bgFromDark,
  bgToDark,
  accentFrom,
  accentTo,
  patternFrom,
  patternTo,
}: AppTransitionBandProps) {
  const vars = {
    '--tr-bg-from': bgFromLight,
    '--tr-bg-to': bgToLight,
    '--tr-bg-from-dark': bgFromDark,
    '--tr-bg-to-dark': bgToDark,
    '--tr-accent-from': accentFrom,
    '--tr-accent-to': accentTo,
  } as CSSProperties

  return (
    <section
      aria-label={ariaLabel}
      style={vars}
      className="app-transition-band w-full relative z-20 py-14 md:py-16 px-4 md:px-8 overflow-hidden"
    >
      {/* Adjacent patterns crossfading smoothly from top section into bottom section */}
      <div
        aria-hidden="true"
        className={`${patternFrom} app-transition-pattern-from pointer-events-none absolute inset-0 opacity-80 dark:opacity-70`}
      />
      <div
        aria-hidden="true"
        className={`${patternTo} app-transition-pattern-to pointer-events-none absolute inset-0 opacity-80 dark:opacity-70`}
      />

      {/* Soft organic chromatic wash blending over the crossfading patterns */}
      <div aria-hidden="true" className="app-transition-wash pointer-events-none absolute inset-0" />

      <div className="relative z-10 max-w-3xl mx-auto text-center scroll-anim">
        <div
          aria-hidden="true"
          className="w-24 h-px mx-auto mb-6 opacity-75"
          style={{
            background: `linear-gradient(90deg, transparent, ${accentFrom}, transparent)`,
          }}
        />
        <h3 className="text-2xl md:text-3xl font-medium tracking-tight text-stone-900 dark:text-stone-50 leading-snug mb-3">
          {title}
        </h3>
        <p className="text-sm md:text-base text-stone-600 dark:text-stone-400 font-light leading-relaxed max-w-2xl mx-auto">
          {description}
        </p>
        <div
          aria-hidden="true"
          className="w-24 h-px mx-auto mt-6 opacity-75"
          style={{
            background: `linear-gradient(90deg, transparent, ${accentTo}, transparent)`,
          }}
        />
      </div>
    </section>
  )
}

export function LandingPage() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const rootRef = useRef<HTMLDivElement>(null)

  // Theme state (light / dark)
  const [theme, setTheme] = useState<LandingTheme>(readInitialTheme)

  // Interactive hero 3D workspace & 8-screen ecosystem state
  const [activeTool, setActiveTool] = useState<HeroTool>('select')
  const [variance, setVariance] = useState<number>(0.75)
  const [detailLevel, setDetailLevel] = useState<number>(2)
  const [enhanceReality, setEnhanceReality] = useState<boolean>(true)
  const [heroPrompt, setHeroPrompt] = useState<string>('')
  const [heroAppIndex, setHeroAppIndex] = useState<number>(0)
  const manualOverrideRef = useRef<{ active: boolean; scrollProgress: number }>({
    active: false,
    scrollProgress: 0,
  })
  const lastScrollProgressRef = useRef<number>(0)

  // Modals state
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login')
  const [waitlistOpen, setWaitlistOpen] = useState(false)
  const [waitlistAudience, setWaitlistAudience] = useState<WaitlistAudience>('creator')

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // Ignore storage access errors
    }
  }, [theme])

  function toggleTheme() {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }

  function handleSelectHeroApp(index: number) {
    manualOverrideRef.current = {
      active: true,
      scrollProgress: lastScrollProgressRef.current,
    }
    setHeroAppIndex(index)
  }

  useEffect(() => {
    document.title = 'EPITAPH — Create. Learn. Experiment.'
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [])

  useEffect(() => {
    const container = rootRef.current
    if (!container) return

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const cleanups: Array<() => void> = []

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        gsap.set('.workspace-3d', {
          rotateX: 0,
          rotateZ: 0,
          rotateY: 0,
          scale: 0.92,
          y: '34vh',
          opacity: 1,
        })
        gsap.set('.floating-element', { y: 0, opacity: 1 })
        return
      }

      // Magnetic buttons
      const magneticBtns = container.querySelectorAll<HTMLElement>('.magnetic-btn')
      magneticBtns.forEach((btn) => {
        const handleMove = (e: MouseEvent) => {
          const rect = btn.getBoundingClientRect()
          const x = e.clientX - rect.left - rect.width / 2
          const y = e.clientY - rect.top - rect.height / 2
          gsap.to(btn, { x: x * 0.2, y: y * 0.2, duration: 0.6, ease: 'power3.out' })
        }
        const handleLeave = () => {
          gsap.to(btn, { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1, 0.3)' })
        }
        btn.addEventListener('mousemove', handleMove)
        btn.addEventListener('mouseleave', handleLeave)
        cleanups.push(() => {
          btn.removeEventListener('mousemove', handleMove)
          btn.removeEventListener('mouseleave', handleLeave)
        })
      })

      // Initial Load Animation — Front-facing at the bottom of the hero section
      gsap.set('.workspace-3d', {
        rotateX: 0,
        rotateY: 0,
        rotateZ: 0,
        scale: 0.92,
        y: '48vh',
        opacity: 0,
      })
      gsap.set('.panel-left', { x: 30, opacity: 0 })
      gsap.set('.panel-right', { x: -30, opacity: 0 })
      gsap.set('.panel-bottom', { y: 30, opacity: 0 })

      const initTl = gsap.timeline()
      initTl
        .fromTo(
          '.hero-title-line',
          { y: 100, opacity: 0, rotateZ: 2 },
          { y: 0, opacity: 1, rotateZ: 0, duration: 1.15, stagger: 0.14, ease: 'power4.out', delay: 0.15 },
        )
        .fromTo(
          '.hero-subtitle',
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.95, ease: 'power3.out' },
          '-=0.75',
        )
        .fromTo(
          '.hero-buttons',
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.95, ease: 'power3.out' },
          '-=0.75',
        )
        .to(
          '.workspace-3d',
          { y: '38vh', opacity: 1, duration: 1.25, ease: 'power3.out' },
          '-=0.85',
        )

      // Scroll Sequence Animation — Rises straight up from bottom to center, then animates all 8 apps
      const scrollTl = gsap.timeline({
        scrollTrigger: {
          trigger: '#scroll-sequence',
          start: 'top top',
          end: 'bottom bottom',
          scrub: 1.2,
          onUpdate: (self) => {
            const p = self.progress
            lastScrollProgressRef.current = p

            if (manualOverrideRef.current.active) {
              if (Math.abs(p - manualOverrideRef.current.scrollProgress) < 0.025) {
                return
              }
              manualOverrideRef.current.active = false
            }

            // Keep GraphLabs while rising [0 .. 0.16], then cycle cleanly across all 8 apps [0.16 .. 0.94]
            const normalized = Math.min(Math.max((p - 0.16) / 0.78, 0), 0.9999)
            const nextIndex = Math.floor(normalized * HERO_ECOSYSTEM_APPS.length)
            setHeroAppIndex((prev) => (prev === nextIndex ? prev : nextIndex))
          },
        },
      })

      scrollTl
        .to('#hero-content', { y: -120, opacity: 0, duration: 1, ease: 'power2.inOut' }, 0)
        .to(
          '.workspace-3d',
          { y: '0vh', scale: 1, rotateX: 0, rotateY: 0, rotateZ: 0, duration: 1.4, ease: 'power3.out' },
          0,
        )
        .to('.panel-left', { x: -42, y: -16, opacity: 1, duration: 1.2, ease: 'power2.out' }, 0.7)
        .to('.panel-right', { x: 42, y: 12, opacity: 1, duration: 1.2, ease: 'power2.out' }, 0.7)
        .to('.panel-bottom', { y: 18, opacity: 1, duration: 1.2, ease: 'power2.out' }, 0.7)
        .fromTo(
          '.hero-sat-left',
          { x: 50, y: 40, opacity: 0, scale: 0.88 },
          { x: -115, y: -18, opacity: 0.94, scale: 1, duration: 1.3, ease: 'power2.out' },
          1.2,
        )
        .fromTo(
          '.hero-sat-right',
          { x: -50, y: 45, opacity: 0, scale: 0.88 },
          { x: 120, y: 8, opacity: 0.94, scale: 1, duration: 1.3, ease: 'power2.out' },
          1.35,
        )
        .to('.hero-sat-left', { y: -48, rotateZ: -3, duration: 2.4, ease: 'none' }, 2.5)
        .to('.hero-sat-right', { y: -26, rotateZ: 3, duration: 2.4, ease: 'none' }, 2.5)
        .to('.workspace-3d', { scale: 1.06, duration: 1.4, ease: 'power2.inOut' }, 4.5)
        .to(
          '.canvas-main',
          { boxShadow: '0 30px 60px -12px rgba(0,0,0,0.18)', duration: 1.4 },
          4.5,
        )
        .to('.floating-element', { opacity: 0.4, duration: 0.9 }, 5.0)

      // GraphLabs dedicated product showcase animations
      gsap.fromTo(
        '.graphlabs-title',
        { y: 72, opacity: 0, filter: 'blur(8px)' },
        {
          y: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: 1.05,
          ease: 'power4.out',
          scrollTrigger: { trigger: '#app-graphlabs', start: 'top 80%' },
        },
      )
      gsap.fromTo(
        '.graphlabs-copy',
        { y: 40, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1,
          stagger: 0.12,
          ease: 'power3.out',
          scrollTrigger: { trigger: '#app-graphlabs', start: 'top 78%' },
        },
      )
      gsap.fromTo(
        '.graphlabs-canvas',
        { y: 55, opacity: 0, scale: 0.97 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 1.05,
          ease: 'power3.out',
          scrollTrigger: { trigger: '#app-graphlabs', start: 'top 76%' },
        },
      )
      const graphlabsNodes = container.querySelectorAll<HTMLElement>('.graphlabs-node')
      if (graphlabsNodes.length) {
        gsap.fromTo(
          graphlabsNodes,
          { y: 24, opacity: 0, scale: 0.97 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 0.75,
            stagger: 0.1,
            ease: 'power3.out',
            scrollTrigger: { trigger: '.graphlabs-canvas', start: 'top 75%' },
          },
        )
      }

      // Layer dedicated product showcase micro-animations (all smooth & reversible)
      gsap.fromTo(
        '.layer-title',
        { y: 72, opacity: 0, filter: 'blur(8px)' },
        {
          y: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: 1.05,
          ease: 'power4.out',
          scrollTrigger: {
            trigger: '#app-layer',
            start: 'top 80%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      const layerCopyItems = container.querySelectorAll<HTMLElement>('.layer-copy-item')
      if (layerCopyItems.length) {
        gsap.fromTo(
          layerCopyItems,
          { y: 36, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.9,
            stagger: 0.09,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: '#app-layer',
              start: 'top 80%',
              toggleActions: 'play none none reverse',
            },
          },
        )
      }

      const layerPanels = container.querySelectorAll<HTMLElement>('.layer-panel-in')
      if (layerPanels.length) {
        gsap.fromTo(
          layerPanels,
          { y: 30, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.85,
            stagger: 0.08,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: '.layer-window',
              start: 'top 80%',
              toggleActions: 'play none none reverse',
            },
          },
        )
      }

      // Subtle 3D layer separation then reunion + soft Before/After reveal on scroll
      const layerStack = container.querySelector<HTMLElement>('.layer-stack-3d')
      if (layerStack) {
        const layerDepthTl = gsap.timeline({
          scrollTrigger: {
            trigger: '#app-layer',
            start: 'top 75%',
            end: 'bottom 25%',
            scrub: 1.1,
          },
        })

        // Separate visible layers subtly in 3D depth, then bring them gently back together
        layerDepthTl
          .to(
            '.layer-stack-3d',
            { rotateY: -10, rotateX: 5, scale: 0.96, duration: 1, ease: 'power2.inOut' },
            0,
          )
          .to(
            '.layer-plane-mask',
            { x: 14, y: -14, z: 32, duration: 1, ease: 'power2.inOut' },
            0,
          )
          .to(
            '.layer-plane-fx',
            { x: 24, y: -24, z: 62, duration: 1, ease: 'power2.inOut' },
            0,
          )
          .to(
            '.layer-stack-3d',
            { rotateY: 0, rotateX: 0, scale: 1, duration: 1, ease: 'power2.inOut' },
            1.1,
          )
          .to(
            '.layer-plane-mask',
            { x: 0, y: 0, z: 0, duration: 1, ease: 'power2.inOut' },
            1.1,
          )
          .to(
            '.layer-plane-fx',
            { x: 0, y: 0, z: 0, duration: 1, ease: 'power2.inOut' },
            1.1,
          )

        // Soft Before/After enhancement wipe inside the canvas
        layerDepthTl
          .fromTo(
            '.layer-ba-after',
            { clipPath: 'inset(0 76% 0 0)' },
            { clipPath: 'inset(0 18% 0 0)', duration: 1.8, ease: 'power1.inOut' },
            0.2,
          )
          .fromTo(
            '.layer-ba-divider',
            { left: '24%' },
            { left: '82%', duration: 1.8, ease: 'power1.inOut' },
            0.2,
          )
      }

      // Subtle parallax between toolbar, floating properties, and layers panel
      const layerToolbar = container.querySelector<HTMLElement>('.layer-toolbar')
      const layerFloatingProps = container.querySelector<HTMLElement>('.layer-floating-props')
      const layerRightPanel = container.querySelector<HTMLElement>('.layer-panel-layers')
      if (layerToolbar) {
        gsap.fromTo(
          layerToolbar,
          { y: 14 },
          {
            y: -14,
            ease: 'none',
            scrollTrigger: { trigger: '#app-layer', start: 'top bottom', end: 'bottom top', scrub: 1 },
          },
        )
      }
      if (layerFloatingProps) {
        gsap.fromTo(
          layerFloatingProps,
          { y: 18 },
          {
            y: -12,
            ease: 'none',
            scrollTrigger: { trigger: '#app-layer', start: 'top bottom', end: 'bottom top', scrub: 1 },
          },
        )
      }
      if (layerRightPanel) {
        gsap.fromTo(
          layerRightPanel,
          { y: -12 },
          {
            y: 14,
            ease: 'none',
            scrollTrigger: { trigger: '#app-layer', start: 'top bottom', end: 'bottom top', scrub: 1 },
          },
        )
      }

      // Forma dedicated product showcase animations (Entrance + 6-step collaborative workflow + isometric parallax)
      gsap.fromTo(
        '.forma-title',
        { y: 72, opacity: 0, filter: 'blur(8px)' },
        {
          y: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: 1.05,
          ease: 'power4.out',
          scrollTrigger: {
            trigger: '#app-forma',
            start: 'top 80%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      gsap.fromTo(
        '.forma-copy',
        { y: 36, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          stagger: 0.12,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '#app-forma',
            start: 'top 78%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      const formaFeatureCards = container.querySelectorAll<HTMLElement>('.forma-feature-card')
      if (formaFeatureCards.length) {
        gsap.fromTo(
          formaFeatureCards,
          { y: 30, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.85,
            stagger: 0.1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: '#app-forma',
              start: 'top 76%',
              toggleActions: 'play none none reverse',
            },
          },
        )
      }

      const formaWindow = container.querySelector<HTMLElement>('.forma-window')
      if (formaWindow) {
        gsap.fromTo(
          formaWindow,
          { y: 45, opacity: 0, scale: 0.97 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 1,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: formaWindow,
              start: 'top 78%',
              toggleActions: 'play none none reverse',
            },
          },
        )

        // Realistic 6-step collaborative design workflow inside Forma preview
        const formaWorkflowTl = gsap.timeline({
          scrollTrigger: {
            trigger: formaWindow,
            start: 'top 70%',
            toggleActions: 'play none none reverse',
          },
        })

        formaWorkflowTl
          .set('.forma-selection-box', { opacity: 0 })
          .set('.forma-align-guide', { opacity: 0 })
          .set('.forma-proto-wire', { strokeDashoffset: 100 })
          .set('.forma-proto-badge', { opacity: 0, scale: 0.85 })
          .set('.forma-cursor-marc', { x: 26, y: 18, opacity: 0 })
          .set('.forma-comment-pin', { y: 8, opacity: 0, scale: 0.94 })
          // 1. Alice's cursor moves toward the component
          .fromTo(
            '.forma-cursor-alice',
            { x: -85, y: -48, opacity: 0 },
            { x: 0, y: 0, opacity: 1, duration: 0.75, ease: 'power3.out' },
            0.25,
          )
          // 2. Component becomes selected with blue outline
          .to('.forma-selection-box', { opacity: 1, duration: 0.25, ease: 'power2.out' }, 0.95)
          // 3. Selected component moves slightly into alignment with Alice's cursor
          .to(
            ['.forma-target-card', '.forma-cursor-alice'],
            { x: 6, y: -4, duration: 0.55, ease: 'power2.inOut' },
            1.15,
          )
          // 4. Alignment guides briefly appear then fade softly
          .to('.forma-align-guide', { opacity: 1, duration: 0.2, ease: 'power2.out' }, 1.35)
          .to('.forma-align-guide', { opacity: 0, duration: 0.45, ease: 'power2.inOut' }, 2.05)
          // 5. Prototype connector is drawn between the two artboards
          .to(
            '.forma-proto-wire',
            { strokeDashoffset: 0, duration: 0.85, ease: 'power2.inOut' },
            1.95,
          )
          .to(
            '.forma-proto-badge',
            { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(1.4)' },
            2.45,
          )
          // 6. Second collaborator cursor (Marc) + comment pin appear
          .to(
            '.forma-cursor-marc',
            { x: 0, y: 0, opacity: 1, duration: 0.65, ease: 'power3.out' },
            2.65,
          )
          .to(
            '.forma-comment-pin',
            { y: 0, opacity: 1, scale: 1, duration: 0.45, ease: 'power2.out' },
            2.85,
          )

        // Subtle live collaborative micro-actions loop for Alice & Marc on the canvas
        const formaLiveLoop = gsap.timeline({
          repeat: -1,
          repeatDelay: 0.9,
          paused: true,
        })

        formaLiveLoop
          // Alice glides down to Slide 02, clicks to select & tweak it
          .to('.forma-cursor-alice', { x: -72, y: 118, duration: 1.25, ease: 'power2.inOut' }, 0.4)
          .fromTo(
            '.forma-alice-ping',
            { scale: 0.5, opacity: 0.95 },
            { scale: 2.2, opacity: 0, duration: 0.5, ease: 'power2.out' },
            1.65,
          )
          .to('.forma-selection-box', { opacity: 0.25, duration: 0.3 }, 1.65)
          .to('.forma-slide-outline', { opacity: 1, duration: 0.28 }, 1.65)
          .to('.forma-slide-bar', { scaleX: 1.45, duration: 0.55, ease: 'power2.inOut' }, 1.85)
          // Marc moves to the Miro sticky note, selects and gently repositions it
          .to('.forma-cursor-marc', { x: -24, y: 22, duration: 1.15, ease: 'power2.inOut' }, 1.2)
          .fromTo(
            '.forma-marc-ping',
            { scale: 0.5, opacity: 0.95 },
            { scale: 2.2, opacity: 0, duration: 0.5, ease: 'power2.out' },
            2.35,
          )
          .to('.forma-sticky-outline', { opacity: 1, duration: 0.25 }, 2.35)
          .to(
            ['.forma-sticky-note', '.forma-cursor-marc'],
            { x: '-=10', y: '-=8', duration: 0.65, ease: 'power2.inOut' },
            2.55,
          )
          .to('.forma-sticky-note', { rotation: 1, duration: 0.65, ease: 'power2.inOut' }, 2.55)
          // Marc checks the Mobile prototype CTA button
          .to('.forma-sticky-outline', { opacity: 0, duration: 0.3 }, 3.6)
          .to('.forma-cursor-marc', { x: -12, y: -110, duration: 1.25, ease: 'power2.inOut' }, 3.7)
          .fromTo(
            '.forma-marc-ping',
            { scale: 0.5, opacity: 0.95 },
            { scale: 2.2, opacity: 0, duration: 0.5, ease: 'power2.out' },
            4.95,
          )
          .to('.forma-mobile-cta', { scale: 0.96, duration: 0.14, yoyo: true, repeat: 1 }, 4.95)
          // Alice returns to the Desktop interactive card & checks alignment guides
          .to('.forma-slide-outline', { opacity: 0, duration: 0.3 }, 4.6)
          .to('.forma-slide-bar', { scaleX: 1, duration: 0.5, ease: 'power2.inOut' }, 4.7)
          .to('.forma-cursor-alice', { x: 6, y: -4, duration: 1.35, ease: 'power2.inOut' }, 4.8)
          .fromTo(
            '.forma-alice-ping',
            { scale: 0.5, opacity: 0.95 },
            { scale: 2.2, opacity: 0, duration: 0.5, ease: 'power2.out' },
            6.15,
          )
          .to('.forma-selection-box', { opacity: 1, duration: 0.25 }, 6.15)
          .to('.forma-align-guide', { opacity: 1, duration: 0.2 }, 6.25)
          .to('.forma-align-guide', { opacity: 0, duration: 0.45 }, 6.9)
          // Reset Marc & sticky note smoothly for seamless next cycle
          .to('.forma-sticky-note', { x: 0, y: 0, rotation: -2, duration: 0.85, ease: 'power2.inOut' }, 6.4)
          .to('.forma-cursor-marc', { x: 0, y: 0, duration: 1.1, ease: 'power2.inOut' }, 6.5)

        formaWorkflowTl.eventCallback('onComplete', () => {
          formaLiveLoop.play()
        })
        formaWorkflowTl.eventCallback('onReverseComplete', () => {
          formaLiveLoop.pause(0)
        })
      }

      // Extremely subtle parallax on Forma's isometric construction grid
      const formaIsoBg = container.querySelector<HTMLElement>('.forma-iso-bg')
      if (formaIsoBg) {
        gsap.fromTo(
          formaIsoBg,
          { y: -22 },
          {
            y: 22,
            ease: 'none',
            scrollTrigger: {
              trigger: '#app-forma',
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1.2,
            },
          },
        )
      }

      // Ecosystem intro header reveal
      gsap.fromTo(
        '.section-header',
        { y: 60, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1.2,
          ease: 'power3.out',
          scrollTrigger: { trigger: '#plateforme', start: 'top 80%' },
        },
      )

      // Generic scroll animations (inter-app transitions)
      gsap.utils.toArray<HTMLElement>('.scroll-anim').forEach((el) => {
        gsap.fromTo(
          el,
          { y: 50, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 1,
            ease: 'power3.out',
            scrollTrigger: { trigger: el, start: 'top 85%' },
          },
        )
      })
    }, container)

    return () => {
      cleanups.forEach((fn) => fn())
      ctx.revert()
    }
  }, [])

  /** Hero prompt: into the GraphLabs studio when signed in, its demo otherwise. */
  function openGraphLabs(promptText?: string) {
    const initialPrompt = promptText?.trim()
    navigate(user ? '/apps/graphlabs/studio' : '/apps/graphlabs/studio?mode=demo', {
      state: initialPrompt ? { initialPrompt } : undefined,
    })
  }

  /** Primary call to action: sign up when signed out, otherwise go to the app hub. */
  function startAccount() {
    if (user) {
      navigate('/espace')
      return
    }
    setAuthModalMode('register')
    setAuthModalOpen(true)
  }

  function scrollToSection(sectionId: string) {
    const target = document.getElementById(sectionId)
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  function handleHeaderAppClick(appId: string, index: number) {
    const dedicatedSection = document.getElementById(`app-${appId}`)
    if (dedicatedSection) {
      dedicatedSection.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    handleSelectHeroApp(index)
    const seq = document.getElementById('scroll-sequence')
    if (seq) {
      const scrollable = Math.max(seq.offsetHeight - window.innerHeight, 1)
      const targetProgress = 0.2 + (index / HERO_ECOSYSTEM_APPS.length) * 0.72
      window.scrollTo({
        top: seq.offsetTop + scrollable * targetProgress,
        behavior: 'smooth',
      })
    }
  }

  function handleHeaderStudiosClick() {
    const studiosSection =
      document.getElementById('epitaph-studios') ?? document.getElementById('hub')
    if (studiosSection) {
      studiosSection.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  function handleHeroPromptSubmit(event: FormEvent) {
    event.preventDefault()
    openGraphLabs(heroPrompt)
  }

  function openWaitlist(audience: WaitlistAudience) {
    setWaitlistAudience(audience)
    setWaitlistOpen(true)
  }

  const activeHeroApp = HERO_ECOSYSTEM_APPS[heroAppIndex] ?? HERO_ECOSYSTEM_APPS[0]

  return (
    <div
      ref={rootRef}
      data-theme={theme}
      className="epitaph-landing text-base font-normal selection:bg-stone-200 selection:text-stone-900 dark:selection:bg-[#7456F1]/40 dark:selection:text-white"
    >
      {/* Navigation */}
      <header className="fixed top-0 left-0 right-0 z-50 px-5 lg:px-8 py-5 flex justify-between items-center gap-4 mix-blend-difference text-stone-300 pointer-events-none">
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="text-sm font-medium tracking-tighter uppercase pointer-events-auto hover:text-white transition-colors duration-300 shrink-0"
        >
          EPITAPH
        </button>

        <nav
          aria-label="Applications EPITAPH STUDIOS"
          className="hidden lg:flex items-center gap-3 xl:gap-5 text-[11px] xl:text-xs font-medium tracking-tight pointer-events-auto"
        >
          {HERO_ECOSYSTEM_APPS.map((app, index) => (
            <a
              key={app.id}
              href={`#app-${app.id}`}
              onClick={(e) => {
                e.preventDefault()
                handleHeaderAppClick(app.id, index)
              }}
              className="hover:text-white transition-colors duration-300 whitespace-nowrap"
            >
              {app.name}
            </a>
          ))}
          <span aria-hidden="true" className="h-3 w-px bg-stone-500/50" />
          <a
            href="#epitaph-studios"
            onClick={(e) => {
              e.preventDefault()
              handleHeaderStudiosClick()
            }}
            className="text-white/95 font-semibold hover:text-white transition-colors duration-300 whitespace-nowrap"
          >
            Epitaph Studios
          </a>
        </nav>

        <div className="pointer-events-auto flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'}
            title={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
            className="w-8 h-8 rounded-full border border-stone-400/50 flex items-center justify-center text-stone-200 hover:bg-stone-300 hover:text-stone-900 transition-colors duration-300"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>

          {user ? (
            <>
              <button
                type="button"
                onClick={signOut}
                title="Se déconnecter"
                className="text-xs font-medium tracking-tight hover:text-white transition-colors duration-300"
              >
                {user.displayName}
              </button>
              <button
                type="button"
                onClick={() => navigate('/espace')}
                className="text-xs font-medium tracking-tight bg-stone-300 text-stone-900 px-4 py-2 rounded-full hover:bg-white transition-colors duration-300"
              >
                Mon espace
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setAuthModalMode('login')
                  setAuthModalOpen(true)
                }}
                className="text-xs font-medium tracking-tight hover:text-white transition-colors duration-300"
              >
                Connexion
              </button>
              <button
                type="button"
                onClick={startAccount}
                className="text-xs font-medium tracking-tight bg-stone-300 text-stone-900 px-4 py-2 rounded-full hover:bg-white transition-colors duration-300"
              >
                Commencer
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Scroll Sequence */}
      <main id="scroll-sequence" className="relative w-full h-[460vh]">
        {/* Sticky Hero Section */}
        <section
          id="hero-section"
          className="sticky top-0 w-full h-screen flex flex-col items-center justify-center overflow-hidden"
        >
          {/* Subtle Lightweight ASCII Matrix Background (tinted dynamically by active app) */}
          <HeroAsciiMatrix accent={activeHeroApp.accent} theme={theme} />

          {/* Soft Pastel Ambient Background Gradients */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden">
            <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[520px] rounded-full blur-3xl bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#C8B5F5]/22 via-[#B2DBF5]/12 to-transparent dark:from-[#C8B5F5]/16 dark:via-[#B2DBF5]/10 dark:to-transparent" />
            <div className="absolute top-[22%] -left-24 w-[460px] h-[460px] rounded-full blur-3xl bg-[#F5B7C7]/18 dark:bg-[#F5B7C7]/9" />
            <div className="absolute top-[18%] -right-24 w-[460px] h-[460px] rounded-full blur-3xl bg-[#F5D99A]/20 dark:bg-[#F5D99A]/9" />
            <div
              className="absolute bottom-[-12%] left-1/2 -translate-x-1/2 w-[820px] h-[440px] rounded-full blur-3xl transition-colors duration-700 opacity-32 dark:opacity-20"
              style={{ backgroundColor: activeHeroApp.accent }}
            />
          </div>

          {/* Hero Typography */}
          <div
            id="hero-content"
            className="relative z-20 flex flex-col items-center text-center -translate-y-[18vh] px-4"
          >
            <h1 className="text-5xl md:text-7xl lg:text-8xl font-medium tracking-tighter text-stone-900 dark:text-stone-50 leading-[1.05] mb-5">
              <span className="block overflow-hidden">
                <span className="block hero-title-line">Donnez forme à</span>
              </span>
              <span className="block overflow-hidden">
                <span className="block hero-title-line">votre imagination.</span>
              </span>
            </h1>

            <p className="text-base md:text-lg text-stone-500 dark:text-stone-400 font-light tracking-tight max-w-xl mb-6 hero-subtitle">
              Créez, retouchez, animez, organisez et collaborez dans un écosystème unifié réunissant
              8 studios complémentaires.
            </p>

            {/* Compact 8-App Interactive Switcher Strip */}
            <div
              className="hero-subtitle hidden sm:flex flex-wrap items-center justify-center gap-1.5 max-w-2xl mb-7"
              aria-label="Sélection rapide d'application"
            >
              {HERO_ECOSYSTEM_APPS.map((app, index) => {
                const isSelected = index === heroAppIndex
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => handleSelectHeroApp(index)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium transition-all duration-300 border cursor-pointer ${
                      isSelected
                        ? 'bg-white/95 dark:bg-white/15 text-stone-900 dark:text-white border-stone-300/90 dark:border-white/25 shadow-sm'
                        : 'bg-white/55 dark:bg-white/[0.04] text-stone-600 dark:text-stone-400 border-stone-200/70 dark:border-white/10 hover:text-stone-900 dark:hover:text-white'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: app.accent }}
                    />
                    <span>{app.name}</span>
                  </button>
                )
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-4 hero-buttons">
              <button
                type="button"
                onClick={startAccount}
                className="btn-primary magnetic-btn px-8 py-3.5 rounded-full text-sm font-medium flex items-center justify-center gap-2"
              >
                Commencer à créer
                <ArrowRight size={18} />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('plateforme')}
                className="btn-secondary magnetic-btn px-8 py-3.5 rounded-full text-sm font-medium flex items-center justify-center gap-2"
              >
                Explorer Epitaph Studios
              </button>
            </div>
          </div>

          {/* Front-facing Ecosystem Workspace Scene — starts at bottom of Hero, rises & animates on scroll */}
          <div className="scene-container absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="scale-[0.5] sm:scale-[0.72] lg:scale-100 origin-center">
              <div className="workspace-3d relative w-[900px] h-[560px]">
                {/* Dynamic Satellite Left Mini-Preview (adapts to active app) */}
                <div className="hero-sat-left floating-element hidden lg:flex flex-col gap-2.5 absolute -bottom-8 -left-48 w-52 glass-panel rounded-2xl p-3.5 pointer-events-auto opacity-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-300 truncate">
                      {activeHeroApp.leftSatTitle}
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 transition-colors duration-300"
                      style={{ backgroundColor: activeHeroApp.accent }}
                    />
                  </div>
                  <div
                    className="rounded-xl border border-white/60 dark:border-white/10 p-2.5 flex flex-col gap-2 transition-colors duration-500"
                    style={{ backgroundColor: `${activeHeroApp.accent}24` }}
                  >
                    <div className="text-[11px] font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                      {activeHeroApp.leftSatDetail}
                    </div>
                    <div className="flex gap-1">
                      <span
                        className="h-2 flex-1 rounded-full transition-colors duration-300"
                        style={{ backgroundColor: activeHeroApp.accent }}
                      />
                      <span className="h-2 w-8 rounded-full bg-stone-900/15 dark:bg-white/20" />
                    </div>
                  </div>
                </div>

                {/* Dynamic Satellite Right Mini-Preview (adapts to active app) */}
                <div className="hero-sat-right floating-element hidden lg:flex flex-col gap-2.5 absolute -bottom-10 -right-52 w-52 glass-panel rounded-2xl p-3.5 pointer-events-auto opacity-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-300 truncate">
                      {activeHeroApp.rightSatTitle}
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 transition-colors duration-300"
                      style={{ backgroundColor: activeHeroApp.accent }}
                    />
                  </div>
                  <div className="rounded-xl bg-white/75 dark:bg-white/[0.06] border border-white/70 dark:border-white/10 p-2.5 flex flex-col gap-1.5">
                    <div className="text-[11px] font-semibold text-stone-900 dark:text-stone-100 leading-snug">
                      {activeHeroApp.rightSatDetail}
                    </div>
                    <div className="text-[9px] text-stone-500 dark:text-stone-400">
                      {activeHeroApp.tagline}
                    </div>
                  </div>
                </div>

                {/* Central Canvas — Displays all 8 Ecosystem Screens */}
                <div className="canvas-main absolute inset-0 mat-surface rounded-3xl p-5 flex flex-col gap-3.5 pointer-events-auto">
                  {/* Canvas Header */}
                  <div className="flex justify-between items-center gap-3">
                    <div className="flex items-center gap-2">
                      <div className="flex gap-1.5">
                        <div className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15 shadow-inner" />
                        <div className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15 shadow-inner" />
                        <div className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15 shadow-inner" />
                      </div>
                      <span
                        className="ml-2 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold text-stone-900 transition-colors duration-300"
                        style={{ backgroundColor: activeHeroApp.accent }}
                      >
                        {activeHeroApp.name}
                      </span>
                      <span className="hidden sm:inline text-[10px] text-stone-400">
                        {activeHeroApp.subtitle}
                      </span>
                    </div>

                    <div className="text-xs font-medium text-stone-400 tracking-tight truncate">
                      {activeHeroApp.filename}
                    </div>

                    <button
                      type="button"
                      onClick={() => scrollToSection(`app-${activeHeroApp.id}`)}
                      className="text-[11px] font-medium text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white transition-colors shrink-0"
                    >
                      Découvrir {activeHeroApp.name} →
                    </button>
                  </div>

                  {/* 8-App Ecosystem Switcher Dock */}
                  <div
                    role="tablist"
                    aria-label="Écrans de l'écosystème EPITAPH STUDIOS"
                    className="grid grid-cols-8 gap-1.5 bg-stone-100/80 dark:bg-white/[0.04] p-1.5 rounded-2xl border border-stone-200/70 dark:border-white/10"
                  >
                    {HERO_ECOSYSTEM_APPS.map((app, index) => {
                      const Icon = app.icon
                      const isSelected = index === heroAppIndex
                      return (
                        <button
                          key={app.id}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          onClick={() => handleSelectHeroApp(index)}
                          className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-xl text-[10px] font-semibold transition-all duration-300 ${
                            isSelected
                              ? 'bg-white dark:bg-white/15 text-stone-900 dark:text-white shadow-sm'
                              : 'text-stone-500 dark:text-stone-400 hover:text-stone-800 dark:hover:text-stone-200'
                          }`}
                        >
                          <span
                            className="w-4 h-4 rounded-md flex items-center justify-center text-stone-900 shrink-0"
                            style={{ backgroundColor: app.accent }}
                          >
                            <Icon size={10} />
                          </span>
                          <span className="truncate">{app.name}</span>
                        </button>
                      )
                    })}
                  </div>

                  {/* Active Ecosystem Screen Viewport */}
                  <HeroEcosystemScreens
                    activeIndex={heroAppIndex}
                    toolLabel={HERO_TOOL_LABELS[activeTool]}
                    variance={variance}
                    detailLabel={DETAIL_LABELS[detailLevel]}
                    enhanceReality={enhanceReality}
                  />
                </div>

                {/* Floating Panel Left (Tools) */}
                <div className="panel-left floating-element absolute top-20 -left-24 w-16 glass-panel rounded-2xl p-3 flex flex-col gap-4 items-center pointer-events-auto">
                  <button
                    type="button"
                    aria-label="Outil sélection"
                    aria-pressed={activeTool === 'select'}
                    onClick={() => setActiveTool('select')}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                      activeTool === 'select'
                        ? 'text-stone-900 dark:text-white shadow-sm bg-white dark:bg-white/15'
                        : 'text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100/50 dark:hover:bg-white/10'
                    }`}
                  >
                    <MousePointer2 size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Outil calques"
                    aria-pressed={activeTool === 'layers'}
                    onClick={() => setActiveTool('layers')}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                      activeTool === 'layers'
                        ? 'text-stone-900 dark:text-white shadow-sm bg-white dark:bg-white/15'
                        : 'text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100/50 dark:hover:bg-white/10'
                    }`}
                  >
                    <Layers size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Outil plume"
                    aria-pressed={activeTool === 'pen'}
                    onClick={() => setActiveTool('pen')}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                      activeTool === 'pen'
                        ? 'text-stone-900 dark:text-white shadow-sm bg-white dark:bg-white/15'
                        : 'text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100/50 dark:hover:bg-white/10'
                    }`}
                  >
                    <PenTool size={18} />
                  </button>
                  <div className="w-8 h-px bg-stone-200 dark:bg-white/10 my-1" />
                  <button
                    type="button"
                    aria-label="Réglages rapides"
                    aria-pressed={activeTool === 'sliders'}
                    onClick={() => setActiveTool('sliders')}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                      activeTool === 'sliders'
                        ? 'text-stone-900 dark:text-white shadow-sm bg-white dark:bg-white/15'
                        : 'text-stone-400 hover:text-stone-900 dark:hover:text-white hover:bg-stone-100/50 dark:hover:bg-white/10'
                    }`}
                  >
                    <SlidersVertical size={18} />
                  </button>
                </div>

                {/* Floating Panel Right (Properties) */}
                <div className="panel-right floating-element absolute top-12 -right-64 w-56 glass-panel rounded-2xl p-5 flex flex-col gap-6 pointer-events-auto">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-medium text-stone-800 dark:text-stone-100 tracking-tight">
                      Paramètres
                    </span>
                    <Settings size={16} className="text-stone-400" />
                  </div>

                  {/* Custom Slider UI 1 */}
                  <div className="flex flex-col gap-2">
                    <div className="flex justify-between text-[10px] text-stone-500 dark:text-stone-400 font-medium uppercase tracking-wider">
                      <span>Variance</span>
                      <span>{variance.toFixed(2)}</span>
                    </div>
                    <div className="w-full h-1.5 bg-stone-100 dark:bg-white/10 rounded-full custom-slider-track relative">
                      <div
                        className="absolute top-0 left-0 h-full bg-stone-300 dark:bg-stone-400 rounded-full"
                        style={{ width: `${variance * 100}%` }}
                      />
                      <div
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 bg-white rounded-full custom-slider-thumb pointer-events-none"
                        style={{ left: `${variance * 100}%` }}
                      />
                      <input
                        type="range"
                        aria-label="Variance"
                        min={0}
                        max={1}
                        step={0.05}
                        value={variance}
                        onChange={(e) => setVariance(Number(e.target.value))}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Custom Slider UI 2 */}
                  <div className="flex flex-col gap-2">
                    <div className="flex justify-between text-[10px] text-stone-500 dark:text-stone-400 font-medium uppercase tracking-wider">
                      <span>Détail</span>
                      <span>{DETAIL_LABELS[detailLevel]}</span>
                    </div>
                    <div className="w-full h-1.5 bg-stone-100 dark:bg-white/10 rounded-full custom-slider-track relative">
                      <div
                        className="absolute top-0 left-0 h-full bg-stone-300 dark:bg-stone-400 rounded-full"
                        style={{ width: `${(detailLevel / 2) * 100}%` }}
                      />
                      <div
                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-4 h-4 bg-white rounded-full custom-slider-thumb pointer-events-none"
                        style={{ left: `${(detailLevel / 2) * 100}%` }}
                      />
                      <input
                        type="range"
                        aria-label="Niveau de détail"
                        min={0}
                        max={2}
                        step={1}
                        value={detailLevel}
                        onChange={(e) => setDetailLevel(Number(e.target.value))}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                    </div>
                  </div>

                  <div className="w-full h-px bg-stone-100 dark:bg-white/10 my-1" />

                  {/* Custom Toggle UI */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enhanceReality}
                    onClick={() => setEnhanceReality((v) => !v)}
                    className="flex justify-between items-center cursor-pointer text-left"
                  >
                    <span className="text-xs font-medium text-stone-600 dark:text-stone-300 tracking-tight">
                      Améliorer la réalité
                    </span>
                    <div
                      className={`w-10 h-6 rounded-full p-1 custom-toggle relative transition-colors ${
                        enhanceReality
                          ? 'bg-stone-800 dark:bg-[#B9A7F7]'
                          : 'bg-stone-200 dark:bg-white/15'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 bg-white rounded-full custom-toggle-thumb transition-transform ${
                          enhanceReality ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </div>
                  </button>
                </div>

                {/* Floating Panel Bottom (Contextual Prompt per Active App) */}
                <form
                  onSubmit={handleHeroPromptSubmit}
                  className="panel-bottom floating-element absolute -bottom-16 left-1/2 -translate-x-1/2 w-[29rem] mat-surface rounded-2xl p-2 pl-4 flex items-center justify-between gap-2 pointer-events-auto"
                >
                  <div className="flex items-center gap-3 text-stone-400 flex-1 min-w-0">
                    <span
                      aria-hidden="true"
                      className="w-2.5 h-2.5 rounded-full shrink-0 transition-colors duration-300"
                      style={{ backgroundColor: activeHeroApp.accent }}
                    />
                    <input
                      type="text"
                      value={heroPrompt}
                      onChange={(e) => setHeroPrompt(e.target.value)}
                      placeholder={activeHeroApp.promptPlaceholder}
                      aria-label={`Prompt créatif pour ${activeHeroApp.name}`}
                      className="w-full bg-transparent text-sm font-medium tracking-tight text-stone-800 dark:text-stone-100 placeholder:text-stone-400 outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    aria-label="Lancer dans l'atelier"
                    title="Ouvrir dans l'atelier avec cette consigne"
                    className="w-10 h-10 bg-stone-100 dark:bg-white/10 rounded-xl flex items-center justify-center text-stone-900 dark:text-white shadow-sm border border-white/50 dark:border-white/10 hover:bg-stone-200 dark:hover:bg-white/20 transition-colors shrink-0"
                  >
                    <ArrowUp size={18} />
                  </button>
                </form>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Ecosystem Intro Section — right after Hero */}
      <section
        id="plateforme"
        className="w-full bg-[var(--bg-color)] relative z-20 pt-28 pb-10 px-4 md:px-8 overflow-hidden"
      >
        <div className="max-w-6xl mx-auto">
          <div className="text-center section-header flex flex-col items-center">
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-medium tracking-tighter text-stone-900 dark:text-stone-50 mb-6 leading-tight">
              Un espace.
              <br />
              Toutes les possibilités.
            </h2>
            <p className="text-stone-500 dark:text-stone-400 text-lg font-light tracking-tight max-w-xl mx-auto">
              Tous les outils pour imaginer, créer, collaborer et apprendre, réunis dans un même
              environnement.
            </p>
          </div>
        </div>
      </section>

      {/* 01 / GRAPHLABS — Dedicated Product Showcase */}
      <GraphLabsSection onDiscover={(prompt) => {
        if (prompt?.trim()) {
          navigate('/apps/graphlabs/studio?mode=demo', { state: { initialPrompt: prompt.trim() } })
        } else {
          navigate('/apps/graphlabs')
        }
      }} />

      {/* Compact Pure-Text Transition: GraphLabs -> Layer */}
      <AppTransitionBand
        ariaLabel="Transition EPITAPH STUDIOS vers Layer"
        title="De l'impulsion IA à la maîtrise du détail."
        description="Dans EPITAPH STUDIOS, vos créations circulent librement d'un outil à l'autre. Prolongez vos visuels générés sur GraphLabs vers un studio graphique complet pour en sculpter chaque nuance avec Layer."
        bgFromLight="#F7F7F5"
        bgToLight="#F7F7F5"
        bgFromDark="#0E0E10"
        bgToDark="#0E0E10"
        accentFrom="#C8B5F5"
        accentTo="#FFC5B1"
        patternFrom="bg-subtle-pattern"
        patternTo="bg-subtle-pattern"
      />

      {/* 02 / LAYER — Dedicated Graphic Editor Showcase */}
      <LayerSection />

      {/* Compact Pure-Text Transition: Layer -> Forma */}
      <AppTransitionBand
        ariaLabel="Transition EPITAPH STUDIOS vers Forma"
        title="Du visuel retouché à l'expérience interactive."
        description="Une fois vos images affinées dans Layer, intégrez-les directement dans vos maquettes, tableaux blancs, présentations et prototypes collaboratifs avec Forma."
        bgFromLight="#F7F7F5"
        bgToLight="#F8FAFC"
        bgFromDark="#0E0E10"
        bgToDark="#0E1116"
        accentFrom="#FFC5B1"
        accentTo="#B2DBF5"
        patternFrom="bg-subtle-pattern"
        patternTo="bg-forma-isometric"
      />

      {/* 03 / FORMA — Dedicated Collaborative Design Showcase */}
      <FormaSection />

      {/* Compact Pure-Text Transition: Forma -> Motion */}
      <AppTransitionBand
        ariaLabel="Transition EPITAPH STUDIOS vers Motion"
        title="De l'écran statique à l'image en mouvement."
        description="Prolongez vos visuels et maquettes conçus dans l'écosystème EPITAPH STUDIOS vers le montage vidéo, les Reels et les récits animés avec Motion."
        bgFromLight="#F8FAFC"
        bgToLight="#FAF8F9"
        bgFromDark="#0E1116"
        bgToDark="#110E10"
        accentFrom="#B2DBF5"
        accentTo="#F5B7C7"
        patternFrom="bg-forma-isometric"
        patternTo="bg-motion-timeline"
      />

      {/* 04 / MOTION — Dedicated Video Editing Showcase */}
      <MotionSection />

      {/* Compact Pure-Text Transition: Motion -> Campaign */}
      <AppTransitionBand
        ariaLabel="Transition EPITAPH STUDIOS vers Campaign"
        title="Du récit animé au déploiement de campagne."
        description="Rassemblez vos visuels, vos identités et vos séquences créés dans EPITAPH STUDIOS pour les décliner sur chaque support publicitaire et social avec Campaign."
        bgFromLight="#FAF8F9"
        bgToLight="#FBF9F5"
        bgFromDark="#110E10"
        bgToDark="#12100D"
        accentFrom="#F5B7C7"
        accentTo="#F5D99A"
        patternFrom="bg-motion-timeline"
        patternTo="bg-campaign-editorial"
      />

      {/* 05 / CAMPAIGN — Dedicated Visual Marketing & Advertising Campaign Showcase */}
      <CampaignSection />

      {/* Compact Pure-Text Transition: Campaign -> Orbit */}
      <AppTransitionBand
        ariaLabel="Transition EPITAPH STUDIOS vers Orbit"
        title="De la création au pilotage d'ensemble."
        description="Reliez vos livrables, vos équipes et vos mécaniques dans un même centre névralgique pour planifier, documenter et simuler vos projets avec Orbit."
        bgFromLight="#FBF9F5"
        bgToLight="#F8FAF7"
        bgFromDark="#12100D"
        bgToDark="#0F1410"
        accentFrom="#F5D99A"
        accentTo="#B9DFC5"
        patternFrom="bg-campaign-editorial"
        patternTo="bg-orbit-orbital"
      />

      {/* 06 / ORBIT — Dedicated Project Management, Docs & Systems Modeling Showcase */}
      <OrbitSection />

      {/* Compact Pure-Text Transition: Orbit -> Aula */}
      <AppTransitionBand
        ariaLabel="Transition EPITAPH STUDIOS vers Aula"
        title="Des méthodes de studio à la transmission pédagogique."
        description="EPITAPH STUDIOS relie directement les écoles et les créateurs : organisez vos cours, suivez chaque groupe et ouvrez toute la suite créative au cœur de la classe avec Aula."
        bgFromLight="#F8FAF7"
        bgToLight="#FBFAF5"
        bgFromDark="#0F1410"
        bgToDark="#13120D"
        accentFrom="#B9DFC5"
        accentTo="#F5E5AD"
        patternFrom="bg-orbit-orbital"
        patternTo="bg-aula-notebook"
      />

      {/* 07 / AULA — Dedicated Educational Management & Learning Showcase */}
      <AulaSection />

      {/* Compact Pure-Text Transition: Aula -> Collective */}
      <AppTransitionBand
        ariaLabel="Transition EPITAPH STUDIOS vers Collective"
        title="De l'apprentissage partagé à l'intelligence collective."
        description="Prolongez vos échanges entre équipes, studios et communautés créatives pour partager vos réalisations et collaborer en continu avec Collective."
        bgFromLight="#FBFAF5"
        bgToLight="#FAF8FC"
        bgFromDark="#13120D"
        bgToDark="#121016"
        accentFrom="#F5E5AD"
        accentTo="#D8C5F5"
        patternFrom="bg-aula-notebook"
        patternTo="bg-collective-network"
      />

      {/* 08 / COLLECTIVE — Dedicated Team Communication & Creative Community Showcase */}
      <CollectiveSection />

      {/* 11–14 / Testimonials, Pricing, Final CTA & Minimal Footer */}
      <LandingEndingSections
        onOpenWorkspace={startAccount}
        onOpenWaitlist={openWaitlist}
        onScrollToSection={scrollToSection}
      />

      {/* Modals */}
      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setAuthModalOpen(false)
          navigate('/espace')
        }}
      />

      <WaitlistModal
        open={waitlistOpen}
        initialAudience={waitlistAudience}
        onClose={() => setWaitlistOpen(false)}
        onTryDemo={() => {
          setWaitlistOpen(false)
          openGraphLabs()
        }}
      />
    </div>
  )
}
