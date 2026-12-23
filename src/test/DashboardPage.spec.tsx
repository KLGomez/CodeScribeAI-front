import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { DashboardPage } from '../pages/DashboardPage'
import { jobApi } from '../features/jobs/api/jobApi'
import { docApi } from '../features/documentation/api/docApi'
import { useAuthStore } from '../features/auth/store/authStore'
import { useJobStore } from '../features/jobs/store/jobStore'
import { useServerWakeStore } from '../lib/serverWakeStore'

vi.mock('../features/jobs/api/jobApi', () => ({
  jobApi: { active: vi.fn(), usage: vi.fn(), cancel: vi.fn(), getById: vi.fn() },
}))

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
    vi.mocked(jobApi.active).mockResolvedValue([])
    vi.mocked(jobApi.usage).mockResolvedValue({
      used: 1,
      limit: 5,
      totalTokens: 125,
      calls: 2,
      incomplete: 0,
    })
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

  it('recupera trabajos al recargar y actualiza el cupo al cancelar', async () => {
    const job = {
      _id: 'queued',
      status: 'queued' as const,
      repoUrl: 'https://github.com/team/project',
      progress: 0,
      createdAt: '',
      updatedAt: '',
    }
    vi.mocked(jobApi.active).mockResolvedValueOnce([job])
    vi.mocked(docApi.getAll).mockResolvedValue([])
    vi.mocked(jobApi.cancel).mockResolvedValueOnce({ status: 'cancelled', progress: 0 })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByText('team/project')).toBeInTheDocument()
    expect(await screen.findByText('4 de 5 cupos disponibles')).toBeInTheDocument()
    expect(screen.getByText(/125 tokens/)).toBeInTheDocument()
    vi.mocked(jobApi.usage).mockResolvedValue({
      used: 0,
      limit: 5,
      totalTokens: 125,
      calls: 2,
      incomplete: 0,
    })
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar análisis' }))
    expect(await screen.findByText('Análisis cancelado')).toBeInTheDocument()
    expect(await screen.findByText('5 de 5 cupos disponibles')).toBeInTheDocument()
    expect(jobApi.cancel).toHaveBeenCalledWith('queued')
    useJobStore.getState().updateJobFromSSE('queued', { status: 'processing', progress: 10 })
    expect(useJobStore.getState().jobs.queued.status).toBe('cancelled')
  })

  it('si ya empezó al cancelar muestra el estado actual y retira el botón', async () => {
    const job = {
      _id: 'race',
      status: 'queued' as const,
      repoUrl: 'https://github.com/team/app',
      progress: 0,
      createdAt: '',
      updatedAt: '',
    }
    vi.mocked(jobApi.active).mockResolvedValueOnce([job])
    vi.mocked(docApi.getAll).mockResolvedValue([])
    vi.mocked(jobApi.cancel).mockRejectedValueOnce({ response: { status: 409 } })
    vi.mocked(jobApi.getById).mockResolvedValueOnce({
      ...job,
      status: 'processing',
      stage: 'analizando_y_generando',
      progress: 40,
    })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar análisis' }))
    expect(await screen.findByText(/ya empezó/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancelar análisis' })).not.toBeInTheDocument()
    expect(screen.getByText(/Analizando el repositorio y generando la documentación/)).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Progreso del análisis' })).not.toHaveAttribute('value')
    expect(screen.queryByText(/40%/)).not.toBeInTheDocument()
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
    expect(
      screen.queryByText(/Todavía no tienes documentaciones generadas/i),
    ).not.toBeInTheDocument()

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
