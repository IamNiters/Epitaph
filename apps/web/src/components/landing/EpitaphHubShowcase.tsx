import { useState } from 'react'
import {
  ArrowRight,
  Film,
  FolderKanban,
  GraduationCap,
  Layers,
  Megaphone,
  PenTool,
  Sparkles,
  Users,
  type LucideIcon,
} from 'lucide-react'

export interface HubAppItem {
  id: string
  name: string
  subtitle: string
  tagline: string
  description: string
  accent: string
  icon: LucideIcon
  status: 'local' | 'preview'
}

export const HUB_APPS: HubAppItem[] = [
  {
    id: 'graphlabs',
    name: 'GraphLabs',
    subtitle: 'Intelligence artificielle',
    tagline: 'Génération visuelle & exploration IA',
    description:
      'Créez des visuels, moodboards et variations assistées par IA pour amorcer chaque projet.',
    accent: '#B9A7F7',
    icon: Sparkles,
    status: 'local',
  },
  {
    id: 'layer',
    name: 'Layer',
    subtitle: 'Édition graphique',
    tagline: 'Retouche, calques & compositing',
    description:
      'Affinez vos visuels avec précision : masques, réglages colorimétriques et retouche non destructive.',
    accent: '#FFC6AE',
    icon: Layers,
    status: 'preview',
  },
  {
    id: 'forma',
    name: 'Forma',
    subtitle: 'Design collaboratif',
    tagline: 'Maquettes, interfaces & prototypes',
    description:
      'Concevez vos mises en page, systèmes graphiques et prototypes interactifs en temps réel.',
    accent: '#A9D9F5',
    icon: PenTool,
    status: 'preview',
  },
  {
    id: 'motion',
    name: 'Motion',
    subtitle: 'Montage vidéo',
    tagline: 'Donnez du rythme à vos idées.',
    description:
      'Timeline multipiste, Reels 9:16, vidéo 16:9, sous-titres automatiques, effets et presets réseaux sociaux.',
    accent: '#F5B7C7',
    icon: Film,
    status: 'preview',
  },
  {
    id: 'campaign',
    name: 'Campaign',
    subtitle: 'Campagnes créatives',
    tagline: 'Une idée. Tous vos formats.',
    description:
      'Brand kits, briefs et déclinaison automatique en posts, Stories, Reels, bannières, affiches et visuels web.',
    accent: '#F5D99A',
    icon: Megaphone,
    status: 'preview',
  },
  {
    id: 'orbit',
    name: 'Orbit',
    subtitle: 'Gestion de projets',
    tagline: 'Production, jalons & livrables',
    description:
      'Structurez vos tâches créatives, suivez l’avancement des équipes et respectez chaque échéance.',
    accent: '#B9DCC4',
    icon: FolderKanban,
    status: 'preview',
  },
  {
    id: 'aula',
    name: 'Aula',
    subtitle: 'Éducation',
    tagline: 'Classes, cours & projets étudiants',
    description:
      'Organisez vos ateliers pédagogiques, diffusez des ressources et accompagnez chaque progression.',
    accent: '#F5E6A3',
    icon: GraduationCap,
    status: 'preview',
  },
  {
    id: 'collective',
    name: 'Collective',
    subtitle: 'Collaboration',
    tagline: 'Espaces d’équipe & revues créatives',
    description:
      'Centralisez les retours, annotations, validations et bibliothèques partagées entre créateurs.',
    accent: '#C8D4F8',
    icon: Users,
    status: 'preview',
  },
]

interface EpitaphHubShowcaseProps {
  onOpenWorkspace: () => void
}

