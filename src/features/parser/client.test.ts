import { afterEach, expect, it, vi } from 'vitest'
import { startParse } from './client'

const terminate = vi.fn()
class TestWorker {
  static last: TestWorker
  constructor() {
    TestWorker.last = this
  }
  postMessage = vi.fn()
  terminate = terminate
  onmessage: ((event: { data: unknown }) => void) | null = null
}
afterEach(() => {
  vi.unstubAllGlobals()
  vi.clearAllMocks()
})

it('aborts in-flight work exactly once and disconnects message listeners', async () => {
  vi.stubGlobal('Worker', TestWorker)
  const job = startParse({ input: '{}', name: 'test', save: false }, vi.fn())
  job.cancel()
  job.cancel()
  await expect(job.result).rejects.toMatchObject({ name: 'AbortError' })
  expect(terminate).toHaveBeenCalledOnce()
  expect(TestWorker.last.onmessage).toBeNull()
})
it('terminates the worker when it reports a validation error', async () => {
  vi.stubGlobal('Worker', TestWorker)
  const job = startParse({ input: '{}', name: 'test', save: false }, vi.fn())
  TestWorker.last.onmessage?.({ data: { kind: 'error', message: 'Invalid JSON' } })
  await expect(job.result).rejects.toThrow('Invalid JSON')
  expect(terminate).toHaveBeenCalledOnce()
})
