import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import {
  appIdFromPathname,
  buildCssVariables,
  DEFAULT_PREFERENCES,
  isMode,
  resolveAppearance,
  sanitizeOverrides,
  sanitizePreferences,
  type AppId,
  type AppearancePreferences,
  type AppearanceTarget,
  type Mode,
  type ResolvedAppearance,
  type SkinId,
  type TargetAppearanceConfig,
  type TenantAppearancePolicy,
  type ThemeOverrides,
} from './skins'

const APPEARANCE_STORAGE_KEY = 'epitaph.appearance.v1'
const LEGACY_THEME_KEY = 'epitaph.landing.theme'

export type AppearanceSaveState = 'idle' | 'saving' | 'saved' | 'error'

const loadedSkins = new Set<SkinId>(['default'])

const SKIN_LOADERS: Record<Exclude<SkinId, 'default'>, () => Promise<unknown>> = {
  terminal: () => import('../styles/skins/terminal.css'),
  cyberpunk: () => import('../styles/skins/cyberpunk.css'),
  'liquid-glass': () => import('../styles/skins/liquid-glass.css'),
  skeuomorphic: () => import('../styles/skins/skeuomorphic.css'),
  'long-shadow': () => import('../styles/skins/long-shadow.css'),
  neumorphism: () => import('../styles/skins/neumorphism.css'),
  editorial: () => import('../styles/skins/editorial.css'),
  blueprint: () => import('../styles/skins/blueprint.css'),
  'neo-brutalist': () => import('../styles/skins/neo-brutalist.css'),
  focus: () => import('../styles/skins/focus.css'),
  'retro-os': () => import('../styles/skins/retro-os.css'),
}

export async function ensureSkinStylesheet(skin: SkinId): Promise<void> {
  if (skin === 'default' || loadedSkins.has(skin)) return
  const loader = SKIN_LOADERS[skin]
  if (!loader) return
  await loader()
  loadedSkins.add(skin)
}

function readCachedPreferences(): AppearancePreferences {
  try {
    const raw = localStorage.getItem(APPEARANCE_STORAGE_KEY)
    if (raw) {
      return sanitizePreferences(JSON.parse(raw))
    }
    const legacy = localStorage.getItem(LEGACY_THEME_KEY)
    if (isMode(legacy)) {
      return { version: 1, global: { mode: legacy, skin: 'default' }, apps: {} }
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return DEFAULT_PREFERENCES
}

function writeCachedPreferences(prefs: AppearancePreferences, resolvedMode: Mode): void {
  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(prefs))
    localStorage.setItem(LEGACY_THEME_KEY, resolvedMode)
  } catch {
    // Ignore storage errors
  }
}

function hasOverrides(overrides?: ThemeOverrides): boolean {
  if (!overrides) return false
  return Object.keys(overrides).some((k) => {
    const val = overrides[k as keyof ThemeOverrides]
    if (val === undefined) return false
    if (typeof val === 'object') return Object.keys(val).length > 0
    return true
  })
}

export interface AppearanceContextValue {
  preferences: AppearancePreferences
  currentTarget: AppearanceTarget
  resolved: ResolvedAppearance
  saveState: AppearanceSaveState
  /** Resolve the effective skin, mode & tokens for global or a specific studio. */
  resolveFor: (target: AppearanceTarget) => ResolvedAppearance
  /** Toggle light/dark for the active app (updates app override if set, else global). */
  toggleCurrentMode: () => void
  setGlobalMode: (mode: Mode) => void
  setGlobalSkin: (skin: SkinId) => void
  /** Set or clear (pass `null`) an app-level override. */
  setAppConfig: (appId: AppId, patch: TargetAppearanceConfig | null) => void
  /** Update the target's base skin (keeps/clears overrides as requested). */
  setTargetSkin: (target: AppearanceTarget, skin: SkinId | undefined, keepOverrides?: boolean) => void
  /** Update the target's light/dark mode (`undefined` resets app to inherit). */
  setTargetMode: (target: AppearanceTarget, mode: Mode | undefined) => void
  /** Replace or merge token overrides for global or a specific app. */
  setTargetOverrides: (target: AppearanceTarget, overrides: ThemeOverrides) => void
  /** Reset token overrides for global or a specific app back to the active skin defaults. */
  resetTargetOverrides: (target: AppearanceTarget) => void
}

const AppearanceContext = createContext<AppearanceContextValue | null>(null)

