import type { SyntheticEvent } from 'react'
import {
  Activity,
  Captions,
  CheckCircle2,
  Film,
  GraduationCap,
  Hash,
  Layers,
  Megaphone,
  MessagesSquare,
  MousePointer2,
  Music,
  Orbit,
  Palette,
  PenTool,
  Play,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'

export interface HeroEcosystemApp {
  id:
    | 'graphlabs'
    | 'layer'
    | 'forma'
    | 'motion'
    | 'campaign'
    | 'orbit'
    | 'aula'
    | 'collective'
  name: string
  subtitle: string
  tagline: string
  filename: string
  accent: string
  promptPlaceholder: string
  leftSatTitle: string
  leftSatDetail: string
  rightSatTitle: string
  rightSatDetail: string
  icon: LucideIcon
}

export const HERO_ECOSYSTEM_APPS: HeroEcosystemApp[] = [
  {
    id: 'graphlabs',
    name: 'GraphLabs',
    subtitle: 'IA Factory',
    tagline: 'Imaginez sans limites.',
    filename: 'Usine_Campagne_Produits.graph',
    accent: '#C8B5F5',
    promptPlaceholder: 'Décrivez un workflow IA multimodèles (Image 4K + Vidéo)...',
    leftSatTitle: 'GraphLabs · Flux IA',
    leftSatDetail: 'Nano Banana 2 → Kling 3.0',
    rightSatTitle: 'Sorties · 3 variantes',
    rightSatDetail: 'Prêtes pour Layer & Motion',
    icon: Sparkles,
  },
  {
    id: 'layer',
    name: 'Layer',
    subtitle: 'Édition graphique',
    tagline: 'Chaque détail compte.',
    filename: 'Portrait_Edition_26.lay',
    accent: '#FFC5B1',
    promptPlaceholder: 'Retouchez la lumière, un masque ou un calque 16-bit...',
    leftSatTitle: 'Layer · Calques',
    leftSatDetail: 'Masque sujet · Fusion 82 %',
    rightSatTitle: 'Avant / Après',
    rightSatDetail: 'Colorimétrie RAW active',
    icon: Layers,
  },
  {
    id: 'forma',
    name: 'Forma',
    subtitle: 'Design, Slides & Miro',
    tagline: 'Donnez forme à vos idées.',
    filename: 'Produit_Slides_Atelier.frm',
    accent: '#B2DBF5',
    promptPlaceholder: 'Créez un écran, une slide ou un tableau blanc partagé...',
    leftSatTitle: 'Forma · Auto-Layout',
    leftSatDetail: 'UI + Slides + Tableau blanc',
    rightSatTitle: 'En direct · 2 curseurs',
    rightSatDetail: 'Alice & Marc alignent la carte',
    icon: PenTool,
  },
  {
    id: 'motion',
    name: 'Motion',
    subtitle: 'Montage vidéo',
    tagline: 'Donnez du rythme à vos créations.',
    filename: 'Teaser_Reels_9x16.mot',
    accent: '#F5B7C7',
    promptPlaceholder: 'Montez une séquence, un Reel 9:16 ou des sous-titres IA...',
    leftSatTitle: 'Motion · Timeline',
    leftSatDetail: '3 pistes vidéo · Audio sync',
    rightSatTitle: 'Format · 16:9 → 9:16',
    rightSatDetail: 'Export Reels 60 ips prêt',
    icon: Film,
  },
  {
    id: 'campaign',
    name: 'Campaign',
    subtitle: 'Campagnes visuelles',
    tagline: 'Une idée. Tous vos formats.',
    filename: 'AURA_ONE_Campagne.cmp',
    accent: '#F5D99A',
    promptPlaceholder: 'Déclinez une identité sur 6 formats sociaux et print...',
    leftSatTitle: 'Campaign · AURA ONE',
    leftSatDetail: 'Brand Kit Corail & Abricot',
    rightSatTitle: '6 formats synchronisés',
    rightSatDetail: 'Web, IG, Story, Reel & A3',
    icon: Megaphone,
  },
  {
    id: 'orbit',
    name: 'Orbit',
    subtitle: 'Projets & Systèmes',
    tagline: 'Structurez vos idées. Donnez-leur vie.',
    filename: 'Projet_Atlas_Jeu.orb',
    accent: '#B9DFC5',
    promptPlaceholder: 'Planifiez un sprint, liez un doc ou simulez un système...',
    leftSatTitle: 'Orbit · Projet Atlas',
    leftSatDetail: 'Kanban ATL-142 · Wiki v2.4',
    rightSatTitle: 'Simulation · Stable',
    rightSatDetail: '+14,2 % équilibre · 0 goulot',
    icon: Orbit,
  },
  {
    id: 'aula',
    name: 'Aula',
    subtitle: 'Éducation collaborative',
    tagline: 'Apprendre autrement.',
    filename: 'Bachelor_Design_B3.aul',
    accent: '#F5E5AD',
    promptPlaceholder: 'Créez un module pédagogique ou un projet de classe...',
    leftSatTitle: 'Aula · B3 Direction',
    leftSatDetail: '28 étudiants · 6 groupes',
    rightSatTitle: 'Rendus · 14 / 16',
    rightSatDetail: 'Outils studio connectés',
    icon: GraduationCap,
  },
  {
    id: 'collective',
    name: 'Collective',
    subtitle: 'Équipes & Communauté',
    tagline: 'Créez mieux, ensemble.',
    filename: 'Studio_Atlas_Equipe.col',
    accent: '#D8C5F5',
    promptPlaceholder: 'Partagez un visuel dans #direction-artistique ou la communauté...',
    leftSatTitle: 'Collective · Studio Atlas',
    leftSatDetail: '#direction-artistique · 6 actifs',
    rightSatTitle: 'Réseau créatif',
    rightSatDetail: 'Partage direct & projets Orbit',
    icon: MessagesSquare,
  },
]

function fallbackImage(localFile: string) {
  return (event: SyntheticEvent<HTMLImageElement>) => {
    const target = event.currentTarget
    if (target.dataset.fallbackApplied) return
    target.dataset.fallbackApplied = '1'
    target.src = `/graphlab/${localFile}`
  }
}

interface HeroEcosystemScreensProps {
  activeIndex: number
  toolLabel: string
  variance: number
  detailLabel: string
  enhanceReality: boolean
}

export function HeroEcosystemScreens({
  activeIndex,
  toolLabel,
  variance,
  detailLabel,
  enhanceReality,
}: HeroEcosystemScreensProps) {
  return (
    <div className="relative flex-1 rounded-xl border border-stone-200/80 dark:border-white/10 bg-stone-50/75 dark:bg-[#111115] overflow-hidden shadow-inner">
      {HERO_ECOSYSTEM_APPS.map((app, index) => {
        const isActive = index === activeIndex
        return (
          <div
            key={app.id}
            aria-hidden={!isActive}
            className={`absolute inset-0 p-4 transition-all duration-500 ease-out ${
              isActive
                ? 'opacity-100 scale-100 translate-y-0 pointer-events-auto z-10'
                : 'opacity-0 scale-[0.97] translate-y-3 pointer-events-none z-0'
            }`}
          >
            {/* 01 — GRAPHLABS (Node-based AI Factory) */}
            {app.id === 'graphlabs' && (
              <div className="w-full h-full relative rounded-xl overflow-hidden p-3 flex flex-col justify-between bg-gradient-to-br from-[#C8B5F5]/14 via-transparent to-[#A9D9F5]/10">
                <div
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-[#C8B5F5]/22 via-transparent to-transparent transition-opacity duration-500"
                  style={{ opacity: enhanceReality ? 0.8 : 0.35 }}
                />

                <div className="relative z-10 flex items-center justify-between text-[10px]">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#C8B5F5]/30 border border-[#C8B5F5]/60 text-stone-800 dark:text-stone-100 font-semibold">
                    IA Factory · Chaîne nodale
                  </span>
                  <span className="text-stone-500 dark:text-stone-400 font-medium">
                    {toolLabel} · Var {variance.toFixed(2)} · {detailLabel}
                  </span>
                </div>

                {/* Mini Node Graph */}
                <div className="relative z-10 grid grid-cols-12 gap-2.5 items-center my-auto">
                  <div className="col-span-4 flex flex-col gap-2">
                    <div className="rounded-xl bg-white/92 dark:bg-white/[0.06] border border-[#C8B5F5]/60 p-2.5 shadow-sm">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[9px] font-bold uppercase text-emerald-600 dark:text-emerald-300">
                          Texte #1
                        </span>
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                      </div>
                      <div className="text-[10px] text-stone-700 dark:text-stone-200 leading-snug">
                        Flacon architectural, lumière dorée studio 85 mm.
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/92 dark:bg-white/[0.06] border border-stone-200/80 dark:border-white/10 p-2 flex items-center gap-2 shadow-sm">
                      <img
                        src="/graphlab/moodboard-blue.jpg"
                        onError={fallbackImage('abstract-orange.jpg')}
                        alt="Référence style"
                        className="w-10 h-10 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[9px] font-bold uppercase text-orange-500">
                          Image Réf.
                        </div>
                        <div className="text-[10px] text-stone-600 dark:text-stone-300 truncate">
                          moodboard-blue.jpg
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="col-span-4 rounded-xl bg-white/95 dark:bg-white/[0.07] border-2 border-[#C8B5F5] p-2.5 shadow-md flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-bold uppercase text-[#6A4CC7] dark:text-[#C8B5F5]">
                        Image Gen #1
                      </span>
                      <span className="text-[8px] px-1.5 py-0.5 rounded bg-[#C8B5F5]/30 text-stone-800 dark:text-stone-100 font-semibold">
                        Nano Banana 2
                      </span>
                    </div>
                    <div className="h-24 rounded-lg overflow-hidden relative bg-stone-100 dark:bg-stone-900">
                      <img
                        src="/graphlab/art-3d-cubes.jpg"
                        onError={fallbackImage('moodboard-blue.jpg')}
                        alt="Sortie Image Gen"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="text-[9px] text-stone-500 dark:text-stone-400">
                      Lot · 3 variantes 4K
                    </div>
                  </div>

                  <div className="col-span-4 rounded-xl bg-[#16151B] border border-white/15 p-2.5 shadow-md flex flex-col gap-2 text-white">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-bold uppercase text-[#C8B5F5]">
                        Vidéo Gen #1
                      </span>
                      <span className="text-[8px] px-1.5 py-0.5 rounded bg-white/10 text-stone-200 font-mono">
                        Kling 3.0
                      </span>
                    </div>
                    <div className="h-24 rounded-lg overflow-hidden relative bg-stone-900">
                      <img
                        src="/graphlab/cyberpunk-city.jpg"
                        onError={fallbackImage('abstract-orange.jpg')}
                        alt="Aperçu Vidéo Gen"
                        className="w-full h-full object-cover opacity-85"
                      />
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="w-7 h-7 rounded-full bg-white/90 text-stone-900 flex items-center justify-center shadow-lg">
                          <Play size={11} className="fill-stone-900 ml-0.5" />
                        </span>
                      </span>
                    </div>
                    <div className="text-[9px] text-stone-400">Travelling · 5 s · 9:16</div>
                  </div>
                </div>

                <div className="relative z-10 flex items-center justify-between text-[9px] text-stone-500 dark:text-stone-400">
                  <span>Sorties connectées vers Layer, Motion &amp; Campaign</span>
                  <span className="font-semibold text-[#6A4CC7] dark:text-[#C8B5F5]">
                    Prêt à lancer
                  </span>
                </div>
              </div>
            )}

            {/* 02 — LAYER (Graphic Editor + Before/After) */}
            {app.id === 'layer' && (
              <div className="w-full h-full grid grid-cols-12 gap-3">
                <div className="col-span-4 rounded-xl bg-white/92 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 p-3 flex flex-col gap-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                    Calques &amp; Masques
                  </div>
                  {[
                    { name: 'Éclat Pêche · FX', mode: 'Incrustation · 82 %', active: true },
                    { name: 'Masque sujet', mode: 'Vectoriel · 100 %', active: false },
                    { name: 'Grain argentique', mode: 'Produit · 24 %', active: false },
                    { name: 'Arrière-plan RAW', mode: 'Verrouillé · 16-bit', active: false },
                  ].map((layer) => (
                    <div
                      key={layer.name}
                      className={`rounded-lg px-2.5 py-2 border text-left ${
                        layer.active
                          ? 'bg-[#FFC5B1]/28 border-[#FFC5B1]/80 text-stone-900 dark:text-white'
                          : 'bg-stone-50/80 dark:bg-white/[0.03] border-stone-100 dark:border-white/5 text-stone-600 dark:text-stone-300'
                      }`}
                    >
                      <div className="text-[11px] font-semibold truncate">{layer.name}</div>
                      <div className="text-[9px] text-stone-400">{layer.mode}</div>
                    </div>
                  ))}
                </div>
                <div className="col-span-8 rounded-xl overflow-hidden relative border border-stone-200/70 dark:border-white/10 bg-stone-100 dark:bg-stone-900">
                  <img
                    src="/graphlab/abstract-orange.jpg"
                    onError={fallbackImage('moodboard-blue.jpg')}
                    alt="Aperçu Layer"
                    className="w-full h-full object-cover"
                  />
                  {/* Subtle Before/After Split Line */}
                  <div className="absolute inset-y-0 left-[54%] w-0.5 bg-white/90 shadow-[0_0_12px_rgba(255,197,177,0.9)]" />
                  <div className="absolute top-3 left-3 px-2 py-0.5 rounded-full bg-black/55 text-white text-[9px] font-medium">
                    Avant
                  </div>
                  <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-[#FFC5B1] text-stone-900 text-[9px] font-bold">
                    Après · Retouché
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 rounded-xl bg-white/90 dark:bg-stone-950/80 backdrop-blur-md border border-white/60 dark:border-white/10 px-3 py-2 flex items-center justify-between text-[10px]">
                    <span className="font-semibold text-stone-800 dark:text-stone-100">
                      Courbe colorimétrique · Masque non destructif
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#FFC5B1] text-stone-900 font-bold">
                      Layer
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* 03 — FORMA (Figma + Slides + Excalidraw + Miro) */}
            {app.id === 'forma' && (
              <div className="w-full h-full grid grid-cols-12 gap-3">
                <div className="col-span-3 rounded-xl bg-white/92 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 p-3 flex flex-col gap-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
                    Pages &amp; Modes
                  </div>
                  {['UI · Desktop', 'Prototype Mobile', 'Présentation · Slide 02', 'Tableau Miro'].map(
                    (item, i) => (
                      <div
                        key={item}
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-medium truncate ${
                          i === 0
                            ? 'bg-[#B2DBF5]/35 text-stone-900 dark:text-white border border-[#B2DBF5]/80'
                            : 'text-stone-500 dark:text-stone-400'
                        }`}
                      >
                        {item}
                      </div>
                    ),
                  )}
                </div>
                <div className="col-span-9 rounded-xl bg-white/85 dark:bg-white/[0.03] border border-stone-200/70 dark:border-white/10 p-4 relative overflow-hidden flex flex-col gap-3">
                  <div className="h-16 rounded-xl bg-gradient-to-r from-[#B2DBF5]/35 to-[#C8B5F5]/20 border border-[#B2DBF5]/60 p-3 flex items-center justify-between">
                    <div>
                      <div className="text-[11px] font-semibold text-stone-900 dark:text-white">
                        Maquette Produit · Auto-Layout
                      </div>
                      <div className="text-[9px] text-stone-500 dark:text-stone-400">
                        Design d&apos;interfaces, slides et idéation sur un même canvas
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-stone-900 dark:bg-white text-white dark:text-stone-900 text-[9px] font-semibold">
                      Prototype
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5 flex-1">
                    <div className="rounded-xl bg-stone-100/90 dark:bg-white/[0.05] border border-stone-200/60 dark:border-white/10 p-2.5 flex flex-col justify-between">
                      <span className="text-[9px] font-bold text-stone-500 dark:text-stone-300">
                        Slide 02 · Deck
                      </span>
                      <div className="h-12 rounded-lg bg-[#B2DBF5]/30 border border-[#B2DBF5]/50" />
                    </div>
                    <div className="rounded-xl bg-[#FFF6D6] dark:bg-[#F5E5AD]/15 border border-[#F5E5AD] p-2.5 flex flex-col justify-between -rotate-1">
                      <span className="text-[9px] font-bold text-[#7A5B10] dark:text-[#F5E5AD]">
                        Note Miro
                      </span>
                      <div className="text-[9px] text-stone-700 dark:text-stone-200 leading-snug">
                        Tester le flux mobile avec l&apos;équipe !
                      </div>
                    </div>
                    <div className="rounded-xl bg-stone-100/90 dark:bg-white/[0.05] border border-stone-200/60 dark:border-white/10 p-2.5 flex flex-col justify-between">
                      <span className="text-[9px] font-bold text-stone-500 dark:text-stone-300">
                        Mobile · 9:16
                      </span>
                      <div className="h-12 rounded-lg bg-[#C8B5F5]/25 border border-[#C8B5F5]/50" />
                    </div>
                  </div>
                  {/* Live Cursors */}
                  <div className="absolute top-14 left-[36%] flex flex-col items-start drop-shadow-md">
                    <MousePointer2 size={14} className="text-sky-500 fill-sky-500" />
                    <span className="px-1.5 py-0.5 bg-sky-500 text-white rounded text-[8px] font-bold ml-2.5 -mt-1">
                      Alice
                    </span>
                  </div>
                  <div className="absolute bottom-12 right-[26%] flex flex-col items-start drop-shadow-md">
                    <MousePointer2 size={14} className="text-orange-500 fill-orange-500" />
                    <span className="px-1.5 py-0.5 bg-orange-500 text-white rounded text-[8px] font-bold ml-2.5 -mt-1">
                      Marc
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* 04 — MOTION (Video Editing & Reels) */}
            {app.id === 'motion' && (
              <div className="w-full h-full flex flex-col gap-3">
                <div className="flex-1 grid grid-cols-12 gap-3 min-h-0">
                  <div className="col-span-8 rounded-xl bg-[#161519] border border-white/10 p-3 flex flex-col items-center justify-between relative overflow-hidden">
                    <div className="w-full flex justify-between text-[9px] text-stone-400">
                      <span className="px-2 py-0.5 rounded-full bg-[#F5B7C7]/25 text-[#F5B7C7] font-semibold">
                        9:16 Reels · 60 ips
                      </span>
                      <span className="font-mono text-stone-300">00:14:08</span>
                    </div>
                    <div className="w-24 h-36 rounded-lg overflow-hidden border border-white/20 relative shadow-xl my-1">
                      <img
                        src="/graphlab/cyberpunk-city.jpg"
                        onError={fallbackImage('moodboard-blue.jpg')}
                        alt="Aperçu Motion"
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute bottom-2 inset-x-1.5 text-center">
                        <span className="inline-block bg-black/75 text-white text-[8px] px-1.5 py-0.5 rounded">
                          Donnez du rythme.
                        </span>
                      </div>
                    </div>
                    <div className="w-full flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-white text-stone-900 flex items-center justify-center">
                        <Play size={9} className="fill-stone-900 ml-0.5" />
                      </span>
                      <div className="flex-1 h-1 bg-white/15 rounded-full overflow-hidden">
                        <div className="w-[46%] h-full bg-[#F5B7C7]" />
                      </div>
                    </div>
                  </div>
                  <div className="col-span-4 rounded-xl bg-white/92 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 p-3 flex flex-col justify-between">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-2">
                        Studio Motion
                      </div>
                      <div className="flex flex-col gap-1.5 text-[10px] font-medium text-stone-700 dark:text-stone-200">
                        <div className="px-2 py-1.5 rounded-lg bg-[#F5B7C7]/25 border border-[#F5B7C7]/60 flex items-center gap-1.5">
                          <Captions size={12} /> Sous-titres IA
                        </div>
                        <div className="px-2 py-1.5 rounded-lg bg-stone-100/80 dark:bg-white/5 flex items-center gap-1.5">
                          <Sparkles size={12} /> Recadrage auto
                        </div>
                        <div className="px-2 py-1.5 rounded-lg bg-stone-100/80 dark:bg-white/5 flex items-center gap-1.5">
                          <Music size={12} /> Ondes audio sync
                        </div>
                      </div>
                    </div>
                    <div className="text-[9px] text-stone-400">Reels · TikTok · YouTube</div>
                  </div>
                </div>
                <div className="rounded-xl bg-white/92 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 p-2.5 flex flex-col gap-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-7 text-[8px] font-bold text-stone-400">V1</span>
                    <div className="flex-1 flex gap-1.5">
                      <div className="h-5 w-[38%] rounded bg-[#F5B7C7] px-2 flex items-center text-[8px] font-bold text-stone-900">
                        Plan_01.mov
                      </div>
                      <div className="h-5 w-[34%] rounded bg-[#B2DBF5] px-2 flex items-center text-[8px] font-bold text-stone-900">
                        Reel_Cut.mov
                      </div>
                      <div className="h-5 flex-1 rounded bg-[#F5D99A] px-2 flex items-center text-[8px] font-bold text-stone-900">
                        Outro
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-7 text-[8px] font-bold text-stone-400">A1</span>
                    <div className="flex-1 h-4 rounded bg-[#B9DFC5]/80 px-2 flex items-center text-[8px] font-semibold text-stone-900">
                      Bande_Son_Douce.wav · SFX_Transition
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 05 — CAMPAIGN (AURA ONE Multi-Format) */}
            {app.id === 'campaign' && (
              <div className="w-full h-full flex flex-col gap-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F5D99A] text-stone-900 text-[10px] font-bold">
                      Campagne · AURA ONE
                    </span>
                    <span className="text-[10px] text-stone-500 dark:text-stone-400 flex items-center gap-1">
                      <Palette size={11} /> 6 formats synchronisés
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 size={12} /> Prêt à diffuser
                  </span>
                </div>
                <div className="flex-1 grid grid-cols-12 gap-2.5">
                  <div className="col-span-7 rounded-xl bg-gradient-to-br from-[#FFF0D7] via-[#FFE6DC] to-[#FFD2C2] dark:from-[#2c211b] dark:via-[#261c1a] dark:to-[#331f1b] border border-[#F5D99A]/70 p-3 flex flex-col justify-between">
                    <span className="text-[9px] font-bold uppercase text-[#FF6B4A]">
                      Bannière Web · 16:9
                    </span>
                    <div>
                      <div className="text-base font-semibold text-stone-900 dark:text-white">
                        AURA ONE
                      </div>
                      <div className="text-[10px] text-stone-600 dark:text-stone-300">
                        Le son à l&apos;état sculptural.
                      </div>
                    </div>
                  </div>
                  <div className="col-span-5 rounded-xl bg-gradient-to-tr from-[#F5D99A]/40 to-[#FFF0D7] dark:from-[#F5D99A]/20 dark:to-[#221d18] border border-stone-200/70 dark:border-white/10 p-3 flex flex-col justify-between">
                    <span className="text-[9px] font-bold uppercase text-stone-500 dark:text-stone-300">
                      Post Instagram · 1:1
                    </span>
                    <div className="text-xs font-semibold text-stone-900 dark:text-white">
                      Variation Corail #FF6B4A
                    </div>
                  </div>
                  {[
                    { label: 'Story IG', ratio: '9:16', color: '#F5D99A' },
                    { label: 'Couverture Reel', ratio: '9:16', color: '#F5B7C7' },
                    { label: 'Affiche A3', ratio: 'Print', color: '#FFC5B1' },
                    { label: 'Carrousel', ratio: '4:5', color: '#B2DBF5' },
                  ].map((fmt) => (
                    <div
                      key={fmt.label}
                      className="col-span-3 rounded-xl bg-white/92 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 p-2.5 flex flex-col justify-between"
                    >
                      <span
                        className="w-full h-9 rounded-lg opacity-85"
                        style={{ backgroundColor: fmt.color }}
                      />
                      <div className="mt-1.5">
                        <div className="text-[10px] font-semibold text-stone-800 dark:text-stone-100 truncate">
                          {fmt.label}
                        </div>
                        <div className="text-[8px] text-stone-400">{fmt.ratio}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 06 — ORBIT (Projet Atlas: Kanban + Docs + Systems Simulation) */}
            {app.id === 'orbit' && (
              <div className="w-full h-full flex flex-col gap-2.5">
                <div className="flex items-center justify-between px-1">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EAF4EA] dark:bg-[#B9DFC5]/20 text-[#265A3B] dark:text-[#B9DFC5] text-[10px] font-semibold border border-[#B9DFC5]/70">
                    Projet Atlas — Jeu vidéo · Sprint 14
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#2E734B] dark:text-[#B9DFC5]">
                    <Activity size={11} /> Simulation : +14,2 % stabilité
                  </span>
                </div>
                <div className="flex-1 grid grid-cols-3 gap-2.5">
                  {[
                    {
                      col: 'À faire',
                      cards: ['Dialogues PNJ · Citadelle', 'Ambiances Vallée de Verre'],
                      badge: '#D6D3D1',
                    },
                    {
                      col: 'En cours',
                      cards: ['ATL-142 · Forge d’Atlas', 'Quêtes Acte II'],
                      badge: '#6EB98B',
                    },
                    {
                      col: 'Validé',
                      cards: ['Wiki Économie v2.4', 'Simu Boucle Forge'],
                      badge: '#B9DFC5',
                    },
                  ].map((column) => (
                    <div
                      key={column.col}
                      className="rounded-xl bg-white/92 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 p-2.5 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-300">
                          {column.col}
                        </span>
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: column.badge }}
                        />
                      </div>
                      {column.cards.map((card, idx) => (
                        <div
                          key={card}
                          className={`rounded-lg p-2 border ${
                            column.col === 'En cours' && idx === 0
                              ? 'bg-[#EAF4EA]/80 dark:bg-[#B9DFC5]/15 border-[#B9DFC5]'
                              : 'bg-stone-50 dark:bg-white/[0.04] border-stone-200/60 dark:border-white/10'
                          }`}
                        >
                          <div className="text-[10px] font-semibold text-stone-800 dark:text-stone-100 leading-snug">
                            {card}
                          </div>
                          <div className="mt-1.5 h-1.5 w-full bg-stone-200/80 dark:bg-white/10 rounded-full overflow-hidden">
                            <div className="w-2/3 h-full bg-[#6EB98B] rounded-full" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 07 — AULA (Design & Création Numérique — Bachelor) */}
            {app.id === 'aula' && (
              <div className="w-full h-full grid grid-cols-12 gap-3">
                <div className="col-span-5 rounded-xl bg-gradient-to-br from-[#FFF3CA]/70 to-white dark:from-[#F5E5AD]/15 dark:to-white/[0.03] border border-[#F5E5AD]/85 dark:border-[#F5E5AD]/30 p-3.5 flex flex-col justify-between">
                  <div>
                    <span className="px-2 py-0.5 rounded-full bg-[#FFF3CA] text-[#6F5310] text-[9px] font-bold uppercase">
                      Bachelor · Semestre 5
                    </span>
                    <div className="text-sm font-semibold text-stone-900 dark:text-white mt-2.5">
                      B3 — Direction Créative
                    </div>
                    <p className="text-[10px] text-stone-500 dark:text-stone-400 mt-1 leading-relaxed">
                      Projet — Campagne créative assistée par IA · Claire Moreau
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1 pt-2">
                    {['GraphLabs', 'Forma', 'Motion', 'Campaign'].map((t) => (
                      <span
                        key={t}
                        className="text-[8px] font-semibold px-1.5 py-0.5 rounded bg-white/90 dark:bg-white/10 text-stone-700 dark:text-stone-200 border border-stone-200/70 dark:border-white/10"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="col-span-7 rounded-xl bg-white/92 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 p-3.5 flex flex-col justify-between gap-2.5">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold uppercase tracking-wider text-stone-400">
                      Groupes &amp; Rendus
                    </span>
                    <span className="font-semibold text-[#7A5B10] dark:text-[#F5E5AD]">
                      14 / 16 rendus
                    </span>
                  </div>
                  {[
                    { name: 'Collectif Nova · Solis', pct: 94 },
                    { name: 'Studio Sol · Lumina', pct: 82 },
                    { name: 'Atelier Nord · Kora', pct: 68 },
                  ].map((group) => (
                    <div key={group.name} className="flex flex-col gap-1">
                      <div className="flex justify-between text-[10px]">
                        <span className="font-medium text-stone-700 dark:text-stone-200">
                          {group.name}
                        </span>
                        <span className="font-mono text-stone-500 dark:text-stone-400">
                          {group.pct}%
                        </span>
                      </div>
                      <div className="h-2 bg-stone-100 dark:bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#DFBE56] dark:bg-[#F5E5AD] rounded-full"
                          style={{ width: `${group.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                  <div className="text-[9px] text-stone-400">
                    Évaluation compétences prête · Design &amp; Création Numérique
                  </div>
                </div>
              </div>
            )}

            {/* 08 — COLLECTIVE (Studio Atlas Team Chat & Community) */}
            {app.id === 'collective' && (
              <div className="w-full h-full grid grid-cols-12 gap-3">
                <div className="col-span-7 rounded-xl bg-white/92 dark:bg-white/[0.04] border border-stone-200/70 dark:border-white/10 p-3.5 flex flex-col justify-between gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-stone-900 dark:text-white inline-flex items-center gap-1">
                      <Hash size={12} className="text-[#8A63D2] dark:text-[#D8C5F5]" />
                      <span>direction-artistique</span>
                    </span>
                    <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-[#F1E9FF] dark:bg-[#D8C5F5]/20 text-[#5B3B9E] dark:text-[#E5D8FA]">
                      Studio Atlas
                    </span>
                  </div>
                  <div className="rounded-lg p-2 bg-[#FAF8FC] dark:bg-white/[0.04] border border-[#D8C5F5]/70 flex items-center gap-2.5">
                    <img
                      src="/graphlab/moodboard-blue.jpg"
                      onError={fallbackImage('art-3d-cubes.jpg')}
                      alt="Création partagée"
                      className="w-16 h-14 rounded-md object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] font-semibold text-stone-900 dark:text-white truncate">
                        Concept_Atlas_Lumiere_v4.forma
                      </div>
                      <div className="text-[9px] text-stone-500 dark:text-stone-400">
                        Partagé par Alice · GraphLabs + Forma
                      </div>
                      <div className="flex gap-1 mt-1">
                        <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-[#F1E9FF] text-[#5B3B9E] font-semibold">
                          ✨ 6
                        </span>
                        <span className="text-[8px] px-1.5 py-0.5 rounded-full bg-stone-100 dark:bg-white/10 text-stone-700 dark:text-stone-200 font-semibold">
                          Validé · 3
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-[10px] text-stone-500 dark:text-stone-400">
                    Connecté à Orbit (#ATL-142) &amp; au fil Communauté
                  </div>
                </div>
                <div className="col-span-5 rounded-xl bg-[#F1E9FF]/55 dark:bg-[#D8C5F5]/10 border border-[#D8C5F5]/75 dark:border-[#D8C5F5]/25 p-3 flex flex-col gap-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#5B3B9E] dark:text-[#D8C5F5]">
                    Fil &amp; Projet lié
                  </div>
                  <div className="rounded-lg bg-white/92 dark:bg-stone-900/70 border border-white/70 dark:border-white/10 p-2">
                    <div className="text-[10px] font-bold text-stone-900 dark:text-white">
                      Sofia Benali
                    </div>
                    <div className="text-[9px] text-stone-600 dark:text-stone-300 mt-0.5">
                      Je prépare le teaser 9:16 dans Motion dès validation !
                    </div>
                  </div>
                  <div className="rounded-lg bg-white/92 dark:bg-stone-900/70 border border-[#B9DFC5]/80 dark:border-[#B9DFC5]/25 p-2 mt-auto">
                    <div className="text-[9px] font-bold text-[#265A3B] dark:text-[#B9DFC5]">
                      Orbit · ATL-142
                    </div>
                    <div className="text-[9px] text-stone-600 dark:text-stone-300">
                      Direction visuelle · 78 %
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
