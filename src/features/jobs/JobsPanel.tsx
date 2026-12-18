import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { isPending, type Job } from '../../types/job.types'
import type { User } from '../../types/user.types'
import { jobApi } from './api/jobApi'
import { useJobStore } from './store/jobStore'
import { useJobSSE } from './hooks/useJobSSE'

const stages: Record<string, string> = {
  conectando: 'Conectando con GitHub',
  leyendo_repositorio: 'Leyendo el repositorio',
  generando_documentacion: 'Generando documentación',
  guardando: 'Guardando documentación',
}
const button =
  'rounded-lg border border-current px-3 py-1.5 text-xs font-semibold hover:underline disabled:opacity-50'

export function UsageSummary({ user }: { user: User | null }) {
  const { data, isError, refetch } = useQuery({
    queryKey: ['usage', user?.id],
    queryFn: jobApi.usage,
    staleTime: 0,
    enabled: !!user,
    refetchInterval: 60000,
  })
  if (!data)
    return isError ? (
      <p className="text-sm">
        No pudimos consultar tu cupo.{' '}
        <button className="underline" onClick={() => void refetch()}>
          Actualizar cupo
        </button>
      </p>
    ) : (
      <p className="text-sm text-slate-500">Consultando tu cupo…</p>
    )
  const left = data.limit == null ? null : Math.max(0, data.limit - data.used)
  return (
    <section
      aria-label="Cupo y consumo"
      className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {user?.isDemo ? 'Modo demo' : user?.plan === 'pro' ? 'Plan Pro' : 'Plan Free'} ·
            Documentos y análisis en curso
          </p>
          <p className="mt-1 font-semibold">
            {left == null ? 'Sin límite de cuenta' : `${left} de ${data.limit} cupos disponibles`}
          </p>
          {data.limit != null && (
            <progress
              aria-label="Cupos usados"
              className="mt-2 h-2 w-full accent-emerald-600"
              value={data.used}
              max={data.limit || 1}
            />
          )}
          {left === 0 && (
            <p className="mt-1 text-xs">
              Elimina un documento o cancela un análisis en cola para liberar un cupo.
            </p>
          )}
        </div>
        <div className="sm:border-l sm:border-slate-200 sm:pl-6 dark:sm:border-slate-700">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Consumo acumulado de IA
          </p>
          <p className="mt-1 font-semibold tabular-nums">
            {data.totalTokens.toLocaleString('es-AR')} tokens · {data.calls}{' '}
            {data.calls === 1 ? 'llamada' : 'llamadas'}
          </p>
          {data.incomplete > 0 && (
            <p className="mt-1 text-xs">
              Total parcial. Faltan datos de {data.incomplete} análisis.
            </p>
          )}
        </div>
      </div>
      {isError && (
        <button className="mt-2 text-xs underline" onClick={() => void refetch()}>
          Datos sin actualizar. Volver a consultar
        </button>
      )}
    </section>
  )
}

function JobCard({ job, pollOnly }: { job: Job; pollOnly: boolean }) {
  const client = useQueryClient()
  const { dismiss, updateJobFromSSE } = useJobStore()
  const pending = isPending(job.status)
  const tracking = useJobSSE(pending ? job._id : null, pollOnly)
  const cancel = useMutation({
    mutationFn: () => jobApi.cancel(job._id),
    onSuccess: (result) => updateJobFromSSE(job._id, result),
    onError: async () => {
      try {
        const fresh = await jobApi.getById(job._id)
        updateJobFromSSE(job._id, fresh)
      } catch {
        /* El seguimiento sigue activo hasta recibir un estado confirmado. */
      }
    },
  })

  useEffect(() => {
    if (pending) return
    void client.invalidateQueries({ queryKey: ['usage'] })
    if (job.status === 'done') void client.invalidateQueries({ queryKey: ['documentation'] })
  }, [client, pending, job.status])

  const title = {
    queued: 'Análisis en cola',
    processing: stages[job.stage ?? ''] ?? 'Analizando el repositorio',
    done: 'Documentación disponible',
    cancelled: 'Análisis cancelado',
    error: job.errorMessage || 'No se pudo completar el análisis',
  }[job.status]
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {job.repoUrl?.replace('https://github.com/', '')}
          </p>
          <p
            role="status"
            className={`mt-1 text-sm font-semibold ${job.status === 'error' ? 'text-rose-600 dark:text-rose-400' : ''}`}
          >
            {title}
            {job.status === 'processing' && ` · ${job.progress}%`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {job.status === 'queued' && (
            <button className={button} disabled={cancel.isPending} onClick={() => cancel.mutate()}>
              {cancel.isPending ? 'Cancelando…' : 'Cancelar análisis'}
            </button>
          )}
          {job.status === 'done' && job.documentationId && (
            <Link
              className="text-sm font-semibold text-emerald-700 dark:text-emerald-400"
              to={`/documentation/${job.documentationId}`}
            >
              Ver documentación →
            </Link>
          )}
          {job.status === 'error' &&
            ['DAILY_CAP_REACHED', 'SERVICE_PAUSED'].includes(job.errorCode ?? '') && (
              <Link className={button} to="/demo">
                Ver Demo Estático →
              </Link>
            )}
          {!pending && (
            <button
              className="px-2 text-lg"
              aria-label="Cerrar aviso"
              onClick={() => dismiss(job._id)}
            >
              ×
            </button>
          )}
        </div>
      </div>
      {job.status === 'processing' && (
        <progress
          className="mt-3 h-2 w-full accent-emerald-600"
          aria-label="Progreso del análisis"
          value={job.progress}
          max={100}
        />
      )}
      {cancel.isError && pending && (
        <p className="mt-2 text-xs" role="alert">
          {job.status === 'queued'
            ? 'No pudimos confirmar la cancelación. Vuelve a intentarlo.'
            : 'El análisis ya empezó y no se puede cancelar.'}
        </p>
      )}
      {pending && (tracking?.notice || tracking?.unavailable) && (
        <div className="mt-3 text-xs text-amber-800 dark:text-amber-200">
          {tracking.notice}{' '}
          {tracking.unavailable
            ? 'Se muestra el último progreso confirmado.'
            : 'Consultando el estado cada 5 segundos.'}
          {!pollOnly && (
            <button className="ml-2 underline" onClick={tracking.reconnect}>
              Reconectar
            </button>
          )}
        </div>
      )}
    </article>
  )
}

export function JobsPanel({ userId }: { userId?: string }) {
  const { jobs, activeJobId, updateJobFromSSE } = useJobStore()
  const { data, isError, refetch } = useQuery({
    queryKey: ['active-jobs', userId],
    queryFn: jobApi.active,
    enabled: !!userId,
    staleTime: 0,
    gcTime: 0,
    refetchOnReconnect: true,
  })
  useEffect(() => {
    for (const job of data ?? []) {
      const current = useJobStore.getState().jobs[job._id]
      if (!current || (isPending(current.status) && job.progress > current.progress))
        updateJobFromSSE(job._id, job)
    }
  }, [data, updateJobFromSSE])
  const visible = Object.values(jobs).sort(
    (a, b) =>
      Number(isPending(b.status)) - Number(isPending(a.status)) ||
      Number(b._id === activeJobId) - Number(a._id === activeJobId),
  )
  return (
    <>
      {isError && (
        <p className="text-sm">
          No pudimos recuperar los trabajos en curso.{' '}
          <button className="underline" onClick={() => void refetch()}>
            Volver a consultar
          </button>
        </p>
      )}
      {visible.map((job, index) => (
        <JobCard key={job._id} job={job} pollOnly={index >= 3} />
      ))}
    </>
  )
}
