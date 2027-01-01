import { describe, expect, test } from 'vitest'
import { keptHere, markNews, merge, pack, unpack } from '../../src/backup.ts'
import { join, joinBackup } from '../../src/join.ts'
import { PLACES, type PlaceId } from '../../src/limits.ts'
import { addLink, type Aside, dropAside, type Mark, markPosted, type Post, setDay, swapVideo, unpost, write } from '../../src/posts.ts'
import { A, approved, B, facts, must, posted, ready, T1, T2, T3 } from './make.ts'

/** Two versions of one post that both say it went out. The one changed last counts, and the other is never lost without a word. */

const DEC2 = '2026-12-02T15:00:00.000Z'
const DEC6 = '2026-12-06T15:00:00.000Z'
const LATE6 = '2026-12-06T16:00:00.000Z'
const LATER = '2026-12-08T15:00:00.000Z'
const link = (place: PlaceId, id: string) => ({ instagram: `https://www.instagram.com/reel/${id}/`, youtube: `https://www.youtube.com/shorts/${id}`, tiktok: `https://www.tiktok.com/@you/video/${id}` })[place]
type Made = { at: string; link?: string; words?: string; print?: string }
/** The page saves a post and shows what it read back, so the versions here are read back too. */
const saved = (post: Post): Post => {
  const read = unpack(pack([post], LATER))
  if (!('posts' in read)) throw new Error(read.why)
  return read.posts[0]!
}
const went = (place: PlaceId, { at, link: to = '', words = 'Old words', print = A }: Made): Post =>
  saved(must(markPosted(approved(place, write(ready('one', facts({ print, name: print === A ? 'buns.mp4' : 'door.mp4' })), null, { caption: words }, T1)), place, to, [], at)))
const markOf = (post: Post, place: PlaceId): Mark => post.spots[place].posted!
const marksBeside = (post: Post | undefined) => (post?.aside ?? []).filter((a) => a.what === 'posted')
const beside = (place: PlaceId, mark: Mark): Aside => ({ what: 'posted', place, text: mark.link, mark })
/** Loads `from` and gives back the post as it is saved and read again. */
const load = (here: Post, from: Post): Post => saved(merge([here], [from]).posts[0]!)

const yes = [true, false]
const table = PLACES.flatMap((place) => yes.flatMap((backupIsNewer) => yes.flatMap((newLink) => yes.flatMap((oldLink) => yes.flatMap((sameWords) => yes.flatMap((sameVideo) => yes.map((sameDay) =>
  ({ place, backupIsNewer, newLink, oldLink, sameWords, sameVideo, sameDay }))))))))

describe('both versions have a mark', () => {
  test('every combination is here', () => expect(table).toHaveLength(3 * 2 ** 6))
  test.each(table)('$place, newer backup $backupIsNewer, newer link $newLink, older link $oldLink, same words $sameWords, video $sameVideo, day $sameDay', (c) => {
    const older = went(c.place, { at: c.sameDay ? DEC6 : DEC2, link: c.oldLink ? link(c.place, '71') : '' })
    const newer = went(c.place, { at: LATE6, link: c.newLink ? link(c.place, '72') : '', words: c.sameWords ? 'Old words' : 'New words', print: c.sameVideo ? A : B })
    const [here, from] = c.backupIsNewer ? [older, newer] : [newer, older]
    const [was, last] = [markOf(older, c.place), markOf(newer, c.place)]
    const after = load(here, from)
    const onePosting = c.sameWords && c.sameVideo && c.sameDay && !(c.newLink && c.oldLink)
    expect(markOf(after, c.place)).toEqual(onePosting ? { ...last, link: last.link || was.link } : last)
    expect(marksBeside(after)).toEqual(onePosting ? [] : [beside(c.place, was)])
    expect(after.video.print).toBe(newer.video.print)
    expect(after.words).toEqual(newer.words)
    // The same file once more changes nothing.
    expect(merge([after], [from])).toEqual({ posts: [after], added: 0, updated: 0, same: 1 })
    // What the page says: whose mark counts, and which posts were newer here.
    const linkCame = onePosting && !markOf(here, c.place).link && markOf(from, c.place).link !== ''
    expect(markNews([here], [from])).toEqual({
      swapped: c.backupIsNewer && !onePosting ? [{ id: 'one', place: c.place }] : [],
      linked: linkCame ? [{ id: 'one', place: c.place }] : [],
    })
    expect(keptHere([here], [from])).toEqual(!c.backupIsNewer && !onePosting ? ['one'] : [])
  })
})

