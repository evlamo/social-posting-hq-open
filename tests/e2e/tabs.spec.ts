import { appendFileSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import type { Download, Page } from '@playwright/test'
import { approve, choose, clip, expect, saved, step, test, words } from './help.ts'

/** Two real tabs on one saved list. The rule: a file is only used for a post while it is the video saved with that post. */
const MOVED = 'The video of this post was changed in another tab or by a backup.'
const region = (page: Page) => page.getByRole('region', { name: 'Instagram Reels' })
const spot = async (page: Page) => (await saved(page))[0].spots.instagram

/** This tab does not hear about changes, so its screen stays as it was drawn. That is the moment between a change and the redraw, held still. */
const deaf = (page: Page) => page.addInitScript(() => window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true))

async function second(page: Page) {
  const other = await page.context().newPage()
  await other.goto(page.url())
  return other
}
async function useOther(page: Page) {
  await step(page, 'Check')
  await page.getByLabel('Choose the video again').setInputFiles(clip('other.webm'))
  await page.getByRole('button', { name: 'Use this video' }).click()
  await expect(page.locator('main video')).toHaveCount(1)
}
async function backup(from: Page) {
  await from.getByRole('link', { name: 'Backup' }).click()
  const [file] = await Promise.all([from.waitForEvent('download'), from.getByRole('button', { name: 'Save a backup' }).click()])
  return { name: 'backup.json', mimeType: 'application/json', buffer: readFileSync(await file.path()) }
}
async function ready(page: Page) {
  await choose(page)
  await words(page)
  await step(page, 'Approve')
}

test('a video changed in a second tab is not played, saved or marked in the first one', async ({ page }) => {
  await ready(page)
  await approve(page, 'Instagram')
  const other = await second(page)
  await useOther(other)
  await step(other, 'Approve')
  await approve(other, 'Instagram')

  await expect(region(page)).toContainText('Approved')
  await expect(page.getByText(MOVED)).toBeVisible()
  await expect(page.locator('main video')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Approve for/ })).toHaveCount(0)
  await step(page, 'Post')
  await expect(page.getByText(MOVED)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save the video' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Mark as posted' })).toHaveCount(0)

  // The first file is now the different one. The right file brings everything back, and it is what gets handed over.
  await page.getByLabel('Choose the video again').setInputFiles(clip('tall.webm'))
  await expect(page.getByText('tall.webm is a different video.')).toBeVisible()
  await page.getByRole('button', { name: 'Keep the first video' }).click()
  await page.getByLabel('Choose the video again').setInputFiles(clip('other.webm'))
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save the video' }).click()])
  expect(readFileSync(await file.path()).equals(readFileSync(clip('other.webm')))).toBe(true)
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
})

test('a video changed by a loaded backup is not approved with the file held here', async ({ page, browser, baseURL }) => {
  await ready(page)
  const here = page.url()
  const first = await backup(page)

  const away = await browser.newContext({ baseURL: baseURL!, acceptDownloads: true })
  const far = await away.newPage()
  await far.goto('#/backup')
  await far.getByLabel('Load a backup').setInputFiles(first)
  await expect(far.getByText('1 post added.')).toBeVisible()
  await far.getByRole('link', { name: 'All posts' }).or(far.getByRole('link', { name: 'Social Posting HQ' })).first().click()
  await far.locator('.posts a').first().click()
  await useOther(far)
  const changed = await backup(far)
  await away.close()

  await page.getByLabel('Load a backup').setInputFiles(changed)
  await expect(page.getByText('1 post updated.')).toBeVisible()
  await page.evaluate((url) => { window.location.hash = new URL(url).hash }, here)
  await expect(page.getByText(MOVED)).toBeVisible()
  await expect(page.locator('main video')).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Approve for/ })).toHaveCount(0)
  expect((await spot(page)).approved).toBeNull()
})

test('an approval never lands on a video or a text that this screen did not show', async ({ page }) => {
  await deaf(page)
  await ready(page)
  const other = await second(page)
  await step(other, 'Write')
  await other.getByLabel('Caption', { exact: true }).fill('Words nobody approved.')
  await approve(page, 'Instagram')
  await expect(page.getByRole('alert').filter({ hasText: 'The text of this post was changed in another tab or by a backup.' })).toBeVisible()
  expect((await spot(page)).approved).toBeNull()
  // The screen now shows the new text, so a second press is a real yes to it.
  await expect(region(page)).toContainText('Words nobody approved.')
  await approve(page, 'Instagram')
  await expect(region(page).getByText('Approved', { exact: true })).toBeVisible()
  expect((await spot(page)).approved.text).toContain('Words nobody approved.')

  await useOther(other)
  await approve(page, 'YouTube')
  await expect(page.getByRole('alert').filter({ hasText: MOVED })).toBeVisible()
  expect((await saved(page))[0].spots.youtube.approved).toBeNull()
  await expect(page.locator('main video')).toHaveCount(0)
})

