import { expect, test } from 'vitest'
import { pack, sift } from '../../src/backup.ts'
import { ASIDE, KEY, Store } from '../../src/storage.ts'
import { posted, ready } from './make.ts'

function box() {
  const data = new Map([[KEY, pack([ready()])]])
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v), removeItem: (k: string) => data.delete(k) }
}

test('a failed fresh read cannot overwrite the mark from the other tab', () => {
  const b = box()
  const tab = new Store(() => b)
  b.data.set(KEY, pack([posted('instagram')]))
  b.getItem = () => { throw new Error('read failed') }
  expect(tab.change((posts) => [...posts, ready('new')])).toBe(false)
  expect(sift(b.data.get(KEY)!).posts[0]?.spots.instagram.posted).toBeTruthy()
  expect(tab.unsaved()).toBe(true)
})

test('even deleting the last post is unsaved if writing fails', () => {
  const b = box()
  const tab = new Store(() => b)
  b.setItem = () => { throw new DOMException('full', 'QuotaExceededError') }
  expect(tab.change(() => [])).toBe(false)
  expect(tab.unsaved()).toBe(true)
})

test('a refresh outside the lock never moves a broken list', () => {
  const b = box()
  const tab = new Store(() => b)
  b.data.set(KEY, '{bad')
  tab.refresh()
  expect(b.data.get(KEY)).toBe('{bad')
  expect(b.data.has(ASIDE)).toBe(false)
  expect(tab.get().damaged).toBe('{bad')
})
