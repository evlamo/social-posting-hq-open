import { readFileSync } from 'node:fs'
import { AxeBuilder } from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { approve, choose, clip, expect, KEY, place, saved, settled, standIns, step, test, words } from './help.ts'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const backup = async (page: Page) => {
  await page.getByRole('link', { name: 'Backup', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Backup' })).toBeVisible()
}
const mark = (page: Page) => button(page, 'Mark as posted').click()
const instagram = (page: Page) => place(page, 'Instagram Reels')
const double = 'Tea #mint\n\n#mint'
async function prepare(page: Page, caption = 'Friday special', tags = '', all = false) {
  await choose(page)
  await words(page, 'Tea', caption, tags)
  await step(page, 'Approve')
  await approve(page, 'Instagram')
  if (all) for (const name of ['YouTube', 'TikTok']) await approve(page, name)
  await settled(page)
}

for (const width of [1366, 390]) test.describe(`handoff at ${width}`, () => {
  const phone = width === 390
  const viewport = { width, height: phone ? 844 : 768 }
  test.use({ viewport, hasTouch: phone, isMobile: phone, timezoneId: 'America/Chicago', permissions: ['clipboard-read', 'clipboard-write'] })

  for (const allowed of [false, true]) test.describe(allowed ? 'allowed' : 'denied', () => {
    test.use({ acceptDownloads: allowed })
    test('requesting a download proves nothing about the file', async ({ page }) => {
      await prepare(page)
      await step(page, 'Post')
      const main = page.locator('main')
      for (const name of ['Save the video', 'Save a backup']) {
        if (name === 'Save a backup') await backup(page)
        const [file] = await Promise.all([page.waitForEvent('download'), button(page, name).click()])
        expect(!!await file.failure()).toBe(!allowed)
        await settled(page)
        const text = await main.innerText()
        expect.soft(text).toContain(file.suggestedFilename())
        expect.soft(text).toContain('Look for')
        expect.soft(text).not.toContain('saved to your downloads')
        if (allowed && name === 'Save the video') expect(readFileSync(await file.path())).toEqual(readFileSync(clip('tall.webm')))
      }
      expect.soft(await main.innerText()).not.toContain('not confirmed')
      expect.soft(await main.innerText()).toContain('One step left')
      await page.reload()
      await button(page, 'Save a backup').waitFor()
      expect.soft(await main.innerText()).toContain('not confirmed')
      if (allowed) {
        const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Save a backup').click()])
        expect(JSON.parse(readFileSync(await file.path(), 'utf8')).posts).toEqual(await saved(page))
        await button(page, 'I have the file').click()
        await expect(main).toContainText('Last confirmed backup')
      }
    })
  })

  test('old download dates are not confirmations', async ({ page }) => {
    await choose(page)
    await page.evaluate((key) => localStorage.setItem(`${key}-backup`, '2026-12-01T12:00:00Z'), KEY)
    await backup(page)
    expect(await page.locator('main').innerText()).toContain('not confirmed')
  })

  test('saving the unreadable copy also asks the person to check', async ({ page }) => {
    await page.goto('')
    await page.evaluate((key) => localStorage.setItem(key, 'broken'), KEY)
    await page.reload()
    const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Save the copy').click()])
    expect(readFileSync(await file.path(), 'utf8')).toBe('broken')
    expect(await page.locator('main').innerText()).toContain(`Look for ${file.suggestedFilename()}`)
  })

  test.describe('damaged list', () => {
    test.use({ acceptDownloads: false })
    test('both choices are readable after a refused copy', async ({ page }) => {
      await page.goto('')
      await page.evaluate((key) => localStorage.setItem(key, 'broken'), KEY)
      await page.reload()
      const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Save the copy').click()])
      expect(await file.failure()).toBeTruthy()
      await button(page, 'Delete the copy').click()
      const dialog = page.getByRole('dialog')
      const remove = dialog.getByRole('button', { name: 'Delete the copy' })
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        await expect(remove).toBeVisible()
        // A transparent button with text the same color as the dialog can pass an automated scan.
        const fill = await remove.evaluate((el) => getComputedStyle(el).backgroundColor)
        expect.soft(fill).not.toBe('rgba(0, 0, 0, 0)')
        await expect.soft(remove).not.toHaveCSS('color', fill, { timeout: 500 })
        const scan = await new AxeBuilder({ page }).include('dialog[open]').withRules(['color-contrast']).analyze()
        expect.soft(scan.violations.flatMap((v) => v.nodes.map((n) => n.failureSummary))).toEqual([])
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${width}-delete-copy-${colorScheme}.png`, fullPage: true })
      }
      await button(page, 'Keep the copy').click()
      expect(await page.evaluate((key) => localStorage.getItem(`${key}-unreadable`), KEY)).toBe('broken')
      expect(await page.locator('main').innerText()).toContain(`Look for ${file.suggestedFilename()}`)
    })
  })

  test('a mark records a decision, not a site visit', async ({ page }) => {
    await prepare(page)
    await step(page, 'Post')
    await mark(page)
    await settled(page)
    await button(page, 'Delete this post').click()
    const dialog = page.getByRole('dialog')
    expect.soft(await dialog.innerText()).toContain('the record of what you marked as posted')
    await button(page, 'Keep the post').click()
    await step(page, 'Write')
    await page.getByLabel('Caption', { exact: true }).fill('A new caption')
    await step(page, 'Post')
    await button(page, 'Mark as not posted').click()
    expect.soft(await dialog.innerText()).toContain('The text saved with this mark goes away too')
    await button(page, 'Keep the mark').click()
    await page.reload()
    await step(page, 'Check')
    await page.getByLabel('Choose the video again').setInputFiles(clip('other.webm'))
    await button(page, 'Make a new post with it').waitFor()
    expect.soft(await page.locator('main').innerText()).toContain('This post is marked as posted to Instagram')
    await page.getByRole('link', { name: 'Social Posting HQ' }).click()
    expect.soft(await page.locator('.posts').innerText()).toContain('marked as posted to Instagram')
    await choose(page)
    expect.soft(await page.locator('main').innerText()).toContain('marked as posted to Instagram')
    await backup(page)
    await button(page, 'Delete everything').click()
    expect.soft(await dialog.innerText()).toContain('Check your backup file first')
    expect(await dialog.innerText()).toContain('the record of what you marked as posted')
  })

  test('one paste removes a repeated tag and its approval', async ({ page }) => {
    await prepare(page, double, 'mint')
    const first = page.url()
    await prepare(page, double, 'mint')
    await step(page, 'Write')
    const second = page.url()
    await page.getByLabel('Caption', { exact: true }).fill('Tea #mint')
    await settled(page)
    expect.soft((await saved(page))[0].spots.instagram.approved).toBeNull()
    await expect(instagram(page).locator('dd')).toHaveText([/^9 of/, /^1 of/])
    await page.goto(first)
    await step(page, 'Post')
    await button(page, 'Copy caption').click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(double)
    await mark(page)
    await settled(page)
    await page.goto(second)
    await step(page, 'Post')
    expect.soft(await button(page, 'Copy caption').count()).toBe(0)
    await step(page, 'Approve')
    await approve(page, 'Instagram')
    await step(page, 'Post')
    await button(page, 'Copy caption').click()
    expect.soft(await page.evaluate(() => navigator.clipboard.readText())).toBe('Tea #mint')
    await mark(page)
    await settled(page)
    expect((await saved(page)).map((p: { spots: { instagram: { posted: { text: string } } } }) => p.spots.instagram.posted.text)).toEqual(['Tea #mint', double])
  })

  test('a second already approved post warns before the first step', async ({ page, context }) => {
    await prepare(page)
    const first = page.url()
    await prepare(page)
    const second = page.url()
    // A tab which missed the warning must still refuse the second mark on press.
    const stale = await context.newPage()
    await stale.addInitScript(() => window.addEventListener('storage', e => e.stopImmediatePropagation(), true))
    await stale.goto(second)
    await step(stale, 'Post')
    await page.goto(first)
    await step(page, 'Post')
    await mark(page)
    await settled(page)
    await page.goto(second)
    await step(page, 'Post')
    const before = instagram(page).locator('.body')
    expect.soft(await before.innerText()).toMatch(/already marked as posted to Instagram on \w+ \d+, \d{4}[\s\S]+(Copy caption|Save the video)/)
    await expect(button(page, 'Mark as posted')).toBeDisabled()
    await mark(stale)
    await expect(stale.getByRole('alert').filter({ hasText: 'not marked again' })).toBeVisible()
    await stale.close()
    expect((await saved(page))[0].spots.instagram.posted).toBeNull()
  })

  test('the day chosen in Chicago stays put on restore in Tokyo', async ({ page, browser, baseURL }) => {
    await prepare(page)
    await step(page, 'Post')
    await mark(page)
    await button(page, 'Change the day').click()
    await page.getByLabel('The day it went out').fill('2026-12-25')
    await button(page, 'Save the day').click()
    await expect(instagram(page)).toContainText('Dec 25, 2026')
    await backup(page)
    const [file] = await Promise.all([page.waitForEvent('download'), button(page, 'Save a backup').click()])
    const away = await browser.newPage({ timezoneId: 'Asia/Tokyo', viewport, hasTouch: phone, isMobile: phone })
    try {
      await away.goto(baseURL!)
      await backup(away)
      await away.getByLabel('Load a backup').setInputFiles({ name: 'tea.json', mimeType: 'application/json', buffer: readFileSync(await file.path()) })
      await expect(away.getByText('1 post added.')).toBeVisible()
      await away.getByRole('link', { name: 'Social Posting HQ' }).click()
      expect.soft(await away.locator('.posts').innerText()).toContain('Dec 25')
      await away.locator('.posts a').click()
      await button(away, 'Change the day').click()
      expect(await away.getByLabel('The day it went out').inputValue()).toBe('2026-12-25')
    } finally { await away.close() }
  })

  test('one Tab after approval offers a shortcut past the players', async ({ page }) => {
    await prepare(page)
    await expect(page.locator('video[controls]')).toHaveCount(3)
    await page.keyboard.press('Tab')
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Skip to Post')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('link', { name: 'Next: post' })).toBeFocused()
  })

  test('a refused link is fully in view and the next steps are for remaining places', async ({ page }) => {
    await prepare(page, 'Friday special', '', true)
    await step(page, 'Post')
    const field = page.getByLabel('Link to the post (optional)')
    await field.fill('https://example.com/a')
    const submit = button(page, 'Mark as posted')
    await submit.evaluate((el) => el.scrollIntoView({ block: 'end' }))
    if (phone) await submit.tap(); else await submit.click()
    const alert = page.getByRole('alert').filter({ hasText: 'That is not a link' })
    await expect.soft(alert).toBeInViewport({ ratio: 1, timeout: 1200 })
    expect((await saved(page))[0].spots.instagram.posted).toBeNull()
    await field.fill('')
    await mark(page)
    await settled(page)
    expect(await page.locator('main').innerText()).toContain('each place still to post')
  })

  test('no caption means no instruction to paste one', async ({ page }) => {
    await standIns(page)
    await prepare(page, '', '', true)
    await step(page, 'Post')
    for (const name of ['Instagram Reels', 'YouTube Shorts', 'TikTok']) {
      await button(page, name).click()
      expect.soft(await page.locator('.hand').innerText()).not.toMatch(/caption|description/i)
      if (name === 'Instagram Reels') {
        const [home] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: /Open Instagram/ }).click()])
        expect(home.url()).toBe('https://www.instagram.com/')
        await home.close()
      }
    }
  })

  test('a video changed in another tab comes before the steps', async ({ page, context }) => {
    await prepare(page)
    await step(page, 'Post')
    const other = await context.newPage()
    await other.goto(page.url())
    await step(other, 'Check')
    await other.getByLabel('Choose the video again').setInputFiles(clip('other.webm'))
    await button(other, 'Use this video').click()
    await step(other, 'Approve')
    await approve(other, 'Instagram')
    await settled(other)
    await other.close()
    await expect(page.getByLabel('Choose the video again')).toBeAttached()
    expect(await page.locator('main > p:not(.back)').first().innerText()).toContain('Choose the video again first')
  })
})
