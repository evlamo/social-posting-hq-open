/** Puts two versions of one post together, field by field. What cannot be in the post twice is kept beside it, and the page says so. */
import { PLACES, type PlaceId } from './limits.ts'
import { type Aside, calendarDay, dateOf, type Mark, newPost, type Post, same, settle, type Spot, wordsFor } from './posts.ts'
import type { Words } from './text.ts'

const FIELDS = ['title', 'caption', 'tags'] as const
const eq = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const has = (all: Aside[] | undefined, a: Aside) => (all ?? []).some((b) => eq(a, b))
/** Two marks for the same video and text. `use` counts, and what it does not have comes from the other. */
const full = (use: Mark, other: Mark): Mark => {
  const [file, name] = [use.file ?? other.file, use.name ?? other.name]
  return { ...use, link: use.link || other.link, ...(file === undefined ? {} : { file }), ...(name === undefined ? {} : { name }) }
}
/** Whether two marks tell of one posting. On another day, or with a link of its own, it went out twice. */
export const once = (a: Mark, b: Mark) => same(a, b) && dateOf(a.at) === dateOf(b.at) && (!a.link || !b.link || a.link === b.link)
/** Earlier versions used local noon for a correction. Keep recognizing those when joining edits. */
const putRight = (at: string) => calendarDay(at) || new Date(`${dateOf(at)}T12:00:00`).getTime() === new Date(at).getTime()
/** A mark that does not count, kept beside the post as it was. */
const beside = (place: PlaceId, mark: Mark): Aside => ({ what: 'posted', place, text: mark.link, mark })
const withAside = (post: Post, all: Aside[]): Post => {
  const { aside: _, ...rest } = post
  return all.length ? { ...rest, aside: all } : rest
}

/** A post that was deleted in one tab and changed in another. It stays, and says why. */
export function back(post: Post): Post {
  const a: Aside = { what: 'back', place: null, text: '' }
  return has(post.aside, a) ? post : withAside(post, [...(post.aside ?? []), a])
}

/** Every text and link in a post, with the field it is in. Only YouTube shows a title, so the copy in another place's text is nothing anybody typed. */
const texts = (post: Post): Aside[] => [
  ...FIELDS.map((what) => ({ what, place: null, text: post.words[what] })),
  ...PLACES.flatMap((place) => {
    const { own, posted } = post.spots[place]
    const mine = own ? FIELDS.filter((what) => what !== 'title' || place === 'youtube').map((what) => ({ what, place, text: own[what] })) : []
    return [...mine, { what: 'posted' as const, place, text: posted?.link ?? '' }]
  }),
].filter((a) => a.text.trim() !== '')
const kind = (a: Aside) => (a.what === 'posted' || a.what === 'video' ? a.what : 'text')
const within = (all: Aside[], a: Aside) => all.some((b) => kind(b) === kind(a) && b.text.trim() === a.text.trim())
/** What a field of the post says. A place without text of its own says the shared text. */
function says(post: Post, { what, place }: Aside): string {
  if (what === 'posted') return (place && post.spots[place].posted?.link) ?? ''
  if (what === 'video' || what === 'back') return ''
  return (place ? wordsFor(post, place) : post.words)[what]
}
const shows = (post: Post, a: Aside) => says(post, a).trim() === a.text.trim()

/**
 * `was` is the saved post as this tab last read it, `mine` is what this tab made of it, `there` is what is saved now.
 * Only what this tab changed goes onto the saved post. Where both changed the same thing, this tab's is used and the other is kept beside it.
 */
