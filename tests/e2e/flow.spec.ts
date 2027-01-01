import { readFileSync } from 'node:fs'
import { approve, choose, clip, expect, place, saved, standIns, step, test, words } from './help.ts'

test('from a video to a posted link, for all three places', async ({ page }) => {
  await standIns(page)
  await choose(page)
  await expect(page.locator('.facts')).toContainText('720 x 1280')
  await expect(page.locator('.facts')).toContainText('WebM')
  // The word beside the name, not one of the checks folded under it.
  await expect(place(page, 'TikTok').locator('.badge')).toHaveText('Fits')
  await page.getByRole('link', { name: 'Next: write' }).click()

  await words(page)
  await expect(place(page, 'YouTube Shorts').locator('.counts')).toContainText('23 of 100')
  await expect(place(page, 'Instagram Reels').locator('.counts')).toContainText('45 of 2,200')
  await expect(place(page, 'Instagram Reels').locator('.counts')).toContainText('2 of 5')
  await page.getByRole('button', { name: 'Change for TikTok' }).click()
  await page.getByLabel('Caption for TikTok').fill('Sharp in a minute.')
  await page.getByRole('link', { name: 'Next: approve' }).click()

  const text = 'Two stones and a strop.\n\n#woodwork #handtools'
  await expect(page.getByRole('region', { name: 'Instagram Reels' }).locator('.text')).toHaveText(text, { useInnerText: true })
  await expect(page.getByRole('region', { name: 'TikTok' }).locator('.text')).toHaveText('Sharp in a minute.\n\n#woodwork #handtools', { useInnerText: true })
  for (const short of ['Instagram', 'YouTube', 'TikTok']) await approve(page, short)
  await page.getByRole('link', { name: 'Next: post' }).click()

  const links = { Instagram: 'https://www.instagram.com/reel/abc/', YouTube: 'https://www.youtube.com/shorts/abc', TikTok: 'https://www.tiktok.com/@you/video/1' }
  const opens = { Instagram: 'https://www.instagram.com/', YouTube: 'https://www.youtube.com/upload', TikTok: 'https://www.tiktok.com/tiktokstudio/upload' }
  for (const [short, link] of Object.entries(links)) {
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save the video' }).click()])
    expect(file.suggestedFilename()).toBe('how-we-sharpen-a-chisel.webm')
    expect(readFileSync(await file.path()).equals(readFileSync(clip('tall.webm')))).toBe(true)
    const [tab] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: `Open ${short} in a new tab` }).click()])
    expect(tab.url()).toBe(opens[short as keyof typeof opens])
    expect(await tab.evaluate(() => window.opener)).toBeNull()
    await tab.close()
    await page.getByLabel('Link to the post (optional)').fill(link)
    await page.getByRole('button', { name: 'Mark as posted' }).click()
  }
  await expect(page.getByText('All done. Marked as posted to Instagram, YouTube, and TikTok.')).toBeVisible()
  await page.getByRole('button', { name: 'YouTube Shorts' }).click()
  await expect(page.getByRole('link', { name: 'See it on YouTube' })).toHaveAttribute('href', links.YouTube)
  await page.getByRole('link', { name: 'All posts' }).click()
  await expect(page.locator('.posts li')).toContainText('Posted')
})

test('a change after approval clears it, and the page says so', async ({ page }) => {
  await choose(page)
  await words(page)
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await approve(page, 'YouTube')
  await step(page, 'Write')
  await page.getByLabel('Title, for YouTube only').fill('How we sharpen a plane')
  await expect(place(page, 'YouTube Shorts')).toContainText('The text changed, so the approval was cleared. Approve it again for YouTube.')
  await expect(place(page, 'Instagram Reels')).not.toContainText('cleared')
  await step(page, 'Approve')
  await expect(page.getByRole('region', { name: 'Instagram Reels' })).toContainText('Approved')
  await expect(page.getByRole('region', { name: 'YouTube Shorts' })).toContainText('the approval was cleared')
  await step(page, 'Post')
  await page.getByRole('button', { name: 'YouTube Shorts' }).click()
  await expect(page.getByText('Not approved yet.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Mark as posted' })).toHaveCount(0)
})

test('after a reload it asks for the video again, and knows a different one', async ({ page }) => {
  await choose(page)
  await words(page)
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await expect(page.getByRole('region', { name: 'Instagram Reels' })).toContainText('Approved')
  await page.reload()
  await expect(page.getByText('This page does not keep your video.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Approve for YouTube' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Instagram Reels' })).toContainText('Approved')

  await page.getByLabel('Choose the video again').setInputFiles(clip('other.webm'))
  await expect(page.getByText('other.webm is a different video.')).toBeVisible()
  await page.getByRole('button', { name: 'Keep the first video' }).click()
  await page.getByLabel('Choose the video again').setInputFiles(clip('tall.webm'))
  await expect(page.getByRole('button', { name: 'Approve for YouTube' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Instagram Reels' })).toContainText('Approved')

  await page.reload()
  await page.getByLabel('Choose the video again').setInputFiles(clip('other.webm'))
  await page.getByRole('button', { name: 'Use this video' }).click()
  await expect(page.getByRole('region', { name: 'Instagram Reels' })).toContainText('The video changed, so the approval was cleared.')
})

test('a post can be backed up, deleted and brought back', async ({ page }) => {
  await choose(page)
  await words(page)
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await page.getByRole('link', { name: 'Backup' }).click()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).click()])
  expect(file.suggestedFilename()).toMatch(/^social-posting-hq-backup-\d{4}-\d\d-\d\d\.json$/)
  const path = await file.path()
  const before = await saved(page)
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click()
  await expect(page.getByText('Everything was deleted.')).toBeVisible()
  expect(await saved(page)).toEqual([])
  await page.getByLabel('Load a backup').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: readFileSync(path) })
  await expect(page.getByText('1 post added.')).toBeVisible()
  expect(await saved(page)).toEqual(before)
  await page.getByLabel('Load a backup').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(page.getByRole('alert')).toHaveText('This is not a Social Posting HQ backup.')
})
