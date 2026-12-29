/** Reproducible production measurements. All instrumentation lives in this runner. */
import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises'
import { extname } from 'node:path'
import { gzipSync } from 'node:zlib'
import { createServer } from 'node:http'
import { availableParallelism, arch, platform, release } from 'node:os'
import { once } from 'node:events'
import { strict as assert } from 'node:assert'
import { demoArchive } from '../src/features/demo/generate.ts'
import { normalizeEntry } from '../src/features/parser/normalize.ts'
import { overviewHighlights } from '../src/features/dashboard/highlights.ts'

const count = Number(process.env.BENCH_RUNS ?? 5)
if (!Number.isInteger(count) || count < 3 || count > 21)
  throw new Error('Set BENCH_RUNS to a whole number between 3 and 21.')
const viewport = { width: 1440, height: 900 }
const frames = 180
const stride = 84
const base = '/har-lens/'
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
}

// Serve the production manifest from memory under an ephemeral loopback port. No Vite transforms.
async function staticBuild() {
  const files = new Map()
  for (const name of await readdir('dist', { recursive: true })) {
    const type = types[extname(name)]
    if (type)
      files.set(base + name.replaceAll('\\', '/'), { type, bytes: await readFile('dist/' + name) })
  }
  const entry = files.get(base + 'index.html')
  assert.ok(entry, 'Run npm run build first')
  files.set(base, entry)
  const server = createServer((req, res) => {
    const file = files.get(req.url.split('?')[0])
    if (!file) {
      res.writeHead(404).end()
      return
    }
    res.writeHead(200, { 'Content-Type': file.type, 'Cache-Control': 'no-store' }).end(file.bytes)
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port + base
  return { server, url, files }
}

// Time worker-reported parsing, UI readiness and CPU-side canvas commands separately.
// The worker and the app receive the exact production messages.
function observePage() {
  const report = { active: 0, complete: 0, paints: [], started: 0, ready: 0 }
  window.__bench = report
  window.Worker = class ObservedWorker extends Worker {
    constructor(...args) {
      super(...args)
      report.active++
      this.addEventListener('message', ({ data }) => {
        if (data.kind !== 'complete') return
        const { parseTimeMs, fileSizeBytes, totalRequests } = data.info.summary
        Object.assign(report, { parseTimeMs, fileSizeBytes, totalRequests })
        report.complete++
      })
    }
    terminate() {
      report.active--
      super.terminate()
    }
  }
  document.addEventListener(
    'click',
    (e) => {
      if (!e.target.closest('.demo-card.stress')) return
      report.started = performance.now()
      const observer = new MutationObserver(() => {
        if (!document.querySelector('.metrics')) return
        observer.disconnect()
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            report.ready = performance.now()
          }),
        )
      })
      observer.observe(document.body, { subtree: true, childList: true })
    },
    true,
  )
  const proto = CanvasRenderingContext2D.prototype
  const clear = proto.clearRect,
    dash = proto.setLineDash
  const starts = new WeakMap()
  proto.clearRect = function (...args) {
    if (report.tracking && this.canvas.classList.contains('waterfall-canvas'))
      starts.set(this, performance.now())
    return clear.apply(this, args)
  }
  proto.setLineDash = function (segments) {
    const result = dash.call(this, segments)
    if (!segments.length && starts.has(this)) {
      report.paints.push(performance.now() - starts.get(this))
      starts.delete(this)
    }
    return result
  }
}

async function scrollRun({ frames, stride }) {
  const log = window.__bench
  const box = document.querySelector('.scroll-viewport')
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
  const elapsed = []
  const rowHeight = box.querySelector('.request-row').getBoundingClientRect().height
  let maxNodes = 0,
    uncovered = 0
  log.tracking = true
  let previous = await frame()
  for (let n = 1; n <= frames; n++) {
    box.scrollTop = n * stride
    const current = await frame()
    elapsed.push(current - previous)
    previous = current
    const rows = box.querySelectorAll('.request-row')
    const first = Number(rows[0].dataset.index)
    const last = Number(rows[rows.length - 1].dataset.index)
    maxNodes = Math.max(maxNodes, rows.length)
    if (
      first * rowHeight > box.scrollTop ||
      (last + 1) * rowHeight < box.scrollTop + box.clientHeight
    )
      uncovered++
  }
  await frame()
  log.tracking = false
  box.scrollTop = box.scrollHeight
  return { elapsed, maxNodes, uncovered, paints: log.paints }
}

const round = (n) => Number(n.toFixed(2))
function percentile(values, p) {
  const sorted = values.slice().sort((a, b) => a - b)
  assert.ok(sorted.length, 'No observations')
  return sorted[Math.ceil(p * sorted.length) - 1]
}
async function retainedHeap(client) {
  await client.send('HeapProfiler.collectGarbage')
  return (await client.send('Runtime.getHeapUsage')).usedSize
}

