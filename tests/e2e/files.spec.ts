import { choose, clip, expect, place, step, test, words } from './help.ts'

test.describe('files that are not a usable video', () => {
  for (const [name, says] of [
    ['notes.mp4', 'notes.mp4 is not a video this page can read.'],
    ['sound.mp3', 'sound.mp3 has no picture in it.'],
    ['unfinished.mp4', 'unfinished.mp4 looks damaged or unfinished.'],
  ] as const) test(name, async ({ page }) => {
    await page.goto('')
    await page.getByLabel('Choose a video').setInputFiles(clip(name))
    await expect(page.getByRole('alert').filter({ hasText: says })).toBeVisible()
    await expect(page.getByLabel('Choose a video')).toBeAttached()
  })
  test('an empty file', async ({ page }) => {
    await page.goto('')
    await page.getByLabel('Choose a video').setInputFiles({ name: 'nothing.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(0) })
    await expect(page.getByText('nothing.mp4 is empty.')).toBeVisible()
  })
})

test('a file that stops early, such as a broken download, is pointed out', async ({ page }) => {
  await choose(page, 'cut.mp4')
  await expect(place(page, 'TikTok')).toContainText('This file seems to stop early.')
  await choose(page, 'tall.mp4')
  await expect(place(page, 'TikTok')).not.toContainText('stop early')
})
test('an MP4 with only its last bit missing is pointed out too', async ({ page }) => {
  await choose(page, 'clipped.mp4')
  for (const p of ['Instagram Reels', 'YouTube Shorts', 'TikTok']) await expect(place(page, p)).toContainText('The end of this file is missing.')
})
test('square and small clips are a warning on TikTok, because its two pages disagree', async ({ page }) => {
  for (const name of ['square.mp4', 'small.mp4']) {
    await choose(page, name)
    await expect(place(page, 'TikTok').locator('.badge')).toHaveText('Worth a look')
    await words(page)
    await step(page, 'Approve')
    await expect(page.getByRole('button', { name: 'Approve for TikTok' })).toBeVisible()
  }
})
test('a wide clip cannot be approved for YouTube Shorts', async ({ page }) => {
  await choose(page, 'wide.mp4')
  await expect(place(page, 'YouTube Shorts')).toContainText('Wide. A Short has to be square or tall.')
  await expect(place(page, 'YouTube Shorts')).toContainText('Does not fit')
  await expect(place(page, 'Instagram Reels')).toContainText('may crop it')
  await words(page)
  await step(page, 'Approve')
  await expect(page.getByRole('button', { name: 'Approve for YouTube' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'YouTube Shorts' })).toContainText('Fix this first')
  await expect(page.getByRole('button', { name: 'Approve for Instagram' })).toBeVisible()
})
test('a wide clip that a phone stores turned is seen as tall', async ({ page }) => {
  await choose(page, 'turned.mp4')
  await expect(page.locator('.facts')).toContainText('1080 x 1920')
  await expect(place(page, 'YouTube Shorts')).not.toContainText('Does not fit')
})
test('a square clip is a Short, and a warning on Instagram', async ({ page }) => {
  await choose(page, 'square.mp4')
  await expect(place(page, 'YouTube Shorts')).not.toContainText('Does not fit')
  await expect(place(page, 'Instagram Reels')).toContainText('Square. Instagram may crop it')
})
test('a clip with no sound', async ({ page }) => {
  await choose(page, 'silent.mp4')
  for (const p of ['Instagram Reels', 'YouTube Shorts', 'TikTok']) await expect(place(page, p)).toContainText('This video has no sound.')
})
test('a clip with a sound track that is silent', async ({ page, browserName }) => {
  await choose(page, 'hush.webm')
  const says = page.locator('.facts')
  // A browser that cannot play the sound has to say so. It may not call it a pass.
  await expect(says).toContainText(browserName === 'chromium' ? 'Silent' : /Silent|Could not check/)
  await expect(place(page, 'TikTok')).not.toContainText('Has sound')
})
test('sound this browser cannot play is not called a pass', async ({ page, browserName }) => {
  await page.addInitScript(() => { delete (window as { AudioDecoder?: unknown }).AudioDecoder })
  test.skip(browserName !== 'chromium', 'One browser is enough: the decoder is taken away by hand.')
  await choose(page, 'tall.mp4')
  await expect(page.locator('.facts')).toContainText('Could not check')
  await expect(place(page, 'TikTok')).toContainText('Could not check if you can hear it.')
  await expect(place(page, 'TikTok').locator('.badge')).toHaveText('Not fully checked')
})
test('ten seconds over three minutes is too long for a Short', async ({ page }) => {
  await choose(page, 'long.mp4')
  await expect(place(page, 'YouTube Shorts')).toContainText('Too long. A Short can be 3 minutes at most.')
  await expect(place(page, 'Instagram Reels')).toContainText('will not recommend it to new audiences')
})
test('three minutes exactly is fine', async ({ page }) => {
  await choose(page, 'three.mp4')
  await expect(page.locator('.facts')).toContainText('3:00')
  await expect(place(page, 'YouTube Shorts')).not.toContainText('Does not fit')
})
test('a small, slow clip', async ({ page }) => {
  await choose(page, 'small.mp4')
  await expect(place(page, 'TikTok')).toContainText('TikTok asks for 720 x 1280 or higher on its website')
  await choose(page, 'slow.mp4')
  await expect(place(page, 'Instagram Reels')).toContainText('at least 30 frames a second')
})
test('MOV and MKV files are read for what they are', async ({ page }) => {
  await choose(page, 'phone.mov')
  await expect(page.locator('.facts')).toContainText('MOV')
  await expect(place(page, 'TikTok')).toContainText('TikTok lists MP4 and WebM for its website, not MOV.')
  await choose(page, 'box.mkv')
  await expect(place(page, 'TikTok')).toContainText('TikTok takes MP4 or WebM, not MKV.')
})
