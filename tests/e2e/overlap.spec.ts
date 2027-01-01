import { pack } from '../../src/backup.ts'
import { type Aside, write } from '../../src/posts.ts'
import { approved, posted, ready, T1 } from '../unit/make.ts'
import { expect, KEY, saved, settled, test } from './help.ts'

const draft = (caption: string) => write(ready(), null, { caption, tags: '' }, T1)
const note = (text: string): Aside => ({ what: 'posted', place: 'instagram', text: '', mark: posted('instagram', draft(text)).spots.instagram.posted! })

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
    await expect(other.getByText('Saving changes...')).toBeVisible()
    await expect(other.getByRole('button', { name: second })).toBeVisible()
    await expect(other.getByText(/^Marked as posted /)).toHaveCount(0)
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

test('without Web Locks an existing list opens but edits stay in this tab', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }))
  await page.goto('')
  await page.evaluate((v) => localStorage.setItem('social-posting-hq', v), pack([draft('One')]))
  await page.goto('#/post/one/write')
  await page.reload()
  const caption = page.getByLabel('Caption', { exact: true })
  await expect(caption).toHaveValue('One')
  await caption.fill('Two')
  await expect(caption).toHaveValue('Two')
  await expect(page.getByText('This browser is not letting the page save.')).toBeVisible()
  expect((await saved(page))[0].words.caption).toBe('One')
})

test('closing while typing waits for a lock leaves the last letters for another tab', async ({ page, context }) => {
  await page.goto('')
  await page.evaluate((v) => localStorage.setItem('social-posting-hq', v), pack([draft('One')]))
  await page.reload()
  const writer = await context.newPage()
  await writer.goto('#/post/one/write')
  await page.evaluate((key) => new Promise<void>((held) => {
    void navigator.locks.request(key, () => new Promise<void>((done) => {
      window.addEventListener('release', () => done(), { once: true })
      held()
    }))
  }), KEY)
  const field = writer.getByLabel('Caption', { exact: true })
  await field.fill('Last')
  await field.pressSequentially(' letters')
  await expect(field).toHaveValue('Last letters')
  await expect(writer.getByText('Saving changes...')).toBeVisible()
  expect((await saved(page))[0].words.caption).toBe('One')
  await writer.close()
  await page.evaluate(() => window.dispatchEvent(new Event('release')))
  await page.reload()
  await expect.poll(async () => (await saved(page))[0].words.caption).toBe('Last letters')
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage))).toEqual([KEY])
})

test('the saving message keeps quiet during ordinary typing and leaves the footer free', async ({ page }) => {
  await page.goto('')
  await page.evaluate((v) => localStorage.setItem('social-posting-hq', v), pack([draft('One')]))
  await page.goto('#/post/one/write')
  await page.reload()
  await page.evaluate(() => {
    const seen = window as unknown as { shown: number }
    seen.shown = 0
    new MutationObserver((all) => { for (const m of all) for (const n of m.addedNodes) if (n.textContent === 'Saving changes...') seen.shown++ }).observe(document.body, { childList: true, subtree: true })
  })
  const field = page.getByLabel('Caption', { exact: true })
  await field.focus()
  await field.evaluate((f: HTMLTextAreaElement) => f.setSelectionRange(f.value.length, f.value.length))
  await field.pressSequentially(' and some ordinary typing in one tab', { delay: 40 })
  await settled(page)
  expect((await saved(page))[0].words.caption).toBe('One and some ordinary typing in one tab')
  expect(await page.evaluate(() => (window as unknown as { shown: number }).shown)).toBe(0)
  // While a save really waits, the message shows, and the links at the bottom stay readable on a small phone.
  await page.setViewportSize({ width: 320, height: 640 })
  await page.evaluate((key) => new Promise<void>((held) => {
    void navigator.locks.request(key, () => new Promise<void>((done) => {
      window.addEventListener('release', () => done(), { once: true })
      held()
    }))
  }), KEY)
  await field.pressSequentially('.')
  const message = page.getByText('Saving changes...')
  await expect(message).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  const link = (await page.getByRole('link', { name: 'Licenses' }).boundingBox())!
  expect(link.y + link.height).toBeLessThanOrEqual((await message.boundingBox())!.y)
  await page.evaluate(() => window.dispatchEvent(new Event('release')))
  await expect(message).toHaveCount(0)
  expect((await saved(page))[0].words.caption).toBe('One and some ordinary typing in one tab.')
})
