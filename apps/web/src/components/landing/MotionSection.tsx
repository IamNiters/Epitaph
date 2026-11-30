import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  ArrowRight,
  Captions,
  CheckCircle2,
  Clapperboard,
  Film,
  Music,
  Play,
  Scissors,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Type,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react'

gsap.registerPlugin(ScrollTrigger)

type AspectRatio = '16:9' | '9:16' | '1:1'
type SidebarTab = 'media' | 'effects' | 'text'

const FEATURES = [
  {
    title: 'Montage multipiste',
    detail: 'Assemblez vos vidéos, sons et effets sur une timeline intuitive.',
    icon: Film,
  },
  {
    title: 'Reels & formats sociaux',
    detail: 'Créez des contenus adaptés aux formats verticaux et horizontaux.',
    icon: Smartphone,
  },
  {
    title: 'Montage assisté par IA',
    detail: 'Accélérez votre création avec des sous-titres et des outils intelligents.',
    icon: Sparkles,
  },
]

const CLIPS = [
  {
    id: 'clip-1',
    name: 'Ouverture_Ville.mov',
    duration: '06s',
    image: '/graphlab/cyberpunk-city.jpg',
    title: 'OUVERTURE · SCÈNE 01',
    subtitle: 'Une nouvelle vision créative prend vie.',
    accent: 'from-[#F5B7C7] to-[#FFC6AE]',
  },
  {
    id: 'clip-2',
    name: 'Studio_Lumiere.mov',
    duration: '07s',
    image: '/graphlab/abstract-orange.jpg',
    title: 'ÉDITION AUTOMNE 26',
    subtitle: 'Donnez du rythme à chaque plan.',
    accent: 'from-[#A9D9F5] to-[#C8B5F5]',
  },
  {
    id: 'clip-3',
    name: 'Sequence_Finale.mp4',
    duration: '07s',
    image: '/graphlab/moodboard-blue.jpg',
    isVideo: true,
    title: 'EPITAPH MOTION',
    subtitle: 'Prêt pour Reels, Shorts et YouTube 4K.',
    accent: 'from-[#F5D99A] to-[#F5B7C7]',
  },
] as const

const MEDIA_LIBRARY = [
  { name: 'Ouverture_Ville.mov', meta: '4K · 06s', src: '/graphlab/cyberpunk-city.jpg' },
  { name: 'Studio_Lumiere.mov', meta: '4K · 07s', src: '/graphlab/abstract-orange.jpg' },
  { name: 'Moodboard_Plan.mov', meta: '4K · 05s', src: '/graphlab/moodboard-blue.jpg' },
  { name: 'Volumes_3D.mov', meta: '4K · 04s', src: '/graphlab/art-3d-cubes.jpg' },
]

const WAVEFORM_BARS = [
  28, 46, 36, 72, 60, 88, 52, 42, 78, 92, 64, 48, 84, 58, 40, 74, 96, 66, 54, 82, 44, 62, 86, 50,
  38, 70, 90, 56, 46, 76, 60, 34,
]

function formatTimecode(progress: number): string {
  const totalSeconds = Math.max(0, Math.min(20, progress * 20))
  const sec = Math.floor(totalSeconds)
  const frames = Math.floor((totalSeconds - sec) * 24)
  return `00:00:${String(sec).padStart(2, '0')}:${String(frames).padStart(2, '0')}`
}

