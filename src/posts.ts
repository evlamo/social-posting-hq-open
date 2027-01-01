/** The rules of the tool. Everything here is a plain function: a post goes in, a new post or a refusal comes out. */
import { type Check, checkText, checkVideo, type Facts } from './checks.ts'
import { PLACE, type PlaceId, PLACES } from './limits.ts'
import { compose, type Exact, LONGEST_LINK, type Words } from './text.ts'

/** The exact text and file that a person said yes to. */
export type Seal = Exact & { at: string; print: string }
/** What went out. `file` is the name of the video and `name` is what the post was called then. Marks made before version 1.2.0 have neither. */
export type Mark = Seal & { link: string; file?: string; name?: string }
export type Spot = {
  on: boolean
  /** Text for this place only. Null means it uses the shared text. */
  own: Words | null
  /** New approvals never use the old rule that could append a hashtag twice. */
  approved: (Seal & { single?: true }) | null
  /** Why the last approval went away, so the screen can say so. */
  cleared: 'text' | 'video' | null
  posted: Mark | null
}
/**
 * Something that two tabs, or this browser and a backup, had differently. The post can hold one of them, so the other is kept here until the person decides.
 * title, caption, tags: the other text. video: the name of the other file. posted: a mark that stayed, a second link, or with `mark` another mark as it was. back: the post was deleted in one tab only.
 */
export type Aside = { what: keyof Words | 'video' | 'posted' | 'back'; place: PlaceId | null; text: string; mark?: Mark }
export type Post = { id: string; made: string; changed: string; video: Facts; words: Words; spots: Record<PlaceId, Spot>; aside?: Aside[] }
export type Outcome = { ok: true; post: Post } | { ok: false; why: string; field?: 'link' }

const no = (why: string): Outcome => ({ ok: false, why })
const spot = (): Spot => ({ on: true, own: null, approved: null, cleared: null, posted: null })

export const newPost = (video: Facts, id: string, now: string): Post => ({
  id, made: now, changed: now, video, words: { title: '', caption: '', tags: '' }, spots: { instagram: spot(), youtube: spot(), tiktok: spot() },
})

export const wordsFor = (post: Post, place: PlaceId) => post.spots[place].own ?? post.words
export const same = (a: Exact & { print: string }, b: Exact & { print: string }) => a.print === b.print && a.title === b.title && a.text === b.text

/** Only an older approval can ask for a second copy of a hashtag. Never infer this from an edit. */
export function oldTags(post: Post, place: PlaceId) {
  const { approved } = post.spots[place]
  return !!approved && !approved.single && approved.text !== compose(place, wordsFor(post, place)).text
}
export const exact = (post: Post, place: PlaceId) => compose(place, wordsFor(post, place), oldTags(post, place))

/** When editing or joining, compare old approvals to the fields they came from as well. */
export function settle(post: Post, ...sources: Post[]): Post {
  const spots = { ...post.spots }
  for (const place of PLACES) {
    const s = spots[place]
    if (!s.approved) continue
    const print = post.video.print
    const source = sources.find((p) => p.spots[place].approved === s.approved)
    const edited = source && JSON.stringify(wordsFor(source, place)) !== JSON.stringify(wordsFor(post, place))
    // Keep the mark intact, but do not let undo bring an edited approval back.
    if (s.posted && !edited) continue
    if (!(edited && oldTags(post, place)) && same(s.approved, { ...exact(post, place), print })) continue
    spots[place] = { ...s, approved: null, cleared: s.approved.print === print ? 'text' : 'video' }
  }
  const { aside, ...rest } = post
  const left = aside?.filter((a) => a.what !== 'posted' || a.text || a.mark || spots[a.place!].posted)
  return { ...rest, spots, ...(left?.length ? { aside: left } : {}) }
}

const touch = (post: Post, now: string, source = post): Post => settle({ ...post, changed: now }, source)
const withSpot = (post: Post, place: PlaceId, change: Partial<Spot>): Post => ({ ...post, spots: { ...post.spots, [place]: { ...post.spots[place], ...change } } })

/** Changes the shared text, or one place's own text. A place that is posted keeps the text it was posted with. */
export function write(post: Post, place: PlaceId | null, change: Partial<Words>, now: string): Post {
  if (!place) return touch({ ...post, words: { ...post.words, ...change } }, now, post)
  if (post.spots[place].posted) return post
  return touch(withSpot(post, place, { own: { ...wordsFor(post, place), ...change } }), now, post)
}
export const shareText = (post: Post, place: PlaceId, now: string): Post => (post.spots[place].posted ? post : touch(withSpot(post, place, { own: null }), now, post))
export const turn = (post: Post, place: PlaceId, on: boolean, now: string): Post => (post.spots[place].posted ? post : touch(withSpot(post, place, { on }), now))
export const isOut = (post: Post) => PLACES.some((p) => post.spots[p].posted)
/** A post that went out keeps its video, or its mark would stand next to a video that was never posted. */
export const swapVideo = (post: Post, video: Facts, now: string): Post => (isOut(post) && video.print !== post.video.print ? post : touch({ ...post, video }, now))

