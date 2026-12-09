import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DashboardPage } from '../pages/DashboardPage'
import { docApi } from '../features/documentation/api/docApi'
import { useAuthStore } from '../features/auth/store/authStore'
import { useJobStore } from '../features/jobs/store/jobStore'

vi.mock('../features/documentation/api/docApi', () => ({
  docApi: {
    getAll: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('../features/jobs/hooks/useJobSSE', () => ({
  useJobSSE: vi.fn(),
}))

vi.mock('../components/integrations/NotionSettingsCard', () => ({
  NotionSettingsCard: () => <div>NotionSettingsCard</div>,
}))

vi.mock('../components/AccountSettingsCard', () => ({
  AccountSettingsCard: () => <div>AccountSettingsCard</div>,
}))

describe('DashboardPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({
      user: {
        id: 'u1',
        username: 'dev',
        plan: 'free',
        analysisCount: 0,
        isDemo: false,
      },
      token: 'jwt-token',
      isAuthenticated: true,
    })
    useJobStore.setState({ jobs: {}, activeJobId: null })
  })

  it('muestra estado de error con botón Reintentar cuando falla la carga (isError)', async () => {
    vi.mocked(docApi.getAll)
      .mockRejectedValueOnce(new Error('Network error'))
      .mockResolvedValueOnce([])

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument()
    })

    expect(screen.getByText(/No se pudieron cargar tus documentaciones/i)).toBeInTheDocument()
    expect(screen.queryByText(/Todavía no tienes documentaciones generadas/i)).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Reintentar/i }))

    await waitFor(() => {
      expect(docApi.getAll).toHaveBeenCalledTimes(2)
      expect(screen.getByText(/Todavía no tienes documentaciones generadas/i)).toBeInTheDocument()
    })
  })
})
