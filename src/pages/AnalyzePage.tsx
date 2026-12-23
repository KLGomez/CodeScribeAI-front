import { useEffect, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { jobApi } from '../features/jobs/api/jobApi'
import { repoApi } from '../features/repository/api/repoApi'
import { useJobStore } from '../features/jobs/store/jobStore'
import { parseGithubUrl } from '../lib/utils'
import { useServerWakeStore } from '../lib/serverWakeStore'
import { ThemeToggle } from '../components/shared/ThemeToggle'

export function AnalyzePage() {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState('')
  const navigate = useNavigate()
  const { setActiveJob, setJob } = useJobStore()
  const { isWakingUp, wakeMessage } = useServerWakeStore()

  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!loading) return
    const timer = setTimeout(() => setSlow(true), 4000)
    return () => clearTimeout(timer)
  }, [loading])

  const isValid = !!parseGithubUrl(url)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValid || loading) return
    setLoading(true)
    setError('')
    setErrorCode('')
    try {
      const { jobId, status } = await repoApi.analyze(url)
      if (status === 'done') {
        // La misma revisión ya tiene un documento. No presentarla como un trabajo nuevo.
        try {
          const cached = await jobApi.getById(jobId)
          setJob(cached)
          setActiveJob(jobId)
        } catch {
          // La lista de documentos se actualiza al volver al panel.
        } finally {
          navigate('/dashboard')
        }
        return
      }
      const now = new Date().toISOString()
      setJob({ _id: jobId, repoUrl: url, status, progress: 0, createdAt: now, updatedAt: now })
      setActiveJob(jobId)
      navigate('/dashboard')
    } catch (err: any) {
      const code = err?.response?.data?.errorCode || err?.response?.data?.code || ''
      const status = err?.response?.status
      setErrorCode(code)
      if (!status || status === 502 || (status === 503 && !code)) {
        setErrorCode('UNCONFIRMED')
        setError(
          'No pudimos confirmar si el análisis comenzó. Consulta tus trabajos antes de volver a enviarlo.',
        )
      } else if (status === 404 || code === 'REPO_NOT_FOUND') {
        setError('No encontrado o privado: CodeScribe analiza solo repositorios públicos.')
      } else {
        setError(
          err?.response?.data?.message ||
            'Error al iniciar el análisis. Verifica que el repositorio sea público.',
        )
      }
    } finally {
      setSlow(false)
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-50 flex items-center justify-center px-4 py-12 relative overflow-hidden selection:bg-emerald-500 selection:text-white transition-colors duration-200">
      {/* Botón superior derecho para tema */}
      <div className="absolute top-6 right-6 z-20">
        <ThemeToggle />
      </div>

      {/* Patrón SVG decorativo */}
      <div className="absolute inset-0 pointer-events-none -z-10">
        <svg
          className="absolute inset-0 h-full w-full stroke-slate-900/[0.03] dark:stroke-white/[0.03] [mask-image:radial-gradient(100%_100%_at_top_center,white,transparent)]"
          aria-hidden="true"
        >
          <defs>
            <pattern
              id="analyze-grid-pattern"
              width={32}
              height={32}
              patternUnits="userSpaceOnUse"
              x="50%"
              y={-1}
            >
              <path d="M.5 32V.5H32" fill="none" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" strokeWidth={0} fill="url(#analyze-grid-pattern)" />
        </svg>
      </div>

      <div className="w-full max-w-xl">
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white text-xs font-semibold mb-6 transition-colors bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-3 py-1.5 rounded-lg shadow-2xs"
        >
          <span>←</span>
          <span>Volver al dashboard</span>
        </Link>

        {/* Tarjeta del formulario de análisis */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 sm:p-10 shadow-sm transition-colors">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-lg">
              🔍
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-50 tracking-tight">
              Analizar Repositorio
            </h1>
          </div>

          <p className="text-slate-500 dark:text-slate-400 text-sm mb-8 leading-relaxed">
            Ingresa la URL de un repositorio público de GitHub para extraer automáticamente su
            arquitectura, componentes y documentación.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
                URL de GitHub
              </label>
              <div className="relative">
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://github.com/facebook/react"
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3.5 text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-600 text-sm font-medium focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                />
              </div>
              {url && !isValid && (
                <p className="text-rose-500 dark:text-rose-400 text-xs font-medium mt-1.5">
                  Por favor ingresa una URL válida: https://github.com/propietario/repositorio
                </p>
              )}
            </div>

            {(isWakingUp || slow) && (
              <div
                role="status"
                className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200 text-xs font-medium flex items-center gap-2.5"
              >
                <span className="w-3.5 h-3.5 border-2 border-sky-500 border-t-transparent rounded-full animate-spin shrink-0" />
                <span>
                  {wakeMessage ||
                    'Esperando la respuesta del servidor. El primer inicio puede demorar hasta un minuto.'}
                </span>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-300 text-xs font-medium space-y-2"
              >
                <p>{error}</p>
                {errorCode === 'UNCONFIRMED' && (
                  <Link to="/dashboard" className="font-semibold underline">
                    Consultar mis trabajos
                  </Link>
                )}
                {(errorCode === 'DAILY_CAP_REACHED' || errorCode === 'SERVICE_PAUSED') && (
                  <Link
                    to="/demo"
                    className="inline-flex items-center gap-1 underline underline-offset-2 font-semibold text-rose-900 dark:text-rose-200"
                  >
                    Explorar el demo estático (/demo) →
                  </Link>
                )}
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-xs leading-relaxed">
              <strong className="font-semibold">Aviso de procesamiento con IA:</strong> El código
              del repositorio público se enviará a{' '}
              <strong className="font-semibold">Google Gemini API (Free Tier)</strong> para generar
              la documentación, por lo que{' '}
              <strong className="font-semibold">
                Google puede usar el contenido para mejorar sus productos
              </strong>
              . No envíes repositorios que contengan secretos, claves o datos confidenciales.{' '}
              <Link
                to="/privacidad"
                className="underline underline-offset-2 font-semibold hover:text-amber-950 dark:hover:text-amber-100"
              >
                Ver Política de Privacidad
              </Link>
              .
            </div>

            <button
              type="submit"
              disabled={!isValid || loading}
              className="w-full bg-slate-900 hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 disabled:bg-slate-200 dark:disabled:bg-slate-800 disabled:text-slate-400 dark:disabled:text-slate-600 disabled:cursor-not-allowed text-white font-medium py-3.5 rounded-xl transition-all duration-200 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/15 dark:hover:shadow-emerald-900/30 active:translate-y-0 text-sm cursor-pointer"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Iniciando análisis con IA...</span>
                </span>
              ) : (
                'Generar Documentación →'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
