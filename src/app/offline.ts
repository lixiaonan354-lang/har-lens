export type OfflineStatus = 'available' | 'checking' | 'saving' | 'ready' | 'error'

function scope() {
  return new URL('./', document.baseURI).href
}
function cachePrefix() {
  return 'har-lens:' + scope() + ':'
}
async function registration() {
  const current = await navigator.serviceWorker.getRegistration(scope())
  return current?.scope === scope() && current.active?.scriptURL === scope() + 'sw.js'
    ? current
    : null
}

function checkBuild(active: ServiceWorker, repair = false) {
  return new Promise<boolean>((resolve) => {
    const { port1, port2 } = new MessageChannel()
    const finish = (ready: boolean) => {
      window.clearTimeout(timer)
      port1.close()
      resolve(ready)
    }
    const timer = window.setTimeout(() => finish(false), repair ? 30_000 : 4_000)
    port1.onmessage = (event) => finish(event.data === true)
    port1.onmessageerror = () => finish(false)
    try {
      active.postMessage(repair ? 'repair-build' : 'check-build', [port2])
    } catch {
      finish(false)
    }
  })
}

export async function hasOfflineCopy(): Promise<boolean> {
  const active = (await registration())?.active
  return active ? checkBuild(active) : false
}

export async function saveOfflineCopy() {
  const active = (await registration())?.active
  if (active) {
    if (!(await checkBuild(active, true))) throw new Error('Could not restore offline assets')
    return
  }
  const reg = await navigator.serviceWorker.register('./sw.js', {
    scope: './',
    updateViaCache: 'none',
  })
  const worker = reg.installing ?? reg.waiting ?? reg.active
  if (!worker) throw new Error('Service worker unavailable')
  await new Promise<void>((resolve, reject) => {
    const stop = (ok: boolean) => {
      window.clearTimeout(timeout)
      worker.removeEventListener('statechange', check)
      if (ok) resolve()
      else reject(new Error('Installation did not finish'))
    }
    const check = () => {
      if (worker.state === 'activated') stop(true)
      else if (worker.state === 'redundant') stop(false)
    }
    const timeout = window.setTimeout(() => stop(false), 30_000)
    worker.addEventListener('statechange', check)
    check()
  })
  if (!(await hasOfflineCopy())) throw new Error('Browser storage unavailable')
}

export async function removeOfflineCopy() {
  const current = await registration()
  await current?.unregister()
  const keys = await caches.keys()
  await Promise.all(
    keys.filter((key) => key.startsWith(cachePrefix())).map((key) => caches.delete(key)),
  )
}
