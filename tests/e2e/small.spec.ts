import type { Page } from '@playwright/test'
import { approve, choose, clip, expect, KEY, saved, settled, step, test, words } from './help.ts'

/** What the page says and keeps when something small goes differently than planned. */
const TEXT = 'The text of this post was changed in another tab or by a backup.'
const OLD = 'The text was changed since you pressed Copy.'
const deaf = (page: Page) => page.addInitScript(() => window.addEventListener('storage', (e) => e.stopImmediatePropagation(), true))
const fakeCopy = (page: Page) => page.addInitScript(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => {} } }) })
const reason = (page: Page, text: string) => page.getByRole('alert').filter({ hasText: text })

async function ready(page: Page, short: string) {
  await choose(page)
  await words(page)
  await step(page, 'Approve')
  await approve(page, short)
  await step(page, 'Post')
}
/** Another tab changes the caption and approves it again. */
async function change(page: Page, short: 'Instagram' | 'YouTube', text: string) {
  const other = await page.context().newPage()
  await other.goto(page.url())
  await step(other, 'Write')
  await other.getByLabel('Caption', { exact: true }).fill(text)
  await step(other, 'Approve')
  await other.getByLabel('Choose the video again').setInputFiles(clip('tall.webm'))
  await approve(other, short)
  const place = short === 'YouTube' ? 'youtube' : 'instagram'
  await expect.poll(async () => (await saved(page))[0].spots[place].approved?.text).toContain(text)
  await other.close()
}

for (const next of ['Copy title', 'Save the video']) test(`the reason under a copy button goes away once something else worked, ${next}`, async ({ page }) => {
  await deaf(page)
  await fakeCopy(page)
  await ready(page, 'YouTube')
  await change(page, 'YouTube', 'Other words.')
  await page.getByRole('button', { name: 'Copy description' }).click()
  await expect(reason(page, `Not copied. ${TEXT} Read it again first.`)).toBeVisible()
  await page.getByRole('button', { name: next }).click()
  await expect(reason(page, TEXT)).toHaveCount(0)
})

for (const hears of [true, false]) test(`words that changed after they were copied are not recorded without a word, ${hears ? 'seen' : 'not seen'} on screen`, async ({ page }) => {
  if (!hears) await deaf(page)
  await fakeCopy(page)
  await ready(page, 'Instagram')
  await page.getByRole('button', { name: 'Copy caption' }).click()
  await expect(page.getByText('Copied')).toBeVisible()
  await change(page, 'Instagram', 'Other words.')
  if (hears) await expect(page.locator('.copy')).toContainText('Other words.')
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(reason(page, OLD)).toBeVisible()
  await expect(page.locator('.copy')).toContainText('Other words.')
  expect((await saved(page))[0].spots.instagram.posted).toBeNull()
  // The person knows by now, so the second press counts.
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
  expect((await saved(page))[0].spots.instagram.posted.text).toContain('Other words.')
})

test('words that were copied again are marked at the first press', async ({ page }) => {
  await fakeCopy(page)
  await ready(page, 'Instagram')
  await page.getByRole('button', { name: 'Copy caption' }).click()
  await change(page, 'Instagram', 'Other words.')
  await expect(page.locator('.copy')).toContainText('Other words.')
  await page.getByRole('button', { name: 'Copy caption' }).click()
  await expect(page.getByText('Copied')).toBeVisible()
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
})

