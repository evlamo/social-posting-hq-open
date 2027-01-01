import type { Facts } from './checks.ts'
import { joinBackup, once } from './join.ts'
import { type PlaceId, PLACES } from './limits.ts'
import { type Aside, calendarDay, type Mark, type Post, readLink, type Seal, settle, type Spot } from './posts.ts'
import { NAME } from './site.ts'
import { LONGEST, LONGEST_LINK, type Words } from './text.ts'

/** Reading posts from outside: a backup file, or what this browser saved earlier. Nothing is trusted until its shape has been checked. */
/** What kind of file this is. A copy with another name writes the same files, so a backup opens in every copy. */
export const APP = 'social-posting-hq'
export const VERSION = 1
/** Far more than a browser stores for one page, so nothing this page made is too big to load. */
export const MAX_FILE = 50e6
/** What gets approved is the caption with its hashtags. Each hashtag can gain a #, so this is longer than any one field. */
const LONGEST_TEXT = 3 * LONGEST

type Rec = Record<string, unknown>
class Bad extends Error {}
const rec = (v: unknown): Rec => { if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new Bad(); return v as Rec }
const str = (v: unknown, max = LONGEST): string => { if (typeof v !== 'string' || v.length > max) throw new Bad(); return v }
const yes = (v: unknown): boolean => { if (typeof v !== 'boolean') throw new Bad(); return v }
const num = (v: unknown): number => { if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) throw new Bad(); return v }
const time = (v: unknown): string => { const s = str(v, 40); if (Number.isNaN(Date.parse(s))) throw new Bad(); return new Date(s).toISOString() }
const maybe = <T>(v: unknown, read: (v: unknown) => T): T | null => (v === null || v === undefined ? null : read(v))

const words = (v: unknown): Words => { const r = rec(v); return { title: str(r.title), caption: str(r.caption), tags: str(r.tags) } }
const print = (v: unknown): string => { const s = str(v, 64); if (!/^[0-9a-f]{64}$/.test(s)) throw new Bad(); return s }
const seal = (v: unknown): Seal => { const r = rec(v); return { at: time(r.at), print: print(r.print), title: str(r.title), text: str(r.text, LONGEST_TEXT) } }
const video = (v: unknown): Facts => {
  const r = rec(v)
  const sound = str(r.sound, 10)
  if (sound !== 'yes' && sound !== 'silent' && sound !== 'none' && sound !== 'unknown') throw new Bad()
  return {
    name: str(r.name), bytes: num(r.bytes), print: print(r.print), width: maybe(r.width, num), height: maybe(r.height, num), seconds: maybe(r.seconds, num), claimed: maybe(r.claimed, num),
    rate: maybe(r.rate, num), type: maybe(r.type, str), codec: maybe(r.codec, str), sound, ...(r.cut === undefined ? {} : { cut: yes(r.cut) }),
  }
}
const mark = (v: unknown, place: PlaceId): Mark => {
  // A link is shown as something to press, so it has to pass the same check as a pasted one.
  const link = readLink(place, str(rec(v).link, LONGEST_LINK))
  if ('why' in link) throw new Bad()
  const { file, name, at, day } = rec(v)
  const saved = seal(v)
  // The first day picker wrote the day directly in at. Keep one form in memory.
  if (day !== undefined || (typeof at === 'string' && at.length === 10)) {
    const picked = str(day === undefined ? at : day, 10)
    if (!calendarDay(picked)) throw new Bad()
    saved.at = picked
  }
  return { ...saved, link: link.link, ...(file === undefined ? {} : { file: str(file) }), ...(name === undefined ? {} : { name: str(name) }) }
}
const spot = (v: unknown, place: PlaceId): Spot => {
  const r = rec(v)
  const cleared = maybe(r.cleared, (c) => str(c, 10))
  if (cleared !== null && cleared !== 'text' && cleared !== 'video') throw new Bad()
  const approved = maybe(r.approved, (a) => ({ ...seal(a), ...(rec(a).single === true ? { single: true as const } : {}) }))
  return { on: yes(r.on), own: maybe(r.own, words), approved, cleared, posted: maybe(r.posted, (p) => mark(p, place)) }
}
const KINDS = ['title', 'caption', 'tags', 'video', 'posted', 'back'] as const
const kept = (v: unknown): Aside => {
  const r = rec(v)
  const what = KINDS.find((k) => k === r.what)
  const place = maybe(r.place, (p) => PLACES.find((q) => q === p) ?? (() => { throw new Bad() })())
  if (!what || (what === 'posted' && !place)) throw new Bad()
  return { what, place, text: str(r.text), ...(what === 'posted' && r.mark !== undefined ? { mark: mark(r.mark, place!) } : {}) }
}
const post = (v: unknown): Post => {
  const r = rec(v)
  const spots = rec(r.spots)
  const id = str(r.id, 60)
  if (!/^[\w-]+$/.test(id)) throw new Bad()
  if (r.aside !== undefined && !Array.isArray(r.aside)) throw new Bad()
  const aside = (r.aside ?? []).map(kept)
  return settle({
    id, made: time(r.made), changed: time(r.changed), video: video(r.video), words: words(r.words),
    spots: { instagram: spot(spots.instagram, 'instagram'), youtube: spot(spots.youtube, 'youtube'), tiktok: spot(spots.tiktok, 'tiktok') },
    ...(aside.length ? { aside } : {}),
  })
}

