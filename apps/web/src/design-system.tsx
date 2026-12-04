import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import {
  Aperture,
  ArrowDown,
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Command,
  Copy,
  Grid2X2,
  Layers,
  LayoutGrid,
  Menu,
  Monitor,
  Moon,
  MousePointer2,
  Palette,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Tablet,
  Type,
  X,
  Zap,
} from 'lucide-react'
import gsap from 'gsap'
import {
  colors,
  colorKeys,
  contrast,
  defaults,
  fonts,
  limits,
  previewStyle,
  spacing,
  type Color,
  type Mode,
} from './design-theme'
import { Buttons, Forms, Navigation, Products, cardExamples, families } from './design-examples'
import { ensureSkinStylesheet, useAppearance } from './theme/AppearanceContext'
import {
  APP_TARGETS,
  exportResolvedThemeCss,
  isAppId,
  resolvedInlineStyle,
  SKINS,
  SKIN_MAP,
  type AppearanceTarget,
  type SkinId,
  type ThemeOverrides,
} from './theme/skins'
import './design-system.css'

const sections = [
  ['fondations', 'Fondations & Skins', Layers, 'Choisissez un skin de base puis ajustez ses couleurs et réglages partagés.'],
  ['couleurs', 'Couleurs', Palette, 'Les neutres structurent l’interface. Les accents identifient chaque famille de produits.'],
  ['typographie', 'Typographie', Type, 'Les polices s’adaptent automatiquement au skin actif et à vos réglages.'],
  ['espacements', 'Espacements', SlidersHorizontal, 'Une base de 4 px pour rythmer les contenus et aligner les éléments.'],
  ['grilles', 'Grilles', Grid2X2, 'Une grille souple qui s’adapte à la largeur du conteneur.'],
  ['materiaux', 'Matériaux', Layers, 'La profondeur indique ce qui est interactif ou temporairement au premier plan.'],
  ['boutons', 'Boutons', MousePointer2, 'Une action principale par groupe, avec des états perceptibles au clavier et à la souris.'],
  ['formulaires', 'Formulaires', SlidersHorizontal, 'Des libellés explicites, des valeurs faciles à modifier et des messages proches de leur champ.'],
  ['cartes', 'Cartes', LayoutGrid, 'Des aperçus contextualisés pour retrouver une ressource ou reprendre un travail.'],
  ['navigation', 'Navigation', Command, 'Des repères stables pour se déplacer entre les espaces et les niveaux de détail.'],
  ['icones', 'Icônes', Sparkles, 'Un trait de 2 px et un espace de 8 px entre une icône et son libellé.'],
  ['animations', 'Animations', Zap, 'Des transitions calibrées selon le skin pour accompagner chaque action.'],
  ['composants', 'Composants métier', BookOpen, 'Cinq espaces de travail illustrés par des scénarios interactifs.'],
] as const

function Section({ index, children }: { index: number; children: ReactNode }) {
  const [id, title, , description] = sections[index]
  return (
    <section id={id} className="ds-section" aria-labelledby={id + '-titre'}>
      <div className="ds-section-head">
        <span className="ds-number">{String(index + 1).padStart(2, '0')}</span>
        <div>
          <h2 id={id + '-titre'}>{title}</h2>
          <p>{description}</p>
        </div>
      </div>
      {children}
    </section>
  )
}

const devices = [
  { label: 'Bureau', icon: Monitor, width: 1200, columns: 12, padding: 32 },
  { label: 'Tablette', icon: Tablet, width: 768, columns: 8, padding: 24 },
  { label: 'Mobile', icon: Smartphone, width: 390, columns: 4, padding: 16 },
]

const motions = [
  'Entrée',
  'Révélation au défilement',
  'Survol',
  'Élévation',
  'Fenêtre modale',
  'Lancement d’application',
  'Transition de page',
]