export function MotionSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>('media')
  const [manualRatio, setManualRatio] = useState<AspectRatio | null>(null)
  const [scrollProgress, setScrollProgress] = useState<number>(0.18)

  useEffect(() => {
    const el = sectionRef.current
    if (!el) return

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        setScrollProgress(0.84)
        return
      }

      // Entrance animations
      gsap.fromTo(
        '.motion-title',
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
        '.motion-copy',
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
        '.motion-feature-card',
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
        '.motion-window',
        { y: 45, opacity: 0, scale: 0.97 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '.motion-window',
            start: 'top 78%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      // Subtle horizontal parallax on the timeline/timecode background
      gsap.fromTo(
        '.motion-timeline-bg',
        { x: -28 },
        {
          x: 28,
          ease: 'none',
          scrollTrigger: {
            trigger: el,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 1.2,
          },
        },
      )

      // Scroll-linked video editing choreography: playhead -> frames -> overlay -> 16:9 to 9:16 -> export ready
      ScrollTrigger.create({
        trigger: '.motion-window',
        start: 'top 72%',
        end: 'bottom 22%',
        scrub: 0.6,
        onUpdate: (self) => {
          setScrollProgress(self.progress)
        },
      })
    }, el)

    return () => ctx.revert()
  }, [])

  // Derived synchronized editing state
  const playheadPct = 8 + scrollProgress * 82 // 8% -> 90%
  const activeClipIndex = scrollProgress < 0.34 ? 0 : scrollProgress < 0.68 ? 1 : 2
  const activeClip = CLIPS[activeClipIndex]
  const showOverlay = scrollProgress >= 0.22
  const autoRatio: AspectRatio = scrollProgress >= 0.52 ? '9:16' : '16:9'
  const effectiveRatio: AspectRatio = manualRatio ?? autoRatio
  const exportReady = scrollProgress >= 0.78

  return (
    <section
      ref={sectionRef}
      id="app-motion"
      aria-labelledby="motion-heading"
      className="w-full relative z-20 py-24 md:py-32 px-4 md:px-8 overflow-hidden bg-[#FAF8F9] dark:bg-[#110E10]"
    >
      {/* Unique Timeline & Timecode Background Pattern (subtle horizontal scroll parallax) */}
      <div
        aria-hidden="true"
        className="motion-timeline-bg bg-motion-timeline pointer-events-none absolute inset-y-0 -inset-x-12 opacity-90"
      />

      {/* Soft Cinematic Rose Ambient Illumination */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[20%] right-[8%] w-[560px] h-[560px] rounded-full blur-3xl bg-[#F5B7C7]/24 dark:bg-[#F5B7C7]/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-[12%] left-[8%] w-[460px] h-[460px] rounded-full blur-3xl bg-[#FCE4EB]/45 dark:bg-[#F5B7C7]/8"
      />

      <div className="max-w-7xl mx-auto flex flex-col gap-12 relative z-10">
        {/* TOP AREA — Matching GraphLabs exact hierarchy & proportions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-end">
          {/* Left: Large Application Name + Short Headline + Concise Description */}
          <div className="motion-copy lg:col-span-6 flex flex-col items-start">
            <div className="overflow-hidden mb-3">
              <h2
                id="motion-heading"
                className="motion-title motion-title-shimmer text-5xl md:text-6xl xl:text-7xl font-semibold tracking-tighter leading-[1.02] inline-flex items-center gap-3.5"
              >
                <span>Motion</span>
                <span
                  aria-hidden="true"
                  className="inline-block w-3 h-3 rounded-full bg-[#F5B7C7] shadow-[0_0_20px_rgba(245,183,199,0.95)] animate-pulse"
                />
              </h2>
            </div>

            <p className="text-2xl md:text-3xl font-medium tracking-tight text-stone-800 dark:text-stone-200 leading-tight mb-4">
              Donnez du rythme à vos créations.
            </p>

            <p className="text-base md:text-lg text-stone-600 dark:text-stone-400 font-light leading-relaxed max-w-xl">
              Montez vos vidéos, créez des Reels et donnez vie à vos histoires depuis un studio de
              montage en ligne.
            </p>
          </div>

          {/* Right: Three small floating feature cards aligned horizontally */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {FEATURES.map((feat) => {
              const Icon = feat.icon
              return (
                <div
                  key={feat.title}
                  className="motion-feature-card mat-surface rounded-2xl p-4 border border-stone-200/75 dark:border-white/10 flex flex-col gap-3"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#FCE4EB] dark:bg-[#F5B7C7]/20 border border-[#F5B7C7] dark:border-[#F5B7C7]/35 flex items-center justify-center text-stone-900 dark:text-[#F5B7C7]">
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

        {/* CENTER AREA — Professional Browser Video Editing Studio (DaVinci / Premiere / CapCut inspired) */}
        <div className="motion-window">
          <div className="mat-surface rounded-[2.25rem] p-3.5 md:p-5 border border-[#F5B7C7]/70 dark:border-[#F5B7C7]/25 shadow-2xl overflow-hidden relative bg-[#18161A] text-stone-100">
            {/* Top Editing Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 mb-3.5 border-b border-white/10 px-1">
              <div className="flex items-center gap-2.5">
                <div className="flex gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                  <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
                </div>

                <span className="ml-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F5B7C7]/20 border border-[#F5B7C7]/50 text-[#FCE4EB] text-[11px] font-semibold">
                  <Clapperboard size={12} />
                  Motion
                </span>

                <span className="text-xs font-medium text-stone-400 hidden sm:inline">
                  Film_Lancement_Automne.mot
                </span>
              </div>

              {/* Aspect Ratio Selector (16:9, 9:16, 1:1) */}
              <div
                role="group"
                aria-label="Format vidéo"
                className="flex items-center gap-1 p-1 rounded-xl bg-white/[0.05] border border-white/10"
              >
                {(['16:9', '9:16', '1:1'] as const).map((ratio) => {
                  const isAct = effectiveRatio === ratio
                  return (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setManualRatio(ratio)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-all ${
                        isAct
                          ? 'bg-[#F5B7C7] text-stone-950 shadow-xs'
                          : 'text-stone-400 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {ratio === '9:16' ? '9:16 Reels' : ratio}
                    </button>
                  )
                })}
              </div>

              {/* Export Status & Button */}
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-semibold border transition-all duration-500 ${
                    exportReady
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300 opacity-100 translate-y-0'
                      : 'bg-white/[0.04] border-white/10 text-stone-400 opacity-75'
                  }`}
                >
                  <CheckCircle2 size={11} />
                  {exportReady ? 'Prêt à exporter' : '4K · 60 ips'}
                </span>
                <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-stone-950 text-[10px] font-semibold">
                  <Upload size={11} />
                  Exporter
                </span>
              </div>
            </div>

            {/* Upper Editor Panes: Media Library + Cinematic Monitor + Video Inspector */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch mb-3.5">
              {/* LEFT SIDEBAR: Media Library, Effects & Text */}
              <div className="hidden md:flex md:col-span-3 flex-col justify-between rounded-2xl bg-[#121115] border border-white/10 p-3 gap-3">
                <div>
                  <div className="grid grid-cols-3 gap-1 p-0.5 rounded-xl bg-white/[0.05] mb-3">
                    {(
                      [
                        { id: 'media', label: 'Médias' },
                        { id: 'effects', label: 'Effets' },
                        { id: 'text', label: 'Texte' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setSidebarTab(tab.id)}
                        className={`py-1 rounded-lg text-[10px] font-semibold transition-colors ${
                          sidebarTab === tab.id
                            ? 'bg-white/15 text-white'
                            : 'text-stone-400 hover:text-stone-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {sidebarTab === 'media' && (
                    <div className="grid grid-cols-2 gap-2">
                      {MEDIA_LIBRARY.map((item) => (
                        <div
                          key={item.name}
                          className="rounded-xl overflow-hidden bg-white/[0.04] border border-white/10 group/bin"
                        >
                          <div className="h-14 overflow-hidden relative">
                            <img
                              src={item.src}
                              alt={item.name}
                              loading="lazy"
                              className="w-full h-full object-cover opacity-85 group-hover/bin:scale-105 transition-transform duration-300"
                            />
                            <span className="absolute bottom-1 right-1 px-1 py-0.2 rounded bg-black/70 text-[8px] text-white/90">
                              {item.meta.split(' · ')[1]}
                            </span>
                          </div>
                          <div className="px-1.5 py-1 text-[9px] text-stone-300 truncate">
                            {item.name}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {sidebarTab === 'effects' && (
                    <div className="flex flex-col gap-1.5">
                      {[
                        { label: 'Fondu cinéma doux', badge: 'Transition' },
                        { label: 'Zoom dynamique IA', badge: 'Mouvement' },
                        { label: 'Grain pellicule 35 mm', badge: 'Filtre' },
                        { label: 'Étalonnage Rose Doux', badge: 'LUT' },
                      ].map((fx) => (
                        <div
                          key={fx.label}
                          className="rounded-xl bg-white/[0.04] border border-white/10 px-2.5 py-2 flex items-center justify-between text-[10px]"
                        >
                          <span className="text-stone-200 font-medium">{fx.label}</span>
                          <span className="text-[8px] px-1.5 py-0.5 rounded bg-[#F5B7C7]/20 text-[#F5B7C7] font-semibold">
                            {fx.badge}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {sidebarTab === 'text' && (
                    <div className="flex flex-col gap-1.5">
                      {[
                        'Titre éditorial animé',
                        'Sous-titres auto (FR)',
                        'Bandeau inférieur',
                        'Générique de fin',
                      ].map((preset) => (
                        <div
                          key={preset}
                          className="rounded-xl bg-white/[0.04] border border-white/10 px-2.5 py-2 flex items-center gap-2 text-[10px] text-stone-200"
                        >
                          <Type size={11} className="text-[#F5B7C7]" />
                          <span>{preset}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* AI Tools Mini Footer */}
                <div className="pt-2.5 border-t border-white/10 flex items-center justify-between text-[10px] text-stone-400">
                  <span className="inline-flex items-center gap-1 text-[#F5B7C7] font-medium">
                    <Wand2 size={11} /> Sous-titres IA actifs
                  </span>
                  <span>FR</span>
                </div>
              </div>

              {/* CENTRAL CINEMATIC VIDEO PREVIEW MONITOR */}
              <div className="md:col-span-6 rounded-2xl bg-[#0D0C10] border border-white/10 p-4 flex flex-col justify-between gap-3 relative overflow-hidden min-h-[330px]">
                {/* Monitor Top Bar */}
                <div className="flex items-center justify-between text-[10px] text-stone-400">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.07] text-stone-200 font-medium">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F5B7C7]" />
                    {effectiveRatio === '9:16'
                      ? 'Reels Vertical · 1080×1920'
                      : effectiveRatio === '1:1'
                        ? 'Carré Social · 1080×1080'
                        : 'Master Cinéma · 3840×2160'}
                  </span>
                  <span className="font-mono text-[11px] text-[#F5B7C7] tabular-nums">
                    {formatTimecode(scrollProgress)}
                  </span>
                </div>

                {/* Responsive Aspect-Transitioning Cinematic Frame */}
                <div className="flex-1 flex items-center justify-center py-1">
                  <div
                    className={`relative rounded-xl overflow-hidden border border-white/20 shadow-[0_18px_45px_rgba(0,0,0,0.65)] transition-all duration-700 ease-out bg-black ${
                      effectiveRatio === '9:16'
                        ? 'w-[152px] h-[254px]'
                        : effectiveRatio === '1:1'
                          ? 'w-[225px] h-[225px]'
                          : 'w-full max-w-[440px] h-[238px]'
                    }`}
                  >
                    {activeClipIndex === 2 ? (
                      <video
                        src="/graphlab/demo-video-1.mp4"
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={activeClip.image}
                        alt={activeClip.name}
                        className="w-full h-full object-cover transition-all duration-500 scale-[1.03]"
                      />
                    )}

                    {/* Subtle cinematic letterbox & vignette */}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />

                    {/* Animated Text Overlay */}
                    <div
                      className={`absolute top-3 left-3 right-3 flex items-center justify-between transition-all duration-500 ${
                        showOverlay ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'
                      }`}
                    >
                      <span className="px-2 py-0.5 rounded-md bg-[#F5B7C7] text-stone-950 text-[8px] font-bold uppercase tracking-wider shadow-md">
                        {activeClip.title}
                      </span>
                      {effectiveRatio === '9:16' && (
                        <span className="px-1.5 py-0.5 rounded bg-black/60 text-white text-[8px] font-semibold">
                          REEL
                        </span>
                      )}
                    </div>

                    {/* Auto Subtitles Bar */}
                    <div
                      className={`absolute bottom-3 left-2.5 right-2.5 text-center transition-all duration-500 ${
                        showOverlay ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
                      }`}
                    >
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-black/75 backdrop-blur-md text-white text-[10px] font-medium leading-tight border border-white/10">
                        {activeClip.subtitle}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Transport & Playback Controls */}
                <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                  <div className="flex items-center gap-2 text-stone-400">
                    <SkipBack size={13} />
                    <span className="w-7 h-7 rounded-full bg-white text-stone-950 flex items-center justify-center shadow-sm">
                      <Play size={12} className="fill-stone-950 ml-0.5" />
                    </span>
                    <SkipForward size={13} />
                  </div>

                  <div className="flex items-center gap-2 text-[10px] text-stone-400">
                    <Scissors size={12} className="hover:text-white transition-colors" />
                    <Captions size={12} className="text-[#F5B7C7]" />
                    <Volume2 size={12} />
                    {/* Live Audio VU Meter */}
                    <div className="hidden sm:flex items-center gap-0.5 h-3">
                      {[0.4, 0.7, 0.9, 0.65, 0.85, 0.5].map((v, i) => (
                        <span
                          key={i}
                          className="w-0.5 rounded-full bg-[#F5B7C7] transition-all duration-150"
                          style={{
                            height: `${Math.round(
                              4 + v * (6 + Math.sin(scrollProgress * 18 + i) * 3),
                            )}px`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* RIGHT INSPECTOR: Video Properties & Export Settings */}
              <div className="hidden md:flex md:col-span-3 flex-col justify-between rounded-2xl bg-[#121115] border border-white/10 p-3 gap-3">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-stone-200 pb-2 border-b border-white/10">
                    <span className="inline-flex items-center gap-1.5">
                      <SlidersHorizontal size={12} className="text-[#F5B7C7]" />
                      Inspecteur vidéo
                    </span>
                    <span className="text-stone-500">LUT</span>
                  </div>

                  {[
                    { label: 'Exposition', value: '+0,30', pct: '64%' },
                    { label: 'Contraste', value: '+14', pct: '58%' },
                    { label: 'Vitesse', value: '1,0×', pct: '50%' },
                  ].map((prop) => (
                    <div key={prop.label} className="flex flex-col gap-1">
                      <div className="flex justify-between text-[10px] text-stone-400">
                        <span>{prop.label}</span>
                        <span className="text-stone-200 font-medium">{prop.value}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#F5B7C7] to-[#FCE4EB]"
                          style={{ width: prop.pct }}
                        />
                      </div>
                    </div>
                  ))}

                  <div className="rounded-xl bg-white/[0.04] border border-white/10 p-2.5 mt-1">
                    <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400">
                      Audio IA
                    </div>
                    <div className="text-[11px] font-medium text-stone-200 mt-0.5">
                      Voix claire · -14 LUFS
                    </div>
                  </div>
                </div>

                {/* Export Settings Box */}
                <div className="rounded-xl bg-[#F5B7C7]/12 border border-[#F5B7C7]/35 p-2.5">
                  <div className="flex items-center justify-between text-[9px] font-bold uppercase tracking-wider text-[#F5B7C7]">
                    <span>Exportation</span>
                    <span>H.265</span>
                  </div>
                  <div className="text-[11px] font-semibold text-white mt-0.5">
                    {effectiveRatio === '9:16'
                      ? 'Reels · 1080×1920'
                      : effectiveRatio === '1:1'
                        ? 'Post · 1080×1080'
                        : 'Master · 3840×2160'}
                  </div>
                  <div className="text-[9px] text-stone-300 mt-0.5">60 ips · Sous-titres gravés</div>
                </div>
              </div>
            </div>

            {/* BOTTOM MULTITRACK TIMELINE */}
            <div className="rounded-2xl bg-[#121115] border border-white/10 p-3.5 relative overflow-hidden">
              {/* Timecode Ruler */}
              <div className="flex items-center justify-between text-[9px] font-mono text-stone-500 pl-12 pr-2 pb-2 mb-2 border-b border-white/10">
                <span>00:00</span>
                <span>00:05</span>
                <span>00:10</span>
                <span>00:15</span>
                <span>00:20</span>
              </div>

              {/* Moving Timeline Playhead */}
              <div
                aria-hidden="true"
                className="motion-studio-playhead pointer-events-none absolute top-2 bottom-2 w-0.5 bg-[#F5B7C7] z-20 shadow-[0_0_12px_rgba(245,183,199,0.9)]"
                style={{ left: `calc(48px + (100% - 64px) * ${playheadPct / 100})` }}
              >
                <span className="block w-3 h-3 -ml-[5px] -mt-1 rounded-b-full bg-[#F5B7C7] border border-white shadow-sm" />
              </div>

              <div className="flex flex-col gap-2">
                {/* Track T1: Titles & Auto-Subtitles */}
                <div className="flex items-center gap-2.5">
                  <span className="w-9 text-[9px] font-bold uppercase text-stone-400 shrink-0">
                    T1
                  </span>
                  <div className="flex-1 h-6 bg-white/[0.04] rounded-lg relative flex items-center gap-2 px-1.5">
                    <div className="h-4.5 w-[24%] rounded-md bg-[#C8B5F5]/80 border border-[#C8B5F5] px-2 flex items-center text-[9px] font-semibold text-stone-950 truncate">
                      Titre animé
                    </div>
                    <div className="h-4.5 w-[52%] ml-[4%] rounded-md bg-[#F5B7C7]/85 border border-[#FCE4EB] px-2 flex items-center text-[9px] font-semibold text-stone-950 truncate">
                      Sous-titres auto IA (FR)
                    </div>
                  </div>
                </div>

                {/* Track V1: Video Clips with Real Thumbnail Previews */}
                <div className="flex items-center gap-2.5">
                  <span className="w-9 text-[9px] font-bold uppercase text-stone-400 shrink-0">
                    V1
                  </span>
                  <div className="flex-1 h-11 bg-white/[0.04] rounded-lg flex items-center gap-1.5 px-1.5">
                    {CLIPS.map((clip, idx) => {
                      const isCurrent = idx === activeClipIndex
                      return (
                        <div
                          key={clip.id}
                          className={`relative h-9 flex-1 rounded-lg overflow-hidden border transition-all duration-300 flex items-center justify-between px-2 ${
                            isCurrent
                              ? 'border-[#F5B7C7] ring-1 ring-[#F5B7C7]/60'
                              : 'border-white/15 opacity-80'
                          }`}
                        >
                          <img
                            src={clip.image}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 w-full h-full object-cover opacity-55"
                          />
                          <div
                            className={`absolute inset-0 bg-gradient-to-r ${clip.accent} opacity-30`}
                          />
                          <span className="relative z-10 text-[9px] font-semibold text-white drop-shadow truncate">
                            {clip.name}
                          </span>
                          <span className="relative z-10 text-[8px] font-mono text-white/90 bg-black/50 px-1 rounded">
                            {clip.duration}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Track A1: Reactive Audio Waveforms */}
                <div className="flex items-center gap-2.5">
                  <span className="w-9 text-[9px] font-bold uppercase text-stone-400 shrink-0 flex items-center gap-1">
                    <Music size={10} /> A1
                  </span>
                  <div className="flex-1 h-8 bg-white/[0.04] rounded-lg flex items-center gap-1.5 px-1.5">
                    <div className="h-6 flex-1 rounded-md bg-[#B9DCC4]/20 border border-[#B9DCC4]/45 px-2.5 flex items-center justify-between gap-2 overflow-hidden">
                      <span className="text-[9px] font-medium text-[#d5f0de] shrink-0 hidden sm:inline">
                        Bande_Son_Cinéma.wav
                      </span>
                      <div className="flex-1 flex items-center justify-between gap-[3px] h-4">
                        {WAVEFORM_BARS.map((heightPct, i) => {
                          const barPos = (i / (WAVEFORM_BARS.length - 1)) * 100
                          const dist = Math.abs(barPos - playheadPct)
                          const boost = dist < 12 ? 1.35 : dist < 24 ? 1.12 : 1
                          const active = barPos <= playheadPct
                          return (
                            <span
                              key={i}
                              className={`flex-1 max-w-[4px] rounded-full transition-all duration-150 ${
                                active ? 'bg-[#F5B7C7]' : 'bg-[#B9DCC4]/60'
                              }`}
                              style={{
                                height: `${Math.min(100, Math.round(heightPct * boost))}%`,
                              }}
                            />
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* BOTTOM AREA — Full-Width Horizontal CTA Banner (Exact GraphLabs Structure) */}
        <div className="motion-copy mat-surface rounded-[1.75rem] p-5 sm:p-6 md:px-8 border border-[#F5B7C7]/80 dark:border-[#F5B7C7]/30 bg-gradient-to-r from-white/95 via-[#FCE4EB]/65 to-[#F5B7C7]/35 dark:from-[#171316] dark:via-[#22171d] dark:to-[#F5B7C7]/15 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-5 shadow-lg">
          <div className="flex items-center gap-4">
            <span className="w-12 h-12 rounded-2xl bg-[#FCE4EB] dark:bg-[#F5B7C7]/25 border border-[#F5B7C7] flex items-center justify-center text-stone-900 dark:text-[#FCE4EB] shrink-0 shadow-xs">
              <Clapperboard size={20} />
            </span>
            <div>
              <div className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                Prêt à donner vie à vos vidéos ?
              </div>
              <div className="text-sm text-stone-500 dark:text-stone-400 font-light">
                Montez vos premières séquences et explorez Motion.
              </div>
            </div>
          </div>

          <Link
            to="/apps/motion"
            className="btn-primary magnetic-btn group px-9 py-4 rounded-2xl text-sm md:text-base font-semibold inline-flex items-center justify-center gap-3 shrink-0 active:scale-[0.98]"
          >
            <span>Découvrir Motion</span>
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
