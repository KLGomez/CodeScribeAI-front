import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DashboardPage } from '../pages/DashboardPage'
import { docApi } from '../features/documentation/api/docApi'
import { useAuthStore } from '../features/auth/store/authStore'
import { useJobStore } from '../features/jobs/store/jobStore'
import { useServerWakeStore } from '../lib/serverWakeStore'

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
    useServerWakeStore.setState({ isWakingUp: false, wakeMessage: null })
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

  it('oculta NotionSettingsCard cuando VITE_NOTION_ENABLED es false (S-7)', async () => {
    vi.stubEnv('VITE_NOTION_ENABLED', 'false')
    vi.mocked(docApi.getAll).mockResolvedValueOnce([])

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText(/AccountSettingsCard/i)).toBeInTheDocument()
    })
    expect(screen.queryByText(/NotionSettingsCard/i)).not.toBeInTheDocument()
    vi.unstubAllEnvs()
  })

  it('muestra banner de arranque en frío y enlace a /demo ante DAILY_CAP_REACHED (S-2.2)', async () => {
    vi.mocked(docApi.getAll).mockResolvedValueOnce([])
    useServerWakeStore.setState({
      isWakingUp: true,
      wakeMessage: 'Despertando el servidor gratuito… puede demorar hasta 60 segundos',
    })
    useJobStore.setState({
      activeJobId: 'job-cap',
      jobs: {
        'job-cap': {
          _id: 'job-cap',
          userId: 'u1',
          repoUrl: 'https://github.com/facebook/react',
          status: 'error',
          progress: 0,
          errorCode: 'DAILY_CAP_REACHED',
          errorMessage: 'Se alcanzó el límite diario.',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      },
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )

    expect(
      screen.getByText(/Despertando el servidor gratuito… puede demorar hasta 60 segundos/i),
    ).toBeInTheDocument()
    const demoLink = screen.getByRole('link', { name: /Ver Demo Estático/i })
    expect(demoLink).toHaveAttribute('href', '/demo')
  })
})
