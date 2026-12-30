import { test as base, expect, type Page } from '@playwright/test'

export const clip = (name: string) => `tests/clips/${name}`
export const KEY = 'social-posting-hq'

/** Every test also proves two things: the page asked nobody outside for anything, and it raised no error. */
export const test = base.extend<{ watched: void }>({
  watched: [async ({ page, baseURL }, use) => {
    const outside: string[] = []
    const errors: string[] = []
    const home = new URL(baseURL!).origin
    page.on('request', (r) => { if (!/^(blob|data):/.test(r.url()) && new URL(r.url()).origin !== home) outside.push(r.url()) })
    page.on('websocket', (w) => outside.push(w.url()))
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
