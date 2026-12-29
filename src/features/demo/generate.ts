import { demos, type DemoId } from './presets.ts'
import type { ResourceCategory } from '../../shared/types/har.ts'

interface Spec {
  domain: string
  path: string
  type: ResourceCategory
  start: number
  size: number
  wait: number
  download: number
  status?: number
  blocking?: boolean
  connect?: boolean
}
const epoch = Date.parse('2026-04-02T09:30:00.000Z')
const mime: Record<ResourceCategory, string> = {
  document: 'text/html',
  stylesheet: 'text/css',
  script: 'application/javascript',
  font: 'font/woff2',
  xhr: 'application/json',
  image: 'image/webp',
  media: 'video/mp4',
  other: 'application/octet-stream',
}

function catalog(index: number, fast: boolean): Spec {
  const kind = index % 10
  const slot = index % 15
  const start = 820 + Math.floor(index / 14) * 390 + slot * 25
  const wait = 48 + ((index * 31) % 215)
  const size = 8000 + ((index * 5371) % 79000)
  const common = {
    start: Math.round(start * (fast ? 0.57 : 1)),
    wait: Math.round(wait * (fast ? 0.62 : 1)),
    size,
    download: Math.round((80 + ((index * 3) % 165)) * (fast ? 0.54 : 1)),
  }
  const hash = fast ? '83ea2f' : '00a8c6'
  if (kind <= 3)
    return {
      ...common,
      domain: 'img',
      type: 'image',
      path: '/catalog/product-' + index + (fast ? '.webp' : '.jpg'),
      size: fast ? Math.floor(size * 0.62) : size,
    }
  if (kind <= 5)
    return {
      ...common,
      domain: 'cdn',
      type: 'script',
      path: '/assets/widget-' + index + '.' + hash + '.js',
    }
  if (kind === 6)
    return {
      ...common,
      domain: 'cdn',
      type: 'stylesheet',
      path: '/css/section-' + index + '.' + hash + '.css',
      size: 9500 + index * 100,
    }
  if (kind === 7)
    return {
      ...common,
      domain: 'api',
      type: 'xhr',
      path: '/v1/products?collection=' + index + '&v=' + (fast ? 2 : 1),
      size: 4096,
    }
  if (kind === 8)
    return {
      ...common,
      domain: 'img',
      type: 'image',
      path: '/icons/feature-' + index + '.svg',
      size: 1200 + index * 12,
    }
  if (index === 89 && fast)
    return { ...common, domain: 'cdn', type: 'font', path: '/fonts/mono.woff2' }
  return {
    ...common,
    domain: 'stats',
    type: 'xhr',
    path: '/events?section=' + index,
    size: 185,
    status: !fast && index === 49 ? 503 : 200,
  }
}

function storefront(fast: boolean): Spec[] {
  const hash = fast ? '9f8e7d' : 'a1b2c3'
  const specs: Spec[] = [
    {
      domain: 'shop',
      type: 'document',
      path: '/',
      size: 62500,
      start: 0,
      wait: fast ? 105 : 402,
      download: fast ? 35 : 129,
      connect: true,
    },
    {
      domain: 'cdn',
      type: 'stylesheet',
      path: '/assets/app.' + hash + '.css',
      size: fast ? 81000 : 281000,
      start: fast ? 250 : 673,
      wait: fast ? 72 : 189,
      download: fast ? 56 : 550,
      blocking: !fast,
      connect: true,
    },
    {
      domain: 'cdn',
      type: 'script',
      path: '/assets/main.' + hash + '.js',
      size: fast ? 328000 : 827000,
      start: fast ? 272 : 682,
      wait: fast ? 80 : 437,
      download: fast ? 228 : 1506,
      blocking: !fast,
    },
    {
      domain: 'cdn',
      type: 'script',
      path: '/assets/vendor-' + hash + '.js',
      size: fast ? 230000 : 472000,
      start: fast ? 280 : 714,
      wait: fast ? 70 : 205,
      download: fast ? 139 : 912,
      blocking: !fast,
    },
    {
      domain: 'fonts',
      type: 'font',
      path: '/inter-latin.woff2',
      size: 49050,
      start: fast ? 351 : 822,
      wait: fast ? 55 : 189,
      download: fast ? 76 : 130,
      connect: true,
    },
    {
      domain: 'img',
      type: 'image',
      path: fast ? '/images/hero.webp' : '/images/hero.png',
      size: fast ? 186400 : 2621440,
      start: fast ? 330 : 900,
      wait: fast ? 92 : 397,
      download: fast ? 210 : 3140,
      connect: true,
    },
    {
      domain: 'api',
      type: 'xhr',
      path: '/v1/recommendations',
      size: 70200,
      start: fast ? 440 : 915,
      wait: fast ? 127 : 1620,
      download: fast ? 46 : 154,
      connect: true,
    },
    {
      domain: 'api',
      type: 'xhr',
      path: '/v1/products/204/reviews',
      size: 15940,
      start: fast ? 523 : 960,
      wait: fast ? 326 : 142,
      download: 54,
    },
    {
      domain: 'api',
      type: 'xhr',
      path: '/v1/cart?session=demo-session&currency=USD',
      size: 2400,
      start: fast ? 551 : 1000,
      wait: fast ? 92 : 1011,
      download: fast ? 15 : 30,
    },
    {
      domain: 'api',
      type: 'xhr',
      path: '/v1/catalog?locale=en&cb=' + (fast ? '423' : '165'),
      size: 89200,
      start: fast ? 620 : 1040,
      wait: fast ? 134 : 1264,
      download: fast ? 75 : 217,
    },
    {
      domain: 'cdn',
      type: 'script',
      path: '/assets/checkout.' + hash + '.js',
      size: fast ? 95000 : 330000,
      start: fast ? 635 : 1100,
      wait: fast ? 84 : 760,
      download: fast ? 78 : 819,
    },
    {
      domain: 'img',
      type: 'image',
      path: '/images/logo.svg',
      size: 6160,
      start: fast ? 402 : 1260,
      wait: fast ? 40 : 80,
      download: fast ? 25 : 40,
    },
  ]
  for (let i = specs.length; i < (fast ? 95 : 120); i++) {
    if (i === 96 || i === 98)
      specs.push({
        domain: 'api',
        type: 'xhr',
        path: '/v1/recommendations',
        start: i * 27,
        wait: 795,
        download: 165,
        size: 70200,
      })
    else if (i === 101)
      specs.push({
        domain: 'img',
        type: 'image',
        path: '/images/discontinued.jpg',
        start: 3290,
        wait: 121,
        download: 2,
        size: 54,
        status: 404,
      })
    else if (i === 12 && !fast) {
      // A mid-sized catalog image crosses the strict budget but passes the standard check.
      specs.push({ ...catalog(i, false), size: 168400 })
    } else specs.push(catalog(i, fast))
  }
  return specs
}

