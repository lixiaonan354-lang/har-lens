import { AxeBuilder } from '@axe-core/playwright'
import { test, expect, button } from './fixtures'

test('checks WCAG A and AA rules across primary views, overlays and the guided simulation', async ({
  page,
}) => {
  test.setTimeout(150_000)
  const audit = async (view: string, selector: string) => {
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
  await page.goto('./')
  await audit('Library', '.tour-btn')
  await button(page, 'Settings').click()
  await audit('Settings', '.preferences')
  await page.keyboard.press('Escape')
  await button(page, 'Search').click()
  await audit('Command search', '.command-panel')
  await page.keyboard.press('Escape')
  await button(page, 'Choose language · EN').click()
  await audit('Language picker', '.language-dialog')
  await page.keyboard.press('Escape')
  await button(page, 'New to HAR?').click()
  await audit('Capture guide', '.lesson-figure')
  await button(page, 'I have a file').click()
  await audit('Find a file', '.guide-files')
  await button(page, 'Next').click()
  await audit('Open a file', '.guide-open')
  await page.keyboard.press('Escape')
  await button(page, 'Offline access').click()
  await audit('Offline access', '.offline-dialog')
  await page.keyboard.press('Escape')
  await page.locator('.demo-card.slow').click()
  await audit('Overview', '.metrics')
  await button(page, 'Waterfall').click()
  await audit('Waterfall', '.request-row')
  await page.locator('.request-row').first().click()
  await audit('Request details', '.inspector')
  await button(page.locator('.inspector'), 'Compare').click()
  await audit('Pick a request', '.compare-picker')
  await page.locator('.compare-option').first().click()
  await audit('Compare requests', '.compare-metrics')
  await page.keyboard.press('Escape')
  await button(page, 'Diagnostics').click()
  await audit('Diagnostics', '.simulation')
  await button(page, 'Apply All Quick Wins').click()
  await audit('What-If', '.simulation.previewing')
  await button(page, 'Version Diff').click()
  await button(page, 'Compare Demo v1 vs v2').click()
  await audit('Version Diff', '.regression-hint')
  await page.goto('./?tour=1')
  await audit('Tour', '.tour-spotlight')
  await button(page, 'Next').click()
  await expect(page.locator('.inspector')).toBeVisible()
  await button(page, 'Next').click()
  await audit('Tour simulation', '.tour-advisor')
})
