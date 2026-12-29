import type { NormalizedEntry as Entry } from '../../shared/types/har'
import type { Finding } from './types'
import { handshake, hasBuildHash } from './rules/profiles'

export const priorities = ['Quick Win', 'High Impact', 'Fine-Tuning'] as const
export type Priority = (typeof priorities)[number]

export interface Advice {
  priority: Priority
  action: string
  context: string
  evidence?: { assetPath?: string; cdn?: string; hero?: boolean; waitMs?: number; setupMs?: number }
  language: 'Nginx' | 'Headers' | 'HTML' | 'JavaScript' | 'Checklist' | 'CloudFront'
  snippet: string
}

function stack(rows: Entry[]) {
  let nginx = false
  let cdn = ''
  for (const row of rows) {
    for (const { name, value } of row.responseHeaders) {
      const key = name.toLowerCase()
      if (key === 'server' && /\bnginx\b/i.test(value)) nginx = true
      if (key === 'cf-ray' || (key === 'server' && /cloudflare/i.test(value))) cdn = 'Cloudflare'
      else if (key === 'x-amz-cf-id' || (key === 'x-cache' && /cloudfront/i.test(value)))
        cdn = 'CloudFront'
      else if (key === 'x-served-by' && /cache-/i.test(value) && !cdn) cdn = 'a caching edge'
      else if (key === 'x-cache' && !cdn) cdn = 'a caching edge'
    }
  }
  return { nginx, cdn }
}

// HAR files are untrusted. Never paste a raw URL, query, header or arbitrary token into code.
function safePath(e: Entry) {
  return /^\/(?!\/)[A-Za-z0-9._/-]{1,240}$/.test(e.pathname) && !e.pathname.includes('..')
    ? e.pathname
    : ''
}
function httpOrigin(origin: string) {
  return /^https?:\/\/(?:[a-z0-9.-]+|\[[a-f0-9:]+\])(?::\d{1,5})?$/i.test(origin)
}
function asset(e: Entry) {
  return httpOrigin(e.origin) && safePath(e) && !e.url.includes('?') ? e.origin + e.pathname : ''
}
function largest(rows: Entry[], value: (e: Entry) => number) {
  return rows.reduce<Entry | undefined>(
    (best, e) => (!best || value(e) > value(best) ? e : best),
    undefined,
  )
}
function compress(rows: Entry[]): Advice {
  const { nginx, cdn } = stack(rows)
  const example = largest(rows, (e) => e.encodedSize)
  const path = example && safePath(example)
  const context =
    (path ? 'Start with ' + path + '. ' : '') +
    (cdn ? 'Check compression and cache keys on ' + cdn + '. ' : '') +
    'Only compress public text. Keep secret-bearing responses separate.'
  const base = {
    priority: 'Quick Win' as const,
    action: 'Compress text responses',
    context,
    evidence: { assetPath: path, cdn },
  }
  if (nginx) {
    const supported = [
      'text/css',
      'text/plain',
      'text/javascript',
      'application/javascript',
      'application/json',
      'application/xml',
      'image/svg+xml',
    ]
    const observed = new Set(rows.map((e) => e.mimeType))
    const types = supported.filter((t) => observed.has(t))
    return {
      ...base,
      language: 'Nginx',
      snippet: [
        '# In the Nginx server or location for public text',
        'gzip on;',
        'gzip_vary on;',
        'gzip_min_length 1024;',
        'gzip_comp_level 5;',
        // Nginx compresses text/html automatically.
        ...(types.length ? ['gzip_types ' + types.join(' ') + ';'] : []),
      ].join('\n'),
    }
  }
  if (cdn === 'CloudFront')
    return {
      ...base,
      language: 'CloudFront',
      snippet: [
        '# CloudFormation · public CacheBehavior',
        'Compress: true',
        '# In the associated cache policy, under ParametersInCacheKeyAndForwardedToOrigin',
        '# EnableAcceptEncodingGzip: true',
        '# EnableAcceptEncodingBrotli: true',
      ].join('\n'),
    }
  return {
    ...base,
    language: 'Checklist',
    snippet: [
      cdn === 'Cloudflare'
        ? 'Cloudflare → Rules → Compression Rules'
        : 'Public text response policy',
      '- Enable Brotli with gzip fallback for HTML, CSS, JavaScript, JSON and SVG over 1 KiB.',
      '- Vary on Accept-Encoding. Let the compressor generate Content-Encoding.',
      '- Purge stale variants and verify the encoded size on a fresh request.',
    ].join('\n'),
  }
}

