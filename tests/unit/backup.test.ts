import { describe, expect, test } from 'vitest'
import { merge, pack, unpack } from '../../src/backup.ts'
import { type Post, write } from '../../src/posts.ts'
import { ASIDE, KEY, Store } from '../../src/storage.ts'
import { approved, posted, ready, T1, T3 } from './make.ts'

const LINK = 'https://www.instagram.com/reel/abc/'
const back = (posts: Post[], change?: (o: any) => void) => { const o = JSON.parse(pack(posts, T3)); change?.(o); return unpack(JSON.stringify(o)) }

describe('a backup', () => {
  test('comes back exactly', () => {
    const posts = [ready(), approved('youtube', ready('two')), posted('instagram', ready('three'), LINK)]
    expect(back(posts)).toEqual({ posts })
  })
  test.each([['', 'not a'], ['{', 'not a'], ['[]', 'damaged'], ['{"app":"other"}', 'not a'], ['{"app":"social-posting-hq","version":9,"posts":[]}', 'newer version']])('%s is refused', (text, why) =>
    expect(unpack(text)).toMatchObject({ why: expect.stringContaining(why) }))
  test.each<[string, (o: any) => void]>([
    ['a missing place', (o) => { delete o.posts[0].spots.tiktok }],
    ['text that is a number', (o) => { o.posts[0].words.title = 5 }],
    ['an id that is not one', (o) => { o.posts[0].id = '../x' }],
    ['a link to somewhere else', (o) => { o.posts[0].spots.instagram.posted.link = 'https://example.com/a' }],
    ['a script as a link', (o) => { o.posts[0].spots.instagram.posted.link = 'javascript:alert(1)' }],
    ['a date that is not one', (o) => { o.posts[0].made = 'soon' }],
    ['a broken fingerprint', (o) => { o.posts[0].video.print = 'abc' }],
    ['the same post twice', (o) => { o.posts.push(o.posts[0]) }],
  ])('%s is refused, and nothing is loaded', (_, change) => expect(back([posted('instagram')], change)).toMatchObject({ why: expect.stringContaining('Nothing was loaded') }))
  test('an approval that does not match its text is dropped', () => {
    const read = back([approved('instagram')], (o) => { o.posts[0].words.caption = 'Changed in the file' })
    expect('posts' in read && read.posts[0]?.spots.instagram).toMatchObject({ approved: null, cleared: 'text' })
  })
})

describe('loading a backup into a list', () => {
  test('adds what is missing and never deletes', () => {
    const m = merge([ready('one')], [ready('two')])
    expect(m).toMatchObject({ added: 1, updated: 0, same: 0 })
    expect(m.posts.map((p) => p.id)).toEqual(['one', 'two'])
  })
  test('loading the same one twice changes nothing', () => expect(merge([ready()], [ready()])).toEqual({ posts: [ready()], added: 0, updated: 0, same: 1 }))
  test('the newer copy wins, both ways round', () => {
    const newer = write(ready(), null, { caption: 'Newer' }, T3)
    expect(merge([ready()], [newer]).posts[0]?.words.caption).toBe('Newer')
    expect(merge([newer], [ready()]).posts[0]?.words.caption).toBe('Newer')
  })
  test('a mark that says posted survives an old backup, and one in the backup survives a newer draft', () => {
    expect(merge([posted('instagram')], [ready()]).posts[0]?.spots.instagram.posted).not.toBeNull()
    const newer = write(ready(), null, { caption: 'Newer' }, '2026-12-09T00:00:00.000Z')
    const m = merge([newer], [posted('instagram')])
    expect(m.posts[0]?.words.caption).toBe('Newer')
    expect(m.posts[0]?.spots.instagram.posted).not.toBeNull()
  })
})

class Box {
  data = new Map<string, string>()
  room = Infinity
  getItem(k: string) { return this.data.get(k) ?? null }
  setItem(k: string, v: string) { if (v.length > this.room) throw new DOMException('full', 'QuotaExceededError'); this.data.set(k, v) }
  removeItem(k: string) { this.data.delete(k) }
}

describe('saving in the browser', () => {
  test('is read back by the next visit', () => {
    const box = new Box()
    new Store(() => box).change(() => [ready()])
    expect(new Store(() => box).get()).toEqual({ posts: [ready()], trouble: null, damaged: null })
  })
  test('blocked storage is said, and the page still works', () => {
    const s = new Store(() => { throw new DOMException('no', 'SecurityError') })
    expect(s.get().trouble).toBe('blocked')
    expect(s.change(() => [ready()])).toBe(false)
    expect(s.get()).toMatchObject({ posts: [{ id: 'one' }], trouble: 'blocked' })
  })
  test('full storage is said, nothing on screen is lost, and it recovers', () => {
    const box = new Box()
    const s = new Store(() => box)
    s.change(() => [ready('one')])
    box.room = 10
    expect(s.change((p) => [...p, ready('two')])).toBe(false)
    expect(s.get()).toMatchObject({ trouble: 'full', posts: [{ id: 'one' }, { id: 'two' }] })
    s.refresh()
    expect(s.get().posts).toHaveLength(2)
    box.room = Infinity
    expect(s.change((p) => p.filter((x) => x.id !== 'one'))).toBe(true)
    expect(s.get()).toMatchObject({ trouble: null, posts: [{ id: 'two' }] })
  })
  test('a list that cannot be read is kept aside, not written over', () => {
    const box = new Box()
    box.data.set(KEY, '{broken')
    const s = new Store(() => box)
    expect(s.get()).toEqual({ posts: [], trouble: 'damaged', damaged: '{broken' })
    s.change(() => [ready()])
    expect(box.data.get(ASIDE)).toBe('{broken')
    expect(new Store(() => box).get()).toMatchObject({ trouble: 'damaged', damaged: '{broken', posts: [{ id: 'one' }] })
    s.drop()
    expect(new Store(() => box).get().trouble).toBeNull()
  })
  test('two open tabs do not undo each other', () => {
    const box = new Box()
    const [a, b] = [new Store(() => box), new Store(() => box)]
    a.change((p) => [...p, ready('one')])
    b.change((p) => [...p, ready('two')])
    expect(new Store(() => box).get().posts.map((p) => p.id)).toEqual(['one', 'two'])
    expect(a.get().posts).toHaveLength(1)
    a.refresh()
    expect(a.get().posts).toHaveLength(2)
    expect(write(ready(), null, {}, T1)).toEqual(ready())
  })
})
