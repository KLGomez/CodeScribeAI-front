import { useEffect, useRef, useCallback } from 'react'
import { fetchEventSource } from '@microsoft/fetch-event-source'
import { COLD_START_MESSAGE, useServerWakeStore } from '../lib/serverWakeStore'

export interface SSEMessagePayload {
  status: string
  progress: number
  stage?: string
  documentationId?: string
  errorCode?: string
  errorMessage?: string
}

export class SSEHttpError extends Error {
  status?: number
  code?: string
  isFatal: boolean

  constructor(message: string, status?: number, code?: string, isFatal = false) {
    super(message)
    this.name = 'SSEHttpError'
    this.status = status
    this.code = code
    this.isFatal = isFatal
  }
}

interface UseSSEOptions<T = SSEMessagePayload> {
  url: string
  onMessage: (data: T) => void
  onError?: (err?: Error) => void
  enabled?: boolean
  inactivityTimeoutMs?: number
}

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
const DEFAULT_INACTIVITY_TIMEOUT_MS = 180_000
const NON_RETRYABLE_STATUSES = new Set([401, 403, 404, 429])

/**
 * Server-Sent Events hook with Authorization headers, exponential backoff,
 * inactivity timeout, non-retryable status handling and single onError delivery.
 */
export function useSSE<T = SSEMessagePayload>({
  url,
  onMessage,
  onError,
  enabled = true,
  inactivityTimeoutMs = DEFAULT_INACTIVITY_TIMEOUT_MS,
}: UseSSEOptions<T>) {
  const ctrlRef = useRef<AbortController | null>(null)
  const onMessageRef = useRef(onMessage)
  const onErrorRef = useRef(onError)
  const retryCountRef = useRef(0)

  useEffect(() => {
    onMessageRef.current = onMessage
    onErrorRef.current = onError
  }, [onMessage, onError])

  const getToken = () => {
    try {
      const stored = localStorage.getItem('codescribe-auth')
      return stored ? JSON.parse(stored)?.state?.token : null
    } catch {
      return null
    }
  }

  const close = useCallback(() => {
    if (ctrlRef.current) {
      ctrlRef.current.abort()
      ctrlRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!enabled || !url) return

    close()
    const ctrl = new AbortController()
    ctrlRef.current = ctrl
    retryCountRef.current = 0

    let errorReported = false
    let timedOut = false
    let inactivityTimer: ReturnType<typeof setTimeout> | null = null

    const clearInactivityTimer = () => {
      if (inactivityTimer !== null) {
        clearTimeout(inactivityTimer)
        inactivityTimer = null
      }
    }

    const reportErrorOnce = (err?: Error) => {
      if (errorReported || ctrl.signal.aborted) return
      errorReported = true
      clearInactivityTimer()
      if (useServerWakeStore.getState().isWakingUp) {
        useServerWakeStore.getState().setWakingUp(false)
      }
      onErrorRef.current?.(err)
    }

    const resetInactivityTimer = () => {
      clearInactivityTimer()
      if (inactivityTimeoutMs <= 0) return
      inactivityTimer = setTimeout(() => {
        if (ctrl.signal.aborted || errorReported) return
        timedOut = true
        const timeoutErr = new SSEHttpError(
          'Tiempo de espera agotado sin actividad del servidor.',
          undefined,
          'SSE_TIMEOUT',
          true,
        )
        reportErrorOnce(timeoutErr)
        ctrl.abort()
      }, inactivityTimeoutMs)
    }

    const token = getToken()
    const headers: Record<string, string> = {
      Accept: 'text/event-stream',
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }

    const fullUrl = `${BASE_URL}${url}`
    resetInactivityTimer()

    fetchEventSource(fullUrl, {
      method: 'GET',
      headers,
      signal: ctrl.signal,
      async onopen(response) {
        if (response.ok && response.headers.get('content-type')?.includes('text/event-stream')) {
          retryCountRef.current = 0
          if (useServerWakeStore.getState().isWakingUp) {
            useServerWakeStore.getState().setWakingUp(false)
          }
          resetInactivityTimer()
          return
        }

        let body: { code?: string; errorCode?: string; message?: string } | null = null
        try {
          if (typeof response.clone === 'function') {
            body = await response.clone().json()
          } else if (typeof response.json === 'function') {
            body = await response.json()
          }
        } catch {
          // Response body may not be JSON
        }

        const errorCode = body?.errorCode || body?.code
        const message = body?.message || `Server returned status: ${response.status}`
        const isFatal =
          NON_RETRYABLE_STATUSES.has(response.status) ||
          (response.status === 503 && errorCode === 'SERVICE_PAUSED')

        throw new SSEHttpError(message, response.status, errorCode, isFatal)
      },
      onmessage(event) {
        if (ctrl.signal.aborted) return
        resetInactivityTimer()
        try {
          const parsed = JSON.parse(event.data) as T
          onMessageRef.current(parsed)
        } catch {
          // ignore malformed frame
        }
      },
      onclose() {
        reportErrorOnce(new SSEHttpError('Se cerró la conexión antes de recibir el resultado.', undefined, 'SSE_CLOSED'))
      },
      onerror(err) {
        if (ctrl.signal.aborted || timedOut) {
          return
        }

        const sseErr = err instanceof SSEHttpError ? err : undefined
        if (sseErr?.isFatal || err?.message?.includes('Fatal SSE status')) {
          reportErrorOnce(err instanceof Error ? err : new Error(String(err)))
          throw err
        }

        retryCountRef.current += 1
        if (retryCountRef.current > 5) {
          const finalErr = err instanceof Error ? err : new Error(String(err))
          reportErrorOnce(finalErr)
          throw finalErr
        }

        if (
          !sseErr ||
          sseErr.status === 502 ||
          (sseErr.status === 503 && sseErr.code !== 'SERVICE_PAUSED')
        ) {
          useServerWakeStore.getState().setWakingUp(true, COLD_START_MESSAGE)
        }

        return Math.min(1000 * Math.pow(2, retryCountRef.current - 1), 10000)
      },
    }).catch((err) => {
      if (!ctrl.signal.aborted && !timedOut) {
        reportErrorOnce(err instanceof Error ? err : new Error(String(err)))
      }
    })

    return () => {
      clearInactivityTimer()
      ctrl.abort()
      ctrlRef.current = null
    }
  }, [url, enabled, close, inactivityTimeoutMs])

  return { close }
}
