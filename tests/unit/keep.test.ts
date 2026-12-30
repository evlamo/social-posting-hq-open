import { describe, expect, test } from 'vitest'
import { broughtBack, merge, pack, sift, unpack } from '../../src/backup.ts'
import { changedSince, markPosted, newPost, type Post, readLink, swapVideo, unpost, write } from '../../src/posts.ts'
import { ASIDE, KEY, Store } from '../../src/storage.ts'
import { compose, LONGEST, LONGEST_LINK } from '../../src/text.ts'
import { approved, B, facts, must, posted, ready, T1, T2, T3 } from './make.ts'

/** Saved work never vanishes. Whatever the page can save, it can read back. */
class Box {
  data = new Map<string, string>()
  full = false
  /** Room for everything together, the way a browser counts it. */
  room = Infinity
  getItem(k: string) { return this.data.get(k) ?? null }
  setItem(k: string, v: string) {
    let used = k.length + v.length
    for (const [key, value] of this.data) if (key !== k) used += key.length + value.length
    if (this.full || used > this.room) throw new DOMException('full', 'QuotaExceededError')
    this.data.set(k, v)
  }
  removeItem(k: string) { this.data.delete(k) }
}
const again = (posts: Post[]) => { const box = new Box(); expect(new Store(() => box).change(() => posts)).toBe(true); return new Store(() => box).get() }
/** A link of exactly this length. */
const at = (n: number) => `https://www.instagram.com/reel/${'a'.repeat(n - 'https://www.instagram.com/reel/'.length)}`
/** The file the page offers when this is what the browser holds. */
const rescue = (raw: string, aside?: string) => { const box = new Box(); box.data.set(KEY, raw); if (aside) box.data.set(ASIDE, aside); return new Store(() => box).get().damaged! }
const long = 'x'.repeat(LONGEST)
/** Every other sign is a hashtag of its own, so the finished text comes out longer than what was typed. */
const manyTags = Array.from({ length: LONGEST / 2 }, (_, i) => String.fromCharCode(0x4e00 + (i % 20000))).join(' ')

describe('every field, at the longest the page takes', () => {
  test.each<[string, Post]>([
    ['title', write(ready(), null, { title: long }, T2)],
    ['caption', write(ready(), null, { caption: long }, T2)],
    ['hashtags', write(ready(), null, { tags: long }, T2)],
    ['a title of one place', write(ready(), 'youtube', { title: long }, T2)],
    ['a caption of one place', write(ready(), 'tiktok', { caption: long }, T2)],
    ['hashtags of one place', write(ready(), 'instagram', { tags: long }, T2)],
    ['a file name', newPost(facts({ name: `${'n'.repeat(5000)}.mp4` }), 'one', T1)],
    ['a file type and a video format', newPost(facts({ type: 't'.repeat(500), codec: 'c'.repeat(500) }), 'one', T1)],
    ['nothing known about the video', newPost(facts({ width: null, height: null, seconds: null, claimed: null, rate: null, type: null, codec: null, sound: 'unknown' }), 'one', T1)],
    ['a file with its end missing', newPost(facts({ cut: true }), 'one', T1)],
    ['half a sign', write(ready(), null, { caption: '\ud83d' }, T2)],
  ])('%s is saved and read back', (_, post) => expect(again([post, ready('two')])).toEqual({ posts: [post, ready('two')], trouble: null, damaged: null }))

  test('the approved text, which is the caption and the hashtags together', () => {
    const post = write(ready(), null, { title: long, caption: long, tags: manyTags }, T2)
    const seal = (place: 'youtube' | 'tiktok') => ({ ...compose(place, post.words), print: post.video.print, at: T2 })
    expect(seal('youtube').text.length).toBeGreaterThan(LONGEST)
    const full: Post = { ...post, spots: { ...post.spots, youtube: { ...post.spots.youtube, approved: seal('youtube') }, tiktok: { ...post.spots.tiktok, approved: seal('tiktok'), posted: { ...seal('tiktok'), link: '' } } } }
    expect(again([full])).toEqual({ posts: [full], trouble: null, damaged: null })
  })
  test('a link, also when it grows while it is tidied up', () => {
    const post = must(markPosted(approved('instagram'), 'instagram', at(LONGEST_LINK), [], T3))
    expect(again([post]).posts).toEqual([post])
    expect(readLink('instagram', at(LONGEST_LINK + 1))).toMatchObject({ why: expect.stringContaining('too long') })
    expect(readLink('instagram', `instagram.com/reel/${'é'.repeat(LONGEST_LINK / 2)}`)).toMatchObject({ why: expect.stringContaining('too long') })
  })
  test('a change that could not be read back is not made, and it is said', () => {
    const box = new Box()
    const s = new Store(() => box)
    s.change(() => [ready()])
    expect(s.change((p) => p.map((x) => write(x, null, { caption: `${long}x` }, T3)))).toBe(false)
    expect(s.get()).toEqual({ posts: [ready()], trouble: 'refused', damaged: null })
    expect(new Store(() => box).get().posts).toEqual([ready()])
    expect(s.change((p) => p)).toBe(true)
    expect(s.get().trouble).toBeNull()
  })
})