function watchPage(page) {
  const faults = []
  page.on('pageerror', (err) => faults.push(err.message))
  page.on('response', (r) => {
    if (r.status() >= 400) faults.push(r.url())
  })
  page.on('console', (m) => {
    if (['error', 'warning'].includes(m.type())) faults.push(m.text())
  })
  return faults
}

async function sample(browser, url) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    locale: 'en-US',
    reducedMotion: 'reduce',
  })
  try {
    await context.addInitScript(observePage)
    const page = await context.newPage()
    const faults = watchPage(page)
    const client = await context.newCDPSession(page)
    await page.goto(url)
    await page.locator('.demo-card.stress').waitFor()
    await page.evaluate(() => document.fonts.ready)
    const before = await retainedHeap(client)
    await page.locator('.demo-card.stress').click()
    await page.waitForFunction(() => window.__bench.ready > 0)
    const info = await page.evaluate(() => window.__bench)
    assert.equal(info.totalRequests, 10_000)
    assert.equal(info.complete, 1)
    assert.equal(info.active, 0, 'Parser should terminate before overview render')
    await page.getByRole('button', { name: 'Waterfall', exact: true }).click()
    await page.locator('.request-row[data-index="0"]').waitFor()
    await page.locator('.scroll-viewport').scrollIntoViewIfNeeded()
    await page.evaluate(() => document.fonts.ready)
    const after = await retainedHeap(client)
    const { elapsed, maxNodes, uncovered, paints } = await page.evaluate(scrollRun, {
      frames,
      stride,
    })
    await page.locator('.request-row[data-index="9999"]').waitFor()
    assert.equal(uncovered, 0, 'A scroll frame exposed a gap')
    assert.ok(paints.length > 10 && maxNodes < 64, 'Virtualization or canvas did not run')
    assert.deepEqual(faults, [])
    return {
      requests: info.totalRequests,
      inputBytes: info.fileSizeBytes,
      parseMs: round(info.parseTimeMs),
      clickToOverviewMs: round(info.ready - info.started),
      retainedMainHeapMiB: round((after - before) / 1024 ** 2),
      fps: round((1000 * elapsed.length) / elapsed.reduce((a, b) => a + b, 0)),
      p95FrameMs: round(percentile(elapsed, 0.95)),
      framesOver25ms: elapsed.filter((t) => t > 25).length,
      canvasPaints: paints.length,
      p95CanvasMs: round(percentile(paints, 0.95)),
      maxNodes,
      uncovered,
    }
  } finally {
    await context.close()
  }
}

// Only the ranking and byte aggregation are timed. Both algorithms see the
// same normalized rows. Alternate the order within each pair of observations.
function sampleHighlights() {
  const rows = JSON.parse(demoArchive('stress')).log.entries.map((raw, index) =>
    normalizeEntry(raw, String(index + 1), 0),
  )
  assert.equal(rows.length, 10000)
  const sortBoth = () => ({
    slowest: [...rows].sort((a, b) => b.durationMs - a.durationMs).slice(0, 5),
    largest: [...rows].sort((a, b) => b.transferSize - a.transferSize).slice(0, 5),
    encodedBytes: rows.reduce((total, row) => total + row.encodedSize, 0),
  })
  const selectBoth = () => overviewHighlights(rows)
  const expected = sortBoth()
  assert.deepEqual(selectBoth(), expected)

  const fullSortMs = [],
    onePassMs = []
  const measure = (fn, list) => {
    const start = performance.now()
    const result = fn()
    list.push(round(performance.now() - start))
    assert.deepEqual(result, expected)
  }
  for (let i = 0; i < 26; i++) {
    if (i % 2) measure(sortBoth, fullSortMs)
    measure(selectBoth, onePassMs)
    if (!(i % 2)) measure(sortBoth, fullSortMs)
  }
  const warmups = 5
  return { warmups, fullSortMs: fullSortMs.slice(warmups), onePassMs: onePassMs.slice(warmups) }
}

// Measure the synchronous work of a real selection handler, React commit and
// forced layout. Paint, input hardware, network and animation time are excluded.
async function compareRun({ actions, warmups }) {
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
  const panel = document.querySelector('.inspector')
  const list = document.querySelector('.scroll-viewport')
  const canvas = list.querySelector('.waterfall-canvas')
  const change = panel.querySelector('button[aria-label="Next request"]')
  const swap = panel.querySelector('.compare-swap')
  const identity = () => panel.querySelector('[data-side=B] .compare-number').textContent
  async function timings(button) {
    const samples = []
    for (let i = 0; i < actions + warmups; i++) {
      await frame()
      const previous = identity()
      const start = performance.now()
      button.click()
      await Promise.resolve()
      const current = identity()
      panel.getBoundingClientRect()
      const elapsed = performance.now() - start
      if (current === previous) throw new Error('Comparison selection did not change')
      // Verify outside the timed region. Swaps after 55 steps exceed overscan.
      const selected = list.querySelector('.request-row[data-side=B]')
      if (Number(selected?.dataset.index) + 1 !== Number(current.slice(1)))
        throw new Error('Waterfall selection is a frame behind the inspector')
      const box = list.getBoundingClientRect()
      const bottom = box.bottom - parseFloat(getComputedStyle(list).paddingBottom)
      const chart = canvas.getBoundingClientRect()
      if (chart.top > box.top + 1 || chart.bottom < bottom - 1)
        throw new Error('Jump left a gap in the waterfall')
      if (i >= warmups) samples.push(elapsed)
    }
    return samples
  }
  return { change: await timings(change), swap: await timings(swap) }
}

