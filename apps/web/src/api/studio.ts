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
  isPublic?: boolean
  createdAt: string
}

export interface ClassmateGallery {
  userId: string
  displayName: string
  role: string
  galleryPublic: boolean
  /** The caller sees every item of this member (teacher, administrator). */
  supervised: boolean
  media: Media[]
}

export interface SupervisedWorkspace {
  user: { id: string; displayName: string; galleryPublic: boolean }
  projects: Project[]
  media: Media[]
}

/** A student's projects and media, for their teachers and site administrators. */
export const fetchSupervisedWorkspace = (userId: string) =>
  apiRequest<SupervisedWorkspace>(`/supervision/users/${userId}`)

/** WebSocket URL of a workflow's live room. */
export function liveWorkflowUrl(workflowId: string, invisible: boolean) {
  const base = new URL(API_BASE || window.location.origin, window.location.origin)
  base.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:'
  base.pathname = `${base.pathname.replace(/\/$/, '')}/api/v1/live/workflows/${workflowId}`
  base.search = invisible ? '?invisible=true' : ''
  return base.toString()
}

export const listAllMedia = () => apiRequest<Media[]>('/media')

export const listMedia = (projectId: string) => apiRequest<Media[]>(`/projects/${projectId}/media`)

export const updateMediaVisibility = (mediaId: string, isPublic: boolean) =>
  apiRequest<Media>(`/media/${mediaId}`, {
    method: 'PATCH',
    body: JSON.stringify({ isPublic }),
  })

export const deleteMedia = (mediaId: string) =>
  apiRequest<void>(`/media/${mediaId}`, { method: 'DELETE' })

export const listClassGallery = (classId: string) =>
  apiRequest<ClassmateGallery[]>(`/classes/${classId}/gallery`)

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
  /** Expected KIE credits with default options. */
  creditsEstimate: number
  resolutionCredits?: Record<string, number>
  marketSlug?: string
  /** Number of input images the model takes (0 / 0: none). */
  imageInputs: { min: number; max: number }
  frameInputs?: number
  requiresReferenceVideo?: boolean
  /** Highlighted first in the GraphLabs model catalog. */
  featured?: boolean
}

export const fetchCatalog = () =>
  apiRequest<{ provider: string; models: CatalogModel[] }>('/catalog/models')

export interface KieMarketModel {
  slug: string
  name: string
  provider: string
  description: string
  tasks: string[]
  coverUrl: string | null
  listedAt: number | null
  startingPriceUsd: number | null
}

export interface KieMarketParameter {
  name: string
  description: string
  kind: string
  required: boolean
  choices: string[]
  defaultValue: string | null
  min: number | null
  max: number | null
  maxFiles: number | null
}

export interface KieMarketVariant {
  id: string
  label: string
  description: string
  docsUrl: string | null
  pricing: string
  mediaKind: 'image' | 'video' | 'audio' | null
  exampleUrls: string[]
  parameters: KieMarketParameter[]
}

export const fetchKieMarket = (signal?: AbortSignal) =>
  apiRequest<KieMarketModel[]>('/catalog/kie', { signal })

export const fetchKieMarketVariants = (slug: string, signal?: AbortSignal) =>
  apiRequest<KieMarketVariant[]>(`/catalog/kie/${slug.split('/').map(encodeURIComponent).join('/')}`, { signal })

// --- Generations ---------------------------------------------------------------

export const fetchGenerationPermissions = (signal?: AbortSignal) =>
  apiRequest<{ videoGenerationBlocked: boolean }>('/generations/permissions', { signal, cache: 'no-store' })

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
  billingScope: 'user' | 'organization' | 'class' | null
  billingScopeId: string | null
  creditsEstimated: number
  creditsUsed: number | null
  createdAt: string
  updatedAt: string
  outputs: Media[]
}

