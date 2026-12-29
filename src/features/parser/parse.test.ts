import { describe, expect, it } from 'vitest'
import { phaseKeys } from '../../shared/types/har'
import { parseArchive, type ParseStage } from './parse'
import { normalizeTimings } from './timing'
import { normalizeEntry } from './normalize'
import { displayedFields, protectFields, safeUrl } from './privacyShield'

const row = {
  startedDateTime: '2026-01-01T00:00:00.100Z',
  request: { url: 'https://shop.example/main.js', method: 'GET' },
  response: {
    httpVersion: 'HTTP/2.0',
    status: 200,
    headersSize: 10,
    bodySize: 100,
    content: { mimeType: 'application/javascript', size: 200, text: 'body-to-drop' },
  },
  timings: { blocked: 2, dns: 10, connect: 30, ssl: 20, wait: 50, send: 1, receive: 7 },
  time: 100,
}

describe('HAR timing', () => {
  it('accounts for TLS inside Chrome connect and keeps upload separate', () => {
    const phases = normalizeTimings(row.timings, row.time)
    expect(phases).toEqual({
      blocked: 2,
      dns: 10,
      connect: 10,
      ssl: 20,
      send: 1,
      wait: 50,
      receive: 7,
      other: 0,
      total: 100,
    })
  })
  it('also handles explicitly disjoint TCP and TLS durations', () => {
    expect(normalizeTimings({ ...row.timings, connect: 10 }, 100)).toEqual(
      normalizeTimings(row.timings, 100),
    )
  })
  it('tolerates unavailable fields without inflating server wait', () => {
    const p = normalizeTimings(
      { send: -1, connect: -1, dns: undefined, ssl: -1, receive: 2.25, blocked: -1 },
      10,
    )
    expect(p.wait).toBe(0)
    expect(p.other).toBe(7.75)
    expect(phaseKeys.reduce((sum, key) => sum + p[key], 0)).toBe(p.total)
    expect(normalizeTimings({ wait: 22 }, -1).total).toBe(22)
  })
})

describe('shield', () => {
  it('protects header and query names case-insensitively and keeps their order', () => {
    const pairs = (keys: string[]) => keys.map((name) => ({ name, value: 'fictional-value' }))
    const requestHeaders = pairs([
      'Authorization',
      'Proxy-Authorization',
      'COOKIE',
      'X-API-KEY',
      'X-Auth-Token',
    ])
    const responseHeaders = pairs(['Set-Cookie'])
    const queryString = pairs([
      'token',
      'Access_Token',
      'api_key',
      'KEY',
      'secret',
      'password',
      'auth',
      'Session',
      'key',
    ])
    const url =
      'https://shop.example/?' + new URLSearchParams(queryString.map((p) => [p.name, p.value]))
    const { visible, count } = protectFields({ url, requestHeaders, responseHeaders, queryString })
    expect(count).toBe(15)
    expect(JSON.stringify(visible)).not.toContain('fictional-value')
    expect(visible.queryString.map((p) => p.name)).toEqual(queryString.map((p) => p.name))
    expect(visible.requestHeaders.every((h) => h.redacted)).toBe(true)
  })
  it('keeps original fields out of default display and strips URL credentials and fragments', () => {
    const url = 'https://user:pass@shop.example/x?id=1&%74oken=hidden#access_token=never'
    expect(safeUrl(url)).toBe('https://shop.example/x?id=1&token=%5Bredacted%5D')
    const e = normalizeEntry({ ...row, request: { url } }, '1', 0)!
    expect(displayedFields(e, true).url).not.toContain('hidden')
    expect(displayedFields(e, false).url).toContain('hidden')
    expect(displayedFields(e, false).url).not.toContain('pass')
    expect(safeUrl('data:text/html,private')).not.toContain('private')
    expect(safeUrl('not a url')).toBe('[invalid URL]')
  })
  it('masks nested URLs and redirect headers without mutating the source', () => {
    const responseHeaders = [{ name: 'Location', value: '/?secret=private' }]
    const protectedFields = protectFields({
      url: 'https://test.example',
      queryString: [],
      requestHeaders: [],
      responseHeaders,
    })
    expect(protectedFields.visible.responseHeaders[0]?.redacted).toBe(true)
    expect(responseHeaders[0]?.value).toContain('private')
    expect(
      safeUrl('https://a.example?url=https%3A%2F%2Fb.example%3Ftoken%3Dprivate'),
    ).not.toContain('private')
  })
})