const hasWords = (post: Post) => [post.words, ...PLACES.map((p) => post.spots[p].own)].some((w) => w && Object.values(w).some((t) => t.trim()))
/** The newest post made before this one that has words. Only while nothing is written here yet, so nothing can be lost. */
export const lastWords = (post: Post, all: Post[]) =>
  hasWords(post) || isOut(post) ? undefined : all.filter((p) => p.id !== post.id && p.made < post.made && hasWords(p)).toSorted((a, b) => (a.made < b.made ? 1 : -1))[0]
/** Takes the words and places of another post. Its video, approvals and marks stay with it. */
export const startFrom = (post: Post, last: Post, now: string): Post =>
  touch({ ...post, words: last.words, spots: Object.fromEntries(PLACES.map((p) => [p, { ...post.spots[p], on: last.spots[p].on, own: last.spots[p].own }])) as Post['spots'] }, now)

/** One name for each thing beside a post. Two marks can have the same day and link, so all that a mark says is in it. */
export const asideKey = ({ what, place, text, mark }: Aside) => JSON.stringify([what, place, text, mark ? JSON.stringify(mark, Object.keys(mark).toSorted()) : null])
/** Done with something that was kept beside the post. */
export function dropAside(post: Post, a: Aside, now: string): Post {
  const { aside = [], ...rest } = post
  const left = aside.filter((b) => asideKey(a) !== asideKey(b))
  return { ...rest, changed: now, ...(left.length ? { aside: left } : {}) }
}
/** Puts the kept text in its field. What was in the field is kept instead, so this can be turned back. */
export function swapAside(post: Post, a: Aside, now: string): Post {
  const { what, place, text } = a
  if (what === 'video' || what === 'posted' || what === 'back' || (place && post.spots[place].posted)) return post
  const old = (place ? wordsFor(post, place) : post.words)[what]
  const next = write(dropAside(post, a, now), place, { [what]: text }, now)
  const previous = { what, place, text: old }
  if (!old.trim() || old === text || next.aside?.some((b) => asideKey(b) === asideKey(previous))) return next
  return { ...next, aside: [...(next.aside ?? []), previous] }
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
export function twin(post: Post, place: PlaceId, all: Post[]) {
  const mine = { ...exact(post, place), print: post.video.print }
  return all.find((p) => p.id !== post.id && p.spots[place].posted && same(p.spots[place].posted, mine))
}
/** The same video, posted to this place before with any text. */
export const postedBefore = (post: Post, place: PlaceId, all: Post[]) =>
  all.find((p) => p.id !== post.id && p.spots[place].posted?.print === post.video.print)

/** A chosen day has no time zone. Older marks and the moment of a click use this device's calendar. */
export const calendarDay = (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s)
export const dateOf = (iso: string) => calendarDay(iso) ? iso : new Date(iso).toLocaleDateString('en-CA')
export const day = (iso: string, year = true) => new Date(iso).toLocaleDateString('en-US', {
  month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}), ...(calendarDay(iso) ? { timeZone: 'UTC' } : {}),
})

export const repeat = (place: PlaceId, mark: Mark) => `This exact video and text are already marked as posted to ${PLACE[place].short} on ${day(mark.at)}.`

