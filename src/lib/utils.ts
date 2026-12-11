import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function parseGithubUrl(
  url: string,
): { owner: string; repo: string } | null {
  const match = url.match(/github\.com\/([\w.-]+)\/([\w.-]+)/)
  if (!match) return null
  return { owner: match[1], repo: match[2].replace(/\.git$/, '') }
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

/**
 * Deriva la URL de inicio de sesión OAuth con GitHub usando variables de entorno.
 */
export function getGithubOAuthUrl(): string {
  return (
    import.meta.env.VITE_GITHUB_OAUTH_URL ||
    (import.meta.env.VITE_API_URL
      ? import.meta.env.VITE_API_URL.replace(/\/$/, '') + '/auth/github'
      : 'http://localhost:3001/api/auth/github')
  )
}

/**
 * Indica si la integración con Notion está habilitada mediante feature flag (S-7).
 */
export function isNotionEnabled(): boolean {
  return import.meta.env.VITE_NOTION_ENABLED === 'true'
}
