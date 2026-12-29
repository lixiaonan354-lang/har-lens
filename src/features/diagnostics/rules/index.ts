import type { NormalizedEntry } from '../../../shared/types/har'
import type { DiagnosticRule, Impact, RuleResult } from '../types'

import { assetLimit, firstOrigin, handshake, hasBuildHash, profiles } from './profiles'

type Entry = NormalizedEntry
const sum = (items: Entry[], value: (e: Entry) => number) => items.reduce((n, e) => n + value(e), 0)
function issue(
  entries: Entry[],
  impact: Impact,
  explanation: string,
  recommendation: string,
): RuleResult | null {
  return entries.length
    ? { entryIds: entries.map((e) => e.id), impact, explanation, recommendation }
    : null
}

const slowServer: DiagnosticRule = {
  id: 'high-ttfb',
  title: 'Slow server response',
  category: 'network',
  severity: 'critical',
  evaluate({ entries }, { waitMs } = profiles.Standard) {
    const slow = entries.filter((e) => e.hasWait && e.phases.wait > waitMs)
    return issue(
      slow,
      {
        value: sum(slow, (e) => e.phases.wait - waitMs),
        unit: 'ms',
        label: 'combined wait above ' + waitMs + ' ms',
      },
      'The server wait exceeded ' +
        waitMs +
        ' ms after the request was sent. DNS, TCP and TLS are measured separately. Network latency can also contribute.',
      'Check the slowest endpoint in server traces. Review database work and consider a cache for responses that can be shared.',
    )
  },
}
const isSuccess = (e: Entry) => e.status >= 200 && e.status < 300
const compression: DiagnosticRule = {
  id: 'missing-compression',
  title: 'Uncompressed text responses',
  category: 'payload',
  severity: 'warning',
  evaluate({ entries }) {
    const targets = entries.filter(
      (e) =>
        isSuccess(e) &&
        e.encodedSize > 1024 &&
        e.transferSize > 0 &&
        (['document', 'script', 'stylesheet'].includes(e.resourceCategory) ||
          /^(text\/)|javascript|json|xml|svg/i.test(e.mimeType)) &&
        !/(?:^|[,\s])(?:gzip|br|zstd)(?:$|[,\s])/i.test(e.contentEncoding),
    )
    return issue(
      targets,
      {
        value: Math.round(sum(targets, (e) => e.encodedSize) * 0.6),
        unit: 'bytes',
        label: 'potential reduction',
      },
      'Text responses over 1 KB lack gzip, Brotli or Zstandard. The estimate assumes a 60% reduction in encoded body size.',
      'Enable Brotli or gzip for text on the origin or CDN. Verify Content-Encoding and Vary: Accept-Encoding after deploying.',
    )
  },
}

const oversized: DiagnosticRule = {
  id: 'oversized',
  title: 'Oversized images and bundles',
  category: 'payload',
  severity: 'warning',
  evaluate({ entries }, budget = profiles.Standard) {
    const targets = entries.filter((e) => isSuccess(e) && e.transferSize > assetLimit(e, budget))
    return issue(
      targets,
      {
        value: sum(targets, (e) => e.transferSize - assetLimit(e, budget)),
        unit: 'bytes',
        label: 'above asset budgets',
      },
      'Images exceed ' +
        budget.imageKiB +
        ' KiB or JavaScript and CSS bundles exceed ' +
        budget.bundleKiB +
        ' KiB over the network.',
      'Resize the largest images for the displayed dimensions, encode as WebP or AVIF, and split route-specific code out of the initial bundle.',
    )
  },
}
function cached(value: string, minimum: number) {
  if (/(?:^|,)\s*(?:no-cache|no-store)\b/i.test(value)) return false
  const age = /(?:^|,)\s*max-age\s*=\s*"?(\d+)/i.exec(value)
  if (age) return Number(age[1]) >= minimum
  return /(?:^|,)\s*immutable\b/i.test(value)
}
const caching: DiagnosticRule = {
  id: 'static-caching',
  title: 'Weak static caching',
  category: 'caching',
  severity: 'warning',
  evaluate({ entries }, { hashedTtlSeconds } = profiles.Standard) {
    const targets = entries.filter(
      (e) =>
        isSuccess(e) &&
        e.method === 'GET' &&
        ['script', 'stylesheet', 'image', 'font', 'media'].includes(e.resourceCategory) &&
        !cached(e.cacheControl, hasBuildHash(e.pathname) ? hashedTtlSeconds : 1),
    )
    return issue(
      targets,
      {
        value: sum(targets, (e) => e.transferSize),
        unit: 'bytes',
        label: 'with weak cache directives',
      },
      'These files force revalidation, lack an explicit freshness lifetime or have a build hash with a lifetime below ' +
        hashedTtlSeconds / 3600 +
        (hashedTtlSeconds === 3600 ? ' hour.' : ' hours.') +
        ' Private assets may need this policy.',
      'For public content-hashed assets use Cache-Control: public, max-age=31536000, immutable. Keep short lifetimes for unversioned resources.',
    )
  },
}

