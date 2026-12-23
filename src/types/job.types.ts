export type JobStatus = 'queued' | 'processing' | 'done' | 'error' | 'cancelled'

export const isPending = (status: JobStatus) => status === 'queued' || status === 'processing'

export interface Usage {
  used: number
  limit: number | null
  totalTokens: number
  calls: number
  incomplete: number
}

export interface Job {
  _id: string
  repoUrl: string
  status: JobStatus
  stage?: string
  documentationId?: string
  errorCode?: string
  errorMessage?: string
  progress: number
  tokensUsed?: number
  durationMs?: number
  createdAt: string
  updatedAt: string
}

export interface JobSSEEvent {
  status: JobStatus
  progress: number
  stage?: string
  documentationId?: string
  errorCode?: string
  errorMessage?: string
}
