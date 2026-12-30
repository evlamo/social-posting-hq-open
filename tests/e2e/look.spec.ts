import { AxeBuilder } from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { approve, choose, expect, step, test, words } from './help.ts'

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
  await page.getByRole('button', { name: 'It is not posted' }).click()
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
  await press('Approve for YouTube')
  await page.keyboard.press('Space')
  await press('Next: post')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Post: Keys only')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await press('Mark as posted')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Instagram Reels' }).locator('..')).toContainText('Posted')
})