const phone = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  actions: 50,
  warmups: 5,
}
async function phoneSample(browser, url) {
  const context = await browser.newContext({
    viewport: phone.viewport,
    deviceScaleFactor: phone.deviceScaleFactor,
    isMobile: true,
    hasTouch: true,
    locale: 'en-US',
    reducedMotion: 'reduce',
  })
  try {
    const page = await context.newPage()
    const faults = watchPage(page)
    await page.goto(url + '?demo=stress')
    await page.locator('.request-row[data-index="0"]').tap()
    await page.locator('.inspector').getByRole('button', { name: 'Compare', exact: true }).tap()
    await page.locator('.request-row[data-index="1"]').tap()
    await page.locator('.compare-swap').waitFor()
    await page.evaluate(() => document.fonts.ready)
    const { change, swap } = await page.evaluate(compareRun, phone)
    assert.deepEqual(faults, [])
    return {
      changeMedianMs: round(percentile(change, 0.5)),
      changeP95Ms: round(percentile(change, 0.95)),
      swapMedianMs: round(percentile(swap, 0.5)),
      swapP95Ms: round(percentile(swap, 0.95)),
    }
  } finally {
    await context.close()
  }
}

async function run(browser, url) {
  return { ...(await sample(browser, url)), ...(await phoneSample(browser, url)) }
}

function sizes(files) {
  const report = {}
  const html = files.get(base + 'index.html').bytes.toString()
  const entryPaths = [...html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+\.(?:js|css))"/g)].map(
    (m) => base + m[1],
  )
  const stat = (names) => {
    const items = names.map((name) => files.get(name).bytes)
    return {
      bytes: items.reduce((n, b) => n + b.length, 0),
      gzipBytes: items.reduce((n, b) => n + gzipSync(b, { level: 9 }).length, 0),
    }
  }
  for (const ext of ['js', 'css']) {
    const names = entryPaths.filter((p) => p.endsWith('.' + ext))
    assert.ok(names.length)
    report['entry' + ext.toUpperCase()] = stat(names)
  }
  report.allJavaScript = stat(
    [...files.keys()].filter((p) => p.endsWith('.js') && p.startsWith(base + 'assets/')),
  )
  report.fonts = stat([...files.keys()].filter((p) => p.endsWith('.woff2')))
  report.portable = stat([base + 'HAR-Lens.html'])
  return report
}

const { server, url, files } = await staticBuild()
let browser
try {
  const executablePath =
    process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  browser = await chromium.launch({ executablePath })
  const environment = {
    chromium: browser.version(),
    node: process.version,
    platform: platform(),
    arch: arch(),
    osRelease: release(),
    availableParallelism: availableParallelism(),
    viewport,
    dpr: 1,
    cpuMax: await readFile('/sys/fs/cgroup/cpu.max', 'utf8')
      .then((s) => s.trim())
      .catch(() => undefined),
    memoryMax: await readFile('/sys/fs/cgroup/memory.max', 'utf8')
      .then((s) => s.trim())
      .catch(() => undefined),
  }
  const bundles = sizes(files)
  console.log('Warmup', await run(browser, url))
  const runs = []
  for (let i = 0; i < count; i++) {
    const result = await run(browser, url)
    runs.push(result)
    console.log('Run', i + 1, JSON.stringify(result))
  }
  const medians = Object.fromEntries(
    Object.keys(runs[0]).map((k) => [
      k,
      percentile(
        runs.map((run) => run[k]),
        0.5,
      ),
    ]),
  )
  const highlights = sampleHighlights()
  const output = {
    environment,
    frames,
    stride,
    phone,
    warmups: 1,
    runs,
    medians,
    highlights,
    bundles,
  }
  console.log('Overview median ms', {
    fullSort: percentile(highlights.fullSortMs, 0.5),
    onePass: percentile(highlights.onePassMs, 0.5),
  })
  await mkdir('.cache', { recursive: true })
  await writeFile('.cache/benchmark.json', JSON.stringify(output, null, 2) + '\n')
  console.log('Medians', medians)
  console.log('Production assets', bundles)
  console.log('Full results saved to .cache/benchmark.json')
} finally {
  await browser?.close()
  server.close()
}
