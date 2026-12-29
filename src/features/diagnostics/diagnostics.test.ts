import { beforeAll, describe, expect, it } from 'vitest'
import { normalizeEntry } from '../parser/normalize'
import { parseArchive } from '../parser/parse'
import { summarize } from '../parser/summary'
import { demoArchive } from '../demo/generate'
import type { HarDataset, NormalizedEntry } from '../../shared/types/har'
import { categories } from './types'
import { rules } from './rules'
import { diagnose } from './engine'
import { diagnosticsJson, diagnosticsMarkdown } from './exporter'

const good = normalizeEntry(
  {
    request: { url: 'https://test.example/app.js' },
    response: {
      status: 200,
      bodySize: 500,
      headers: [{ name: 'Cache-Control', value: 'public, max-age=3600' }],
    },
    timings: { wait: 10 },
  },
  '1',
  0,
)!
const dataset = (...entries: NormalizedEntry[]): HarDataset => ({
  id: 'dataset',
  name: 'file.har',
  createdAt: 0,
  entries,
  summary: summarize(entries),
})
function check(id: string, ...parts: Partial<NormalizedEntry>[]) {
  const entries = parts.map((p, i) => ({ ...good, id: String(i), ...p }))
  return rules.find((r) => r.id === id)!.evaluate(dataset(...entries))
}

describe('diagnostic thresholds and evidence', () => {
  it('detects slow TTFB above (not at) 600 ms', () => {
    const item = check(
      'high-ttfb',
      { phases: { ...good.phases, wait: 600 } },
      { phases: { ...good.phases, wait: 651 } },
    )
    expect(item?.entryIds).toEqual(['1'])
    expect(item?.impact.value).toBe(51)
  })
  it('detects text responses over 1 KB except when supported compression was used', () => {
    const text = { encodedSize: 2000 }
    expect(
      check(
        'missing-compression',
        text,
        { ...text, contentEncoding: 'br' },
        { ...text, contentEncoding: 'GZIP' },
        { ...text, contentEncoding: 'zstd' },
        { ...text, encodedSize: 1024 },
        { ...text, resourceCategory: 'image', mimeType: 'image/svg+xml' },
      )?.entryIds,
    ).toEqual(['0', '5'])
  })
  it('uses different JS/CSS and image budgets', () => {
    expect(
      check(
        'oversized',
        { transferSize: 260 * 1024 },
        { resourceCategory: 'image', transferSize: 300 * 1024 },
        { resourceCategory: 'image', transferSize: 300 * 1024 + 1 },
      )?.impact.value,
    ).toBe(10241)
  })
  it('checks static lifetimes, including conflicting no-cache directives', () => {
    const directives = [
      'no-cache, max-age=30',
      'no-store',
      'max-age=0',
      '',
      'immutable',
      'max-age=80',
      's-maxage=10',
    ]
    expect(
      check('static-caching', ...directives.map((cacheControl) => ({ cacheControl })))?.entryIds,
    ).toEqual(['0', '1', '2', '3', '6'])
  })
  it('compares GET and HEAD queries in canonical order, counting only repeats', () => {
    const url = good.url + '?a=y&b=3'
    expect(
      check(
        'duplicate',
        { url },
        { url: good.url + '?b=3&a=y' },
        { url, method: 'HEAD' },
        { url, method: 'POST' },
        { url: url + 'a' },
      )?.entryIds,
    ).toEqual(['1'])
  })
  it('flags HTTP errors and network failures, not redirects', () => {
    expect(
      check('errors', ...[302, 399, 400, 501, 0].map((status) => ({ status })))?.entryIds,
    ).toEqual(['2', '3', '4'])
  })
  it('respects explicit render-blocking evidence', () => {
    expect(
      check(
        'render-blocking',
        { isRenderBlocking: true },
        { isRenderBlocking: true, resourceCategory: 'xhr' },
        {},
      )?.entryIds,
    ).toEqual(['0'])
  })
  it('checks disjoint handshake cost and excessive HTTP/1.1', () => {
    const legacy = { protocol: 'http/1.1' }
    expect(check('overhead', legacy)).toBeNull()
    expect(check('overhead', ...Array.from({ length: 6 }, () => legacy))?.entryIds).toHaveLength(6)
    expect(
      check('overhead', { phases: { ...good.phases, dns: 100, ssl: 50, connect: 51 } })?.entryIds,
    ).toEqual(['0'])
  })
})

describe('score and reporting', () => {
  let slow: HarDataset
  beforeAll(async () => {
    slow = await parseArchive(demoArchive('slow'), 'slow')
  })
  it('scores empty and healthy inputs at 100', () => {
    expect(diagnose(dataset()).score).toBe(100)
    expect(diagnose(dataset(good)).score).toBe(100)
  })
  it('accounts for clamped penalties exactly and improves between releases', async () => {
    const a = diagnose(slow)
    const b = diagnose(await parseArchive(demoArchive('fast'), 'fast'))
    expect(a.findings).toHaveLength(8)
    expect(b.score - a.score).toBeGreaterThan(40)
    expect(b.score).toBeLessThanOrEqual(100)
    expect(a.score).toBeGreaterThanOrEqual(0)
    for (const key of categories) {
      const impact = a.findings
        .filter((f) => f.category === key)
        .reduce((n, f) => n + f.deduction, 0)
      expect(a.subscores[key]).toBe(100 - impact)
      expect(a.subscores[key]).toBeGreaterThanOrEqual(0)
    }
  })
  it('limits exports to reviewed fields, even with private data present', () => {
    const report = diagnose(slow)
    const json = diagnosticsJson(slow, report)
    const markdown = diagnosticsMarkdown(slow, report)
    for (const format of [json, markdown]) {
      expect(format).not.toMatch(
        /Cookie|Authorization|privateFields|demo-only|demo-session|session=|cart=sample|\?currency/i,
      )
      expect(format).toContain('https://api.orbit.example/v1/cart')
      expect(format).toContain('Slow server response')
    }
    expect(JSON.parse(json)).toMatchObject({ score: report.score })
    expect(markdown).toContain('Health score')
  })
  it('removes arbitrary query values, fragments and user info, not just recognized names', () => {
    const entry = normalizeEntry(
      { request: { url: 'https://test.example/bad?unknown=private#fragment' } },
      '1',
      0,
    )!
    const data = dataset(entry)
    expect(diagnosticsJson(data, diagnose(data))).not.toContain('unknown=private')
  })
})
