import { describe, it, expect, afterEach, vi } from 'vitest'
import { getGithubOAuthUrl, isNotionEnabled, parseGithubUrl } from '../lib/utils'

describe('utils (CS-053, S-7)', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  describe('getGithubOAuthUrl', () => {
    it('usa VITE_GITHUB_OAUTH_URL explícita si está definida', () => {
      vi.stubEnv('VITE_GITHUB_OAUTH_URL', 'https://auth.example.com/github')
      vi.stubEnv('VITE_API_URL', 'https://api.example.com/api')

      expect(getGithubOAuthUrl()).toBe('https://auth.example.com/github')
    })

    it('deriva /auth/github desde VITE_API_URL cuando VITE_GITHUB_OAUTH_URL está vacía', () => {
      vi.stubEnv('VITE_GITHUB_OAUTH_URL', '')
      vi.stubEnv('VITE_API_URL', 'https://api.example.com/api/')

      expect(getGithubOAuthUrl()).toBe('https://api.example.com/api/auth/github')
    })

    it('usa fallback localhost en desarrollo cuando no hay variables definidas', () => {
      vi.stubEnv('VITE_GITHUB_OAUTH_URL', '')
      vi.stubEnv('VITE_API_URL', '')

      expect(getGithubOAuthUrl()).toBe('http://localhost:3001/api/auth/github')
    })
  })

  describe('isNotionEnabled', () => {
    it('es false por defecto y ante valores distintos de "true"', () => {
      vi.stubEnv('VITE_NOTION_ENABLED', '')
      expect(isNotionEnabled()).toBe(false)

      vi.stubEnv('VITE_NOTION_ENABLED', 'false')
      expect(isNotionEnabled()).toBe(false)

      vi.stubEnv('VITE_NOTION_ENABLED', '1')
      expect(isNotionEnabled()).toBe(false)
    })

    it('es true únicamente cuando VITE_NOTION_ENABLED === "true"', () => {
      vi.stubEnv('VITE_NOTION_ENABLED', 'true')
      expect(isNotionEnabled()).toBe(true)
    })
  })

  describe('parseGithubUrl', () => {
    it('parsea owner y repo correctamente', () => {
      expect(parseGithubUrl('https://github.com/facebook/react.git')).toEqual({
        owner: 'facebook',
        repo: 'react',
      })
      expect(parseGithubUrl('https://gitlab.com/a/b')).toBeNull()
    })
  })
})
