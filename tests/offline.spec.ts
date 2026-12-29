import { button, expect, test } from './fixtures'

test('repairs a missing worker even if the offline index is still cached', async ({
  page,
  context,
}) => {
  await page.goto('./')
  await button(page, 'Offline access').click()
  const dialog = page.getByRole('dialog')
  await button(dialog, 'Enable offline access').click()
  await expect(dialog).toContainText('Ready to use offline')
  await button(dialog, 'Close').click()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  expect(
    await page.evaluate(async () => {
      const key = (await caches.keys()).find((name) => name.startsWith('har-lens:'))!
      const build = await caches.open(key)
      const worker = (await build.keys()).find((r) => r.url.includes('harParser.worker'))!
      return await build.delete(worker)
    }),
  ).toBe(true)
  await button(page, 'Offline access').click()
  await button(dialog, 'Enable offline access').click()
  await expect(dialog).toContainText('Ready to use offline')
  await context.setOffline(true)
  await page.goto('./?demo=slow')
  await expect(page.locator('.record-meta')).toContainText('6 fields masked')
})

test('keeps only opted-in build assets and runs every worker offline under a subpath', async ({
  page,
  context,
}) => {
  await page.goto('./?untrusted=example')
  await expect(button(page, 'Offline access')).toBeVisible()
  expect(await page.evaluate(() => caches.keys())).toEqual([])
  await page.evaluate(() => caches.open('another-app').then(() => undefined))
  await button(page, 'Offline access').click()
  const sheet = page.getByRole('dialog')
  await button(sheet, 'Enable offline access').click()
  await expect(sheet).toContainText('Ready to use offline')
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator('.demo-card.stress')).toBeVisible()
  await page.goto('./?demo=stress')
  await expect(page.locator('.map-heading')).toContainText('10,000')
  await button(page, 'Diagnostics').click()
  await expect(page.locator('.score-meter strong')).toBeVisible()
  await page.goto('./?demo=compare')
  await expect(page.locator('.compare-head')).toContainText('B took 1.76 s less')
  await page.goto('./index.html?demo=diff')
  await expect(page.locator('.regression-hint')).toContainText('TTFB +184 ms')
  await page.goto('./?tour=1')
  await expect(page.locator('.tour-card')).toContainText('120 requests')
  await button(page, 'Exit tour').click()
  await page.getByLabel('Import recording').setInputFiles({
    name: 'private-offline.har',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        log: { entries: [{ request: { url: 'https://private.example/?token=private-offline' } }] },
      }),
    ),
  })
  await expect(page.locator('.record-title')).toContainText('private-offline.har')
  const cached = await page.evaluate(async () => {
    const cacheNames = await caches.keys()
    const name = cacheNames.find((key) => key.startsWith('har-lens:'))
    if (!name) return []
    return (await (await caches.open(name)).keys()).map((request) => request.url)
  })
  expect(cached.filter((x) => x.includes('.worker-'))).toHaveLength(3)
  expect(
    cached.every((url) =>
      /^http:\/\/127\.0\.0\.1:\d+\/har-lens\/(?:index\.html|assets\/[\w.-]+|[\w-]+\.(png|webmanifest|svg))$/.test(
        url,
      ),
    ),
  ).toBe(true)
  await button(page, 'Offline access').click()
  await button(sheet, 'Remove offline copy').click()
  await expect(button(sheet, 'Enable offline access')).toBeEnabled()
  expect(await page.evaluate(() => caches.keys())).toEqual(['another-app'])
})
