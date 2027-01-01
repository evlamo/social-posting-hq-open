import { pack } from '../../src/backup.ts'
import { write } from '../../src/posts.ts'
import { approved, posted, ready, T1 } from '../unit/make.ts'
import { expect, KEY, saved, test } from './help.ts'

const draft = (caption: string) => write(ready(), null, { caption, tags: '' }, T1)
const note = (text: string) => ({ what: 'posted', place: 'instagram', text: '', mark: posted('instagram', draft(text)).spots.instagram.posted })

for (const first of ['Mark as posted', 'Delete this record']) test(`overlapping saves, ${first} starts first`, async ({ page, context }) => {
  const other = await context.newPage()
  await page.goto('')
  const raw = pack([{ ...approved('instagram', draft('Two')), aside: [note('One')] }])
  await page.evaluate((v) => localStorage.setItem('social-posting-hq', v), raw)
  for (const tab of [page, other]) {
    await tab.goto('#/post/one/post')
    await tab.reload()
    await tab.getByRole('button', { name: 'Delete this record' }).waitFor()
  }
  // Hold the first renderer between its read and write. The second must get as far as asking to save.
  let pause!: () => void, resume!: () => void
  const held = new Promise<void>((done) => { pause = done })
  const release = new Promise<void>((done) => { resume = done })
  await page.route('**/pause', async (route) => { pause(); await release; await route.fulfill({ body: 'ok' }) })
  await page.evaluate((key) => {
    const set = Storage.prototype.setItem
    Storage.prototype.setItem = function (k, value) {
      if (k === key) {
        Storage.prototype.setItem = set
        const wait = new XMLHttpRequest()
        wait.open('GET', '/pause', false)
        wait.send()
      }
      set.call(this, k, value)
    }
  }, KEY)
  const click = page.getByRole('button', { name: first }).click()
  await held
  const second = first === 'Mark as posted' ? 'Delete this record' : 'Mark as posted'
  let queued = false
  try {
    await other.getByRole('button', { name: second }).click()
    const locks = await other.evaluate(() => navigator.locks.query())
    queued = !!locks.pending?.some((l) => l.name === KEY)
  } finally { resume() }
  await click
  await other.evaluate((key) => navigator.locks.request(key, () => {}), KEY)
  for (const tab of [page, other]) {
    await tab.reload()
    const [post] = await saved(tab)
    expect(post.spots.instagram.posted?.text).toBe('Two')
    expect(post.aside).toBeUndefined()
    await expect(tab.getByText(/^Marked as posted /)).toBeVisible()
    await expect(tab.locator('.other')).toHaveCount(0)
  }
  expect(queued).toBe(true)
})
