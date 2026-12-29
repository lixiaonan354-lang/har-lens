import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { test, expect, button } from './fixtures'

test('runs the single HTML file with no network or external assets', async ({
  page,
  context,
  browserName,
  baseURL,
}) => {
  const path = resolve('dist/HAR-Lens.html')
  // Managed Chromium blocks file URLs. Exercise the exact file in an offline response there.
  // WebKit and GitHub-hosted runners navigate directly to disk.
  const fromDisk = browserName === 'webkit' || !!process.env.GITHUB_ACTIONS
  const file = fromDisk ? pathToFileURL(path).href : baseURL + 'HAR-Lens.html'
  if (!fromDisk)
    await page.route(file, (route) => route.fulfill({ path, contentType: 'text/html' }))
  const unexpected: string[] = []
  context.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith(file) && !/^(data|blob):/.test(url)) unexpected.push(url)
  })
  await context.setOffline(true)
  await page.goto(file)
  await expect(page.locator('.tour-btn')).toBeVisible()
  await expect(button(page, 'Offline access')).toHaveCount(0)
  const icon = page.locator('link[rel="icon"]')
  await expect(icon).toHaveAttribute('href', /^data:image\/svg\+xml;base64,/)
  expect(
    await icon.evaluate(async (node) => {
      const img = new Image()
      img.src = (node as HTMLLinkElement).href
      await img.decode()
      return img.naturalWidth
    }),
  ).toBeGreaterThan(0)
  await button(page, 'Compare requests').click()
  await expect(page.locator('.compare-head')).toContainText('B took 1.76 s less')
  await button(page, 'Close inspector').click()
  await button(page, 'Close recording').click()
  await page.locator('.demo-card.stress').click()
  await button(page, 'Waterfall').click()
  await expect(page.locator('.map-heading')).toContainText('10,000')
  await button(page, 'Diagnostics').click()
  await expect(page.locator('.score-meter strong')).toBeVisible()
  await button(page, 'Version Diff').click()
  await button(page, 'Compare Demo v1 vs v2').click()
  await expect(page.locator('.regression-hint')).toContainText('TTFB +184 ms')
  await button(page, 'Overview').click()
  await page.getByLabel('Import recording').setInputFiles({
    name: 'local.har',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        log: { entries: [{ request: { url: 'https://example.org/?token=secret' } }] },
      }),
    ),
  })
  await expect(page.locator('.record-title')).toContainText('local.har')
  expect(unexpected).toEqual([])
})
