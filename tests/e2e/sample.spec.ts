import type { Page } from '@playwright/test'
import { choose, expect, KEY, step, test, words } from './help.ts'

/** The sample is for looking around. It has its own list in this tab, and never touches the person's posts. */
const kept = (page: Page) => page.evaluate(() => JSON.stringify(Object.entries(localStorage).toSorted()))
const banner = (page: Page) => page.getByText('This is a made-up sample.')
async function open(page: Page) {
  await page.goto('')
  await page.getByRole('link', { name: 'Look around with a sample' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Check: How we sharpen a chisel' })).toBeVisible({ timeout: 30_000 })
}

test('a visitor without a video can go the whole way, and nothing is kept', async ({ page }) => {
  await open(page)
  await expect(page.locator('.facts')).toContainText('1080 x 1920')
  await expect(banner(page)).toBeVisible()
  await step(page, 'Approve')
  await page.getByRole('button', { name: 'Approve for Instagram' }).click()
  await step(page, 'Post')
  await page.getByRole('button', { name: 'Mark as posted' }).click()
  await expect(page.getByText(/^Marked as posted [A-Z]/)).toBeVisible()
  await page.getByRole('link', { name: 'All posts' }).click()
  await expect(page.locator('.posts li')).toHaveCount(1)
  await expect(page.locator('.posts .badge')).toHaveText('1 of 3 posted')
  expect(await kept(page)).toBe('[]')
  await page.getByRole('link', { name: 'Leave the sample' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Get a short video ready to post' })).toBeVisible()
  await expect(banner(page)).toHaveCount(0)
})

test('the sample has its video again after a reload', async ({ page }) => {
  await open(page)
  await page.getByRole('checkbox', { name: 'TikTok' }).uncheck()
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'TikTok' })).not.toBeChecked()
  await expect(page.getByText('This page does not keep your video.')).toHaveCount(0)
  await step(page, 'Approve')
  await expect(page.getByRole('button', { name: 'Approve for Instagram' })).toBeVisible()
})

test('a list of your own stays exactly as it is, and the sample never shows up in it', async ({ page }) => {
  await choose(page)
  await words(page, 'My own post')
  const before = await kept(page)
  expect(before).toContain('My own post')
  await page.goto('?sample')
  await expect(page.getByRole('heading', { level: 1, name: 'Check: How we sharpen a chisel' })).toBeVisible({ timeout: 30_000 })
  await page.getByRole('link', { name: 'All posts' }).click()
  await expect(page.locator('.posts li')).toHaveCount(1)
  await expect(page.locator('.posts li')).toContainText('How we sharpen a chisel')
  await page.locator('.posts a').click()
  await page.getByRole('button', { name: 'Delete this post' }).click()
  await page.getByRole('button', { name: 'Delete the post' }).click()
  await expect(page.getByRole('button', { name: 'Open the sample again' })).toBeVisible()
  expect(await kept(page)).toBe(before)
  await page.getByRole('link', { name: 'Leave the sample' }).click()
  await expect(page.locator('.posts li')).toHaveCount(1)
  await expect(page.locator('.posts li')).toContainText('My own post')
})

test('nothing of your own can get into the sample, or out of it', async ({ page }) => {
  await open(page)
  await expect(page.locator('input[type=file]')).toHaveCount(0)
  await page.getByRole('link', { name: 'All posts' }).click()
  await expect(page.locator('.posts li')).toHaveCount(1)
  await expect(page.locator('input[type=file]')).toHaveCount(0)
  await page.getByRole('link', { name: 'Backup' }).click()
  await expect(page.getByText('There is nothing to back up here.')).toBeVisible()
  await expect(page.locator('input[type=file]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Save a backup' })).toHaveCount(0)
  expect(await page.evaluate((k) => localStorage.getItem(k), KEY)).toBeNull()
})

test('a sample that does not load says so', async ({ page }) => {
  await page.route('**/sample.mp4', (r) => r.fulfill({ status: 200, contentType: 'video/mp4', body: 'This is not a video.' }))
  await page.goto('?sample')
  await expect(page.getByRole('alert').filter({ hasText: 'The sample could not be loaded.' })).toBeVisible()
  await page.unroute('**/sample.mp4')
  await page.getByRole('button', { name: 'Open the sample again' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Check: How we sharpen a chisel' })).toBeVisible({ timeout: 30_000 })
})
