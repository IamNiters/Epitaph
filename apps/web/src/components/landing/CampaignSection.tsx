import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  FolderOpen,
  LayoutGrid,
  Megaphone,
  Palette,
  Sparkles,
  Type,
  Wand2,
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
    title: 'Direction créative',
    detail: 'Définissez votre concept, votre identité et votre univers visuel.',
    icon: Palette,
  },
  {
    title: 'Déclinaisons multiformats',
    detail: 'Adaptez vos créations aux réseaux sociaux, affiches et supports publicitaires.',
    icon: LayoutGrid,
  },
  {
    title: 'Campagnes assistées par IA',
    detail: 'Explorez plusieurs propositions créatives et générez des variations adaptées à vos besoins.',
    icon: Sparkles,
  },
]

const VARIATIONS = [
  {
    id: 'corail',
    label: 'Variation A · Corail',
    brand: 'AURA ONE',
    tagline: 'Le son à l’état sculptural.',
    accentHex: '#FF6B4A',
    heroGradient:
      'from-[#FFF0D7] via-[#FFE6DC] to-[#FFD2C2] dark:from-[#2c211b] dark:via-[#261c1a] dark:to-[#331f1b]',
    badgeBg: 'bg-[#FF6B4A] text-white',
    posterBg: 'bg-[#FFF9F2] dark:bg-[#221d18]',
    swatches: ['#FF6B4A', '#F5D99A', '#1C1B1A', '#FFF0D7'],
  },
  {
    id: 'solaire',
    label: 'Variation B · Solaire',
    brand: 'AURA ONE',
    tagline: 'Pureté acoustique. Édition 2026.',
    accentHex: '#E0922F',
    heroGradient:
      'from-[#FFF4DC] via-[#FCEBD2] to-[#F5D99A]/70 dark:from-[#292217] dark:via-[#241e16] dark:to-[#302516]',
    badgeBg: 'bg-stone-900 text-white dark:bg-[#F5D99A] dark:text-stone-950',
    posterBg: 'bg-[#FCF8EE] dark:bg-[#211e17]',
    swatches: ['#E0922F', '#F5D99A', '#262422', '#FFF4DC'],
  },
] as const

const CAMPAIGN_IMAGE =
  'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?q=80&w=1200&auto=format&fit=crop'

const CAMPAIGN_STEPS = [
  { step: 1, label: '1. Concept' },
  { step: 2, label: '2. Identité' },
  { step: 3, label: '3. Formats' },
  { step: 4, label: '4. Vue globale' },
  { step: 5, label: '5. Validation' },
] as const

