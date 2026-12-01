import {
  ArrowRight,
  Folder,
  Image as ImageIcon,
  Send,
  Sparkles,
  Swords,
  Users,
  Workflow as WorkflowIcon,
} from 'lucide-react'
import type { Classroom } from '../../../api/education'
import { mediaUrl, type Media, type Project } from '../../../api/studio'
import type { GraphLabsSectionId } from './GraphLabsSidebar'

interface DashboardViewProps {
  userName: string
  projects: Project[]
  media: Media[]
  classes: Classroom[]
  activeBattleCount: number
  onNavigate: (section: GraphLabsSectionId) => void
  onSelectProject: (projectId: string) => void
}

export function DashboardView({
  userName,
  projects,
  media,
  classes,
  activeBattleCount,
  onNavigate,
  onSelectProject,
}: DashboardViewProps) {
  const firstName = userName.split(/\s+/)[0] || 'Créateur'

  const stats = [
    { label: 'Dossiers & projets', value: projects.length, icon: Folder, accent: '#C8B5F5' },
    { label: 'Créations en galerie', value: media.length, icon: ImageIcon, accent: '#FFC5B1' },
    { label: 'Classes rejointes', value: classes.length, icon: Users, accent: '#B2DBF5' },
    { label: 'Battle Prompts actifs', value: activeBattleCount, icon: Swords, accent: '#B9DFC5' },
  ]

  const quickActions: Array<{
    title: string
    desc: string
    section: GraphLabsSectionId
    icon: typeof WorkflowIcon
    accent: string
    cta: string
  }> = [
    {
      title: 'AI Studio',
      desc: 'Ouvrez votre canevas nodal et échangez avec le Chat IA intégré à droite.',
      section: 'studio',
      icon: WorkflowIcon,
      accent: '#C8B5F5',
      cta: 'Ouvrir le studio',
    },
    {
      title: 'Battle Prompt',
      desc: 'Défiez un camarade sur une image mystère ou votez pour le meilleur brief.',
      section: 'battle',
      icon: Swords,
      accent: '#F5B7C7',
      cta: 'Lancer un duel',
    },
    {
      title: 'Classe & Galeries',
      desc: 'Explorez les créations publiques de vos camarades ou gérez votre confidentialité.',
      section: 'classe',
      icon: Users,
      accent: '#B2DBF5',
      cta: 'Voir la classe',
    },
    {
      title: 'Rendus',
      desc: 'Consultez les devoirs à rendre et déposez vos projets GraphLabs.',
      section: 'rendus',
      icon: Send,
      accent: '#F5E5AD',
      cta: 'Accéder aux rendus',
    },
  ]

  return (
    <div className="flex-1 overflow-y-auto p-5 md:p-8">
      <div className="max-w-6xl mx-auto flex flex-col gap-8">
        {/* Welcome Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#7456F1] dark:text-[#C8B5F5] mb-2">
              <Sparkles size={13} /> Accueil GraphLabs
            </div>
            <h1 className="text-3xl md:text-4xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
              Bonjour, {firstName}.
            </h1>
            <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
              Votre atelier IA créatif, vos classes, vos rendus et vos duels de prompts au même endroit.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('studio')}
              className="btn-primary px-5 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-2"
            >
              <WorkflowIcon size={14} /> Ouvrir AI Studio
            </button>
            <button
              type="button"
              onClick={() => onNavigate('battle')}
              className="btn-secondary px-5 py-2.5 rounded-full text-xs font-medium inline-flex items-center gap-2"
            >
              <Swords size={14} /> Battle Prompt
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s) => {
            const Icon = s.icon
            return (
              <div
                key={s.label}
                className="mat-surface rounded-2xl p-4 md:p-5 border border-stone-200/80 dark:border-white/10 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs text-stone-500 dark:text-stone-400 font-medium">
                    {s.label}
                  </span>
                  <span
                    className="w-8 h-8 rounded-xl flex items-center justify-center text-stone-900"
                    style={{ backgroundColor: `${s.accent}55` }}
                  >
                    <Icon size={15} />
                  </span>
                </div>
                <div className="text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-50">
                  {s.value}
                </div>
              </div>
            )
          })}
        </div>

        {/* Quick Launch Grid */}
        <section aria-labelledby="dash-quick">
          <h2 id="dash-quick" className="text-xs font-bold uppercase tracking-widest text-stone-400 mb-3.5">
            Espaces de travail
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {quickActions.map((card) => {
              const Icon = card.icon
              return (
                <button
                  key={card.title}
                  type="button"
                  onClick={() => onNavigate(card.section)}
                  className="group text-left mat-surface rounded-2xl p-5 border border-stone-200/80 dark:border-white/10 hover:border-[#C8B5F5]/80 transition-all hover:-translate-y-0.5 flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-3">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-stone-900"
                      style={{ backgroundColor: `${card.accent}66` }}
                    >
                      <Icon size={18} />
                    </span>
                    <div>
                      <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-50 mb-1">
                        {card.title}
                      </h3>
                      <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">
                        {card.desc}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-800 dark:text-stone-200">
                    {card.cta}
                    <ArrowRight size={13} className="transition-transform group-hover:translate-x-1" />
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        {/* Bottom split: Recent Media + Recent Projects */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 mat-surface rounded-2xl p-5 border border-stone-200/80 dark:border-white/10 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                Dernières créations
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('galerie')}
                className="text-xs font-medium text-[#7456F1] dark:text-[#C8B5F5] hover:underline"
              >
                Tout voir →
              </button>
            </div>
            {media.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-200 dark:border-white/10 p-8 text-center text-xs text-stone-400">
                Aucune création pour le moment. Lancez une génération dans AI Studio ou importez un visuel dans Galerie.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {media.slice(0, 8).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onNavigate('galerie')}
                    className="group relative aspect-square rounded-xl overflow-hidden border border-stone-200/80 dark:border-white/10 bg-stone-100 dark:bg-stone-900"
                  >
                    {m.kind === 'video' ? (
                      <video
                        src={mediaUrl(m.id)}
                        muted
                        preload="metadata"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={mediaUrl(m.id)}
                        alt={m.originalFilename}
                        loading="lazy"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 mat-surface rounded-2xl p-5 border border-stone-200/80 dark:border-white/10 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-stone-900 dark:text-stone-50">
                Dossiers récents
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('studio')}
                className="text-xs font-medium text-[#7456F1] dark:text-[#C8B5F5] hover:underline"
              >
                AI Studio →
              </button>
            </div>
            <ul className="flex flex-col gap-2">
              {projects.slice(0, 5).map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectProject(p.id)
                      onNavigate('studio')
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-stone-50/90 dark:bg-white/[0.04] hover:bg-[#C8B5F5]/15 border border-stone-200/70 dark:border-white/[0.08] transition-colors text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Folder size={15} className="text-[#7456F1] dark:text-[#C8B5F5] shrink-0" />
                      <span className="text-xs font-medium text-stone-800 dark:text-stone-100 truncate">
                        {p.name}
                      </span>
                    </div>
                    <span className="text-[11px] text-stone-400 shrink-0">
                      {p.mediaCount} média{p.mediaCount > 1 ? 's' : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  )
}