describe('only one version has a mark', () => {
  test.each(PLACES.flatMap((place) => yes.flatMap((backupIsNewer) => yes.flatMap((markIsNewer) => yes.map((withLink) => ({ place, backupIsNewer, markIsNewer, withLink }))))))(
    '$place, newer backup $backupIsNewer, mark in the newer one $markIsNewer, link $withLink: it stays', ({ place, backupIsNewer, markIsNewer, withLink }) => {
      const sent = went(place, { at: DEC6, link: withLink ? link(place, '71') : '' })
      const draft = write(ready(), null, { caption: 'Draft' }, markIsNewer ? T1 : LATER)
      const [here, from] = backupIsNewer === markIsNewer ? [draft, sent] : [sent, draft]
      const after = load(here, from)
      expect(markOf(after, place)).toEqual(markOf(sent, place))
      expect(marksBeside(after)).toEqual([])
      expect(markNews([here], [from])).toEqual({ swapped: [], linked: [] })
    })
})

describe('a mark beside the post', () => {
  const old = went('instagram', { at: DEC2 })
  const now = went('instagram', { at: DEC6, words: 'New words' })
  const both = load(now, old)
  test('one link and two days are two marks too, because nobody can say which day is right', () => {
    const [x, y] = [went('instagram', { at: DEC2, link: link('instagram', '71') }), went('instagram', { at: DEC6, link: link('instagram', '71') })]
    expect(marksBeside(load(y, x))).toEqual([beside('instagram', markOf(x, 'instagram'))])
  })
  test('a day that was put right is not undone, and the day it had is shown', () => {
    const right = must(setDay(old, 'instagram', '2026-11-30', LATER))
    const after = load(right, old)
    expect(markOf(after, 'instagram')).toEqual(markOf(right, 'instagram'))
    expect(marksBeside(after)).toEqual([beside('instagram', markOf(old, 'instagram'))])
  })
  test('each place is on its own', () => {
    const x = must(markPosted(approved('tiktok', old), 'tiktok', '', [], DEC2))
    const y = must(markPosted(approved('tiktok', now), 'tiktok', '', [], LATE6))
    const after = load(y, x)
    expect(marksBeside(after)).toEqual([beside('instagram', markOf(x, 'instagram')), beside('tiktok', markOf(x, 'tiktok'))])
    expect(marksBeside(dropAside(after, marksBeside(after)[0]!, LATER))).toEqual([beside('tiktok', markOf(x, 'tiktok'))])
  })
  test('stays when the mark that counts is taken back', () => expect(marksBeside(unpost(both, 'instagram', LATER))).toEqual([beside('instagram', markOf(old, 'instagram'))]))
  test('two of one place without a link are told apart', () => {
    const third = went('instagram', { at: LATER, words: 'Third' })
    const all = load(both, third)
    expect(marksBeside(all).map((a) => a.mark?.at).toSorted()).toEqual([DEC2, DEC6])
    const first = marksBeside(all).find((a) => a.mark?.at === DEC2)!
    expect(marksBeside(dropAside(all, first, LATER)).map((a) => a.mark?.at)).toEqual([DEC6])
  })
  test.each(['', link('instagram', '71')])('two with the same day and link "%s" are told apart by what went out', (to) => {
    const at = '2026-12-01T12:00:00.000Z'
    const marks = [went('instagram', { at, link: to }), went('instagram', { at, link: to, words: 'Second' }), went('instagram', { at, link: to, print: B })].map((p) => beside('instagram', markOf(p, 'instagram')))
    const all: Post = { ...now, aside: marks }
    for (const gone of marks) {
      // The button can hold the mark with its fields in another order than the saved list has them.
      const turned = { ...gone, mark: Object.fromEntries(Object.entries(gone.mark!).toReversed()) as Mark }
      expect(marksBeside(dropAside(all, turned, LATER))).toEqual(marks.filter((a) => a !== gone))
    }
  })
  test('one that waits beside the older version comes along', () => {
    const third = went('instagram', { at: LATER, words: 'Third' })
    expect(marksBeside(load(third, both)).map((a) => a.mark?.at).toSorted()).toEqual([DEC2, DEC6])
  })
  test('is not the one that counts', () => {
    const newest: Post = { ...old, changed: LATER }
    expect(markOf(load(both, newest), 'instagram')).toEqual(markOf(old, 'instagram'))
    expect(marksBeside(load(both, newest))).toEqual([beside('instagram', markOf(now, 'instagram'))])
  })
  test('with a link to somewhere else is refused, like any other mark', () => {
    const bad = pack([both], LATER).replace(/"mark": \{([^}]*)"link": ""/, '"mark": {$1"link": "https://example.com/a"')
    expect(bad).toContain('example.com')
    expect(unpack(bad)).toMatchObject({ why: expect.stringContaining('Nothing was loaded') })
  })
  test('what earlier versions kept beside a post is read as it was', () => {
    const before: Post = { ...went('instagram', { at: DEC2 }), aside: [{ what: 'posted', place: 'instagram', text: link('instagram', '71') }, { what: 'posted', place: 'instagram', text: '' }] }
    expect(unpack(pack([before], LATER))).toEqual({ posts: [before] })
  })
})