const LINK = 'https://www.instagram.com/reel/abc/'
async function marked(page: Page) {
  await ready(page, 'Instagram')
  await page.getByLabel('Link to the post (optional)').fill(LINK)
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByRole('link', { name: 'See it on Instagram' })).toBeVisible()
}
test('the second tap of a double tap does not answer the question', async ({ page }) => {
  await marked(page)
  await page.getByRole('button', { name: 'Mark as not posted' }).click()
  const yes = page.getByRole('button', { name: 'Remove the mark' })
  const box = (await yes.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down({ clickCount: 2 })
  await page.mouse.up({ clickCount: 2 })
  await expect(page.getByRole('dialog')).toBeVisible()
  expect((await saved(page))[0].spots.instagram.posted.link).toBe(LINK)
})
test.describe('with a finger', () => {
  test.use({ hasTouch: true })
  test('the second tap of a double tap does not answer the question', async ({ page }) => {
    await marked(page)
    // Both taps in one go, as fast as a finger can.
    await page.evaluate(() => {
      for (const name of ['Mark as not posted', 'Remove the mark']) {
        const button = [...document.querySelectorAll('.stack button')].find((b) => b.textContent === name)!
        button.dispatchEvent(new PointerEvent('click', { bubbles: true, cancelable: true, pointerType: 'touch', detail: 1 }))
      }
    })
    await expect(page.getByRole('dialog')).toBeVisible()
    expect((await saved(page))[0].spots.instagram.posted.link).toBe(LINK)
    await page.waitForTimeout(600)
    await page.getByRole('button', { name: 'Remove the mark' }).tap()
    await expect(page.getByRole('button', { name: 'Mark as posted' })).toBeVisible()
  })
})
test('a removed mark leaves its link in the field, so it can be marked again', async ({ page }) => {
  await marked(page)
  await page.getByRole('button', { name: 'Mark as not posted' }).click()
  await expect(page.getByRole('dialog')).toContainText(/The mark of [A-Z][a-z]+ \d+, \d{4} goes away with its link/)
  await page.getByRole('button', { name: 'Remove the mark' }).click()
  await expect(page.getByLabel('Link to the post (optional)')).toHaveValue(LINK)
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByRole('link', { name: 'See it on Instagram' })).toHaveAttribute('href', LINK)
})
test('the question says when the text it was posted with goes away too', async ({ page }) => {
  const GONE = 'The text saved with this mark goes away too'
  await marked(page)
  await page.getByRole('button', { name: 'Mark as not posted' }).click()
  await expect(page.getByRole('dialog')).not.toContainText(GONE)
  await page.getByRole('button', { name: 'Keep the mark' }).click()
  await step(page, 'Write')
  await page.getByLabel('Caption', { exact: true }).fill('Other words.')
  await step(page, 'Post')
  await page.getByRole('button', { name: 'Instagram Reels' }).click()
  await page.getByRole('button', { name: 'Mark as not posted' }).click()
  await expect(page.getByRole('dialog')).toContainText(GONE)
})

test('the top of Post names the places that still need approval', async ({ page }) => {
  await choose(page)
  await words(page)
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await step(page, 'Post')
  const main = page.locator('main')
  await expect(main).toContainText('Do these steps for each approved place. Still to approve: YouTube and TikTok.')
  await expect(page.locator('.hand > li').last()).toHaveText('Mark as posted')
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(main).toContainText('Marked as posted: Instagram. Approve YouTube and TikTok to see the steps for posting there.')
  await expect(page.getByText('Approve it first.')).toHaveCount(0)
  await page.getByRole('link', { name: 'Approve YouTube and TikTok' }).click()
  await approve(page, 'YouTube')
  await approve(page, 'TikTok')
  await step(page, 'Post')
  await expect(main).toContainText('You post it yourself. Do these steps for each place still to post.')
})

test('each step says only what can be done by then', async ({ page }) => {
  const names = () => page.locator('.hand .button').evaluateAll((all) => all.map((e) => e.textContent))
  await choose(page)
  await words(page)
  await step(page, 'Post')
  await expect(page.getByText('Approve it first.')).toBeVisible()
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await approve(page, 'YouTube')
  await step(page, 'Post')
  // One text can wait on the clipboard while the site opens.
  await expect(page.locator('.hand')).toContainText('paste the caption')
  expect(await names()).toEqual(['Save the video', 'Copy caption', 'Open Instagram in a new tab', 'Mark as posted'])
  // Of two, the second copy would wipe the first one, so the site has to be open already.
  await page.getByRole('button', { name: 'YouTube Shorts' }).click()
  await expect(page.locator('.hand')).toContainText('one at a time')
  expect(await names()).toEqual(['Save the video', 'Open YouTube in a new tab', 'Copy title', 'Copy description', 'Mark as posted'])
})

test('a missing title is one press away from the field for it', async ({ page }) => {
  await choose(page)
  await step(page, 'Approve')
  await page.getByRole('region', { name: 'YouTube Shorts' }).getByRole('link', { name: 'Write' }).click()
  await expect(page.getByLabel('Title, for YouTube only')).toBeVisible()
})

test('what two tabs changed says that deleting it leaves the post as it is', async ({ page }) => {
  await choose(page)
  await words(page)
  await settled(page)
  const [one] = await saved(page)
  await page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify({ app: 'social-posting-hq', version: 1, posts: [{ ...one, aside: [{ what: 'caption', place: null, text: 'Other words.' }] }] })])
  await page.reload()
  await expect(page.locator('.other')).toContainText('If you delete it, the text in your post stays.')
  await page.getByRole('button', { name: 'Delete this one' }).click()
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue('Two stones and a strop.')
})
