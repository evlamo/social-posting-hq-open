import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { approve, choose, clip, expect, saved, standIns, step, test, words } from './help.ts'

/** Posted, taken back, posted again some days later, and then an older or a newer backup is loaded. The list has to keep saying what went out last. */

const OLD = 'https://www.instagram.com/reel/OLDoldOLD1/'
const file = (buffer: Buffer) => ({ name: 'backup.json', mimeType: 'application/json', buffer })
async function backup(page: Page) {
  await page.getByRole('link', { name: 'Backup', exact: true }).click()
  const [down] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).click()])
  return file(readFileSync(await down.path()))
}
const day = (page: Page, d: number) => page.clock.setSystemTime(new Date(`2026-12-0${d}T15:00:00`))
const list = (page: Page) => page.getByRole('link', { name: 'Social Posting HQ' }).click()
const row = (page: Page) => page.locator('.posts li')
const mark = async (page: Page) => (await saved(page))[0].spots.instagram.posted
const note = (page: Page) => page.locator('.other', { hasText: 'There is another mark for Instagram' })
const box = (page: Page, text: string) => page.locator('.again', { hasText: text })
const KEPT = 'Kept the version from this browser.'
const SWAPPED = 'The version of the post in the backup changed last, so its mark counts.'

/** December 2: posted with a link, and a backup. */
async function first(page: Page) {
  await page.clock.install({ time: new Date('2026-12-02T15:00:00') })
  await standIns(page)
  await choose(page)
  await words(page, 'Buns', 'Old words', '')
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await step(page, 'Post')
  await page.getByLabel('Link to the post (optional)').fill(OLD)
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByText(/^Marked as posted Dec 2/)).toBeVisible()
  return backup(page)
}
/** December 6: the mark is taken back, and the post goes out again. The link is not at hand yet. */
async function again(page: Page, change: { caption?: string; video?: string }) {
  await day(page, 6)
  await list(page)
  await row(page).getByRole('link').first().click()
  await step(page, 'Post')
  await page.getByRole('button', { name: 'Mark as not posted' }).click()
  await page.getByRole('button', { name: 'Remove the mark' }).click()
  await expect(page.getByRole('button', { name: 'Mark as not posted' })).toHaveCount(0)
  if (change.caption) { await step(page, 'Write'); await page.getByLabel('Caption', { exact: true }).fill(change.caption) }
  await page.reload()
  await step(page, 'Check')
  await page.getByLabel('Choose the video again').setInputFiles(clip(change.video ?? 'tall.webm'))
  if (change.video) await page.getByRole('button', { name: 'Use this video' }).click()
  await expect(page.getByLabel('Change the video')).toBeAttached({ timeout: 30_000 })
  if (change.caption || change.video) { await step(page, 'Approve'); await approve(page, 'Instagram') }
  await step(page, 'Post')
  await expect(page.getByLabel('Link to the post (optional)')).toHaveValue('')
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByText(/^Marked as posted Dec 6/)).toBeVisible()
  return mark(page)
}
async function load(page: Page, from: ReturnType<typeof file>) {
  await day(page, 8)
  await page.getByRole('link', { name: 'Backup', exact: true }).click()
  await page.getByLabel('Load a backup').setInputFiles(from)
}
/** The older mark is beside the post, with all that it says, until the person is done with it. */
async function shownBeside(page: Page, text: string) {
  await expect(note(page)).toContainText('There is another mark for Instagram: posted Dec 2, 2026.')
  await expect(note(page)).toContainText('What went out on Dec 2, 2026: tall.webm')
  await expect(note(page)).toContainText(text)
  await expect(note(page)).toContainText(OLD)
  await note(page).getByRole('button', { name: 'OK' }).click()
  await expect(note(page)).toHaveCount(0)
}

