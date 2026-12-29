import { it, expect } from 'vitest'
import { demoArchive } from '../demo/generate'
import { parseArchive } from '../parser/parse'
import { compareDatasets, buildRows, classify, defaults, delta } from './diffEngine'
import { diffMarkdown } from './report'

it('requires both the relative and absolute threshold on a single metric', () => {
  const same = delta(1, 1)
  expect(classify(delta(100, 124), same, defaults)).toBe('unchanged')
  expect(classify(delta(1000, 1149), same, defaults)).toBe('unchanged')
  expect(classify(delta(1000, 1150), same, defaults)).toBe('regressed')
  expect(classify(same, delta(20480, 10240), defaults)).toBe('improved')
  expect(classify(delta(100, 50), delta(0, 10240), defaults)).toBe('regressed')
  expect(classify(delta(0, 24), same, defaults)).toBe('unchanged')
  expect(classify(delta(0, 24), same, { ...defaults, ms: 20 })).toBe('regressed')
  expect(classify(same, same, { relative: 0, ms: 0, bytes: 0 })).toBe('unchanged')
})

it('labels isolated regressions even during an overall win and exports a safe PR table', async () => {
  const a = await parseArchive(demoArchive('slow'), 'v1')
  const b = await parseArchive(demoArchive('fast'), 'v2')
  const comparison = compareDatasets(a, b)
  const { buckets, rows } = buildRows(comparison, a, b, defaults)
  expect(comparison.metrics.requests.value).toBe(-25)
  expect(comparison.metrics.transfer.percent).toBeLessThan(-70)
  expect(comparison.metrics.health.value).toBe(64)
  expect(buckets.regressed).toHaveLength(1)
  const regression = buckets.regressed[0]!
  expect(regression.before?.pathname).toBe('/v1/products/204/reviews')
  expect(regression.time.value).toBe(172)
  expect(regression.hint).toBe('TTFB +184 ms — check backend queries and cache misses.')
  expect(rows.filter((r) => r.hint)).toHaveLength(1)
  expect(regression.phases).toEqual({
    ttfbDelta: 184,
    blockedDelta: -12,
    dnsDelta: 0,
    tcpDelta: 0,
    tlsDelta: 0,
    downloadDelta: 0,
    sendDelta: 0,
    otherDelta: 0,
  })
  expect(rows.filter((row) => row.after)).toHaveLength(95)
  expect(rows.filter((row) => row.before)).toHaveLength(120)
  expect(buckets.added).toHaveLength(1)
  expect(buckets.removed).toHaveLength(26)
  expect(rows.find((r) => r.before?.pathname.includes('main.'))?.confidence).toBe('normalized')
  const text = diffMarkdown(comparison, rows, defaults, false)
  expect(text).toMatch(/reviews.*regressed.*\+184 ms/)
  expect(text).toContain(regression.hint)
  expect(text).not.toMatch(/demo-session|secret|session=|Authorization|Cookie|privateFields/i)
})

it('prioritizes material size-only regressions and ignores incidental increases', async () => {
  const a = await parseArchive(demoArchive('fast'), 'a')
  const b = await parseArchive(demoArchive('fast'), 'b')
  const target = b.entries[0]!
  target.durationMs += 1
  target.phases.wait += 1
  target.transferSize += 20480
  const comparison = compareDatasets(a, b)
  const { buckets, rows } = buildRows(comparison, a, b, defaults)
  expect(buckets.regressed[0]?.hint).toMatch(/Transfer grew by 20 KB/)
  expect(buckets.unchanged.every((r) => r.hint === null)).toBe(true)
  const report = diffMarkdown(comparison, rows, defaults, false)
  expect(report).toContain('Transfer grew by 20 KB')
  expect(
    buildRows(comparison, a, b, { ...defaults, bytes: 40960 }).rows.every((r) => !r.hint),
  ).toBe(true)
})