test('Save the video and Mark as posted look again when they are pressed', async ({ page }) => {
  await deaf(page)
  await ready(page)
  await approve(page, 'Instagram')
  await step(page, 'Post')
  const other = await second(page)
  await useOther(other)
  await step(other, 'Approve')
  await approve(other, 'Instagram')
  await expect(region(other).getByText('Approved', { exact: true })).toBeVisible()
  let handed = 0
  page.on('download', () => { handed++ })
  await page.getByRole('button', { name: 'Save the video' }).click()
  await expect(page.getByText(MOVED).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Save the video' })).toHaveCount(0)
  expect(handed).toBe(0)

  await other.close()
  await page.getByLabel('Choose the video again').setInputFiles(clip('other.webm'))
  await expect(page.getByRole('button', { name: 'Mark as posted' })).toBeVisible()
  const third = await second(page)
  await third.goto(page.url().replace(/post$/, 'check'))
  await third.getByLabel('Choose the video again').setInputFiles(clip('tall.webm'))
  await third.getByRole('button', { name: 'Use this video' }).click()
  await step(third, 'Approve')
  await approve(third, 'Instagram')
  await expect(region(third).getByText('Approved', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByText(MOVED).first()).toBeVisible()
  expect((await spot(page)).posted).toBeNull()
})

/** Writes down what the page copies, so the test does not depend on what a browser allows. */
const catchCopies = (page: Page) => page.addInitScript(() => {
  const all: string[] = []
  Object.assign(window, { copies: all })
  Object.defineProperty(navigator.clipboard, 'writeText', { value: async (t: string) => { all.push(t) } })
})
const copies = (page: Page) => page.evaluate(() => (window as unknown as { copies: string[] }).copies)

test('Copy looks again when it is pressed, and never copies words that are not approved any more', async ({ page }) => {
  await deaf(page)
  await catchCopies(page)
  await ready(page)
  await approve(page, 'YouTube')
  await step(page, 'Post')
  const other = await second(page)
  const change = async (label: string, text: string, again: boolean) => {
    await step(other, 'Write')
    await other.getByLabel(label, { exact: true }).fill(text)
    await expect.poll(async () => (await saved(page))[0].spots.youtube.approved).toBeNull()
    if (!again) return
    await step(other, 'Approve')
    if (await other.getByLabel('Choose the video again').count()) await other.getByLabel('Choose the video again').setInputFiles(clip('tall.webm'))
    await approve(other, 'YouTube')
    await expect.poll(async () => (await saved(page))[0].spots.youtube.approved).not.toBeNull()
  }
  const CHANGED = 'The text of this post was changed in another tab or by a backup.'
  for (const [label, button, text] of [['Caption', 'Copy description', 'New words.'], ['Title, for YouTube only', 'Copy title', 'A new title']] as const) {
    await change(label, text, true)
    const before = (await copies(page)).length
    await page.getByRole('button', { name: button }).click()
    await expect(page.getByRole('alert').filter({ hasText: CHANGED })).toBeVisible()
    expect(await copies(page)).toHaveLength(before)
    // The new words are on the screen now, so a second press is about them.
    await expect(page.locator('.copy').filter({ hasText: text })).toBeVisible()
    await page.getByRole('button', { name: button }).click()
    await expect(page.locator('.copy').filter({ hasText: text }).getByText('Copied')).toBeVisible()
    await expect(page.getByRole('alert').filter({ hasText: CHANGED })).toHaveCount(0)
    expect((await copies(page)).at(-1)).toContain(text)
  }
  const before = (await copies(page)).length
  await change('Caption', 'Nobody approved this.', false)
  await page.getByRole('button', { name: 'Copy description' }).click()
  await expect(page.getByText('Not approved yet.')).toBeVisible()
  expect(await copies(page)).toHaveLength(before)
})

for (const event of ['pageshow', 'visibilitychange'] as const) test(`a page that comes back reads the list again, ${event}`, async ({ page }) => {
  // Firefox keeps a page in memory for the back button and does not tell it what changed meanwhile. Playwright can't follow such a page, so only the return is played here.
  await deaf(page)
  await ready(page)
  await approve(page, 'Instagram')
  await step(page, 'Post')
  const other = await second(page)
  await step(other, 'Write')
  await other.getByLabel('Caption', { exact: true }).fill('Changed while it was away.')
  await expect.poll(async () => (await spot(page)).approved).toBeNull()
  await expect(page.getByRole('button', { name: 'Copy caption' })).toBeVisible()
  await page.evaluate((name) => (name === 'pageshow' ? window : document).dispatchEvent(new Event(name)), event)
  await expect(page.getByText('Not approved yet.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copy caption' })).toHaveCount(0)
})

test('pressing play on a video that was changed in another tab takes it off the screen', async ({ page }) => {
  await deaf(page)
  await ready(page)
  const other = await second(page)
  await useOther(other)
  await expect(page.locator('main video')).toHaveCount(3)
  await page.locator('main video').first().evaluate((v: HTMLVideoElement) => { v.muted = true; void v.play().catch(() => {}) })
  await expect(page.getByText(MOVED)).toBeVisible()
  await expect(page.locator('main video')).toHaveCount(0)
})

test('a posted mark made in another tab is not deleted unseen', async ({ page }) => {
  await deaf(page)
  await ready(page)
  await approve(page, 'Instagram')
  const other = await second(page)
  await step(other, 'Post')
  await other.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(other.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
  await page.getByRole('button', { name: 'Delete this post' }).click()
  await page.getByRole('button', { name: 'Delete the post' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'This post was marked as posted in another tab or by a backup. Nothing is deleted yet.' })).toBeVisible()
  expect(await saved(page)).toHaveLength(1)
  // The question is put again and names the record now, so a second yes is meant.
  await expect(page.getByRole('dialog')).toContainText('the record of what you posted')
  await page.getByRole('button', { name: 'Delete the post' }).click()
  await expect.poll(() => saved(page)).toHaveLength(0)
})

test('an approval taken back in another tab cannot be used here', async ({ page }) => {
  await deaf(page)
  await ready(page)
  await approve(page, 'Instagram')
  await step(page, 'Post')
  const other = await second(page)
  const takeBack = async () => {
    await step(other, 'Approve')
    await other.getByRole('button', { name: 'Take back approval' }).click()
    await expect.poll(async () => (await spot(page)).approved).toBeNull()
  }
  await takeBack()
  let handed = 0
  page.on('download', () => { handed++ })
  await page.getByRole('button', { name: 'Save the video' }).click()
  await expect(page.getByText('Not approved yet.')).toBeVisible()
  expect(handed).toBe(0)

  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await step(page, 'Post')
  await expect(page.getByRole('button', { name: 'Mark as posted' })).toBeVisible()
  await other.reload()
  await takeBack()
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByText('Not approved yet.')).toBeVisible()
  expect((await spot(page)).posted).toBeNull()
})