function Motion({ duration }: { duration: number }) {
  const [motion, setMotion] = useState(0)
  const [replay, setReplay] = useState(0)
  const sample = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const target = sample.current
    if (!target || !duration || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const frames = [
      { opacity: 0, y: 18 },
      { opacity: 0, y: 22 },
      { scale: 0.96 },
      { y: 8 },
      { opacity: 0, scale: 0.94 },
      { opacity: 0, scale: 0.84 },
      { x: 18 },
    ]
    const play = () =>
      gsap.from(target, {
        ...frames[motion],
        duration: duration / 1000,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        overwrite: true,
      })
    let observer: IntersectionObserver | undefined
    if (motion === 1) {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            play()
            observer?.disconnect()
          }
        },
        { threshold: 0.6 },
      )
      observer.observe(target)
    } else play()
    return () => {
      observer?.disconnect()
      gsap.killTweensOf(target)
      gsap.set(target, { clearProps: 'transform,opacity' })
    }
  }, [motion, replay, duration])
  return (
    <div className="ds-panel ds-stack">
      <div className="ds-row">
        <label>
          Transition
          <select value={motion} onChange={(event) => setMotion(Number(event.target.value))}>
            {motions.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <button className="ds-btn" onClick={() => setReplay((value) => value + 1)}>
          <Play size={16} /> Rejouer
        </button>
      </div>
      <div className="ds-motion-stage">
        <div
          ref={sample}
          className="ds-motion-sample"
          tabIndex={motion === 2 || motion === 3 ? 0 : undefined}
          onPointerEnter={() => {
            if (motion === 2 || motion === 3) setReplay((value) => value + 1)
          }}
          onFocus={() => {
            if (motion === 2 || motion === 3) setReplay((value) => value + 1)
          }}
        >
          <Aperture size={28} /> {motions[motion]}
        </div>
      </div>
      <p>{duration} ms · Décélération progressive · Préférence de mouvement réduit prise en charge</p>
    </div>
  )
}

