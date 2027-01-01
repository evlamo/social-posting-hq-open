import { pack } from '../../src/backup.ts'
import type { Aside } from '../../src/posts.ts'
import { B, posted, ready } from '../unit/make.ts'
import { expect, saved, test } from './help.ts'

test('old duplicate text and video notes have one working button each', async ({ page }) => {
  const one: Aside = { what: 'caption', text: 'One', place: null }
  const three = { ...one, text: 'Three' }
  const video: Aside = { what: 'video', text: 'Cloud.mp4', place: null }
  await page.goto('')
  const raw = pack([{ ...ready(), aside: [one, one, three, video, video] }])
  await page.evaluate((v) => localStorage.setItem('social-posting-hq', v), raw)
  await page.goto('#/post/one/write')
  await page.reload()
  const notes = page.locator('.other')
  await expect(notes).toHaveCount(3)
  await notes.filter({ hasText: 'One' }).filter({ has: page.getByText('One', { exact: true }) }).getByRole('button', { name: /Delete/ }).click()
  await expect(notes).toHaveCount(2)
  await page.getByRole('button', { name: 'OK', exact: true }).click()
  await expect(notes).toHaveCount(1)
  await expect(notes).toContainText('Three')
  expect((await saved(page))[0].aside).toEqual([three])
  await page.reload()
  await expect(notes).toHaveCount(1)
})

test('lookalike marks show the post name and clip, and the heading returns to view', async ({ page }) => {
  const mark = posted('instagram').spots.instagram.posted!
  const record = (name: string, print: string): Aside => ({ what: 'posted', place: 'instagram', text: '', mark: { ...mark, name, print, text: 'Blue\n'.repeat(200) } })
  const sky = record('Sky', mark.print), lake = record('Lake', mark.print), second = record('Lake', B)
  await page.setViewportSize({ width: 390, height: 600 })
  await page.goto('')
  const raw = pack([{ ...ready(), aside: [sky, lake, second] }])
  await page.evaluate((v) => localStorage.setItem('social-posting-hq', v), raw)
  await page.goto('#/post/one/post')
  await page.reload()
  const notes = page.locator('.other')
  await expect(notes.first()).toContainText('Sky')
  await expect(notes.nth(1)).toContainText('Lake')
  await expect(notes.nth(1)).toContainText('aaaaaaaa')
  await expect(notes.last()).toContainText('bbbbbbbb')
  const del = notes.last().getByRole('button', { name: 'Delete this record' })
  await del.focus()
  await del.press('Enter')
  await expect(notes).toHaveCount(2)
  await expect(page.locator('h1')).toBeFocused()
  await expect(page.locator('h1')).toBeInViewport({ ratio: 1 })
  expect((await saved(page))[0].aside).toEqual([sky, lake])
})
