import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { approve, choose, clip, expect, KEY, saved, step, test, words } from './help.ts'

/** Saved work never vanishes: not by a paste, not by one bad post, not by a backup. */
const json = (name: string, text: string) => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) })

/** Three saved posts, the way the page saves them. */
async function three(page: Page) {
  for (const title of ['First', 'Second', 'Third']) {
    await choose(page)
    await words(page, title)
  }
  return saved(page)
}

test('too long a paste is met at the field, and every post is still there after a reload', async ({ page }) => {
  await choose(page)
  await words(page, 'An older post')
  await choose(page, 'other.webm')
  await words(page, 'A newer post', 'Kept as it was.')
  const caption = page.getByLabel('Caption', { exact: true })
  await caption.fill('x'.repeat(100_001))
  await expect(page.getByRole('alert').filter({ hasText: 'That is too long to keep here. The most is 100,000 characters. Your text was not changed.' })).toBeVisible()
  await expect(caption).toHaveValue('Kept as it was.')
  await page.getByLabel('Hashtags', { exact: true }).fill('one')
  await page.reload()
  await expect(caption).toHaveValue('Kept as it was.')
  await caption.fill('x'.repeat(100_000))
  await expect(page.getByText('too long to keep here')).toHaveCount(0)
  await page.reload()
  await expect(caption).toHaveValue('x'.repeat(100_000))
  await page.getByRole('link', { name: 'All posts' }).click()
  await expect(page.locator('.posts li')).toHaveCount(2)
  await expect(page.getByText('could not be read')).toHaveCount(0)
})

test('one post that cannot be read does not hide the others, and can be saved as a file', async ({ page }) => {
  const posts = await three(page)
  posts[1].words.caption = 'x'.repeat(100_001)
  await page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify({ app: 'social-posting-hq', version: 1, posts })])
  await page.goto('')
  await page.reload()
  await expect(page.locator('.posts .name')).toHaveText(['Third', 'First'])
  await expect(page.getByText('Part of your saved list could not be read.')).toBeVisible()

  // It is still there after more work.
  await choose(page, 'other.webm')
  await page.reload()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save the copy' }).click()])
  const kept = JSON.parse(readFileSync(await file.path(), 'utf8'))
  expect(kept.posts).toHaveLength(1)
  expect(kept.posts[0].words.caption).toHaveLength(100_001)
  await page.getByRole('button', { name: 'Delete the copy' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete the copy' }).click()
  await expect(page.getByText('could not be read')).toHaveCount(0)
  await page.goto('')
  await page.reload()
  await expect(page.getByText('could not be read')).toHaveCount(0)
  await expect(page.locator('.posts li')).toHaveCount(3)
})

test('a delete that could not be done is not called done', async ({ page }) => {
  const [first] = await three(page)
  // The same post twice: one is read, the other is put aside. Without the first, the second would be a post again.
  await page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify({ app: 'social-posting-hq', version: 1, posts: [first, first] })])
  await page.goto('#/backup')
  await page.reload()
  const all = async () => {
    await page.getByRole('button', { name: 'Delete everything' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click()
  }
  await all()
  await expect(page.getByText('Your last change could not be saved, so it was not made.')).toBeVisible()
  await expect(page.getByText('Nothing was deleted.')).toBeVisible()
  await expect(page.getByText('Everything was deleted.')).toHaveCount(0)
  await page.goto(`#/post/${first.id}/write`)
  await page.getByRole('button', { name: 'Delete this post' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete the post' }).click()
  await expect(page.getByText('Nothing was deleted.')).toBeVisible()
  // The way out is on the screen.
  await page.getByRole('button', { name: 'Delete the copy' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete the copy' }).click()
  await page.goto('#/backup')
  await all()
  await expect(page.getByText('Everything was deleted.')).toBeVisible()
  expect(await saved(page)).toHaveLength(0)
})

test('a rescue file from the first version loads as far as it can be read', async ({ page }) => {
  const posts = await three(page)
  posts[1].words.caption = 'x'.repeat(100_001)
  await page.evaluate(() => localStorage.clear())
  await page.goto('#/backup')
  await page.reload()
  await page.getByLabel('Load a backup').setInputFiles({ ...json('social-posting-hq-unreadable.txt', JSON.stringify({ app: 'social-posting-hq', version: 1, posts })), mimeType: 'text/plain' })
  await expect(page.getByRole('alert')).toContainText('This backup is damaged or was changed by hand. Nothing was loaded.')
  await page.getByRole('button', { name: 'Load the 2 posts that can be read' }).click()
  await expect(page.getByText('2 posts added. 1 could not be read and was left out.')).toBeVisible()
  await page.getByRole('link', { name: 'Social Posting HQ' }).click()
  await expect(page.locator('.posts .name')).toHaveText(['Third', 'First'])
})

test('a backup that brings back a removed posted mark says so', async ({ page }) => {
  await choose(page)
  await words(page)
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await step(page, 'Post')
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
  const all = JSON.stringify({ app: 'social-posting-hq', version: 1, saved: new Date().toISOString(), posts: await saved(page) })
  await page.getByRole('button', { name: 'Instagram Reels' }).click()
  await page.getByRole('button', { name: 'Mark as not posted' }).click()
  await page.getByRole('button', { name: 'Remove the mark' }).click()
  await page.getByRole('link', { name: 'Backup' }).click()
  await page.getByLabel('Load a backup').setInputFiles(json('backup.json', all))
  await expect(page.getByText('These are marked as posted here now, because the backup says so:')).toBeVisible()
  await page.getByRole('link', { name: 'How we sharpen a chisel, Instagram' }).click()
  await page.getByRole('button', { name: 'Instagram Reels' }).click()
  await expect(page.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
})

test('with two videos to choose from, the page says which one the details belong to', async ({ page }) => {
  await choose(page)
  await page.reload()
  await page.getByLabel('Choose the video again').setInputFiles(clip('other.webm'))
  await expect(page.locator('.again')).toContainText('The details here are for tall.webm.')
})

test('an error on the list leaves the button where it was', async ({ page }) => {
  await choose(page)
  await page.goto('')
  const button = page.locator('.head .button')
  const before = await button.boundingBox()
  await page.getByLabel('Choose a video').setInputFiles(clip('notes.mp4'))
  await expect(page.getByRole('alert').filter({ hasText: 'is not a video this page can read' })).toBeVisible()
  expect(await button.boundingBox()).toEqual(before)
})

test('the licenses name where the source of each package is', async ({ page }) => {
  const text = await (await page.request.get('licenses.txt')).text()
  expect(text).toContain('Source: https://github.com/Vanilagy/mediabunny')
  expect(text.match(/^Source: https:\/\/github\.com\//gm)).toHaveLength(4)
})

test('Delete everything does not look like Load a backup', async ({ page }) => {
  await choose(page)
  await page.getByRole('link', { name: 'Backup' }).click()
  await expect(page.getByRole('button', { name: 'Delete everything' }).first()).toHaveClass('quiet')
})
