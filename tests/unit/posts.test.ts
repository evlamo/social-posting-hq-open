import { describe, expect, test } from 'vitest'
import { addLink, approve, exact, lastWords, markPosted, nameOf, newPost, postedBefore, readLink, shareText, startFrom, statusOf, swapVideo, turn, unapprove, unpost, write } from '../../src/posts.ts'
import { A, approved, B, facts, must, posted, ready, T1, T2, T3 } from './make.ts'
import { PLACES } from '../../src/limits.ts'

const LINK = 'https://www.instagram.com/reel/abc/'

describe('approval', () => {
  test('keeps the exact text, the file and the time', () => {
    const post = approved('youtube')
    expect(post.spots.youtube.approved).toEqual({ ...exact(post, 'youtube'), print: A, at: T2, single: true })
  })
  test('a change to the shared text clears it everywhere it is used, and says why', () => {
    const post = write(approved('tiktok', approved('instagram')), null, { caption: 'New words.' }, T3)
    for (const p of ['instagram', 'tiktok'] as const) expect(post.spots[p]).toMatchObject({ approved: null, cleared: 'text' })
  })
  test('one added space inside the text clears it', () => {
    expect(write(approved('instagram'), null, { caption: 'Two stones  and a strop.' }, T3).spots.instagram.approved).toBeNull()
  })
  test('typing the old text back does not bring it back', () => {
    const there = write(approved('instagram'), null, { caption: 'x' }, T3)
    expect(write(there, null, { caption: 'Two stones and a strop.' }, T3).spots.instagram.approved).toBeNull()
  })
  test('the title matters to YouTube only', () => {
    const post = write(approved('youtube', approved('instagram')), null, { title: 'Other' }, T3)
    expect(post.spots.youtube.approved).toBeNull()
    expect(post.spots.instagram.approved).not.toBeNull()
  })
  test('a place with its own text is not cleared by the shared text', () => {
    const own = write(ready(), 'instagram', { caption: 'Only here.' }, T1)
    const post = write(approved('instagram', own), null, { caption: 'Other' }, T3)
    expect(post.spots.instagram.approved?.text).toContain('Only here.')
    expect(shareText(post, 'instagram', T3).spots.instagram.cleared).toBe('text')
  })
  test('a different video clears it, the same video does not', () => {
    const post = approved('instagram')
    expect(swapVideo(post, facts({ print: B }), T3).spots.instagram).toMatchObject({ approved: null, cleared: 'video' })
    expect(swapVideo(post, facts({ name: 'renamed.mp4' }), T3).spots.instagram.approved).not.toBeNull()
  })
  test('is refused without the video, when something does not fit, when turned off, and when posted', () => {
    expect(approve(ready(), 'instagram', [], false, T2)).toMatchObject({ ok: false, why: expect.stringContaining('Choose the video again') })
    expect(approve(newPost(facts(), 'x', T1), 'youtube', [], true, T2)).toMatchObject({ ok: false, why: expect.stringContaining('title') })
    expect(approve(ready('x', facts({ width: 1920, height: 1080 })), 'youtube', [], true, T2)).toMatchObject({ ok: false })
    expect(approve(turn(ready(), 'tiktok', false, T1), 'tiktok', [], true, T2)).toMatchObject({ ok: false })
    expect(approve(posted('tiktok'), 'tiktok', [], true, T3)).toMatchObject({ ok: false, why: expect.stringContaining('already marked as posted') })
  })
  test('can be taken back', () => expect(unapprove(approved('instagram'), 'instagram', T3).spots.instagram.approved).toBeNull())
})

describe('posted', () => {
  test('needs an approval', () => expect(markPosted(ready(), 'instagram', '', [], T3)).toMatchObject({ ok: false, why: 'Approve the Instagram post first.' }))
  test('needs an approval that still matches, even if a stale one is left in the data', () => {
    const post = approved('instagram')
    const stale = { ...post, words: { ...post.words, caption: 'Changed behind its back' } }
    expect(markPosted(stale, 'instagram', '', [], T3).ok).toBe(false)
  })
  test('twice is refused', () => {
    expect(markPosted(posted('instagram'), 'instagram', LINK, [], T3)).toMatchObject({ ok: false, why: expect.stringContaining('already marked') })
  })
  test('the same video and text from a second post is refused, at approval and at marking', () => {
    const first = posted('instagram')
    const second = ready('two')
    expect(approve(second, 'instagram', [first, second], true, T3)).toMatchObject({ ok: false, why: expect.stringContaining('This exact video and text are already marked as posted') })
    expect(markPosted(approved('instagram', second), 'instagram', '', [first], T3)).toMatchObject({ ok: false, why: expect.stringContaining('This exact video and text are already marked as posted') })
    expect(approve(second, 'tiktok', [first, second], true, T3).ok).toBe(true)
  })
  test('the same video with other text is allowed, and can be pointed out', () => {
    const first = posted('instagram')
    const second = write(ready('two'), null, { caption: 'Again, for those who missed it.' }, T1)
    expect(approve(second, 'instagram', [first, second], true, T3).ok).toBe(true)
    expect(postedBefore(second, 'instagram', [first, second])?.id).toBe('one')
  })
  test('one link belongs to one post', () => {
    const first = posted('instagram', ready(), LINK)
    const second = approved('instagram', write(ready('two'), null, { caption: 'Other' }, T1))
    expect(markPosted(second, 'instagram', LINK, [first, second], T3)).toMatchObject({ ok: false, why: expect.stringContaining('link already') })
    expect(addLink(posted('instagram', write(ready('two'), null, { caption: 'Other' }, T1)), 'instagram', LINK, [first], T3).ok).toBe(false)
  })
  test('the text stays as it was posted, whatever is changed later', () => {
    const post = posted('instagram')
    const later = write(write(post, null, { caption: 'Later' }, T3), 'instagram', { caption: 'Later' }, T3)
    expect(later.spots.instagram.posted?.text).toBe(post.spots.instagram.posted?.text)
    expect(later.spots.instagram.own).toBeNull()
    expect(turn(post, 'instagram', false, T3).spots.instagram.on).toBe(true)
  })
  test('a mark made by mistake can be removed, and the approval stays only if nothing changed', () => {
    expect(unpost(posted('instagram'), 'instagram', T3).spots.instagram).toMatchObject({ posted: null, approved: { print: A } })
    expect(unpost(write(posted('instagram'), null, { caption: 'Later' }, T3), 'instagram', T3).spots.instagram).toMatchObject({ posted: null, approved: null, cleared: 'text' })
  })
  test('a link can be added later', () => {
    expect(must(addLink(posted('instagram'), 'instagram', LINK, [], T3)).spots.instagram.posted?.link).toBe(LINK)
    expect(addLink(posted('instagram'), 'instagram', ' ', [], T3).ok).toBe(false)
    expect(addLink(ready(), 'instagram', LINK, [], T3).ok).toBe(false)
  })
})