function repeats(rows: Entry[]) {
  const seen = new Set<string>()
  const targets: Entry[] = []
  for (const e of rows) {
    if ((e.method !== 'GET' && e.method !== 'HEAD') || !isSuccess(e) || !/^https?:/.test(e.url))
      continue
    const raw = e.url
    let normalized = raw
    if (raw.includes('?')) {
      const url = new URL(raw)
      url.searchParams.sort()
      normalized = url.href
    }
    const key = e.method + ' ' + normalized
    if (seen.has(key)) targets.push(e)
    seen.add(key)
  }
  return targets
}
const duplicates: DiagnosticRule = {
  id: 'duplicate',
  title: 'Repeated requests',
  category: 'network',
  severity: 'info',
  evaluate({ entries }) {
    const targets = repeats(entries)
    return issue(
      targets,
      { value: sum(targets, (e) => e.transferSize), unit: 'bytes', label: 'in repeated transfers' },
      'These successful GET or HEAD requests repeat an earlier method and URL. Only repeats are listed. Masked parameter values, polling and intentional refreshes can produce false positives.',
      'Check request initiators. Share in-flight promises or reuse fresh responses when the returned content is identical.',
    )
  },
}

const failed: DiagnosticRule = {
  id: 'errors',
  title: 'Failed HTTP requests',
  category: 'reliability',
  severity: 'critical',
  evaluate({ entries }) {
    const targets = entries.filter((e) => (e.status >= 400 && e.status < 600) || e.status === 0)
    return issue(
      targets,
      { value: targets.length, unit: 'requests', label: 'failed' },
      'A request returned 4xx, 5xx, or no HTTP status. A zero status can also mean a cancelled request.',
      'Check missing asset paths and server logs. Verify cancelled requests are intentional before adding retries.',
    )
  },
}

const blocking: DiagnosticRule = {
  id: 'render-blocking',
  title: 'Render-blocking resources',
  category: 'network',
  severity: 'warning',
  evaluate({ entries }) {
    const targets = entries.filter(
      (e) => e.isRenderBlocking && ['script', 'stylesheet'].includes(e.resourceCategory),
    )
    return issue(
      targets,
      { value: sum(targets, (e) => e.durationMs), unit: 'ms', label: 'combined request time' },
      'The recorder marked these scripts or styles as blocking. Their durations may overlap and do not predict total rendering delay.',
      'Defer noncritical scripts and inline only the CSS needed for the first viewport. Validate the result with a browser performance trace.',
    )
  },
}
const overhead: DiagnosticRule = {
  id: 'overhead',
  title: 'Connection and protocol overhead',
  category: 'network',
  severity: 'info',
  evaluate(dataset, { handshakeMs } = profiles.Standard) {
    const { entries } = dataset
    const origin = firstOrigin(dataset)
    const attempts = new Map<string, number>()
    for (const e of entries) {
      if (e.origin !== origin && (e.phases.dns > 0 || e.phases.ssl > 0))
        attempts.set(e.origin, (attempts.get(e.origin) ?? 0) + 1)
    }
    const legacy = entries.filter((e) => e.protocol === 'http/1.1').length
    const frequent = legacy >= 6 && legacy >= entries.length * 0.25
    const targets = entries.filter(
      (e) =>
        handshake(e) > handshakeMs ||
        (frequent && e.protocol === 'http/1.1') ||
        ((attempts.get(e.origin) ?? 0) >= 2 && (e.phases.dns > 0 || e.phases.ssl > 0)),
    )
    return issue(
      targets,
      { value: targets.length, unit: 'requests', label: 'worth checking' },
      'Handshake time exceeds ' +
        handshakeMs +
        ' ms, a cross-origin DNS or TLS setup repeats, or HTTP/1.1 accounts for at least six requests and 25% of the recording.',
      'Check HTTP/2 or HTTP/3 support. Reuse connections and preconnect only to essential third-party origins.',
    )
  },
}

export const rules: readonly DiagnosticRule[] = [
  slowServer,
  compression,
  oversized,
  caching,
  duplicates,
  failed,
  blocking,
  overhead,
]