/** Older tabs read only at, as a moment on this device. Give them noon on the chosen day. */
const dated = (m: Mark) => ({ ...m, day: m.at, at: new Date(`${m.at}T12:00:00`).toISOString() })
function forOldTabs(item: Post) {
  const spots = { ...item.spots }
  for (const p of PLACES) {
    const { posted } = spots[p]
    if (posted && calendarDay(posted.at)) spots[p] = { ...spots[p], posted: dated(posted) }
  }
  const aside = item.aside?.map(a => a.mark && calendarDay(a.mark.at) ? { ...a, mark: dated(a.mark) } : a)
  return { ...item, spots, aside }
}

/** Put unread posts back exactly as they were found. */
export function pack(posts: Post[], now?: string, unread: unknown[] = []) {
  return JSON.stringify({ app: APP, version: VERSION, ...(now ? { saved: now } : {}), posts: [...posts.map(forOldTabs), ...unread] }, null, now ? 2 : undefined)
}

export function unpack(text: string): { posts: Post[] } | { why: string } {
  let all: unknown
  try { all = JSON.parse(text) } catch { return { why: `This is not a ${NAME} backup.` } }
  try {
    const r = rec(all)
    if (r.app !== APP) return { why: `This is not a ${NAME} backup.` }
    if (typeof r.version === 'number' && r.version > VERSION) return { why: `This was made by a newer version of ${NAME}. Reload the page to get the newest version, then try again.` }
    if (r.version !== VERSION || !Array.isArray(r.posts) || r.copies !== undefined) throw new Bad()
    const posts = r.posts.map(post)
    if (new Set(posts.map((p) => p.id)).size !== posts.length) throw new Bad()
    return { posts }
  } catch { return { why: 'This backup is damaged or was changed by hand. Nothing was loaded.' } }
}

/** Whole lists that could not be read, inside a file made by `bundle`. */
const copiesIn = (r: Rec): string[] => (r.copies === undefined ? [] : Array.isArray(r.copies) ? r.copies.map((c) => str(c, Infinity)) : (() => { throw new Bad() })())
const open = (text: string) => {
  const r = rec(JSON.parse(text))
  if (r.app !== APP || r.version !== VERSION || !Array.isArray(r.posts)) throw new Bad()
  return { posts: r.posts as unknown[], copies: copiesIn(r) }
}

