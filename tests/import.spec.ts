import { test, expect, button, clipboard } from './fixtures'

test('rejects invalid input, allows cancellation and recovers without replacing an open file', async ({
  page,
}) => {
  await page.goto('./?demo=fast')
  const title = page.locator('.record-title')
  await expect(title).toContainText('Optimized E-Commerce v2')
  const input = page.getByLabel('Import recording')
  const upload = (name: string, text: string) =>
    input.setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) })
  await upload('recording.txt', 'invalid')
  await expect(page.getByRole('alert')).toContainText('Choose a .har or .json')
  await button(page, 'Dismiss').click()
  await upload('incomplete.har', '{"log":{"entries":[')
  await expect(page.getByRole('alert')).toContainText('Invalid JSON')
  await button(page, 'Dismiss').click()
  let release: () => void = () => {}
  const resume = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(
    '**/harParser.worker-*.js',
    async (route) => {
      await resume
      await route.continue()
    },
    { times: 1 },
  )
  await upload('cancelled.har', '{}')
  await expect(page.getByRole('progressbar')).toBeVisible()
  await button(page, 'Cancel').click()
  release()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(title).toContainText('Optimized E-Commerce v2')
  await upload(
    'fresh.json',
    JSON.stringify({ log: { entries: [{ request: { url: 'https://shop.example/' } }] } }),
  )
  await expect(title).toContainText('fresh.json')
})

test('discards a 55 MiB body and restores only masked fields, even when the shield is off', async ({
  page,
}) => {
  await page.goto('./')
  const remember = page.getByLabel('Save masked history')
  await expect(remember).not.toBeChecked()
  await remember.check()
  // Generate a real File in the browser so that neither the repository nor the test transport contains a large fixture.
  const bytes = await page.getByLabel('Import recording').evaluate((element) => {
    const item = {
      startedDateTime: '2026-01-01T01:02:03.000Z',
      time: 108,
      request: {
        method: 'GET',
        url: 'https://store.example/items?token=query-canary&size=large',
        headers: [{ name: 'Authorization', value: 'Bearer header-canary' }],
      },
      response: {
        status: 200,
        headers: [{ name: 'Set-Cookie', value: 'id=cookie-canary' }],
        content: { size: 55 * 1024 ** 2, mimeType: 'text/plain', text: 'BODY_HERE' },
      },
      timings: { wait: 100, receive: 8 },
    }
    const [before, after] = JSON.stringify({ log: { version: '1.2', entries: [item] } }).split(
      'BODY_HERE',
    )
    const part = new Blob(['x'.repeat(1024 ** 2)])
    const file = new File(
      [before!, 'body-canary', ...Array<Blob>(55).fill(part), after!],
      'catalog.har',
      { type: 'application/json' },
    )
    const transfer = new DataTransfer()
    transfer.items.add(file)
    ;(element as HTMLInputElement).files = transfer.files
    element.dispatchEvent(new Event('change', { bubbles: true }))
    return file.size
  })
  expect(bytes).toBeGreaterThan(55 * 1024 ** 2)
  await expect(page.locator('.record-title')).toContainText('3 fields masked', { timeout: 30000 })
  await expect(page.locator('.session')).toContainText('catalog.har')
  await button(page, 'Waterfall').click()
  await page.locator('.request-row').click()
  const inspector = page.locator('.inspector')
  await button(inspector, 'Headers').click()
  await expect(inspector).not.toContainText('canary')
  await button(inspector, 'Privacy Shield on').click()
  await expect(inspector).toContainText('header-canary')
  await button(inspector, 'Summary').click()
  await button(inspector, 'Copy as cURL').click()
  await expect.poll(() => clipboard(page)).toContain('size=large')
  expect(await clipboard(page)).not.toContain('canary')
  const stored = await page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const request = indexedDB.open('har-lens-v1')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => {
          const db = request.result
          const get = db.transaction('datasets').objectStore('datasets').getAll()
          get.onsuccess = () => resolve(JSON.stringify(get.result))
          get.onerror = () => reject(get.error)
          db.close()
        }
      }),
  )
  expect(stored).toContain('[redacted]')
  expect(stored).not.toMatch(/canary|privateFields/)
  expect(stored.length).toBeLessThan(10000)
  await page.reload()
  await expect(remember).not.toBeChecked()
  await page.getByRole('switch', { name: 'Privacy Shield' }).click()
  await page.locator('.session button').first().click()
  await expect(page.locator('.record-title')).toContainText('Local snapshot')
  await button(page, 'Waterfall').click()
  await page.locator('.request-row').click()
  await button(inspector, 'Headers').click()
  await expect(button(inspector, 'Masked snapshot')).toBeDisabled()
  await expect(inspector).not.toContainText('canary')
  await page.keyboard.press('Escape')
  await button(page, 'Clear all').click()
  await expect(page.locator('.session')).toHaveCount(0)
  await page.reload()
  await expect(page.locator('.tour-btn')).toBeVisible()
  await expect(page.locator('.session')).toHaveCount(0)
})
