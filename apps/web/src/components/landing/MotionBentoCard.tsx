import { useState, type SyntheticEvent } from 'react'
import {
  Captions,
  Film,
  Music,
  Play,
  Scissors,
  Sparkles,
  Type,
  Upload,
  Wand2,
} from 'lucide-react'

function fallbackImage(localFile: string) {
  return (event: SyntheticEvent<HTMLImageElement>) => {
    const target = event.currentTarget
    if (target.dataset.fallbackApplied) return
    target.dataset.fallbackApplied = '1'
    target.src = `/graphlab/${localFile}`
  }
}

export function MotionBentoCard() {
  const [aspect, setAspect] = useState<'9:16' | '16:9'>('9:16')
  const [subtitlesOn, setSubtitlesOn] = useState(true)

  return (
    <article className="bento-card motion-card md:col-span-12 mat-surface rounded-[2rem] p-8 md:p-10 flex flex-col lg:flex-row gap-8 relative overflow-hidden group min-h-[540px] border-[#F5B7C7]/60 dark:border-[#F5B7C7]/25 bg-gradient-to-br from-white via-[#F5B7C7]/8 to-[#F5B7C7]/20 dark:from-[#17171B] dark:via-[#1c181b] dark:to-[#F5B7C7]/12">
      {/* Left editorial copy */}
      <div className="relative z-10 w-full lg:w-[36%] flex flex-col justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2.5 mb-5">
            <span className="w-9 h-9 rounded-xl bg-[#F5B7C7]/35 dark:bg-[#F5B7C7]/25 border border-[#F5B7C7]/70 flex items-center justify-center text-stone-900 dark:text-[#F5B7C7] shadow-sm">
              <Film size={17} />
            </span>
            <div className="flex flex-col">
              <span className="text-[10px] font-bold text-stone-400 tracking-widest uppercase">
                05 — Montage vidéo &amp; Social
              </span>
              <span className="text-sm font-semibold text-stone-900 dark:text-stone-100 tracking-tight">
                Motion
              </span>
            </div>
          </div>

          <h3 className="text-2xl md:text-4xl font-medium tracking-tight text-stone-900 dark:text-stone-50 mb-4 leading-[1.12]">
            Donnez du rythme à vos idées.
          </h3>

          <p className="text-stone-600 dark:text-stone-400 text-sm md:text-base font-light leading-relaxed mb-6">
            Montez vos vidéos, créez des Reels et donnez vie à vos contenus depuis un studio de
            montage en ligne.
          </p>

          <div className="flex flex-wrap gap-2">
            {[
              'Timeline multipiste',
              'Sous-titres auto',
              'Reels 9:16 & 16:9',
              'Transitions & FX',
              'Montage assisté IA',
              'Presets réseaux',
            ].map((tag) => (
              <span
                key={tag}
                className="text-[11px] font-medium text-stone-700 dark:text-stone-200 bg-white/80 dark:bg-white/[0.06] border border-[#F5B7C7]/50 dark:border-[#F5B7C7]/30 px-3 py-1 rounded-full shadow-xs"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-stone-500 dark:text-stone-400">
            <span className="w-2 h-2 rounded-full bg-[#F5B7C7]" />
            Export direct : Reels · TikTok · Shorts · YouTube 4K
          </span>
        </div>
      </div>

      {/* Right realistic browser video editor mockup */}
      <div className="relative z-10 flex-1 glass-panel parallax-content rounded-3xl p-4 md:p-5 flex flex-col gap-3.5 shadow-2xl border border-white/90 dark:border-white/10 bg-white/80 dark:bg-[#19191E]/90">
        {/* Editor top toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-stone-200/70 dark:border-white/10">
          <div className="flex items-center gap-2">
            <div className="flex gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F5B7C7]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#F5D99A]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#B9DCC4]" />
            </div>
            <span className="text-[11px] font-medium text-stone-500 dark:text-stone-400 ml-1">
              Teaser_Collection_Automne.mot
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAspect('9:16')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-all ${
                aspect === '9:16'
                  ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 shadow-sm'
                  : 'bg-stone-100 dark:bg-white/10 text-stone-500 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              9:16 Reels
            </button>
            <button
              type="button"
              onClick={() => setAspect('16:9')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold transition-all ${
                aspect === '16:9'
                  ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900 shadow-sm'
                  : 'bg-stone-100 dark:bg-white/10 text-stone-500 dark:text-stone-300 hover:text-stone-900 dark:hover:text-white'
              }`}
            >
              16:9 Vidéo
            </button>
            <button
              type="button"
              onClick={() => setSubtitlesOn((s) => !s)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-all ${
                subtitlesOn
                  ? 'bg-[#F5B7C7]/35 border-[#F5B7C7] text-stone-900 dark:text-white'
                  : 'bg-white dark:bg-white/5 border-stone-200 dark:border-white/10 text-stone-500 dark:text-stone-400'
              }`}
            >
              <Captions size={12} />
              Sous-titres
            </button>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-stone-900 text-white dark:bg-white dark:text-stone-900">
              <Upload size={11} />
              Exporter
            </span>
          </div>
        </div>

        {/* Middle preview area + side tools */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 flex-1 min-h-[210px]">
          {/* Left mini tools / effects */}
          <div className="hidden sm:flex sm:col-span-3 flex-col gap-2 bg-stone-50/90 dark:bg-white/[0.03] rounded-2xl p-3 border border-stone-100 dark:border-white/10">
            <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400">
              Effets &amp; IA
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white dark:bg-white/[0.06] p-2 border border-stone-100 dark:border-white/10 shadow-xs text-[11px] font-medium text-stone-800 dark:text-stone-100">
              <Sparkles size={13} className="text-[#c96f89] dark:text-[#F5B7C7] shrink-0" />
              <span className="truncate">Découpe IA</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white dark:bg-white/[0.06] p-2 border border-stone-100 dark:border-white/10 shadow-xs text-[11px] font-medium text-stone-700 dark:text-stone-200">
              <Type size={13} className="text-stone-500 dark:text-stone-400 shrink-0" />
              <span className="truncate">Titres animés</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-white dark:bg-white/[0.06] p-2 border border-stone-100 dark:border-white/10 shadow-xs text-[11px] font-medium text-stone-700 dark:text-stone-200">
              <Wand2 size={13} className="text-stone-500 dark:text-stone-400 shrink-0" />
              <span className="truncate">Fondu doux</span>
            </div>
            <div className="mt-auto rounded-xl bg-[#F5B7C7]/25 dark:bg-[#F5B7C7]/15 border border-[#F5B7C7]/50 dark:border-[#F5B7C7]/30 p-2">
              <div className="text-[9px] font-bold uppercase tracking-wider text-stone-600 dark:text-stone-200">
                Presets Export
              </div>
              <div className="text-[10px] text-stone-600 dark:text-stone-300 mt-0.5">
                1080×1920 · 60 ips
              </div>
            </div>
          </div>

          {/* Center Video Monitor */}
          <div className="sm:col-span-6 bg-[#18171A] rounded-2xl p-3 flex flex-col items-center justify-between relative overflow-hidden shadow-inner border border-stone-800/40 dark:border-white/10">
            <div className="w-full flex justify-between items-center text-[10px] text-stone-400 z-10">
              <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/90 font-medium">
                {aspect === '9:16' ? 'Reel 9:16' : 'Master 16:9'}
              </span>
              <span className="font-mono text-[10px] text-stone-300">00:14:08 / 00:45:00</span>
            </div>

            {/* Aspect-switching preview frame */}
            <div
              className={`relative my-2 rounded-xl overflow-hidden border border-white/15 shadow-2xl transition-all duration-500 ${
                aspect === '9:16' ? 'w-28 h-44' : 'w-full h-36'
              }`}
            >
              <img
                src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=800&auto=format&fit=crop"
                onError={fallbackImage('cyberpunk-city.jpg')}
                alt="Aperçu du montage vidéo Motion"
                loading="lazy"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/20" />

              {/* Animated title overlay */}
              <div className="absolute top-3 left-2.5 right-2.5 flex justify-between items-start">
                <span className="px-2 py-0.5 rounded-md bg-[#F5B7C7]/90 text-stone-900 text-[9px] font-bold tracking-tight">
                  NOUVELLE SAISON
                </span>
              </div>

              {/* Automatic subtitles overlay */}
              {subtitlesOn && (
                <div className="absolute bottom-2.5 left-2 right-2 text-center">
                  <span className="inline-block bg-black/75 backdrop-blur-sm text-white text-[9px] font-medium px-2 py-0.5 rounded-md">
                    Donnez du rythme à chaque plan.
                  </span>
                </div>
              )}
            </div>

            {/* Playback bar */}
            <div className="w-full flex items-center justify-center gap-3 z-10">
              <span className="w-6 h-6 rounded-full bg-white text-stone-900 flex items-center justify-center shadow-sm">
                <Play size={11} className="fill-stone-900 ml-0.5" />
              </span>
              <div className="flex-1 h-1 bg-white/15 rounded-full overflow-hidden">
                <div className="w-[42%] h-full bg-[#F5B7C7] rounded-full" />
              </div>
              <Scissors size={12} className="text-stone-400" />
            </div>
          </div>

          {/* Right Inspector */}
          <div className="hidden sm:flex sm:col-span-3 flex-col gap-2.5 bg-stone-50/90 dark:bg-white/[0.03] rounded-2xl p-3 border border-stone-100 dark:border-white/10">
            <div className="text-[9px] font-bold uppercase tracking-wider text-stone-400">
              Inspecteur
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex justify-between text-[10px] text-stone-500 dark:text-stone-400">
                <span>Vitesse</span>
                <span className="font-semibold text-stone-800 dark:text-stone-100">1.25×</span>
              </div>
              <div className="h-1.5 rounded-full bg-stone-200 dark:bg-white/10 overflow-hidden">
                <div className="w-3/5 h-full bg-[#F5B7C7] rounded-full" />
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <div className="flex justify-between text-[10px] text-stone-500 dark:text-stone-400">
                <span>Étalonnage</span>
                <span className="font-semibold text-stone-800 dark:text-stone-100">Cinéma doux</span>
              </div>
              <div className="h-1.5 rounded-full bg-stone-200 dark:bg-white/10 overflow-hidden">
                <div className="w-4/5 h-full bg-stone-700 dark:bg-stone-300 rounded-full" />
              </div>
            </div>
            <div className="mt-auto rounded-xl bg-white dark:bg-white/[0.06] p-2 border border-stone-100 dark:border-white/10 shadow-xs">
              <div className="text-[9px] font-bold text-stone-400 uppercase">Audio IA</div>
              <div className="text-[10px] font-medium text-stone-700 dark:text-stone-200 mt-0.5">
                Voix isolée · -14 LUFS
              </div>
            </div>
          </div>
        </div>

        {/* Multitrack Timeline */}
        <div className="bg-stone-50/95 dark:bg-[#131317] rounded-2xl p-3 border border-stone-200/70 dark:border-white/10 relative overflow-hidden">
          {/* Playhead */}
          <div
            aria-hidden="true"
            className="motion-playhead absolute top-2 bottom-2 left-[42%] w-0.5 bg-[#d96988] z-20 pointer-events-none"
          >
            <div className="w-2.5 h-2.5 -ml-[4px] -mt-1 rounded-full bg-[#d96988] border-2 border-white dark:border-stone-900 shadow-sm" />
          </div>

          <div className="flex flex-col gap-2">
            {/* Track T1: Titles & Subtitles */}
            <div className="flex items-center gap-2">
              <span className="w-10 text-[9px] font-bold uppercase text-stone-400 shrink-0">
                T1
              </span>
              <div className="flex-1 h-6 bg-stone-100 dark:bg-white/[0.05] rounded-lg relative flex items-center gap-1.5 px-1">
                <div className="h-4.5 w-[28%] rounded-md bg-[#B9A7F7]/75 border border-[#B9A7F7] px-2 flex items-center text-[9px] font-semibold text-stone-900 truncate">
                  Titre intro
                </div>
                <div className="h-4.5 w-[44%] ml-[6%] rounded-md bg-[#F5B7C7]/85 border border-[#F5B7C7] px-2 flex items-center text-[9px] font-semibold text-stone-900 truncate">
                  Sous-titres auto (FR)
                </div>
              </div>
            </div>

            {/* Track V1: Video Clips + Transitions */}
            <div className="flex items-center gap-2">
              <span className="w-10 text-[9px] font-bold uppercase text-stone-400 shrink-0">
                V1
              </span>
              <div className="flex-1 h-8 bg-stone-100 dark:bg-white/[0.05] rounded-lg flex items-center gap-1 px-1">
                <div className="h-6.5 w-[34%] rounded-md bg-gradient-to-r from-[#F5B7C7] to-[#FFC6AE] border border-white/70 px-2 flex items-center justify-between text-[9px] font-semibold text-stone-900 shadow-xs truncate">
                  <span>Plan_01.mov</span>
                  <span className="text-[8px] opacity-70">04s</span>
                </div>
                <span className="px-1 py-0.5 rounded bg-white dark:bg-stone-800 text-[8px] font-bold text-stone-600 dark:text-stone-200 border border-stone-200 dark:border-white/10 shadow-xs shrink-0">
                  FX
                </span>
                <div className="h-6.5 w-[32%] rounded-md bg-gradient-to-r from-[#A9D9F5] to-[#B9A7F7] border border-white/70 px-2 flex items-center justify-between text-[9px] font-semibold text-stone-900 shadow-xs truncate">
                  <span>Studio_Reel.mov</span>
                  <span className="text-[8px] opacity-70">06s</span>
                </div>
                <div className="h-6.5 flex-1 rounded-md bg-gradient-to-r from-[#F5D99A] to-[#B9DCC4] border border-white/70 px-2 flex items-center text-[9px] font-semibold text-stone-900 shadow-xs truncate">
                  Packshot.mov
                </div>
              </div>
            </div>

            {/* Track A1: Audio & SFX */}
            <div className="flex items-center gap-2">
              <span className="w-10 text-[9px] font-bold uppercase text-stone-400 shrink-0 flex items-center gap-1">
                <Music size={10} /> A1
              </span>
              <div className="flex-1 h-6 bg-stone-100 dark:bg-white/[0.05] rounded-lg flex items-center gap-1.5 px-1">
                <div className="h-4.5 w-[68%] rounded-md bg-[#B9DCC4]/85 border border-[#B9DCC4] px-2 flex items-center justify-between text-[9px] font-semibold text-stone-900 truncate">
                  <span>Ambiance_Electro_Douce.wav</span>
                  <span className="hidden md:flex items-center gap-0.5">
                    {[4, 8, 5, 10, 7, 11, 6, 9, 5, 8, 4, 7].map((h, i) => (
                      <span
                        key={i}
                        className="w-0.5 bg-stone-800/65 rounded-full"
                        style={{ height: `${h}px` }}
                      />
                    ))}
                  </span>
                </div>
                <div className="h-4.5 flex-1 rounded-md bg-[#F5D99A]/85 border border-[#F5D99A] px-2 flex items-center text-[9px] font-semibold text-stone-900 truncate">
                  SFX_Whoosh
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
