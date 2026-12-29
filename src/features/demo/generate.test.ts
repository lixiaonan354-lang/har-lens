import { expect, it } from 'vitest'
import { parseArchive } from '../parser/parse'
import { demoArchive } from './generate'
import { demos } from './presets'

it.each(demos)(
  'builds a deterministic, parseable $name',
  async (d) => {
    const value = demoArchive(d.id)
    expect(demoArchive(d.id) === value).toBe(true)
    const dataset = await parseArchive(value, d.name)
    expect(dataset.entries).toHaveLength(d.count)
    expect(dataset.summary).toMatchObject({ skippedCount: 0, invalidTimes: 0, entryCount: d.count })
    expect(dataset.entries.every((e) => e.phases.total === e.durationMs && e.durationMs > 0)).toBe(
      true,
    )
    expect(
      dataset.entries.every(
        (e, i) => i === 0 || e.startTimeMs >= (dataset.entries[i - 1]?.startTimeMs ?? 0),
      ),
    ).toBe(true)
  },
  20000,
)

it('optimizes bytes and load span while leaving a measurable review API regression', async () => {
  const a = await parseArchive(demoArchive('slow'), 'v1')
  const b = await parseArchive(demoArchive('fast'), 'v2')
  expect(a.summary.protectedCount).toBe(6)
  expect(a.entries.some((e) => e.isRenderBlocking)).toBe(true)
  expect(b.summary.totalTransferBytes).toBeLessThan(a.summary.totalTransferBytes / 2)
  expect(b.summary.totalDurationMs).toBeLessThan(a.summary.totalDurationMs / 2)
  const [oldWait, newWait] = [a, b].map(
    (d) => d.entries.find((e) => e.pathname.endsWith('/reviews'))!.phases.wait,
  )
  expect(oldWait).toBe(142)
  expect(newWait).toBe(326)
})
