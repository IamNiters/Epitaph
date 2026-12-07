// Typed client for the education endpoints (Aula): organizations, classes,
// assignments and submissions. See the "Espaces éducatifs" section of
// apps/api/README.md for the access rules, all enforced by the API.

import { apiRequest } from './client'

const API_BASE = import.meta.env.VITE_API_URL ?? ''

export type OrgRole = 'owner' | 'admin' | 'teacher' | 'student'
export type ClassRole = 'teacher' | 'student'

export interface Organization {
  id: string
  name: string
  joinCode?: string
  myRole: OrgRole
  memberCount: number
  classCount: number
  videoGenerationBlocked: boolean
  createdAt: string
}

export interface Member {
  userId: string
  email: string
  displayName: string
  role: string
  joinedAt: string
}

export interface Classroom {
  id: string
  organizationId: string
  organizationName: string
  name: string
  description: string
  /** Only returned to teachers. */
  joinCode: string | null
  myRole: ClassRole
  studentCount: number
  archived: boolean
  videoGenerationBlocked: boolean
  createdAt: string
}

export interface Assignment {
  id: string
  classId: string
  title: string
  instructions: string
  dueAt: string | null
  submissionCount: number
  mySubmittedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface Submission {
  id: string
  assignmentId: string
  studentId: string
  studentName: string
  projectId: string
  projectName: string
  note: string
  feedback: string | null
  grade: string | null
  submittedAt: string
  reviewedAt: string | null
}

export interface ProjectDocument {
  id: string
  projectId: string
  name: string
  width: number
  height: number
  hasThumbnail: boolean
  updatedAt: string
}

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) })

// Organizations
export const listOrganizations = () => apiRequest<Organization[]>('/organizations')
export const getOrganization = (id: string) => apiRequest<Organization>(`/organizations/${id}`)
export const createOrganization = (name: string, joinCode?: string) =>
  apiRequest<Organization>('/organizations', json('POST', { name, joinCode }))
export const updateOrganization = (id: string, patch: { name?: string; joinCode?: string | null; videoGenerationBlocked?: boolean }) =>
  apiRequest<Organization>(`/organizations/${id}`, json('PATCH', patch))
export const joinOrganization = (joinCode: string) =>
  apiRequest<Organization>('/organizations/join', json('POST', { joinCode }))
export const deleteOrganization = (id: string) => apiRequest<void>(`/organizations/${id}`, { method: 'DELETE' })
export const listOrgMembers = (id: string) => apiRequest<Member[]>(`/organizations/${id}/members`)
export const addOrgMember = (id: string, email: string, role: OrgRole) =>
  apiRequest<Member[]>(`/organizations/${id}/members`, json('POST', { email, role }))
export const setOrgMemberRole = (id: string, userId: string, role: OrgRole) =>
  apiRequest<Member[]>(`/organizations/${id}/members/${userId}`, json('PATCH', { role }))
export const renameOrgMember = (id: string, userId: string, displayName: string) =>
  apiRequest<Member[]>(`/organizations/${id}/members/${userId}/name`, json('PUT', { displayName }))
export const removeOrgMember = (id: string, userId: string) =>
  apiRequest<void>(`/organizations/${id}/members/${userId}`, { method: 'DELETE' })

// Classes
export const listClasses = (organizationId?: string) =>
  apiRequest<Classroom[]>(organizationId ? `/classes?organizationId=${organizationId}` : '/classes')
export const getClass = (id: string) => apiRequest<Classroom>(`/classes/${id}`)
export const createClass = (organizationId: string, name: string, description = '', joinCode?: string) =>
  apiRequest<Classroom>(`/organizations/${organizationId}/classes`, json('POST', { name, description, joinCode }))
export const updateClass = (id: string, patch: { name?: string; description?: string; archived?: boolean; joinCode?: string; videoGenerationBlocked?: boolean }) =>
  apiRequest<Classroom>(`/classes/${id}`, json('PATCH', patch))
export const deleteClass = (id: string) => apiRequest<void>(`/classes/${id}`, { method: 'DELETE' })
export const joinClass = (joinCode: string) => apiRequest<Classroom>('/classes/join', json('POST', { joinCode }))
export const regenerateJoinCode = (id: string) => apiRequest<Classroom>(`/classes/${id}/join-code`, { method: 'POST' })
export const listClassMembers = (id: string) => apiRequest<Member[]>(`/classes/${id}/members`)
export const addClassMember = (id: string, email: string, role: ClassRole) =>
  apiRequest<Member[]>(`/classes/${id}/members`, json('POST', { email, role }))
export const assignClassStudent = (id: string, userId: string) =>
  apiRequest<void>(`/classes/${id}/students`, json('POST', { userId }))
export const renameClassMember = (id: string, userId: string, displayName: string) =>
  apiRequest<Member[]>(`/classes/${id}/members/${userId}/name`, json('PUT', { displayName }))
export const removeClassMember = (id: string, userId: string) =>
  apiRequest<void>(`/classes/${id}/members/${userId}`, { method: 'DELETE' })

// Assignments
export const listAssignments = (classId: string) => apiRequest<Assignment[]>(`/classes/${classId}/assignments`)
export const getAssignment = (id: string) => apiRequest<Assignment>(`/assignments/${id}`)
export const createAssignment = (classId: string, body: { title: string; instructions: string; dueAt: string | null }) =>
  apiRequest<Assignment>(`/classes/${classId}/assignments`, json('POST', body))
export const updateAssignment = (id: string, body: { title?: string; instructions?: string; dueAt?: string | null }) =>
  apiRequest<Assignment>(`/assignments/${id}`, json('PATCH', body))
export const deleteAssignment = (id: string) => apiRequest<void>(`/assignments/${id}`, { method: 'DELETE' })

// Submissions
export const listSubmissions = (assignmentId: string) => apiRequest<Submission[]>(`/assignments/${assignmentId}/submissions`)
export const submitAssignment = (assignmentId: string, projectId: string, note: string) =>
  apiRequest<Submission>(`/assignments/${assignmentId}/submission`, json('PUT', { projectId, note }))
export const withdrawSubmission = (assignmentId: string) =>
  apiRequest<void>(`/assignments/${assignmentId}/submission`, { method: 'DELETE' })
export const reviewSubmission = (id: string, feedback: string, grade: string) =>
  apiRequest<Submission>(`/submissions/${id}`, json('PATCH', { feedback, grade }))

// Read-only view of a submitted project (owner or reviewing teacher)
export const listProjectDocuments = (projectId: string) => apiRequest<ProjectDocument[]>(`/projects/${projectId}/documents`)
export const documentThumbnailUrl = (id: string) => `${API_BASE}/api/v1/documents/${id}/thumbnail`
