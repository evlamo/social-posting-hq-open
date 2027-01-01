import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { approve, choose, clip, expect, KEY, place, saved, standIns, step, test, words } from './help.ts'

/** The list is the reason to come back, so what it says has to be what happened. */

const LINK = 'https://www.instagram.com/reel/abc/'
async function posted(page: Page) {
  await standIns(page)
  await choose(page)
  await words(page)
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await step(page, 'Post')
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
}
const row = (page: Page) => page.locator('.posts li')
const list = (page: Page) => page.getByRole('link', { name: 'All posts' }).click()

test('the list says when a post was made and when it went out', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-03T15:00:00') })
  await choose(page)
  await words(page)
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await page.clock.setSystemTime(new Date('2026-12-20T15:00:00'))
  await step(page, 'Post')
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await list(page)
  await expect(row(page)).toContainText('made Dec 3, marked as posted to Instagram Dec 20')
})

test('the day of a mark can be put right, and the list follows', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-20T15:00:00') })
  await posted(page)
  await page.getByRole('button', { name: 'Change the day' }).click()
  const field = page.getByLabel('The day it went out')
  await expect(field).toBeFocused()
  await expect(field).toHaveValue('2026-12-20')
  await field.fill('2026-12-24')
  await page.getByRole('button', { name: 'Save the day' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'That day has not come yet.' })).toBeVisible()
  await field.fill('2026-12-15')
  await page.getByRole('button', { name: 'Save the day' }).click()
  await expect(page.getByText('Marked as posted Dec 15, 2026')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Change the day' })).toBeFocused()
  await list(page)
  await expect(row(page)).toContainText('posted to Instagram Dec 15')
})

test('the question about a mark names its day', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-20T15:00:00') })
  await posted(page)
  await page.getByRole('button', { name: 'Mark as not posted' }).click()
  await expect(page.getByRole('dialog')).toContainText('The mark of Dec 20, 2026 goes away')
})

test('a post that went out keeps its video, and another file gets a post of its own', async ({ page }) => {
  await posted(page)
  await page.reload()
  await step(page, 'Check')
  await page.getByLabel('Choose the video again').setInputFiles(clip('other.webm'))
  await expect(page.getByText('This post is marked as posted to Instagram, so it keeps its video.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Use this video' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Make a new post with it' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Check: other.webm' })).toBeVisible()
  await expect(page.locator('main video')).toHaveCount(1)
  const posts = await saved(page)
  expect(posts.map((p: { video: { name: string } }) => p.video.name)).toEqual(['other.webm', 'tall.webm'])
  expect(posts[1].spots.instagram.posted).toMatchObject({ file: 'tall.webm' })
})

test('a file still being read when the post is marked in another tab does not replace the one that went out', async ({ page, context }) => {
  await standIns(page)
  await choose(page)
  await words(page)
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await step(page, 'Check')
  // Reading the next file waits here until the other tab is done.
  await page.evaluate(() => {
    const real = Blob.prototype.stream
    const wait = new Promise<void>((r) => { Object.assign(window, { goOn: r }) })
    Blob.prototype.stream = function (this: Blob) { return real.call(this).pipeThrough(new TransformStream({ start: () => wait })) }
    const slice = Blob.prototype.arrayBuffer
    Blob.prototype.arrayBuffer = async function (this: Blob) { await wait; return slice.call(this) }
  })
  await page.getByLabel('Change the video').setInputFiles(clip('other.webm'))
  const other = await context.newPage()
  await other.goto(page.url().replace(/check$/, 'post'))
  await other.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(other.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
  await expect(page.getByLabel('Change the video')).toHaveCount(0)
  await page.evaluate(() => (window as unknown as { goOn: () => void }).goOn())
  await expect(page.getByRole('button', { name: 'Make a new post with it' })).toBeVisible()
  expect((await saved(page))[0].video.name).toBe('tall.webm')
  await other.close()
})

test('the same file with the same words says so at once, and there is nothing to press', async ({ page }) => {
  await posted(page)
  await choose(page)
  await expect(page.getByText('This video is also in')).toContainText(/posted to Instagram [A-Z]/)
  await words(page)
  await step(page, 'Approve')
  await expect(place(page, 'Instagram Reels')).toContainText('This exact video and text are already marked as posted to Instagram on')
  await expect(page.getByText('with other text')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Approve for Instagram' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Approve for YouTube' })).toBeVisible()
  await step(page, 'Write')
  await page.getByLabel('Caption', { exact: true }).fill('New words.')
  await step(page, 'Approve')
  await expect(place(page, 'Instagram Reels')).toContainText('with other text')
  await expect(page.getByRole('button', { name: 'Approve for Instagram' })).toBeVisible()
})

test('one post on the site is one link, however it was shared, and a profile is not a post', async ({ page }) => {
  await posted(page)
  await page.getByLabel('Link to the post').fill('https://www.instagram.com/some.shop/')
  await page.getByRole('button', { name: 'Add the link' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'goes to a profile or channel' })).toBeVisible()
  await page.getByLabel('Link to the post').fill(LINK)
  await page.getByRole('button', { name: 'Add the link' }).click()
  await expect(page.getByRole('link', { name: 'See it on Instagram' })).toHaveAttribute('href', LINK)
  await choose(page, 'other.webm')
  await words(page)
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await step(page, 'Post')
  await page.getByLabel('Link to the post (optional)').fill(`${LINK}?igsh=xyz`)
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'already belongs to another post' })).toBeVisible()
})

test('a list saved by version 1.1.0 opens as it was, and does not guess which file went out', async ({ page }) => {
  const old = readFileSync('tests/old/list-1.1.0.json', 'utf8')
  await page.goto('')
  await page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [KEY, old])
  await page.reload()
  await expect(row(page)).toHaveCount(JSON.parse(old).posts.length)
  await expect(row(page).filter({ hasText: 'with another video (its file name was not kept)' })).toHaveCount(1)
  await expect(page.getByText('could not be read')).toHaveCount(0)
  expect(await saved(page)).toEqual(JSON.parse(old).posts)
})