export function AppearanceProvider({
  children,
  tenant,
}: {
  children: ReactNode
  tenant?: TenantAppearancePolicy
}) {
  const { user, updateProfile } = useAuth()
  const { pathname } = useLocation()
  const currentTarget = useMemo(() => appIdFromPathname(pathname), [pathname])

  const [preferences, setPreferences] = useState<AppearancePreferences>(readCachedPreferences)
  const [saveState, setSaveState] = useState<AppearanceSaveState>('idle')

  const hydratedUserIdRef = useRef<string | null>(null)
  const saveTimerRef = useRef<number | null>(null)
  const pendingSaveRef = useRef<AppearancePreferences | null>(null)

  // Hydrate from the authenticated account once per signed-in user.
  useEffect(() => {
    if (!user) {
      hydratedUserIdRef.current = null
      return
    }
    if (hydratedUserIdRef.current === user.id) return
    hydratedUserIdRef.current = user.id

    const remoteRaw = user.uiPreferences
    const hasRemote =
      remoteRaw &&
      typeof remoteRaw === 'object' &&
      Object.keys(remoteRaw).some((k) => k !== 'version')

    if (hasRemote) {
      const remotePrefs = sanitizePreferences(remoteRaw)
      setPreferences(remotePrefs)
      writeCachedPreferences(remotePrefs, resolveAppearance(remotePrefs, currentTarget, tenant).mode)
    }
  }, [user, currentTarget, tenant])

  const resolved = useMemo(
    () => resolveAppearance(preferences, currentTarget, tenant),
    [preferences, currentTarget, tenant],
  )

  const resolveFor = useCallback(
    (target: AppearanceTarget) => resolveAppearance(preferences, target, tenant),
    [preferences, tenant],
  )

  // Apply data-skin, data-theme, and CSS custom properties to <html> and lazy-load skin CSS.
  useEffect(() => {
    const root = document.documentElement
    const isCustom = hasOverrides(resolved.overrides)

    root.setAttribute('data-theme', resolved.mode)
    root.setAttribute('data-skin', resolved.skin)
    if (isCustom) {
      root.setAttribute('data-skin-custom', 'true')
    } else {
      root.removeAttribute('data-skin-custom')
    }
    root.style.colorScheme = resolved.mode

    const vars = buildCssVariables(resolved)
    for (const [key, value] of Object.entries(vars)) {
      root.style.setProperty(key, value)
    }

    writeCachedPreferences(preferences, resolved.mode)
    void ensureSkinStylesheet(resolved.skin)
  }, [preferences, resolved])

  // Debounced persistence to the user's account via PATCH /api/v1/auth/me.
  const scheduleSave = useCallback(
    (next: AppearancePreferences) => {
      if (!user) return
      pendingSaveRef.current = next
      setSaveState('saving')
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
      }
      saveTimerRef.current = window.setTimeout(() => {
        const payload = pendingSaveRef.current
        saveTimerRef.current = null
        if (!payload) return
        void updateProfile({ uiPreferences: payload as unknown as Record<string, unknown> })
          .then(() => setSaveState('saved'))
          .catch(() => setSaveState('error'))
      }, 450)
    },
    [user, updateProfile],
  )

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
      }
    }
  }, [])

  const commit = useCallback(
    (updater: (prev: AppearancePreferences) => AppearancePreferences) => {
      setPreferences((prev) => {
        const next = sanitizePreferences(updater(prev))
        scheduleSave(next)
        return next
      })
    },
    [scheduleSave],
  )

  const setGlobalMode = useCallback(
    (mode: Mode) => {
      commit((prev) => ({
        ...prev,
        global: { ...prev.global, mode },
      }))
    },
    [commit],
  )

  const setGlobalSkin = useCallback(
    (skin: SkinId) => {
      commit((prev) => ({
        ...prev,
        global: {
          mode: prev.global.mode,
          skin,
          // Reset global token overrides when switching base skin so the new skin starts clean.
          overrides: prev.global.skin === skin ? prev.global.overrides : undefined,
        },
      }))
    },
    [commit],
  )

  const setAppConfig = useCallback(
    (appId: AppId, patch: TargetAppearanceConfig | null) => {
      commit((prev) => {
        const apps = { ...prev.apps }
        if (!patch) {
          delete apps[appId]
        } else {
          const merged: TargetAppearanceConfig = { ...apps[appId], ...patch }
          if (!merged.mode) delete merged.mode
          if (!merged.skin) delete merged.skin
          if (!hasOverrides(merged.overrides)) delete merged.overrides
          if (Object.keys(merged).length === 0) delete apps[appId]
          else apps[appId] = merged
        }
        return { ...prev, apps }
      })
    },
    [commit],
  )

  const toggleCurrentMode = useCallback(() => {
    commit((prev) => {
      const effective = resolveAppearance(prev, currentTarget, tenant).mode
      const nextMode: Mode = effective === 'dark' ? 'light' : 'dark'
      if (currentTarget !== 'global' && prev.apps[currentTarget]?.mode) {
        return {
          ...prev,
          apps: {
            ...prev.apps,
            [currentTarget]: { ...prev.apps[currentTarget], mode: nextMode },
          },
        }
      }
      return {
        ...prev,
        global: { ...prev.global, mode: nextMode },
      }
    })
  }, [commit, currentTarget, tenant])

  const setTargetSkin = useCallback(
    (target: AppearanceTarget, skin: SkinId | undefined, keepOverrides = false) => {
      commit((prev) => {
        if (target === 'global') {
          const nextSkin = skin ?? 'default'
          return {
            ...prev,
            global: {
              ...prev.global,
              skin: nextSkin,
              overrides:
                keepOverrides || prev.global.skin === nextSkin ? prev.global.overrides : undefined,
            },
          }
        }
        const existing = prev.apps[target] ?? {}
        const nextCfg: TargetAppearanceConfig = { ...existing }
        if (skin) nextCfg.skin = skin
        else delete nextCfg.skin
        if (!keepOverrides && existing.skin !== skin) {
          delete nextCfg.overrides
        }
        const apps = { ...prev.apps }
        if (Object.keys(nextCfg).length === 0) delete apps[target]
        else apps[target] = nextCfg
        return { ...prev, apps }
      })
    },
    [commit],
  )

  const setTargetMode = useCallback(
    (target: AppearanceTarget, mode: Mode | undefined) => {
      commit((prev) => {
        if (target === 'global') {
          return { ...prev, global: { ...prev.global, mode: mode ?? 'light' } }
        }
        const existing = prev.apps[target] ?? {}
        const nextCfg: TargetAppearanceConfig = { ...existing }
        if (mode) nextCfg.mode = mode
        else delete nextCfg.mode
        const apps = { ...prev.apps }
        if (Object.keys(nextCfg).length === 0) delete apps[target]
        else apps[target] = nextCfg
        return { ...prev, apps }
      })
    },
    [commit],
  )

  const setTargetOverrides = useCallback(
    (target: AppearanceTarget, overrides: ThemeOverrides) => {
      const clean = sanitizeOverrides(overrides)
      commit((prev) => {
        if (target === 'global') {
          return {
            ...prev,
            global: {
              ...prev.global,
              overrides: hasOverrides(clean) ? clean : undefined,
            },
          }
        }
        const existing = prev.apps[target] ?? {}
        const nextCfg: TargetAppearanceConfig = { ...existing }
        if (hasOverrides(clean)) nextCfg.overrides = clean
        else delete nextCfg.overrides
        const apps = { ...prev.apps }
        if (Object.keys(nextCfg).length === 0) delete apps[target]
        else apps[target] = nextCfg
        return { ...prev, apps }
      })
    },
    [commit],
  )

  const resetTargetOverrides = useCallback(
    (target: AppearanceTarget) => {
      setTargetOverrides(target, {})
    },
    [setTargetOverrides],
  )

  const value = useMemo<AppearanceContextValue>(
    () => ({
      preferences,
      currentTarget,
      resolved,
      saveState,
      resolveFor,
      toggleCurrentMode,
      setGlobalMode,
      setGlobalSkin,
      setAppConfig,
      setTargetSkin,
      setTargetMode,
      setTargetOverrides,
      resetTargetOverrides,
    }),
    [
      preferences,
      currentTarget,
      resolved,
      saveState,
      resolveFor,
      toggleCurrentMode,
      setGlobalMode,
      setGlobalSkin,
      setAppConfig,
      setTargetSkin,
      setTargetMode,
      setTargetOverrides,
      resetTargetOverrides,
    ],
  )

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>
}

export function useAppearance(): AppearanceContextValue {
  const ctx = useContext(AppearanceContext)
  if (!ctx) throw new Error('useAppearance must be used inside <AppearanceProvider>')
  return ctx
}

export function useOptionalAppearance(): AppearanceContextValue | null {
  return useContext(AppearanceContext)
}
