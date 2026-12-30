import { choose, expect, place, step, test, words } from './help.ts'

/** The hashtag field says what becomes of what was typed, right where it was typed. */
test('the finished hashtags stand under the field, and one that is in the caption is not added again', async ({ page }) => {
  await choose(page)
  await words(page, 'T', 'Fresh buns.', 'bakery, cinnamonbuns, mill lane')
  const field = page.locator('.field').filter({ has: page.getByLabel('Hashtags', { exact: true }) })
  await expect(field).toContainText('Added under the caption: #bakery #cinnamonbuns #mill #lane')
  await page.getByLabel('Caption', { exact: true }).fill('Fresh #bakery buns #rolls')
  await page.getByLabel('Hashtags', { exact: true }).fill('bakery rolls oven morning')
  await expect(field).toContainText('Added under the caption: #oven #morning')
  await expect(field).toContainText('In the caption already, so not added again: #bakery #rolls')
  await expect(place(page, 'Instagram Reels').locator('.counts')).toContainText('4 of 5')
  await step(page, 'Approve')
  await expect(page.getByRole('button', { name: 'Approve for Instagram' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Instagram Reels' }).locator('.text')).toHaveText('Fresh #bakery buns #rolls\n\n#oven #morning', { useInnerText: true })
})

test('too many hashtags are said under the field, for the places that use it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await choose(page)
  await words(page, 'T', 'Fresh buns.', 'a b c d e')
  const said = page.locator('.field .toomany')
  await expect(said).toHaveCount(0)
  await page.getByLabel('Hashtags', { exact: true }).fill('a b c d e f g h')
  await expect(said.first()).toHaveText('8 of 5 for Instagram')
  await expect(said.first()).toBeInViewport()
  await expect(said.nth(1)).toHaveText('8 for TikTok, which may allow only 5')
  // A place with its own text has its own field.
  await page.getByRole('button', { name: 'Change for Instagram' }).click()
  await expect(said).toHaveText(['8 for TikTok, which may allow only 5', '8 of 5 for Instagram'])
  await page.getByLabel('Hashtags for Instagram').fill('a b')
  await expect(said).toHaveText(['8 for TikTok, which may allow only 5'])
})
