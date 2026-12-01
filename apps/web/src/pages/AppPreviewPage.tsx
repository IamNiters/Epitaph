import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Layers, Sparkles, Sliders, Wand2 } from 'lucide-react'

interface AppPreviewPageProps {
  appName: string
  category: string
  headline: string
  description: string
  accent: string
  capabilities: string[]
  /** When the app is usable: primary button target and label. */
  launch?: { to: string; label: string }
}

export function AppPreviewPage({
  appName,
  category,
  headline,
  description,
  accent,
  capabilities,
  launch,
}: AppPreviewPageProps) {
  useEffect(() => {
    document.title = `${appName} — EPITAPH STUDIOS (Aperçu)`
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [appName])

  return (
    <div className="epitaph-landing min-h-screen flex flex-col justify-between px-6 py-8">
      {/* Top Bar */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-tighter text-stone-900 hover:opacity-75 transition-opacity"
        >
          <ArrowLeft size={15} />
          EPITAPH STUDIOS
        </Link>
        <span
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-semibold text-stone-900 border border-black/10"
          style={{ backgroundColor: `${accent}66` }}
        >
          <span className="w-2 h-2 rounded-full bg-stone-900/70" />
          Aperçu produit · Bientôt disponible
        </span>
      </header>

      {/* Main Preview Card */}
      <main className="max-w-4xl w-full mx-auto my-12">
        <div className="mat-surface rounded-[2.25rem] p-8 md:p-12 relative overflow-hidden border border-stone-200/80">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full blur-3xl opacity-45"
            style={{ backgroundColor: accent }}
          />

          <div className="relative z-10">
            <div className="inline-flex items-center gap-2.5 mb-6">
              <span
                className="w-11 h-11 rounded-2xl flex items-center justify-center text-stone-900 shadow-sm border border-white/80"
                style={{ backgroundColor: accent }}
              >
                <Layers size={20} />
              </span>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
                  {category}
                </div>
                <div className="text-lg font-semibold tracking-tight text-stone-900">
                  {appName}
                </div>
              </div>
            </div>

            <h1 className="text-4xl md:text-5xl font-medium tracking-tighter text-stone-900 leading-[1.06] mb-5">
              {headline}
            </h1>

            <p className="text-base md:text-lg text-stone-600 font-light leading-relaxed max-w-2xl mb-8">
              {description}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mb-9">
              {capabilities.map((cap, idx) => {
                const Icon = idx === 0 ? Wand2 : idx === 1 ? Layers : Sliders
                return (
                  <div
                    key={cap}
                    className="rounded-2xl p-4 bg-stone-50/90 border border-stone-200/75 flex flex-col gap-2.5"
                  >
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center text-stone-900"
                      style={{ backgroundColor: `${accent}88` }}
                    >
                      <Icon size={15} />
                    </span>
                    <div className="text-xs font-semibold text-stone-800">{cap}</div>
                  </div>
                )
              })}
            </div>

            <div className="rounded-2xl bg-stone-50 border border-stone-200/80 p-4 mb-8 flex items-start gap-3 text-xs text-stone-600 leading-relaxed">
              <Sparkles size={16} className="text-stone-500 shrink-0 mt-0.5" />
              <p>
                <strong>État d&apos;avancement :</strong>{' '}
                {launch
                  ? `une première version de ${appName} est disponible : elle couvre une partie des fonctionnalités présentées ici.`
                  : `${appName} est actuellement en préparation au sein de l’écosystème EPITAPH STUDIOS. Vous pouvez dès maintenant tester le prototype d’atelier créatif local ou revenir à la présentation complète.`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3.5">
              <Link
                to={launch?.to ?? '/app'}
                className="btn-primary px-7 py-3.5 rounded-full text-sm font-medium inline-flex items-center gap-2"
              >
                {launch?.label ?? 'Ouvrir l’atelier local'}
                <ArrowRight size={16} />
              </Link>
              <Link
                to="/"
                className="btn-secondary px-7 py-3.5 rounded-full text-sm font-medium inline-flex items-center gap-2"
              >
                <ArrowLeft size={16} />
                Retour à l&apos;accueil
              </Link>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-5xl w-full mx-auto text-center text-xs text-stone-400">
        EPITAPH STUDIOS — Tous vos outils. Un seul espace.
      </footer>
    </div>
  )
}
