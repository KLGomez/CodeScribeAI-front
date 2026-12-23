import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AnalysisProgress } from '../features/jobs/AnalysisProgress'

afterEach(() => {
  vi.useRealTimers()
})

it('recupera el tiempo desde la solicitud sin inventar porcentajes y detiene el reloj', () => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-01-01T00:00:59Z'))
  const { unmount } = render(<AnalysisProgress createdAt="2026-01-01T00:00:00Z" />)
  expect(screen.getByRole('progressbar')).not.toHaveAttribute('value')
  expect(screen.getByText(/0 min 59 s/)).toBeInTheDocument()
  act(() => vi.advanceTimersByTime(1000))
  expect(screen.getByText(/1 min 0 s/)).toBeInTheDocument()
  unmount()
  expect(vi.getTimerCount()).toBe(0)
})

it('mantiene el indicador sin reloj cuando falta la fecha', () => {
  render(<AnalysisProgress createdAt="" />)
  expect(screen.getByRole('progressbar')).toBeInTheDocument()
  expect(screen.queryByText(/Tiempo desde/)).not.toBeInTheDocument()
})