export const startGeneration = (payload: {
  model: string
  prompt: string
  projectId: string
  options?: Record<string, string>
  /** Payment source from GET /billing/sources; the API picks the first one if omitted. */
  billing?: { scope: 'user' | 'organization' | 'class'; scopeId?: string }
  /** Ids of the caller's image media used as input (reference, frames, upscaling). */
  inputMediaIds?: string[]
  referenceVideoMediaId?: string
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

export const deleteWorkflow = (projectId: string, workflowId: string) =>
  apiRequest<void>(`/projects/${projectId}/workflows/${workflowId}`, { method: 'DELETE' })

// --- Workflow invitations ------------------------------------------------------

export type CollaboratorRole = 'viewer' | 'editor'

/** A classmate of the owner and their access to a workflow (null: not invited). */
export interface Collaborator {
  userId: string
  displayName: string
  role: CollaboratorRole | null
}

/** A workflow a classmate shared with the current user. */
export interface SharedWorkflow {
  id: string
  projectId: string
  name: string
  ownerId: string
  ownerName: string
  role: CollaboratorRole
  updatedAt: string
}

const collaboratorsPath = (projectId: string, workflowId: string) =>
  `/projects/${projectId}/workflows/${workflowId}/collaborators`

export const listCollaborators = (projectId: string, workflowId: string) =>
  apiRequest<Collaborator[]>(collaboratorsPath(projectId, workflowId))

export const setCollaborator = (projectId: string, workflowId: string, userId: string, role: CollaboratorRole) =>
  apiRequest<Collaborator[]>(`${collaboratorsPath(projectId, workflowId)}/${userId}`, {
    method: 'PUT',
    body: JSON.stringify({ role }),
  })

/** The owner removes a collaborator, or a collaborator leaves (own id). */
export const removeCollaborator = (projectId: string, workflowId: string, userId: string) =>
  apiRequest<void>(`${collaboratorsPath(projectId, workflowId)}/${userId}`, { method: 'DELETE' })

export const listSharedWorkflows = () => apiRequest<SharedWorkflow[]>('/workflows/shared')

// --- AI Studio Chat ------------------------------------------------------------

export interface ChatMessage {
  id: string
  projectId: string | null
  role: 'user' | 'assistant'
  content: string
  suggestedPrompt: string | null
  createdAt: string
}

export const listChatMessages = (projectId?: string | null) =>
  apiRequest<ChatMessage[]>(
    projectId ? `/chat/messages?projectId=${encodeURIComponent(projectId)}` : '/chat/messages',
  )

export const sendChatMessage = (payload: {
  projectId?: string | null
  content: string
  contextPrompt?: string
}) =>
  apiRequest<{ userMessage: ChatMessage; assistantMessage: ChatMessage }>('/chat/messages', {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const clearChatMessages = (projectId?: string | null) =>
  apiRequest<void>(
    projectId ? `/chat/messages?projectId=${encodeURIComponent(projectId)}` : '/chat/messages',
    { method: 'DELETE' },
  )

// --- Battle Prompt -------------------------------------------------------------

export type BattleMode = 'guess_prompt' | 'brief_vote'
export type BattleStatus = 'open' | 'voting' | 'finished'

export interface BattleEntryView {
  id: string
  battleId: string
  userId: string
  userName: string
  prompt: string
  mediaId: string | null
  imageUrl: string | null
  aiScore: number | null
  aiFeedback: string | null
  voteCount: number
  submittedAt: string
}

export interface BattleView {
  id: string
  classId: string
  createdBy: string
  creatorName: string
  mode: BattleMode
  title: string
  status: BattleStatus
  roundNumber: number
  targetPrompt: string | null
  targetImageUrl: string | null
  brief: string | null
  challengerAId: string | null
  challengerAName: string | null
  challengerBId: string | null
  challengerBName: string | null
  myVoteEntryId: string | null
  totalVotes: number
  entries: BattleEntryView[]
  createdAt: string
  updatedAt: string
}

export const listClassBattles = (classId: string) =>
  apiRequest<BattleView[]>(`/classes/${classId}/battles`)

export const createBattle = (
  classId: string,
  payload: {
    mode: BattleMode
    title?: string
    brief?: string
    challengerAId?: string | null
    challengerBId?: string | null
    presetIndex?: number
  },
) =>
  apiRequest<BattleView>(`/classes/${classId}/battles`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const submitBattleEntry = (
  battleId: string,
  payload: { prompt?: string; mediaId?: string | null; imageUrl?: string | null },
) =>
  apiRequest<BattleView>(`/battles/${battleId}/entries`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })

export const updateBattleStatus = (battleId: string, status: BattleStatus) =>
  apiRequest<BattleView>(`/battles/${battleId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })

export const voteBattle = (battleId: string, entryId: string) =>
  apiRequest<BattleView>(`/battles/${battleId}/vote`, {
    method: 'POST',
    body: JSON.stringify({ entryId }),
  })
