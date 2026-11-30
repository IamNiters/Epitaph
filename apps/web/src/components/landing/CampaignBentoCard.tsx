import { useState, type SyntheticEvent } from 'react'
import { CheckCircle2, Layers, Megaphone, Palette, Sparkles, Users } from 'lucide-react'

function fallbackImage(localFile: string) {
  return (event: SyntheticEvent<HTMLImageElement>) => {
    const target = event.currentTarget
    if (target.dataset.fallbackApplied) return
    target.dataset.fallbackApplied = '1'
    target.src = `/graphlab/${localFile}`
  }
}

const VARIATIONS = [
  {
    id: 'editorial',
    label: 'Variation A — Éditorial',
    headline: 'Lumière d’Atelier',
    bgClass:
      'from-[#F5D99A]/50 via-[#FFF8EB] to-[#FFC6AE]/35 dark:from-[#F5D99A]/25 dark:via-[#221f1a] dark:to-[#FFC6AE]/18',
    badgeClass: 'bg-stone-900 text-white dark:bg-[#F5D99A] dark:text-stone-900',
  },
  {
    id: 'minimal',
    label: 'Variation B — Minimal',
    headline: 'Formes Pures',
    bgClass:
      'from-[#A9D9F5]/35 via-[#F7F9FC] to-[#F5D99A]/40 dark:from-[#A9D9F5]/20 dark:via-[#1a1d22] dark:to-[#F5D99A]/20',
    badgeClass: 'bg-[#7456F1] text-white',
  },
] as const

