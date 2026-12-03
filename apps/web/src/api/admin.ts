// Site-wide administration endpoints (users with role 'admin').
import { apiRequest } from './client'

export interface AdminClass {
  id: string
  organizationId: string
  name: string
  archived: boolean
  memberCount: number
}

export interface AdminOrganization {
  id: string
  name: string
  memberCount: number
  classes: AdminClass[]
}

export interface AdminMedia {
  id: string
  projectId: string
  projectName: string
  kind: 'image' | 'video'
  source: 'upload' | 'generation'
  originalFilename: string
  contentType: string
  sizeBytes: number
  isPublic: boolean
  createdAt: string
  ownerId: string
  ownerName: string
  ownerEmail: string
}

export interface AdminMediaFilter {
  organizationId?: string
  classId?: string
  kind?: 'image' | 'video'
  before?: string
  limit?: number
}

export const listAdminOrganizations = () => apiRequest<AdminOrganization[]>('/admin/organizations')

export function listAdminMedia(filter: AdminMediaFilter = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filter)) {
    if (value !== undefined && value !== '') params.set(key, String(value))
  }
  const qs = params.toString()
  return apiRequest<AdminMedia[]>(`/admin/media${qs ? `?${qs}` : ''}`)
}