export function CampaignSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const [variationIdx, setVariationIdx] = useState<number>(0)
  const [scrollStep, setScrollStep] = useState<number>(1)
  const [manualStep, setManualStep] = useState<number | null>(null)
  const [activeCampaignId, setActiveCampaignId] = useState<string>('aura-one')

  const activeVariation = VARIATIONS[variationIdx]
  const currentStep = manualStep ?? scrollStep

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        setScrollStep(5)
        return
      }

      // Entrance animations
      gsap.fromTo(
        '.campaign-title',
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
        '.campaign-copy',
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
        '.campaign-feature-card',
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
        '.campaign-window',
        { y: 45, opacity: 0, scale: 0.97 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.campaign-window',
            start: 'top 78%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      // Subtle parallax on editorial layout & crop-mark background
      gsap.fromTo(
        '.campaign-editorial-bg',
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

      // Scroll-driven 5-step Campaign transformation (reversible when scrolling upward)
      ScrollTrigger.create({
        trigger: '.campaign-window',
        start: 'top 74%',
        end: 'bottom 24%',
        scrub: 0.5,
        onUpdate: (self) => {
          const p = self.progress
          const next = p < 0.2 ? 1 : p < 0.4 ? 2 : p < 0.64 ? 3 : p < 0.82 ? 4 : 5
          setScrollStep((prev) => (prev === next ? prev : next))
        },
      })
    }, el)

    return () => ctx.revert()
  }, [])

  const showBrandBar = currentStep >= 2
  const showMultiFormats = currentStep >= 3
  const showOverviewExtras = currentStep >= 4
  const showApproval = currentStep >= 5

  return (
    <section
      ref={sectionRef}
      id="app-campaign"
      aria-labelledby="campaign-heading"
      className="w-full relative z-20 py-24 md:py-32 px-4 md:px-8 overflow-hidden bg-[#FBF9F5] dark:bg-[#12100D]"
    >
      {/* Unique Editorial Layout, Crop Marks & Print Registration Pattern (subtle parallax) */}
      <div
        aria-hidden="true"
        className="campaign-editorial-bg bg-campaign-editorial pointer-events-none absolute -inset-y-14 inset-x-0 opacity-90"
      />

      {/* Restrained Soft Apricot Ambient Illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[18%] left-[8%] w-[560px] h-[560px] rounded-full blur-3xl bg-[#F5D99A]/22 dark:bg-[#F5D99A]/9"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[12%] right-[8%] w-[460px] h-[460px] rounded-full blur-3xl bg-[#FFF0D7]/55 dark:bg-[#F5D99A]/8"
      />

      <div className="max-w-7xl mx-auto flex flex-col gap-12 relative z-10">
        {/* TOP AREA — Matching GraphLabs exact hierarchy & proportions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          {/* Left: Large Application Name + Short Headline + Concise Description */}
          <div className="campaign-copy lg:col-span-6 flex flex-col items-start">
            <div className="overflow-hidden mb-3">
              <h2
                id="campaign-heading"
                className="campaign-title campaign-title-shimmer text-5xl md:text-6xl xl:text-7xl font-semibold tracking-tighter leading-[1.02] inline-flex items-center gap-3.5"
              >
                <span>Campaign</span>
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-3 rounded-full bg-[#F5D99A] shadow-[0_0_20px_rgba(245,217,154,0.95)] animate-pulse"
                />
              </h2>
            </div>

            <p className="text-2xl md:text-3xl font-medium tracking-tight text-stone-800 dark:text-stone-200 leading-tight mb-4">
              Une idée. Tous vos formats.
            </p>

            <p className="text-base md:text-lg text-stone-600 dark:text-stone-400 font-light leading-relaxed max-w-xl">
              Imaginez, concevez et déployez des campagnes visuelles cohérentes sur tous vos
              supports de communication.
            </p>
          </div>

          {/* Right: Three small floating feature cards aligned horizontally */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {FEATURES.map((feat) => {
              const Icon = feat.icon
              return (
                <div
                  key={feat.title}
                  className="campaign-feature-card mat-surface rounded-2xl p-4 border border-stone-200/75 dark:border-white/10 flex flex-col gap-3"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#FFF0D7] dark:bg-[#F5D99A]/20 border border-[#F5D99A] dark:border-[#F5D99A]/35 flex items-center justify-center text-stone-900 dark:text-[#F5D99A]">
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

        {/* CENTER AREA — Large Realistic Campaign Platform Window */}
        <div className="campaign-window">
          <div className="mat-surface rounded-[2.25rem] p-3.5 md:p-5 border border-[#F5D99A]/75 dark:border-[#F5D99A]/25 shadow-2xl overflow-hidden relative bg-white/95 dark:bg-[#171614]">
            {/* Top Campaign Application Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-3.5 border-b border-stone-200/80 dark:border-white/10 px-1">
              <div className="flex items-center gap-2.5">
                <div className="flex gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
                </div>

                <span className="ml-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFF0D7] dark:bg-[#F5D99A]/20 border border-[#F5D99A] dark:border-[#F5D99A]/35 text-stone-900 dark:text-[#FFF0D7] text-[11px] font-semibold">
                  <Megaphone size={12} />
                  Campaign
                </span>

                <span className="text-xs font-medium text-stone-400 hidden sm:inline">
                  Lancement_AURA_ONE_2026.cmp
                </span>
              </div>

              {/* 5-Step Progression Controls */}
              <div className="hidden xl:flex items-center gap-1 p-1 rounded-xl bg-stone-100/90 dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10">
                {CAMPAIGN_STEPS.map((item) => {
                  const isAct = currentStep === item.step
                  return (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => setManualStep(item.step)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-all ${
                        isAct
                          ? 'bg-stone-900 text-white dark:bg-[#F5D99A] dark:text-stone-950 shadow-xs'
                          : 'text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  )
                })}
              </div>

              {/* Right Controls: Variation Switcher + Approval + Export */}
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-stone-100 dark:bg-white/[0.06] border border-stone-200/70 dark:border-white/10">
                  {VARIATIONS.map((v, idx) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setVariationIdx(idx)}
                      className={`px-2 py-1 rounded-md text-[10px] font-semibold transition-colors ${
                        idx === variationIdx
                          ? 'bg-white dark:bg-white/15 text-stone-900 dark:text-white shadow-xs'
                          : 'text-stone-500 dark:text-stone-400'
                      }`}
                    >
                      {idx === 0 ? 'Corail' : 'Solaire'}
                    </button>
                  ))}
                </div>

                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold border transition-all duration-500 ${
                    showApproval
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300 opacity-100'
                      : 'bg-stone-100/80 dark:bg-white/[0.04] border-stone-200/70 dark:border-white/10 text-stone-400 opacity-75'
                  }`}
                >
                  <CheckCircle2 size={11} />
                  {showApproval ? 'Approuvé · 6/6' : 'En revue'}
                </span>

                <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-900 dark:bg-white text-white dark:text-stone-950 text-[10px] font-semibold">
                  <Download size={10} />
                  Pack Export
                </span>
              </div>
            </div>

            {/* 3-Pane Campaign Workspace: Left Brief & Projects + Center Multi-Format Studio + Right Brand Kit & AI */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch min-h-[540px]">
              {/* LEFT SIDEBAR: Campaigns, Creative Brief & Asset Library */}
              <div className="hidden md:flex md:col-span-3 flex-col justify-between rounded-2xl bg-stone-50/90 dark:bg-[#1d1b18] border border-stone-200/75 dark:border-white/10 p-3 gap-3.5">
                <div className="flex flex-col gap-3.5">
                  {/* Campaigns list */}
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-2 flex items-center justify-between">
                      <span>Campagnes</span>
                      <FolderOpen size={10} />
                    </div>
                    <div className="flex flex-col gap-1">
                      {[
                        { id: 'aura-one', name: 'AURA ONE — Lancement', count: '6 formats' },
                        { id: 'automne', name: 'Série Éditoriale', count: '4 formats' },
                        { id: 'print', name: 'Affichage Urbain', count: '3 formats' },
                      ].map((camp) => (
                        <button
                          key={camp.id}
                          type="button"
                          onClick={() => setActiveCampaignId(camp.id)}
                          className={`w-full text-left px-2.5 py-1.5 rounded-xl text-[10px] flex items-center justify-between transition-colors ${
                            activeCampaignId === camp.id
                              ? 'bg-[#FFF0D7] dark:bg-[#F5D99A]/20 text-stone-900 dark:text-white font-semibold border border-[#F5D99A]/80 dark:border-[#F5D99A]/35'
                              : 'text-stone-600 dark:text-stone-400 hover:bg-white/70 dark:hover:bg-white/5 border border-transparent'
                          }`}
                        >
                          <span className="truncate">{camp.name}</span>
                          <span className="text-[9px] text-stone-400 shrink-0 ml-1">
                            {camp.count}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Creative Brief Panel */}
                  <div className="rounded-xl bg-white dark:bg-white/[0.04] border border-stone-200/75 dark:border-white/10 p-2.5">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-1.5 flex items-center gap-1.5">
                      <FileText size={10} className="text-[#c98c2e] dark:text-[#F5D99A]" />
                      Brief créatif
                    </div>
                    <div className="text-[11px] font-semibold text-stone-900 dark:text-stone-100">
                      {activeVariation.brand} · Audio
                    </div>
                    <p className="text-[10px] text-stone-500 dark:text-stone-400 leading-relaxed mt-1">
                      Lancement mondial du casque sans fil. Direction lumineuse, contrastes corail et
                      typographie suisse.
                    </p>
                    <div className="flex flex-wrap gap-1 mt-2">
                      {['Social', 'Print A3', 'Web Hero'].map((tag) => (
                        <span
                          key={tag}
                          className="text-[8px] font-semibold px-1.5 py-0.5 rounded bg-stone-100 dark:bg-white/10 text-stone-600 dark:text-stone-300"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Asset Library */}
                <div className="pt-2.5 border-t border-stone-200/70 dark:border-white/10">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-2">
                    Bibliothèque d&apos;assets
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[
                      { src: CAMPAIGN_IMAGE, fb: 'abstract-orange.jpg', alt: 'Produit AURA ONE' },
                      { src: '/graphlab/abstract-orange.jpg', fb: 'abstract-orange.jpg', alt: 'Texture corail' },
                      { src: '/graphlab/art-3d-cubes.jpg', fb: 'art-3d-cubes.jpg', alt: 'Volume studio' },
                    ].map((asset, i) => (
                      <div
                        key={i}
                        className="h-12 rounded-lg overflow-hidden border border-stone-200/70 dark:border-white/10 bg-stone-100 dark:bg-stone-900"
                      >
                        <img
                          src={asset.src}
                          onError={fallbackImage(asset.fb)}
                          alt={asset.alt}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* CENTRAL VISUAL COMPOSITION AREA — 5-Step Transformation (1 Idea -> 6 Formats) */}
              <div className="md:col-span-6 rounded-2xl bg-[#F8F6F2] dark:bg-[#11100E] border border-stone-200/80 dark:border-white/10 p-3.5 sm:p-4 flex flex-col justify-between gap-3 relative overflow-hidden">
                {/* Step 2 Brand Identity Ribbon (reveals at step >= 2) */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/95 dark:bg-[#1b1916] border border-[#F5D99A]/70 dark:border-[#F5D99A]/25 shadow-xs transition-all duration-500 ${
                    showBrandBar
                      ? 'opacity-100 translate-y-0'
                      : 'opacity-0 -translate-y-2 pointer-events-none'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold tracking-tight text-stone-900 dark:text-white">
                      {activeVariation.brand}
                    </span>
                    <span className="text-[10px] text-stone-400">·</span>
                    <span className="text-[10px] text-stone-500 dark:text-stone-300">
                      Manrope Bold / Light
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {activeVariation.swatches.map((hex) => (
                      <span
                        key={hex}
                        title={hex}
                        className="w-3.5 h-3.5 rounded-full border border-black/15 dark:border-white/20 shadow-xs"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* Stage switching smoothly between Step 1-2 (Hero Original Concept) and Step 3-5 (6 Adapted Formats) */}
                {!showMultiFormats ? (
                  /* STEP 1 & 2: Single Large Original Campaign Concept Visual */
                  <div className="flex-1 flex items-center justify-center py-2">
                    <div
                      className={`w-full rounded-2xl bg-gradient-to-br ${activeVariation.heroGradient} border border-white dark:border-white/15 shadow-xl p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-5 transition-all duration-500`}
                    >
                      <div className="flex-1">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-widest mb-3 ${activeVariation.badgeBg}`}
                        >
                          Concept Maître · 16:9
                        </span>
                        <div className="text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-white leading-[1.08]">
                          {activeVariation.brand}
                        </div>
                        <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 mt-1.5 font-light">
                          {activeVariation.tagline}
                        </p>
                        <div
                          className={`mt-4 flex items-center gap-2 text-[10px] font-medium text-stone-600 dark:text-stone-300 transition-opacity duration-500 ${
                            showBrandBar ? 'opacity-100' : 'opacity-0'
                          }`}
                        >
                          <Sparkles size={12} className="text-[#FF6B4A]" />
                          Prêt à décliner sur 6 supports…
                        </div>
                      </div>

                      <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-2xl overflow-hidden shadow-2xl border-2 border-white/85 dark:border-white/15 shrink-0 bg-stone-900">
                        <img
                          src={CAMPAIGN_IMAGE}
                          onError={fallbackImage('abstract-orange.jpg')}
                          alt="Concept visuel principal AURA ONE"
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  /* STEP 3, 4 & 5: Multi-Format Editorial Campaign Grid (All 6 Requested Formats) */
                  <div className="grid grid-cols-2 sm:grid-cols-12 gap-2.5 flex-1 content-center">
                    {/* 1. Website Banner — 16:9 */}
                    <div className="col-span-2 sm:col-span-7 rounded-xl bg-white dark:bg-[#1b1916] border border-stone-200/80 dark:border-white/10 p-2.5 flex flex-col gap-1.5 shadow-sm transition-all duration-500">
                      <div className="flex items-center justify-between text-[9px] text-stone-500 dark:text-stone-400">
                        <span className="font-semibold text-stone-800 dark:text-stone-100">
                          Bannière Web · 16:9
                        </span>
                        {showApproval ? (
                          <CheckCircle2 size={11} className="text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <span>1920×1080</span>
                        )}
                      </div>
                      <div
                        className={`h-24 rounded-lg bg-gradient-to-r ${activeVariation.heroGradient} p-3 flex items-center justify-between gap-2 overflow-hidden`}
                      >
                        <div>
                          <span
                            className={`inline-block text-[7px] font-bold uppercase px-1.5 py-0.5 rounded-full ${activeVariation.badgeBg}`}
                          >
                            {activeVariation.brand}
                          </span>
                          <div className="text-xs font-semibold text-stone-900 dark:text-white mt-1 leading-tight">
                            {activeVariation.tagline}
                          </div>
                        </div>
                        <img
                          src={CAMPAIGN_IMAGE}
                          onError={fallbackImage('abstract-orange.jpg')}
                          alt="Bannière Web 16:9"
                          loading="lazy"
                          className="w-16 h-16 rounded-lg object-cover shadow-md border border-white/80 shrink-0"
                        />
                      </div>
                    </div>

                    {/* 2. Instagram Square Post — 1:1 */}
                    <div className="col-span-1 sm:col-span-5 rounded-xl bg-white dark:bg-[#1b1916] border border-stone-200/80 dark:border-white/10 p-2.5 flex flex-col gap-1.5 shadow-sm transition-all duration-500">
                      <div className="flex items-center justify-between text-[9px] text-stone-500 dark:text-stone-400">
                        <span className="font-semibold text-stone-800 dark:text-stone-100 truncate">
                          Post IG · 1:1
                        </span>
                        {showApproval ? (
                          <CheckCircle2 size={11} className="text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <span>1080×1080</span>
                        )}
                      </div>
                      <div
                        className={`h-24 rounded-lg bg-gradient-to-tr ${activeVariation.heroGradient} relative overflow-hidden p-2.5 flex flex-col justify-between`}
                      >
                        <img
                          src={CAMPAIGN_IMAGE}
                          onError={fallbackImage('abstract-orange.jpg')}
                          alt="Post Instagram 1:1"
                          loading="lazy"
                          className="absolute right-1.5 bottom-1.5 w-14 h-14 rounded-lg object-cover shadow-sm border border-white/70"
                        />
                        <span className="text-[8px] font-bold uppercase tracking-wider text-stone-700 dark:text-stone-200 relative z-10">
                          {activeVariation.brand}
                        </span>
                        <span className="text-[10px] font-semibold text-stone-900 dark:text-white max-w-[55%] leading-tight relative z-10">
                          Nouveau design
                        </span>
                      </div>
                    </div>

                    {/* 3. Instagram Story — 9:16 */}
                    <div className="col-span-1 sm:col-span-3 rounded-xl bg-white dark:bg-[#1b1916] border border-stone-200/80 dark:border-white/10 p-2 flex flex-col gap-1.5 shadow-sm">
                      <div className="flex items-center justify-between text-[8px] text-stone-500 dark:text-stone-400">
                        <span className="font-semibold text-stone-800 dark:text-stone-100 truncate">
                          Story · 9:16
                        </span>
                        {showApproval && (
                          <CheckCircle2 size={10} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <div
                        className={`h-28 rounded-lg bg-gradient-to-b ${activeVariation.heroGradient} p-2 flex flex-col justify-between overflow-hidden`}
                      >
                        <div className="flex gap-0.5">
                          <span className="h-0.5 flex-1 bg-stone-900 dark:bg-white rounded-full" />
                          <span className="h-0.5 flex-1 bg-stone-900/25 dark:bg-white/25 rounded-full" />
                        </div>
                        <img
                          src={CAMPAIGN_IMAGE}
                          onError={fallbackImage('abstract-orange.jpg')}
                          alt="Story Instagram 9:16"
                          loading="lazy"
                          className="w-full h-14 rounded-md object-cover shadow-xs"
                        />
                        <span className="text-[8px] font-bold text-stone-900 dark:text-white text-center truncate">
                          {activeVariation.brand}
                        </span>
                      </div>
                    </div>

                    {/* 4. Vertical Reel Cover — 9:16 */}
                    <div className="col-span-1 sm:col-span-3 rounded-xl bg-white dark:bg-[#1b1916] border border-stone-200/80 dark:border-white/10 p-2 flex flex-col gap-1.5 shadow-sm">
                      <div className="flex items-center justify-between text-[8px] text-stone-500 dark:text-stone-400">
                        <span className="font-semibold text-stone-800 dark:text-stone-100 truncate">
                          Reel · 9:16
                        </span>
                        {showApproval && (
                          <CheckCircle2 size={10} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <div className="h-28 rounded-lg bg-stone-900 relative overflow-hidden p-2 flex flex-col justify-between text-white">
                        <img
                          src={CAMPAIGN_IMAGE}
                          onError={fallbackImage('abstract-orange.jpg')}
                          alt="Couverture Reel 9:16"
                          loading="lazy"
                          className="absolute inset-0 w-full h-full object-cover opacity-65"
                        />
                        <span className="relative z-10 self-start px-1.5 py-0.5 rounded bg-[#FF6B4A] text-white text-[7px] font-bold">
                          REEL
                        </span>
                        <span className="relative z-10 text-[9px] font-semibold leading-tight">
                          {activeVariation.brand}
                        </span>
                      </div>
                    </div>

                    {/* 5. Advertising Poster — A3 */}
                    <div className="col-span-1 sm:col-span-3 rounded-xl bg-white dark:bg-[#1b1916] border border-stone-200/80 dark:border-white/10 p-2 flex flex-col gap-1.5 shadow-sm">
                      <div className="flex items-center justify-between text-[8px] text-stone-500 dark:text-stone-400">
                        <span className="font-semibold text-stone-800 dark:text-stone-100 truncate">
                          Affiche · A3
                        </span>
                        {showApproval && (
                          <CheckCircle2 size={10} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <div
                        className={`h-28 rounded-lg ${activeVariation.posterBg} border border-stone-200/70 dark:border-white/10 p-2 flex flex-col justify-between`}
                      >
                        <img
                          src={CAMPAIGN_IMAGE}
                          onError={fallbackImage('abstract-orange.jpg')}
                          alt="Affiche publicitaire A3"
                          loading="lazy"
                          className="w-full h-14 rounded object-cover"
                        />
                        <div>
                          <div className="text-[8px] font-bold uppercase tracking-wider text-stone-900 dark:text-white truncate">
                            {activeVariation.brand}
                          </div>
                          <div className="text-[7px] text-stone-500 dark:text-stone-400">
                            Print 300 dpi
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 6. Social Advertising Carousel — 4:5 */}
                    <div className="col-span-1 sm:col-span-3 rounded-xl bg-white dark:bg-[#1b1916] border border-stone-200/80 dark:border-white/10 p-2 flex flex-col gap-1.5 shadow-sm">
                      <div className="flex items-center justify-between text-[8px] text-stone-500 dark:text-stone-400">
                        <span className="font-semibold text-stone-800 dark:text-stone-100 truncate">
                          Carrousel · 4:5
                        </span>
                        {showApproval && (
                          <CheckCircle2 size={10} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <div
                        className={`h-28 rounded-lg bg-gradient-to-br ${activeVariation.heroGradient} p-2 flex flex-col justify-between`}
                      >
                        <div className="flex justify-between items-center text-[7px] font-bold text-stone-700 dark:text-stone-200">
                          <span>01 / 04</span>
                          <span>4:5</span>
                        </div>
                        <img
                          src="/graphlab/abstract-orange.jpg"
                          alt="Carrousel social 4:5"
                          loading="lazy"
                          className="w-full h-12 rounded object-cover"
                        />
                        <div className="flex justify-center gap-1">
                          <span className="w-2.5 h-1 rounded-full bg-stone-900 dark:bg-white" />
                          <span className="w-1 h-1 rounded-full bg-stone-400" />
                          <span className="w-1 h-1 rounded-full bg-stone-400" />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Bottom Status Strip inside Canvas */}
                <div className="flex items-center justify-between text-[10px] text-stone-500 dark:text-stone-400 px-1 pt-1 border-t border-stone-200/70 dark:border-white/10">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F5D99A]" />
                    {currentStep === 1 && 'Étape 1 · Concept original'}
                    {currentStep === 2 && 'Étape 2 · Identité & palette appliquées'}
                    {currentStep === 3 && 'Étape 3 · Déclinaison automatique en 6 formats'}
                    {currentStep === 4 && 'Étape 4 · Vue globale de la campagne'}
                    {currentStep === 5 && 'Étape 5 · Tous les formats validés pour diffusion'}
                  </span>
                  <span className="font-semibold text-stone-700 dark:text-stone-200">
                    {showOverviewExtras ? '6 / 6 supports synchronisés' : 'Cohérence de marque'}
                  </span>
                </div>
              </div>

              {/* RIGHT PANEL: Brand Kit, Typography, AI Suggestions & Export */}
              <div className="md:col-span-3 rounded-2xl bg-stone-50/95 dark:bg-[#1d1b18] border border-stone-200/80 dark:border-white/10 p-3 flex flex-col justify-between gap-3">
                <div className="flex flex-col gap-3">
                  {/* Brand Kit */}
                  <div>
                    <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-2 flex items-center justify-between">
                      <span>Kit de marque</span>
                      <Palette size={10} className="text-[#c98c2e] dark:text-[#F5D99A]" />
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 mb-2">
                      {activeVariation.swatches.map((hex) => (
                        <div
                          key={hex}
                          className="h-7 rounded-lg border border-black/10 dark:border-white/15 shadow-xs"
                          style={{ backgroundColor: hex }}
                          title={hex}
                        />
                      ))}
                    </div>
                    <div className="rounded-xl bg-white dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 px-2.5 py-2 flex items-center justify-between text-[10px]">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-stone-800 dark:text-stone-100">
                        <Type size={11} className="text-stone-400" />
                        Manrope
                      </span>
                      <span className="text-stone-400">Display &amp; UI</span>
                    </div>
                  </div>

                  {/* AI-Assisted Creative Suggestions */}
                  <div className="pt-2.5 border-t border-stone-200/70 dark:border-white/10">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-2 flex items-center gap-1.5">
                      <Wand2 size={10} className="text-[#c98c2e] dark:text-[#F5D99A]" />
                      Suggestions IA
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <div className="rounded-xl bg-white dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 p-2 text-[10px]">
                        <div className="font-semibold text-stone-800 dark:text-stone-100">
                          Accroche courte 9:16
                        </div>
                        <div className="text-[9px] text-stone-500 dark:text-stone-400 mt-0.5">
                          « Ressentez chaque silence. »
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#FFF0D7]/60 dark:bg-[#F5D99A]/12 border border-[#F5D99A]/80 dark:border-[#F5D99A]/25 p-2 text-[10px]">
                        <div className="font-semibold text-stone-900 dark:text-[#FFF0D7]">
                          Contraste Print A3
                        </div>
                        <div className="text-[9px] text-stone-600 dark:text-stone-300 mt-0.5">
                          Profil CMJN optimisé automatiquement.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Export Formats Control */}
                <div className="pt-2.5 border-t border-stone-200/70 dark:border-white/10">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400 mb-1.5">
                    Export multiformat
                  </div>
                  <div className="rounded-xl bg-white dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10 px-2.5 py-2 flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-stone-800 dark:text-stone-100">
                      PNG · PDF · MP4
                    </span>
                    <span
                      className={`text-[9px] font-bold ${
                        showApproval
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-stone-400'
                      }`}
                    >
                      {showApproval ? 'Prêt' : '6 fichiers'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM AREA — Full-Width Horizontal CTA Banner (Exact GraphLabs Structure) */}
        <div className="campaign-copy mat-surface rounded-[1.75rem] p-5 sm:p-6 md:px-8 border border-[#F5D99A]/85 dark:border-[#F5D99A]/30 bg-gradient-to-r from-white/95 via-[#FFF0D7]/70 to-[#F5D99A]/35 dark:from-[#171512] dark:via-[#221c14] dark:to-[#F5D99A]/15 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-5 shadow-lg">
          <div className="flex items-center gap-4">
            <span className="w-12 h-12 rounded-2xl bg-[#FFF0D7] dark:bg-[#F5D99A]/25 border border-[#F5D99A] flex items-center justify-center text-stone-900 dark:text-[#FFF0D7] shrink-0 shadow-xs">
              <Megaphone size={20} />
            </span>
            <div>
              <div className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                Prêt à lancer votre prochaine campagne ?
              </div>
              <div className="text-sm text-stone-500 dark:text-stone-400 font-light">
                Transformez une idée en une campagne visuelle complète avec Campaign.
              </div>
            </div>
          </div>

          <Link
            to="/apps/campaign"
            className="btn-primary magnetic-btn group px-9 py-4 rounded-2xl text-sm md:text-base font-semibold inline-flex items-center justify-center gap-3 shrink-0 active:scale-[0.98]"
          >
            <span>Découvrir Campaign</span>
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
