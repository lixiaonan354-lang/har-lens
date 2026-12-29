import { test, expect, button } from './fixtures'

test('keeps the first filter click when a delayed overview opens', async ({ page }) => {
  let resume = () => {}
  const paused = new Promise<void>((resolve) => {
    resume = resolve
  })
  await page.route(/\/Dashboard-[^/]+\.js$/, async (route) => {
    await paused
    await route.continue()
  })
  await page.goto('./?demo=slow', { waitUntil: 'domcontentloaded' })
  const status = button(page, '4xx')
  try {
    await expect(page.getByText('Opening workspace…')).toBeVisible()
    await expect(status).toHaveCount(0)
    // Click in the first DOM commit, before a normal pointer click would be possible.
    await page.evaluate(() => {
      const observer = new MutationObserver(() => {
        const chips = document.querySelectorAll<HTMLButtonElement>('.status-chips button')
        const chip = Array.from(chips).find((item) => item.textContent === '4xx')
        if (!chip) return
        observer.disconnect()
        chip.click()
      })
      observer.observe(document, { childList: true, subtree: true })
    })
  } finally {
    resume()
  }
  const metric = (label: string) =>
    page.locator('.metric').filter({ hasText: label }).locator('strong')
  await expect(status).toHaveAttribute('aria-pressed', 'true')
  await expect(metric('Total requests')).toHaveText('1')
  await expect(metric('HTTP errors')).toHaveText('1')
  await page.getByRole('searchbox').fill('missing-path')
  await expect(page.getByRole('heading', { name: 'No matching requests' })).toBeVisible()
  await button(page, 'Reset filters').click()
  await expect(page.getByRole('searchbox')).toHaveValue('')
  await expect(status).toHaveAttribute('aria-pressed', 'false')
  await expect(metric('Total requests')).toHaveText('120')
  await expect(metric('HTTP errors')).toHaveText('2')
})