const bad = () => write(ready('bad'), null, { caption: `${long}x` }, T3)
const v1 = (posts: Post[]) => JSON.stringify({ app: 'social-posting-hq', version: 1, posts })

describe('one post that cannot be read', () => {
  test('does not hide the others, and is never written over', () => {
    const box = new Box()
    box.data.set(KEY, v1([ready('one'), bad(), posted('instagram', ready('two'))]))
    const s = new Store(() => box)
    expect(s.get()).toMatchObject({ trouble: 'part', posts: [{ id: 'one' }, { id: 'two' }] })
    s.change((p) => [...p, ready('three')])
    s.change((p) => p.filter((x) => x.id !== 'one'))
    const next = new Store(() => box).get()
    expect(next).toMatchObject({ trouble: 'part', posts: [{ id: 'two' }, { id: 'three' }] })
    expect(JSON.parse(next.damaged!).posts).toEqual([JSON.parse(JSON.stringify(bad()))])
  })
  test('is kept even when there is no room for a second copy', () => {
    const box = new Box()
    box.data.set(KEY, v1([ready('one'), bad()]))
    box.full = true
    expect(new Store(() => box).get()).toMatchObject({ trouble: 'part', posts: [{ id: 'one' }] })
    expect(box.data.get(KEY)).toContain('"bad"')
  })
  test('goes away only when it is deleted', () => {
    const box = new Box()
    box.data.set(KEY, v1([ready('one'), bad()]))
    const s = new Store(() => box)
    s.drop()
    expect(s.get()).toEqual({ posts: [ready('one')], trouble: null, damaged: null })
    expect(new Store(() => box).get()).toEqual({ posts: [ready('one')], trouble: null, damaged: null })
  })
  test('the same number twice keeps the first and puts the second aside', () => {
    const box = new Box()
    box.data.set(KEY, v1([ready('one'), write(ready('one'), null, { caption: 'Other' }, T3)]))
    const { posts, damaged } = new Store(() => box).get()
    expect(posts).toEqual([ready('one')])
    expect(damaged).toContain('Other')
  })
})

describe('a whole list that cannot be read', () => {
  test('does not write over an earlier copy', () => {
    const box = new Box()
    box.data.set(ASIDE, '{first')
    box.data.set(KEY, '{second')
    const { damaged } = new Store(() => box).get()
    expect(damaged).toContain('{first')
    expect(damaged).toContain('{second')
    expect(new Store(() => box).get().damaged).toBe(damaged)
  })
  test('is moved aside even when storage is full', () => {
    const box = new Box()
    const raw = `{${'x'.repeat(5000)}`
    box.data.set(KEY, raw)
    box.room = 5100
    const s = new Store(() => box)
    expect(s.get()).toEqual({ posts: [], trouble: 'damaged', damaged: raw })
    expect(box.data.get(ASIDE)).toBe(raw)
  })
  test('stays where it is when it cannot be moved, and the page says it cannot save', () => {
    const box = new Box()
    box.data.set(KEY, '{broken')
    box.setItem = () => { throw new DOMException('no', 'SecurityError') }
    const real = new Box()
    real.data = box.data
    const s = new Store(() => ({ getItem: (k) => real.getItem(k), removeItem: (k) => real.removeItem(k), setItem: (k, v) => { if (k === ASIDE) throw new DOMException('no', 'UnknownError'); real.setItem(k, v) } }))
    expect(s.get()).toEqual({ posts: [], trouble: 'blocked', damaged: '{broken' })
    expect(real.data.get(KEY)).toBe('{broken')
  })
})

