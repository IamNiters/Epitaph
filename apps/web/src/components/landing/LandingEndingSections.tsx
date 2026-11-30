import { useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  ArrowRight,
  Building2,
  Film,
  GraduationCap,
  Layers,
  Megaphone,
  MessagesSquare,
  Orbit,
  PenTool,
  Quote,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react'
import type { WaitlistAudience } from '../../api/client'

gsap.registerPlugin(ScrollTrigger)

interface LandingEndingSectionsProps {
  onOpenWorkspace: () => void
  onOpenWaitlist: (audience: WaitlistAudience) => void
  onScrollToSection: (sectionId: string) => void
}

const TESTIMONIAL_PLACEHOLDERS = [
  {
    profile: 'Créateur',
    roleLabel: 'Profil Créateur · Emplacement éditable',
    placeholderQuote:
      '« Espace réservé à un retour authentique d’un créateur indépendant utilisant les studios IA, graphiques et vidéo au sein d’un seul environnement. »',
    attribution: 'Identité et retour vérifié à renseigner',
    accentBg: 'bg-[#F2EEFE] dark:bg-[#B9A7F7]/15',
    accentBorder: 'border-[#D8CCF8]/80 dark:border-[#B9A7F7]/25',
    accentText: 'text-[#5A42B5] dark:text-[#D5C9FF]',
    dot: 'bg-[#B9A7F7]',
    icon: Sparkles,
  },
  {
    profile: 'Enseignant',
    roleLabel: 'Profil Enseignant · Emplacement éditable',
    placeholderQuote:
      '« Espace réservé au témoignage d’un enseignant ou responsable pédagogique accompagnant ses classes et projets étudiants avec Aula et les outils créatifs. »',
    attribution: 'Établissement et témoignage à renseigner',
    accentBg: 'bg-[#FFF3CA]/80 dark:bg-[#F5E5AD]/15',
    accentBorder: 'border-[#F5E5AD]/90 dark:border-[#F5E5AD]/25',
    accentText: 'text-[#7A5B10] dark:text-[#F5E5AD]',
    dot: 'bg-[#F5E5AD]',
    icon: GraduationCap,
  },
  {
    profile: 'Équipe professionnelle',
    roleLabel: 'Profil Équipe · Emplacement éditable',
    placeholderQuote:
      '« Espace réservé au retour d’une équipe créative coordonnant design, campagnes, suivi de projet et échanges quotidiens sur Epitaph Studios. »',
    attribution: 'Studio ou organisation à renseigner',
    accentBg: 'bg-[#EAF4EA] dark:bg-[#B9DFC5]/15',
    accentBorder: 'border-[#B9DFC5]/80 dark:border-[#B9DFC5]/25',
    accentText: 'text-[#28603F] dark:text-[#B9DFC5]',
    dot: 'bg-[#B9DFC5]',
    icon: Users,
  },
]

const PRICING_PLANS: Array<{
  title: string
  audienceLabel: string
  description: string
  cta: string
  audience: WaitlistAudience
  highlighted?: boolean
  accentBg: string
  accentBorder: string
  accentText: string
  icon: typeof GraduationCap
}> = [
  {
    title: 'Étudiant',
    audienceLabel: 'Individuel & apprentissage',
    description: 'Explorez les outils créatifs et développez vos compétences.',
    cta: "Découvrir l'offre",
    audience: 'student',
    accentBg: 'bg-[#EBF6FD] dark:bg-[#B2DBF5]/15',
    accentBorder: 'border-[#C5E4F7]/85 dark:border-[#B2DBF5]/25',
    accentText: 'text-[#266791] dark:text-[#B2DBF5]',
    icon: GraduationCap,
  },
  {
    title: 'Créateur',
    audienceLabel: 'Indépendants & professionnels',
    description: 'Donnez vie à vos projets avec un environnement créatif complet.',
    cta: "Découvrir l'offre",
    audience: 'creator',
    highlighted: true,
    accentBg: 'bg-[#F2EEFE] dark:bg-[#B9A7F7]/18',
    accentBorder: 'border-[#D1C2FA] dark:border-[#B9A7F7]/35',
    accentText: 'text-[#5941B8] dark:text-[#DDD4FF]',
    icon: User,
  },
  {
    title: 'Établissement & Entreprise',
    audienceLabel: 'Écoles, studios & organisations',
    description:
      'Accompagnez vos équipes et centralisez vos outils dans un environnement partagé.',
    cta: 'Nous contacter',
    audience: 'institution',
    accentBg: 'bg-[#EAF4EA] dark:bg-[#B9DFC5]/15',
    accentBorder: 'border-[#B9DFC5]/85 dark:border-[#B9DFC5]/25',
    accentText: 'text-[#28603F] dark:text-[#B9DFC5]',
    icon: Building2,
  },
]

const FLOATING_APPS = [
  {
    name: 'GraphLabs',
    icon: Sparkles,
    pos: 'top-8 left-[6%] md:left-[8%]',
    bg: 'bg-[#F2EEFE] dark:bg-[#231D34] border-[#D8CCF8]/85 dark:border-[#B9A7F7]/30 text-[#5B43B8] dark:text-[#D5C9FF]',
    speed: -18,
  },
  {
    name: 'Layer',
    icon: Layers,
    pos: 'top-20 right-[6%] md:right-[9%]',
    bg: 'bg-[#FFF1EB] dark:bg-[#2A1E19] border-[#FFC5B1]/85 dark:border-[#FFC5B1]/30 text-[#A84D30] dark:text-[#FFC5B1]',
    speed: -24,
  },
  {
    name: 'Forma',
    icon: PenTool,
    pos: 'top-[48%] left-[3%] hidden lg:flex',
    bg: 'bg-[#EBF6FD] dark:bg-[#19242E] border-[#B2DBF5]/85 dark:border-[#B2DBF5]/30 text-[#266791] dark:text-[#B2DBF5]',
    speed: 14,
  },
  {
    name: 'Motion',
    icon: Film,
    pos: 'top-[46%] right-[3%] hidden lg:flex',
    bg: 'bg-[#FDF0F4] dark:bg-[#2A1B21] border-[#F5B7C7]/85 dark:border-[#F5B7C7]/30 text-[#9C425E] dark:text-[#F5B7C7]',
    speed: 20,
  },
  {
    name: 'Campaign',
    icon: Megaphone,
    pos: 'bottom-16 left-[8%] hidden sm:flex',
    bg: 'bg-[#FFF6E2] dark:bg-[#282217] border-[#F5D99A]/85 dark:border-[#F5D99A]/30 text-[#8F6518] dark:text-[#F5D99A]',
    speed: 22,
  },
  {
    name: 'Orbit',
    icon: Orbit,
    pos: 'bottom-10 left-[28%] hidden md:flex',
    bg: 'bg-[#EAF4EA] dark:bg-[#18251C] border-[#B9DFC5]/85 dark:border-[#B9DFC5]/30 text-[#28603F] dark:text-[#B9DFC5]',
    speed: -14,
  },
  {
    name: 'Aula',
    icon: GraduationCap,
    pos: 'bottom-10 right-[28%] hidden md:flex',
    bg: 'bg-[#FFF5D4] dark:bg-[#282416] border-[#F5E5AD]/90 dark:border-[#F5E5AD]/30 text-[#7A5B10] dark:text-[#F5E5AD]',
    speed: 18,
  },
  {
    name: 'Collective',
    icon: MessagesSquare,
    pos: 'bottom-16 right-[8%] hidden sm:flex',
    bg: 'bg-[#F1E9FF] dark:bg-[#221A30] border-[#D8C5F5]/85 dark:border-[#D8C5F5]/30 text-[#6040A3] dark:text-[#D8C5F5]',
    speed: -20,
  },
]

type LegalNoticeKey = 'privacy' | 'legal' | null

export function LandingEndingSections({
  onOpenWorkspace,
  onOpenWaitlist,
  onScrollToSection,
}: LandingEndingSectionsProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [legalNotice, setLegalNotice] = useState<LegalNoticeKey>(null)

  useEffect(() => {
    const el = rootRef.current
    if (!el) return

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) return

    const ctx = gsap.context(() => {
      // Testimonials — gentle staggered card entrance
      gsap.fromTo(
        '.ending-testimonials-head',
        { y: 32, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '#temoignages',
            start: 'top 80%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      gsap.fromTo(
        '.ending-testimonial-card',
        { y: 36, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.85,
          stagger: 0.12,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '#temoignages',
            start: 'top 74%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      // Pricing — progressive card reveals
      gsap.fromTo(
        '.ending-pricing-head',
        { y: 32, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '#tarifs',
            start: 'top 80%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      gsap.fromTo(
        '.ending-pricing-card',
        { y: 40, opacity: 0, scale: 0.98 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.85,
          stagger: 0.12,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '#tarifs',
            start: 'top 74%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      // Final CTA — editorial reveal + floating icons + gentle scroll parallax
      gsap.fromTo(
        '.ending-cta-copy',
        { y: 38, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.95,
          stagger: 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '#epitaph-studios',
            start: 'top 78%',
            toggleActions: 'play none none reverse',
          },
        },
      )

      const floatingIcons = el.querySelectorAll<HTMLElement>('.ending-floating-icon')
      floatingIcons.forEach((iconEl, idx) => {
        const speed = Number(iconEl.dataset.speed ?? -18)
        gsap.fromTo(
          iconEl,
          { y: speed, opacity: 0.45 },
          {
            y: -speed,
            opacity: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: '#epitaph-studios',
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1.1,
            },
          },
        )
        gsap.to(iconEl, {
          yPercent: idx % 2 === 0 ? -8 : 8,
          duration: 3.4 + (idx % 3) * 0.6,
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
        })
      })

      // Footer — minimal entrance
      gsap.fromTo(
        '.ending-footer-inner',
        { y: 24, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.8,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: '#epitaph-footer',
            start: 'top 90%',
            toggleActions: 'play none none reverse',
          },
        },
      )
    }, el)

    return () => ctx.revert()
  }, [])

  return (
    <div ref={rootRef} className="w-full relative z-20">
      {/* 11. TESTIMONIALS SECTION */}
      <section
        id="temoignages"
        aria-labelledby="testimonials-heading"
        className="w-full py-24 md:py-32 px-4 md:px-8 bg-gradient-to-b from-[#FAF8FC] via-[#F7F7F5] to-[#F7F7F5] dark:from-[#121016] dark:via-[#0E0E10] dark:to-[#0E0E10]"
      >
        <div className="max-w-6xl mx-auto flex flex-col gap-14">
          <div className="ending-testimonials-head max-w-2xl mx-auto text-center">
            <h2
              id="testimonials-heading"
              className="text-4xl md:text-5xl font-medium tracking-tighter text-stone-900 dark:text-stone-50 leading-tight mb-4"
            >
              Ils imaginent déjà la suite.
            </h2>
            <p className="text-base md:text-lg text-stone-500 dark:text-stone-400 font-light leading-relaxed">
              Découvrez les perspectives de celles et ceux qui créent, apprennent et collaborent
              avec de nouveaux outils numériques.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIAL_PLACEHOLDERS.map((item) => {
              const Icon = item.icon
              return (
                <article
                  key={item.profile}
                  className="ending-testimonial-card rounded-[2rem] bg-white/92 dark:bg-[#17171c]/92 backdrop-blur-md border border-stone-200/85 dark:border-white/10 p-7 md:p-8 flex flex-col justify-between gap-6 shadow-[0_18px_42px_-24px_rgba(24,22,20,0.14),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_18px_42px_-24px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.06)] hover:-translate-y-1.5 hover:shadow-[0_24px_48px_-22px_rgba(24,22,20,0.2)] transition-all duration-300"
                >
                  <div className="flex flex-col gap-5">
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${item.accentBg} ${item.accentBorder} ${item.accentText}`}
                      >
                        <Icon size={13} />
                        <span>{item.profile}</span>
                      </span>
                      <Quote size={18} className="text-stone-300 dark:text-stone-600 shrink-0" />
                    </div>

                    <p className="text-sm md:text-[15px] text-stone-600 dark:text-stone-300 font-light leading-relaxed">
                      {item.placeholderQuote}
                    </p>
                  </div>

                  <div className="pt-5 border-t border-stone-100 dark:border-white/[0.08] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-stone-800 dark:text-stone-100 truncate">
                        {item.roleLabel}
                      </div>
                      <div className="text-[11px] text-stone-400 dark:text-stone-500 mt-0.5 truncate">
                        {item.attribution}
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`w-2.5 h-2.5 rounded-full ${item.dot} shrink-0`}
                    />
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* 12. PRICING SECTION */}
      <section
        id="tarifs"
        aria-labelledby="pricing-heading"
        className="w-full py-24 md:py-32 px-4 md:px-8 bg-[#F8F6F1] dark:bg-[#111115] border-t border-stone-200/70 dark:border-white/[0.07]"
      >
        <div className="max-w-6xl mx-auto flex flex-col gap-14">
          <div className="ending-pricing-head max-w-2xl mx-auto text-center">
            <h2
              id="pricing-heading"
              className="text-4xl md:text-5xl font-medium tracking-tighter text-stone-900 dark:text-stone-50 leading-tight mb-4"
            >
              Un espace adapté à vos ambitions.
            </h2>
            <p className="text-base md:text-lg text-stone-500 dark:text-stone-400 font-light leading-relaxed">
              Des solutions pensées pour les créateurs, les étudiants et les organisations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {PRICING_PLANS.map((plan) => {
              const Icon = plan.icon
              return (
                <article
                  key={plan.title}
                  className={`ending-pricing-card rounded-[2rem] p-7 md:p-8 flex flex-col justify-between gap-8 border backdrop-blur-md transition-all duration-300 hover:-translate-y-1.5 ${
                    plan.highlighted
                      ? 'bg-white dark:bg-[#191822] border-[#C9B7F8] dark:border-[#B9A7F7]/40 shadow-[0_24px_56px_-24px_rgba(92,66,184,0.24),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_24px_56px_-24px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.08)]'
                      : 'bg-white/92 dark:bg-[#16161b]/92 border-stone-200/85 dark:border-white/10 shadow-[0_18px_40px_-24px_rgba(24,22,20,0.14),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_18px_40px_-24px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.06)]'
                  }`}
                >
                  <div className="flex flex-col gap-5">
                    <div className="flex items-center justify-between gap-3">
                      <div
                        className={`w-11 h-11 rounded-2xl border flex items-center justify-center ${plan.accentBg} ${plan.accentBorder} ${plan.accentText}`}
                      >
                        <Icon size={20} />
                      </div>
                      <span className="text-[11px] font-medium text-stone-400 dark:text-stone-500">
                        {plan.audienceLabel}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-2xl font-medium tracking-tight text-stone-900 dark:text-stone-50 mb-2">
                        {plan.title}
                      </h3>
                      <p className="text-sm text-stone-500 dark:text-stone-400 font-light leading-relaxed">
                        {plan.description}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-stone-100 dark:border-white/[0.08]">
                      <div className="text-sm font-medium tracking-tight text-stone-700 dark:text-stone-200">
                        Tarifs à venir
                      </div>
                      <div className="text-[11px] text-stone-400 dark:text-stone-500 mt-1">
                        Les modalités détaillées seront communiquées prochainement.
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenWaitlist(plan.audience)}
                    className={`group w-full inline-flex items-center justify-center gap-2 rounded-full px-6 py-3.5 text-sm font-medium tracking-tight transition-all duration-300 cursor-pointer ${
                      plan.highlighted
                        ? 'bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-950 shadow-[0_14px_28px_-10px_rgba(20,18,28,0.45)] hover:shadow-[0_18px_36px_-10px_rgba(20,18,28,0.6)]'
                        : 'bg-stone-100/90 hover:bg-stone-900 dark:bg-white/[0.08] dark:hover:bg-white text-stone-900 hover:text-white dark:text-stone-100 dark:hover:text-stone-950 border border-stone-200/80 dark:border-white/10'
                    }`}
                  >
                    <span>{plan.cta}</span>
                    <ArrowRight
                      size={15}
                      className="transition-transform duration-300 group-hover:translate-x-1"
                    />
                  </button>
                </article>
              )
            })}
          </div>
        </div>
      </section>

      {/* 13. FINAL CTA SECTION */}
      <section
        id="epitaph-studios"
        aria-labelledby="final-cta-heading"
        className="w-full py-24 md:py-32 px-4 md:px-8 bg-[var(--bg-color)] border-t border-stone-200/70 dark:border-white/[0.07]"
      >
        <div className="max-w-6xl mx-auto">
          <div className="relative overflow-hidden rounded-[2.5rem] md:rounded-[3rem] px-6 py-20 md:px-16 md:py-28 text-center bg-gradient-to-br from-[#FAF6FE] via-[#FDF9F3] to-[#F2F8F4] dark:from-[#1A1624] dark:via-[#17161B] dark:to-[#131D17] border border-stone-200/90 dark:border-white/10 shadow-[0_32px_80px_-28px_rgba(32,26,48,0.16),inset_0_1px_0_rgba(255,255,255,0.95)] dark:shadow-[0_32px_80px_-28px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.06)]">
            {/* Soft Ambient Pastel Illumination */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/4 w-96 h-96 rounded-full blur-3xl bg-[#D8C5F5]/30 dark:bg-[#B9A7F7]/12"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 right-1/4 w-96 h-96 rounded-full blur-3xl bg-[#FFC5B1]/25 dark:bg-[#FFC5B1]/10"
            />

            {/* Floating Application Icons (gentle GSAP float + scroll parallax) */}
            {FLOATING_APPS.map((app) => {
              const Icon = app.icon
              return (
                <div
                  key={app.name}
                  data-speed={app.speed}
                  aria-hidden="true"
                  title={app.name}
                  className={`ending-floating-icon pointer-events-none absolute ${app.pos} w-11 h-11 md:w-12 md:h-12 rounded-2xl border backdrop-blur-md flex items-center justify-center shadow-[0_14px_28px_-12px_rgba(20,20,28,0.18),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_14px_28px_-12px_rgba(0,0,0,0.65)] ${app.bg}`}
                >
                  <Icon size={20} />
                </div>
              )
            })}

            <div className="relative z-10 max-w-2xl mx-auto flex flex-col items-center">
              <h2
                id="final-cta-heading"
                className="ending-cta-copy text-4xl md:text-5xl lg:text-6xl font-medium tracking-tighter text-stone-900 dark:text-stone-50 leading-[1.06] mb-6"
              >
                Vos idées méritent plus qu&apos;un seul outil.
              </h2>

              <p className="ending-cta-copy text-base md:text-lg text-stone-600 dark:text-stone-300 font-light leading-relaxed max-w-xl mb-10">
                Découvrez Epitaph Studios, un nouvel écosystème pour imaginer, créer, apprendre et
                collaborer.
              </p>

              <div className="ending-cta-copy flex flex-col sm:flex-row items-center justify-center gap-3.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={onOpenWorkspace}
                  className="group w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-full bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-950 px-8 py-4 text-sm font-medium tracking-tight shadow-[0_16px_34px_-10px_rgba(20,18,28,0.48)] hover:shadow-[0_22px_40px_-10px_rgba(20,18,28,0.6)] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer"
                >
                  <span>Explorer Epitaph Studios</span>
                  <ArrowRight
                    size={16}
                    className="transition-transform duration-300 group-hover:translate-x-1"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onScrollToSection('app-graphlabs')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-white/88 hover:bg-white dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-stone-800 dark:text-stone-100 border border-stone-200/90 dark:border-white/15 px-7 py-4 text-sm font-medium tracking-tight shadow-xs hover:-translate-y-0.5 transition-all duration-300 cursor-pointer"
                >
                  <span>Découvrir les applications</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 14. REFINED MINIMAL FOOTER */}
      <footer
        id="epitaph-footer"
        className="w-full border-t border-stone-200/80 dark:border-white/10 bg-[var(--bg-color)] py-16 md:py-20 px-6 md:px-8"
      >
        <div className="ending-footer-inner max-w-6xl mx-auto flex flex-col gap-14">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-8">
            {/* Brand & Signature */}
            <div className="md:col-span-5 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="text-left text-base font-semibold tracking-tight uppercase text-stone-900 dark:text-stone-50 hover:opacity-75 transition-opacity w-fit cursor-pointer"
              >
                EPITAPH STUDIOS
              </button>
              <p className="text-sm text-stone-500 dark:text-stone-400 font-light max-w-xs leading-relaxed">
                Tous vos outils. Un seul espace.
              </p>
            </div>

            {/* Navigation Columns */}
            <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
              {/* Plateforme */}
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-900 dark:text-stone-100">
                  Plateforme
                </h3>
                <ul className="flex flex-col gap-2.5 text-sm text-stone-500 dark:text-stone-400">
                  <li>
                    <button
                      type="button"
                      onClick={() => onScrollToSection('plateforme')}
                      className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Applications
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onScrollToSection('app-graphlabs')}
                      className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      GraphLabs
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onScrollToSection('app-layer')}
                      className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Création
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onScrollToSection('app-collective')}
                      className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Collaboration
                    </button>
                  </li>
                </ul>
              </div>

              {/* Solutions */}
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-900 dark:text-stone-100">
                  Solutions
                </h3>
                <ul className="flex flex-col gap-2.5 text-sm text-stone-500 dark:text-stone-400">
                  <li>
                    <button
                      type="button"
                      onClick={() => onScrollToSection('tarifs')}
                      className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Étudiants
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onScrollToSection('tarifs')}
                      className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Créateurs
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onScrollToSection('app-aula')}
                      className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Établissements
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onScrollToSection('app-orbit')}
                      className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Entreprises
                    </button>
                  </li>
                </ul>
              </div>

              {/* Informations */}
              <div className="flex flex-col gap-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-900 dark:text-stone-100">
                  Informations
                </h3>
                <ul className="flex flex-col gap-2.5 text-sm text-stone-500 dark:text-stone-400">
                  <li>
                    <button
                      type="button"
                      onClick={() => onScrollToSection('plateforme')}
                      className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      À propos
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => onOpenWaitlist('institution')}
                      className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Contact
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setLegalNotice('privacy')}
                      className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Confidentialité
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => setLegalNotice('legal')}
                      className="hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      Mentions légales
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="pt-8 border-t border-stone-200/75 dark:border-white/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-400 dark:text-stone-500">
            <span>© {new Date().getFullYear()} EPITAPH STUDIOS. Tous droits réservés.</span>
            <span>Tous vos outils. Un seul espace.</span>
          </div>
        </div>
      </footer>

      {/* Clean Informational Dialog for Privacy / Legal Notice */}
      {legalNotice && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="legal-notice-title"
          className="fixed inset-0 z-[70] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLegalNotice(null)}
        >
          <div
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#18181e] border border-stone-200 dark:border-white/10 p-6 md:p-7 shadow-2xl flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h3
                id="legal-notice-title"
                className="text-lg font-semibold tracking-tight text-stone-900 dark:text-stone-50"
              >
                {legalNotice === 'privacy'
                  ? 'Politique de confidentialité'
                  : 'Mentions légales'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalNotice(null)}
                aria-label="Fermer"
                className="w-8 h-8 rounded-full bg-stone-100 dark:bg-white/10 flex items-center justify-center text-stone-500 hover:text-stone-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <p className="text-sm text-stone-600 dark:text-stone-300 font-light leading-relaxed">
              {legalNotice === 'privacy'
                ? 'La politique de confidentialité complète d’EPITAPH STUDIOS sera publiée dès l’ouverture publique de la plateforme. Aucune donnée personnelle n’est cédée à des tiers.'
                : 'EPITAPH STUDIOS est actuellement en phase de présentation. Les informations légales complètes (raison sociale, hébergement et éditeur) seront renseignées avant le lancement officiel.'}
            </p>
            <button
              type="button"
              onClick={() => setLegalNotice(null)}
              className="self-end rounded-full bg-stone-900 dark:bg-stone-100 text-white dark:text-stone-950 px-5 py-2 text-xs font-medium cursor-pointer"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
