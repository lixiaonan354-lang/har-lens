export const practiceName = 'har-lens-practice.har'

/** A small, valid HAR 1.2 file. Every origin uses the reserved .example suffix. */
export function practiceArchive() {
  const start = Date.UTC(2026, 0, 1, 12)
  const resources = [
    ['index.html', 'text/html', 0, 64, 35, 14210],
    ['layout.css', 'text/css', 95, 42, 30, 9100],
    ['shop.js', 'application/javascript', 98, 87, 100, 92500],
    ['cover.webp', 'image/webp', 110, 52, 202, 185010],
    ['logo.svg', 'image/svg+xml', 120, 38, 10, 2020],
    ['products', 'application/json', 302, 840, 35, 4920],
  ] as const
  const entries = resources.map(([path, mimeType, offset, wait, receive, size]) => ({
    pageref: 'store',
    startedDateTime: new Date(start + offset).toISOString(),
    time: 1 + wait + receive,
    request: {
      method: 'GET',
      url: 'https://store.example/' + path,
      httpVersion: 'h2',
      cookies: [],
      headers: [],
      queryString: [],
      headersSize: -1,
      bodySize: 0,
    },
    response: {
      status: 200,
      statusText: 'OK',
      httpVersion: 'h2',
      cookies: [],
      headers: [{ name: 'Content-Type', value: mimeType }],
      content: { size, mimeType },
      redirectURL: '',
      headersSize: 136,
      bodySize: size,
    },
    cache: {},
    timings: { blocked: 0, dns: -1, connect: -1, ssl: -1, send: 1, wait, receive },
  }))
  return JSON.stringify(
    {
      log: {
        version: '1.2',
        creator: { name: 'HAR Lens', version: '1.0' },
        pages: [
          {
            id: 'store',
            startedDateTime: new Date(start).toISOString(),
            title: 'Practice store',
            pageTimings: { onContentLoad: 287, onLoad: 1178 },
          },
        ],
        entries,
      },
    },
    null,
    2,
  )
}
