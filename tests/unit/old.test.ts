import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { merge, unpack } from '../../src/backup.ts'
import { markPosted, newPost, settle, write } from '../../src/posts.ts'
import { KEY, Store } from '../../src/storage.ts'
import { A, facts, must, T1, T2, T3 } from './make.ts'

/**
 * A saved list and a backup written by the code of version 1.1.0. Version 1.0.0 writes the very same bytes.
 * They hold a draft, an approval with a hashtag typed twice, a post that went out everywhere, and one whose video and title were changed after it was posted.
 * Never write these files again with newer code. They stand for what people have.
 */
const read = (name: string) => readFileSync(new URL(`../old/${name}`, import.meta.url), 'utf8')
const list = read('list-1.1.0.json')
const backup = read('backup-1.1.0.json')

describe('what version 1.1.0 saved', () => {
  test('the list opens unchanged, and stays unchanged when it is saved again', () => {
    const data = new Map([[KEY, list]])
    const store = new Store(() => ({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v) }, removeItem: (k) => { data.delete(k) } }))
    expect(store.get()).toMatchObject({ trouble: null, damaged: null })
    expect(store.get().posts).toEqual(JSON.parse(list).posts)
    store.change((posts) => posts)
    expect(JSON.parse(data.get(KEY)!)).toEqual(JSON.parse(list))
  })
  test('the backup opens unchanged, and loading it over the same list changes nothing', () => {
    const { posts } = JSON.parse(backup)
    expect(unpack(backup)).toEqual({ posts })
    expect(merge(posts, posts)).toMatchObject({ posts, added: 0, updated: 0, same: 4 })
  })
})

test('an approval from the version before stays, also when a hashtag stands in the caption and in the field', () => {
  // That version copied such a hashtag twice. The person said yes to that text, and nothing was changed since.
  const words = { title: 'Buns', caption: 'Fresh #bakery buns', tags: 'bakery oven' }
  const old = { title: '', text: 'Fresh #bakery buns\n\n#bakery #oven', print: A, at: T2 }
  const post = write(newPost(facts(), 'one', T1), null, words, T1)
  post.spots.instagram.approved = old
  expect(settle(post).spots.instagram).toMatchObject({ approved: old, cleared: null })
  expect(must(markPosted(post, 'instagram', '', [], T3)).spots.instagram.posted?.text).toBe(old.text)
  expect(write(post, null, { caption: 'Fresh #bakery bun' }, T3).spots.instagram).toMatchObject({ approved: null, cleared: 'text' })
})
