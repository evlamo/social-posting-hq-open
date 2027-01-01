import { test as base, expect, type Page } from '@playwright/test'
import { PLACE } from '../../src/limits.ts'

export const clip = (name: string) => `tests/clips/${name}`
export const KEY = 'social-posting-hq'

const OPENS: string[] = Object.values(PLACE).map((p) => p.opens)
/** Every test also proves two things: no tab asked anybody outside for anything, and the first one raised no error. A site that the person opens from a step is their own visit. */
export const test = base.extend<{ watched: void }>({
  watched: [async ({ page, baseURL }, use) => {
    const outside: string[] = []
    const errors: string[] = []
    const home = new URL(baseURL!).origin
    page.context().on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && new URL(r.url()).origin !== home && !(r.isNavigationRequest() && OPENS.includes(r.url()))) outside.push(r.url()) })
    const sockets = (p: Page) => p.on('websocket', (w) => outside.push(w.url()))
    sockets(page)
    page.context().on('page', sockets)
    page.on('pageerror', (e) => errors.push(String(e)))
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
    await use()
    expect(outside, 'requests to outside').toEqual([])
    expect(errors.filter((e) => !/media resource|MEDIA_|decode|unsupported/i.test(e)), 'errors on the page').toEqual([])
  }, { auto: true }],
})
export { expect }

export const place = (page: Page, name: string) => page.locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) })
/** Goes to a step and waits until it is on the screen. */
export async function step(page: Page, name: string) {
  await page.getByRole('navigation', { name: 'Steps' }).getByRole('link', { name, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`^${name}: `) })).toBeVisible()
}
export const saved = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? '{"posts":[]}').posts, KEY)

/** Waits until every save this tab has asked for is done. Its message comes only after half a second, so its absence proves nothing. */
export const settled = (page: Page) => page.evaluate((k) => navigator.locks.request(k, () => {}), KEY)

/** Picks a video on the first screen and waits for its checks. */
export async function choose(page: Page, name = 'tall.webm') {
  await page.goto('')
  await page.getByLabel('Choose a video').setInputFiles(clip(name))
  await expect(page.getByRole('heading', { level: 1, name: `Check: ${name}` })).toBeVisible({ timeout: 30_000 })
}
export async function words(page: Page, title = 'How we sharpen a chisel', caption = 'Two stones and a strop.', tags = 'woodwork handtools') {
  await step(page, 'Write')
  await page.getByLabel('Title, for YouTube only').fill(title)
  await page.getByLabel('Caption', { exact: true }).fill(caption)
  await page.getByLabel('Hashtags', { exact: true }).fill(tags)
}
export const approve = (page: Page, short: string) => page.getByRole('button', { name: `Approve for ${short}`, exact: true }).click()
/** Stands in for the three sites, so that no test ever reaches them. */
export async function standIns(page: Page) {
  await page.context().route(/^https?:\/\/(?!localhost)/, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>Stand-in</title>' }))
}