test('a post marked in another tab is not handed over again, and an unmarked one takes no link', async ({ page }) => {
  await deaf(page)
  await ready(page)
  await approve(page, 'Instagram')
  await step(page, 'Post')
  const other = await second(page)
  await other.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(other.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
  let handed = 0
  page.on('download', () => { handed++ })
  await page.getByRole('button', { name: 'Save the video' }).click()
  await expect(page.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
  expect(handed).toBe(0)

  await other.getByRole('button', { name: 'Mark as not posted' }).click()
  await other.getByRole('button', { name: 'Remove the mark' }).click()
  await expect.poll(async () => (await spot(page)).posted).toBeNull()
  await page.getByLabel('Link to the post', { exact: true }).fill('instagram.com/reel/a')
  await page.getByRole('button', { name: 'Add the link' }).click()
  await expect(page.getByRole('button', { name: 'Mark as posted' })).toBeVisible()
  expect((await spot(page)).posted).toBeNull()
})

for (const way of ['one', 'all'] as const) test(`a post deleted in another tab does not come back from this one, ${way}`, async ({ page }) => {
  const actions: [string, () => Promise<void>][] = [
    ['Write', () => page.getByLabel('Caption', { exact: true }).fill('Typed after it was deleted.')],
    ['Approve', () => approve(page, 'YouTube')],
    ['Post', () => page.getByRole('button', { name: 'Save the video' }).click()],
    ['Post', () => page.getByRole('button', { name: 'Mark as posted' }).click()],
  ]
  await deaf(page)
  let handed = 0
  page.on('download', () => { handed++ })
  for (const [at, act] of actions) {
    await ready(page)
    await approve(page, 'Instagram')
    await step(page, at)
    const other = await second(page)
    if (way === 'one') {
      await other.getByRole('button', { name: 'Delete this post' }).click()
      await other.getByRole('button', { name: 'Delete the post' }).click()
    } else {
      await other.getByRole('link', { name: 'Backup' }).click()
      await other.getByRole('button', { name: 'Delete everything' }).click()
      await other.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click()
    }
    await expect.poll(() => saved(page)).toHaveLength(0)
    await other.close()
    await act()
    await expect(page.getByText('That post is not here')).toBeVisible()
    expect(await saved(page)).toHaveLength(0)
  }
  expect(handed).toBe(0)
})

test('text typed in two tabs: the last words win, and an approval in the other tab goes away', async ({ page }) => {
  await deaf(page)
  await ready(page)
  await step(page, 'Write')
  const other = await second(page)
  await step(other, 'Approve')
  // Each tab holds its own file, so this one asks for it first.
  await expect(other.getByRole('button', { name: /^Approve for/ })).toHaveCount(0)
  await other.getByLabel('Choose the video again').setInputFiles(clip('tall.webm'))
  await approve(other, 'Instagram')
  await expect.poll(async () => (await spot(page)).approved).not.toBeNull()
  await page.getByLabel('Caption', { exact: true }).fill('Typed on the older screen.')
  await expect(page.getByText('Saving changes...')).toHaveCount(0)
  expect((await spot(page)).approved).toBeNull()
  await expect(region(other)).toContainText('Typed on the older screen.')
  await expect(region(other)).toContainText('The text changed, so the approval was cleared.')
})

test('a backup loaded in another tab: an approval here does not land on what it brought', async ({ page }) => {
  await deaf(page)
  await ready(page)
  const other = await second(page)
  const file = await backup(other)
  const all = JSON.parse(file.buffer.toString())
  all.posts[0].words.caption = 'Words from the backup.'
  all.posts[0].changed = '2099-01-01T00:00:00.000Z'
  await other.getByLabel('Load a backup').setInputFiles({ ...file, buffer: Buffer.from(JSON.stringify(all)) })
  await expect(other.getByText('1 post updated.')).toBeVisible()
  await approve(page, 'Instagram')
  await expect(page.getByRole('alert').filter({ hasText: 'The text of this post was changed in another tab or by a backup.' })).toBeVisible()
  expect((await spot(page)).approved).toBeNull()
})

test('a new video chosen here does not replace the one that another tab just marked as posted', async ({ page }) => {
  await deaf(page)
  await ready(page)
  await approve(page, 'Instagram')
  await expect(region(page).getByText('Approved', { exact: true })).toBeVisible()
  const first = (await spot(page)).approved.print
  await step(page, 'Check')
  const other = await second(page)
  await step(other, 'Post')
  await other.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(other.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
  await page.getByLabel('Change the video').setInputFiles(clip('other.webm'))
  await expect(page.getByText('This post went out to Instagram, so it keeps its video.')).toBeVisible()
  expect((await saved(page))[0].video.print).toBe(first)
  expect((await spot(page)).posted.print).toBe(first)
  await step(page, 'Approve')
  await expect(region(page).getByText('Posted')).toBeVisible()
})

test('Delete everything does not take posts this screen did not count', async ({ page }) => {
  await deaf(page)
  await ready(page)
  await page.getByRole('link', { name: 'Backup' }).click()
  const other = await page.context().newPage()
  await choose(other, 'other.webm')
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Your list was changed in another tab or by a backup. Nothing is deleted yet.')
  expect(await saved(page)).toHaveLength(2)
  await expect(page.getByRole('dialog')).toContainText('2 posts')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click()
  await expect(page.getByText('Everything was deleted.')).toBeVisible()
  await expect(other.getByText('That post is not here')).toBeVisible()
})

/** Approves a file for Instagram, changes it on disk, and presses Save the video. */
async function changedOnDisk(page: Page, mine: string, change: () => void) {
  copyFileSync(clip('tall.webm'), mine)
  await page.goto('')
  await page.getByLabel('Choose a video').setInputFiles(mine)
  await words(page)
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await step(page, 'Post')
  change()
  const handed: Download[] = []
  page.on('download', (d) => { handed.push(d) })
  await page.getByRole('button', { name: 'Save the video' }).click()
  return handed
}
const REFUSED = 'was changed or moved after you chose it'

test('a file that was changed on disk after the approval is not handed over', async ({ page, browserName }, info) => {
  const mine = info.outputPath('mine.webm')
  const handed = await changedOnDisk(page, mine, () => appendFileSync(mine, 'one more line'))
  if (browserName === 'firefox') {
    // Firefox reads a chosen file only as far as it went when it was chosen. What was added later must not be handed over.
    await expect.poll(() => handed.length).toBe(1)
    expect(readFileSync(await handed[0]!.path()).equals(readFileSync(clip('tall.webm'))), 'exactly the approved file').toBe(true)
    return
  }
  await expect(page.getByRole('alert').filter({ hasText: REFUSED })).toBeVisible()
  await expect(page.getByLabel('Choose the video again')).toBeAttached()
  expect(handed).toHaveLength(0)
})

test('a file that has other bytes in the same length after the approval is not handed over', async ({ page }, info) => {
  const mine = info.outputPath('mine.webm')
  const handed = await changedOnDisk(page, mine, () => {
    const bytes = readFileSync(mine)
    bytes[bytes.length >> 1]! ^= 255
    writeFileSync(mine, bytes)
  })
  await expect(page.getByRole('alert').filter({ hasText: REFUSED })).toBeVisible()
  await expect(page.getByLabel('Choose the video again')).toBeAttached()
  expect(handed).toHaveLength(0)
})