test('other words went out last, and an older backup does not take their place', async ({ page }) => {
  const old = await first(page)
  const last = await again(page, { caption: 'New words' })
  await load(page, old)
  await expect(page.getByText('1 post kept from this browser.')).toBeVisible()
  expect(await mark(page)).toEqual(last)
  await expect(box(page, KEPT).getByRole('link', { name: 'Buns' })).toBeVisible()
  await expect(box(page, KEPT)).toContainText('The other text or mark is beside the post:')
  await box(page, KEPT).getByRole('link', { name: 'Buns' }).click()
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue('New words')
  await shownBeside(page, 'Old words')
  await page.getByRole('button', { name: /^Delete this one/ }).click()
  await list(page)
  await expect(row(page)).toContainText('posted to Instagram Dec 6')
  await expect(row(page)).not.toContainText('Instagram Dec 2')
  await expect(row(page)).not.toContainText('Needs a look')
  expect(await mark(page)).toEqual(last)
})

test('the last edit can keep the earlier posting, and OK deletes the other record, not that mark', async ({ page }) => {
  const old = await first(page)
  const earlier = await mark(page)
  await again(page, { caption: 'New words' })
  const later = await backup(page)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await load(page, old)
  await expect(page.getByText('1 post added.')).toBeVisible()
  await list(page)
  await row(page).getByRole('link').first().click()
  await step(page, 'Write')
  await page.getByLabel('Title, for YouTube only').fill('Fresh buns')
  await load(page, later)
  await expect(box(page, KEPT)).toContainText('The other text or mark is beside the post:')
  await box(page, KEPT).getByRole('link', { name: 'Fresh buns' }).click()
  await expect(note(page)).toContainText('There is another mark for Instagram: posted Dec 6, 2026.')
  await expect(note(page)).toContainText('The mark from the last edited version of the post counts: Dec 2, 2026.')
  await expect(note(page)).toContainText('OK deletes this other record from your list and keeps the mark for Dec 2, 2026.')
  expect(await mark(page)).toEqual(earlier)
  await note(page).getByRole('button', { name: 'OK' }).click()
  await expect(note(page)).toHaveCount(0)
  await page.reload()
  await expect(page.getByLabel('Title, for YouTube only')).toHaveValue('Fresh buns')
  await expect(note(page)).toHaveCount(0)
  expect(await mark(page)).toEqual(earlier)
})

test('another video went out last, and an older backup does not take its place', async ({ page }) => {
  const old = await first(page)
  const last = await again(page, { video: 'other.webm' })
  await load(page, old)
  await expect(page.getByText('1 post kept from this browser.')).toBeVisible()
  await expect(box(page, KEPT).getByRole('link', { name: 'Buns' })).toBeVisible()
  expect(await mark(page)).toEqual(last)
  await list(page)
  await expect(row(page)).toContainText('other.webm, made Dec 2, posted to Instagram Dec 6')
  await expect(row(page)).not.toContainText('tall.webm')
  await expect(row(page)).toContainText('Needs a look')
  await row(page).getByRole('link').first().click()
  await shownBeside(page, 'Old words')
})

test('after the counted mark is removed, OK does not promise to keep it', async ({ page }) => {
  const old = await first(page)
  await again(page, {})
  await load(page, old)
  await box(page, KEPT).getByRole('link', { name: 'Buns' }).click()
  await step(page, 'Post')
  await expect(note(page)).toContainText('OK deletes this other record from your list and keeps the mark for Dec 6, 2026. Copy its link first if you still need it.')
  await page.getByRole('button', { name: 'Mark as not posted' }).click()
  await page.getByRole('button', { name: 'Remove the mark' }).click()
  await expect(note(page).getByText('OK deletes this other record from your list. Copy its link first if you still need it.')).toBeVisible()
  await expect(note(page)).not.toContainText('Dec 6')
  await note(page).getByRole('button', { name: 'OK' }).click()
  await expect(note(page)).toHaveCount(0)
  expect(await mark(page)).toBeNull()
})

test('the same post went out twice, and the link of the first time is not put on the second', async ({ page }) => {
  const old = await first(page)
  const last = await again(page, {})
  await load(page, old)
  await expect(box(page, KEPT).getByRole('link', { name: 'Buns' })).toBeVisible()
  expect(await mark(page)).toEqual(last)
  await box(page, KEPT).getByRole('link', { name: 'Buns' }).click()
  await step(page, 'Post')
  await expect(page.getByText(/^Marked as posted Dec 6/)).toBeVisible()
  await expect(page.getByRole('link', { name: 'See it on Instagram' })).toHaveCount(0)
  await shownBeside(page, 'Old words')
})

