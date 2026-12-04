// HTTP client for the EPITAPH API (apps/api).
// Authentication uses an httpOnly session cookie set by the API: the token is
// never readable from JavaScript, so it is not stored here. Every request is
// sent with `credentials: 'include'` so the cookie travels with it.

const API_BASE = import.meta.env.VITE_API_URL ?? ''

/** Key used by the previous token-based client; removed on load. */
const LEGACY_TOKEN_KEY = 'epitaph.token'
try {
  localStorage.removeItem(LEGACY_TOKEN_KEY)
} catch {
  // Ignore storage errors in restricted environments
}

export type UserRole = 'student' | 'teacher' | 'creator'
export type WaitlistAudience = 'student' | 'teacher' | 'institution' | 'creator' | 'other'

export interface User {
  id: string
  email: string
  displayName: string
  role: UserRole | 'admin'
  galleryPublic?: boolean
  defaultImageModel?: string
  defaultVideoModel?: string
  defaultUpscaleModel?: string
  uiPreferences?: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface UpdateProfilePayload {
  displayName?: string
  role?: UserRole
  galleryPublic?: boolean
  defaultImageModel?: string
  defaultVideoModel?: string
  defaultUpscaleModel?: string
  uiPreferences?: Record<string, unknown>
}

export interface SessionResponse {
  user: User
  expiresAt: string
}

export interface ApiError extends Error {
  status: number
  code?: string
}

export function isApiError(err: unknown): err is ApiError {
  return err instanceof Error && typeof (err as Partial<ApiError>).status === 'number'
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  let res: Response
  try {
    res = await fetch(`${API_BASE}/api/v1${path}`, { ...init, headers, credentials: 'include' })
  } catch {
    throw Object.assign(
      new Error("Le serveur EPITAPH n'est pas joignable. Vérifiez votre connexion et réessayez."),
      { status: 0, code: 'network_error' },
    ) as ApiError
  }

  if (!res.ok) {
    const body = await res.json().catch(() => null)
    const message =
      res.status === 429
        ? 'Trop de tentatives. Réessayez dans une minute.'
        : (body?.error?.message ??
          (res.status >= 500
            ? 'Le serveur API est momentanément indisponible.'
            : res.statusText || 'Requête invalide'))
    throw Object.assign(new Error(message), {
      status: res.status,
      code: body?.error?.code,
    }) as ApiError
  }

  if (res.status === 204) {
    return undefined as T
  }
  return res.json() as Promise<T>
}

// --- Account -----------------------------------------------------------------

export async function login(email: string, password: string): Promise<SessionResponse> {
  return apiRequest<SessionResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export interface RegisterPayload {
  email: string
  password: string
  displayName: string
  role?: UserRole
  aulaInvite?: { kind: 'organization' | 'class'; code: string }
}

export async function register(payload: RegisterPayload): Promise<SessionResponse> {
  return apiRequest<SessionResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

/** Ends the current session server-side and clears the cookie. */
export async function logout(): Promise<void> {
  return apiRequest<void>('/auth/logout', { method: 'POST' })
}

/** Returns the signed-in user, or `null` when there is no valid session. */
export async function fetchMe(): Promise<User | null> {
  try {
    return await apiRequest<User>('/auth/me')
  } catch (err) {
    if (isApiError(err) && err.status === 401) return null
    throw err
  }
}

export async function updateMe(payload: UpdateProfilePayload): Promise<User> {
  return apiRequest<User>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}

/** Always resolves the same way, whether or not the email has an account. */
export async function requestPasswordReset(email: string): Promise<void> {
  await apiRequest<unknown>('/auth/password/forgot', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

/** `token` comes from the `?token=` of the link sent by email. */
export async function resetPassword(token: string, newPassword: string): Promise<void> {
  return apiRequest<void>('/auth/password/reset', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  })
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  return apiRequest<void>('/auth/password/change', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  })
}

// --- Public ------------------------------------------------------------------

export async function joinWaitlist(
  email: string,
  audience?: WaitlistAudience,
): Promise<{ status: 'registered' }> {
  return apiRequest<{ status: 'registered' }>('/waitlist', {
    method: 'POST',
    body: JSON.stringify(audience ? { email, audience } : { email }),
  })
}
