import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import { jobApi } from '../features/jobs/api/jobApi'
import { useJobSSE } from '../features/jobs/hooks/useJobSSE'
import { useJobStore } from '../features/jobs/store/jobStore'
import * as useSSEModule from '../hooks/useSSE'
import { SSEHttpError } from '../hooks/useSSE'

describe('useJobSSE', () => {
  beforeEach(() => {
    useJobStore.setState({
      jobs: {
        job123: {
          _id: 'job123',
          userId: 'u1',
          repoUrl: 'https://github.com/owner/repo',
          status: 'queued',
          progress: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      },
      activeJobId: 'job123',
    })
    vi.clearAllMocks()
  })

  it('actualiza el progreso y la etapa del trabajo con eventos SSE entrantes', () => {
    const mockClose = vi.fn()
    let capturedOnMessage: ((data: any) => void) | undefined

    vi.spyOn(useSSEModule, 'useSSE').mockImplementation((options: any) => {
      capturedOnMessage = options.onMessage
      return {
        close: mockClose,
      }
    })

    renderHook(() => useJobSSE('job123'))

    expect(capturedOnMessage).toBeDefined()
    capturedOnMessage!({
      status: 'processing',
      progress: 45,
      stage: 'generating_docs',
    })

    const updatedJob = useJobStore.getState().jobs.job123
    expect(updatedJob.progress).toBe(45)
    expect(updatedJob.stage).toBe('generating_docs')
    expect(mockClose).not.toHaveBeenCalled()
  })

  it('cierra la conexión cuando el evento SSE indica estado terminal done', () => {
    const mockClose = vi.fn()
    let capturedOnMessage: ((data: any) => void) | undefined

    vi.spyOn(useSSEModule, 'useSSE').mockImplementation((options: any) => {
      capturedOnMessage = options.onMessage
      return {
        close: mockClose,
      }
    })

    renderHook(() => useJobSSE('job123'))

    capturedOnMessage!({
      status: 'done',
      progress: 100,
      documentationId: 'doc999',
    })

    const updatedJob = useJobStore.getState().jobs.job123
    expect(updatedJob.status).toBe('done')
    expect(updatedJob.documentationId).toBe('doc999')
    expect(mockClose).toHaveBeenCalledTimes(1)
  })

  it('al recuperar la red sale del modo de consulta y vuelve a escuchar eventos', async () => {
    const get = vi.spyOn(jobApi, 'getById').mockRejectedValueOnce(new Error('offline'))
    const sse = vi.spyOn(useSSEModule, 'useSSE').mockReturnValue({ close: vi.fn() })
    const { result } = renderHook(() => useJobSSE('job123'))
    act(() => sse.mock.calls[0][0].onError?.(new Error('offline')))
    await waitFor(() => expect(result.current.unavailable).toBe(true))
    expect(sse.mock.calls.at(-1)?.[0].enabled).toBe(false)
    act(() => {
      window.dispatchEvent(new Event('online'))
    })
    expect(result.current.unavailable).toBe(false)
    expect(sse.mock.calls.at(-1)?.[0].enabled).toBe(true)
    expect(get.mock.calls[0][1]?.aborted).toBe(true)
  })

  it('conserva el progreso ante un corte y recupera el resultado por HTTP', async () => {
    const get = vi.spyOn(jobApi, 'getById').mockResolvedValueOnce({
      ...useJobStore.getState().jobs.job123,
      status: 'done',
      documentationId: 'doc-final',
      progress: 100,
    })
    const sse = vi.spyOn(useSSEModule, 'useSSE').mockReturnValue({ close: vi.fn() })
    const { result } = renderHook(() => useJobSSE('job123'))
    act(() => sse.mock.calls[0][0].onError?.())
    expect(useJobStore.getState().jobs.job123.status).toBe('queued')
    expect(result.current.notice).toMatch(/conexión en tiempo real/)
    await waitFor(() =>
      expect(useJobStore.getState().jobs.job123.documentationId).toBe('doc-final'),
    )
    expect(get).toHaveBeenCalledTimes(1)
  })

  it.each([
    [429, 'DAILY_CAP_REACHED', /límite diario/],
    [429, 'FREE_LIMIT_REACHED', /análisis gratuitos/],
    [503, 'SERVICE_PAUSED', /temporalmente pausado/],
  ] as const)(
    'muestra el aviso %s %s sin declarar un fallo del análisis',
    async (status, code, message) => {
      vi.spyOn(jobApi, 'getById').mockRejectedValueOnce(new Error('offline'))
      const sse = vi.spyOn(useSSEModule, 'useSSE').mockReturnValue({ close: vi.fn() })
      const { result } = renderHook(() => useJobSSE('job123'))
      act(() => sse.mock.calls[0][0].onError?.(new SSEHttpError('error', status, code, true)))
      await waitFor(() => expect(result.current.unavailable).toBe(true))
      expect(result.current.notice).toMatch(message)
      expect(useJobStore.getState().jobs.job123.status).toBe('queued')
      act(() => result.current.reconnect())
      expect(result.current.notice).toBe('')
      expect(sse.mock.calls.at(-1)?.[0].enabled).toBe(true)
    },
  )
})
