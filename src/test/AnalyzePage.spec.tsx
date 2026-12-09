import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { AnalyzePage } from '../pages/AnalyzePage'

describe('AnalyzePage', () => {
  it('muestra aviso visible informando que el código se enviará a Google Gemini API', () => {
    render(
      <MemoryRouter>
        <AnalyzePage />
      </MemoryRouter>,
    )

    expect(screen.getByText(/Google Gemini API/i)).toBeInTheDocument()
    expect(screen.getByText(/No envíes repositorios que contengan secretos/i)).toBeInTheDocument()
    const privacyLink = screen.getByRole('link', { name: /Ver Política de Privacidad/i })
    expect(privacyLink).toHaveAttribute('href', '/privacidad')
  })
})
