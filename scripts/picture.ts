/** Makes the pictures in docs/images from the built page. Needs Google Chrome, because the test browser cannot show MP4 video. */
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const CLIP = 'tests/clips/chisel.mp4'
mkdirSync('tests/clips', { recursive: true })
mkdirSync('docs/images', { recursive: true })
execFileSync('ffmpeg', [
  '-v', 'error', '-y', '-f', 'lavfi', '-i', 'gradients=size=1080x1920:rate=30:duration=12:c0=0x2f4858:c1=0xd8a25e:x0=200:y0=0:x1=900:y1=1900:speed=0.00001',
  '-f', 'lavfi', '-i', 'sine=frequency=330:duration=12', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-movflags', '+faststart', CLIP,
])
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
