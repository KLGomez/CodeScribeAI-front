import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import mermaid from 'mermaid'
import { MermaidViewer } from '../components/shared/MermaidViewer'

vi.mock('mermaid', () => ({
  default: {
    initialize: vi.fn(),
    render: vi.fn(),
  },
}))

describe('MermaidViewer (CS-053)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    })
  })

  it('inicializa mermaid con securityLevel strict y sanitiza SVG con DOMPurify eliminando scripts', async () => {
    vi.mocked(mermaid.render).mockResolvedValueOnce({
      svg: '<svg xmlns="http://www.w3.org/2000/svg"><g><text>Nodo Seguro</text></g><script>alert("xss")</script></svg>',
      diagramType: 'flowchart',
    } as any)

    const { container } = render(<MermaidViewer chart="flowchart TD; A-->B" />)

    await waitFor(() => {
      expect(container.querySelector('svg')).toBeInTheDocument()
    })

    expect(mermaid.initialize).toHaveBeenCalledWith(
      expect.objectContaining({
        securityLevel: 'strict',
        startOnLoad: false,
      }),
    )
    expect(container.innerHTML).toContain('Nodo Seguro')
    expect(container.querySelector('script')).not.toBeInTheDocument()
  })

  it('muestra el bloque de código fuente como fallback si mermaid.render falla', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.mocked(mermaid.render).mockRejectedValueOnce(new Error('Syntax error'))

    const { container } = render(<MermaidViewer chart="invalid mermaid" />)

    await waitFor(() => {
      expect(container.querySelector('pre')).toBeInTheDocument()
    })
    expect(container.textContent).toContain('invalid mermaid')
    warnSpy.mockRestore()
  })
})
