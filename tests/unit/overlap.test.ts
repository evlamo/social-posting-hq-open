import { expect, test } from 'vitest'
import { merge, pack, sift } from '../../src/backup.ts'
import { ASIDE, KEY, Store } from '../../src/storage.ts'
import { Tab } from '../../src/tab.ts'
import { dropAside, unpost, write } from '../../src/posts.ts'
import { posted, ready, T1, T2, T3 } from './make.ts'

/** Stop time before the lock is granted. No storage event is needed to see the last write. */
function waiting() {
  const b = box()
  const turns: (() => void)[] = []
  const tab = () => new Tab(() => b as unknown as Storage, (work) => new Promise((ok) => { turns.push(() => ok(work())) }))
  const next = () => turns.shift()!()
  const list = () => sift(b.data.get(KEY)!).posts
  return { b, a: tab(), other: tab(), next, list, turns }
}

test('a mark and two deletions wait, then each reads the last save', async () => {
  const { b, a, other, next, list } = waiting()
  const aside = ['first', 'second'].map((text) => ({ what: 'caption' as const, place: null, text }))
  b.data.set(KEY, pack([{ ...ready(), aside }]))
  a.refresh(); other.refresh()
  const mark = a.change((posts) => posts.map((p) => posted('instagram', p)))
  const first = other.edit('one', (p) => dropAside(p, aside[0]!, T3))
  const last = a.edit('one', (p) => dropAside(p, aside[1]!, T3))
  expect(a.unsaved()).toBe(true)
  expect(a.get().posts[0]!.spots.instagram.posted).toBeNull()
  next(); await mark
  expect(list()[0]!.aside).toHaveLength(2)
  next(); await first
  expect(list()[0]!.aside).toEqual([aside[1]])
  next(); await last
  expect(list()[0]!.aside).toBeUndefined()
  expect(list()[0]!.spots.instagram.posted).toBeTruthy()
  expect(a.unsaved()).toBe(false)
  const remove = other.change((posts) => posts.map((p) => unpost(p, 'instagram', T3)))
  next(); await remove
  a.refresh()
  expect(a.get().posts[0]!.spots.instagram.posted).toBeNull()
})

test('queued typing, loading a backup and adding a post all use the newest list', async () => {
  const { a, other, next, list, turns } = waiting()
  const from = ready('backup')
  const tasks = [a.edit('one', (p) => write(p, null, { caption: 'Blue' }, T2), true),
    other.edit('one', (p) => write(p, null, { caption: 'Green' }, T3), true),
    a.change((posts) => merge(posts, [from]).posts), other.change((posts) => [ready('new'), ...posts])]
  while (turns.length) next()
  await Promise.all(tasks)
  expect(list().map((p) => p.id).toSorted()).toEqual(['backup', 'new', 'one'])
  expect(list().find((p) => p.id === 'one')).toMatchObject({ words: { caption: 'Green' }, aside: [{ text: 'Blue' }] })
})

test('deleting everything and saving a backup have one order, including the date', async () => {
  const { a, other, next } = waiting()
  const early = a.download(() => T1)
  next(); expect(await early).toBe(true)
  expect(other.backup()).toBe('pending')
  const confirmed = a.confirm(T1)
  const clear = other.change(() => [], 'all')
  const late = a.download(() => T2)
  next(); expect(await confirmed).toBe('confirmed')
  expect(other.backup()).toEqual({ at: T1, prints: expect.stringMatching(/^[a-f0-9]{32}$/) })
  next(); expect(await clear).toBe(true)
  next(); expect(await late).toBe(false)
  expect(a.backup()).toBeNull()
})

test('a broken list replaced before repair is not moved, and dropping unreadable posts preserves new work', async () => {
  const { a, b, next, list } = waiting()
  b.data.set(KEY, '{bad')
  const tab = new Tab(() => b as unknown as Storage, async (work) => { await Promise.resolve(); return work() })
  b.data.set(KEY, pack([ready()], undefined, [{ bad: true }]))
  await Promise.resolve()
  expect(tab.get().trouble).toBe('part')
  expect(b.data.has(ASIDE)).toBe(false)
  const drop = a.drop(tab.get().damaged!)
  b.data.set(KEY, pack([posted('instagram')], undefined, [{ bad: true }]))
  next(); expect(await drop).toBe(true)
  expect(list()).toEqual([posted('instagram')])
})

test('typing already waiting when a post is deleted comes back with a warning, stale typing does not', async () => {
  const { a, other, next, list } = waiting()
  const clear = other.change(() => [], 'all')
  const edit = a.edit('one', (p) => write(p, null, { caption: 'Last letters' }, T3), true)
  next(); await clear
  a.refresh()
  expect(a.get().posts[0]?.aside?.[0]?.what).toBe('back')
  next(); await edit
  expect(list()[0]).toMatchObject({ words: { caption: 'Last letters' }, aside: [{ what: 'back' }] })
  const again = other.change(() => [], 'one')
  next(); await again
  await a.edit('one', (p) => write(p, null, { caption: 'Too late' }, T3), true)
  expect(a.get().posts).toEqual([])
  expect(list()).toEqual([])
})

test('a refused lock never falls back to an unlocked write', async () => {
  const b = box()
  const tab = new Tab(() => b as unknown as Storage, async () => { throw new Error('no lock') })
  expect(await tab.change(() => [posted('instagram')])).toBe(false)
  expect(tab.get().trouble).toBe('blocked')
  expect(tab.unsaved()).toBe(true)
  expect(b.data.get(KEY)).toBe(pack([ready()]))
})

test('a later request in another tab makes the first confirmation stale', async () => {
  const { a, other, next } = waiting()
  const first = a.download(() => T1)
  const second = other.download(() => T2)
  const stale = a.confirm(T1)
  next(); expect(await first).toBe(true)
  next(); expect(await second).toBe(true)
  next(); expect(await stale).toBe('newer')
  expect(a.backup()).toBe('pending')
  const right = other.confirm(T2)
  next(); expect(await right).toBe('confirmed')
  expect(a.backup()).toEqual({ at: T2, prints: expect.stringMatching(/^[a-f0-9]{32}$/) })
})

test('a backup of a stale screen does not set the backup date', async () => {
  const { a, b, next } = waiting()
  const download = a.download(() => T3)
  const read = b.getItem
  b.getItem = () => { throw new Error('cannot read') }
  next(); expect(await download).toBe(false)
  b.getItem = read
  expect(a.backup()).toBeNull()
})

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
