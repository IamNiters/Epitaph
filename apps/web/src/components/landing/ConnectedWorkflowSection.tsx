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

interface WorkflowStep {
  number: string
  app: string
  role: string
  action: string
  handoff: string
  accent: string
  icon: LucideIcon
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    number: '01',
    app: 'GraphLabs',
    role: 'Intelligence artificielle',
    action: 'Génère des visuels, concepts et ressources créatives.',
    handoff: 'Envoie les rendus vers Layer & Forma',
    accent: '#B9A7F7',
    icon: Sparkles,
  },
  {
    number: '02',
    app: 'Layer',
    role: 'Édition graphique',
    action: 'Retouche, détourage et finition précise de chaque image.',
    handoff: 'Synchronise les calques avec Forma & Campaign',
    accent: '#FFC6AE',
    icon: Layers,
  },
  {
    number: '03',
    app: 'Forma',
    role: 'Design collaboratif',
    action: 'Construit les interfaces, maquettes et mises en page.',
    handoff: 'Alimente Motion & Campaign en composants',
    accent: '#A9D9F5',
    icon: PenTool,
  },
  {
    number: '04',
    app: 'Motion',
    role: 'Montage vidéo',
    action: 'Monte les vidéos, titres animés et Reels prêts à publier.',
    handoff: 'Intègre les Reels directement dans Campaign',
    accent: '#F5B7C7',
    icon: Film,
  },
  {
    number: '05',
    app: 'Campaign',
    role: 'Campagnes créatives',
    action: 'Assemble et décline les campagnes marketing multi-formats.',
    handoff: 'Planifie la diffusion avec Orbit & Collective',
    accent: '#F5D99A',
    icon: Megaphone,
  },
  {
    number: '06',
    app: 'Orbit',
    role: 'Gestion de projets',
    action: 'Pilote les tâches de production, jalons et livrables.',
    handoff: 'Synchronise l’avancement dans Collective',
    accent: '#B9DCC4',
    icon: FolderKanban,
  },
  {
    number: '07',
    app: 'Collective',
    role: 'Collaboration',
    action: 'Coordonne les équipes, commentaires et validations créatives.',
    handoff: 'Partage les ressources validées à toute l’équipe',
    accent: '#C8D4F8',
    icon: Users,
  },
  {
    number: '08',
    app: 'Aula',
    role: 'Éducation',
    action: 'Gère les projets éducatifs, consignes et devoirs étudiants.',
    handoff: 'Connecte chaque classe à tout EPITAPH STUDIOS',
    accent: '#F5E6A3',
    icon: GraduationCap,
  },
]

export function ConnectedWorkflowSection() {
  const [activeIndex, setActiveIndex] = useState<number>(3)
  const activeStep = WORKFLOW_STEPS[activeIndex]

  return (
    <section
      id="workflow"
      className="w-full py-32 px-4 md:px-8 relative overflow-hidden bg-[var(--bg-color)] z-20"
    >
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16 scroll-anim">
          <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-stone-400 mb-4">
            WORKFLOW CONNECTÉ
          </div>
          <h2 className="text-4xl md:text-6xl font-medium tracking-tighter mb-6 text-stone-900 dark:text-stone-50 leading-tight">
            De l&apos;idée initiale
            <br />
            à la diffusion finale.
          </h2>
          <p className="text-stone-500 dark:text-stone-400 max-w-2xl mx-auto text-base md:text-lg font-light">
            Chaque application communique nativement à travers{' '}
            <span className="font-medium text-stone-800 dark:text-stone-100">EPITAPH STUDIOS</span>{' '}
            : vos fichiers, styles, vidéos et validations circulent sans rupture.
          </p>
        </div>

        {/* Central Epitaph Studios Bridge Bar */}
        <div className="workflow-hub-pill max-w-4xl mx-auto mb-10 mat-surface rounded-2xl px-5 py-3.5 border border-stone-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 scroll-anim">
          <div className="flex items-center gap-3">
            <span
              className="w-3 h-3 rounded-full shadow-xs transition-colors duration-300"
              style={{ backgroundColor: activeStep.accent }}
            />
            <span className="text-xs font-semibold tracking-tight text-stone-900 dark:text-stone-100 uppercase">
              EPITAPH STUDIOS
            </span>
            <span className="text-xs text-stone-400">·</span>
            <span className="text-xs text-stone-600 dark:text-stone-300">
              <strong className="font-semibold text-stone-900 dark:text-white">
                {activeStep.app}
              </strong>{' '}
              — {activeStep.handoff}
            </span>
          </div>
          <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400">
            Tous vos outils. Un seul espace.
          </span>
        </div>

        {/* 8-Step Connected Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 relative">
          {WORKFLOW_STEPS.map((step, index) => {
            const Icon = step.icon
            const isActive = index === activeIndex
            const isLast = index === WORKFLOW_STEPS.length - 1
            return (
              <button
                key={step.app}
                type="button"
                onClick={() => setActiveIndex(index)}
                onMouseEnter={() => setActiveIndex(index)}
                className={`workflow-stage mat-surface rounded-[1.75rem] p-6 text-left flex flex-col justify-between gap-5 relative transition-all duration-300 border ${
                  isActive
                    ? 'border-stone-400/70 dark:border-white/25 -translate-y-1 shadow-xl'
                    : 'border-stone-200/70 dark:border-white/10 hover:-translate-y-0.5'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 rounded-[1.75rem] pointer-events-none opacity-20 dark:opacity-15"
                    style={{
                      background: `linear-gradient(155deg, ${step.accent} 0%, transparent 65%)`,
                    }}
                  />
                )}
                <div className="relative z-10">
                  <div className="flex items-center justify-between mb-4">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-900 shadow-sm border border-white/80 dark:border-white/20"
                      style={{ backgroundColor: step.accent }}
                    >
                      <Icon size={18} />
                    </span>
                    <span className="text-[10px] font-bold tracking-widest uppercase text-stone-400">
                      {step.number}
                    </span>
                  </div>

                  <div className="text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                    {step.app}
                  </div>
                  <div className="text-[11px] font-medium text-stone-400 mb-2.5">{step.role}</div>
                  <p className="text-xs md:text-sm text-stone-600 dark:text-stone-400 font-light leading-relaxed">
                    {step.action}
                  </p>
                </div>

                <div className="relative z-10 pt-3 border-t border-stone-100 dark:border-white/10 flex items-center justify-between text-[10px] font-medium text-stone-500 dark:text-stone-400">
                  <span className="truncate pr-2">{step.handoff}</span>
                  {!isLast && <ArrowRight size={12} className="shrink-0 text-stone-400" />}
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