export function join(before: Post | undefined, mine: Post, there: Post): Post {
  if (eq(mine, before) || eq(mine, there)) return there
  if (eq(there, before)) return mine
  const was = before ?? newPost({ ...there.video, print: '' }, there.id, there.made)
  /** This tab's, if it changed it. Otherwise what is saved now. */
  const pick = <T>(b: T, m: T, t: T): T => (eq(m, b) ? t : m)
  const words = (b: Words, m: Words, t: Words): Words => ({ title: pick(b.title, m.title, t.title), caption: pick(b.caption, m.caption, t.caption), tags: pick(b.tags, m.tags, t.tags) })

  const aside = (there.aside ?? []).filter((a) => !has(was.aside, a) || has(mine.aside, a))
  for (const a of mine.aside ?? []) if (!has(aside, a) && !has(was.aside, a)) aside.push(a)
  const keep = (a: Aside) => { if (!has(aside, a)) aside.push(a) }

  const spotOf = (place: PlaceId): Spot => {
    const [b, m, t] = [was.spots[place], mine.spots[place], there.spots[place]]
    let posted = pick(b.posted, m.posted, t.posted)
    // Both changed the mark. It is never lost: posting twice is worse than a mark too many.
    if (!eq(m.posted, b.posted) && !eq(t.posted, b.posted) && !eq(m.posted, t.posted)) {
      if (m.posted && t.posted) {
        // One put the day right and the other added the link. Both count.
        const at = b.posted?.at
        const [x, y] = [m.posted.at, t.posted.at]
        if (b.posted && same(m.posted, t.posted) && (x === at || y === at) && (x === y || putRight(x === at ? y : x))) posted = { ...full(m.posted, t.posted), at: pick(b.posted.at, m.posted.at, t.posted.at), link: pick(b.posted.link, m.posted.link, t.posted.link) }
        else {
          const [use, other] = mine.changed < there.changed ? [t.posted, m.posted] : [m.posted, t.posted]
          posted = once(use, other) ? full(use, other) : use
          if (!once(use, other)) keep(beside(place, other))
        }
      }
      else {
        posted = m.posted ?? t.posted
        keep({ what: 'posted', place, text: posted!.link })
      }
    }
    if (posted) return { ...(eq(posted, t.posted) ? t : m), posted }
    // Text that was only now made separate starts from the shared text, so there the newest shared text counts.
    const own = eq(m.own, b.own) ? t.own : !m.own || (b.own && !t.own) ? m.own : words(wordsFor(was, place), m.own, wordsFor(there, place))
    const seal = !eq(m.approved, b.approved) ? m : !eq(t.approved, b.approved) || m.cleared === b.cleared ? t : m
    return { on: pick(b.on, m.on, t.on), own, approved: seal.approved, cleared: seal.cleared, posted: null }
  }
  const next: Post = {
    id: there.id, made: there.made, changed: mine.changed > there.changed ? mine.changed : there.changed,
    video: pick(was.video, mine.video, there.video), words: words(was.words, mine.words, there.words),
    spots: { instagram: spotOf('instagram'), youtube: spotOf('youtube'), tiktok: spotOf('tiktok') },
  }

  // One tab marked it and the other chose another video meanwhile. The mark stays with the video that went out.
  const sent = [there, mine].find((p) => PLACES.some((q) => next.spots[q].posted?.print === p.video.print))
  if (sent && next.video.print !== sent.video.print) {
    keep({ what: 'video', place: null, text: next.video.name })
    next.video = sent.video
  }

  /** `old` is what the other tab had in that field before. While somebody types there, only their newest text is kept. */
  const replaces = (a: Aside, old: string) => {
    const i = aside.findIndex((b) => eq(b, { ...a, text: old }) && !has(there.aside, b))
    if (i >= 0) aside.splice(i, 1)
    keep(a)
  }
  const { print } = there.video
  if (print !== was.video.print && print !== next.video.print) replaces({ what: 'video', place: null, text: there.video.name }, was.video.name)

  // No text goes away unless the tab that changed its field had read it there, and has it nowhere else. Everything else is in the post now, or beside it.
  const gone = (a: Aside) => !shows(next, a) && !within(aside, a)
  const nowhere = (a: Aside) => !within(texts(next), a)
  const old = texts(was)
  for (const a of texts(there)) if (gone(a) && (!shows(was, a) || (nowhere(a) && (!has(old, a) || within(texts(mine), a))))) replaces(a, says(was, a))
  for (const a of texts(mine)) if (gone(a) && (!shows(was, a) || (nowhere(a) && within(texts(there), a)))) keep(a)
  return settle(withAside(next, aside), mine, there)
}

/** The same post from a backup. Nobody can say what was changed where, so the one changed last is used. A text that only the other one has is kept beside it. */
export function joinBackup(here: Post, from: Post): Post {
  const newer = from.changed > here.changed
  const [use, other] = newer ? [from, here] : [here, from]
  const spots = { ...use.spots }
  const marks: Aside[] = []
  for (const place of PLACES) {
    const [a, b] = [use.spots[place].posted, other.spots[place].posted]
    // A mark that only one of them has stays, so an old backup can never lead to posting something twice. Of two, the one of the version changed last counts.
    const posted = a && b && once(a, b) ? full(a, b) : (a ?? b)
    if (a && b && !once(a, b)) marks.push(beside(place, b))
    if (posted) spots[place] = { ...use.spots[place], posted }
  }
  const next = { ...use, spots }
  const aside = [...(use.aside ?? [])]
  // What waits beside an older backup was answered here since, or it is still here. A mark is shown once more rather than lost, unless it is the one that counts.
  for (const a of [...(other.aside ?? []), ...marks]) if ((newer || a.mark) && !has(aside, a) && !(a.mark && eq(a.mark, next.spots[a.place!].posted))) aside.push(a)
  for (const a of texts(other)) if (!shows(next, a) && !within(aside, a)) aside.push(a)
  // The video of an older backup is not in the file, so there would be nothing to go back to.
  const video: Aside = { what: 'video', place: null, text: here.video.name }
  if (newer && here.video.print !== from.video.print && !has(aside, video)) aside.push(video)
  return withAside(next, aside)
}