describe('two tabs that both marked it', () => {
  const was = write(ready(), null, { caption: 'Old words' }, T1)
  for (const place of PLACES) for (const mineIsNewer of yes) for (const olderLink of yes) test(`${place}, this tab newer ${mineIsNewer}, older link ${olderLink}: the newer mark counts and the other is beside it`, () => {
    const older = went(place, { at: DEC2, link: olderLink ? link(place, '71') : '' })
    const newer = went(place, { at: DEC6, words: 'New words' })
    const both = mineIsNewer ? join(was, newer, older) : join(was, older, newer)
    expect(markOf(both, place)).toEqual(markOf(newer, place))
    expect(marksBeside(both)).toEqual([beside(place, markOf(older, place))])
  })
  test('with the same words on one day it is one posting, and the link is kept', () => {
    const [x, y] = [went('instagram', { at: DEC6, link: link('instagram', '71') }), went('instagram', { at: LATE6 })]
    for (const both of [join(was, x, y), join(was, y, x)]) {
      expect(markOf(both, 'instagram')).toEqual({ ...markOf(y, 'instagram'), link: link('instagram', '71') })
      expect(marksBeside(both)).toEqual([])
    }
  })
  test('with the same words on two days, the link of the older one is not put on the newer one', () => {
    const [x, y] = [went('instagram', { at: DEC2, link: link('instagram', '71') }), went('instagram', { at: DEC6 })]
    for (const both of [join(was, x, y), join(was, y, x)]) {
      expect(markOf(both, 'instagram')).toEqual(markOf(y, 'instagram'))
      expect(marksBeside(both)).toEqual([beside('instagram', markOf(x, 'instagram'))])
    }
  })
  test('marked again in both, on two days: neither day is lost', () => {
    const before = went('instagram', { at: T3 })
    const again = (at: string) => must(markPosted(unpost(before, 'instagram', at), 'instagram', '', [], at))
    const both = join(before, again(DEC2), again(DEC6))
    expect(markOf(both, 'instagram').at).toBe(DEC6)
    expect(marksBeside(both).map((a) => a.mark?.at)).toEqual([DEC2])
  })
  test('marked again in one tab while the other adds the link of the first time: that link is not put on the second', () => {
    for (const place of PLACES) {
      const before = went(place, { at: DEC2 })
      const again = must(markPosted(unpost(before, place, DEC6), place, '', [], DEC6))
      const withLink = must(addLink(before, place, link(place, '71'), [], DEC2))
      for (const both of [join(before, again, withLink), join(before, withLink, again)]) {
        expect(markOf(both, place)).toEqual(markOf(again, place))
        expect(marksBeside(both)).toEqual([beside(place, markOf(withLink, place))])
      }
    }
  })
  test('the video of the post is the one of the mark that counts', () => {
    const before = ready()
    const other = (print: string, at: string) => must(markPosted(approved('instagram', swapVideo(before, facts({ print, name: `${print[0]}.mp4` }), T2)), 'instagram', '', [], at))
    const [x, y] = [other(B, DEC2), other('c'.repeat(64), DEC6)]
    for (const both of [join(before, x, y), join(before, y, x)]) {
      expect(markOf(both, 'instagram').file).toBe('c.mp4')
      expect(both.video.name).toBe('c.mp4')
    }
  })
  test('a link added here while the other tab changed the words elsewhere still lands on its mark', () => {
    const before = posted('instagram')
    const mine = must(addLink(before, 'instagram', link('instagram', '71'), [], DEC2))
    const both = join(before, mine, write(before, 'youtube', { title: 'Other' }, DEC6))
    expect(markOf(both, 'instagram').link).toBe(link('instagram', '71'))
    expect(marksBeside(both)).toEqual([])
  })
})

test('joining does not change the two versions it was given', () => {
  const [x, y] = [went('instagram', { at: DEC2 }), went('instagram', { at: DEC6, words: 'New words' })]
  const text = JSON.stringify([x, y])
  joinBackup(x, y)
  expect(JSON.stringify([x, y])).toBe(text)
})
