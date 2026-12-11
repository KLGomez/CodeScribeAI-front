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

/**
 * Subscribes to the SSE stream for a specific job with typed stages and progress.
 * Automatically closes when the job reaches a terminal state (done | error).
 */
export function useJobSSE(jobId: string | null) {
  const { updateJobFromSSE } = useJobStore()

  const { close } = useSSE<JobSSEEvent>({
    url: `/jobs/${jobId}/stream`,
    enabled: !!jobId,
    onMessage: (data) => {
      if (!jobId) return
      updateJobFromSSE(jobId, data)
      if (data.status === 'done' || data.status === 'error') {
        close()
      }
    },
    onError: (err) => {
      if (jobId) {
        const mapped = mapSSEError(err)
        updateJobFromSSE(jobId, {
          status: 'error',
          progress: 0,
          errorCode: mapped.errorCode,
          errorMessage: mapped.errorMessage,
        })
      }
    },
  })
}
