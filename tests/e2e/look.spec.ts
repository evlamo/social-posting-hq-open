import { AxeBuilder } from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { approve, choose, clip, expect, KEY, saved, step, test, words } from './help.ts'

/** A backup file with these posts in it. */
const file = (posts: unknown[]) => ({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'social-posting-hq', version: 1, saved: new Date().toISOString(), posts })) })

/** SHOTS=folder saves a picture of every screen. */
async function look(page: Page, name: string, scheme: string) {
  const found = await new AxeBuilder({ page }).analyze()
  expect(found.violations.map((v) => `${name}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(wide, `${name} scrolls sideways`).toBeLessThanOrEqual(0)
  expect(await page.locator('.button.main:visible').count(), `${name} has one main button at most`).toBeLessThanOrEqual(1)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${test.info().project.name}-${scheme}-${name}.png`, fullPage: true })
}

for (const scheme of ['light', 'dark'] as const) test(`every screen is clean, ${scheme}`, async ({ page }) => {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await page.goto('')
  await look(page, '1-start', scheme)
  await choose(page, 'wide.mp4')
  await look(page, '2-check-problems', scheme)
  // The heading takes the focus so a screen reader starts there. It is not a control, so it gets no ring.
  await expect(page.getByRole('heading', { level: 1 })).toHaveCSS('outline-style', 'none')
  await choose(page)
  await page.locator('summary').first().click()
  await look(page, '3-check', scheme)
  const video = page.locator('main video')
  const size = (await video.boundingBox())!
  expect(Math.min(size.width, size.height), 'the video is big enough for its own buttons').toBeGreaterThanOrEqual(240)
  await expect(video, 'no black edge beside the picture').not.toHaveCSS('background-color', 'rgb(0, 0, 0)')
  await words(page)
  await look(page, '4-write', scheme)
  await page.getByRole('button', { name: 'Change for TikTok' }).click()
  await page.getByLabel('Hashtags for TikTok').fill('one two three four five six')
  await look(page, '5-write-own', scheme)
  await step(page, 'Approve')
  await look(page, '6-approve', scheme)
  for (const p of ['Instagram', 'YouTube', 'TikTok']) await approve(page, p)
  await look(page, '7-approved', scheme)
  await step(page, 'Post')
  await look(page, '8-post', scheme)
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await page.getByRole('button', { name: 'Instagram Reels' }).click()
  await look(page, '9-posted', scheme)
  const lefts = await page.locator('.stack .body > :is(p, form, button):not(:empty)').evaluateAll((all) => all.map((e) => Math.round(e.getBoundingClientRect().left)))
  expect(new Set(lefts).size, 'everything under the name starts on one line').toBe(1)
  await page.getByRole('button', { name: 'Mark as not posted' }).click()
  const box = (await page.getByRole('dialog').boundingBox())!
  expect(Math.abs(box.y + box.height / 2 - page.viewportSize()!.height / 2), 'the question is halfway down').toBeLessThanOrEqual(1)
  await look(page, '10-ask', scheme)
  expect(Math.abs(box.x + box.width / 2 - page.viewportSize()!.width / 2), 'the question is in the middle').toBeLessThanOrEqual(1)
  await page.keyboard.press('Escape')
  await step(page, 'Approve')
  await page.reload()
  await step(page, 'Post')
  await look(page, '11-after-reload', scheme)
  await page.getByRole('link', { name: 'All posts' }).click()
  await look(page, '12-posts', scheme)
  await page.getByRole('link', { name: 'Limits' }).click()
  await look(page, '13-limits', scheme)
  await page.getByRole('link', { name: 'Backup' }).click()
  await look(page, '14-backup', scheme)
})

for (const scheme of ['light', 'dark'] as const) test(`every message is clean, ${scheme}`, async ({ page }) => {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await choose(page)
  await words(page)
  await page.getByLabel('Caption', { exact: true }).fill('x'.repeat(100_001))
  await expect(page.getByText('That is too long to keep here.')).toBeVisible()
  await look(page, '15-too-long', scheme)
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  const other = await page.context().newPage()
  await other.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await other.goto(page.url())
  await step(other, 'Check')
  await other.getByLabel('Choose the video again').setInputFiles(clip('other.webm'))
  await expect(other.getByRole('button', { name: 'Use this video' })).toBeVisible()
  await look(other, '16-other-video', scheme)
  await other.getByRole('button', { name: 'Use this video' }).click()
  await expect(page.getByText('The video of this post was changed in another tab or by a backup.')).toBeVisible()
  await look(page, '17-moved-approve', scheme)
  await step(other, 'Approve')
  await approve(other, 'Instagram')
  await step(page, 'Post')
  await look(page, '18-moved-post', scheme)
  await step(other, 'Post')
  await other.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(other.getByText(/^Marked as posted [A-Z]/)).toBeVisible()

  const posts = await saved(page)
  await other.close()
  await page.getByRole('button', { name: 'Mark as not posted' }).click()
  await page.getByRole('button', { name: 'Remove the mark' }).click()
  await page.getByRole('link', { name: 'Backup' }).click()
  await page.getByLabel('Load a backup').setInputFiles(file([...posts, { id: 'broken' }]))
  await expect(page.getByRole('button', { name: 'Load the 1 post that can be read' })).toBeVisible()
  await look(page, '19-damaged-backup', scheme)
  await page.getByLabel('Load a backup').setInputFiles(file(posts))
  await expect(page.getByText('These are marked as posted here now')).toBeVisible()
  await look(page, '20-marks-back', scheme)
  await page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify({ app: 'social-posting-hq', version: 1, posts: [...posts, { id: 'broken' }] })])
  await page.goto('')
  await page.reload()
  await expect(page.getByText('Part of your saved list could not be read.')).toBeVisible()
  await page.getByLabel('Choose a video').setInputFiles(clip('notes.mp4'))
  await expect(page.getByText('is not a video this page can read')).toBeVisible()
  await look(page, '21-part-of-the-list', scheme)
})

