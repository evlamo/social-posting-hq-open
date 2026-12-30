import { defineConfig } from '@playwright/test'

/** One worker, so memory use stays small. The page is the built one, served as plain files under /social-posting-hq-open/ on 4392. */
const url = 'http://localhost:4392/social-posting-hq-open/'
const computer = { width: 1280, height: 800 }
const phone = { viewport: { width: 375, height: 812 }, hasTouch: true, deviceScaleFactor: 2 }
/** Google Chrome has to be installed, and Firefox and WebKit (the engine of Safari) are a second download, so they run on their own: npm run e2e:more */
const more = !!process.env.MORE_BROWSERS
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  fullyParallel: false,
  forbidOnly: true,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: { baseURL: url, trace: 'off', screenshot: 'only-on-failure', acceptDownloads: true, locale: 'en-US' },
  projects: more
    ? [
        { name: 'chrome', testMatch: ['flow.spec.ts', 'files.spec.ts'], use: { channel: 'chrome', viewport: computer } },
        { name: 'firefox', testMatch: ['flow.spec.ts', 'files.spec.ts', 'tabs.spec.ts', 'together.spec.ts', 'small.spec.ts', 'sample.spec.ts'], use: { browserName: 'firefox', viewport: computer } },
        { name: 'webkit', testMatch: ['flow.spec.ts', 'files.spec.ts'], use: { browserName: 'webkit', viewport: computer } },
        { name: 'webkit phone', testMatch: ['flow.spec.ts'], use: { browserName: 'webkit', isMobile: true, ...phone } },
      ]
    : [
        { name: 'computer', use: { viewport: computer } },
        { name: 'phone', testMatch: ['flow.spec.ts', 'look.spec.ts', 'sample.spec.ts'], use: { isMobile: true, ...phone } },
      ],
  webServer: { command: 'node scripts/serve.ts 4392', url, reuseExistingServer: false },
})