/** unread: single posts that could not be read, as they were found. lost: whole texts that could not be read at all. */
export type Sifted = { posts: Post[]; unread: unknown[]; lost: string[] }

/** Reads as much as can be read. Every post passes the same check as in `unpack`, but one bad post does not take the others with it. */
export function sift(text: string): Sifted {
  let all
  try { all = open(text) } catch { return { posts: [], unread: [], lost: [text] } }
  const out: Sifted = { posts: [], unread: [], lost: [] }
  const seen = new Set<string>()
  const take = (raw: unknown) => {
    try {
      const p = post(raw)
      if (seen.has(p.id)) throw new Bad()
      seen.add(p.id)
      out.posts.push(p)
    } catch { out.unread.push(raw) }
  }
  for (const copy of all.copies) {
    const inside = sift(copy)
    for (const raw of [...inside.posts, ...inside.unread]) take(raw)
    out.lost.push(...inside.lost)
  }
  for (const raw of all.posts) take(raw)
  return out
}

/** Everything that could not be read as one text: an earlier copy, a newer one, and single posts. One piece alone stays exactly as it was. */
export function bundle(earlier: string | null, unread: unknown[], newer?: string): string | null {
  let copies = earlier === null ? [] : [earlier]
  if (earlier !== null) try {
    const { posts, copies: inside } = open(earlier)
    if (!posts.length && inside.length) copies = inside
  } catch { /* It is a single copy. */ }
  if (newer !== undefined) copies.push(newer)
  if (!unread.length && copies.length < 2) return copies[0] ?? null
  return JSON.stringify({ app: APP, version: VERSION, posts: unread, ...(copies.length ? { copies } : {}) })
}

/** The posted marks that loading `from` would put on posts that are here without them. */
export function broughtBack(here: Post[], from: Post[]): { id: string; place: PlaceId }[] {
  const byId = new Map(here.map((p) => [p.id, p]))
  return from.flatMap((b) => {
    const a = byId.get(b.id)
    return a ? PLACES.filter((place) => b.spots[place].posted && !a.spots[place].posted).map((place) => ({ id: b.id, place })) : []
  })
}

/** What loading `from` would do to marks that are here. swapped: a newer one takes its place. linked: it gets its link. */
export function markNews(here: Post[], from: Post[]) {
  const byId = new Map(here.map((p) => [p.id, p]))
  const out: Record<'swapped' | 'linked', { id: string; place: PlaceId }[]> = { swapped: [], linked: [] }
  for (const b of from) {
    const a = byId.get(b.id)
    const next = a && joinBackup(a, b)
    for (const place of PLACES) {
      const [was, is] = [a?.spots[place].posted, next?.spots[place].posted]
      if (!was || !is) continue
      if (!once(was, is)) out.swapped.push({ id: b.id, place })
      else if (!was.link && is.link) out.linked.push({ id: b.id, place })
    }
  }
  return out
}

/** The posts that are newer here than in `from`, where an older text or mark of it goes beside the newer one. */
export function keptHere(here: Post[], from: Post[]): string[] {
  const byId = new Map(here.map((p) => [p.id, p]))
  return from.flatMap((b) => {
    const a = byId.get(b.id)
    return a && b.changed <= a.changed && (joinBackup(a, b).aside ?? []).length > (a.aside ?? []).length ? [b.id] : []
  })
}

/** Puts a backup together with what is here. Nothing is deleted. */
export function merge(here: Post[], from: Post[]): { posts: Post[]; added: number; updated: number; same: number } {
  const byId = new Map(here.map((p) => [p.id, p]))
  let added = 0
  let updated = 0
  for (const b of from) {
    const a = byId.get(b.id)
    if (!a) { byId.set(b.id, b); added++; continue }
    const both = joinBackup(a, b)
    if (JSON.stringify(both) !== JSON.stringify(a)) { byId.set(b.id, both); updated++ }
  }
  return { posts: [...byId.values()], added, updated, same: from.length - added - updated }
}
