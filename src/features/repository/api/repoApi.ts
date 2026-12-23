import type { JobStatus } from '../../../types/job.types'
import api from '../../../lib/axios'

export const repoApi = {
  analyze: (repoUrl: string) =>
    api
      .post<{ jobId: string; status: JobStatus }>('/repositories/analyze', { repoUrl })
      .then((r) => r.data),
}
