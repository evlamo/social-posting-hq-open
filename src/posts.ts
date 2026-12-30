/** The rules of the tool. Everything here is a plain function: a post goes in, a new post or a refusal comes out. */
import { type Check, checkText, checkVideo, type Facts } from './checks.ts'
import { PLACE, type PlaceId, PLACES } from './limits.ts'
import { compose, type Exact, LONGEST_LINK, type Words } from './text.ts'

/** The exact text and file that a person said yes to. */
export type Seal = Exact & { at: string; print: string }
export type Spot = {
  on: boolean
  /** Text for this place only. Null means it uses the shared text. */
  own: Words | null
  approved: Seal | null
  /** Why the last approval went away, so the screen can say so. */
  cleared: 'text' | 'video' | null
  posted: (Seal & { link: string }) | null
}
/**
 * Something that two tabs, or this browser and a backup, had differently. The post can hold one of them, so the other is kept here until the person decides.
 * title, caption, tags: the other text. video: the name of the other file. posted: a mark that stayed, or a second link. back: the post was deleted in one tab only.
 */
export type Aside = { what: keyof Words | 'video' | 'posted' | 'back'; place: PlaceId | null; text: string }
export type Post = { id: string; made: string; changed: string; video: Facts; words: Words; spots: Record<PlaceId, Spot>; aside?: Aside[] }
export type Outcome = { ok: true; post: Post } | { ok: false; why: string }

const no = (why: string): Outcome => ({ ok: false, why })
const spot = (): Spot => ({ on: true, own: null, approved: null, cleared: null, posted: null })

export const newPost = (video: Facts, id: string, now: string): Post => ({
  id, made: now, changed: now, video, words: { title: '', caption: '', tags: '' }, spots: { instagram: spot(), youtube: spot(), tiktok: spot() },
})

export const wordsFor = (post: Post, place: PlaceId) => post.spots[place].own ?? post.words
export const exact = (post: Post, place: PlaceId) => compose(place, wordsFor(post, place))
const same = (a: Exact & { print: string }, b: Exact & { print: string }) => a.print === b.print && a.title === b.title && a.text === b.text

/** Takes away every approval that no longer matches the text and the file, and the word that a mark stayed once it is gone. Every change to a post passes through here. */
export function settle(post: Post): Post {
  const spots = { ...post.spots }
  for (const place of PLACES) {
    const s = spots[place]
    if (!s.approved || s.posted) continue
    const print = post.video.print
    if (same(s.approved, { ...exact(post, place), print })) continue
    spots[place] = { ...s, approved: null, cleared: s.approved.print === print ? 'text' : 'video' }
  }
  const { aside, ...rest } = post
  const left = aside?.filter((a) => a.what !== 'posted' || a.text || spots[a.place!].posted)
  return { ...rest, spots, ...(left?.length ? { aside: left } : {}) }
}

const touch = (post: Post, now: string): Post => settle({ ...post, changed: now })
const withSpot = (post: Post, place: PlaceId, change: Partial<Spot>): Post => ({ ...post, spots: { ...post.spots, [place]: { ...post.spots[place], ...change } } })

/** Changes the shared text, or one place's own text. A place that is posted keeps the text it was posted with. */
export function write(post: Post, place: PlaceId | null, change: Partial<Words>, now: string): Post {
  if (!place) return touch({ ...post, words: { ...post.words, ...change } }, now)
  if (post.spots[place].posted) return post
  return touch(withSpot(post, place, { own: { ...wordsFor(post, place), ...change } }), now)
}
export const shareText = (post: Post, place: PlaceId, now: string): Post => (post.spots[place].posted ? post : touch(withSpot(post, place, { own: null }), now))
export const turn = (post: Post, place: PlaceId, on: boolean, now: string): Post => (post.spots[place].posted ? post : touch(withSpot(post, place, { on }), now))
export const swapVideo = (post: Post, video: Facts, now: string): Post => touch({ ...post, video }, now)

const isAside = (a: Aside, b: Aside) => a.what === b.what && a.place === b.place && a.text === b.text
/** Done with something that was kept beside the post. */
export function dropAside(post: Post, a: Aside, now: string): Post {
  const { aside = [], ...rest } = post
  const left = aside.filter((b) => !isAside(a, b))
  return { ...rest, changed: now, ...(left.length ? { aside: left } : {}) }
}
/** Puts the kept text in its field. What was in the field is kept instead, so this can be turned back. */
export function swapAside(post: Post, a: Aside, now: string): Post {
  const { what, place, text } = a
  if (what === 'video' || what === 'posted' || what === 'back' || (place && post.spots[place].posted)) return post
  const old = (place ? wordsFor(post, place) : post.words)[what]
  const next = write(dropAside(post, a, now), place, { [what]: text }, now)
  return old.trim() ? { ...next, aside: [...(next.aside ?? []), { what, place, text: old }] } : next
}

/** Who else can change a post. Said the same way everywhere. */
export const OTHER = 'in another tab or by a backup'
export const MOVED = `The video of this post was changed ${OTHER}.`

/**
 * What another tab or a backup changed for this place since `seen` was drawn. A yes only counts for what the person saw.
 * A mark that was added meanwhile is left to the rules, which say it better.
 */
export function changedSince(seen: Post, post: Post, place: PlaceId): string | null {
  const [was, is] = [seen.spots[place].posted, post.spots[place].posted]
  if (was) return JSON.stringify(was) === JSON.stringify(is) ? null : `This ${PLACE[place].short} post was changed ${OTHER}. Look at it again first.`
  if (is) return null
  if (seen.video.print !== post.video.print) return `${MOVED} Look at it again first.`
  return same({ ...exact(seen, place), print: '' }, { ...exact(post, place), print: '' }) ? null : `The text of this post was changed ${OTHER}. Read it again first.`
}

