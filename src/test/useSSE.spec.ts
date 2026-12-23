import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useSSE, SSEHttpError } from '../hooks/useSSE'
import { fetchEventSource } from '@microsoft/fetch-event-source'
import { useServerWakeStore } from '../lib/serverWakeStore'

vi.mock('@microsoft/fetch-event-source', () => ({
  fetchEventSource: vi.fn().mockImplementation(() => Promise.resolve()),
}))

describe('useSSE', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    useServerWakeStore.setState({ isWakingUp: false, wakeMessage: null })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('notifica un cierre prematuro y respeta el cierre solicitado', () => {
    const onError = vi.fn()
    const { result } = renderHook(() =>
      useSSE({ url: '/jobs/a/stream', onMessage: vi.fn(), onError }),
    )
    const init = vi.mocked(fetchEventSource).mock.calls[0][1]
    init?.onclose?.()
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ code: 'SSE_CLOSED' }))
    const second = renderHook(() => useSSE({ url: '/jobs/b/stream', onMessage: vi.fn(), onError }))
    second.result.current.close()
    vi.mocked(fetchEventSource).mock.calls[1][1]?.onclose?.()
    expect(onError).toHaveBeenCalledTimes(1)
    result.current.close()
  })

  it('envía Authorization header y NO expone el token en la query string de la URL', () => {
    localStorage.setItem(
      'codescribe-auth',
      JSON.stringify({ state: { token: 'my_secret_user_jwt_token' } }),
    )

    const onMessage = vi.fn()
    const onError = vi.fn()

    renderHook(() =>
      useSSE({
        url: '/jobs/job-123/stream',
        onMessage,
        onError,
        enabled: true,
      }),
    )

    expect(fetchEventSource).toHaveBeenCalledTimes(1)
    const [callUrl, callInit] = vi.mocked(fetchEventSource).mock.calls[0]

    // Verify URL does not have ?token=
    expect(callUrl).not.toContain('?token=')
    expect(callUrl).toContain('/jobs/job-123/stream')

    // Verify Authorization Bearer header
    expect(callInit?.headers).toMatchObject({
      Accept: 'text/event-stream',
      Authorization: 'Bearer my_secret_user_jwt_token',
    })
  })

  it('no reintenta en HTTP 429 y dispara onError exactamente una sola vez', async () => {
    const onMessage = vi.fn()
    const onError = vi.fn()

    vi.mocked(fetchEventSource).mockImplementation(async (_url, init) => {
      const response = new Response(
        JSON.stringify({ errorCode: 'DAILY_CAP_REACHED', message: 'Daily cap reached' }),
        { status: 429, headers: { 'content-type': 'application/json' } },
      )
      try {
        await init?.onopen?.(response)
      } catch (err) {
        try {
          init?.onerror?.(err)
        } catch (rethrown) {
          return Promise.reject(rethrown)
        }
      }
    })

    renderHook(() =>
      useSSE({
        url: '/jobs/job-429/stream',
        onMessage,
        onError,
        enabled: true,
      }),
    )

    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(fetchEventSource).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledTimes(1)
    const errArg = onError.mock.calls[0][0]
    expect(errArg).toBeInstanceOf(SSEHttpError)
    expect(errArg.status).toBe(429)
    expect(errArg.code).toBe('DAILY_CAP_REACHED')
  })

  it('no reintenta en HTTP 401/403/404 y dispara onError una sola vez', async () => {
    for (const status of [401, 403, 404]) {
      vi.clearAllMocks()
      const onError = vi.fn()

      vi.mocked(fetchEventSource).mockImplementation(async (_url, init) => {
        const response = new Response(JSON.stringify({ message: `Error ${status}` }), {
          status,
          headers: { 'content-type': 'application/json' },
        })
        try {
          await init?.onopen?.(response)
        } catch (err) {
          try {
            init?.onerror?.(err)
          } catch (rethrown) {
            return Promise.reject(rethrown)
          }
        }
      })

      renderHook(() =>
        useSSE({
          url: `/jobs/job-${status}/stream`,
          onMessage: vi.fn(),
          onError,
          enabled: true,
        }),
      )

      await act(async () => {
        await Promise.resolve()
        await Promise.resolve()
      })

      expect(onError).toHaveBeenCalledTimes(1)
      expect(onError.mock.calls[0][0].status).toBe(status)
    }
  })

  it('dispara error SSE_TIMEOUT tras alcanzar el timeout de inactividad', () => {
    vi.useFakeTimers()
    const onError = vi.fn()
    vi.mocked(fetchEventSource).mockImplementation(() => new Promise(() => {}))

    renderHook(() =>
      useSSE({
        url: '/jobs/job-timeout/stream',
        onMessage: vi.fn(),
        onError,
        enabled: true,
        inactivityTimeoutMs: 5000,
      }),
    )

    act(() => {
      vi.advanceTimersByTime(5000)
    })

    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError.mock.calls[0][0]).toBeInstanceOf(SSEHttpError)
    expect(onError.mock.calls[0][0].code).toBe('SSE_TIMEOUT')
  })

  it('activa estado waking-up al reintentar SSE tras 502/503 sin SERVICE_PAUSED y lo limpia al abrir el stream (S-2.2)', async () => {
    vi.mocked(fetchEventSource).mockImplementation(async (_url, init) => {
      const badGateway = new Response(null, { status: 502 })
      try {
        await init?.onopen?.(badGateway)
      } catch (err) {
        init?.onerror?.(err)
      }
      expect(useServerWakeStore.getState().isWakingUp).toBe(true)

      const okStream = new Response('', {
        status: 200,
        headers: { 'content-type': 'text/event-stream' },
      })
      await init?.onopen?.(okStream)
    })

    renderHook(() =>
      useSSE({
        url: '/jobs/job-cold/stream',
        onMessage: vi.fn(),
        onError: vi.fn(),
        enabled: true,
      }),
    )

    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(useServerWakeStore.getState().isWakingUp).toBe(false)
  })
})
