// @vitest-environment jsdom
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { useWorkspace } from '../../app/store/workspace'
import { Workspace } from '../../app/Workspace'
import { ImportStatus } from '../parser/Intake'
import { parseArchive } from '../parser/parse'
import { demoArchive } from '../demo/generate'

afterEach(() => {
  useWorkspace.setState(useWorkspace.getInitialState(), true)
  vi.restoreAllMocks()
})

it('exposes progress, cancellation and recoverable errors', () => {
  const cancel = vi.fn()
  const dismiss = vi.fn()
  const { rerender } = render(
    <ImportStatus
      error=""
      progress={{ stage: 'indexing', percent: 85 }}
      onCancel={cancel}
      onDismiss={dismiss}
    />,
  )
  expect(screen.getByRole('progressbar')).toHaveAttribute('value', '85')
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(cancel).toHaveBeenCalledOnce()
  rerender(
    <ImportStatus error="Invalid JSON" progress={null} onCancel={cancel} onDismiss={dismiss} />,
  )
  expect(screen.getByRole('alert')).toHaveTextContent('Invalid JSON')
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
  expect(dismiss).toHaveBeenCalledOnce()
})

it('updates KPIs with filters, handles empty states and sends request IDs to the timeline', async () => {
  const dataset = await parseArchive(demoArchive('slow'), 'Slow fixture')
  useWorkspace.getState().open(dataset)
  render(<Workspace dataset={dataset} tab="overview" onBrowse={() => {}} />)
  const expectMetrics = (requests: number, errors: number) =>
    waitFor(() => {
      const metrics = within(screen.getByRole('region', { name: 'Performance metrics' }))
      const value = (label: string) => metrics.getByText(label).nextElementSibling?.textContent
      expect(value('Total requests')).toBe(String(requests))
      expect(value('HTTP errors')).toBe(String(errors))
    })
  await expectMetrics(120, 2)
  fireEvent.click(screen.getByRole('button', { name: '4xx' }))
  await expectMetrics(1, 1)
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'missing-path' } })
  expect(await screen.findByRole('heading', { name: 'No matching requests' })).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Reset filters' }))
  await expectMetrics(120, 2)
  const target = screen.getAllByRole('button', { name: /hero.png/i })[0]!
  fireEvent.click(target)
  expect(useWorkspace.getState().selectedEntryId).toBe(
    dataset.entries.find((e) => e.pathname.includes('hero.png'))?.id,
  )
  expect(useWorkspace.getState().activeTab).toBe('waterfall')
})
