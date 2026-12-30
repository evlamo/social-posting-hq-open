import type { Facts } from './checks.ts'
import { type PlaceId, PLACES } from './limits.ts'
import { type Post, readLink, type Seal, settle, type Spot } from './posts.ts'
import type { Words } from './text.ts'

/** Reading posts from outside: a backup file, or what this browser saved earlier. Nothing is trusted until its shape has been checked. */
export const APP = 'social-posting-hq'
export const VERSION = 1
export const MAX_FILE = 20e6

type Rec = Record<string, unknown>
class Bad extends Error {}
const rec = (v: unknown): Rec => { if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Bad(); return v as Rec }
const str = (v: unknown, max = 100_000): string => { if (typeof v !== 'string' || v.length > max) throw new Bad(); return v }
const yes = (v: unknown): boolean => { if (typeof v !== 'boolean') throw new Bad(); return v }
const num = (v: unknown): number => { if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new Bad(); return v }
const time = (v: unknown): string => { const s = str(v, 40); if (Number.isNaN(Date.parse(s))) throw new Bad(); return new Date(s).toISOString() }
const maybe = <T>(v: unknown, read: (v: unknown) => T): T | null => (v === null || v === undefined ? null : read(v))

const words = (v: unknown): Words => { const r = rec(v); return { title: str(r.title), caption: str(r.caption), tags: str(r.tags) } }
const print = (v: unknown): string => { const s = str(v, 64); if (!/^[0-9a-f]{64}$/.test(s)) throw new Bad(); return s }
const seal = (v: unknown): Seal => { const r = rec(v); return { at: time(r.at), print: print(r.print), title: str(r.title), text: str(r.text) } }
const video = (v: unknown): Facts => {
  const r = rec(v)
  const sound = str(r.sound, 10)
  if (sound !== 'yes' && sound !== 'silent' && sound !== 'none' && sound !== 'unknown') throw new Bad()
  return {
    name: str(r.name, 1000), bytes: num(r.bytes), print: print(r.print), width: maybe(r.width, num), height: maybe(r.height, num), seconds: maybe(r.seconds, num), claimed: maybe(r.claimed, num),
    rate: maybe(r.rate, num), type: maybe(r.type, (t) => str(t, 40)), codec: maybe(r.codec, (c) => str(c, 40)), sound,
  }
}
const spot = (v: unknown, place: PlaceId): Spot => {
  const r = rec(v)
  const cleared = maybe(r.cleared, (c) => str(c, 10))
  if (cleared !== null && cleared !== 'text' && cleared !== 'video') throw new Bad()
  return {
    on: yes(r.on), own: maybe(r.own, words), approved: maybe(r.approved, seal), cleared,
    posted: maybe(r.posted, (p) => {
      // A link is shown as something to press, so it has to pass the same check as a pasted one.
      const link = readLink(place, str(rec(p).link, 5000))
      if ('why' in link) throw new Bad()
      return { ...seal(p), link: link.link }
    }),
  }
}
const post = (v: unknown): Post => {
  const r = rec(v)
  const spots = rec(r.spots)
  const id = str(r.id, 60)
  if (!/^[\w-]+$/.test(id)) throw new Bad()
  return settle({
    id, made: time(r.made), changed: time(r.changed), video: video(r.video), words: words(r.words),
    spots: { instagram: spot(spots.instagram, 'instagram'), youtube: spot(spots.youtube, 'youtube'), tiktok: spot(spots.tiktok, 'tiktok') },
  })
}

export const pack = (posts: Post[], now?: string) => JSON.stringify({ app: APP, version: VERSION, ...(now ? { saved: now } : {}), posts }, null, now ? 2 : undefined)

export function unpack(text: string): { posts: Post[] } | { why: string } {
  let all: unknown
  try { all = JSON.parse(text) } catch { return { why: 'This is not a Social Posting HQ backup.' } }
  try {
    const r = rec(all)
    if (r.app !== APP) return { why: 'This is not a Social Posting HQ backup.' }
    if (typeof r.version === 'number' && r.version > VERSION) return { why: 'This was made by a newer version of Social Posting HQ. Reload the page to get the newest version, then try again.' }
    if (r.version !== VERSION || !Array.isArray(r.posts)) throw new Bad()
    const posts = r.posts.map(post)
    if (new Set(posts.map((p) => p.id)).size !== posts.length) throw new Bad()
    return { posts }
  } catch { return { why: 'This backup is damaged or was changed by hand. Nothing was loaded.' } }
}

/**
 * Puts a backup together with what is here. Nothing is deleted. Where both have a post, the one changed last is kept,
 * but a mark that says posted always survives, so an old backup can never lead to posting something twice.
 */
export function merge(here: Post[], from: Post[]): { posts: Post[]; added: number; updated: number; same: number } {
  const byId = new Map(here.map((p) => [p.id, p]))
  let added = 0
  let updated = 0
  for (const b of from) {
    const a = byId.get(b.id)
    if (!a) { byId.set(b.id, b); added++; continue }
    const base = b.changed > a.changed ? b : a
    const spots = { ...base.spots }
    for (const place of PLACES) {
      const posted = base.spots[place].posted ?? a.spots[place].posted ?? b.spots[place].posted
      if (posted) spots[place] = { ...spots[place], posted }
    }
    const both = { ...base, spots }
    if (JSON.stringify(both) !== JSON.stringify(a)) { byId.set(b.id, both); updated++ }
  }
  return { posts: [...byId.values()], added, updated, same: from.length - added - updated }
}
