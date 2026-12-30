import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { choose, expect, saved, test, words } from './help.ts'

/** The list is kept in one browser. These tests are about not losing it, and not mixing it up with another one. */
async function backup(page: Page) {
  await page.getByRole('link', { name: 'Backup', exact: true }).click()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).click()])
  return { name: 'backup.json', mimeType: 'application/json', buffer: readFileSync(await file.path()) }
}
const by = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id)
const list = (page: Page) => page.getByRole('link', { name: 'Social Posting HQ' }).click()

test('a caption that was typed over comes back from a backup, and what is newer here stays until then', async ({ page }) => {
  await choose(page)
  await words(page)
  const file = await backup(page)
  await page.goBack()
  await page.getByLabel('Caption', { exact: true }).fill('oops')
  await page.getByRole('link', { name: 'Backup', exact: true }).click()
  await page.getByLabel('Load a backup').setInputFiles(file)
  await expect(page.getByText('1 post newer here and kept.')).toBeVisible()
  expect((await saved(page))[0].words.caption).toBe('oops')
  await page.getByRole('link', { name: 'How we sharpen a chisel' }).click()
  await expect(page.getByText('There is another caption.')).toBeVisible()
  await expect(page.getByText('Two stones and a strop.', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: /^Use this one/ }).click()
  await expect(page.getByLabel('Caption', { exact: true })).toHaveValue('Two stones and a strop.')
  expect((await saved(page))[0].words.caption).toBe('Two stones and a strop.')
})

test('the list and the backup page say where the list lives and when it was last backed up', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-03T15:00:00') })
  await choose(page)
  await list(page)
  await expect(page.locator('main')).toContainText('This list is kept in this browser only. No backup yet.')
  await page.getByRole('link', { name: 'Make a backup' }).click()
  await expect(page.locator('main')).toContainText('No backup yet.')
  await expect(page.locator('main')).toContainText('Safari does it after 7 days without a visit')
  await backup(page)
  await expect(page.locator('main')).toContainText('Last backup: Dec 3.')
  await page.reload()
  await expect(page.locator('main')).toContainText('Last backup: Dec 3.')
  await list(page)
  await expect(page.locator('main')).toContainText('This list is kept in this browser only. Last backup: Dec 3.')
  // The date belongs to the list. When the list is deleted, the next one starts without it.
  await page.getByRole('link', { name: 'Backup', exact: true }).click()
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click()
  await choose(page)
  await list(page)
  await expect(page.locator('main')).toContainText('No backup yet.')
})

test('the browser is asked to keep the list when there is something to keep, and a no changes nothing', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.storage.persist = async () => { sessionStorage.setItem('asked', String(Number(sessionStorage.getItem('asked') ?? 0) + 1)); throw new Error('no') }
  })
  await page.goto('')
  await expect(page.getByLabel('Choose a video')).toBeAttached()
  const asked = () => page.evaluate(() => sessionStorage.getItem('asked'))
  expect(await asked()).toBeNull()
  await choose(page)
  await expect.poll(asked).toBe('1')
  expect(await saved(page)).toHaveLength(1)
})

test('two copies in two folders of one domain do not share a list', async ({ page, baseURL }) => {
  await choose(page)
  const live = await saved(page)
  // The same built page, answered at other addresses of the same domain.
  const html = await (await page.request.get(baseURL!)).text()
  await page.route(/\/client-[ab]\/$/, (r) => r.fulfill({ contentType: 'text/html', body: html }))
  const at = (folder: string) => new URL(folder, baseURL).href
  await page.goto(at('/client-a/'))
  await expect(page.getByRole('heading', { level: 1, name: 'Get a short video ready to post' })).toBeVisible()
  await page.getByLabel('Choose a video').setInputFiles('tests/clips/other.webm')
  await expect(page.getByRole('heading', { level: 1, name: 'Check: other.webm' })).toBeVisible({ timeout: 30_000 })
  await page.goto(at('/client-b/'))
  await expect(page.getByRole('heading', { level: 1, name: 'Get a short video ready to post' })).toBeVisible()
  await page.goto(at('/client-a/#/backup'))
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click()
  await expect(page.getByText('Everything was deleted.')).toBeVisible()
  expect(await saved(page)).toEqual(live)
  await page.goto('')
  await expect(page.getByRole('link', { name: 'tall.webm' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'other.webm' })).toHaveCount(0)
})

test('a list and a backup from the version before open with everything in them', async ({ page }) => {
  const [old, file] = ['list', 'backup'].map((n) => readFileSync(`tests/old/${n}-1.1.0.json`, 'utf8'))
  await page.goto('')
  await page.evaluate((v) => localStorage.setItem('social-posting-hq', v), old!)
  await page.reload()
  const posts = JSON.parse(old!).posts
  await expect(page.locator('.posts li')).toHaveCount(posts.length)
  await page.getByRole('link', { name: 'Backup', exact: true }).click()
  await page.getByLabel('Load a backup').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(file!) })
  await expect(page.getByText(`${posts.length} posts already here.`)).toBeVisible()
  await page.getByRole('button', { name: 'Delete everything' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete everything' }).click()
  await page.getByLabel('Load a backup').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(file!) })
  await expect(page.getByText(`${posts.length} posts added.`)).toBeVisible()
  // What goes into storage is the same list the older version saved, field by field.
  expect((await saved(page)).toSorted(by)).toEqual(posts.toSorted(by))
})
