import { beforeAll, describe, expect, it } from 'vitest'
import type { HarDataset, NormalizedEntry } from '../../shared/types/har'
import { demoArchive } from '../demo/generate'
import { normalizeEntry } from '../parser/normalize'
import { parseArchive } from '../parser/parse'
import { summarize } from '../parser/summary'
import { diagnose } from './engine'
import { aiFixContext, diagnosticsJson, diagnosticsMarkdown } from './exporter'
import { hasBuildHash, profiles, sensitivities } from './rules/profiles'
import { buildPlan, quickWins, simulate, type Plan } from './simulator'
import { preparePlans, projectEntry } from './plans'

function sample(url: string, overrides: Partial<NormalizedEntry> = {}) {
  const raw = normalizeEntry(
    {
      request: { url, method: 'GET' },
      response: { status: 200, bodySize: 3000, headersSize: 220 },
      timings: { wait: 35, receive: 30 },
    },
    '1',
    0,
  )!
  return { ...raw, ...overrides }
}
function recording(...rows: NormalizedEntry[]): HarDataset {
  const entries = rows.map((e, i) => ({ ...e, id: String(i + 1) }))
  return {
    id: 'test',
    createdAt: 0,
    name: 'sensitive-owner.har',
    entries,
    summary: summarize(entries),
  }
}
function advice(plan: Plan, id: string) {
  const item = plan.actions.find((a) => a.finding.id === id)
  if (!item) throw new Error('Missing ' + id)
  return item.advice
}
function planFor(...rows: NormalizedEntry[]) {
  const data = recording(...rows)
  return buildPlan(data, diagnose(data))
}

describe.each(sensitivities)('%s profile', (mode) => {
  const budget = profiles[mode]
  it('applies all eight checks with the configured budgets', () => {
    const doc = sample('https://reader.example/', {
      resourceCategory: 'document',
      contentEncoding: 'zstd',
    })
    const script = sample('https://cdn.example/app.a1b2c3.js', {
      transferSize: budget.bundleKiB * 1024 + 1,
      isRenderBlocking: true,
      phases: { ...doc.phases, wait: budget.waitMs + 1, ssl: budget.handshakeMs + 1 },
    })
    const data = recording(
      doc,
      script,
      script,
      sample('https://reader.example/cart', { status: 503 }),
    )
    const r = diagnose(data, mode)
    expect(r.findings.map((f) => f.id).sort()).toEqual([
      'duplicate',
      'errors',
      'high-ttfb',
      'missing-compression',
      'overhead',
      'oversized',
      'render-blocking',
      'static-caching',
    ])
    expect(r.findings.find((f) => f.id === 'duplicate')?.entryIds).toEqual(['3'])
    expect(r.findings.find((f) => f.id === 'high-ttfb')?.impact.value).toBe(2)
    expect(r.findings.find((f) => f.id === 'oversized')?.impact.value).toBe(2)
  })
  it('excludes exact boundaries, mutable documents, APIs and cached hashes', () => {
    const base = sample('https://shop.example/a.css')
    const doc = sample('https://shop.example/', { resourceCategory: 'document', encodedSize: 1024 })
    const data = recording(
      doc,
      sample('https://shop.example/data', { resourceCategory: 'xhr', contentEncoding: 'br' }),
      sample('https://shop.example/photo.png', {
        transferSize: budget.imageKiB * 1024,
        cacheControl: 'max-age=1',
      }),
      sample('https://cdn.example/app.a1b2c3.js', {
        transferSize: budget.bundleKiB * 1024,
        cacheControl: 'max-age=' + budget.hashedTtlSeconds,
        contentEncoding: 'gzip',
        phases: { ...base.phases, wait: budget.waitMs, ssl: budget.handshakeMs },
      }),
    )
    expect(diagnose(data, mode).score).toBe(100)
  })
  it('finds repeated cross-origin handshakes even below the individual limit', () => {
    const doc = sample('https://shop.example/', { resourceCategory: 'document' })
    const cdn = sample('https://cdn.example/font.woff2', {
      phases: { ...doc.phases, dns: 20, ssl: 35 },
    })
    const data = recording(doc, cdn, cdn)
    const r = diagnose(data, mode)
    const plan = buildPlan(data, r)
    expect(r.findings.find((f) => f.id === 'overhead')?.entryIds).toEqual(['2', '3'])
    expect(advice(plan, 'overhead').snippet).toBe(
      '<link rel="preconnect" href="https://cdn.example" crossorigin>',
    )
    expect(r.findings.some((f) => f.id === 'high-ttfb')).toBe(false)
  })
})

