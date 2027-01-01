import { describe, expect, test } from 'vitest'
import { pack, unpack } from '../../src/backup.ts'
import { join, joinBackup } from '../../src/join.ts'
import { about, addLink, markPosted, postedBefore, type Post, setDay, swapVideo, twin, write } from '../../src/posts.ts'
import { approved, B, facts, must, posted, ready, T1, T2, T3 } from './make.ts'

/** The list of what went out. It is the reason to come back, so every line of it has to be true. */
const LATER = '2026-12-20T15:00:00.000Z'
const buns = (link = '') => must(markPosted(approved('instagram', write(ready('buns', facts({ name: 'buns.mp4' })), null, { title: 'Buns', caption: 'Warm.', tags: '' }, T1)), 'instagram', link, [], LATER))
/** The same mark as older versions saved it, without the names. */
const old = (post: Post): Post => {
  const { file: _f, name: _n, ...rest } = post.spots.instagram.posted!
  return { ...post, spots: { ...post.spots, instagram: { ...post.spots.instagram, posted: rest } } }
}

describe('a mark', () => {
  test('keeps the name of the file and what the post was called', () => {
    expect(buns().spots.instagram.posted).toMatchObject({ file: 'buns.mp4', name: 'Buns', at: LATER })
  })
  test('is read back with both names, and without them when there were none', () => {
    for (const post of [buns(), old(buns())]) expect(unpack(pack([post], T3))).toEqual({ posts: [post] })
  })
  test('holds the video of the post: another one is refused, the same one is not', () => {
    const post = buns()
    expect(swapVideo(post, facts({ name: 'door.mp4', print: B }), T3)).toBe(post)
    expect(swapVideo(post, facts({ name: 'renamed.mp4' }), T3).video.name).toBe('renamed.mp4')
  })
})

describe('the line in the list', () => {
  test('says when it was made and when it went out', () => {
    expect(about(buns(), LATER)).toBe('buns.mp4, made Dec 1, marked as posted to Instagram Dec 20')
    expect(about(buns(), '2027-01-05T15:00:00.000Z')).toBe('buns.mp4, made Dec 1, 2026, marked as posted to Instagram Dec 20, 2026')
    expect(about(ready(), T3)).toBe('clip.mp4, made Dec 1')
  })
  test('does not repeat the file name when the post is called by it', () => {
    expect(about(write(ready(), null, { title: '', caption: '', tags: '' }, T1), T3)).toBe('made Dec 1')
  })
  test('names every place with its own day', () => {
    const post = must(markPosted(approved('tiktok', buns()), 'tiktok', '', [], '2026-12-21T15:00:00.000Z'))
    expect(about(post, LATER)).toBe('buns.mp4, made Dec 1, marked as posted to Instagram Dec 20, TikTok Dec 21')
  })
  test('keeps the title it went out with, whatever is typed later', () => {
    expect(about(write(buns(), null, { title: 'Door sale' }, T3), LATER)).toBe('buns.mp4, made Dec 1, marked as posted to Instagram Dec 20 as “Buns”')
  })
  test('names the file that went out when the post has another one by now', () => {
    const post = { ...buns(), video: facts({ name: 'door.mp4', print: B }) }
    expect(about(post, LATER)).toBe('door.mp4, made Dec 1, marked as posted to Instagram Dec 20 with buns.mp4')
  })
  test('an old record that never had the file name says so and does not guess', () => {
    const post = write({ ...old(buns()), video: facts({ name: 'door.mp4', print: B }) }, null, { title: 'Door sale', caption: 'Come in.' }, T3)
    expect(about(post, LATER)).toBe('door.mp4, made Dec 1, marked as posted to Instagram Dec 20 as “Warm.” with another video (its file name was not kept)')
  })
  test('an old record with the same video and text needs no more words', () => {
    expect(about(old(buns()), LATER)).toBe('buns.mp4, made Dec 1, marked as posted to Instagram Dec 20')
  })
  test('a post without any text says so once it has some', () => {
    const post = must(markPosted(approved('instagram', write(ready(), null, { title: '', caption: '', tags: '' }, T1)), 'instagram', '', [], LATER))
    expect(about(write(post, null, { title: 'Later' }, T3), LATER)).toBe('clip.mp4, made Dec 1, marked as posted to Instagram Dec 20 without text')
  })
})

