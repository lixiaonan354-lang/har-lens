import type { NameValue, NormalizedEntry, ResourceCategory } from '../../shared/types/har.ts'
import { protectFields } from './privacyShield.ts'
import { nonNegative, normalizeTimings } from './timing.ts'

export function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}
export function timestamp(value: unknown): number {
  return typeof value === 'string' ? Date.parse(value) : NaN
}
function string(value: unknown, fallback = '') {
  return typeof value === 'string' ? value : fallback
}
function pairs(input: unknown): NameValue[] {
  if (!Array.isArray(input)) return []
  const result: NameValue[] = []
  for (const field of input) {
    const { name, value } = object(field)
    if (typeof name === 'string' && typeof value === 'string')
      result.push({ name, value: value.slice(0, 8192) })
  }
  return result
}

export function categorize(hint: string, mime: string, path: string): ResourceCategory {
  switch (hint.toLowerCase()) {
    case 'xhr':
    case 'fetch':
    case 'xmlhttprequest':
      return 'xhr'
    case 'stylesheet':
      return 'stylesheet'
    case 'script':
      return 'script'
    case 'document':
      return 'document'
    case 'font':
      return 'font'
    case 'image':
      return 'image'
    case 'media':
      return 'media'
  }
  if (mime.includes('json')) return 'xhr'
  if (mime.startsWith('image/') || /\.(?:png|jpe?g|gif|bmp|webp|svg|avif|ico)$/i.test(path))
    return 'image'
  if (mime.includes('javascript') || mime.includes('ecmascript') || /\.[mc]?js$/i.test(path))
    return 'script'
  if (mime === 'text/css' || /\.css$/i.test(path)) return 'stylesheet'
  if (mime.includes('font') || /\.(?:woff2?|otf|ttf)$/i.test(path)) return 'font'
  if (/^(?:audio|video)\//.test(mime) || /\.(?:mp4|webm|mp3|wav)$/i.test(path)) return 'media'
  if (mime.includes('html') || /\.html?$/i.test(path)) return 'document'
  return 'other'
}

function protocol(value: string) {
  const normalized = value.toLowerCase()
  if (/^http\/2(?:\.0)?$|^h2-/.test(normalized)) return 'h2'
  if (/^http\/3(?:\.0)?$|^h3-|quic/.test(normalized)) return 'h3'
  return normalized || 'unknown'
}

/** Allowlist fields instead of forwarding arbitrary HAR extensions, postData or bodies. */
export function normalizeEntry(
  raw: unknown,
  id: string,
  startTimeMs: number,
): NormalizedEntry | null {
  const item = object(raw)
  const req = object(item.request)
  const res = object(item.response)
  const content = object(res.content)
  const rawUrl = string(req.url)
  if (!rawUrl) return null
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    return null
  }
  const supported = ['http:', 'https:', 'ws:', 'wss:'].includes(parsed.protocol)
  parsed.username = ''
  parsed.password = ''
  parsed.hash = ''
  const url = supported ? parsed.href : parsed.protocol + '[omitted]'
  const pathname = supported ? parsed.pathname : url
  const responseHeaders = pairs(res.headers)
  const requestHeaders = pairs(req.headers)
  const header = (key: string) =>
    responseHeaders.find((h) => h.name.toLowerCase() === key)?.value ?? ''
  const queryString =
    supported && parsed.search
      ? Array.from(parsed.searchParams, ([name, value]) => ({ name, value }))
      : pairs(req.queryString)
  const fields = { url, requestHeaders, responseHeaders, queryString }
  const { visible, count } = protectFields(fields)
  const mimeType =
    (string(content.mimeType) || header('content-type')).split(';')[0]?.trim().toLowerCase() ||
    'unknown'
  const resourceCategory = categorize(string(item._resourceType), mimeType, pathname)
  const timings = object(item.timings)
  const phases = normalizeTimings(timings, item.time)
  const encodedSize = nonNegative(
    res.bodySize,
    Math.max(0, nonNegative(content.size) - nonNegative(content.compression)),
  )
  const decodedSize = nonNegative(content.size, encodedSize)
  const status = nonNegative(res.status)
  const fallbackSize = nonNegative(res.headersSize) + (status === 304 ? 0 : encodedSize)
  const transferSize = nonNegative(res._transferSize, nonNegative(item._transferSize, fallbackSize))
  return {
    id,
    ...visible,
    ...(count ? { privateFields: fields } : {}),
    protectedCount: count,
    origin: supported ? parsed.origin : parsed.protocol,
    domain: supported ? parsed.host : parsed.protocol,
    pathname,
    method: string(req.method, 'GET').toUpperCase(),
    status,
    statusText: string(res.statusText),
    mimeType,
    resourceCategory,
    transferSize,
    encodedSize,
    decodedSize,
    startTimeMs,
    durationMs: phases.total,
    phases,
    hasWait: nonNegative(timings.wait, -1) >= 0,
    protocol: protocol(
      string(res.httpVersion) || string(req.httpVersion) || string(item._protocol),
    ),
    cacheControl: header('cache-control'),
    contentEncoding: header('content-encoding'),
    isRenderBlocking:
      item._renderBlocking === 'blocking' ||
      item._renderBlocking === true ||
      item._isRenderBlocking === true,
  }
}
