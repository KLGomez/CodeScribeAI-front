import api from '../../../lib/axios'
import type { Job, JobSSEEvent, Usage } from '../../../types/job.types'

export const jobApi = {
  active: () => api.get<Job[]>('/jobs/active').then((r) => r.data),
  usage: () => api.get<Usage>('/users/me/usage').then((r) => r.data),
  cancel: (id: string) => api.post<JobSSEEvent>(`/jobs/${id}/cancel`).then((r) => r.data),
  getAll: () => api.get<Job[]>('/jobs').then((r) => r.data),
  getById: (id: string, signal?: AbortSignal) =>
    api.get<Job>(`/jobs/${id}`, { signal, timeout: 12000 }).then((r) => r.data),
}
