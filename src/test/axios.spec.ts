import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import api from '../lib/axios'
import { COLD_START_MESSAGE, useServerWakeStore } from '../lib/serverWakeStore'

describe('axios cold-start retry (S-2.2)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useServerWakeStore.setState({ isWakingUp: false, wakeMessage: null })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('reintenta hasta 2 veces con backoff 3s y 6s ante 502/503 de arranque en frío y activa wakeMessage', async () => {
    const adapterSpy = vi
      .fn()
      .mockRejectedValueOnce({
        response: { status: 502, data: {} },
        config: { url: '/documentation', method: 'get' },
      })
      .mockRejectedValueOnce({
        response: { status: 503, data: {} },
        config: { url: '/documentation', method: 'get' },
      })
      .mockResolvedValueOnce({
        status: 200,
        data: { ok: true },
        headers: {},
        config: { url: '/documentation', method: 'get' },
      })

    api.defaults.adapter = adapterSpy

    const promise = api.get('/documentation')

    await vi.advanceTimersByTimeAsync(3000)
    expect(useServerWakeStore.getState().isWakingUp).toBe(true)
    expect(useServerWakeStore.getState().wakeMessage).toBe(COLD_START_MESSAGE)

    await vi.advanceTimersByTimeAsync(6000)
    const response = await promise

    expect(response.data).toEqual({ ok: true })
    expect(adapterSpy).toHaveBeenCalledTimes(3)
    expect(useServerWakeStore.getState().isWakingUp).toBe(false)
  })

  it('evita enviar dos veces un análisis cuando no se confirma el POST', async () => {
    const adapter = vi
      .fn()
      .mockRejectedValue({
        config: { url: '/repositories/analyze', method: 'post' },
        response: { status: 502 },
      })
    api.defaults.adapter = adapter
    await expect(api.post('/repositories/analyze')).rejects.toMatchObject({
      response: { status: 502 },
    })
    expect(adapter).toHaveBeenCalledTimes(1)
  })

  it('no reintenta cuando 503 tiene errorCode SERVICE_PAUSED', async () => {
    const adapterSpy = vi.fn().mockRejectedValueOnce({
      response: { status: 503, data: { errorCode: 'SERVICE_PAUSED' } },
      config: { url: '/jobs', method: 'post' },
    })

    api.defaults.adapter = adapterSpy

    await expect(api.post('/jobs', { repoUrl: 'https://github.com/a/b' })).rejects.toMatchObject({
      response: { status: 503, data: { errorCode: 'SERVICE_PAUSED' } },
    })
    expect(adapterSpy).toHaveBeenCalledTimes(1)
    expect(useServerWakeStore.getState().isWakingUp).toBe(false)
  })
})
