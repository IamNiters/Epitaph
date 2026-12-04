import { Link } from 'react-router-dom'
import { ArrowRight, Check, Moon, Palette, RotateCcw, SlidersHorizontal, Sun } from 'lucide-react'
import { useAppearance } from '../../theme/AppearanceContext'
import {
  APP_TARGETS,
  SKINS,
  SKIN_MAP,
  type AppId,
  type Mode,
  type SkinDefinition,
  type SkinId,
} from '../../theme/skins'

function SkinPreviewCard({
  skin,
  mode,
  selected,
  onSelect,
}: {
  skin: SkinDefinition
  mode: Mode
  selected: boolean
  onSelect: () => void
}) {
  const pal = skin[mode]
  const mat = skin.materials[mode]
  const previewRadius = Math.min(skin.radius, 14)

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`text-left mat-surface rounded-2xl p-3.5 flex flex-col gap-3 transition-all ${
        selected
          ? 'ring-2 ring-stone-900 dark:ring-white'
          : 'opacity-90 hover:opacity-100'
      }`}
    >
      {/* Miniature swatch preview of the skin in the active light/dark polarity */}
      <div
        aria-hidden="true"
        className="w-full h-20 p-2.5 flex flex-col justify-between overflow-hidden"
        style={{
          background: pal.canvas,
          border: `1px solid ${pal.border}`,
          borderRadius: `${previewRadius}px`,
        }}
      >
        <div
          className="flex items-center justify-between px-2 py-1.5"
          style={{
            background: pal.surface,
            color: pal.text,
            border: `${mat.borderWidth} ${mat.borderStyle} ${pal.border}`,
            borderRadius: `${Math.max(0, previewRadius - 4)}px`,
            boxShadow: mat.shadowRaised,
          }}
        >
          <span className="text-[11px] font-semibold truncate">Aa · Epitaph</span>
          <span
            className="text-[9px] font-semibold px-1.5 py-0.5"
            style={{
              background: pal.lavender,
              color: mode === 'dark' ? '#141418' : '#FFFFFF',
              borderRadius: `${Math.max(0, Math.min(previewRadius - 5, 6))}px`,
            }}
          >
            {skin.radius}px
          </span>
        </div>
        <div className="flex items-center justify-between gap-1.5 px-0.5">
          <div className="flex items-center gap-1">
            {(['lavender', 'blue', 'peach', 'sage', 'butter'] as const).map((color) => (
              <span
                key={color}
                className="w-3 h-3 inline-block"
                style={{
                  background: pal[color],
                  borderRadius: skin.radius === 0 ? '0px' : '999px',
                  border: `1px solid ${pal.border}`,
                }}
              />
            ))}
          </div>
          <span className="text-[10px] truncate" style={{ color: pal.muted }}>
            {skin.ui}
          </span>
        </div>
      </div>

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-tight flex items-center gap-1.5">
            {skin.name}
            {selected && <Check size={14} className="shrink-0" />}
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 line-clamp-2">
            {skin.tagline}
          </p>
        </div>
      </div>
    </button>
  )
}