let slow: HarDataset
let plan: Plan
beforeAll(async () => {
  slow = await parseArchive(demoArchive('slow'), 'synthetic')
  plan = buildPlan(slow, diagnose(slow))
})

describe('evidence to recommendation', () => {
  it('produces distinct profiles without mutating the recording or leaking raw worker fields', () => {
    const snapshot = JSON.stringify(slow)
    const plans = preparePlans(slow)
    expect(sensitivities.map((s) => plans[s].report.score)).toEqual([43, 36, 35])
    const projected = slow.entries.map(projectEntry)
    expect(JSON.stringify(projected)).not.toMatch(
      /demo-session|demo-only|cart=sample|privateFields/,
    )
    expect(preparePlans({ ...slow, entries: projected })).toEqual(plans)
    expect(JSON.stringify(slow)).toBe(snapshot)
  })
  it('uses actual stack and filenames while preserving main image priority', () => {
    const gzip = advice(plan, 'missing-compression')
    expect(gzip.language).toBe('Nginx')
    expect(gzip.snippet).toContain('gzip_types')
    expect(gzip.snippet).toContain('application/javascript')
    expect(gzip.context).toContain('CloudFront')
    expect(advice(plan, 'static-caching').snippet).toMatch(
      /vendor-a1b2c3.js[\s\S]*max-age=31536000, immutable[\s\S]*index.html[\s\S]*no-cache/,
    )
    expect(advice(plan, 'render-blocking').snippet).toBe(
      '<script defer src="https://cdn.orbit.example/assets/main.a1b2c3.js"></script>',
    )
    expect(advice(plan, 'oversized').snippet).toContain('hero.avif')
    expect(advice(plan, 'oversized').snippet).toContain('loading="eager"')
    expect(advice(plan, 'high-ttfb').snippet).toContain('/v1/recommendations')
    expect(advice(plan, 'high-ttfb').snippet).toContain('Server-Timing')
    expect(advice(plan, 'overhead').snippet).toContain('rel="preconnect"')
    expect(plan.actions.slice(0, 3).map((a) => a.finding.id)).toEqual([
      'missing-compression',
      'static-caching',
      'oversized',
    ])
  })
  it('generates a lazy offscreen image, CDN settings and revalidation for mutable scripts', () => {
    const alt = planFor(
      sample('https://media.example/catalog.jpg', { transferSize: 850000 }),
      sample('https://cdn.example/client.js', {
        responseHeaders: [{ name: 'X-Amz-Cf-Id', value: 'opaque' }],
      }),
    )
    expect(advice(alt, 'oversized').snippet).toContain('loading="lazy" decoding="async"')
    expect(advice(alt, 'missing-compression').snippet).toContain('Compress: true')
    expect(advice(alt, 'static-caching').snippet).not.toContain('immutable')
    expect(hasBuildHash('/assets/app.9z8y7x.js')).toBe(true)
    expect(hasBuildHash('/assets/app.production.js')).toBe(false)
    expect(hasBuildHash('/assets/2024/app.js')).toBe(false)
  })
  it('does not suggest shared cache policies for private assets or paste untrusted code', () => {
    const data = planFor(
      sample('https://cdn.example/private.abcdef.js', { cacheControl: 'private, no-store' }),
      sample('https://cdn.example/file%22%3Escript.js?token=red', { isRenderBlocking: true }),
    )
    expect(advice(data, 'static-caching').snippet).toBe('Cache-Control: private, no-store')
    expect(advice(data, 'render-blocking').snippet).not.toMatch(/src=|token|%22/)
    expect(data.actions.find((a) => a.finding.id === 'static-caching')?.estimatedBytesSaved).toBe(0)
  })
})

