import { useEffect, useState } from 'react'
import { jobApi } from '../api/jobApi'
import { isPending } from '../../../types/job.types'
import { SSEHttpError, useSSE } from '../../../hooks/useSSE'
import { useJobStore } from '../store/jobStore'
import type { JobSSEEvent } from '../../../types/job.types'

function mapSSEError(err?: Error): { errorCode: string; errorMessage: string } {
  const sseErr = err instanceof SSEHttpError ? err : undefined
  const status = sseErr?.status
  const code = sseErr?.code

  if (status === 429 || code === 'DAILY_CAP_REACHED' || code === 'FREE_LIMIT_REACHED') {
    if (code === 'DAILY_CAP_REACHED') {
      return {
        errorCode: 'DAILY_CAP_REACHED',
        errorMessage:
          'Se alcanzó el límite diario de análisis del servicio gratuito. Explora el demo interactivo o intenta nuevamente mañana.',
      }
    }
    return {
      errorCode: 'FREE_LIMIT_REACHED',
      errorMessage: 'Has alcanzado el límite de análisis gratuitos de tu cuenta.',
    }
  }

  if (status === 503 || code === 'SERVICE_PAUSED') {
    return {
      errorCode: 'SERVICE_PAUSED',
      errorMessage:
        'El servicio de análisis está temporalmente pausado por mantenimiento. Puedes explorar el demo interactivo mientras tanto.',
    }
  }

  if (status === 401) {
    return {
      errorCode: 'UNAUTHORIZED',
      errorMessage: 'Tu sesión expiró. Inicia sesión nuevamente con GitHub.',
    }
  }

  if (status === 403) {
    return {
      errorCode: 'FORBIDDEN',
      errorMessage: 'No tienes permisos para acceder a este análisis.',
    }
  }

  if (status === 404) {
    return {
      errorCode: 'NOT_FOUND',
      errorMessage: 'No se encontró el trabajo de análisis solicitado.',
    }
  }

  if (code === 'SSE_TIMEOUT') {
    return {
      errorCode: 'SSE_TIMEOUT',
      errorMessage: 'El análisis tardó demasiado sin recibir actualizaciones del servidor.',
    }
  }

  return {
    errorCode: 'AI_UNAVAILABLE',
    errorMessage: 'Se interrumpió la conexión en tiempo real con el servidor de análisis.',
  }
}

const POLL_MS = 5000

export function useJobSSE(jobId: string | null, pollOnly = false) {
  const update = useJobStore((state) => state.updateJobFromSSE)
  const [notice, setNotice] = useState('')
  const [unavailable, setUnavailable] = useState(false)
  const polling = !!notice || pollOnly

  const { close } = useSSE<JobSSEEvent>({
    url: `/jobs/${jobId}/stream`,
    enabled: !!jobId && !polling,
    inactivityTimeoutMs: 25000,
    onMessage: (data) => {
      if (!jobId) return
      update(jobId, data)
      if (!isPending(data.status)) close()
    },
    onError: (err) => {
      if (jobId) setNotice(mapSSEError(err).errorMessage)
    },
  })

  useEffect(() => {
    if (!jobId || !polling) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    async function check(id: string) {
      try {
        const job = await jobApi.getById(id, controller.signal)
        if (controller.signal.aborted) return
        setUnavailable(false)
        update(id, job)
        if (!isPending(job.status)) return
      } catch (error) {
        if (controller.signal.aborted) return
        setUnavailable(true)
        const status = (error as { response?: { status: number } }).response?.status
        if (status === 403 || status === 404) {
          setNotice('Ya no se puede consultar este análisis.')
          return
        }
      }
      timer = setTimeout(() => void check(id), POLL_MS)
    }
    const resume = () => {
      if (!pollOnly) {
        setNotice('')
        setUnavailable(false)
      }
    }
    window.addEventListener('online', resume)
    void check(jobId)
    return () => {
      window.removeEventListener('online', resume)
      controller.abort()
      clearTimeout(timer)
    }
  }, [jobId, polling, pollOnly, update])

  return {
    notice: jobId ? notice : '',
    unavailable: !!jobId && unavailable,
    reconnect: () => {
      setNotice('')
      setUnavailable(false)
    },
  }
}
