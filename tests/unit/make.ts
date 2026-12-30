import type { Facts } from '../../src/checks.ts'
import type { PlaceId } from '../../src/limits.ts'
import { approve, markPosted, newPost, type Post, write } from '../../src/posts.ts'

export const T1 = '2026-12-01T10:00:00.000Z'
export const T2 = '2026-12-02T10:00:00.000Z'
export const T3 = '2026-12-03T10:00:00.000Z'
export const A = 'a'.repeat(64)
export const B = 'b'.repeat(64)

export const facts = (change: Partial<Facts> = {}): Facts => ({
  name: 'clip.mp4', bytes: 4_000_000, print: A, width: 1080, height: 1920, seconds: 20, claimed: 20, rate: 30, type: 'MP4', codec: 'avc', sound: 'yes', ...change,
})
export const ready = (id = 'one', video = facts()): Post =>
  write(newPost(video, id, T1), null, { title: 'How we sharpen a chisel', caption: 'Two stones and a strop.', tags: 'woodwork tools' }, T1)

export const must = (out: ReturnType<typeof approve>): Post => { if (!out.ok) throw new Error(out.why); return out.post }
export const approved = (place: PlaceId, post = ready(), all: Post[] = []) => must(approve(post, place, all, true, T2))
export const posted = (place: PlaceId, post = ready(), link = '') => must(markPosted(approved(place, post), place, link, [], T3))
