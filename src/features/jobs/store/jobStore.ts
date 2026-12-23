import { create } from 'zustand'
import { isPending, type Job, type JobSSEEvent } from '../../../types/job.types'

interface JobState {
  jobs: Record<string, Job>
  activeJobId: string | null
  setJob: (job: Job) => void
  updateJobFromSSE: (jobId: string, event: JobSSEEvent) => void
  setActiveJob: (jobId: string | null) => void
  dismiss: (id: string) => void
}

export const useJobStore = create<JobState>((set) => ({
  jobs: {},
  activeJobId: null,
  setJob: (job) => set((state) => ({ jobs: { ...state.jobs, [job._id]: job } })),
  updateJobFromSSE: (jobId, event) =>
    set((state) => {
      const current = state.jobs[jobId]
      if (current && !isPending(current.status)) return state
      if (current?.status === 'processing' && event.status === 'queued') return state
      return { jobs: { ...state.jobs, [jobId]: { ...current, _id: jobId, ...event } } }
    }),
  dismiss: (id) =>
    set((state) => {
      const jobs = { ...state.jobs }
      delete jobs[id]
      return { jobs, activeJobId: state.activeJobId === id ? null : state.activeJobId }
    }),
  setActiveJob: (jobId) => set({ activeJobId: jobId }),
}))
