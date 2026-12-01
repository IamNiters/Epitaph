// Provider keys (bring your own KIE key) and monthly credit budgets.
// Keys are write-only: the API only ever returns a hint such as "••••1a2b".

import { apiRequest } from './client'

export type BillingScope = 'user' | 'organization' | 'class'

export interface ProviderKey {
  scope: BillingScope
  scopeId: string
  provider: 'kie'
  hint: string
  /** Monthly cap for everything paid with this key (null: none). */
  monthlyLimit: number | null
  /** Default monthly cap per member (organization and class keys). */
  memberMonthlyLimit: number | null
  spentThisMonth: number
  createdAt: string
  updatedAt: string
}

export interface PaymentSource {
  scope: BillingScope
  scopeId: string
  name: string
  hint: string
  /** Credits the current user can still spend this month (null: no cap). */
  remaining: number | null
}

export interface MemberUsage {
  userId: string
  displayName: string
  email: string
  role: string
  spent: number
  monthlyLimit: number | null
  overridden: boolean
}

export interface KeyPatch {
  apiKey?: string
  monthlyLimit?: number | null
  memberMonthlyLimit?: number | null
}

const keyPath = (scope: BillingScope, id?: string) =>
  scope === 'user' ? '/billing/keys/me' : `/billing/keys/${scope}/${id}`

export const fetchSources = () => apiRequest<PaymentSource[]>('/billing/sources')

export const fetchKey = (scope: BillingScope, id?: string) => apiRequest<ProviderKey | null>(keyPath(scope, id))

export const saveKey = (scope: BillingScope, id: string | undefined, patch: KeyPatch) =>
  apiRequest<ProviderKey | null>(keyPath(scope, id), { method: 'PUT', body: JSON.stringify(patch) })

export const deleteKey = (scope: BillingScope, id?: string) =>
  apiRequest<void>(keyPath(scope, id), { method: 'DELETE' })

export const fetchBalance = (scope: BillingScope, id?: string) =>
  apiRequest<{ credits: number }>(`${keyPath(scope, id)}/balance`)

export const fetchMemberUsage = (scope: BillingScope, id: string) =>
  apiRequest<MemberUsage[]>(`${keyPath(scope, id)}/members`)

export const setMemberLimit = (scope: BillingScope, id: string, userId: string, monthlyLimit: number | null) =>
  apiRequest<MemberUsage[]>(`${keyPath(scope, id)}/members/${userId}`, {
    method: 'PUT',
    body: JSON.stringify({ monthlyLimit }),
  })

export const formatCredits = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(n)
