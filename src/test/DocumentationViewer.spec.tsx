import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { DocumentationViewer } from '../components/documentation/DocumentationViewer'

vi.mock('../components/shared/MermaidViewer', () => ({
  MermaidViewer: ({ chart }: { chart: string }) => <pre>{chart}</pre>,
}))

describe('DocumentationViewer feature flag Notion (S-7)', () => {
  const sampleDoc = {
    _id: 'doc-1',
    repoUrl: 'https://github.com/facebook/react',
    content: '# Demo\n\n## Sección 1\nContenido de prueba.',
    sections: ['Sección 1'],
    tokensUsed: 100,
    createdAt: new Date().toISOString(),
  }

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('oculta el botón Exportar a Notion cuando VITE_NOTION_ENABLED es false o no está definido', () => {
    vi.stubEnv('VITE_NOTION_ENABLED', 'false')

    render(
      <MemoryRouter>
        <DocumentationViewer doc={sampleDoc} />
      </MemoryRouter>,
    )

    expect(screen.queryByRole('button', { name: /Exportar a Notion/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Copiar Markdown/i })).toBeInTheDocument()
  })

  it('muestra el botón Exportar a Notion cuando VITE_NOTION_ENABLED === "true"', () => {
    vi.stubEnv('VITE_NOTION_ENABLED', 'true')

    render(
      <MemoryRouter>
        <DocumentationViewer doc={sampleDoc} />
      </MemoryRouter>,
    )

    expect(screen.getByRole('button', { name: /Exportar a Notion/i })).toBeInTheDocument()
  })
})
