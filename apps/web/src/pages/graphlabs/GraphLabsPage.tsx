import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  Film,
  Image as ImageIcon,
  Inbox,
  Moon,
  Sparkles,
  Sun,
  Type,
  Wand2,
  Workflow,
  Zap,
} from 'lucide-react'
import { fetchCatalog, type CatalogModel } from '../../api/studio'
import { ACCENT, PORT_COLORS } from './graph'
import { useTheme } from './useTheme'

const STUDIO_PATH = '/apps/graphlabs/studio'

const CAPABILITIES = [
  {
    title: "Génération d'images et de vidéos",
    detail: 'Produisez visuels et séquences animées depuis une seule chaîne de nœuds.',
    icon: ImageIcon,
  },
  {
    title: 'Workflows multimodèles',
    detail: 'Reliez prompts, générateurs et sorties avec des ports typés et colorés.',
    icon: Workflow,
  },
  {
    title: 'Tout est enregistré',
    detail: 'Workflows sauvegardés automatiquement, résultats rangés dans vos projets.',
    icon: Zap,
  },
]

const STEPS = [
  { n: '01', title: 'Entrées', text: 'Écrivez votre direction créative dans un nœud TEXT.' },
  { n: '02', title: 'Brancher', text: 'Tirez un câble du port Prompt vers un générateur d’image ou de vidéo.' },
  { n: '03', title: 'Générer', text: 'Choisissez le modèle, le format, puis lancez : le nœud suit la génération.' },
  { n: '04', title: 'Sorties', text: 'Les résultats se rassemblent dans SORTIES et dans les médias du projet.' },
]

const KIND_META = {
  image: { label: 'Image', icon: ImageIcon, color: PORT_COLORS.image },
  video: { label: 'Vidéo', icon: Film, color: PORT_COLORS.video },
  upscale: { label: 'Amélioration', icon: Wand2, color: '#FFC6AE' },
} as const