export function CampaignBentoCard() {
  const [variationIdx, setVariationIdx] = useState(0)
  const activeVariation = VARIATIONS[variationIdx]

  return (
    <article className="bento-card campaign-card md:col-span-12 mat-surface rounded-[2rem] p-8 md:p-10 flex flex-col lg:flex-row gap-8 relative overflow-hidden group min-h-[560px] border-[#F5D99A]/70 dark:border-[#F5D99A]/25 bg-gradient-to-br from-white via-[#F5D99A]/10 to-[#F5D99A]/25 dark:from-[#17171B] dark:via-[#1c1a16] dark:to-[#F5D99A]/12">
      {/* Left editorial copy */}
      <div className="relative z-10 w-full lg:w-[34%] flex flex-col justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2.5 mb-5">
            <span className="w-9 h-9 rounded-xl bg-[#F5D99A]/50 dark:bg-[#F5D99A]/25 border border-[#F5D99A] flex items-center justify-center text-stone-900 dark:text-[#F5D99A] shadow-sm">
              <Megaphone size={17} />
            </span>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-stone-400 tracking-widest uppercase">
                06 — Studio de campagnes créatives
              </span>
              <span className="text-sm font-semibold text-stone-900 dark:text-stone-100 tracking-tight">
                Campaign
              </span>
            </div>
          </div>

          <h3 className="text-2xl md:text-4xl font-medium tracking-tight text-stone-900 dark:text-stone-50 mb-4 leading-[1.12]">
            Une idée. Tous vos formats.
          </h3>

          <p className="text-stone-600 dark:text-stone-400 text-sm md:text-base font-light leading-relaxed mb-6">
            Concevez des campagnes visuelles cohérentes et déclinez vos créations sur tous vos
            supports de communication.
          </p>

          <div className="flex flex-wrap gap-2">
            {[
              'Briefs & Brand Kits',
              'Concepts assistés IA',
              'Déclinaison auto',
              'Bibliothèque d’assets',
              'Variations créatives',
              'Validation d’équipe',
            ].map((tag) => (
              <span
                key={tag}
                className="text-[11px] font-medium text-stone-700 dark:text-stone-200 bg-white/85 dark:bg-white/[0.06] border border-[#F5D99A]/75 dark:border-[#F5D99A]/30 px-3 py-1 rounded-full shadow-xs"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        {/* Interactive Variation switcher */}
        <div className="flex flex-col gap-2 pt-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-stone-400">
            Tester une variation créative
          </span>
          <div className="flex flex-wrap gap-2">
            {VARIATIONS.map((variant, index) => (
              <button
                key={variant.id}
                type="button"
                onClick={() => setVariationIdx(index)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                  variationIdx === index
                    ? 'bg-stone-900 text-white border-stone-900 dark:bg-white dark:text-stone-900 dark:border-white shadow-sm'
                    : 'bg-white/80 dark:bg-white/[0.06] text-stone-600 dark:text-stone-300 border-stone-200 dark:border-white/15 hover:border-stone-400'
                }`}
              >
                {variant.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right realistic multi-format campaign dashboard */}
      <div className="relative z-10 flex-1 glass-panel parallax-content rounded-3xl p-4 md:p-5 flex flex-col gap-4 shadow-2xl border border-white/90 dark:border-white/10 bg-white/85 dark:bg-[#19191E]/90">
        {/* Dashboard top bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-200/70 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-lg bg-[#F5D99A]/50 dark:bg-[#F5D99A]/25 text-stone-900 dark:text-[#F5D99A] text-[10px] font-bold tracking-tight">
              Campagne · Lancement Automne
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-stone-500 dark:text-stone-400">
              <Sparkles size={12} className="text-amber-600 dark:text-[#F5D99A]" />
              Adaptation auto · 6 formats
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Brand kit mini swatches */}
            <div
              className="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg bg-stone-50 dark:bg-white/[0.05] border border-stone-200/70 dark:border-white/10"
              title="Kit de marque"
            >
              <Palette size={11} className="text-stone-400 mr-0.5" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#1C1B1A] dark:bg-white" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#F5D99A]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#F5B7C7]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#A9D9F5]" />
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
              <CheckCircle2 size={11} />
              Validé (3/3)
            </span>
          </div>
        </div>

        {/* Multi-format editorial composition: all 6 requested formats */}
        <div className="grid grid-cols-2 md:grid-cols-12 gap-3 flex-1">
          {/* 1. Website Hero Visual (16:9) */}
          <div className="campaign-format-tile col-span-2 md:col-span-7 bg-stone-50 dark:bg-white/[0.04] rounded-2xl p-3 border border-stone-200/70 dark:border-white/10 flex flex-col gap-2 shadow-xs">
            <div className="flex justify-between items-center text-[10px] text-stone-500 dark:text-stone-400">
              <span className="font-semibold text-stone-800 dark:text-stone-100">Hero Site Web</span>
              <span>1920 × 1080</span>
            </div>
            <div
              className={`flex-1 min-h-[115px] rounded-xl bg-gradient-to-br ${activeVariation.bgClass} border border-white dark:border-white/10 p-4 flex items-center justify-between gap-3 relative overflow-hidden`}
            >
              <div className="relative z-10 max-w-[60%]">
                <span
                  className={`inline-block text-[8px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full mb-1.5 ${activeVariation.badgeClass}`}
                >
                  Édition 2026
                </span>
                <div className="text-base md:text-lg font-semibold tracking-tight text-stone-900 dark:text-white leading-tight">
                  {activeVariation.headline}
                </div>
                <div className="text-[10px] text-stone-600 dark:text-stone-300 mt-1">
                  Collection créative · Disponible partout
                </div>
              </div>
              <div className="w-24 h-24 rounded-xl overflow-hidden shadow-md border border-white/80 dark:border-white/15 shrink-0">
                <img
                  src="https://images.unsplash.com/photo-1605721911519-3dfeb3be25e7?q=80&w=600&auto=format&fit=crop"
                  onError={fallbackImage('abstract-orange.jpg')}
                  alt="Déclinaison Hero Site Web"
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* 2. Instagram Post (1:1) */}
          <div className="campaign-format-tile col-span-1 md:col-span-5 bg-stone-50 dark:bg-white/[0.04] rounded-2xl p-3 border border-stone-200/70 dark:border-white/10 flex flex-col gap-2 shadow-xs">
            <div className="flex justify-between items-center text-[10px] text-stone-500 dark:text-stone-400">
              <span className="font-semibold text-stone-800 dark:text-stone-100">
                Post Instagram
              </span>
              <span>1080 × 1080</span>
            </div>
            <div
              className={`flex-1 min-h-[115px] rounded-xl bg-gradient-to-tr ${activeVariation.bgClass} border border-white dark:border-white/10 p-3 flex flex-col justify-between relative overflow-hidden`}
            >
              <img
                src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=600&auto=format&fit=crop"
                onError={fallbackImage('moodboard-blue.jpg')}
                alt="Déclinaison Post Instagram"
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover opacity-35 mix-blend-multiply dark:mix-blend-normal dark:opacity-30"
              />
              <span className="relative z-10 text-[9px] font-bold uppercase tracking-widest text-stone-700 dark:text-stone-200">
                EPITAPH
              </span>
              <div className="relative z-10">
                <div className="text-sm font-semibold text-stone-900 dark:text-white leading-tight">
                  {activeVariation.headline}
                </div>
                <div className="text-[9px] text-stone-600 dark:text-stone-300 mt-0.5">
                  Découvrir la série →
                </div>
              </div>
            </div>
          </div>

          {/* 3. Instagram Story (9:16) */}
          <div className="campaign-format-tile col-span-1 md:col-span-3 bg-stone-50 dark:bg-white/[0.04] rounded-2xl p-3 border border-stone-200/70 dark:border-white/10 flex flex-col gap-2 shadow-xs">
            <div className="flex justify-between items-center text-[10px] text-stone-500 dark:text-stone-400">
              <span className="font-semibold text-stone-800 dark:text-stone-100 truncate">
                Story IG
              </span>
              <span>9:16</span>
            </div>
            <div
              className={`h-32 rounded-xl bg-gradient-to-b ${activeVariation.bgClass} border border-white dark:border-white/10 p-2.5 flex flex-col justify-between relative overflow-hidden`}
            >
              <div className="flex gap-1">
                <span className="h-0.5 flex-1 bg-stone-900 dark:bg-white rounded-full" />
                <span className="h-0.5 flex-1 bg-stone-900/25 dark:bg-white/25 rounded-full" />
                <span className="h-0.5 flex-1 bg-stone-900/25 dark:bg-white/25 rounded-full" />
              </div>
              <div className="text-xs font-semibold text-stone-900 dark:text-white leading-tight">
                {activeVariation.headline}
              </div>
              <span className="self-center px-2 py-0.5 rounded-full bg-white/90 text-[8px] font-semibold text-stone-800 shadow-xs">
                Voir le lookbook
              </span>
            </div>
          </div>

          {/* 4. Vertical Reel (9:16) */}
          <div className="campaign-format-tile col-span-1 md:col-span-3 bg-stone-50 dark:bg-white/[0.04] rounded-2xl p-3 border border-stone-200/70 dark:border-white/10 flex flex-col gap-2 shadow-xs">
            <div className="flex justify-between items-center text-[10px] text-stone-500 dark:text-stone-400">
              <span className="font-semibold text-stone-800 dark:text-stone-100 truncate">
                Reel vertical
              </span>
              <span>9:16</span>
            </div>
            <div className="h-32 rounded-xl bg-stone-900 border border-stone-800 dark:border-white/15 p-2.5 flex flex-col justify-between relative overflow-hidden text-white">
              <img
                src="https://images.unsplash.com/photo-1550745165-9bc0b252726f?q=80&w=600&auto=format&fit=crop"
                onError={fallbackImage('art-3d-cubes.jpg')}
                alt="Déclinaison Reel vertical"
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
              <span className="relative z-10 self-start px-1.5 py-0.5 rounded bg-[#F5B7C7] text-stone-900 text-[8px] font-bold">
                REEL · 15s
              </span>
              <div className="relative z-10 text-[11px] font-medium leading-tight">
                {activeVariation.headline}
              </div>
            </div>
          </div>

          {/* 5. Poster / Affiche (A3) */}
          <div className="campaign-format-tile col-span-1 md:col-span-3 bg-stone-50 dark:bg-white/[0.04] rounded-2xl p-3 border border-stone-200/70 dark:border-white/10 flex flex-col gap-2 shadow-xs">
            <div className="flex justify-between items-center text-[10px] text-stone-500 dark:text-stone-400">
              <span className="font-semibold text-stone-800 dark:text-stone-100 truncate">
                Affiche Print
              </span>
              <span>A3</span>
            </div>
            <div className="h-32 rounded-xl bg-[#FAF8F4] dark:bg-[#23211d] border border-stone-200 dark:border-white/10 p-2.5 flex flex-col justify-between shadow-inner">
              <div className="h-14 rounded-lg bg-gradient-to-br from-[#F5D99A] via-[#FFC6AE] to-[#F5B7C7]" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-tight text-stone-900 dark:text-stone-100 truncate">
                  {activeVariation.headline}
                </div>
                <div className="text-[8px] text-stone-500 dark:text-stone-400">
                  Paris · Octobre 2026
                </div>
              </div>
            </div>
          </div>

          {/* 6. Advertising Banner + Assets summary */}
          <div className="campaign-format-tile col-span-2 md:col-span-3 bg-stone-50 dark:bg-white/[0.04] rounded-2xl p-3 border border-stone-200/70 dark:border-white/10 flex flex-col justify-between gap-2 shadow-xs">
            <div className="flex justify-between items-center text-[10px] text-stone-500 dark:text-stone-400">
              <span className="font-semibold text-stone-800 dark:text-stone-100 truncate">
                Bannière pub
              </span>
              <span>728 × 90</span>
            </div>
            <div
              className={`rounded-xl bg-gradient-to-r ${activeVariation.bgClass} border border-white dark:border-white/10 px-3 py-2.5 flex items-center justify-between gap-2`}
            >
              <span className="text-[10px] font-semibold text-stone-900 dark:text-white truncate">
                {activeVariation.headline}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-stone-900 text-white dark:bg-white dark:text-stone-900 text-[8px] font-semibold shrink-0">
                Explorer
              </span>
            </div>

            <div className="flex items-center justify-between pt-1 border-t border-stone-200/60 dark:border-white/10 text-[10px] text-stone-500 dark:text-stone-400">
              <span className="inline-flex items-center gap-1">
                <Layers size={11} /> 24 assets
              </span>
              <span className="inline-flex items-center gap-1">
                <Users size={11} /> Équipe
              </span>
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
