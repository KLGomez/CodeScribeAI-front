import { useNavigate, useSearchParams } from 'react-router-dom'
import { HeroSection } from '../components/landing/HeroSection'

const OAUTH_ERROR_MESSAGES: Record<string, string> = {
  access_denied: 'Cancelaste la autorización en GitHub. Puedes intentarlo nuevamente cuando quieras.',
  insecure_auth_rejected: 'Se rechazó una respuesta de autenticación insegura. Inicia sesión nuevamente.',
  auth_failed: 'No se pudo completar el inicio de sesión con GitHub. Por favor, intenta nuevamente.',
  oauth_failed: 'Error durante la autenticación con GitHub OAuth. Por favor, intenta nuevamente.',
  github_auth_failed: 'No fue posible verificar tu sesión con GitHub. Intenta nuevamente.',
}

function resolveOAuthErrorMessage(errorParam: string | null): string | null {
  if (!errorParam) return null
  return (
    OAUTH_ERROR_MESSAGES[errorParam] ||
    'No se pudo iniciar sesión con GitHub. Por favor, intenta nuevamente.'
  )
}

export function LandingPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()

  const authError = resolveOAuthErrorMessage(searchParams.get('error'))

  const handleDemoAccess = () => {
    navigate('/demo')
  }

  const handleDismissError = () => {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('error')
    setSearchParams(nextParams, { replace: true })
  }

  return (
    <HeroSection
      onDemoAccess={handleDemoAccess}
      loadingDemo={false}
      authError={authError}
      onDismissError={handleDismissError}
    />
  )
}
