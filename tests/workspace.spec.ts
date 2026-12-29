import { test, expect, button, clipboard, downloaded } from './fixtures'

const secrets = /demo-session|demo-only|cart=sample|session=demo|privateFields/i

test('investigates a slow store, models fixes and exports the one remaining regression', async ({
  page,
}) => {
  await page.goto('./')
  await page.locator('.demo-card.slow').click()
  await expect(page.locator('.metrics')).toContainText('120')
  await expect(page.locator('.record-meta')).toContainText('6 fields masked')
  await page.keyboard.press('?')
  await expect(page.getByRole('dialog', { name: 'Keyboard shortcuts' })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.keyboard.press('/')
  const search = page.getByRole('searchbox', { name: 'Search requests' })
  await expect(search).toBeFocused()
  await search.fill('cart')
  await button(page, 'Waterfall').click()
  await expect(page.locator('.request-row')).toHaveCount(1)
  await page.locator('.request-row').click()
  const inspector = page.locator('.inspector')
  await expect(inspector).toContainText('1011 ms')
  await button(inspector, 'Compare').click()
  await expect(inspector).toContainText('Only one request is visible.')
  await button(inspector, 'Headers').click()
  await expect(inspector).toContainText('[redacted]')
  await expect(inspector).not.toContainText(secrets)
  await button(inspector, 'Privacy Shield on').click()
  await expect(inspector).toContainText('demo-session')
  await button(inspector, 'Summary').click()
  await button(inspector, 'Copy as cURL').click()
  await expect.poll(() => clipboard(page)).toContain('curl --globoff')
  expect(await clipboard(page)).not.toMatch(secrets)
  await page.keyboard.press('Escape')
  await expect(inspector).toHaveCount(0)
  await button(page, 'Clear filters').click()
  await button(page, 'Diagnostics').click()
  for (const [name, score] of [
    ['Relaxed', '43'],
    ['Strict', '35'],
    ['Standard', '36'],
  ] as const) {
    await button(page, name).click()
    await expect(page.locator('.score-meter strong')).toHaveText(score)
  }
  const projected = page.locator('[data-projected-score]')
  const toggle = page.getByRole('switch', { name: /What-If · Uncompressed/ })
  await toggle.click()
  await expect(projected).toHaveText('47')
  await button(page, 'Copy Snippet').click()
  await expect.poll(() => clipboard(page)).toContain('gzip_types')
  await button(page, 'Apply All Quick Wins').click()
  await expect(projected).toHaveText('57')
  await expect(page.locator('.sim-values')).toContainText('903 ms')
  await button(page, 'Copy AI Fix Context').click()
  await expect.poll(() => clipboard(page)).toContain('Nginx')
  expect(await clipboard(page)).not.toMatch(/https?:|\.example|demo-only|demo-session|cart=sample/i)
  const md = await downloaded(page, button(page, 'Export Markdown'), 'har-lens-diagnostics.md')
  expect(md).toContain('57/100 projected')
  expect(md).toContain('gzip on;')
  expect(md).not.toMatch(secrets)
  await button(page, 'Copy Markdown').click()
  await expect.poll(() => clipboard(page)).toBe(md)
  await button(page, 'JSON').click()
  const json = await downloaded(page, button(page, 'Export JSON'), 'har-lens-diagnostics.json')
  expect(json).not.toMatch(secrets)
  expect(JSON.parse(json)).toMatchObject({
    sensitivity: 'Standard',
    score: 36,
    simulation: { projectedScore: 57 },
  })
  await button(page, 'Reset Simulation').click()
  await expect(projected).toHaveText('36')
  await page.locator('#issue-high-ttfb .finding-trigger').click()
  await button(page.locator('#issue-high-ttfb'), 'Inspect in Waterfall').click()
  await expect(page.locator('.request-row')).toHaveCount(6)
  await expect(page.locator('.request-row')).toHaveText([
    /recommendations/,
    /cart/,
    /catalog/,
    /checkout/,
    /recommendations/,
    /recommendations/,
  ])
  await button(page, 'Version Diff').click()
  await button(page, 'Compare Demo v1 vs v2').click()
  await expect(page.locator('.regression-hint')).toContainText('TTFB +184 ms')
  await expect(page.locator('.pair-details')).toContainText('/v1/products/204/reviews')
  const diff = await downloaded(page, button(page, 'Export Diff Markdown'), 'har-lens-diff.md')
  expect(diff).toMatch(/reviews.*regressed.*\+172 ms.*TTFB \+184 ms/)
  expect(diff).not.toMatch(secrets)
  await page.getByRole('button', { name: /Regressed 1/ }).click()
  await button(page, 'Thresholds').click()
  await page.getByLabel('Duration (ms)').fill('200')
  await expect(page.locator('.pair-row')).toHaveCount(0)
  await button(page, 'Reset').click()
  await expect(page.locator('.pair-row')).toHaveCount(1)
  await button(page, 'Swap versions').click()
  await expect(page.locator('.diff-kpis')).toContainText('−64 pts')
})

test('renders only the visible window, brushes the canvas and prepares large audit plans', async ({
  page,
}) => {
  const workers: string[] = []
  page.on('worker', (w) => workers.push(w.url()))
  await page.goto('./?demo=stress')
  const rows = page.locator('.request-row')
  await expect(rows.first()).toBeVisible()
  expect(await rows.count()).toBeLessThan(55)
  await expect(page.locator('.map-heading')).toContainText('10,000')
  const layer = page.locator('.waterfall-canvas')
  const size = await layer.evaluate((c) => [
    (c as HTMLCanvasElement).width,
    c.getBoundingClientRect().width,
  ])
  expect(size[0]).toBeCloseTo(size[1]!, 0)
  await page.locator('.scroll-viewport').evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  await expect(page.locator('[data-index="9999"]')).toBeVisible()
  await page.locator('[data-index="9999"]').click()
  await page.keyboard.press('ArrowUp')
  await expect(page.locator('[data-index="9998"]')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  const brush = page.locator('.map-plot')
  const box = (await brush.boundingBox())!
  await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.5, { steps: 7 })
  await page.mouse.up()
  await expect
    .poll(() =>
      page.locator('.brush-selection').evaluate((node) => node.getBoundingClientRect().width),
    )
    .toBeLessThan(box.width * 0.6)
  await button(page, 'Reset zoom').click()
  await button(page, 'Diagnostics').click()
  await expect(page.locator('.simulation')).toBeVisible()
  await button(page, 'Strict').click()
  await button(page, 'Apply All Quick Wins').click()
  await expect(page.locator('.simulation')).toHaveClass(/previewing/)
  expect(workers.some((w) => w.includes('harParser.worker'))).toBe(true)
  expect(workers.some((w) => w.includes('diagnostics.worker'))).toBe(true)
})
