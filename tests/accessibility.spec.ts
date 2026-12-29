import { AxeBuilder } from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { test, expect, button } from './fixtures'

async function checkView(page: Page, view: string, selector: string) {
  await expect(page.locator(selector).first()).toBeVisible()
  await page.mouse.move(0, 0)
  await page.evaluate(() => document.fonts.ready)
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect
    .soft(
      violations.map((v) => ({
        rule: v.id,
        nodes: v.nodes.slice(0, 3).map((n) => [n.target, n.failureSummary]),
      })),
      view,
    )
    .toEqual([])
}

test('checks WCAG A and AA rules across primary views, overlays and the guided simulation', async ({
  page,
}) => {
  test.setTimeout(150_000)
  await page.goto('./')
  await checkView(page, 'Library', '.tour-btn')
  await button(page, 'Settings').click()
  await checkView(page, 'Settings', '.preferences')
  await page.keyboard.press('Escape')
  await button(page, 'Search').click()
  await checkView(page, 'Command search', '.command-panel')
  await page.keyboard.press('Escape')
  await button(page, 'Choose language · EN').click()
  await checkView(page, 'Language picker', '.language-dialog')
  await page.keyboard.press('Escape')
  await button(page, 'New to HAR?').click()
  await checkView(page, 'Capture guide', '.lesson-figure')
  await button(page, 'I have a file').click()
  await checkView(page, 'Find a file', '.guide-files')
  await button(page, 'Next').click()
  await checkView(page, 'Open a file', '.guide-open')
  await page.keyboard.press('Escape')
  await button(page, 'Offline access').click()
  await checkView(page, 'Offline access', '.offline-dialog')
  await page.keyboard.press('Escape')
  await page.locator('.demo-card.slow').click()
  await checkView(page, 'Overview', '.metrics')
  await button(page, 'Waterfall').click()
  await checkView(page, 'Waterfall', '.request-row')
  await page.locator('.request-row').first().click()
  await checkView(page, 'Request details', '.inspector')
  await button(page.locator('.inspector'), 'Compare').click()
  await checkView(page, 'Pick a request', '.compare-picker')
  await page.locator('.compare-option').first().click()
  await checkView(page, 'Compare requests', '.compare-metrics')
  await page.keyboard.press('Escape')
  await button(page, 'Diagnostics').click()
  await checkView(page, 'Diagnostics', '.simulation')
  await button(page, 'Apply All Quick Wins').click()
  await checkView(page, 'What-If', '.simulation.previewing')
  await button(page, 'Version Diff').click()
  await button(page, 'Compare Demo v1 vs v2').click()
  await checkView(page, 'Version Diff', '.regression-hint')
  await page.goto('./?tour=1')
  await checkView(page, 'Tour', '.tour-spotlight')
  await button(page, 'Next').click()
  await expect(page.locator('.inspector')).toBeVisible()
  await button(page, 'Next').click()
  await checkView(page, 'Tour simulation', '.tour-advisor')
})

test.describe('accessibility on a phone', () => {
  test.use({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2,
    locale: 'zh-CN',
  })

  test('checks the comparison with the live list, full sheet and B picker', async ({ page }) => {
    await page.goto('./?demo=compare')
    await checkView(page, 'Comparison above the fold', '.request-row[data-side=B]')
    const sheet = page.locator('.inspector')
    await button(sheet, '展开请求详情').tap()
    await checkView(page, 'Expanded comparison', '.inspector[data-level=expanded] .compare-metrics')
    await sheet.locator('.compare-swap').tap()
    const choose = sheet.locator('.compare-chart button')
    await expect(choose).toHaveAccessibleName(/B hero\.png #6 3\.81 s 重新选择 B/)
    await choose.tap()
    await checkView(page, 'Choose a different B', '.compare-option')
  })
})
