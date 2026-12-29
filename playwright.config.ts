import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const executablePath =
  process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const baseURL = 'http://127.0.0.1:4174/har-lens/'
const preview = (url: string) => {
  const { port, pathname } = new URL(url)
  return {
    env: { FORCE_COLOR: '0' },
    command: `npm run preview -- --host 127.0.0.1 --port ${port} --strictPort --bypass-lock --base ${pathname}`,
    url,
    reuseExistingServer: false,
    timeout: 30_000,
  }
}

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  forbidOnly: !!process.env.CI,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        browserName: 'chromium',
        launchOptions: { executablePath },
        permissions: ['clipboard-read', 'clipboard-write'],
      },
    },
    {
      name: 'webkit',
      testMatch: [
        '**/root.spec.ts',
        '**/mobile.spec.ts',
        '**/compare.spec.ts',
        '**/portable.spec.ts',
        '**/language.spec.ts',
        '**/guide.spec.ts',
        '**/navigation.spec.ts',
      ],
      use: { browserName: 'webkit', launchOptions: { executablePath: process.env.WEBKIT_PATH } },
    },
  ],
  webServer: [preview(baseURL), preview('http://127.0.0.1:4175/')],
})
