import { test, expect, button, clipboard } from './fixtures'

test('keeps A and B distinct through sorting, swapping, the tour and keyboard navigation', async ({
  page,
}) => {
  await page.goto('./?demo=compare')
  const panel = page.locator('.inspector')
  const head = panel.locator('.compare-head')
  const a = panel.locator('[data-side=A]')
  const b = panel.locator('[data-side=B]')
  await expect(head).toContainText('B took 1.76 s less')
  await expect(head).toContainText('Download −2.99 s')
  await expect(panel.locator('tr[data-phase=wait] td')).toHaveText(['397 ms', '1.62 s', '+1.22 s'])
  await expect(a).toContainText('hero.png')
  await expect(b).toContainText('recommendations')
  // Same time axis for both requests, with room for a shorter bar.
  const lengths = await panel
    .locator('.compare-track')
    .evaluateAll((tracks) =>
      tracks.map(
        (el) =>
          [...el.children].reduce((n, part) => n + part.getBoundingClientRect().width, 0) /
          el.getBoundingClientRect().width,
      ),
    )
  expect(lengths[0]).toBeCloseTo(1, 2)
  expect(lengths[1]).toBeCloseTo(2.05 / 3.81, 2)
  const table = page.locator('.timeline-table')
  expect((await table.boundingBox())!.x + (await table.boundingBox())!.width).toBeLessThan(
    (await panel.boundingBox())!.x,
  )
  await page.locator('.timeline-header .col-durationMs').click()
  await expect(table.locator('.request-row[data-side=A]')).toContainText('hero.png')
  await expect(table.locator('.request-row[data-side=B]')).toContainText('recommendations')
  await button(panel, 'Swap A and B').click()
  await expect(head).toContainText('B took 1.76 s longer')
  await expect(a).toContainText('recommendations')
  await expect(b).toContainText('hero.png')
  await button(page.locator('.header-actions'), 'Showcase tour').click()
  const tour = page.locator('.tour-card')
  await button(tour, 'Next').click()
  await expect(panel.locator('.timing-breakdown')).toBeVisible()
  await button(tour, 'Exit tour').click()
  await expect(head).toContainText('B took 1.76 s longer')
  await page.keyboard.press('ArrowDown')
  await expect(a).toContainText('recommendations')
  await expect(b).toContainText('reviews')
  await button(panel, 'Previous request').click()
  await expect(b).toContainText('hero.png')
  await button(panel, 'Timing').click()
  await expect(panel.locator('.request-id')).toContainText('hero.png')
  await expect(table.locator('[data-side]')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
})

test('protects a custom comparison with the shield off, including duplicate paths and missing TTFB', async ({
  page,
  browserName,
}) => {
  await page.goto('./')
  await page.getByLabel('Import recording').setInputFiles({
    name: 'requests.har',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        log: {
          entries: [
            { wait: 150, receive: 10 },
            { wait: -1, receive: 100 },
            {},
            { wait: 0, receive: 0 },
          ].map((timings, index) => ({
            startedDateTime: '2025-01-01T00:00:0' + index + '.000Z',
            timings,
            request: {
              url:
                'https://demo.example/account/private-profile?token=canary' +
                index +
                '&id=ordinary',
              headers: [{ name: 'Cookie', value: 'private-cookie' }],
            },
            response: { status: 200, _transferSize: 1024, content: { text: 'private-body' } },
          })),
        },
      }),
    ),
  })
  await expect(page.locator('.record-title')).toContainText('requests.har')
  await button(page, 'Waterfall').click()
  await page.locator('.request-row').first().click()
  const panel = page.locator('.inspector')
  await button(panel, 'Headers').click()
  await button(panel, 'Privacy Shield on').click()
  await expect(panel).toContainText('private-cookie')
  await button(panel, 'Compare').click()
  await expect(panel).not.toContainText(/cookie|canary|ordinary|private-body/)
  const search = panel.getByRole('searchbox')
  await search.fill('canary')
  await expect(panel).toContainText('No other requests match.')
  await search.press('Escape')
  await expect(search).toHaveValue('')
  await search.fill('#2')
  await search.press('Enter')
  await expect(panel.locator('tr[data-phase=wait] td')).toHaveText(['150 ms', '—', '—'])
  await expect(panel.locator('.compare-head')).toContainText('B took 60 ms less')
  await expect(panel).not.toContainText(/cookie|canary|ordinary|private-body/)
  if (browserName === 'chromium') {
    await button(panel, 'Copy comparison').click()
    await expect(panel.getByRole('status')).toHaveText('Copied to clipboard')
    const report = await clipboard(page)
    expect(report).toContain('Duration\t160 ms\t100 ms\t−60 ms')
    expect(report).not.toMatch(/account|cookie|canary|private|ordinary|example|https|token/)
  }
  await button(panel, 'Next request').click()
  await expect(panel.locator('.compare-head')).toContainText('Duration unavailable')
  await button(panel, 'Next request').click()
  await expect(panel.locator('.compare-head')).toContainText('B took 160 ms less')
  await button(panel, 'Close inspector').click()
  await page.getByRole('searchbox').fill('canary')
  await expect(page.locator('.request-row')).toHaveCount(0)
})