describe('What-If model', () => {
  it('returns the exact current result after reset and handles an empty archive', () => {
    for (const p of [plan, planFor()]) {
      expect(simulate(p, new Set())).toMatchObject({
        projectedScore: p.report.score,
        projectedSubscores: p.report.subscores,
        projectedScoreGain: 0,
        estimatedBytesSaved: 0,
        estimatedTimeSavedMs: 0,
      })
    }
  })
  it('takes a single maximum for overlapping gains, independent of selection order', () => {
    const multi = planFor(
      sample('https://cdn.example/app.abcdef.js', {
        transferSize: 500000,
        encodedSize: 480000,
        phases: { ...sample('https://cdn.example/').phases, wait: 60, receive: 40, total: 100 },
        durationMs: 100,
      }),
    )
    const selection = multi.actions.map((a) => a.finding.id)
    const both = simulate(multi, new Set(selection))
    expect(both.estimatedBytesSaved).toBe(288000)
    expect(both.estimatedTimeSavedMs).toBe(50)
    expect(simulate(multi, new Set([...selection.reverse(), 'unknown']))).toEqual(both)
  })
  it('keeps every combination bounded and does not add saturated penalties back twice', () => {
    const fixes = plan.actions.map((a) => a.finding.id)
    for (let mask = 0; mask < 2 ** fixes.length; mask++) {
      const s = simulate(plan, new Set(fixes.filter((_, i) => mask & (1 << i))))
      expect(s.projectedScore).toBeGreaterThanOrEqual(plan.report.score)
      expect(s.projectedScore).toBeLessThanOrEqual(100)
      expect(s.estimatedBytesSaved).toBeGreaterThanOrEqual(0)
      expect(s.estimatedBytesSaved).toBeLessThanOrEqual(plan.totalBytes)
      expect(s.estimatedTimeSavedMs).toBeGreaterThanOrEqual(0)
      expect(s.estimatedTimeSavedMs).toBeLessThanOrEqual(plan.spanMs)
    }
    expect(simulate(plan, new Set(fixes)).projectedScore).toBe(100)
    expect(simulate(plan, new Set(quickWins(plan)))).toMatchObject({
      projectedScore: 57,
      estimatedTimeSavedMs: 903,
    })
    for (const a of plan.actions)
      expect(simulate(plan, new Set([a.finding.id]))).toMatchObject({
        estimatedTimeSavedMs: a.estimatedTimeSavedMs,
        estimatedBytesSaved: a.estimatedBytesSaved,
        projectedScoreGain: a.projectedScoreGain,
      })
  })
})

it('exports only reviewed report fields and keeps AI context free of all URLs and user text', () => {
  const data = recording(
    sample(
      'https://private.example/team/private.a1b2c3.js?access_token=hidden-value&email=someone#anchor',
      {
        isRenderBlocking: true,
        responseHeaders: [
          { name: 'Server', value: 'nginx/1.24 untrusted-content' },
          { name: 'Set-Cookie', value: 'private-id' },
        ],
      },
    ),
  )
  const r = diagnose(data)
  const p = buildPlan(data, r)
  const projection = simulate(p, new Set(quickWins(p)))
  const ai = aiFixContext(p)
  const md = diagnosticsMarkdown(data, r, p, projection)
  const json = diagnosticsJson(data, r, p, projection)
  for (const output of [ai, md, json])
    expect(output).not.toMatch(
      /sensitive-owner|hidden-value|someone|anchor|private-id|untrusted-content|Set-Cookie|access_token|privateFields/,
    )
  expect(ai).not.toMatch(/private\.example|team|\.js|https?:\/\//)
  expect(ai).toContain('Nginx')
  expect(ai.length).toBeLessThan(2000)
  expect(JSON.parse(json)).toMatchObject({ simulation: projection, sensitivity: 'Standard' })
  expect(md).toContain('gzip on;')
  expect(md).toContain('What-If')
})