function Library() {
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTarget = searchParams.get('target')
  const target: AppearanceTarget = isAppId(rawTarget) ? rawTarget : 'global'

  const {
    preferences,
    saveState,
    resolveFor,
    setTargetSkin,
    setTargetMode,
    setTargetOverrides,
    resetTargetOverrides,
    setAppConfig,
  } = useAppearance()

  const resolved = resolveFor(target)
  const mode = resolved.mode
  const theme = resolved.theme
  const swatches = theme[mode]

  const [active, setActive] = useState(() => location.hash.slice(1) || 'fondations')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [device, setDevice] = useState(0)
  const [status, setStatus] = useState('')
  const [copied, setCopied] = useState('')
  const layout = devices[device]

  const targetOverrides: ThemeOverrides =
    target === 'global'
      ? (preferences.global.overrides ?? {})
      : (preferences.apps[target]?.overrides ?? {})

  const targetHasOwnSkin = target !== 'global' && Boolean(preferences.apps[target]?.skin)
  const targetHasOwnMode = target !== 'global' && Boolean(preferences.apps[target]?.mode)

  useEffect(() => {
    void ensureSkinStylesheet(resolved.skin)
  }, [resolved.skin])

  useEffect(() => {
    document.documentElement.classList.add('ds-page')
    const hash = location.hash.slice(1)
    if (hash) document.getElementById(hash)?.scrollIntoView()
    return () => {
      document.documentElement.classList.remove('ds-page')
    }
  }, [])

  useEffect(() => {
    const update = () => {
      const current = [...sections]
        .reverse()
        .find(([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= 165)
      setActive(current?.[0] ?? 'fondations')
    }
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  function selectTarget(next: AppearanceTarget) {
    const params = new URLSearchParams(searchParams)
    if (next === 'global') params.delete('target')
    else params.set('target', next)
    setSearchParams(params, { replace: true })
  }

  function patchOverrides(patch: ThemeOverrides) {
    const next: ThemeOverrides = {
      ...targetOverrides,
      ...patch,
      light: patch.light ? { ...targetOverrides.light, ...patch.light } : targetOverrides.light,
      dark: patch.dark ? { ...targetOverrides.dark, ...patch.dark } : targetOverrides.dark,
    }
    setTargetOverrides(target, next)
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(value)
      setStatus(value + ' copié.')
    } catch {
      setStatus('Copie indisponible. Vous pouvez sélectionner la valeur affichée.')
    }
  }

  function download() {
    const css = exportResolvedThemeCss(resolved)
    const url = URL.createObjectURL(new Blob([css], { type: 'text/css;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `epitaph-${resolved.skin}.css`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setStatus('Thème CSS exporté.')
  }

  function swatch(key: Color) {
    const [label, , use] = colors[key]
    return (
      <article className="ds-swatch" key={key}>
        <div className="ds-swatch-color" style={{ background: swatches[key] }}>
          <label className="ds-color-edit" title={'Modifier ' + label}>
            <SlidersHorizontal size={15} />
            <input
              type="color"
              aria-label={'Modifier ' + label}
              value={swatches[key]}
              onChange={(event) =>
                patchOverrides({ [mode]: { [key]: event.target.value.toUpperCase() } })
              }
            />
          </label>
        </div>
        <div className="ds-swatch-info">
          <strong>{label}</strong>
          <button
            className="ds-copy"
            onClick={() => void copy(swatches[key])}
            aria-label={'Copier ' + swatches[key]}
          >
            <code>{swatches[key]}</code>
            {copied === swatches[key] ? <Check size={14} /> : <Copy size={14} />}
          </button>
          <small>{use}</small>
          <button className="ds-token" onClick={() => void copy('--ep-' + key)}>
            --ep-{key}
          </button>
        </div>
      </article>
    )
  }

  const targetLabel =
    target === 'global'
      ? 'Global (toute la plateforme)'
      : (APP_TARGETS.find((a) => a.id === target)?.label ?? target)

  return (
    <div
      className="ds"
      style={resolvedInlineStyle(resolved, mode)}
      data-ep-theme={mode}
      data-theme={mode}
      data-skin={resolved.skin}
    >
      <a className="ds-skip" href="#contenu">
        Aller au contenu
      </a>
      <header className="ds-top">
        <Link className="ds-brand" to="/espace" aria-label="EPITAPH, retour à mon espace">
          <span>
            <Aperture size={21} />
          </span>{' '}
          EPITAPH
        </Link>
        <div className="ds-top-path">
          <Link to="/espace/parametres" className="ds-hero-link" style={{ padding: 0 }}>
            <ArrowLeft size={13} /> Paramètres
          </Link>
          <ChevronRight size={13} />
          <strong>Design System</strong>
          <ChevronRight size={13} />
          <span>{SKIN_MAP[resolved.skin].name}</span>
        </div>
        <div className="ds-top-actions">
          <div className="ds-segment" aria-label="Mode d’aperçu">
            <button
              aria-label="Mode clair"
              aria-pressed={mode === 'light'}
              onClick={() => setTargetMode(target, 'light')}
            >
              <Sun size={16} />
            </button>
            <button
              aria-label="Mode sombre"
              aria-pressed={mode === 'dark'}
              onClick={() => setTargetMode(target, 'dark')}
            >
              <Moon size={16} />
            </button>
          </div>
          <button className="ds-btn ds-export" onClick={download}>
            <ArrowDownToLine size={16} />
            <span>Exporter le CSS</span>
          </button>
          <button
            className="ds-btn ds-menu"
            aria-label="Sommaire"
            aria-controls="ds-sidebar"
            aria-expanded={mobileMenu}
            onClick={() => setMobileMenu(!mobileMenu)}
          >
            {mobileMenu ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </header>

      <div className="ds-layout">
        <aside id="ds-sidebar" className={'ds-sidebar' + (mobileMenu ? ' ds-sidebar-open' : '')}>
          <div className="ds-side-label">Bibliothèque</div>
          <nav aria-label="Sections du système de design">
            {sections.map(([id, title, Icon], i) => (
              <a
                key={id}
                href={'#' + id}
                aria-current={active === id ? 'location' : undefined}
                onClick={() => {
                  setActive(id)
                  setMobileMenu(false)
                }}
              >
                <Icon size={16} />
                <span>{title}</span>
                <small>{String(i + 1).padStart(2, '0')}</small>
              </a>
            ))}
          </nav>
          <div className="ds-side-foot">
            <span />
            <div>
              <strong>Compte synchronisé</strong>
              <small>
                {saveState === 'saving'
                  ? 'Enregistrement…'
                  : saveState === 'error'
                    ? 'Enregistré localement'
                    : 'Enregistré sur votre compte'}
              </small>
            </div>
          </div>
        </aside>

        <main className="ds-main" id="contenu">
          <div className="ds-hero">
            <div className="ds-hero-copy">
              <span className="ds-kicker">
                <span /> Studio de skins · {SKIN_MAP[resolved.skin].name}
              </span>
              <h1>
                Système
                <br />
                de design<span>.</span>
              </h1>
              <p>
                Choisissez un skin d’interface, adaptez ses couleurs et appliquez-le à toute la
                plateforme ou à un studio précis.
              </p>
              <div className="ds-row">
                <a className="ds-btn ds-dark-btn" href="#fondations">
                  Personnaliser le skin <ArrowRight size={16} />
                </a>
                <Link className="ds-hero-link" to="/espace/parametres">
                  Retour aux paramètres
                </Link>
              </div>
            </div>
            <div className="ds-hero-art" aria-hidden="true">
              <div className="ds-art-window">
                <div className="ds-art-bar">
                  <i />
                  <i />
                  <i />
                  <span />
                </div>
                <div className="ds-art-content">
                  <div className="ds-art-photo">
                    <Aperture size={86} strokeWidth={0.85} />
                  </div>
                  <div className="ds-art-lines">
                    <i />
                    <i />
                    <i />
                    <i />
                  </div>
                </div>
              </div>
              <div className="ds-art-tile">
                <Layers size={24} strokeWidth={1.4} />
              </div>
              <div className="ds-art-swatches">
                {(['lavender', 'blue', 'peach', 'sage', 'butter'] as const).map((key) => (
                  <i key={key} style={{ background: swatches[key] }} />
                ))}
              </div>
            </div>
          </div>

          <Section index={0}>
            {/* Target selector + Base Skin gallery */}
            <div className="ds-panel ds-stack">
              <div className="ds-target-bar">
                <div className="ds-tool-title">
                  <span>
                    <Palette size={19} />
                  </span>
                  <div>
                    <h3>Cible et skin de base</h3>
                    <p>
                      Cible active : <strong>{targetLabel}</strong> · Skin :{' '}
                      <strong>{SKIN_MAP[resolved.skin].name}</strong>
                    </p>
                  </div>
                </div>
                <div className="ds-row">
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span>Appliquer à</span>
                    <select
                      aria-label="Application cible"
                      value={target}
                      onChange={(e) => selectTarget(e.target.value as AppearanceTarget)}
                      style={{ width: 'auto' }}
                    >
                      <option value="global">Global (toute la plateforme)</option>
                      {APP_TARGETS.map((app) => (
                        <option key={app.id} value={app.id}>
                          {app.label} ({app.subtitle})
                        </option>
                      ))}
                    </select>
                  </label>
                  {target !== 'global' && (targetHasOwnSkin || targetHasOwnMode || Object.keys(targetOverrides).length > 0) && (
                    <button
                      className="ds-btn"
                      onClick={() => {
                        setAppConfig(target, null)
                        setStatus(`${targetLabel} hérite désormais du style global.`)
                      }}
                    >
                      <RotateCcw size={14} /> Hériter du global
                    </button>
                  )}
                </div>
              </div>

              <div className="ds-skin-grid" role="group" aria-label="Skins de base">
                {SKINS.map((skin) => {
                  const isSelected = resolved.skin === skin.id
                  const pal = skin[mode]
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      className="ds-skin-card"
                      aria-pressed={isSelected}
                      onClick={() => {
                        setTargetSkin(target, skin.id as SkinId, false)
                        setStatus(`Skin ${skin.name} appliqué à ${targetLabel}.`)
                      }}
                    >
                      <strong>
                        <span>{skin.name}</span>
                        {isSelected && <Check size={14} />}
                      </strong>
                      <small>{skin.tagline}</small>
                      <div className="ds-skin-dots" aria-hidden="true">
                        <i style={{ background: pal.canvas, borderRadius: skin.radius === 0 ? 0 : 99 }} />
                        <i style={{ background: pal.surface, borderRadius: skin.radius === 0 ? 0 : 99 }} />
                        <i style={{ background: pal.lavender, borderRadius: skin.radius === 0 ? 0 : 99 }} />
                        <i style={{ background: pal.peach, borderRadius: skin.radius === 0 ? 0 : 99 }} />
                        <i style={{ background: pal.butter, borderRadius: skin.radius === 0 ? 0 : 99 }} />
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Live fine-tuning controls on top of the selected skin */}
            <div className="ds-panel ds-toolbox ds-follow">
              <div className="ds-tool-head">
                <div className="ds-tool-title">
                  <span>
                    <SlidersHorizontal size={19} />
                  </span>
                  <div>
                    <h3>Personnalisation du skin ({SKIN_MAP[resolved.skin].name})</h3>
                    <p>
                      Ajustez les paramètres ci-dessous et les couleurs dans la section Couleurs.
                      Tout est enregistré automatiquement sur votre compte.
                    </p>
                  </div>
                </div>
                <button
                  className="ds-btn"
                  onClick={() => {
                    resetTargetOverrides(target)
                    setCopied('')
                    setStatus(`Réglages réinitialisés sur le skin ${SKIN_MAP[resolved.skin].name}.`)
                  }}
                >
                  <RotateCcw size={15} /> Réinitialiser le skin
                </button>
              </div>
              <div className="ds-controls">
                {(
                  [
                    ['radius', 'Arrondis', 'px'],
                    ['gap', 'Gouttière', 'px'],
                    ['scale', 'Échelle du texte', '%'],
                    ['duration', 'Durée', 'ms'],
                  ] as const
                ).map(([key, label, unit]) => (
                  <label key={key}>
                    <span>
                      {label} <output>{theme[key]} {unit}</output>
                    </span>
                    <input
                      type="range"
                      min={limits[key][0]}
                      max={limits[key][1]}
                      step={key === 'gap' ? 4 : 1}
                      value={theme[key]}
                      onChange={(event) => patchOverrides({ [key]: Number(event.target.value) })}
                    />
                  </label>
                ))}
                {(
                  [
                    ['ui', 'Police d’interface'],
                    ['heading', 'Police des titres'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key}>
                    {label}
                    <select
                      value={theme[key]}
                      onChange={(event) =>
                        patchOverrides({ [key]: fonts[event.target.selectedIndex] })
                      }
                    >
                      {fonts.map((font) => (
                        <option key={font}>{font}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
            </div>

            {/* Quick studio launch links */}
            <div className="ds-panel ds-follow ds-stack">
              <div>
                <h3>Tester dans vos studios</h3>
                <p>
                  Vos réglages sont immédiatement actifs. Ouvrez un studio pour vérifier le rendu
                  en conditions réelles.
                </p>
              </div>
              <div className="ds-row">
                <Link className="ds-btn ds-accent" to="/espace">
                  Mon espace <ArrowRight size={15} />
                </Link>
                <Link className="ds-btn" to="/apps/graphlabs/studio">
                  GraphLabs <ArrowRight size={15} />
                </Link>
                <Link className="ds-btn" to="/apps/layer/studio">
                  Layer <ArrowRight size={15} />
                </Link>
                <Link className="ds-btn" to="/apps/aula/espace">
                  Aula <ArrowRight size={15} />
                </Link>
              </div>
            </div>
          </Section>

          <Section index={1}>
            <h3 className="ds-subtitle">Neutres</h3>
            <div className="ds-swatches">{colorKeys.slice(0, 6).map(swatch)}</div>
            <h3 className="ds-subtitle">Accents par application</h3>
            <div className="ds-swatches">{colorKeys.slice(6).map(swatch)}</div>
            <h3 className="ds-subtitle">Contraste du texte</h3>
            <div className="ds-grid">
              {(
                [
                  ['text', 'canvas'],
                  ['muted', 'surface'],
                  ['text', 'lavender'],
                ] as const
              ).map(([fg, bg]) => {
                const ratio = contrast(swatches[fg], swatches[bg])
                return (
                  <div
                    key={fg + bg}
                    className="ds-panel ds-contrast"
                    style={{ color: swatches[fg], background: swatches[bg] }}
                  >
                    <strong>Aa</strong>
                    <span>
                      {colors[fg][0]} sur {colors[bg][0].toLowerCase()}
                    </span>
                    <small>
                      {ratio.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}:1 ·{' '}
                      {ratio >= 4.5
                        ? 'AA texte courant'
                        : ratio >= 3
                          ? 'AA grands caractères'
                          : 'Sous le seuil AA'}
                    </small>
                  </div>
                )
              })}
            </div>
          </Section>

          <Section index={2}>
            <div className="ds-panel ds-specimens">
              {[
                ['Affiche', 72, 'Créer, apprendre, explorer.'],
                ['Titre 1', 48, 'Un espace pour créer'],
                ['Titre 2', 36, 'Donner forme aux idées'],
                ['Titre 3', 26, 'Atelier de composition'],
                ['Titre 4', 20, 'Ressources du projet'],
                [
                  'Corps',
                  16,
                  'Explorez les matières, composez une scène et partagez vos essais avec votre équipe.',
                ],
                ['Légende', 13, 'Étude de lumière naturelle'],
                ['Libellé', 14, 'Nom de la collection'],
                ['Bouton', 14, 'Ouvrir le projet'],
                ['Métadonnées', 12, 'Modifié aujourd’hui à 14 h 32'],
              ].map(([label, size, content], i) => (
                <div key={label}>
                  <small>
                    {label} · {Math.round((Number(size) * theme.scale) / 100)} px
                  </small>
                  <span
                    className={i < 5 ? 'ds-type-heading' : ''}
                    style={{
                      fontSize:
                        'clamp(0.75rem, calc(' +
                        size +
                        'px * var(--ep-scale) * 0.75 + 0.25vw), calc(' +
                        size +
                        'px * var(--ep-scale)))',
                      fontWeight: i < 5 || i === 7 || i === 8 ? 600 : 400,
                    }}
                  >
                    {content}
                  </span>
                </div>
              ))}
            </div>
          </Section>

          <Section index={3}>
            <div className="ds-panel ds-spacing">
              {spacing.map((size) => (
                <button
                  key={size}
                  className="ds-space-row"
                  onClick={() => void copy('--ep-space-' + size)}
                >
                  <code>--ep-space-{size}</code>
                  <i style={{ width: size * 2 }} />
                  <span>
                    {size} px <Copy size={13} />
                  </span>
                </button>
              ))}
            </div>
            <div className="ds-grid ds-follow">
              {[
                ['Marge intérieure', 16],
                ['Entre les cartes', theme.gap],
                ['Entre les sections', 64],
              ].map(([label, size]) => (
                <div key={label} className="ds-panel">
                  <strong>{label}</strong>
                  <div className="ds-padding-example" style={{ padding: Number(size) }}>
                    <div>{size} px</div>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section index={4}>
            <div className="ds-panel ds-stack">
              <div className="ds-segment ds-device">
                {devices.map(({ label, icon: Icon }, i) => (
                  <button key={label} aria-pressed={device === i} onClick={() => setDevice(i)}>
                    <Icon size={16} /> {label}
                  </button>
                ))}
              </div>
              <p>
                {layout.columns} colonnes · largeur maximale {layout.width} px · marges{' '}
                {layout.padding} px
              </p>
              <div
                className="ds-grid-preview"
                style={{
                  maxWidth: layout.width,
                  paddingInline: layout.padding,
                  gridTemplateColumns: 'repeat(' + layout.columns + ', minmax(0, 1fr))',
                }}
              >
                {Array.from({ length: layout.columns }, (_, i) => (
                  <i key={i} />
                ))}
              </div>
            </div>
          </Section>

          <Section index={5}>
            <div className="ds-grid">
              {[
                ['Surface', 'Zone de lecture', 'flat'],
                ['Surélevé', 'Carte interactive', 'raised'],
                ['Flottant', 'Fenêtre contextuelle', 'floating'],
              ].map(([label, desc, level]) => (
                <article className={'ds-panel ds-material ds-' + level} key={label}>
                  <Layers size={25} />
                  <h3>{label}</h3>
                  <p>{desc}</p>
                </article>
              ))}
            </div>
          </Section>
          <Section index={6}>
            <Buttons />
          </Section>
          <Section index={7}>
            <Forms />
          </Section>
          <Section index={8}>
            <div className="ds-grid ds-bento">
              {cardExamples.map(([type, title, detail, color, Icon, image]) => (
                <article className="ds-panel ds-card" key={type}>
                  {image && <img src={image} alt="" loading="lazy" />}
                  <span className="ds-app-icon" style={{ background: 'var(--ep-' + color + ')' }}>
                    <Icon size={19} />
                  </span>
                  <small>{type}</small>
                  <h3>{title}</h3>
                  <p>{detail}</p>
                </article>
              ))}
            </div>
          </Section>
          <Section index={9}>
            <Navigation />
          </Section>
          <Section index={10}>
            <div className="ds-panel ds-row ds-icon-sizes">
              {[16, 20, 24, 32].map((size) => (
                <div key={size}>
                  <Aperture size={size} strokeWidth={2} />
                  <small>{size} px</small>
                </div>
              ))}
              <span className="ds-btn ds-accent">
                <LayoutGrid size={18} /> État actif
              </span>
            </div>
            <div className="ds-grid ds-follow">
              {families.map(([label, color, Icon]) => (
                <div className="ds-panel ds-icon-card" key={label}>
                  <span className="ds-app-icon" style={{ background: 'var(--ep-' + color + ')' }}>
                    <Icon size={24} />
                  </span>
                  <strong>{label}</strong>
                </div>
              ))}
            </div>
          </Section>
          <Section index={11}>
            <Motion duration={theme.duration} />
          </Section>
          <Section index={12}>
            <Products />
          </Section>
          <footer className="ds-footer">
            <Aperture size={18} /> EPITAPH <span>Créer. Apprendre. Expérimenter.</span>
          </footer>
        </main>
      </div>
      <div className="ds-sr" role="status">
        {status}
      </div>
    </div>
  )
}

export default function DesignSystem() {
  const { user, loading, signIn } = useAuth()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const title = document.title
    document.title = 'Système de design · EPITAPH'
    return () => {
      document.title = title
    }
  }, [])

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      await signIn(String(fields.get('email')).trim(), String(fields.get('password')))
    } catch {
      setError('Connexion impossible. Vérifiez vos identifiants et la disponibilité du serveur.')
    } finally {
      setBusy(false)
    }
  }

  if (user) return <Library />

  return (
    <div className="ds ds-access" style={previewStyle(defaults, 'light')}>
      <main className="ds-panel ds-stack">
        <div className="ds-access-brand">
          <Aperture size={21} /> EPITAPH
        </div>
        <h1>Système de design</h1>
        {loading ? (
          <p role="status">Vérification de la session…</p>
        ) : (
          <form className="ds-stack" onSubmit={connect}>
            <p>Connectez-vous à votre compte EPITAPH pour personnaliser vos skins et thèmes.</p>
            <label>
              Adresse électronique
              <input name="email" type="email" autoComplete="username" required />
            </label>
            <label>
              Mot de passe
              <input name="password" type="password" autoComplete="current-password" required />
            </label>
            {error && (
              <p className="ds-error" role="alert">
                {error}
              </p>
            )}
            <button className="ds-btn ds-accent" disabled={busy}>
              {busy ? 'Connexion…' : 'Se connecter'}
            </button>
          </form>
        )}
        <Link className="ds-hero-link" to="/">
          Retour à l’accueil
        </Link>
      </main>
    </div>
  )
}