describe('the day', () => {
  test('can be put right, and stays the day that was chosen', () => {
    const post = must(setDay(buns(), 'instagram', '2026-12-18', LATER))
    expect(about(post, LATER)).toContain('marked as posted to Instagram Dec 18')
    expect(post.spots.instagram.posted).toMatchObject({ file: 'buns.mp4', name: 'Buns', text: 'Warm.' })
  })
  test.each(['', '2026-13-40', 'soon', '2026-12-21'])('refuses %j', (day) => expect(setDay(buns(), 'instagram', day, LATER).ok).toBe(false))
  test('needs a mark', () => expect(setDay(ready(), 'instagram', '2026-12-01', LATER).ok).toBe(false))
  test('put right here is not undone by an older backup that has the link, and the link stays with the day it came with', () => {
    const here = must(setDay(buns(), 'instagram', '2026-12-18', '2026-12-22T15:00:00.000Z'))
    const older = buns('https://www.instagram.com/reel/abc/')
    const both = joinBackup(here, older)
    expect(both.spots.instagram.posted).toEqual(here.spots.instagram.posted)
    // A backup cannot tell a day that was put right from a second posting, so the link is beside the post, with its day.
    expect(both.aside).toEqual([{ what: 'posted', place: 'instagram', text: 'https://www.instagram.com/reel/abc/', mark: older.spots.instagram.posted }])
  })
  test('an old backup does not take the file name away', () => {
    expect(joinBackup(old(buns()), { ...buns(), changed: T1 }).spots.instagram.posted?.file).toBe('buns.mp4')
    expect(joinBackup(buns(), { ...old(buns()), changed: '2027-01-01T00:00:00.000Z' }).spots.instagram.posted?.file).toBe('buns.mp4')
  })
  test('changed in one tab while the other adds the link: both stay', () => {
    const was = buns()
    const day = must(setDay(was, 'instagram', '2026-12-18', LATER))
    const link = must(addLink(was, 'instagram', 'https://www.instagram.com/reel/abc/', [], LATER))
    for (const both of [join(was, day, link), join(was, link, day)]) expect(both.spots.instagram.posted).toMatchObject({ at: day.spots.instagram.posted!.at, link: 'https://www.instagram.com/reel/abc/' })
  })
})

describe('posted before', () => {
  test('the same video and text is told apart from the same video with other text', () => {
    const first = posted('instagram')
    const again = ready('two')
    const other = write(again, null, { caption: 'Again, for those who missed it.' }, T2)
    expect(twin(again, 'instagram', [first, again])?.id).toBe('one')
    expect(twin(other, 'instagram', [first, other])).toBeUndefined()
    expect(postedBefore(other, 'instagram', [first, other])?.id).toBe('one')
  })
})

/** Another post with other words, approved for one place. */
const other = (place: 'instagram' | 'youtube' | 'tiktok') => approved(place, write(ready('two'), null, { caption: 'Other' }, T1))

describe('one link belongs to one post, however it is written', () => {
  test.each([
    ['youtube', 'https://www.youtube.com/shorts/aBc_1-x', 'https://youtube.com/shorts/aBc_1-x?feature=share'],
    ['youtube', 'https://youtu.be/aBc_1-x?si=9', 'https://www.youtube.com/watch?v=aBc_1-x&t=1'],
    ['instagram', 'https://www.instagram.com/reel/AbC/', 'https://www.instagram.com/p/AbC/?igsh=1'],
    ['instagram', 'https://www.instagram.com/you/reel/AbC/', 'instagram.com/reels/AbC'],
    ['tiktok', 'https://www.tiktok.com/@you/video/71', 'https://m.tiktok.com/@you/video/71?lang=en'],
    ['tiktok', 'https://vm.tiktok.com/ZZ1/', 'https://vm.tiktok.com/ZZ1?a=1'],
  ] as const)('%s, %s', (place, link, again) => {
    expect(markPosted(other(place), place, again, [posted(place, ready(), link)], T3)).toMatchObject({ ok: false, why: expect.stringContaining('link already') })
  })
  test.each([
    ['youtube', 'https://youtu.be/aBc', 'https://youtu.be/abc'], ['youtube', 'https://www.youtube.com/watch?v=a', 'https://www.youtube.com/watch?v=b'], ['tiktok', 'https://www.tiktok.com/@you/video/71', 'https://www.tiktok.com/@you/video/72'],
  ] as const)('%s, %s and %s are two posts', (place, link, again) => {
    expect(markPosted(other(place), place, again, [posted(place, ready(), link)], T3).ok).toBe(true)
  })
  test.each([
    ['youtube', 'https://www.youtube.com/@you'], ['youtube', 'https://www.youtube.com/channel/UC1/shorts'], ['instagram', 'https://www.instagram.com/you/'], ['tiktok', 'https://www.tiktok.com/@you?lang=en'],
  ] as const)('%s, a page about a person is not a post: %s', (place, link) => {
    expect(markPosted(approved(place), place, link, [], T3)).toMatchObject({ ok: false, why: expect.stringContaining('not to one post') })
    expect(addLink(posted(place), place, link, [], T3).ok).toBe(false)
  })
  test('such a link that was saved earlier can still be read', () => {
    const post = buns()
    const spot = { ...post.spots.instagram, posted: { ...post.spots.instagram.posted!, link: 'https://www.instagram.com/you/' } }
    const saved = { ...post, spots: { ...post.spots, instagram: spot } }
    expect(unpack(pack([saved], T3))).toEqual({ posts: [saved] })
  })
})