/** What has to be fixed before this place can be approved. */
export const blockers = (post: Post, place: PlaceId): Check[] =>
  [...checkVideo(place, post.video), ...checkText(place, exact(post, place), wordsFor(post, place))].filter((c) => c.state === 'bad')

/** The same video and text, already posted to this place from another post. */
function twin(post: Post, place: PlaceId, all: Post[]) {
  const mine = { ...exact(post, place), print: post.video.print }
  return all.find((p) => p.id !== post.id && p.spots[place].posted && same(p.spots[place].posted, mine))
}
/** The same video, posted to this place before with any text. */
export const postedBefore = (post: Post, place: PlaceId, all: Post[]) =>
  all.find((p) => p.id !== post.id && p.spots[place].posted?.print === post.video.print)

export const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

export function approve(post: Post, place: PlaceId, all: Post[], fileHere: boolean, now: string): Outcome {
  const s = post.spots[place]
  const name = PLACE[place].short
  if (s.posted) return no(`This is already posted to ${name}.`)
  if (!s.on) return no(`${name} is turned off for this post.`)
  if (!fileHere) return no('Choose the video again first, so you approve the file you can see.')
  const first = blockers(post, place)[0]
  if (first) return no(`${first.about}: ${first.says}`)
  const before = twin(post, place, all)?.spots[place].posted
  if (before) return no(`You already posted this exact video and text to ${name} on ${day(before.at)}.`)
  return { ok: true, post: { ...withSpot(post, place, { approved: { ...exact(post, place), print: post.video.print, at: now }, cleared: null }), changed: now } }
}

export const unapprove = (post: Post, place: PlaceId, now: string): Post =>
  post.spots[place].posted ? post : { ...withSpot(post, place, { approved: null, cleared: null }), changed: now }

/** Checks a pasted link. It has to be a page on the place's own site, not its front page. */
export function readLink(place: PlaceId, raw: string): { link: string } | { why: string } {
  const text = raw.trim()
  if (!text) return { link: '' }
  const { hosts, name, example } = PLACE[place]
  const why = `That is not a link to a post on ${name}. It should look like ${example}`
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`)
    const fits = hosts.some((h) => url.hostname === h || url.hostname.endsWith(`.${h}`))
    if (!fits || url.pathname.length < 2 || url.username || /^\/(upload|tiktokstudio)\b/.test(url.pathname) || url.hostname.startsWith('studio.')) return { why }
    url.protocol = 'https:'
    // Measured after tidying, because that can make a link longer, and it has to be readable again.
    return url.href.length > LONGEST_LINK ? { why: 'That link is too long to keep here.' } : { link: url.href }
  } catch { return { why } }
}

function linkTaken(post: Post, place: PlaceId, link: string, all: Post[]) {
  return link !== '' && all.some((p) => PLACES.some((q) => (p.id !== post.id || q !== place) && p.spots[q].posted?.link === link))
}

export function markPosted(post: Post, place: PlaceId, rawLink: string, all: Post[], now: string): Outcome {
  const settled = settle(post)
  const s = settled.spots[place]
  const name = PLACE[place].short
  if (s.posted) return no(`This is already marked as posted to ${name}. It was not marked again.`)
  if (!s.on) return no(`${name} is turned off for this post.`)
  if (!s.approved) return no(`Approve the ${name} post first.`)
  const before = twin(settled, place, all)?.spots[place].posted
  if (before) return no(`You already posted this exact video and text to ${name} on ${day(before.at)}. It was not marked again.`)
  const read = readLink(place, rawLink)
  if ('why' in read) return no(read.why)
  if (linkTaken(settled, place, read.link, all)) return no('That link already belongs to another post in your list.')
  return { ok: true, post: { ...withSpot(settled, place, { posted: { ...s.approved, at: now, link: read.link } }), changed: now } }
}

/** For a post that had no link yet, such as one scheduled on the site itself. */
export function addLink(post: Post, place: PlaceId, rawLink: string, all: Post[], now: string): Outcome {
  const { posted } = post.spots[place]
  if (!posted) return no(`Mark the ${PLACE[place].short} post as posted first.`)
  const read = readLink(place, rawLink)
  if ('why' in read) return no(read.why)
  if (!read.link) return no('Paste the link first.')
  if (linkTaken(post, place, read.link, all)) return no('That link already belongs to another post in your list.')
  return { ok: true, post: { ...withSpot(post, place, { posted: { ...posted, link: read.link } }), changed: now } }
}

/** Takes back a mark made by mistake. The approval stays only if the text and file are still the same. */
export const unpost = (post: Post, place: PlaceId, now: string): Post => touch(withSpot(post, place, { posted: null }), now)

/** part: posted to some places and not to others yet. */
export type Status = 'draft' | 'approved' | 'part' | 'posted'
export const placesOn = (post: Post) => PLACES.filter((p) => post.spots[p].on || post.spots[p].posted)
export function statusOf(post: Post): Status {
  const on = placesOn(post).map((p) => post.spots[p])
  if (on.some((s) => s.posted)) return on.every((s) => s.posted) ? 'posted' : 'part'
  return on.length && on.every((s) => s.approved) ? 'approved' : 'draft'
}
export const nameOf = (post: Post) => {
  const own = PLACES.map((p) => post.spots[p].own).filter((o) => o !== null)
  for (const w of [post.words, ...own]) {
    const line = w.title.trim() || w.caption.trim().split('\n')[0]
    if (line) return line
  }
  return post.video.name
}