export function approve(post: Post, place: PlaceId, all: Post[], fileHere: boolean, now: string): Outcome {
  const s = post.spots[place]
  const name = PLACE[place].short
  if (s.posted) return no(`This is already marked as posted to ${name}.`)
  if (!s.on) return no(`${name} is turned off for this post.`)
  if (!fileHere) return no('Choose the video again first, so you approve the file you can see.')
  const first = blockers(post, place)[0]
  if (first) return no(`${first.about}: ${first.says}`)
  const before = twin(post, place, all)?.spots[place].posted
  if (before) return no(repeat(place, before))
  return { ok: true, post: { ...withSpot(post, place, { approved: { ...exact(post, place), print: post.video.print, at: now, single: true }, cleared: null }), changed: now } }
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

/** What a link points at. One video has many addresses, so its id is compared and not the whole link. Letters count as typed: aB and ab are two videos. */
function target(link: string): string {
  const { hostname, pathname, searchParams, search } = new URL(link)
  const host = hostname.replace(/^(www|m)\./, '')
  const id = host === 'youtu.be' ? /^\/([\w-]+)/.exec(pathname)?.[1]
    : host === 'youtube.com' ? /^\/(?:shorts|live|embed)\/([\w-]+)/.exec(pathname)?.[1] ?? (pathname === '/watch' ? searchParams.get('v') : null)
    : host === 'instagram.com' ? /^(?:\/[^/]+)?\/(?:p|reels?|tv)\/([\w-]+)/.exec(pathname)?.[1]
    : /\/(?:video|photo)\/(\d+)/.exec(pathname)?.[1]
  if (id) return `${host === 'youtu.be' ? 'youtube.com' : host} ${id}`
  // The short links of TikTok have their id in the path. What comes after the question mark says who shared it.
  return `${host}${pathname.replace(/\/$/, '')}${host.endsWith('tiktok.com') ? '' : search}`
}
const PERSON: Record<PlaceId, RegExp> = { instagram: /^\/[^/]+(\/(reels|tagged))?\/?$/, youtube: /^\/(@|(channel|c|user)\/)/, tiktok: /^\/@[^/]+\/?$/ }

/** A link for a mark, or why it cannot be one. A link that was saved earlier does not pass here, so old lists still open. */
function newLink(post: Post, place: PlaceId, raw: string, all: Post[]): { link: string } | { why: string } {
  const read = readLink(place, raw)
  if ('why' in read || !read.link) return read
  if (PERSON[place].test(new URL(read.link).pathname)) return { why: `That link goes to a profile or channel, not to one post. It should look like ${PLACE[place].example}` }
  const mine = target(read.link)
  const taken = all.some((p) => PLACES.some((q) => { const link = p.spots[q].posted?.link; return (p.id !== post.id || q !== place) && link && target(link) === mine }))
  return taken ? { why: 'That link already belongs to another post in your list.' } : read
}

export function markPosted(post: Post, place: PlaceId, rawLink: string, all: Post[], now: string): Outcome {
  const settled = settle(post)
  const s = settled.spots[place]
  const name = PLACE[place].short
  if (s.posted) return no(`This is already marked as posted to ${name}. It was not marked again.`)
  if (!s.on) return no(`${name} is turned off for this post.`)
  if (!s.approved) return no(`Approve the ${name} post first.`)
  const before = twin(settled, place, all)?.spots[place].posted
  if (before) return no(`${repeat(place, before)} It was not marked again.`)
  const read = newLink(settled, place, rawLink, all)
  if ('why' in read) return { ok: false, field: 'link', why: read.why }
  const words = exact(settled, place)
  return { ok: true, post: { ...withSpot(settled, place, { posted: { ...words, print: s.approved.print, at: now, link: read.link, file: settled.video.name, name: shortName(settled) } }), changed: now } }
}

/** For a post that had no link yet, such as one scheduled on the site itself. */
export function addLink(post: Post, place: PlaceId, rawLink: string, all: Post[], now: string): Outcome {
  const { posted } = post.spots[place]
  if (!posted) return no(`Mark the ${PLACE[place].short} post as posted first.`)
  const read = newLink(post, place, rawLink, all)
  if ('why' in read || !read.link) return { ok: false, field: 'link', why: 'why' in read ? read.why : 'Paste the link first.' }
  return { ok: true, post: { ...withSpot(post, place, { posted: { ...posted, link: read.link } }), changed: now } }
}

/** Puts the day of a mark right. A mark gets the day it was made on, and that is not always the day the video went out. */
export function setDay(post: Post, place: PlaceId, to: string, now: string): Outcome {
  const { posted } = post.spots[place]
  if (!posted) return no(`Mark the ${PLACE[place].short} post as posted first.`)
  if (!calendarDay(to) || to < '2000-01-01') return no('Choose a day first.')
  if (to > dateOf(now)) return no('That day has not come yet.')
  if (to === posted.at) return { ok: true, post }
  return { ok: true, post: { ...withSpot(post, place, { posted: { ...posted, at: to } }), changed: now } }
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
const start = (s: string, most: number) => [...s].slice(0, most).join('')
/** Kept with a mark. A first line can be a whole caption, so only its start is. */
const shortName = (post: Post) => start(nameOf(post), 200)

/**
 * What went out, where the post says something else by now: another title, or another video. Empty when nothing differs.
 * Older marks do not have the file name. That is said, and never guessed from the video the post has today.
 */
export function wentAs(post: Post, place: PlaceId): string {
  const mark = post.spots[place].posted
  if (!mark) return ''
  const today = shortName(post)
  const called = mark.name === undefined ? mark.title.trim() || mark.text.trim().split('\n')[0]! : mark.name === mark.file && !mark.title && !mark.text ? '' : mark.name
  const differs = mark.name === undefined ? called !== today && !same(mark, { ...exact(post, place), print: mark.print }) : mark.name !== today
  const short = start(called, 60)
  const as = !differs ? '' : called ? ` as “${short}${short === called ? '' : '…'}”` : today === post.video.name ? '' : ' without text'
  return as + (mark.print === post.video.print ? '' : mark.file === undefined ? ' with another video (its file name was not kept)' : ` with ${mark.file}`)
}

/** One line about a post for the list: its file, when it was made here, and what went out where on which day. */
export function about(post: Post, now: string): string {
  const out = PLACES.flatMap((p) => { const { posted } = post.spots[p]; return posted ? [{ p, at: posted.at }] : [] })
  const year = [post.made, ...out.map((o) => o.at)].some((at) => dateOf(at).slice(0, 4) !== dateOf(now).slice(0, 4))
  return [
    nameOf(post) === post.video.name ? '' : post.video.name,
    `made ${day(post.made, year)}`,
    ...out.map(({ p, at }, i) => `${i ? '' : 'marked as posted to '}${PLACE[p].short} ${day(at, year)}${wentAs(post, p)}`),
  ].filter(Boolean).join(', ')
}
