import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AnalyzePage } from '../pages/AnalyzePage'
import { repoApi } from '../features/repository/api/repoApi'

vi.mock('../features/repository/api/repoApi', () => ({
  repoApi: {
    analyze: vi.fn(),
  },
}))

describe('AnalyzePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('muestra aviso visible informando que el código se enviará a Google Gemini API (Free Tier) y que Google puede usar el contenido (S-3)', () => {
    render(
      <MemoryRouter>
        <AnalyzePage />
      </MemoryRouter>,
    )

    expect(screen.getByText(/Google Gemini API \(Free Tier\)/i)).toBeInTheDocument()
    expect(
      screen.getByText(/Google puede usar el contenido para mejorar sus productos/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/No envíes repositorios que contengan secretos/i)).toBeInTheDocument()
    const privacyLink = screen.getByRole('link', { name: /Ver Política de Privacidad/i })
    expect(privacyLink).toHaveAttribute('href', '/privacidad')
  })

  it('muestra mensaje explícito cuando el repositorio es privado o no existe (REPO_NOT_FOUND) (S-3)', async () => {
    vi.mocked(repoApi.analyze).mockRejectedValueOnce({
      response: {
        status: 404,
        data: { errorCode: 'REPO_NOT_FOUND', message: 'Not found' },
      },
    })

    render(
      <MemoryRouter>
        <AnalyzePage />
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByPlaceholderText('https://github.com/facebook/react'), {
      target: { value: 'https://github.com/owner/private-repo' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Generar Documentación/i }))

    await waitFor(() => {
      expect(
        screen.getByText(/No encontrado o privado: CodeScribe analiza solo repositorios públicos/i),
      ).toBeInTheDocument()
    })
  })

  it('muestra enlace a /demo cuando recibe DAILY_CAP_REACHED (S-2)', async () => {
    vi.mocked(repoApi.analyze).mockRejectedValueOnce({
      response: {
        status: 429,
        data: { errorCode: 'DAILY_CAP_REACHED', message: 'Cuota diaria alcanzada' },
      },
    })

    render(
      <MemoryRouter>
        <AnalyzePage />
      </MemoryRouter>,
    )

    fireEvent.change(screen.getByPlaceholderText('https://github.com/facebook/react'), {
      target: { value: 'https://github.com/facebook/react' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Generar Documentación/i }))

    await waitFor(() => {
      expect(screen.getByText(/Cuota diaria alcanzada/i)).toBeInTheDocument()
    })
    expect(screen.getByRole('link', { name: /Explorar el demo estático/i })).toHaveAttribute(
      'href',
      '/demo',
    )
  })
})
