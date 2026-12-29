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

test('keeps a live waterfall above the inspector and the active tab across height changes', async ({
  page,
}) => {
  await page.goto('./')
  await page.locator('button.trace-record').filter({ hasText: 'recommendations' }).tap()
  const panel = page.locator('.inspector')
  const toggle = panel.locator('.sheet-toggle')
  const table = page.locator('.timeline-table')
  const row = table.locator('.request-row[aria-pressed=true]')
  const edge = () => panel.evaluate((el) => el.getBoundingClientRect().top)
  await expect(toggle).toHaveAccessibleName('Expand request details')
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(panel.locator('.timing-lead')).toContainText(/1620 ms.*79%/)
  await expect(panel.locator('.timing-lead')).toBeInViewport({ ratio: 1 })
  await expect(row).toContainText('recommendations')
  const peek = await edge()
  expect(peek).toBeGreaterThan(300)
  expect(peek).toBeLessThan(520)
  await expect(button(page, 'Open menu')).toBeHidden()
  await table.locator('[data-index="5"]').tap()
  await expect(row).toContainText('hero.png')
  await expect(panel.locator('.request-id')).toContainText('hero.png')
  await button(panel, 'Headers').tap()
  await button(panel, 'Next request').tap()
  await expect(panel).toContainText('[redacted]')
  await expect(row).toContainText('recommendations')
  await toggle.focus()
  await page.keyboard.press('Enter')
  await expect(toggle).toHaveAccessibleName('Collapse request details')
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect.poll(edge).toBeLessThan(30)
  await expect(table).toBeHidden()
  await page.keyboard.press('ArrowDown')
  await expect(panel.locator('.request-id')).toContainText('reviews')
  await page.keyboard.press('Space')
  await expect.poll(edge).toBe(peek)
  await expect(row).toContainText('reviews')
  await expect(button(panel, 'Headers')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('?')
  const shortcuts = page.getByRole('dialog', { name: 'Keyboard shortcuts' })
  await expect(shortcuts).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(shortcuts).toBeHidden()
  await expect(panel).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await expect(button(page, 'Open menu')).toBeVisible()
})

test.describe('with a mouse or trackpad on a narrow screen', () => {
  test.use({ reducedMotion: 'no-preference' })
  test('keeps the grip through consecutive pulls without starting native drag and drop', async ({
    page,
  }) => {
    await page.goto('./')
    await page.locator('button.trace-record').filter({ hasText: 'recommendations' }).tap()
    const panel = page.locator('.inspector')
    const top = () => panel.evaluate((el) => el.getBoundingClientRect().top)
    const settle = () =>
      panel.evaluate(async (el) => {
        await Promise.all(el.getAnimations().map((a) => a.finished))
      })
    const pull = async (dy: number) => {
      const start = await top()
      const handle = (await panel.locator('.inspector-top').boundingBox())!
      const x = handle.x + handle.width / 2
      const y = handle.y + 10
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, y + dy, { steps: 10 })
      await expect.poll(top).toBeCloseTo(start + dy, 0)
      await page.mouse.up()
    }
    await settle()
    const peek = await top()
    await pull(-155)
    await expect(panel).toHaveAttribute('data-level', 'expanded')
    await settle()
    await expect.poll(top).toBeLessThan(30)
    await pull(188)
    await expect(panel).toHaveAttribute('data-level', 'peek')
    await settle()
    await expect.poll(top).toBeCloseTo(peek, 0)
    await pull(150)
    await expect(panel).toHaveCount(0)
  })
})

test('shows a missing duration without phase estimates or leaking long query values', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('./')
  const request = { url: 'https://example.org/' + 'item-'.repeat(35) + '?token=private-value' }
  const log = { version: '1.2', entries: [{ time: 0, request }] }
  await page.getByLabel('Import recording').setInputFiles({
    name: 'no-time.har',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ log })),
  })
  await expect(page.locator('.record-title')).toContainText('no-time.har')
  await button(page, 'Waterfall').tap()
  await page.locator('.request-row').tap()
  const panel = page.locator('.inspector')
  await expect(panel.getByText('No duration was reported for this request.')).toBeInViewport()
  await expect(panel.locator('.timing-lead, .phase-row')).toHaveCount(0)
  await expect(panel).not.toContainText('private-value')
  await button(panel, 'Expand request details').tap()
  await button(panel, 'Summary').tap()
  await expect(panel.locator('.summary-tab')).toContainText('redacted')
  await expect(panel).not.toContainText('private-value')
  expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
})

test('keeps the last of 10,000 requests reachable after a resize and a rotation', async ({
  page,
}) => {
  await page.goto('./?demo=stress')
  const view = page.locator('.scroll-viewport')
  await expect(page.locator('.request-row').first()).toBeVisible()
  await view.evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  const last = page.locator('[data-index="9999"]')
  await last.tap()
  const panel = page.locator('.inspector')
  const toggle = panel.locator('.sheet-toggle')
  await expect(toggle).toBeVisible()
  for (const [width, height] of [
    [320, 568],
    [768, 1024],
    [390, 844],
  ] as const) {
    await page.setViewportSize({ width, height })
    await expect
      .poll(() =>
        last.evaluate((el) => {
          const row = el.getBoundingClientRect()
          const top = document.querySelector('.scroll-viewport')!.getBoundingClientRect().top
          const bottom = document.querySelector('.inspector')!.getBoundingClientRect().top
          return row.top >= top - 1 && row.bottom <= bottom + 1
        }),
      )
      .toBe(true)
    await expect(panel.locator('.timing-lead')).toBeInViewport({ ratio: 1 })
    // Do not format hidden values on small screens. Rotation must bring them back.
    await expect(last.locator('.col-durationMs')).toHaveCount(width <= 500 ? 0 : 1)
    // The hidden part of the table under the sheet must not count as viewport height.
    await expect
      .poll(() =>
        view.evaluate((el) => {
          const available =
            document.querySelector('.inspector')!.getBoundingClientRect().top -
            el.getBoundingClientRect().top
          const rows = el.querySelectorAll('.request-row')
          const rowHeight = rows[0]!.getBoundingClientRect().height
          return rows.length - Math.ceil(available / rowHeight)
        }),
      )
      .toBeLessThanOrEqual(24)
  }
  await toggle.tap()
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(toggle).toBeHidden()
  await expect(panel).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(toggle).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await toggle.tap()
  await expect(button(panel, 'Next request')).toBeDisabled()
  await button(panel, 'Previous request').tap()
  await expect(page.locator('[data-index="9998"]')).toHaveAttribute('aria-pressed', 'true')
  await button(panel, 'Close inspector').tap()
  await expect(last).toBeVisible()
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