describe('the file with what could not be read', () => {
  test('one from the first version, the whole list as it was, gives back every post that can be read', () => {
    const file = v1([ready('one'), bad(), ready('two')])
    expect(unpack(file)).toMatchObject({ why: expect.stringContaining('Nothing was loaded') })
    expect(sift(file)).toMatchObject({ posts: [{ id: 'one' }, { id: 'two' }], unread: [{ id: 'bad' }], lost: [] })
  })
  test('one from this version does too, also with an older copy inside', () => {
    const file = rescue(v1([ready('here'), bad()]), v1([ready('older'), bad()]))
    expect(unpack(file)).toHaveProperty('why')
    expect(sift(file)).toMatchObject({ posts: [{ id: 'older' }], unread: [{ id: 'bad' }, { id: 'bad' }] })
    expect(sift(rescue('{second', '{first'))).toEqual({ posts: [], unread: [], lost: ['{first', '{second'] })
  })
  test('a link to somewhere else is still refused, post by post', () => {
    const o = JSON.parse(v1([posted('instagram'), ready('two')]))
    o.posts[0].spots.instagram.posted.link = 'https://example.com/a'
    expect(sift(JSON.stringify(o))).toMatchObject({ posts: [{ id: 'two' }], unread: [{ id: 'one' }] })
  })
})

describe('two tabs, one of them with work it could not save', () => {
  test('saving again does not write over what the other tab did', () => {
    const box = new Box()
    const [a, b] = [new Store(() => box), new Store(() => box)]
    a.change(() => [ready('one'), ready('two')])
    b.refresh()
    box.full = true
    expect(b.change((p) => p.map((x) => (x.id === 'two' ? write(x, null, { caption: 'From b' }, T3) : x)))).toBe(false)
    box.full = false
    a.change((p) => [...p.map((x) => (x.id === 'one' ? posted('instagram', x) : x)), ready('three')])
    expect(b.change((p) => p)).toBe(true)
    const { posts } = new Store(() => box).get()
    expect(posts.map((p) => p.id).toSorted()).toEqual(['one', 'three', 'two'])
    expect(posts.find((p) => p.id === 'one')?.spots.instagram.posted).not.toBeNull()
    expect(posts.find((p) => p.id === 'two')?.words.caption).toBe('From b')
  })
  test('deleting to make room still deletes', () => {
    const box = new Box()
    const s = new Store(() => box)
    s.change(() => [ready('one'), ready('two')])
    box.full = true
    s.change((p) => [...p, ready('three')])
    box.full = false
    s.change((p) => p.filter((x) => x.id !== 'one'))
    expect(new Store(() => box).get().posts.map((p) => p.id)).toEqual(['two', 'three'])
  })
})

describe('a posted mark that a backup brings back', () => {
  test('is named, so nobody is surprised', () => {
    const marked = posted('instagram')
    const here = unpost(marked, 'instagram', '2026-12-09T00:00:00.000Z')
    expect(merge([here], [marked]).posts[0]?.spots.instagram.posted).not.toBeNull()
    expect(broughtBack([here], [marked])).toEqual([{ id: 'one', place: 'instagram' }])
  })
  test('is named for a newer backup too, because this page cannot know if the mark was removed here', () =>
    expect(broughtBack([ready()], [posted('instagram')])).toEqual([{ id: 'one', place: 'instagram' }]))
  test('is not named when the mark is already here, or the post is new', () => {
    expect(broughtBack([posted('instagram')], [posted('instagram')])).toEqual([])
    expect(broughtBack([], [posted('instagram')])).toEqual([])
  })
})

const see = (seen: Post, post: Post) => changedSince(seen, post, 'instagram')
describe('what changed since this screen was drawn', () => {
  test('nothing, or something this place does not use', () => {
    expect(see(ready(), ready())).toBeNull()
    expect(see(ready(), write(ready(), null, { title: 'For YouTube only' }, T3))).toBeNull()
    expect(see(ready(), write(ready(), 'tiktok', { caption: 'Elsewhere' }, T3))).toBeNull()
  })
  test('the video, the text, or the mark', () => {
    expect(see(ready(), swapVideo(ready(), facts({ print: B }), T3))).toContain('The video of this post was changed in another tab or by a backup.')
    expect(see(ready(), write(ready(), null, { caption: 'New' }, T3))).toContain('The text of this post was changed in another tab or by a backup.')
    const marked = posted('instagram')
    expect(see(marked, unpost(marked, 'instagram', T3))).toContain('changed in another tab or by a backup')
    expect(see(marked, write(marked, null, { caption: 'New' }, T3))).toBeNull()
  })
  test('a mark that has a link by now is not the same mark', () => {
    expect(see(posted('instagram'), posted('instagram', ready(), 'instagram.com/reel/a'))).toContain('changed in another tab or by a backup')
  })
})

test('a backup of long texts is not too long to be read', () => {
  const posts = Array.from({ length: 20 }, (_, i) => write(ready(`p${i}`), null, { caption: long }, T2))
  expect(unpack(pack(posts, T3))).toEqual({ posts })
})