export function AppearanceSettings() {
  const {
    preferences,
    saveState,
    setGlobalMode,
    setGlobalSkin,
    setTargetMode,
    setTargetSkin,
    setAppConfig,
  } = useAppearance()

  const globalMode = preferences.global.mode
  const globalSkin = preferences.global.skin
  const hasGlobalOverrides = Boolean(
    preferences.global.overrides && Object.keys(preferences.global.overrides).length > 0,
  )

  return (
    <section className="flex flex-col gap-6" aria-labelledby="appearance-heading">
      {/* Header & Design System shortcut */}
      <div className="mat-surface rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Palette size={17} />
            <h2 id="appearance-heading" className="text-lg font-semibold tracking-tight">
              Apparence et skins d’interface
            </h2>
          </div>
          <p className="text-sm text-stone-600 dark:text-stone-400 max-w-2xl">
            Choisissez un style visuel sans modifier la disposition des outils. Vos préférences
            sont synchronisées sur votre compte et peuvent être déclinées par studio.
          </p>
          <p className="text-xs text-stone-500 dark:text-stone-400" role="status">
            {saveState === 'saving'
              ? 'Enregistrement sur votre compte…'
              : saveState === 'saved'
                ? 'Préférences enregistrées sur votre compte.'
                : saveState === 'error'
                  ? 'Sauvegarde distante indisponible — conservé localement sur ce navigateur.'
                  : `Style global actif : ${SKIN_MAP[globalSkin].name} (${globalMode === 'dark' ? 'sombre' : 'clair'})${hasGlobalOverrides ? ' · personnalisé' : ''}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            role="group"
            aria-label="Mode global"
            className="inline-flex items-center rounded-full border border-stone-300/70 dark:border-white/15 p-0.5"
          >
            <button
              type="button"
              onClick={() => setGlobalMode('light')}
              aria-pressed={globalMode === 'light'}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 h-8 text-xs font-medium transition-colors ${
                globalMode === 'light'
                  ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                  : 'text-stone-600 dark:text-stone-300'
              }`}
            >
              <Sun size={13} /> Clair
            </button>
            <button
              type="button"
              onClick={() => setGlobalMode('dark')}
              aria-pressed={globalMode === 'dark'}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 h-8 text-xs font-medium transition-colors ${
                globalMode === 'dark'
                  ? 'bg-stone-900 text-white dark:bg-white dark:text-stone-900'
                  : 'text-stone-600 dark:text-stone-300'
              }`}
            >
              <Moon size={13} /> Sombre
            </button>
          </div>

          <Link
            to="/design-system"
            className="btn-primary inline-flex items-center gap-1.5 rounded-full px-4 h-9 text-xs font-medium"
          >
            <SlidersHorizontal size={13} />
            Personnaliser dans le Design System
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* Skins gallery */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500 dark:text-stone-400">
            Skins disponibles ({SKINS.length})
          </h3>
          <span className="text-xs text-stone-500 dark:text-stone-400">
            Chaque skin s’adapte au mode clair/sombre et aux couleurs de chaque studio
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {SKINS.map((skin) => (
            <SkinPreviewCard
              key={skin.id}
              skin={skin}
              mode={globalMode}
              selected={globalSkin === skin.id}
              onSelect={() => setGlobalSkin(skin.id)}
            />
          ))}
        </div>
      </div>

      {/* Per-application overrides */}
      <div className="mat-surface rounded-2xl p-5 flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h3 className="text-base font-semibold tracking-tight">
            Réglages par application
          </h3>
          <p className="text-xs text-stone-600 dark:text-stone-400">
            Par défaut, tous les studios héritent de votre style global. Vous pouvez définir un
            skin, un mode ou une palette dédiée pour chaque studio.
          </p>
        </div>

        <div className="divide-y divide-stone-200/80 dark:divide-white/10">
          {APP_TARGETS.map((app) => {
            const cfg = preferences.apps[app.id]
            const hasAppCustom = Boolean(cfg && Object.keys(cfg).length > 0)
            const hasTokenOverrides = Boolean(
              cfg?.overrides && Object.keys(cfg.overrides).length > 0,
            )

            return (
              <div
                key={app.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ background: `var(--ep-${app.accent})` }}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium leading-tight flex items-center gap-2">
                      {app.label}
                      {hasTokenOverrides && (
                        <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded border border-stone-300/70 dark:border-white/15 text-stone-600 dark:text-stone-300">
                          Custom
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">{app.subtitle}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                    <span className="sr-only">Skin pour {app.label}</span>
                    <select
                      aria-label={`Skin pour ${app.label}`}
                      value={cfg?.skin ?? ''}
                      onChange={(e) => {
                        const val = e.target.value
                        setTargetSkin(app.id as AppId, val ? (val as SkinId) : undefined)
                      }}
                      className="rounded-lg border border-stone-300/70 dark:border-white/15 bg-transparent px-2.5 h-8 text-xs text-stone-900 dark:text-stone-100"
                    >
                      <option value="">Skin : Global ({SKIN_MAP[globalSkin].name})</option>
                      {SKINS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="inline-flex items-center gap-1.5 text-xs text-stone-500 dark:text-stone-400">
                    <span className="sr-only">Mode pour {app.label}</span>
                    <select
                      aria-label={`Mode pour ${app.label}`}
                      value={cfg?.mode ?? ''}
                      onChange={(e) => {
                        const val = e.target.value
                        setTargetMode(app.id as AppId, val ? (val as Mode) : undefined)
                      }}
                      className="rounded-lg border border-stone-300/70 dark:border-white/15 bg-transparent px-2.5 h-8 text-xs text-stone-900 dark:text-stone-100"
                    >
                      <option value="">
                        Mode : Global ({globalMode === 'dark' ? 'Sombre' : 'Clair'})
                      </option>
                      <option value="light">Clair</option>
                      <option value="dark">Sombre</option>
                    </select>
                  </label>

                  <Link
                    to={`/design-system?target=${app.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-300/70 dark:border-white/15 px-2.5 h-8 text-xs font-medium hover:bg-stone-100 dark:hover:bg-white/10"
                  >
                    <SlidersHorizontal size={12} /> Éditer
                  </Link>

                  {hasAppCustom && (
                    <button
                      type="button"
                      onClick={() => setAppConfig(app.id as AppId, null)}
                      title={`Réinitialiser ${app.label} sur le style global`}
                      aria-label={`Réinitialiser ${app.label}`}
                      className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-stone-300/70 dark:border-white/15 text-stone-500 hover:text-stone-900 dark:hover:text-white"
                    >
                      <RotateCcw size={12} />
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
