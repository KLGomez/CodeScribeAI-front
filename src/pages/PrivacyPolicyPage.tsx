import { Link } from 'react-router-dom'

export function PrivacyPolicyPage() {
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8 sm:p-12 shadow-sm">
        <div className="mb-8 pb-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight">Política de Privacidad y Seguridad</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Última actualización: Diciembre 2026 · CodeScribe AI
            </p>
          </div>
          <Link
            to="/"
            className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline shrink-0"
          >
            ← Volver al inicio
          </Link>
        </div>

        <div className="space-y-8 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              1. Repositorios Públicos y Scopes Mínimos de GitHub
            </h2>
            <p>
              CodeScribe AI analiza exclusivamente <strong>repositorios públicos de GitHub</strong>. Al iniciar sesión con GitHub OAuth, solicitamos únicamente los alcances mínimos de identidad: <code>read:user</code> y <code>user:email</code>.
            </p>
            <p>
              <strong>No solicitamos ningún permiso sobre tus repositorios</strong> (ni lectura de repositorios privados, ni escritura, ni administración de organizaciones).
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              2. Procesamiento con Google Gemini API (Free Tier)
            </h2>
            <p>
              Para generar la documentación y los diagramas de arquitectura, una selección acotada del código fuente del repositorio público se envía a <strong>Google Gemini API (Free Tier)</strong>.
            </p>
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200 text-xs sm:text-sm">
              <strong>Advertencia importante:</strong> No envíes ni analices repositorios que contengan secretos, API keys, contraseñas, tokens o datos confidenciales. En el nivel gratuito (Free Tier) de Google Gemini API, Google puede usar el contenido enviado para mejorar sus productos según sus condiciones del servicio gratuitas.
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              3. Almacenamiento y Retención de Datos (MongoDB, Cola BullMQ y Navegador)
            </h2>
            <ul className="list-disc pl-5 space-y-2">
              <li>
                <strong>Base de datos (MongoDB):</strong> Guardamos tu perfil de GitHub, el token de acceso cifrado, las documentaciones y el historial de análisis. Este historial incluye la URL del repositorio, la revisión analizada y las métricas disponibles de las llamadas a IA. Si eliminas un documento, se libera su cupo y se conserva el registro de consumo.
              </li>
              <li>
                <strong>Cola de análisis (Redis / BullMQ):</strong> La cola está configurada para depurar los trabajos completados o fallidos después de 24 horas. La limpieza se activa al finalizar otros trabajos, por lo que puede demorarse si no hay actividad.
              </li>
              <li>
                <strong>Credenciales de Notion:</strong> Si la integración está habilitada y vinculas Notion, el token OAuth se cifra en reposo con <code>AES-256-GCM</code> antes de almacenarse en MongoDB y nunca se expone al navegador ni en logs.
              </li>
              <li>
                <strong>Almacenamiento local (<code>localStorage</code>):</strong> Guardamos el token JWT de sesión, datos básicos de perfil, estado de conexión de Notion, preferencia de tema (<code>claro/oscuro</code>) y si completaste el tour del modo demo.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              4. Modo Demo Estático
            </h2>
            <p>
              La vista de demostración (<code>/demo</code>) funciona con ejemplos curados estáticos en el navegador. No requiere autenticación, no envía código a la API de Google Gemini ni consume cuota de análisis.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              5. Integración Opcional con Notion
            </h2>
            <p>
              La exportación a Notion utiliza el flujo estándar de OAuth de Notion. Solo tenemos acceso a las páginas que tú compartas explícitamente durante la autorización. Puedes desconectar Notion en cualquier momento desde el Dashboard.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              6. Eliminación Definitiva en Cascada
            </h2>
            <p>
              Puedes eliminar documentaciones individuales o borrar tu cuenta completa en cualquier momento desde la sección <strong>Zona de Peligro</strong> en el Dashboard. La eliminación de cuenta borra en cascada e irreversiblemente tu usuario, trabajos, documentaciones y tokens de Notion en MongoDB, además de limpiar el almacenamiento local de tu sesión.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              7. Proyecto de Portfolio / Beta y Contacto
            </h2>
            <p>
              CodeScribe AI es un proyecto de portfolio / versión beta mantenido de forma independiente con fines educativos y de demostración técnica. Si tienes dudas sobre privacidad, seguridad o deseas reportar un problema, puedes contactarnos a través del repositorio oficial en{' '}
              <a
                href="https://github.com/KLGomez/CodeScribeAI-front/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-600 dark:text-emerald-400 underline underline-offset-2 font-medium"
              >
                GitHub Issues
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
