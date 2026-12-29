import { test, expect, button, downloaded } from './fixtures'

test.use({ locale: 'zh-CN', hasTouch: true, viewport: { width: 390, height: 844 }, isMobile: true })

test('keeps the request, filters and language on a phone, including under an open tour', async ({
  page,
}) => {
  await page.goto('./')
  const doc = page.locator('html')
  await expect(doc).toHaveAttribute('lang', 'zh-CN')
  await button(page, '选择语言 · 简中').tap()
  const dialog = page.locator('.language-dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('button[aria-pressed=true]')).toContainText('跟随系统')
  await button(dialog, 'English').tap()
  await expect(doc).toHaveAttribute('lang', 'en')
  await page.reload()
  await expect(button(page, 'Choose language · EN')).toBeVisible()
  await page.locator('.demo-card.slow').tap()
  await page.getByRole('searchbox').fill('cart')
  await button(page, 'Waterfall').tap()
  await page.locator('.request-row').tap()
  const inspector = page.locator('.inspector')
  await button(inspector, 'Headers').tap()
  await button(inspector, 'Choose language · EN').tap()
  await button(dialog, '简体中文').tap()
  await expect(doc).toHaveAttribute('lang', 'zh-CN')
  await expect(inspector).toContainText('/cart')
  await expect(inspector).toContainText('[redacted]')
  await expect(button(inspector, '标头')).toHaveAttribute('aria-pressed', 'true')
  await button(inspector, '关闭详情').tap()
  await expect(page.getByRole('searchbox')).toHaveValue('cart')
  await button(page, '功能导览').tap()
  const tour = page.locator('.tour-card')
  await button(tour, '下一步').tap()
  await button(tour, '下一步').tap()
  await button(tour, '严格').tap()
  await tour.getByRole('switch').tap()
  await expect(tour).toContainText('评分 35 → 46')
  await button(tour, '选择语言 · 简中').tap()
  await page.keyboard.press('Escape')
  await expect(tour).toContainText('3 / 4')
  await button(tour, '选择语言 · 简中').tap()
  await button(dialog, 'English').tap()
  await expect(tour).toContainText('Score 35 → 46')
  await expect(tour.getByRole('switch')).toBeChecked()
  await button(tour, 'Exit tour').tap()
  await expect(page.getByRole('searchbox')).toHaveValue('cart')
  await button(page, 'Choose language · EN').tap()
  await dialog.getByRole('button', { name: /System default/ }).tap()
  await expect(doc).toHaveAttribute('lang', 'zh-CN')
  expect(await page.evaluate(() => localStorage.getItem('har-lens.language'))).toBeNull()
})

test('localizes evidence, explanations and Markdown without altering the actual code', async ({
  page,
  browserName,
}) => {
  await page.goto('./?demo=slow')
  await expect(page.locator('.record-title')).toContainText('电商页面 v1')
  await button(page, '诊断').tap()
  await button(page, '应用全部快速优化').tap()
  await expect(page.locator('[data-projected-score]')).toHaveText('57')
  const snippet = page.locator('.fix-snippet code')
  const original = await snippet.innerText()
  expect(original).toContain('gzip on;')
  await expect(page.locator('.fix-snippet p')).toContainText('先检查')
  if (browserName === 'chromium') {
    const md = await downloaded(page, button(page, '导出 Markdown'), 'har-lens-diagnostics.md')
    expect(md).toContain('预计 57/100')
    expect(md).toContain('服务器响应慢')
    expect(md).toContain(original)
    expect(md).not.toMatch(/demo-session|demo-only|privateFields/)
  }
  await button(page, '选择语言 · 简中').tap()
  await button(page, 'English').tap()
  await expect(snippet).toHaveText(original)
  await expect(page.locator('[data-projected-score]')).toHaveText('57')
  await button(page, 'Version Diff').tap()
  await button(page, 'Compare Demo v1 vs v2').tap()
  await expect(page.locator('.regression-hint')).toContainText('TTFB +184 ms')
  await button(page, 'Choose language · EN').tap()
  await button(page, '简体中文').tap()
  await expect(page.locator('.regression-hint')).toContainText('检查后端查询')
  if (browserName === 'chromium') {
    const md = await downloaded(page, button(page, '导出 Markdown 对比报告'), 'har-lens-diff.md')
    expect(md).toContain('退化线索')
    expect(md).toContain('TTFB +184 ms')
    expect(md).not.toMatch(/demo-session|demo-only|privateFields/)
  }
})

test('keeps the in-memory language usable when storage is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('Unavailable', 'SecurityError')
      },
    })
  })
  await page.goto('./')
  await button(page, '选择语言 · 简中').tap()
  await button(page, 'English').tap()
  await expect(page.getByRole('heading', { name: 'Network recordings' })).toBeVisible()
  await page.locator('.demo-card.fast').tap()
  await expect(page.locator('.record-title')).toContainText('Optimized E-Commerce v2')
})