export function GraphLabsPage() {
  const [theme, toggleTheme] = useTheme()
  const [catalog, setCatalog] = useState<{ provider: string | null; models: CatalogModel[] } | null>(null)
  const [catalogError, setCatalogError] = useState(false)

  useEffect(() => {
    document.title = 'GraphLabs — EPITAPH STUDIOS'
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
    fetchCatalog()
      .then(setCatalog)
      .catch(() => setCatalogError(true))
  }, [])

  const live = Boolean(catalog?.provider)

  return (
    <div data-theme={theme} className="epitaph-landing min-h-screen relative overflow-hidden">
      <div aria-hidden="true" className="bg-subtle-pattern pointer-events-none absolute inset-0 opacity-75 dark:opacity-65" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-40 right-[4%] w-[620px] h-[620px] rounded-full blur-3xl bg-[#C8B5F5]/22 dark:bg-[#C8B5F5]/10"
      />

      {/* Top bar */}
      <header className="relative z-20 max-w-7xl mx-auto flex items-center justify-between gap-4 px-5 md:px-8 py-6">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-tighter text-stone-900 dark:text-stone-100 hover:opacity-75 transition-opacity"
        >
          <ArrowLeft size={15} /> EPITAPH STUDIOS
        </Link>
        <div className="flex items-center gap-2.5">
          <StatusPill catalog={catalog} error={catalogError} />
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'}
            className="w-8 h-8 rounded-full border border-stone-300/70 dark:border-white/15 flex items-center justify-center text-stone-600 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-white/10"
          >
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
          <Link to={STUDIO_PATH} className="hidden sm:inline-flex btn-primary px-4 py-2 rounded-full text-xs font-medium">
            Ouvrir le studio
          </Link>
        </div>
      </header>

      <main className="relative z-10 max-w-7xl mx-auto px-5 md:px-8 pb-24 flex flex-col gap-24">
        {/* Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center pt-8 md:pt-14" aria-labelledby="gl-title">
          <div className="lg:col-span-6 flex flex-col items-start">
            <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-4">
              01 / Studio IA
            </div>
            <h1
              id="gl-title"
              className="graphlabs-title-shimmer text-6xl md:text-7xl xl:text-8xl font-semibold tracking-tighter leading-[1.08] pb-2 inline-flex items-center gap-4"
            >
              <span>GraphLabs</span>
              <span aria-hidden="true" className="inline-block w-3.5 h-3.5 rounded-full bg-[#C8B5F5] shadow-[0_0_20px_rgba(200,181,245,0.9)] animate-pulse" />
            </h1>
            <p className="text-2xl md:text-3xl font-medium tracking-tight text-stone-800 dark:text-stone-200 leading-tight mt-3 mb-4">
              Imaginez sans limites.
            </p>
            <p className="text-base md:text-lg text-stone-600 dark:text-stone-400 font-light leading-relaxed max-w-xl mb-9">
              Générez des images, créez des vidéos et orchestrez vos intelligences artificielles dans
              un canevas de nœuds : chaque idée devient un workflow que vous pouvez rejouer.
            </p>
            <div className="flex flex-wrap gap-3.5">
              <Link to={STUDIO_PATH} className="btn-primary px-7 py-3.5 rounded-full text-sm font-medium inline-flex items-center gap-2">
                Ouvrir GraphLabs <ArrowRight size={16} />
              </Link>
              <Link to="/apps/graphlabs/studio?mode=demo" className="btn-secondary px-7 py-3.5 rounded-full text-sm font-medium inline-flex items-center gap-2">
                Essayer sans compte
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <MiniGraph />
          </div>
        </section>

        {/* Capabilities */}
        <section aria-label="Capacités" className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {CAPABILITIES.map(({ title, detail, icon: Icon }) => (
            <div key={title} className="mat-surface rounded-2xl p-5 border border-stone-200/75 dark:border-white/10 flex flex-col gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#C8B5F5]/35 dark:bg-[#C8B5F5]/20 border border-[#C8B5F5]/70 dark:border-[#C8B5F5]/35 flex items-center justify-center text-stone-900 dark:text-[#C8B5F5]">
                <Icon size={17} />
              </span>
              <h2 className="text-sm font-semibold tracking-tight text-stone-900 dark:text-stone-100">{title}</h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 font-light leading-relaxed">{detail}</p>
            </div>
          ))}
        </section>

        {/* How it works */}
        <section id="fonctionnement" aria-labelledby="gl-how" className="scroll-mt-8">
          <h2 id="gl-how" className="text-4xl md:text-5xl font-medium tracking-tighter text-stone-900 dark:text-stone-50 mb-3">
            De l’idée au résultat,
            <br />
            en quatre gestes.
          </h2>
          <p className="text-stone-500 dark:text-stone-400 text-lg font-light max-w-xl mb-10">
            Le même principe que la démonstration de la page d’accueil, cette fois avec vos projets.
          </p>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STEPS.map((s) => (
              <li key={s.n} className="mat-surface rounded-2xl p-5 border border-stone-200/75 dark:border-white/10">
                <div className="text-[10px] font-bold tracking-widest text-[#8e6ff0] dark:text-[#C8B5F5] mb-3">{s.n}</div>
                <h3 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-100 mb-1.5">{s.title}</h3>
                <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Models (live catalog) */}
        <section aria-labelledby="gl-models">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <h2 id="gl-models" className="text-4xl md:text-5xl font-medium tracking-tighter text-stone-900 dark:text-stone-50 mb-3">
                Le bon modèle pour chaque idée.
              </h2>
              <p className="text-stone-500 dark:text-stone-400 text-lg font-light max-w-xl">
                Liste lue en direct sur le serveur : seuls les modèles réellement branchés sont marqués disponibles.
              </p>
            </div>
          </div>
          {catalogError ? (
            <p className="mat-surface rounded-2xl p-5 text-sm text-stone-500 dark:text-stone-400">
              Le catalogue n’a pas pu être chargé : l’API locale ne répond pas.
            </p>
          ) : !catalog ? (
            <p role="status" className="text-sm text-stone-400">Chargement du catalogue…</p>
          ) : (
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {catalog.models.map((m) => {
                const meta = KIND_META[m.kind]
                const Icon = meta.icon
                return (
                  <li key={m.id} className="mat-surface rounded-2xl p-5 border border-stone-200/75 dark:border-white/10 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                        <span className="w-6 h-6 rounded-lg flex items-center justify-center text-stone-900" style={{ backgroundColor: meta.color }}>
                          <Icon size={12} />
                        </span>
                        {meta.label}
                      </span>
                      {m.available ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 size={12} /> Disponible
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-stone-400">
                          <CircleDashed size={12} /> Bientôt
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-semibold tracking-tight text-stone-900 dark:text-stone-100">{m.label}</h3>
                    <p className="text-xs text-stone-500 dark:text-stone-400 leading-relaxed">{m.description}</p>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        {/* Honest status + CTA */}
        <section className="mat-surface rounded-[1.75rem] p-6 md:p-8 border border-[#C8B5F5]/65 dark:border-[#C8B5F5]/30 bg-gradient-to-r from-white/95 via-[#C8B5F5]/12 to-[#C8B5F5]/25 dark:from-[#17171B] dark:via-[#1b1924] dark:to-[#C8B5F5]/15 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <span className="w-12 h-12 rounded-2xl bg-[#C8B5F5]/40 dark:bg-[#C8B5F5]/25 border border-[#C8B5F5]/75 flex items-center justify-center text-stone-900 dark:text-[#ece6ff] shrink-0">
              <Sparkles size={20} />
            </span>
            <div className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed max-w-2xl">
              <strong className="text-stone-900 dark:text-stone-50">État actuel :</strong> le studio, la
              sauvegarde des workflows et la bibliothèque de médias fonctionnent.{' '}
              {live
                ? 'La génération IA est active sur ce serveur.'
                : 'La génération IA s’activera dès qu’un fournisseur sera configuré côté serveur : rien n’est simulé en attendant.'}{' '}
              Les générateurs travaillent à partir d’un prompt texte ; l’image de référence en entrée arrivera
              plus tard.
            </div>
          </div>
          <Link to={STUDIO_PATH} className="btn-primary shrink-0 px-7 py-3.5 rounded-full text-sm font-medium inline-flex items-center justify-center gap-2">
            Ouvrir GraphLabs <ArrowRight size={16} />
          </Link>
        </section>
      </main>

      <footer className="relative z-10 border-t border-stone-200/80 dark:border-white/10 py-10 px-6 text-center text-xs text-stone-400">
        EPITAPH STUDIOS — Tous vos outils. Un seul espace.
      </footer>
    </div>
  )
}

function StatusPill({ catalog, error }: { catalog: { provider: string | null } | null; error: boolean }) {
  const [label, dot] = error
    ? ['API hors ligne', 'bg-stone-400']
    : !catalog
      ? ['…', 'bg-stone-300']
      : catalog.provider
        ? ['Disponible', 'bg-emerald-400']
        : ['Studio disponible · IA à configurer', 'bg-amber-400']
  return (
    <span className="hidden md:inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold text-stone-900 dark:text-stone-100 border border-black/10 dark:border-white/10 bg-[#C8B5F5]/40 dark:bg-[#C8B5F5]/15">
      <span className={`w-2 h-2 rounded-full ${dot}`} />
      {label}
    </span>
  )
}

/** Static illustration of a TEXT → IMAGE GEN → SORTIES graph (no fake results). */
function MiniGraph() {
  const node = 'glass-panel rounded-2xl p-3.5 border border-white/90 dark:border-white/12 shadow-xl bg-white/95 dark:bg-[#191920]/95'
  const port = 'absolute w-5 h-5 rounded-full border-2 border-white dark:border-stone-900 shadow-md'
  return (
    <div
      aria-hidden="true"
      className="mat-surface rounded-[2rem] p-4 border border-[#C8B5F5]/60 dark:border-[#C8B5F5]/25 shadow-2xl bg-white/95 dark:bg-[#151519]"
    >
      <div className="flex items-center gap-2 pb-3 mb-3 border-b border-stone-200/80 dark:border-white/10 px-1">
        <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
        <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
        <span className="w-2.5 h-2.5 rounded-full bg-stone-200 dark:bg-white/15" />
        <span className="ml-2 text-xs font-medium text-stone-400">Mon_premier_workflow.graph</span>
      </div>
      <div
        className="relative rounded-2xl border border-stone-200/80 dark:border-white/10 bg-[#F9F8F6] dark:bg-[#0F0F13] h-[340px] overflow-hidden"
        style={{ backgroundImage: 'radial-gradient(rgba(148, 134, 185, 0.30) 1px, transparent 1px)', backgroundSize: '20px 20px' }}
      >
        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 560 340" preserveAspectRatio="none">
          <defs>
            <linearGradient id="mg-a" x1="0" x2="1">
              <stop offset="0%" stopColor={PORT_COLORS.prompt} />
              <stop offset="100%" stopColor={PORT_COLORS.prompt} />
            </linearGradient>
            <linearGradient id="mg-b" x1="0" x2="1">
              <stop offset="0%" stopColor={PORT_COLORS.image} />
              <stop offset="100%" stopColor="#F5D99A" />
            </linearGradient>
          </defs>
          <path d="M 176 120 C 216 120, 196 96, 232 96" stroke="url(#mg-a)" strokeWidth="2.4" fill="none" />
          <path d="M 176 120 C 216 120, 196 96, 232 96" stroke="#fff" strokeOpacity="0.85" strokeWidth="2" fill="none" className="gl-wire-flow" />
          <path d="M 392 96 C 428 96, 404 196, 440 196" stroke="url(#mg-b)" strokeWidth="2.4" fill="none" />
        </svg>

        <div className={`${node} absolute left-[3%] top-[22%] w-[29%]`}>
          <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-wider text-stone-400 mb-2">
            <span className="w-4 h-4 rounded flex items-center justify-center text-stone-900" style={{ backgroundColor: PORT_COLORS.prompt }}><Type size={9} /></span>
            TEXT #1
          </div>
          <div className="space-y-1.5">
            <div className="h-1.5 rounded-full bg-stone-200 dark:bg-white/15" />
            <div className="h-1.5 rounded-full bg-stone-200 dark:bg-white/15 w-4/5" />
            <div className="h-1.5 rounded-full bg-stone-200 dark:bg-white/15 w-3/5" />
          </div>
          <span className={`${port} -right-2.5 top-1/2 -translate-y-1/2`} style={{ backgroundColor: PORT_COLORS.prompt }} />
        </div>

        <div className={`${node} gl-generating-ring border-transparent absolute left-[41%] top-[12%] w-[29%]`}>
          <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-wider text-stone-400 mb-2">
            <span className="w-4 h-4 rounded flex items-center justify-center text-stone-900" style={{ backgroundColor: ACCENT }}><ImageIcon size={9} /></span>
            IMAGE GEN #1
          </div>
          <div className="h-20 rounded-xl bg-gradient-to-br from-[#C8B5F5]/25 via-transparent to-[#A9D9F5]/20 border border-stone-200/70 dark:border-white/10" />
          <div className="mt-2 h-5 w-16 ml-auto rounded-md bg-[#C8B5F5]/40 border border-[#C8B5F5]" />
          <span className={`${port} -left-2.5 top-[30%]`} style={{ backgroundColor: PORT_COLORS.prompt }} />
          <span className={`${port} -right-2.5 top-[30%]`} style={{ backgroundColor: PORT_COLORS.image }} />
        </div>

        <div className={`${node} absolute left-[79%] top-[44%] w-[19%]`}>
          <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-wider text-stone-400 mb-2">
            <span className="w-4 h-4 rounded flex items-center justify-center text-stone-900 bg-[#F5D99A]"><Inbox size={9} /></span>
            SORTIES
          </div>
          <div className="grid grid-cols-2 gap-1">
            <div className="aspect-square rounded-md bg-stone-100 dark:bg-white/[0.06]" />
            <div className="aspect-square rounded-md bg-stone-100 dark:bg-white/[0.06]" />
          </div>
          <span className={`${port} -left-2.5 top-[40%]`} style={{ backgroundColor: PORT_COLORS.image }} />
        </div>
      </div>
    </div>
  )
}