describe('archive parser', () => {
  it.each(['{broken', 'null', '{}', '{"log":{"entries":[]}}', '{"log":{"entries":[{}]}}'])(
    'rejects unusable content: %s',
    async (data) => {
      await expect(parseArchive(data, 'bad.har')).rejects.toThrow(
        /Invalid JSON|No (?:valid|network)/,
      )
    },
  )
  it('accepts UTF-8 buffers, ignores bodies and handles page timings and invalid timestamps', async () => {
    const log = {
      pages: [
        {
          startedDateTime: '2026-01-01T00:00:00.000Z',
          pageTimings: { onContentLoad: 170, onLoad: -1 },
        },
      ],
      entries: [row, { ...row, startedDateTime: 'bad' }, null],
    }
    const stages: ParseStage[] = []
    const result = await parseArchive(
      new TextEncoder().encode(JSON.stringify({ log })).buffer,
      'buffer.har',
      (p) => stages.push(p.stage),
    )
    expect(stages).toEqual(['reading', 'parsing', 'normalizing', 'indexing'])
    expect(result.entries).toHaveLength(2)
    expect(result.entries[0]).toMatchObject({
      protocol: 'h2',
      transferSize: 110,
      decodedSize: 200,
      resourceCategory: 'script',
    })
    expect(result.summary).toMatchObject({
      skippedCount: 1,
      invalidTimes: 1,
      onContentLoadMs: 70,
      onLoadMs: null,
      totalDurationMs: 100,
    })
    expect(JSON.stringify(result)).not.toContain('body-to-drop')
  })
  it('distinguishes zero transfer from unknown sizes and excludes missing TTFB samples', async () => {
    const result = await parseArchive(
      JSON.stringify({
        log: {
          entries: [
            { ...row, response: { ...row.response, _transferSize: 0 }, timings: { wait: -1 } },
            row,
          ],
        },
      }),
      'cache.har',
    )
    expect(result.summary).toMatchObject({
      totalTransferBytes: 110,
      medianTtfbMs: 50,
      p95TtfbMs: 50,
    })
  })
  it('indexes 5,000 rows in file order including subgroups and nearest-rank p95', async () => {
    const entries = Array.from({ length: 5000 }, (_, i) => ({
      ...row,
      startedDateTime: new Date(1700000000000 + i).toISOString(),
      timings: { wait: i % 100 },
      response: { ...row.response, status: i % 10 ? 200 : 404 },
    }))
    const input = new File([JSON.stringify({ log: { version: '1.2', entries } })], 'scale.har')
    const { summary, entries: parsed } = await parseArchive(input, input.name)
    expect(summary).toMatchObject({
      entryCount: 5000,
      totalTransferBytes: 550000,
      totalDecodedBytes: 1000000,
      totalSpanMs: 5099,
      errorCount: 500,
      medianTtfbMs: 49.5,
      p95TtfbMs: 94,
      fileSizeBytes: input.size,
    })
    expect(summary.byStatus).toHaveLength(2)
    expect(summary.byDomain[0]).toEqual({ key: 'shop.example', count: 5000, bytes: 550000 })
    expect(parsed.at(-1)?.startTimeMs).toBe(4999)
    expect(summary.parseTimeMs).toBeGreaterThan(0)
  }, 15000)
})

it('protects relative and encoded return addresses, custom authentication fields and HAR-only query parameters', () => {
  const redirects = [
    '/login?ticket=canary',
    '//u:canary@shop.example/',
    '/next%3Fsid%3Dcanary',
    '/#token=canary',
  ]
  const url =
    'https://shop.example/?' + new URLSearchParams(redirects.map((value) => ['return', value]))
  const visible = normalizeEntry(
    {
      request: {
        url,
        headers: [
          { name: 'x-custom', value: 'Bearer canary' },
          { name: 'x-session-id', value: 'canary' },
        ],
      },
    },
    '1',
    0,
  )!
  expect(visible.protectedCount).toBe(6)
  expect(visible.url).not.toContain('canary')
  expect(JSON.stringify(visible.queryString)).not.toContain('canary')
  expect(JSON.stringify(visible.requestHeaders)).not.toContain('canary')
  const pair = normalizeEntry(
    { request: { url: 'https://shop.example/', queryString: [{ name: 'sid', value: 'canary' }] } },
    '2',
    0,
  )!
  expect(pair.queryString[0]?.redacted).toBe(true)
})