export function publicStatic(e: Entry) {
  return (
    !/(?:^|,)\s*(?:private|no-store)\b/i.test(e.cacheControl) &&
    !e.requestHeaders.some((h) => /^(authorization|cookie|x-api-key)$/i.test(h.name)) &&
    !e.responseHeaders.some((h) => /^set-cookie$/i.test(h.name)) &&
    !e.url.includes('?')
  )
}

function caching(rows: Entry[]): Advice {
  const candidates = rows.filter((e) => publicStatic(e) && safePath(e))
  const hashed = candidates.find((e) => hasBuildHash(e.pathname))
  const mutable = candidates.find((e) => !hasBuildHash(e.pathname))
  if (!candidates.length)
    return {
      priority: 'Fine-Tuning',
      action: 'Review static cache boundaries',
      context: 'Private or signed resources need a separate review. Keep shared caches disabled.',
      language: 'Headers',
      snippet: 'Cache-Control: private, no-store',
    }
  const { nginx, cdn } = stack(candidates)
  const policies: [string, string][] = []
  if (hashed) policies.push([safePath(hashed), 'public, max-age=31536000, immutable'])
  if (mutable) policies.push([safePath(mutable), 'public, max-age=3600, must-revalidate'])
  policies.push(['/index.html', 'no-cache'])
  return {
    priority: 'Quick Win',
    evidence: { cdn },
    action: hashed ? 'Cache versioned files' : 'Revalidate mutable assets',
    context:
      (cdn ? 'Check the TTL on ' + cdn + '. ' : '') +
      (hashed
        ? 'Verify the hash changes on every rebuild before enabling immutable caching. '
        : '') +
      'Use these examples only for public files. Preserve existing routing and security headers.',
    language: nginx ? 'Nginx' : 'Headers',
    snippet: policies
      .map(([path, policy]) =>
        nginx
          ? 'location = ' + path + ' {\n    add_header Cache-Control "' + policy + '";\n}'
          : '# ' + path + '\nCache-Control: ' + policy,
      )
      .join('\n\n'),
  }
}

function oversized(rows: Entry[]): Advice {
  const image = largest(
    rows.filter(
      (e) =>
        e.resourceCategory === 'image' &&
        asset(e) &&
        /\.(?:jpe?g|png|webp|avif)$/i.test(e.pathname),
    ),
    (e) => e.transferSize,
  )
  if (image) {
    const src = asset(image)
    const basename = src.slice(0, src.lastIndexOf('.'))
    const likelyHero = /(?:hero|banner|cover|masthead)/i.test(image.pathname)
    return {
      priority: 'High Impact',
      action: 'Resize and encode large images',
      evidence: { hero: likelyHero },
      context:
        'Create AVIF and WebP variants first. Supply descriptive alt text and actual dimensions. ' +
        (likelyHero
          ? 'This looks like a hero image. Load it eagerly and reserve lazy loading for offscreen images.'
          : 'Use lazy loading only below the fold. Keep the LCP image eager.'),
      language: 'HTML',
      snippet: [
        '<picture>',
        '  <source type="image/avif" srcset="' + basename + '.avif">',
        '  <source type="image/webp" srcset="' + basename + '.webp">',
        '  <img src="' + src + '" alt=""',
        '       loading="' + (likelyHero ? 'eager' : 'lazy') + '" decoding="async">',
        '</picture>',
        ...(likelyHero ? ['<!-- Below the fold, use loading="lazy" decoding="async". -->'] : []),
      ].join('\n'),
    }
  }
  const file = largest(rows, (e) => e.transferSize)
  const path = file && safePath(file)
  return {
    priority: 'High Impact',
    action: 'Reduce the largest transfer',
    context: 'Validate usage in the browser Coverage panel and compare cold-load transfers.',
    language: 'Checklist',
    snippet: [
      'Review ' + (path || 'the largest asset') + ' in the production build.',
      '- Move optional code behind a route-level dynamic import.',
      '- Remove unused dependencies and CSS. Resize images to the rendered dimensions.',
      '- Compare encoded bytes and interaction latency in a new trace.',
    ].join('\n'),
  }
}

