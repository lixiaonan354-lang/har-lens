import { test, expect, button } from './fixtures'

test.use({
  hasTouch: true,
  isMobile: true,
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
})

test('pinches, pans, double taps, and distinguishes a short pull from dismissal', async ({
  page,
  context,
}) => {
  await page.goto('./?demo=stress')
  await expect(page.locator('.request-row').first()).toBeVisible()
  const session = await context.newCDPSession(page)
  type Point = { x: number; y: number }
  async function touch(type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) {
    await session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map((p, i) => ({ ...p, id: i + 1 })),
    })
  }
  const map = page.locator('.map-plot')
  const box = (await map.boundingBox())!
  const y = box.y + box.height / 2
  const center = box.x + box.width / 2
  const scale = async () =>
    page.locator('.brush-selection').evaluate((e) => e.getBoundingClientRect().width)
  const shift = async () =>
    page.locator('.brush-selection').evaluate((e) => e.getBoundingClientRect().left)
  await touch('touchStart', [
    { x: center - 25, y },
    { x: center + 25, y },
  ])
  for (let i = 1; i <= 6; i++)
    await touch('touchMove', [
      { x: center - 25 - i * 10, y },
      { x: center + 25 + i * 10, y },
    ])
  await touch('touchEnd', [])
  await expect.poll(scale).toBeLessThan(box.width * 0.45)
  const before = await shift()
  await touch('touchStart', [{ x: center, y }])
  for (let i = 1; i <= 5; i++) await touch('touchMove', [{ x: center + 10 * i, y }])
  await touch('touchEnd', [])
  await expect.poll(shift).toBeGreaterThan(before + 25)
  await page.touchscreen.tap(center, y)
  await page.touchscreen.tap(center, y)
  await expect.poll(scale).toBeGreaterThan(box.width * 0.98)
  await page.locator('.request-row').first().tap()
  const inspector = page.locator('.inspector')
  await expect(inspector).toBeVisible()
  const handle = (await page.locator('.inspector-top').boundingBox())!
  const start = { x: handle.x + 100, y: handle.y + 10 }
  async function pull(distance: number) {
    await touch('touchStart', [start])
    for (let i = 1; i <= 4; i++)
      await touch('touchMove', [{ x: start.x, y: start.y + (distance * i) / 4 }])
    await touch('touchEnd', [])
  }
  await pull(19)
  await expect(inspector).toBeVisible()
  await pull(180)
  await expect(inspector).toHaveCount(0)
})

test('uses a solid surface and zero motion when system preferences request them', async ({
  page,
  context,
}) => {
  const session = await context.newCDPSession(page)
  await session.send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-reduced-transparency', value: 'reduce' },
      { name: 'prefers-reduced-motion', value: 'reduce' },
    ],
  })
  await page.goto('./')
  await button(page, 'Choose language · EN').tap()
  const modal = page.locator('.language-dialog')
  await expect(modal).toHaveCSS('backdrop-filter', 'none')
  await expect(modal).toHaveCSS('animation-name', 'none')
  await expect(modal).toHaveCSS('background-color', 'rgb(34, 34, 34)')
  await expect(page.getByRole('navigation')).toHaveCSS('backdrop-filter', 'none')
})

test('swipes from the edge, holds to move a tab and swipes across the illustrated lesson', async ({
  page,
  context,
}) => {
  await page.goto('./')
  const session = await context.newCDPSession(page)
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => {
    await session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
    })
  }
  await page.locator('.help-link').waitFor()
  await touch('touchStart', 20, 310)
  for (let i = 1; i <= 8; i++) await touch('touchMove', 20 + i * 32, 308)
  await touch('touchEnd')
  const menu = page.locator('.rail')
  await expect(menu).toHaveAttribute('aria-modal', 'true')
  const tab = button(menu, 'Diagnostics')
  const rect = (await tab.boundingBox())!
  const y = rect.y + rect.height / 2
  await touch('touchStart', 140, y)
  await expect(tab).toHaveAttribute('data-held', '')
  for (let i = 1; i <= 8; i++) await touch('touchMove', 140, y - 7 * i)
  await touch('touchEnd')
  await expect(menu.locator('nav button').nth(1)).toHaveText('Diagnostics')
  await button(menu, 'Get started').tap()
  const guide = page.locator('.import-guide')
  await button(guide, 'I need a HAR').tap()
  const image = (await guide.locator('.lesson-stage').boundingBox())!
  const mid = image.y + image.height / 2
  await touch('touchStart', 310, mid)
  for (let i = 1; i <= 6; i++) await touch('touchMove', 310 - i * 40, mid)
  await touch('touchEnd')
  await expect(guide).toContainText('Step 2 of 5')
  await expect(guide.getByRole('img')).toHaveAccessibleName(/reload icon/)
  await expect(menu).toHaveAttribute('aria-hidden', 'true')
})
