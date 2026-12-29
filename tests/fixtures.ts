import { test as base, expect, type Page, type Locator } from '@playwright/test'
import { readFile } from 'node:fs/promises'

// Every spec runs against production output. Treat browser errors and network egress as failures.
export const test = base.extend({
  page: async ({ page, baseURL }, use) => {
    const issues: string[] = []
    page.on('pageerror', (error) => issues.push(error.message))
    page.on('console', (message) => {
      if (['warning', 'error'].includes(message.type())) issues.push(message.text())
    })
    page.on('response', (response) => {
      if (response.status() >= 400) issues.push(response.status() + ' ' + response.url())
    })
    page.context().on('request', (request) => {
      const url = request.url()
      if (url.startsWith('http') && (!url.startsWith(baseURL!) || request.method() !== 'GET'))
        issues.push('Unexpected network request ' + request.method() + ' ' + url)
    })
    await use(page)
    expect(issues).toEqual([])
  },
})
export { expect }
export const button = (page: Page | Locator, name: string) =>
  page.getByRole('button', { name, exact: true })
export const clipboard = (page: Page) => page.evaluate(() => navigator.clipboard.readText())

export async function downloaded(page: Page, trigger: Locator, filename: string) {
  const [file] = await Promise.all([page.waitForEvent('download'), trigger.click()])
  expect(file.suggestedFilename()).toBe(filename)
  return await readFile(await file.path(), 'utf8')
}
