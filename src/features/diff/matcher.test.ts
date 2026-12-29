import { describe, expect, it } from 'vitest'
import { normalizeEntry } from '../parser/normalize'
import { canonicalUrl, matchRequests, normalizePath } from './matcher'

const row = (path: string, host = 'app.example', method = 'GET') =>
  normalizeEntry(
    { request: { url: 'https://' + host + path, method }, response: { status: 200 } },
    path,
    0,
  )!

describe('canonical URLs', () => {
  it.each([
    ['/assets/app.a1b2c3.js', '/assets/app.[hash].js'],
    ['/assets/app.9z8y7x.js', '/assets/app.[hash].js'],
    ['/chunk-12ab34cd.css', '/chunk-[hash].css'],
    ['/bundle.deadbeef.min.js', '/bundle.[hash].min.js'],
    ['/products/123/reviews/3a1c59d9-3613-49d3-a53d-abc3b1ae46c2', '/products/:id/reviews/:uuid'],
    ['/lib.vendor.js', '/lib.vendor.js'],
  ])('normalizes %s without replacing common words', (a, b) => expect(normalizePath(a)).toBe(b))
  it('removes ephemeral fields and sorts semantic fields while keeping repeated value order', () => {
    const url = canonicalUrl(
      'https://App.Example/foo?z=2&_t=1&t=2&CB=3&ts=4&v=5&timestamp=6&utm_source=7&a=b&a=a',
    )
    expect(url).toBe('https://app.example/foo?a=b&a=a&z=2')
  })
})

describe('one-to-one multi-pass matching', () => {
  it('pairs changed build hashes with normalized confidence', () => {
    expect(matchRequests([row('/app.a1b2c3.js')], [row('/app.9z8y7x.js')])[0]?.confidence).toBe(
      'normalized',
    )
  })
  it('keeps hostnames by default, with staging mode opt-in', () => {
    const a = [row('/api/products/11?cb=2', 'staging.test')],
      b = [row('/api/products/22?cb=4', 'live.test')]
    expect(matchRequests(a, b).map((p) => p.confidence)).toEqual(['removed', 'added'])
    expect(matchRequests(a, b, { ignoreOrigin: true })[0]?.confidence).toBe('normalized')
  })
  it('reserves exact matches before canonical ones and preserves occurrence order', () => {
    const a = [row('/api/9'), row('/api/8'), row('/api/8'), row('/api/8')]
    const b = [row('/api/8'), row('/api/7'), row('/api/8')]
    const result = matchRequests(a, b)
    expect(result.map((p) => p.target)).toEqual([1, 0, 2, null])
    expect(result.map((p) => p.confidence)).toEqual(['normalized', 'exact', 'exact', 'removed'])
  })
  it('does not collapse semantic params, unrelated endpoints or changed methods', () => {
    const a = [row('/logo.png?w=50'), row('/look'), row('/old.js')]
    const b = [row('/logo.webp?w=70'), row('/look', 'app.example', 'POST'), row('/new.js')]
    expect(matchRequests(a, b).map((p) => p.confidence)).toEqual([
      'removed',
      'removed',
      'removed',
      'added',
      'added',
      'added',
    ])
  })
  it('uses filename similarity and relative position for renamed static resources', () => {
    const a = [row('/images/hero.png'), row('/scripts/order-panel.a1b2c3.js')]
    const b = [row('/images/hero.webp'), row('/scripts/order-panel-lite.9afed7.js')]
    expect(matchRequests(a, b).map((p) => p.confidence)).toEqual(['heuristic', 'heuristic'])
  })
  it('matches duplicates linearly without reusing a target', () => {
    const one = row('/same')
    const a = Array.from({ length: 10000 }, () => one)
    const pairs = matchRequests(a, a)
    expect(pairs.length).toBe(a.length)
    expect(pairs.every((p, i) => p.baseline === i && p.target === i)).toBe(true)
  })
})
