// Typed client for the creative endpoints of the EPITAPH API: projects, media,
// model catalog, generation jobs and workflows. See apps/api/README.md.

import { apiRequest } from './client'

const API_BASE = import.meta.env.VITE_API_URL ?? ''

// --- Projects ------------------------------------------------------------------

export interface Project {
  id: string
  ownerId: string
  name: string
  description: string
  mediaCount: number
  createdAt: string
  updatedAt: string
}

export const listProjects = () => apiRequest<Project[]>('/projects')

export const createProject = (name: string, description = '') =>
  apiRequest<Project>('/projects', {
    method: 'POST',
    body: JSON.stringify({ name, description }),
  })

// --- Media ---------------------------------------------------------------------

export interface Media {
  id: string
  projectId: string
  kind: 'image' | 'video'
  source: 'upload' | 'generation'
  generationJobId: string | null
  originalFilename: string
  contentType: string
  sizeBytes: number
  createdAt: string
}

export const listMedia = (projectId: string) => apiRequest<Media[]>(`/projects/${projectId}/media`)

export function uploadMedia(projectId: string, file: File) {
  const form = new FormData()
  form.append('file', file)
  return apiRequest<Media>(`/projects/${projectId}/media`, { method: 'POST', body: form })
}

/** Usable directly in <img src> / <video src>: the session cookie authenticates it. */
export const mediaUrl = (mediaId: string) => `${API_BASE}/api/v1/media/${mediaId}/content`

// --- Model catalog -------------------------------------------------------------

export interface ModelOption {
  name: string
  values: string[] | null
  default: string | null
  required: boolean
}

export interface CatalogModel {
  id: string
  kind: 'image' | 'video' | 'upscale'
  label: string
  description: string
  promptRequired: boolean
  options: ModelOption[]
  available: boolean
}

export const fetchCatalog = () =>
  apiRequest<{ provider: string | null; models: CatalogModel[] }>('/catalog/models')

// --- Generations ---------------------------------------------------------------

export type JobStatus = 'queued' | 'running' | 'succeeded' | 'failed'

export interface GenerationJob {
  id: string
  projectId: string | null
  kind: string
  model: string
  prompt: string
  options: Record<string, string>
  status: JobStatus
  error: string | null
  provider: string | null
  createdAt: string
  updatedAt: string
  outputs: Media[]
}

export const startGeneration = (payload: {
  model: string
  prompt: string
  projectId: string
  options?: Record<string, string>
}) =>
  apiRequest<GenerationJob>('/generations', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const fetchGeneration = (jobId: string) => apiRequest<GenerationJob>(`/generations/${jobId}`)

// --- Workflows -----------------------------------------------------------------

export interface WorkflowSummary {
  id: string
  projectId: string
  name: string
  createdAt: string
  updatedAt: string
}

export interface Workflow<G = unknown> extends WorkflowSummary {
  graph: G
}

export const listWorkflows = (projectId: string) =>
  apiRequest<WorkflowSummary[]>(`/projects/${projectId}/workflows`)

export const fetchWorkflow = <G>(projectId: string, workflowId: string) =>
  apiRequest<Workflow<G>>(`/projects/${projectId}/workflows/${workflowId}`)

export const createWorkflow = <G>(projectId: string, name: string, graph: G) =>
  apiRequest<Workflow<G>>(`/projects/${projectId}/workflows`, {
    method: 'POST',
    body: JSON.stringify({ name, graph }),
  })

export const saveWorkflow = <G>(
  projectId: string,
  workflowId: string,
  graph: G,
  name?: string,
) =>
  apiRequest<Workflow<G>>(`/projects/${projectId}/workflows/${workflowId}`, {
    method: 'PATCH',
    body: JSON.stringify(name ? { name, graph } : { graph }),
  })
