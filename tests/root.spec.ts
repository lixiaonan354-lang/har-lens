import { button, expect, test } from './fixtures'

test.use({ baseURL: 'http://127.0.0.1:4175/' })

test('loads the same build at a domain root with all three workers and local fonts', async ({
  page,
}) => {
  const workers = new Set<string>()
  page.on('worker', (worker) => {
    const path = new URL(worker.url()).pathname
    workers.add(path.split('.worker-')[0]!)
  })
  await page.goto('./?demo=stress')
  await expect(page.locator('.map-heading')).toContainText('10,000')
  await button(page, 'Diagnostics').click()
  await expect(page.locator('.score-meter strong')).toBeVisible()
  await button(page, 'Version Diff').click()
  await button(page, 'Compare Demo v1 vs v2').click()
  await expect(page.locator('.regression-hint')).toContainText('TTFB +184 ms')
  expect([...workers].sort()).toEqual(['/assets/diagnostics', '/assets/diff', '/assets/harParser'])
  expect(
    await page.evaluate(async () => {
      await document.fonts.ready
      return Array.from(document.fonts).some((font) => font.status === 'loaded')
    }),
  ).toBe(true)
})
