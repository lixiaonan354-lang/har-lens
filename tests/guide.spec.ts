import { test, expect, button, downloaded } from './fixtures'
import { practiceName, practiceArchive } from '../src/features/guide/practice'

test('links browser-specific diagrams to the right desktop export action and preserves the step across languages', async ({
  page,
}) => {
  await page.goto('./')
  await button(page, 'New to HAR?').click()
  const guide = page.locator('.import-guide')
  await expect(guide).toBeVisible()
  await expect(guide.locator('.guide-download')).toBeInViewport({ ratio: 1 })
  await expect(guide.locator('.guide-download')).toHaveAccessibleName(
    'Download a practice HAR · 6 requests',
  )
  await page.keyboard.press('ArrowRight')
  await expect(guide).toContainText('Step 2')
  await page.keyboard.press('ArrowLeft')
  await expect(guide).toContainText('Step 1')
  await button(guide, 'I need a HAR').click()
  const browser = guide.getByRole('combobox', { name: 'Desktop browser' })
  await browser.selectOption('Chrome / Edge')
  await expect(guide.getByRole('img')).toHaveAccessibleName(/Network tab/)
  await expect(guide).toContainText('F12')
  await button(guide, 'Next').click()
  await expect(guide.getByRole('img')).toHaveAccessibleName(/reload icon/)
  await button(guide, 'Next').click()
  await expect(guide).toContainText('Export HAR (sanitized)')
  await browser.selectOption('Firefox')
  await expect(guide).toContainText('Right-click')
  await expect(guide.getByRole('img')).toHaveAccessibleName(/Save All As HAR/)
  await browser.selectOption('Safari (Mac)')
  await expect(guide).toContainText('Click Export')
  await button(guide, 'Choose language · EN').click()
  await button(page, '简体中文').click()
  await expect(guide).toContainText('第 3 / 5 步')
  await expect(guide).toContainText('导出并保存 .har 文件')
  await expect(guide.locator('.guide-download')).toHaveAccessibleName('下载练习文件 · 6 条请求')
  await button(guide, '下一步').click()
  await expect(guide).toContainText('访达')
  await guide.getByRole('combobox', { name: '设备' }).selectOption('Android')
  await expect(guide).toContainText('文件管理')
  await button(guide, '下一步').click()
  await expect(guide).toContainText('文件只在本机读取，不会上传')
  await page.keyboard.press('Escape')
  await expect(guide).toHaveCount(0)
  await expect(page.locator('.demo-card.slow')).toBeVisible()
})

test('downloads the illustrated practice file and opens it through the real file chooser and worker', async ({
  page,
}) => {
  await page.goto('./?guide=1')
  const guide = page.locator('.import-guide')
  const raw = await downloaded(page, guide.locator('.guide-download'), practiceName)
  expect(raw).toBe(practiceArchive())
  await expect(guide).toContainText('Step 1 of 2')
  await expect(guide.locator('.guide-downloaded')).toContainText(practiceName)
  await guide.getByRole('combobox', { name: 'Device' }).selectOption('Windows')
  await expect(guide).toContainText('Windows + E')
  await button(guide, 'Next').click()
  await expect(guide).toContainText('Nothing is uploaded')
  const [picker] = await Promise.all([
    page.waitForEvent('filechooser'),
    button(guide, 'Browse files').click(),
  ])
  await picker.setFiles({
    name: practiceName,
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(raw),
  })
  await expect(guide).toHaveCount(0)
  await expect(page.locator('.record-title')).toContainText(practiceName)
  await expect(page.locator('.metrics')).toContainText('6')
  await expect(page.getByLabel('Save masked history')).not.toBeChecked()
  await button(page, 'Waterfall').click()
  await expect(page.locator('.request-row')).toHaveCount(6)
  await page.locator('.request-row').filter({ hasText: 'products' }).click()
  await expect(page.locator('.inspector')).toContainText('840 ms')
})

test('can reach the guide from a comparison and only opens the overview after a successful import', async ({
  page,
}) => {
  await page.goto('./?demo=diff')
  await expect(page.locator('.regression-hint')).toBeVisible()
  const guide = page.locator('.import-guide')
  const load = async (raw: string) => {
    await button(page, 'Keyboard shortcuts').click()
    await button(page, 'New to HAR?').click()
    await button(guide, 'I have a file').click()
    await button(guide, 'Next').click()
    await guide
      .locator('input[type=file]')
      .setInputFiles({ name: practiceName, mimeType: 'application/json', buffer: Buffer.from(raw) })
  }
  await load('{}')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.locator('.regression-hint')).toBeVisible()
  await load(practiceArchive())
  await expect(page.locator('.record-title')).toContainText(practiceName)
  await expect(page.locator('.metrics')).toBeVisible()
})

test.describe('on a small iPhone', () => {
  test.use({
    locale: 'zh-CN',
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 568 },
  })
  test('opens directly on Files, keeps touch targets reachable and shows a clear success condition', async ({
    page,
  }) => {
    await page.goto('./')
    await button(page, '新手图解').tap()
    const guide = page.locator('.import-guide')
    await expect(guide).toContainText('第 1 / 2 步')
    await expect(guide).toContainText('iCloud 云盘')
    await expect(guide).toContainText('手机浏览器通常无法直接导出 HAR')
    await expect(button(guide, '下一步')).toBeInViewport()
    await expect(guide.locator('.guide-download')).toBeInViewport({ ratio: 1 })
    await expect(guide.locator('.guide-download')).toHaveAccessibleName('练习 · 下载练习文件')
    await button(guide, '下一步').tap()
    await expect(guide).toContainText('6 条请求')
    await expect(button(guide, '浏览文件')).toBeInViewport()
    await expect(button(guide, '浏览文件')).toHaveCSS('min-height', '44px')
    expect(
      await guide.locator('.guide-scroll').evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toEqual(0)
    await button(guide, '上一步').tap()
    await expect(guide.getByRole('combobox', { name: '设备' })).toHaveValue('iPhone / iPad')
  })
})
