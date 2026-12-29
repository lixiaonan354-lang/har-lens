import { test, expect, button, clipboard, downloaded } from './fixtures'

test('cancels the stress sample, then exits the tour and restores the user session', async ({
  page,
}) => {
  await page.goto('./?demo=fast')
  const title = page.locator('.record-title')
  await expect(title).toContainText('Optimized E-Commerce v2')
  await button(page, 'Interactive showcase tour').first().click()
  const tour = page.locator('.tour-card')
  await button(tour, 'Next').click()
  await expect(page.locator('.inspector')).toContainText('1620 ms')
  // Stall this job so the test never races the real parser on fast machines.
  await page.route(
    '**/harParser.worker-*.js',
    (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: 'self.onmessage = () => {}',
      }),
    { times: 1 },
  )
  const started = page.waitForEvent('worker', (worker) => worker.url().includes('harParser.worker'))
  await button(tour, 'Try 10,000 requests').click()
  const worker = await started
  const stopped = worker.waitForEvent('close')
  await expect(page.getByRole('progressbar')).toBeVisible()
  await page.keyboard.press('Escape')
  await stopped
  await expect(page.getByRole('progressbar')).toHaveCount(0)
  await expect(tour).toContainText('Follow the slowest phase')
  await button(tour, 'Exit tour').click()
  await expect(tour).toHaveCount(0)
  await expect(title).toContainText('Optimized E-Commerce v2')
  await expect(page.locator('.metrics')).toContainText('95')
})

test('walks all four steps including stress, live settings, snippet copy and export', async ({
  page,
}) => {
  await page.goto('./')
  await button(page, 'Start showcase tour').click()
  const tour = page.locator('.tour-card')
  await expect(tour).toContainText('120 requests')
  await button(tour, 'Next').click()
  await expect(page.locator('.inspector')).toContainText('1620 ms')
  await button(tour, 'Try 10,000 requests').click()
  await expect(page.locator('.map-heading')).toContainText('10,000')
  await page.locator('.scroll-viewport').evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await expect(page.locator('[data-index="9999"]')).toBeVisible()
  await button(page.locator('.tour-stress'), 'Next').click()
  for (const mode of ['Relaxed', 'Strict', 'Standard']) {
    await button(tour, mode).click()
    await expect(
      page.locator('.diagnostics .audit-profiles').getByText(mode, { exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
  }
  await tour.getByRole('switch').click()
  await expect(tour).toContainText('Score 36 → 47')
  await expect(page.locator('[data-projected-score]')).toHaveText('47')
  await button(tour, 'Copy Fix Snippet').click()
  await expect.poll(() => clipboard(page)).toContain('gzip_types')
  expect(await clipboard(page)).toEqual(await page.locator('.fix-snippet code').innerText())
  await button(tour, 'Next').click()
  const md = await downloaded(page, button(tour, 'Export Diff Markdown'), 'har-lens-diff.md')
  expect(md).toContain('TTFB +184 ms')
  await button(tour, 'Finish').click()
  await expect(page.locator('.regression-hint')).toBeVisible()
  await expect(tour).toHaveCount(0)
})

test('handles slow tab loading and restores the empty workspace on Escape', async ({ page }) => {
  await page.route('**/Waterfall-*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 450))
    await route.continue()
  })
  await page.goto('./?tour=1')
  const tour = page.locator('.tour-card')
  await button(tour, 'Next').click()
  await page.setViewportSize({ width: 390, height: 800 })
  await expect(page.locator('.tour-spotlight')).toBeVisible()
  await expect(button(tour, 'Next')).toBeEnabled()
  await page.keyboard.press('Escape')
  await expect(page.locator('.tour-btn')).toBeVisible()
  await expect(tour).toHaveCount(0)
})