test('looks up the last of 10,000 requests while the pinned row is virtualized away', async ({
  page,
}) => {
  await page.goto('./?demo=stress')
  await page.locator('.request-row').first().click()
  const panel = page.locator('.inspector')
  await button(panel, 'Compare').click()
  await expect(panel.locator('.compare-option')).toHaveCount(6)
  await panel.getByRole('searchbox').fill('#10000')
  const candidates = panel.locator('.compare-option')
  await expect(candidates).toHaveCount(1)
  await expect(candidates).toContainText('#10000')
  await candidates.click()
  await expect(panel.locator('[data-side=A] .compare-number')).toHaveText('#1')
  await expect(page.locator('.request-row[data-side=B]')).toHaveAttribute('data-index', '9999')
  await expect(page.locator('.request-row[data-side=A]')).toHaveCount(0)
  expect(await page.locator('.request-row').count()).toBeLessThan(50)
  // A retrying locator would miss a frame with a new scroll offset but stale rows.
  const firstFrame = await button(panel, 'Swap A and B').evaluate(async (swap) => {
    if (!(swap instanceof HTMLButtonElement)) throw new Error('Expected the swap button')
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
    await frame()
    swap.click()
    await frame()
    const view = document.querySelector('.scroll-viewport')!.getBoundingClientRect()
    const canvas = document.querySelector('.waterfall-canvas')!.getBoundingClientRect()
    return {
      selected: document.querySelector('.request-row[data-side=B]')?.getAttribute('data-index'),
      painted: canvas.top <= view.top + 1 && canvas.bottom >= view.bottom - 1,
    }
  })
  expect(firstFrame).toEqual({ selected: '0', painted: true })
  await expect(panel.locator('[data-side=A] .compare-number')).toHaveText('#10000')
  await button(panel, 'Close inspector').click()
  await page.locator('.request-row').first().click()
  await expect(button(panel, 'Timing')).toHaveAttribute('aria-pressed', 'true')
})

test.describe('phone comparison', () => {
  test.use({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 844 },
    locale: 'zh-CN',
    deviceScaleFactor: 2,
  })
  test('uses the preview, swaps, expands, changes language and selects B from the live list', async ({
    page,
  }) => {
    await page.goto('./')
    await button(page, '对比请求').tap()
    const panel = page.locator('.inspector')
    await expect(panel.locator('.compare-head')).toContainText('B 快了 1.76 s')
    await expect(panel.locator('.compare-chart')).toBeInViewport({ ratio: 1 })
    await button(panel, '交换 A 和 B').tap()
    await expect(panel.locator('.compare-head')).toContainText('B 慢了 1.76 s')
    const choose = panel.getByRole('button', { name: /重新选择 B/ })
    await expect(choose).toHaveAccessibleName(/B hero\.png #6 3\.81 s 重新选择 B/)
    await choose.tap()
    await expect(panel.locator('.compare-option').first()).toContainText('recommendations')
    await panel.locator('.compare-option').first().tap()
    await expect(panel.locator('.compare-head')).toContainText('TTFB −825 ms')
    await button(panel, '展开请求详情').tap()
    await button(panel, '选择语言 · 简中').tap()
    await button(page.locator('.language-dialog'), 'English').tap()
    await expect(panel.locator('.compare-head')).toContainText('Largest change · TTFB −825 ms')
    await expect(panel.locator('.compare-number')).toHaveText(['#7', '#66'])
    await button(panel, 'Collapse request details').tap()
    await page.locator('.request-row[aria-pressed=true] + .request-row').tap()
    await expect(panel.locator('.compare-number')).toHaveText(['#7', '#67'])
    for (const [width, height] of [
      [320, 568],
      [844, 390],
      [768, 1024],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height })
      await expect.poll(() => panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
      await expect(panel.locator('.compare-number')).toHaveText(['#7', '#67'])
    }
    await button(panel, 'Close inspector').tap()
    await expect(page.locator('.request-row[data-side]')).toHaveCount(0)
  })
})
