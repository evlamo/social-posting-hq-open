/** Makes the pictures in docs/images from the built page. Needs Google Chrome, because the test browser cannot show MP4 video. */
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

/** The clip of the page's own sample. */
const CLIP = 'public/sample.mp4'
mkdirSync('docs/images', { recursive: true })
const server = spawn('node', ['scripts/serve.ts', '4393'], { stdio: ['ignore', 'pipe', 'inherit'] })
await new Promise((done) => { server.stdout.once('data', done) })
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({ viewport: { width: 1120, height: 760 }, deviceScaleFactor: 2, colorScheme: 'light', locale: 'en-US' })
  const shoot = async (name: string) => {
    await page.mouse.move(0, 0)
    // Chrome shows a waiting circle over a video for a moment, even when it is ready.
    await page.waitForTimeout(4000)
    await page.screenshot({ path: `docs/images/${name}.png`, fullPage: true })
  }
  const step = (name: string) => page.getByRole('navigation', { name: 'Steps' }).getByRole('link', { name, exact: true }).click()
  await page.goto('http://localhost:4393/social-posting-hq-open/')
  await page.getByLabel('Choose a video').setInputFiles(CLIP)
  await page.locator('.facts').waitFor()
  await shoot('check')
  await step('Write')
  await page.getByLabel('Title, for YouTube only').fill('How we sharpen a chisel')
  await page.getByLabel('Caption', { exact: true }).fill('Two stones and a strop. That is all it takes to get a working edge back.')
  await page.getByLabel('Hashtags', { exact: true }).fill('woodworking handtools sharpening')
  await shoot('write')
  await step('Approve')
  await page.getByRole('button', { name: 'Approve for Instagram' }).click()
  await shoot('approve')
  await page.getByRole('button', { name: 'Approve for YouTube' }).click()
  await page.getByRole('button', { name: 'Approve for TikTok' }).click()
  await step('Post')
  await shoot('post')
} finally {
  await browser.close()
  server.kill('SIGTERM')
}
