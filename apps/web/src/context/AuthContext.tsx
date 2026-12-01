import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import {
  fetchMe,
  login as apiLogin,
  logout as apiLogout,
  register as apiRegister,
  updateMe as apiUpdateMe,
  type UpdateProfilePayload,
  type User,
  type UserRole,
} from '../api/client'

interface AuthContextValue {
  user: User | null
  /** True until the initial session check has finished. */
  loading: boolean
  signIn: (email: string, password: string) => Promise<User>
  signUp: (payload: { email: string; password: string; displayName: string; role?: UserRole }) => Promise<User>
  signOut: () => Promise<void>
  updateProfile: (payload: UpdateProfilePayload) => Promise<User>
  /** Re-reads the session from the API (e.g. after a password reset). */
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // The session lives in an httpOnly cookie: ask the API who we are.
  useEffect(() => {
    let active = true
    fetchMe()
      .then((me) => {
        if (active) setUser(me)
      })
      .catch(() => {
        // API unreachable: the app keeps working in local mode.
        if (active) setUser(null)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const refresh = useCallback(async () => {
    setUser(await fetchMe().catch(() => null))
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const response = await apiLogin(email, password)
    setUser(response.user)
    return response.user
  }, [])

  const signUp = useCallback(
    async (payload: { email: string; password: string; displayName: string; role?: UserRole }) => {
      const response = await apiRegister(payload)
      setUser(response.user)
      return response.user
    },
    [],
  )

  const signOut = useCallback(async () => {
    try {
      await apiLogout()
    } catch {
      // Even if the API is unreachable, sign out locally.
    }
    setUser(null)
  }, [])

  const updateProfile = useCallback(async (payload: UpdateProfilePayload) => {
    const updated = await apiUpdateMe(payload)
    setUser(updated)
    return updated
  }, [])

  return (
    <AuthContext.Provider value={{ user, loading, signIn, signUp, signOut, updateProfile, refresh }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return ctx
}
