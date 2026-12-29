// The build replaces the two placeholders. Scope the cache to one app on a shared Pages origin.
const scope = self.registration.scope
const prefix = 'har-lens:' + scope + ':'
const version = prefix + '__REVISION__'
const manifest = '__PRECACHE__'
const files = new Set(manifest.map((name) => new URL(name, scope).href))
const home = new URL('index.html', scope).href

async function saveAssets() {
  // addAll commits only if every tab, worker, font and icon was fetched successfully.
  const requests = Array.from(
    files,
    (url) => new Request(url, { cache: 'reload', redirect: 'error' }),
  )
  const cache = await caches.open(version)
  await cache.addAll(requests)
}

self.addEventListener('install', (event) => {
  event.waitUntil(saveAssets())
})

// A phone may evict Cache Storage independently of the registration.
// Only the active worker knows the exact asset list for its application version.
self.addEventListener('message', (event) => {
  const port = event.ports[0]
  if (!port || !event.source?.url?.startsWith(scope)) return
  if (event.data !== 'check-build' && event.data !== 'repair-build') return
  event.waitUntil(
    (async () => {
      try {
        const stored = (await caches.has(version)) ? await (await caches.open(version)).keys() : []
        const urls = new Set(stored.map((request) => request.url))
        const complete = manifest.every((name) => urls.has(new URL(name, scope).href))
        if (!complete && event.data === 'repair-build') {
          await saveAssets()
          port.postMessage(true)
        } else port.postMessage(complete)
      } catch {
        port.postMessage(false)
      }
    })(),
  )
})

self.addEventListener('activate', (event) => {
  // Deliberately avoid skipWaiting. Open tabs may still need their previous lazy chunks.
  event.waitUntil(
    (async () => {
      const keys = await caches.keys()
      await Promise.all(
        keys
          .filter((key) => key.startsWith(prefix) && key !== version)
          .map((key) => caches.delete(key)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  let key = request.url
  if (request.mode === 'navigate') {
    const url = new URL(key)
    url.search = ''
    url.hash = ''
    if (url.href !== scope && url.href !== home) return
    key = home
  }
  if (!files.has(key)) return
  // A cache miss goes to the network without storing the response or a user's query string.
  event.respondWith(caches.match(key, { cacheName: version }).then((hit) => hit ?? fetch(request)))
})
