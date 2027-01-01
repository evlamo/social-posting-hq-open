import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { pack, unpack } from '../../src/backup.ts'
import { exact, markPosted, setDay, twin, unpost, write } from '../../src/posts.ts'
import { approved, must, posted, ready, T1, T2, T3 } from './make.ts'

const double = 'Tea #mint\n\n#mint'
const tea = () => write(ready(), null, { caption: double, tags: 'mint' }, T1)

test('removing one line cannot turn a new approval into an old one', () => {
  const first = approved('instagram', tea())
  const edited = write(first, null, { caption: 'Tea #mint' }, T3)
  expect(edited.spots.instagram).toMatchObject({ approved: null, cleared: 'text' })
  expect(markPosted(edited, 'instagram', '', [], T3).ok).toBe(false)
  expect(unpack(pack([edited]))).toEqual({ posts: [edited] })
})

test('an old approval counts and compares both tags until edited', () => {
  const copy = write(tea(), null, { caption: 'Tea #mint' }, T1)
  copy.spots.instagram.approved = { at: T2, print: copy.video.print, title: '', text: double }
  const data = unpack(pack([copy]))
  if ('why' in data) throw Error(data.why)
  const old = data.posts[0]!
  const first = posted('instagram', { ...tea(), id: 'first' })
  expect.soft(exact(old, 'instagram').text).toBe(double)
  expect.soft(twin(old, 'instagram', [first])).toBe(first)
  expect.soft(markPosted(old, 'instagram', '', [first], T3).ok).toBe(false)
  expect(write(old, null, { tags: 'mint mint' }, T3).spots.instagram.approved).toBeNull()
})

test('taking a mark back cannot revive an edited double tag approval', () => {
  const copy = write(tea(), null, { caption: 'Tea #mint' }, T1)
  copy.spots.instagram.approved = { at: T2, print: copy.video.print, title: '', text: double }
  const marked = must(markPosted(copy, 'instagram', '', [], T2))
  const edited = write(marked, null, { tags: 'mint mint' }, T3)
  expect(edited.spots.instagram.posted).toEqual(marked.spots.instagram.posted)
  const back = unpost(edited, 'instagram', T3)
  expect(back.spots.instagram.approved).toBeNull()
  expect(exact(back, 'instagram').text).toBe('Tea #mint')
})

test('a chosen day is not a timestamp, even when confirming today', () => {
  for (const day of ['2026-12-01', '2026-12-03']) {
    const post = must(setDay(posted('instagram'), 'instagram', day, T3))
    expect(post.spots.instagram.posted?.at).toBe(day)
    expect(unpack(pack([post]))).toEqual({ posts: [post] })
  }
})

test('a picked day survives a save by a reader that only knows at', () => {
  const day = '2026-12-01'
  const post = must(setDay(posted('instagram'), 'instagram', day, T3))
  for (const text of [pack([post]), pack([post], T3)]) {
    const data = JSON.parse(text)
    const mark = data.posts[0].spots.instagram.posted
    expect.soft(mark.day).toBe(day)
    expect.soft(mark.at).toBe(new Date(`${day}T12:00:00`).toISOString())
    mark.at = T3
    expect.soft(unpack(JSON.stringify(data))).toEqual({ posts: [post] })
    mark.day = '2026-02-30'
    expect.soft(unpack(JSON.stringify(data))).toHaveProperty('why')
    delete mark.day
    mark.at = day
    expect(unpack(JSON.stringify(data))).toEqual({ posts: [post] })
  }
})

test('the same dates are kept on records beside a post', () => {
  const other = must(setDay(posted('instagram'), 'instagram', '2026-12-01', T3))
  const post = posted('instagram')
  post.aside = [{ what: 'posted', place: 'instagram', text: '', mark: other.spots.instagram.posted! }]
  const raw = pack([post])
  expect(JSON.parse(raw).posts[0].aside[0].mark.day).toBe('2026-12-01')
  expect(unpack(raw)).toEqual({ posts: [post] })
})

const read = (file: string) => readFileSync(file, 'utf8')
test('the README distinguishes the project minimum from the test runner range', () => {
  const doc = read('README.md')
  expect(doc).toContain(JSON.parse(read('package.json')).engines.node)
  expect(doc).toContain(JSON.parse(read('node_modules/vitest/package.json')).engines.node)
})

test('the guide names the two presses from the Instagram home page', () => {
  expect(readFileSync('docs/walkthrough.md', 'utf8')).toMatch(/Instagram.{0,80}home page.{0,60}Create.{0,30}Post/)
})