test('reorders tabs by keyboard and pointer and resets preferences without a reload', async ({
  page,
}) => {
  await page.goto('./')
  const nav = page.getByRole('navigation')
  const names = () => nav.getByRole('button').allTextContents()
  const original = ['Overview', 'Waterfall', 'Diagnostics', 'Version Diff']
  expect(await names()).toEqual(original)
  await button(nav, 'Diagnostics').press('Alt+ArrowUp')
  expect(await names()).toEqual(['Overview', 'Diagnostics', 'Waterfall', 'Version Diff'])
  await page.reload()
  await expect(nav).toBeVisible()
  expect(await names()).toEqual(['Overview', 'Diagnostics', 'Waterfall', 'Version Diff'])
  const row = button(nav, 'Version Diff')
  const box = (await row.boundingBox())!
  await page.mouse.move(box.x + 66, box.y + box.height / 2)
  await page.mouse.down()
  await expect(row).toHaveAttribute('data-held', '')
  await page.mouse.move(box.x + 65, box.y - 1.5 * box.height, { steps: 6 })
  await page.mouse.up()
  await expect.poll(names).toEqual(['Overview', 'Version Diff', 'Diagnostics', 'Waterfall'])
  await expect(button(nav, 'Overview')).toHaveAttribute('aria-current', 'page')
  await button(page, 'Settings').click()
  await page.getByRole('switch', { name: /Reduce motion/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-reduce-motion', '')
  await button(page, 'Reset tab order').click()
  expect(await names()).toEqual(original)
  await button(page, 'Hide sidebar').click()
  await expect(button(page, 'Show sidebar')).toBeVisible()
  await button(page, 'Show sidebar').click()
  await expect(button(page, 'Hide sidebar')).toBeVisible()
})

test('searches actions and request names while leaving sensitive values out of results', async ({
  page,
}) => {
  await page.goto('./?demo=slow')
  await expect(page.locator('.metrics')).toBeVisible()
  await page.getByRole('searchbox').fill('stylesheet')
  await page.keyboard.press('Control+k')
  const field = page.getByRole('combobox', { name: 'Find a request or tool' })
  await expect(field).toBeFocused()
  await field.fill('demo-session')
  await expect(page.getByRole('status')).toContainText('No matches')
  await field.fill('cart')
  await expect(page.getByRole('option')).toHaveCount(1)
  await expect(page.getByRole('option')).not.toContainText(/session|demo-only|currency/)
  await field.press('Enter')
  await expect(page.locator('.inspector')).toContainText('1011 ms')
  await page.keyboard.press('Escape')
  await button(page, 'Search').click()
  await field.fill('Diag')
  await field.press('Enter')
  await expect(page.locator('.score-meter strong')).toHaveText('36')
})

test('opens the exact fixture and request shown in each preview', async ({ page }) => {
  await page.goto('./')
  const preview = page.locator('.trace-preview')
  await preview.getByRole('button', { name: /10k/ }).click()
  await expect(preview.locator('button.trace-record')).toHaveCount(6)
  await preview.getByRole('button', { name: /Preview Optimized/ }).click()
  await expect(preview).toContainText('hero.webp')
  await preview.locator('button.trace-record').filter({ hasText: 'hero.webp' }).click()
  await expect(page.locator('.record-title')).toContainText('Optimized E-Commerce v2')
  await expect(page.locator('.inspector')).toContainText('hero.webp')
})

test.describe('a touch-sized workspace', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  test('catches an opening menu at its visible position and reverses it', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.goto('./')
    await button(page, 'Open menu').waitFor()
    const positions = await page.locator('.app-shell').evaluate(async (root) => {
      const stage = root.querySelector<HTMLElement>('.stage')!
      const rail = root.querySelector<HTMLElement>('.rail')!
      const dock = root.querySelector<HTMLElement>('.tab-dock')!
      const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      const left = () => ({
        stage: stage.getBoundingClientRect().left,
        rail: rail.getBoundingClientRect().left,
        dock: dock.getBoundingClientRect().left,
      })
      // Stretch only the opening so even a busy WebKit runner can seek it
      // before it finishes. Release uses the normal application timing.
      root.style.setProperty('--slide-time', '4s')
      root.querySelector<HTMLButtonElement>('.menu-trigger')!.click()
      await frame()
      for (const animation of root.getAnimations({ subtree: true })) {
        if (!(animation instanceof CSSTransition) || animation.transitionProperty !== 'transform')
          continue
        animation.pause()
        animation.currentTime = 600
      }
      await frame()
      // Playwright exposes no native swipe in WebKit. touch.spec also
      // exercises the gesture with browser input events in Chromium.
      const touch = (name: string, clientX: number) => {
        const point = { clientX, clientY: 200, identifier: 7 }
        rail.dispatchEvent(
          Object.assign(new Event(name, { bubbles: true, cancelable: true }), {
            touches: name === 'touchend' ? [] : [point],
            changedTouches: [point],
          }),
        )
      }
      const before = left()
      touch('touchstart', 180)
      await frame()
      root.style.removeProperty('--slide-time')
      const caught = left()
      touch('touchmove', 60)
      await frame()
      const reversed = left()
      touch('touchend', 60)
      return { before, caught, reversed, width: rail.getBoundingClientRect().width }
    })
    expect(positions.before.stage).toBeGreaterThan(120)
    expect(positions.before.stage).toBeLessThan(positions.width - 20)
    for (const layer of ['stage', 'rail', 'dock'] as const) {
      expect(positions.caught[layer]).toBeCloseTo(positions.before[layer], 0)
      expect(positions.reversed[layer]).toBeLessThan(positions.caught[layer])
    }
    expect(positions.reversed.stage).toBeCloseTo(positions.caught.stage - 120, 0)
    await expect(page.locator('.rail')).toBeHidden()
    await expect(page.locator('.stage')).toHaveCSS('transform', 'none')
    await expect(page.locator('.tab-dock')).toBeVisible()
    await expect(page.getByRole('navigation')).toHaveCount(1)
  })

  test('opens the menu, preserves the recording and restores focus on Escape', async ({ page }) => {
    await page.goto('./?demo=slow')
    await expect(page.locator('.metrics')).toBeVisible()
    await button(page, 'Open menu').tap()
    const menu = page.locator('.rail')
    await expect(menu).toHaveAttribute('aria-modal', 'true')
    await expect(page.locator('.stage')).toHaveAttribute('inert', '')
    await expect(page.locator('.tab-dock')).toHaveAttribute('inert', '')
    await expect(page.locator('.stage')).toHaveCSS('transition-duration', '0s')
    await expect(page.getByRole('navigation')).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    await page.keyboard.press('Escape')
    await expect(button(page, 'Open menu')).toBeFocused()
    await button(page, 'Open menu').tap()
    await button(menu, 'Diagnostics').tap()
    await expect(page.locator('.score-meter strong')).toHaveText('36')
    await expect(menu).toHaveAttribute('aria-hidden', 'true')
    await button(page, 'Open menu').tap()
    await button(menu, 'Get started').tap()
    await expect(page.locator('.lesson-figure')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator('.score-meter strong')).toHaveText('36')
  })
})