export function EpitaphHubShowcase({ onOpenWorkspace }: EpitaphHubShowcaseProps) {
  const [selectedId, setSelectedId] = useState<string>('motion')
  const selectedApp = HUB_APPS.find((app) => app.id === selectedId) ?? HUB_APPS[0]
  const SelectedIcon = selectedApp.icon

  return (
    <section
      id="hub"
      className="w-full py-32 px-4 md:px-8 relative overflow-hidden bg-[#171717] dark:bg-[#121216] dark:border-y dark:border-white/5 text-white z-20"
    >
      <div className="max-w-7xl mx-auto text-center mb-16 scroll-anim">
        <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-stone-400 mb-4">
          EPITAPH STUDIOS · HUB
        </div>
        <h2 className="text-4xl md:text-6xl font-medium tracking-tighter mb-6">
          Votre univers créatif. Sans limites.
        </h2>
        <p className="text-stone-400 text-base md:text-lg font-light max-w-2xl mx-auto">
          Huit applications complémentaires réunies dans un même lanceur pour créer, monter,
          décliner vos campagnes, collaborer et apprendre.
        </p>
      </div>

      <div className="max-w-6xl mx-auto glass-panel-dark rounded-[2rem] p-4 md:p-5 flex flex-col lg:flex-row gap-5 shadow-2xl overflow-hidden relative scroll-anim">
        {/* Sidebar */}
        <div className="w-full lg:w-60 border-b lg:border-b-0 lg:border-r border-white/10 pb-4 lg:pb-0 lg:pr-4 flex flex-col gap-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-[#FF8265]" />
              <div className="w-3 h-3 rounded-full bg-[#B8E55B]" />
              <div className="w-3 h-3 rounded-full bg-[#67C7F5]" />
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-widest text-stone-400">
              Hub · 8 apps
            </span>
          </div>

          <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2.5 text-left">
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400">
              Espace actif
            </div>
            <div className="text-xs font-medium text-white mt-0.5">EPITAPH STUDIOS</div>
          </div>

          <div className="hidden lg:flex flex-col gap-1.5 mt-1">
            <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500 px-2 mb-1">
              Applications
            </div>
            {HUB_APPS.map((app) => {
              const Icon = app.icon
              const isSelected = app.id === selectedId
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setSelectedId(app.id)}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all ${
                    isSelected
                      ? 'bg-white/12 text-white border border-white/15'
                      : 'text-stone-400 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <span
                    className="w-6 h-6 rounded-lg flex items-center justify-center text-stone-900 shrink-0"
                    style={{ backgroundColor: app.accent }}
                  >
                    <Icon size={13} />
                  </span>
                  <span className="text-xs font-medium truncate">{app.name}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Main Hub Area */}
        <div className="flex-1 flex flex-col gap-5">
          {/* 8-Application Pastel Launcher Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {HUB_APPS.map((app) => {
              const Icon = app.icon
              const isSelected = app.id === selectedId
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setSelectedId(app.id)}
                  aria-pressed={isSelected}
                  className={`hub-app-tile rounded-2xl p-3.5 text-left transition-all duration-300 border flex flex-col gap-3 ${
                    isSelected
                      ? 'bg-white/14 border-white/30 shadow-lg -translate-y-0.5'
                      : 'bg-white/[0.04] border-white/10 hover:bg-white/[0.08] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-900 shadow-md"
                      style={{ backgroundColor: app.accent }}
                    >
                      <Icon size={18} />
                    </span>
                    {(app.id === 'motion' || app.id === 'campaign') && (
                      <span
                        className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full text-stone-900"
                        style={{ backgroundColor: app.accent }}
                      >
                        Nouveau
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-medium text-white tracking-tight">{app.name}</div>
                    <div className="text-[11px] text-stone-400 leading-snug mt-0.5">
                      {app.subtitle}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>

          {/* Focused App Preview Strip inside Hub */}
          <div
            className="flex-1 rounded-2xl border border-white/12 p-5 md:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden"
            style={{
              background: `linear-gradient(135deg, ${selectedApp.accent}22 0%, rgba(255,255,255,0.03) 65%)`,
            }}
          >
            <div className="flex items-start gap-4 max-w-xl relative z-10">
              <span
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-stone-900 shadow-lg shrink-0"
                style={{ backgroundColor: selectedApp.accent }}
              >
                <SelectedIcon size={22} />
              </span>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-base font-semibold text-white">{selectedApp.name}</span>
                  <span className="text-xs text-stone-400">· {selectedApp.subtitle}</span>
                </div>
                <div className="text-sm font-medium text-white/95 mb-1">{selectedApp.tagline}</div>
                <p className="text-xs md:text-sm text-stone-300 font-light leading-relaxed">
                  {selectedApp.description}
                </p>
              </div>
            </div>

            <div className="relative z-10 flex items-center gap-3 shrink-0">
              {selectedApp.status === 'local' ? (
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="inline-flex items-center gap-2 rounded-full bg-white text-stone-900 px-5 py-2.5 text-xs font-medium hover:scale-105 transition-transform"
                >
                  Ouvrir l&apos;atelier local <ArrowRight size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="inline-flex items-center gap-2 rounded-full bg-white/10 text-white border border-white/20 px-5 py-2.5 text-xs font-medium hover:bg-white hover:text-stone-900 transition-colors"
                >
                  Explorer le prototype <ArrowRight size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