for (const scheme of ['light', 'dark'] as const) test(`what two tabs changed is clean, ${scheme}`, async ({ page }) => {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await choose(page)
  await words(page)
  await page.getByRole('button', { name: 'Change for TikTok' }).click()
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  await step(page, 'Post')
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
  const post = async (aside: unknown[]) => {
    const [one] = await saved(page)
    await page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify({ app: 'social-posting-hq', version: 1, posts: [{ ...one, aside }] })])
    await page.reload()
  }
  await post([
    { what: 'caption', place: null, text: 'Two stones, a strop and ten quiet minutes.' },
    { what: 'caption', place: 'tiktok', text: `${'A long one. '.repeat(40)}${'x'.repeat(90)}` },
  ])
  await step(page, 'Write')
  await expect(page.locator('.field .other')).toHaveCount(2)
  await look(page, '22-other-text', scheme)
  await post([
    { what: 'back', place: null, text: '' }, { what: 'video', place: null, text: 'another-clip.mp4' }, { what: 'caption', place: 'instagram', text: 'Not used any more.' },
    { what: 'posted', place: 'instagram', text: 'https://www.instagram.com/reel/abc/' }, { what: 'posted', place: 'instagram', text: '' },
  ])
  await expect(page.locator('main > .others .other')).toHaveCount(5)
  await look(page, '23-other-rest', scheme)
  await page.getByRole('link', { name: 'All posts' }).click()
  await expect(page.locator('.posts .badge')).toHaveText('Needs a look')
  await look(page, '24-needs-a-look', scheme)
  await page.locator('.posts a').click()
  for (let left = 5; left > 0; left--) {
    await page.locator('.other .row button').last().click()
    await expect(page.locator('.other')).toHaveCount(left - 1)
    await expect(page.getByRole('heading', { level: 1 }), 'the focus is not lost').toBeFocused()
  }
  await page.getByRole('button', { name: 'Delete this post' }).click()
  const [one] = await saved(page)
  const other = await page.context().newPage()
  await other.goto('')
  await other.evaluate(([k, v]) => localStorage.setItem(k!, v!), [KEY, JSON.stringify({ app: 'social-posting-hq', version: 1, posts: [{ ...one, words: { ...one.words, title: 'Changed meanwhile' } }] })])
  await other.close()
  await expect(page.getByRole('heading', { level: 1, includeHidden: true })).toContainText('Changed meanwhile')
  await page.getByRole('button', { name: 'Delete the post' }).click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Nothing is deleted yet.')
  await look(page, '25-ask-again', scheme)
  await page.getByRole('button', { name: 'Keep the post' }).click()
  await page.getByRole('link', { name: 'All posts' }).click()
  await expect(page.locator('.posts .badge')).toHaveText('1 of 3 posted')
  await look(page, '26-part-posted', scheme)
})

for (const scheme of ['light', 'dark'] as const) test(`the sample is clean, ${scheme}`, async ({ page }) => {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
  await page.goto('?sample')
  await expect(page.locator('.facts')).toBeVisible({ timeout: 30_000 })
  await look(page, '27-sample-check', scheme)
  await page.getByRole('link', { name: 'All posts' }).click()
  await look(page, '28-sample-posts', scheme)
  await page.getByRole('link', { name: 'Backup' }).click()
  await look(page, '29-sample-backup', scheme)
  await page.getByRole('link', { name: 'Social Posting HQ' }).click()
  await page.locator('.posts a').click()
  await page.getByRole('button', { name: 'Delete this post' }).click()
  await page.getByRole('button', { name: 'Delete the post' }).click()
  await expect(page.getByRole('button', { name: 'Open the sample again' })).toBeEnabled()
  await look(page, '30-sample-empty', scheme)
})

test('long words and names do not break the page', async ({ page }) => {
  await choose(page)
  await words(page, 'x'.repeat(100), `https://example.com/${'long'.repeat(60)}`, 'y'.repeat(90))
  for (const s of ['Write', 'Approve', 'Post']) { await step(page, s); await look(page, `long-${s}`, 'light') }
  await page.getByRole('link', { name: 'All posts' }).click()
  await look(page, 'long-posts', 'light')
})

test('everything works from the keyboard', async ({ page }) => {
  await choose(page)
  const press = async (name: string | RegExp) => {
    const seen: string[] = []
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab')
      const { label, ring } = await page.evaluate(() => {
        const e = document.activeElement!
        const named = e.closest('label') ?? (e.id ? document.querySelector(`label[for="${e.id}"]`) : null) ?? e
        return { label: e === document.body ? '' : named.textContent ?? '', ring: getComputedStyle(e.matches('.hidden') ? named : e).outlineStyle }
      })
      seen.push(label.trim().slice(0, 30))
      if (typeof name === 'string' ? label.trim() === name : name.test(label)) {
        expect(ring, `${name} shows focus`).not.toBe('none')
        return
      }
    }
    throw new Error(`Tab never reached ${name}. It went through: ${seen.join(' | ')}`)
  }
  await press('Next: write')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await press('Title, for YouTube only')
  await page.keyboard.type('Keys only')
  await press('Next: approve')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Approve: Keys only')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await press('Approve for Instagram')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Instagram Reels' })).toBeFocused()
  await press('Approve for YouTube')
  await page.keyboard.press('Space')
  await expect(page.getByRole('heading', { name: 'YouTube Shorts' })).toBeFocused()
  await press('Next: post')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Post: Keys only')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await press('Mark as posted')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Instagram Reels' }).locator('..')).toContainText('Posted')
})
