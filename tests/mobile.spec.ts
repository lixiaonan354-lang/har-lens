import { test, expect, button } from './fixtures'

test.use({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
})

test('opens a sample from the timeline and uses the touch workspaces', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'Open a HAR file' })).toBeVisible()
  await expect(page.getByRole('navigation')).toHaveCSS('position', 'fixed')
  await page.locator('button.trace-record').filter({ hasText: 'recommendations' }).tap()
  const panel = page.locator('.inspector')
  await expect(panel).toContainText('1620 ms')
  await expect
    .poll(() => panel.evaluate((el) => Math.round(el.getBoundingClientRect().bottom)))
    .toBe(844)
  await button(page, 'Headers').tap()
  await expect(panel).toContainText('[redacted]')
  await button(page, 'Close inspector').tap()
  await button(page, 'Filters').tap()
  await button(page, 'XHR').tap()
  await page.locator('.filter-more').tap()
  await expect(page.locator('.type-chips')).toBeHidden()
  await button(page, 'Clear filters').tap()
  await button(page, 'Zoom in').tap()
  await button(page, 'Zoom out').tap()
  await button(page, 'Diagnostics').tap()
  await button(page, 'Strict').tap()
  await button(page, 'Apply All Quick Wins').tap()
  await expect(page.locator('.simulation')).toHaveClass(/previewing/)
  await button(page, 'Version Diff').tap()
  await button(page, 'Compare Demo v1 vs v2').tap()
  await expect(page.locator('.regression-hint')).toContainText('TTFB +184 ms')
  for (const [width, height] of [
    [320, 660],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expect(button(page, 'Waterfall')).toBeVisible()
  }
})

test('tours the demo workspaces without leaking changes to the original session', async ({
  page,
}) => {
  await page.goto('./?demo=fast')
  await page.getByRole('searchbox', { name: 'Search requests' }).fill('catalog')
  await page.getByRole('switch', { name: 'Privacy Shield' }).tap()
  await button(page, 'Showcase tour').tap()
  const tour = page.locator('.tour-card')
  for (let i = 0; i < 4; i++) {
    await expect(tour).toContainText(i + 1 + ' / 4')
    await expect(page.locator('.tour-spotlight')).toBeVisible()
    if (i === 2) {
      await button(tour, 'Strict').tap()
      await tour.getByRole('switch').tap()
      await expect(tour).toContainText('Score 35 → 46')
    }
    await button(tour, i === 3 ? 'Finish' : 'Next').tap()
  }
  await expect(tour).toHaveCount(0)
  await expect(page.locator('.record-title')).toContainText('Optimized E-Commerce v2')
  await expect(page.getByRole('searchbox', { name: 'Search requests' })).toHaveValue('catalog')
  await expect(page.getByRole('switch', { name: 'Privacy Shield' })).not.toBeChecked()
})