describe('links', () => {
  test.each([
    ['instagram', LINK], ['youtube', 'https://youtu.be/abc'], ['youtube', 'https://www.youtube.com/shorts/abc'], ['tiktok', 'https://www.tiktok.com/@you/video/1'], ['tiktok', 'https://vm.tiktok.com/abc/'],
  ] as const)('%s takes %s', (p, link) => expect(readLink(p, link)).toEqual({ link }))
  test('https is added, http is raised, nothing is allowed', () => {
    expect(readLink('youtube', ' youtu.be/abc ')).toEqual({ link: 'https://youtu.be/abc' })
    expect(readLink('youtube', 'http://youtu.be/abc')).toEqual({ link: 'https://youtu.be/abc' })
    expect(readLink('youtube', '')).toEqual({ link: '' })
  })
  test.each([
    ['instagram', 'https://www.tiktok.com/@you/video/1'], ['instagram', 'https://www.instagram.com/'], ['instagram', 'https://instagram.com.example.org/reel/a'], ['instagram', 'https://notinstagram.com/reel/a'],
    ['youtube', 'javascript:alert(1)//youtube.com/a'], ['youtube', 'https://www.youtube.com/upload'], ['youtube', 'https://studio.youtube.com/video/a'], ['tiktok', 'https://www.tiktok.com/tiktokstudio/upload'],
    ['youtube', 'https://name@youtube.com/shorts/a'], ['tiktok', 'done'],
  ] as const)('%s refuses %s', (p, link) => expect(readLink(p, link)).toHaveProperty('why'))
})

describe('the list', () => {
  test('a post is only as far as its slowest place', () => {
    expect(statusOf(ready())).toBe('draft')
    expect(statusOf(approved('instagram'))).toBe('draft')
    const all = approved('tiktok', approved('youtube', approved('instagram')))
    expect(statusOf(all)).toBe('approved')
    const only = turn(turn(ready(), 'youtube', false, T1), 'tiktok', false, T1)
    expect(statusOf(approved('instagram', only))).toBe('approved')
    expect(statusOf(posted('instagram', only))).toBe('posted')
    expect(statusOf(turn(only, 'instagram', false, T1))).toBe('draft')
  })
  test('a post is called by its title, its first line, or its file', () => {
    expect(nameOf(ready())).toBe('How we sharpen a chisel')
    expect(nameOf(write(ready(), null, { title: '', caption: 'One\nTwo' }, T1))).toBe('One')
    expect(nameOf(newPost(facts(), 'x', T1))).toBe('clip.mp4')
  })
})

describe('start from the last post', () => {
  const last = turn(write(posted('instagram', ready('old')), 'tiktok', { caption: 'Only for TikTok.' }, T2), 'youtube', false, T2)
  const blank = newPost(facts({ name: 'new.mp4', print: B }), 'new', T3)
  test('takes its words and places, and never its video, approval or mark', () => {
    const out = startFrom(blank, last, T3)
    expect(out.words).toEqual(last.words)
    expect(out.spots.tiktok.own).toEqual({ ...last.words, caption: 'Only for TikTok.' })
    expect(PLACES.map((p) => out.spots[p].on)).toEqual([true, false, true])
    expect(PLACES.flatMap((p) => [out.spots[p].approved, out.spots[p].posted, out.spots[p].cleared])).toEqual(Array(9).fill(null))
    expect([out.id, out.made, out.video]).toEqual([blank.id, blank.made, blank.video])
    expect(last.spots.instagram.posted).not.toBeNull()
  })
  test('is offered for the newest other post that has words, and only while nothing is written yet', () => {
    const older = { ...ready('older'), made: '2026-11-01T10:00:00.000Z' }
    const empty = { ...newPost(facts(), 'empty', T2) }
    expect(lastWords(blank, [older, empty, blank, last])?.id).toBe('old')
    expect(lastWords(blank, [blank, empty])).toBeUndefined()
    expect(lastWords(write(blank, null, { tags: 'x' }, T3), [last])).toBeUndefined()
    expect(lastWords(write(blank, 'tiktok', { caption: 'x' }, T3), [last])).toBeUndefined()
    expect(lastWords(blank, [{ ...last, made: '2026-12-09T10:00:00.000Z' }])).toBeUndefined()
  })
})
