import { button, expect, test } from './fixtures'

test('keeps the previous view while loading, supports changing direction and cancelling a delayed guide', async ({
  page,
}) => {
  const tools = /\/(Waterfall|ImportGuide)-[^/]+\.js$/
  let release = () => {}
  const paused = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route(tools, async (route) => {
    await paused
    await route.continue()
  })
  await page.goto('./?demo=slow')
  await expect(page.locator('.metrics')).toBeVisible()
  await button(page, 'Waterfall').click()
  await expect(page.locator('main')).toHaveAttribute('aria-busy', 'true')
  await expect(page.locator('.tool-loading')).toBeVisible()
  await expect(page.locator('.metrics')).toBeVisible()
  await button(page, 'Overview').click()
  await expect(page.locator('main')).toHaveAttribute('aria-busy', 'false')
  await button(page, 'Get started').click()
  await expect(page.getByRole('dialog', { name: 'Opening guide…' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  release()
  await page.waitForLoadState('networkidle')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.metrics')).toBeVisible()
  await button(page, 'Waterfall').click()
  await expect(page.locator('.request-row').first()).toBeVisible()
})

test('an unavailable tool keeps the recording and other tabs usable', async ({ page }) => {
  // Mimic a module that failed to load after deployment without a real network outage.
  await page.route(/\/(Waterfall|ImportGuide)-[^/]+\.js$/, (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: 'throw new Error("Simulated import failure")',
    }),
  )
  await page.goto('./?demo=slow')
  await expect(page.locator('.metrics')).toBeVisible()
  await page.getByRole('searchbox').fill('cart')
  await button(page, 'Waterfall').click()
  await expect(page.getByRole('alert')).toContainText('Couldn’t load this tool')
  await button(page, 'Get started').click()
  const modal = page.getByRole('dialog', { name: 'Couldn’t load this tool' })
  await expect(button(modal, 'Reload app')).toBeVisible()
  await button(modal, 'Close').click()
  await button(page, 'Overview').click()
  await expect(page.getByRole('searchbox')).toHaveValue('cart')
  await expect(page.locator('.record-title')).toContainText('Slow E-Commerce v1')
  await button(page, 'Diagnostics').click()
  await expect(page.locator('.score-meter strong')).toHaveText('36')
})

test('loads overview charts on demand and skips them for direct comparisons', async ({ page }) => {
  const charts: string[] = []
  page.on('request', (request) => {
    if (/\/Dashboard-[^/]+\.(js|css)$/.test(request.url())) charts.push(request.url())
  })
  await page.goto('./')
  await expect(button(page, 'Compare requests')).toBeVisible()
  expect(charts).toHaveLength(0)
  await button(page, 'Compare requests').click()
  await expect(page.locator('.compare-head')).toBeVisible()
  expect(charts).toHaveLength(0)
  await page.goto('./?demo=compare')
  await expect(page.locator('.compare-head')).toBeVisible()
  expect(charts).toHaveLength(0)
  await page.goto('./?demo=diff')
  await expect(page.locator('.regression-hint')).toBeVisible()
  expect(charts).toHaveLength(0)
  await button(page, 'Overview').click()
  await expect(page.locator('.metrics')).toBeVisible()
  expect(charts.some((name) => name.endsWith('.js'))).toBe(true)
})
