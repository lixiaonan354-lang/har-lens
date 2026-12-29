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

test.describe('with motion enabled', () => {
  test.use({ reducedMotion: 'no-preference' })
  test('tracks the inspector handle, cancels cleanly and leaves the contents scrollable', async ({
    page,
    context,
  }) => {
    await page.goto('./')
    await page.locator('button.trace-record').filter({ hasText: 'recommendations' }).tap()
    const session = await context.newCDPSession(page)
    const panel = page.locator('.inspector')
    const top = () => panel.evaluate((el) => el.getBoundingClientRect().top)
    const point = (y: number, id = 1) => ({ x: id === 1 ? 195 : 255, y, id })
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', y?: number) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: y === undefined ? [] : [point(y)],
      })
    await panel.evaluate(async (el) => {
      await Promise.all(el.getAnimations().map((a) => a.finished))
    })
    const peek = await top()
    const drag = async (delta: number) => {
      const y = (await top()) + 10
      await touch('touchStart', y)
      for (let i = 1; i <= 6; i++) await touch('touchMove', y + (delta * i) / 6)
      await expect.poll(top).toBeCloseTo(y - 10 + delta, 0)
    }
    await drag(-120)
    await touch('touchCancel')
    await expect.poll(top).toBeCloseTo(peek, 0)
    await drag(-108)
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [point(peek - 98), point(peek + 60, 2)],
    })
    await expect(panel).not.toHaveClass(/pulling/)
    await touch('touchCancel')
    await expect.poll(top).toBeCloseTo(peek, 0)
    await drag(-154)
    await touch('touchEnd')
    await expect(panel).toHaveAttribute('data-level', 'expanded')
    await expect.poll(top).toBeCloseTo(10, 0)
    await drag(170)
    await touch('touchEnd')
    await expect(panel).toHaveAttribute('data-level', 'peek')
    await expect.poll(top).toBeCloseTo(peek, 0)
    await touch('touchStart', 765)
    for (let i = 1; i <= 8; i++) await touch('touchMove', 765 - i * 14)
    await touch('touchEnd')
    await expect.poll(() => panel.evaluate((el) => el.scrollTop)).toBeGreaterThan(25)
    expect(await top()).toBeCloseTo(peek, 0)
    await drag(146)
    await touch('touchEnd')
    await expect(panel).toHaveCount(0)
  })

  test('slides over a reorderable tab without holding, reordering or activating it', async ({
    page,
    context,
  }) => {
    await page.goto('./?demo=slow')
    await expect(page.locator('.metrics')).toBeVisible()
    const session = await context.newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 310) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }],
      })
    const rail = page.locator('.rail')
    const dock = page.locator('.tab-dock')
    const stage = page.locator('.stage')
    const shift = () => stage.evaluate((el) => el.getBoundingClientRect().left)
    const width = await rail.evaluate((el) => el.getBoundingClientRect().width)
    const dockStart = (await dock.boundingBox())!.x
    await touch('touchStart', 24)
    await touch('touchMove', 58)
    await expect.poll(shift).toBeCloseTo(34, 0)
    const radius = await stage.evaluate((el) =>
      parseFloat(getComputedStyle(el).borderTopLeftRadius),
    )
    expect(radius).toBeCloseTo((34 / width) * 32, 0)
    await touch('touchMove', 187)
    await expect.poll(shift).toBeCloseTo(163, 0)
    expect((await dock.boundingBox())!.x).toBeGreaterThan(dockStart + 163)
    await touch('touchEnd')
    await expect.poll(shift).toBeCloseTo(width, 0)
    await expect(dock).toHaveAttribute('inert', '')
    await expect(dock).toBeHidden()

    const tab = button(rail, 'Diagnostics')
    const rect = (await tab.boundingBox())!
    const y = rect.y + rect.height / 2
    await touch('touchStart', 230, y)
    for (let i = 1; i <= 6; i++) await touch('touchMove', 230 - i * 27, y)
    await expect.poll(shift).toBeCloseTo(width - 162, 0)
    // Deliberately keep contact past the long-press deadline after swiping.
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 360)))
    await expect(rail.locator('[data-held]')).toHaveCount(0)
    expect(await shift()).toBeCloseTo(width - 162, 0)
    await touch('touchEnd')
    await expect.poll(shift).toBeCloseTo(0, 0)
    await expect(rail).toHaveAttribute('aria-hidden', 'true')
    await expect(dock).not.toHaveAttribute('inert')
    await expect(dock.locator('button').nth(2)).toHaveText('Diagnostics')
    await expect(button(dock, 'Overview')).toHaveAttribute('aria-current', 'page')
    await expect(page.locator('.metrics')).toBeVisible()
    await expect(button(page, 'Open menu')).toBeFocused()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  })

  test('returns a cancelled or multi-touch slide to its previous stop', async ({
    page,
    context,
  }) => {
    const session = await context.newCDPSession(page)
    await page.goto('./')
    await page.locator('.help-link').waitFor()
    const shell = page.locator('.app-shell')
    const point = (x: number, id = 1) => ({ x, y: 310, id })
    for (const secondFinger of [false, true]) {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [point(20)],
      })
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [point(190)],
      })
      await expect(shell).toHaveAttribute('data-tracking', '')
      if (secondFinger) {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [point(190), point(260, 2)],
        })
        await expect(shell).not.toHaveAttribute('data-tracking')
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
      await expect(shell).not.toHaveAttribute('data-tracking')
      await expect(page.locator('.stage')).toHaveCSS('transform', 'none')
      await expect(page.locator('.rail')).toBeHidden()
    }
    await button(page, 'Open menu').tap()
    await expect(page.locator('.rail')).toHaveAttribute('aria-modal', 'true')
  })

  test('settles at the drop position and lets an ordinary swipe scroll a short menu', async ({
    page,
    context,
  }) => {
    await page.goto('./')
    await page.locator('.menu-trigger').tap()
    const menu = page.locator('.rail')
    const tab = button(menu, 'Diagnostics')
    const session = await context.newCDPSession(page)
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', y = 0) =>
      session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: 140, y, id: 1 }],
      })
    const center = (element: typeof tab) =>
      element.evaluate((button) => {
        const rect = button.getBoundingClientRect()
        return rect.y + rect.height / 2
      })
    await expect(tab).toBeVisible()
    const y = await center(tab)
    const target = await center(button(menu, 'Waterfall'))
    await touch('touchStart', y)
    await expect(tab).toHaveAttribute('data-held', '')
    for (let i = 1; i <= 12; i++) await touch('touchMove', y + ((target - y - 2) * i) / 12)
    // Sample after the delegated release handler. Merely checking the final
    // position misses a full-row jump during the first frames of the drop.
    const positions = await tab.evaluateHandle((el) => {
      const samples: number[] = []
      function read() {
        const rect = el.getBoundingClientRect()
        samples.push(rect.y + rect.height / 2)
        if (samples.length < 16) requestAnimationFrame(read)
      }
      document.addEventListener('pointerup', () => requestAnimationFrame(read), { once: true })
      return samples
    })
    await touch('touchEnd')
    await expect.poll(() => positions.evaluate((values) => values.length)).toBe(16)
    const samples = await positions.jsonValue()
    await positions.dispose()
    expect(Math.max(...samples.map((position) => Math.abs(position - target)))).toBeLessThan(5)
    await expect(menu.locator('nav button').nth(1)).toHaveText('Diagnostics')
    await page.setViewportSize({ width: 320, height: 568 })
    const start = await center(tab)
    await touch('touchStart', start)
    for (let i = 1; i <= 6; i++) await touch('touchMove', start - i * 19)
    await touch('touchEnd')
    await expect
      .poll(() => page.locator('.rail-scroll').evaluate((el) => el.scrollTop))
      .toBeGreaterThan(25)
    await expect(menu.locator('nav button').nth(1)).toHaveText('Diagnostics')
  })

  test('lets a short pull settle, then dismisses nested sheets one at a time', async ({
    page,
    context,
  }) => {
    await page.goto('./?guide=1')
    const session = await context.newCDPSession(page)
    const guide = page.locator('.import-guide')
    const language = page.locator('.language-dialog')
    await button(guide, 'I need a HAR').tap()
    await button(guide, 'Next').tap()
    await button(guide, 'Choose language · EN').tap()
    const pull = async (target: typeof guide, distance: number) => {
      const head = target.locator('.dialog-top')
      await head.waitFor()
      await target.evaluate(async (el) => {
        await Promise.all(el.getAnimations().map((a) => a.finished))
      })
      const box = (await head.boundingBox())!
      const x = box.x + box.width / 2
      const y = box.y + 10
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y, id: 1 }],
      })
      for (let i = 1; i <= 6; i++) {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x, y: y + (distance * i) / 6, id: 1 }],
        })
      }
      await expect
        .poll(async () => (await head.boundingBox())!.y)
        .toBeGreaterThan(box.y + distance / 2)
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      return box.y
    }
    const y = await pull(language, 23)
    await expect
      .poll(async () => (await language.locator('.dialog-top').boundingBox())!.y)
      .toBeCloseTo(y, 0)
    await pull(language, 109)
    await expect(language).toHaveCount(0)
    await expect(guide).toContainText('Step 2 of 5')
    await pull(guide, 172)
    await expect(guide).toHaveCount(0)
    await expect(page.locator('.demo-card.slow')).toBeVisible()
  })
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
  // Tap immediately after the drag. A native fling must not consume this action.
  await button(menu, 'Get started').tap()
  const guide = page.locator('.import-guide')
  await expect(guide).toBeVisible()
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