function entry(spec: Spec, index: number, fast: boolean) {
  const { type, domain, path, start, size, wait, download } = spec
  const httpVersion =
    domain === 'stats' && !fast
      ? 'http/1.1'
      : domain === 'img' || (fast && domain === 'cdn')
        ? 'h3'
        : 'h2'
  const status = spec.status ?? 200
  const mimeType = path.endsWith('.svg')
    ? 'image/svg+xml'
    : path.endsWith('.png')
      ? 'image/png'
      : path.endsWith('.jpg')
        ? 'image/jpeg'
        : mime[type]
  const isStatic = ['image', 'script', 'stylesheet', 'font'].includes(type)
  const compressed = (fast || index % 5 === 4) && /json|javascript|text|svg/.test(mimeType)
  const bodySize = compressed ? Math.round(size * 0.32) : size
  const requestHeaders = [{ name: 'Accept', value: mimeType }]
  if (index === 8 || index === 6) {
    requestHeaders.push(
      { name: 'Authorization', value: 'Bearer demo-only' },
      { name: 'Cookie', value: 'cart=sample' },
    )
  }
  const headers = [
    { name: 'Content-Type', value: mimeType },
    { name: 'Content-Length', value: String(bodySize) },
  ]
  if (!fast) {
    headers.push({ name: 'Server', value: 'nginx/1.24' })
    if (domain === 'cdn') headers.push({ name: 'X-Cache', value: 'Miss from cloudfront' })
  }
  if (compressed) headers.push({ name: 'Content-Encoding', value: fast ? 'br' : 'gzip' })
  if (fast || index % 3 !== 0)
    headers.push({
      name: 'Cache-Control',
      value: isStatic ? 'public, max-age=31536000, immutable' : 'private, no-store',
    })
  if (index === 8) headers.push({ name: 'Set-Cookie', value: 'cart=sample; SameSite=Strict' })
  const dns = spec.connect ? (fast ? 15 : 56) : 0
  const connect = spec.connect ? (fast ? 65 : 204) : 0
  const blocked = fast ? 3 : 8 + (index % 17)
  const send = 2
  const url = 'https://' + domain + '.orbit.example' + path
  return {
    startedDateTime: new Date(epoch + start).toISOString(),
    pageref: 'store',
    time: blocked + dns + connect + send + wait + download,
    _resourceType: type,
    _renderBlocking: spec.blocking ? 'blocking' : 'non_blocking',
    request: {
      method: 'GET',
      url,
      httpVersion,
      headers: requestHeaders,
      cookies: [],
      queryString: Array.from(new URL(url).searchParams, ([name, value]) => ({ name, value })),
      headersSize: 98,
      bodySize: 0,
    },
    response: {
      status,
      statusText: status === 200 ? 'OK' : status === 404 ? 'Not Found' : 'Service Unavailable',
      headers,
      cookies: [],
      httpVersion,
      content: { mimeType, size },
      redirectURL: '',
      headersSize: 182,
      bodySize,
      _transferSize: bodySize + 182,
    },
    cache: {},
    timings: {
      blocked,
      dns,
      connect,
      ssl: spec.connect ? (fast ? 40 : 128) : 0,
      send,
      wait,
      receive: download,
    },
  }
}

/** Deliberately imported by the worker only. No large fixture is shipped in the page bundle. */
export function demoArchive(id: DemoId): string {
  const fast = id === 'fast'
  const stress = id === 'stress'
  const preset = demos.find((d) => d.id === id)!
  const specs = stress
    ? Array.from({ length: preset.count }, (_, i) => ({
        ...catalog(i, false),
        start: Math.floor(i / 10) * 12 + (i % 10),
        wait: 10 + ((i * 7) % 710),
        connect: i % 97 === 0,
      }))
    : storefront(fast)
  const entries = specs.map((s, i) => entry(s, i, fast))
  entries.sort((a, b) => a.startedDateTime.localeCompare(b.startedDateTime))
  return JSON.stringify({
    log: {
      version: '1.2',
      creator: { name: 'HAR Lens', version: '1' },
      pages: [
        {
          id: 'store',
          startedDateTime: new Date(epoch).toISOString(),
          title: preset.name,
          pageTimings: {
            onContentLoad: stress ? 2100 : fast ? 610 : 2440,
            onLoad: stress ? 11800 : fast ? 1890 : 4680,
          },
        },
      ],
      entries,
    },
  })
}