test('on another device with the old list, the newer backup brings the newer mark', async ({ page }) => {
  const old = await first(page)
  const last = await again(page, { caption: 'New words' })
  const newer = await backup(page)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.getByLabel('Load a backup').setInputFiles(old)
  await expect(page.getByText('1 post added.')).toBeVisible()
  await load(page, newer)
  await expect(page.getByText('1 post updated.')).toBeVisible()
  expect(await mark(page)).toEqual(last)
  await expect(page.getByText(KEPT)).toHaveCount(0)
  await expect(box(page, SWAPPED)).toContainText('The mark that was here is beside it')
  await box(page, SWAPPED).getByRole('link', { name: 'Buns, Instagram' }).click()
  await expect(page.getByText(/^Marked as posted Dec 6/)).toBeVisible()
  await shownBeside(page, 'Old words')
  await list(page)
  await expect(row(page)).toContainText('posted to Instagram Dec 6')
})

test('two tabs marked it, one of them while storage was full: the newer mark counts, without the link of the other', async ({ page, context }) => {
  await page.clock.install({ time: new Date('2026-12-02T15:00:00') })
  await standIns(page)
  await choose(page)
  await words(page, 'Buns', 'Old words', '')
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await step(page, 'Post')
  const other = await context.newPage()
  await standIns(other)
  await other.goto(page.url())
  await step(other, 'Check')
  await other.getByLabel('Choose the video again').setInputFiles(clip('tall.webm'))
  await expect(other.getByLabel('Change the video')).toBeAttached({ timeout: 30_000 })
  await step(other, 'Post')
  // This tab cannot save its mark.
  await page.evaluate(() => {
    const real = Storage.prototype.setItem
    Object.assign(window, { giveRoom: () => { Storage.prototype.setItem = real } })
    Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError') }
  })
  await page.getByLabel('Link to the post (optional)').fill(OLD)
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByText(/^Marked as posted Dec 2/)).toBeVisible()
  await day(page, 6)
  await other.clock.setSystemTime(new Date('2026-12-06T15:00:00'))
  await other.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(other.getByText(/^Marked as posted Dec 6/)).toBeVisible()
  const last = await mark(other)
  // Both are on this tab's screen now, and saved once there is room.
  await expect(page.getByText(/^Marked as posted Dec 6/)).toBeVisible()
  await expect(note(page)).toContainText('There is another mark for Instagram: posted Dec 2, 2026.')
  await page.evaluate(() => (window as unknown as { giveRoom: () => void }).giveRoom())
  // No reload here: that would throw away what this tab could not save.
  await list(page)
  await page.getByLabel('Choose a video').setInputFiles(clip('other.webm'))
  await expect(page.getByRole('heading', { level: 1, name: 'Check: other.webm' })).toBeVisible({ timeout: 30_000 })
  await list(page)
  const buns = row(page).filter({ hasText: 'Buns' })
  await expect(buns).toContainText('posted to Instagram Dec 6')
  await expect(buns).toContainText('Needs a look')
  const post = (await saved(page)).find((p: { words: { title: string } }) => p.words.title === 'Buns')
  expect(post.spots.instagram.posted).toEqual(last)
  await buns.getByRole('link').first().click()
  await shownBeside(page, 'Old words')
})

test('a link that only the older backup has is added to the same mark, and the page says so', async ({ page }) => {
  await first(page)
  const [post] = await saved(page)
  const old = file(Buffer.from(JSON.stringify({ app: 'social-posting-hq', version: 1, posts: [post] })))
  await page.evaluate((p) => { p.spots.instagram.posted.link = ''; p.changed = '2026-12-03T15:00:00.000Z'; localStorage.setItem('social-posting-hq', JSON.stringify({ app: 'social-posting-hq', version: 1, posts: [p] })) }, post)
  await page.reload()
  await load(page, old)
  await expect(page.getByText('1 post updated.')).toBeVisible()
  await expect(box(page, 'The mark of these got its link from the backup:').getByRole('link', { name: 'Buns, Instagram' })).toBeVisible()
  expect((await mark(page)).link).toBe(OLD)
})