function connections(rows: Entry[], primary?: string): Advice {
  const origins = new Map<string, number>()
  for (const e of rows) {
    if (primary && e.origin !== primary && httpOrigin(e.origin) && handshake(e) > 0)
      origins.set(e.origin, Math.max(origins.get(e.origin) ?? 0, handshake(e)))
  }
  const top: string[] = []
  for (const [origin, cost] of origins) {
    if (cost > (origins.get(top[0] ?? '') ?? 0)) top.unshift(origin)
    else if (cost > (origins.get(top[1] ?? '') ?? 0)) top.splice(1, 0, origin)
    top.length = Math.min(2, top.length)
  }
  if (!top.length)
    return {
      priority: 'Fine-Tuning',
      action: 'Reuse connections',
      context: 'Confirm that the origin negotiates a modern HTTP protocol.',
      language: 'Checklist',
      snippet:
        '- Verify ALPN negotiates h2 or h3.\n- Check keep-alive timeouts and connection reuse at the edge.',
    }
  return {
    priority: 'Fine-Tuning',
    action: 'Warm up slow origins',
    context:
      'Only preconnect to trusted, essential origins used above the fold. Match the request credentials mode.',
    language: 'HTML',
    snippet: top
      .map(
        (origin) =>
          '<link rel="preconnect" href="' +
          origin +
          '"' +
          (rows.some((e) => e.origin === origin && e.resourceCategory === 'font')
            ? ' crossorigin'
            : '') +
          '>',
      )
      .join('\n'),
  }
}

export function advise(finding: Finding, rows: Entry[], primary?: string): Advice {
  switch (finding.id) {
    case 'missing-compression':
      return compress(rows)
    case 'static-caching':
      return caching(rows)
    case 'oversized':
      return oversized(rows)
    case 'overhead':
      return connections(rows, primary)
    case 'high-ttfb': {
      const worst = largest(rows, (e) => e.phases.wait)
      const path = worst && safePath(worst)
      const api = worst?.resourceCategory === 'xhr'
      return {
        priority: 'High Impact',
        action: api ? 'Trace the slowest API' : 'Trace server wait',
        evidence: worst
          ? { waitMs: Math.round(worst.phases.wait), setupMs: Math.round(handshake(worst)) }
          : undefined,
        context: worst
          ? 'Worst response waited ' +
            Math.round(worst.phases.wait) +
            ' ms after ' +
            Math.round(handshake(worst)) +
            ' ms of connection setup. Check backend traces before changing cache policy.'
          : 'Review server traces.',
        language: 'Checklist',
        snippet: [
          'Trace ' + (path || 'the slowest endpoint') + ' in the backend.',
          '- Instrument real Server-Timing metrics for app, db and cache work.',
          '- Compare query plans and cache hit rates for warm and cold requests.',
          ...(api ? ['- Deduplicate simultaneous reads for the same user and parameters.'] : []),
          '- Re-record under the same network conditions and compare P95 TTFB.',
        ].join('\n'),
      }
    }
    case 'render-blocking': {
      const script = rows.find((e) => e.resourceCategory === 'script' && asset(e))
      return script
        ? {
            priority: 'High Impact',
            action: 'Defer noncritical scripts',
            language: 'HTML',
            context:
              'Edit the original classic script tag. Preserve integrity, nonce and ordering. Do not add a second load.',
            snippet: '<script defer src="' + asset(script) + '"></script>',
          }
        : {
            priority: 'High Impact',
            action: 'Trim critical CSS',
            language: 'Checklist',
            context: 'Verify the critical path with a rendering trace.',
            snippet:
              '- Extract the styles needed for the first viewport.\n- Load noncritical rules by route or matching media query.',
          }
    }
    case 'duplicate':
      return {
        priority: 'Fine-Tuning',
        action: 'Share concurrent reads',
        language: 'JavaScript',
        context:
          'Use one map per user session for identical GETs. Keep polling, authentication and request options separate.',
        snippet: [
          'const inFlight = new Map();',
          'function readJsonOnce(url) {',
          '  if (!inFlight.has(url)) {',
          '    const pending = fetch(url).then(response => {',
          '      if (!response.ok) throw new Error(String(response.status));',
          '      return response.json();',
          '    }).finally(() => inFlight.delete(url));',
          '    inFlight.set(url, pending);',
          '  }',
          '  return inFlight.get(url);',
          '}',
        ].join('\n'),
      }
    default:
      return {
        priority: 'High Impact',
        action: 'Investigate failed requests',
        context: 'Confirm which failures affect the user before retrying.',
        language: 'Checklist',
        snippet:
          [
            ...(rows.some((e) => e.status === 0)
              ? ['- Check cancellations and browser policy for status 0.']
              : []),
            ...(rows.some((e) => e.status >= 400 && e.status < 500)
              ? ['- Check 4xx routes, permissions and deployment paths.']
              : []),
            ...(rows.some((e) => e.status >= 500)
              ? ['- Correlate 5xx responses with server logs. Retry only safe, transient failures.']
              : []),
          ].join('\n') || finding.recommendation,
      }
  }
}
