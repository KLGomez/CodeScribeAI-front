import { useEffect, useState } from 'react'

export function AnalysisProgress({ createdAt }: { createdAt: string }) {
  const start = Date.parse(createdAt)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!Number.isFinite(start)) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [start])

  const seconds = Math.max(0, Math.floor((now - start) / 1000))
  return (
    <>
      <progress
        className="mt-3 h-2 w-full accent-emerald-600"
        aria-label="Progreso del análisis"
      />
      {Number.isFinite(seconds) && (
        <p className="mt-1 text-xs tabular-nums text-slate-600 dark:text-slate-300">
          Tiempo desde la solicitud · {Math.floor(seconds / 60)} min {seconds % 60} s
        </p>
      )}
    </>
  )
}
