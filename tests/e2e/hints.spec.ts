import type { Page } from '@playwright/test'
import { approve, choose, clip, expect, place, standIns, step, test, words } from './help.ts'

/** Small things the page says at the moment they matter. */
async function ready(page: Page, ...shorts: string[]) {
  await choose(page)
  await words(page)
  await step(page, 'Approve')
  for (const short of shorts) await approve(page, short)
  await step(page, 'Post')
}

test('the first screen says what the check finds, and the name of the page says what it is', async ({ page }) => {
  await page.goto('')
  await expect(page.locator('.start')).toContainText('It also finds missing sound and files that stop early.')
  await expect(page).toHaveTitle('Video checker for Reels, Shorts and TikTok | Social Posting HQ')
  // Before any script runs, which is what a search engine or a shared link may see.
  expect(await (await page.request.get(page.url())).text()).toContain('<title>Video checker for Reels, Shorts and TikTok | Social Posting HQ</title>')
})

test('a wide clip is not called a fit for TikTok, and the approval card says so too', async ({ page }) => {
  const says = 'Wide. TikTok gives no rule we could find.'
  await choose(page, 'wide.mp4')
  await expect(place(page, 'TikTok').locator('.badge')).toHaveText('Worth a look')
  await expect(place(page, 'TikTok').getByText(says)).toBeVisible()
  await words(page)
  await step(page, 'Approve')
  await expect(page.getByRole('region', { name: 'TikTok' })).toContainText(says)
  await expect(page.getByRole('button', { name: 'Approve for TikTok' })).toBeVisible()
})

test('saving the video can be skipped, before and after a reload', async ({ page }) => {
  await ready(page, 'Instagram')
  await expect(page.locator('.hand')).toContainText('Skip this if you still have the video.')
  await page.reload()
  await expect(page.locator('.hand')).toContainText('Skip this if you still have the video.')
  await expect(page.locator('.hand').getByLabel('Choose the video again')).toBeAttached()
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
})

test.describe('on a small touch screen', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('the steps begin with the caption and name the app', async ({ page, browserName }) => {
    test.skip(browserName === 'firefox', 'Playwright has no phone mode for it.')
    await standIns(page)
    await ready(page, 'Instagram', 'YouTube')
    const steps = page.locator('.hand > li')
    await expect(steps.nth(0).getByRole('button', { name: 'Copy caption' })).toBeVisible()
    await expect(steps.nth(1)).toContainText('Skip this if you still have the video.')
    await expect(steps.nth(2)).toContainText('Open the Instagram app. Add the video, then paste the caption.')
    await expect(steps.nth(2).getByRole('link', { name: 'Open Instagram in a new tab' })).toBeVisible()
    await page.getByRole('button', { name: 'YouTube Shorts' }).click()
    await expect(steps.nth(1)).toContainText('Open the YouTube app. Add the video. Then copy the title and description here and paste them there, one at a time.')
    await expect(steps.nth(2).getByRole('button', { name: 'Copy title' })).toBeVisible()
  })
  test('the notice that nothing is saved stays in sight', async ({ page, browserName }) => {
    test.skip(browserName === 'firefox', 'Playwright has no phone mode for it.')
    await choose(page)
    await step(page, 'Write')
    await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError') } })
    const tags = page.getByLabel('Hashtags', { exact: true })
    await tags.scrollIntoViewIfNeeded()
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await tags.fill('buns')
    const note = page.getByRole('alert').filter({ hasText: 'storage is full, so your last change is not saved' })
    await expect(note).toBeInViewport({ ratio: 0.95 })
    // And it does not lie over the field that is being typed in.
    await expect.poll(async () => { const [a, b] = [(await note.boundingBox())!, (await tags.boundingBox())!]; return a.y + a.height <= b.y || b.y + b.height <= a.y }).toBe(true)
    await expect(tags).toBeInViewport()
    await expect(tags).toBeFocused()
  })
})

test('a pasted link is still there after a look at another place or step', async ({ page }) => {
  await ready(page, 'Instagram', 'YouTube')
  const field = page.getByLabel('Link to the post (optional)')
  await field.fill('https://www.instagram.com/reel/abc/')
  await page.getByRole('button', { name: 'YouTube Shorts' }).click()
  await expect(field).toHaveValue('')
  await page.getByRole('button', { name: 'Instagram Reels' }).click()
  await expect(field).toHaveValue('https://www.instagram.com/reel/abc/')
  await step(page, 'Write')
  await step(page, 'Post')
  await expect(field).toHaveValue('https://www.instagram.com/reel/abc/')
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await page.getByRole('button', { name: 'Instagram Reels' }).click()
  await expect(page.getByRole('link', { name: 'See it on Instagram' })).toBeVisible()
})

test('a stop says when its limit was read, once that is long ago', async ({ page }) => {
  await choose(page, 'wide.mp4')
  await expect(place(page, 'YouTube Shorts')).not.toContainText('may have changed')
  await page.clock.setFixedTime(new Date('2028-01-05T10:00:00'))
  await page.reload()
  await expect(place(page, 'YouTube Shorts')).toContainText('Wide. A Short has to be square or tall. This limit was read in Dec 2026 and may have changed.')
  await expect(place(page, 'Instagram Reels')).not.toContainText('may have changed')
})

test('the words and places of the last post can be used again, not its video or approval', async ({ page }) => {
  await choose(page)
  await expect(page.getByRole('button', { name: /^Start from the last post/ })).toHaveCount(0)
  await page.getByRole('checkbox', { name: 'YouTube Shorts' }).uncheck()
  await step(page, 'Write')
  await page.getByLabel('Caption', { exact: true }).fill('Fresh buns.')
  await page.getByLabel('Hashtags', { exact: true }).fill('bakery')
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await expect(page.getByRole('region', { name: 'Instagram Reels' })).toContainText('Approved')
  await page.goto('')
  await page.getByLabel('Choose a video').setInputFiles(clip('other.webm'))
  await expect(page.getByRole('heading', { level: 1, name: 'Check: other.webm' })).toBeVisible({ timeout: 30_000 })
  await step(page, 'Write')
  await page.getByRole('button', { name: 'Start from the last post' }).click()
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue('Fresh buns.')
  await expect(page.getByLabel('Hashtags', { exact: true })).toHaveValue('bakery')
  await expect(page.getByRole('button', { name: 'Start from the last post' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'YouTube Shorts' })).toHaveCount(0)
  await step(page, 'Approve')
  await expect(page.getByRole('region', { name: 'Instagram Reels' })).not.toContainText('Approved')
  await expect(page.getByRole('button', { name: 'Approve for Instagram' })).toBeVisible()
})
