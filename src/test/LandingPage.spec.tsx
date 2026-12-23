import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import { LandingPage } from '../pages/LandingPage'
import { useAuthStore } from '../features/auth/store/authStore'

describe('LandingPage', () => {
  beforeEach(() => {
    localStorage.clear()
    useAuthStore.setState({
      user: null,
      token: null,
      isAuthenticated: false,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('muestra enlace visible a /privacidad y aclara análisis de repositorios públicos', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
        </Routes>
      </MemoryRouter>,
    )

    const privacyLink = screen.getByRole('link', { name: /Política de Privacidad/i })
    expect(privacyLink).toHaveAttribute('href', '/privacidad')
    expect(screen.getByText(/perfil y a tus direcciones de correo electrónico/i)).toBeInTheDocument()
    expect(screen.getAllByText(/repositorios públicos de GitHub/i).length).toBeGreaterThan(0)
  })

  it('lee ?error= de la URL y muestra una alerta clara de OAuth', () => {
    render(
      <MemoryRouter initialEntries={['/?error=access_denied']}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
        </Routes>
      </MemoryRouter>,
    )

    const alert = screen.getByRole('alert')
    expect(alert).toHaveTextContent(/Cancelaste la autorización en GitHub/i)

    fireEvent.click(screen.getByRole('button', { name: /Cerrar aviso de error/i }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('navega a /demo sin inyectar un token falso en authStore', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/demo" element={<div>Vista Demo Curada</div>} />
        </Routes>
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: /Modo Demo/i }))

    expect(screen.getByText('Vista Demo Curada')).toBeInTheDocument()
    const authState = useAuthStore.getState()
    expect(authState.token).toBeNull()
    expect(authState.user).toBeNull()
    expect(authState.isAuthenticated).toBe(false)
  })

  it('dispara un fetch silencioso fire-and-forget a /health al montar para despertar Render Free (S-2.1)', () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('cold start offline'))

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringMatching(/\/health$/),
      expect.objectContaining({ method: 'GET' }),
    )
  })
})
