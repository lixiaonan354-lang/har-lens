import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'

const executablePath =
  process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const baseURL = 'http://127.0.0.1:4174/har-lens/'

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
        '**/mobile.spec.ts',
        '**/portable.spec.ts',
        '**/language.spec.ts',
        '**/guide.spec.ts',
        '**/navigation.spec.ts',
      ],
      use: { browserName: 'webkit', launchOptions: { executablePath: process.env.WEBKIT_PATH } },
    },
  ],
  webServer: {
    env: { FORCE_COLOR: '0' },
    command:
      'npm run preview -- --host 127.0.0.1 --port 4174 --strictPort --bypass-lock --base /har-lens/',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
