import { describe, expect, test } from 'vitest'
import { keptHere, merge, sift } from '../../src/backup.ts'
import type { PlaceId } from '../../src/limits.ts'
import {
  addLink, type Aside, approve, changedSince, exact, markPosted, newPost, type Outcome, type Post, shareText, swapVideo, turn, unapprove, unpost, wordsFor, write,
} from '../../src/posts.ts'
import { KEY, Store } from '../../src/storage.ts'
import { approved, B, facts, must, posted, ready, T1, T2, T3 } from './make.ts'

/** Two tabs, one saved list. A tab only ever changes what was changed in it, and no text goes away without a word. */
class Box {
  data = new Map<string, string>()
  /** Room for everything together, the way a browser counts it. */
  room = Infinity
  broken = false
  getItem(k: string) { return this.data.get(k) ?? null }
  setItem(k: string, v: string) {
    if (this.broken) throw new DOMException('no', 'UnknownError')
    let used = k.length + v.length
    for (const [key, value] of this.data) if (key !== k) used += key.length + value.length
    if (used > this.room) throw new DOMException('full', 'QuotaExceededError')
    this.data.set(k, v)
  }
  removeItem(k: string) { this.data.delete(k) }
}
const inBox = (box: Box) => sift(box.data.get(KEY) ?? '{"app":"social-posting-hq","version":1,"posts":[]}').posts
const others = (post: Post | undefined): Aside[] => post?.aside ?? []

/** Two tabs that both show `post`, neither of which has heard of the other since. */
function tabs(post = ready()) {
  const box = new Box()
  const a = new Store(() => box)
  a.change(() => [post, ready('two')])
  const b = new Store(() => box)
  const one = () => inBox(box).find((p) => p.id === 'one')!
  /** What one tab did while storage was full. */
  const full = (s: Store, fn: (p: Post) => Post) => { box.room = 10; expect(s.edit('one', fn)).toBe(false); box.room = Infinity }
  return { box, a, b, one, full }
}
const say = (change: Parameters<typeof write>[2], place: PlaceId | null = null, at = T3) => (p: Post) => write(p, place, change, at)

describe('a tab saves only what was changed in it', () => {
  test('the checker\'s steps: a caption that got saved is not wiped by a title typed in the other tab', () => {
    const { a, b, one, full } = tabs(newPost(facts(), 'one', T1))
    full(a, say({ caption: 'Caption of tab 1' }))
    full(b, say({ title: 'Title of tab 2' }, null, '2026-12-04T10:00:00.000Z'))
    a.change((p) => p.filter((x) => x.id !== 'two'))
    expect(one().words.caption).toBe('Caption of tab 1')
    b.refresh()
    b.edit('one', say({ tags: 'later' }, null, '2026-12-05T10:00:00.000Z'))
    expect(one().words).toEqual({ title: 'Title of tab 2', caption: 'Caption of tab 1', tags: 'later' })
    expect(others(one())).toEqual([])
  })
  test('words that could not be saved are not replaced by a small change saved in the other tab', () => {
    const { a, b, full } = tabs()
    full(a, say({ caption: 'Not saved yet' }))
    b.edit('one', say({ title: 'Small change' }, null, '2026-12-04T10:00:00.000Z'))
    a.refresh()
    expect(a.get().posts[0]?.words).toMatchObject({ title: 'Small change', caption: 'Not saved yet' })
    expect(a.get().trouble).toBe('full')
  })
  test('with room, and a tab that has not heard of the change yet', () => {
    const { a, b, one } = tabs()
    a.edit('one', say({ caption: 'From tab 1' }))
    b.edit('one', say({ title: 'From tab 2' }))
    expect(one().words).toMatchObject({ title: 'From tab 2', caption: 'From tab 1' })
    expect(others(one())).toEqual([])
  })
  test.each<[string, (p: Post) => Post, (p: Post) => unknown, unknown]>([
    ['the title', say({ title: 'New' }), (p) => p.words.title, 'New'],
    ['the hashtags', say({ tags: 'new' }), (p) => p.words.tags, 'new'],
    ['the text of one place', say({ caption: 'Only here' }, 'tiktok'), (p) => p.spots.tiktok.own?.caption, 'Only here'],
    ['a place turned off', (p) => turn(p, 'youtube', false, T3), (p) => p.spots.youtube.on, false],
    ['the video', (p) => swapVideo(p, facts({ print: B, name: 'b.mp4' }), T3), (p) => p.video.name, 'b.mp4'],
    ['an approval', (p) => must(approve(p, 'tiktok', [], true, T3)), (p) => p.spots.tiktok.approved?.at, T3],
    ['a mark', (p) => must(markPosted(p, 'youtube', '', [], T3)), (p) => p.spots.youtube.posted?.at, T3],
  ])('%s survives a change of something else, saved or not', (_, change, look, want) => {
    const start = approved('youtube')
    // Something no other place reads, so that no approval has to go.
    const other = say({ caption: 'Another place' }, 'instagram', '2026-12-05T10:00:00.000Z')
    for (const way of ['here first', 'there first', 'not saved here'] as const) {
      const { a, b, one, full } = tabs(start)
      if (way === 'not saved here') { full(b, change); a.edit('one', other); b.edit('one', (p) => p) } else {
        a.edit('one', way === 'here first' ? change : other)
        b.edit('one', way === 'here first' ? other : change)
      }
      expect(look(one()), way).toEqual(want)
      expect(one().spots.instagram.own?.caption, way).toBe('Another place')
      expect(others(one()), way).toEqual([])
    }
  })
  test('text made separate for one place takes the newest shared words', () => {
    const { a, b, one } = tabs()
    a.edit('one', say({ caption: 'Newest' }))
    b.edit('one', say({ tags: 'mine' }, 'instagram'))
    expect(one().spots.instagram.own).toMatchObject({ caption: 'Newest', tags: 'mine' })
  })
  test('an approval in one tab and new words in the other: the approval goes, and it is said', () => {
    const { a, b, one } = tabs()
    a.edit('one', (p) => must(approve(p, 'instagram', [], true, T2)))
    b.edit('one', say({ caption: 'New words' }))
    expect(one().spots.instagram).toMatchObject({ approved: null, cleared: 'text' })
  })
  test('an approval taken back stays taken back', () => {
    const { a, b, one, full } = tabs(approved('instagram'))
    full(b, (p) => unapprove(p, 'instagram', T3))
    a.edit('one', say({ title: 'Other' }))
    b.edit('one', (p) => p)
    expect(one().spots.instagram.approved).toBeNull()
    expect(one().words.title).toBe('Other')
  })
})

describe('both tabs changed the same thing', () => {
  test.each<[string, PlaceId | null, 'title' | 'caption' | 'tags']>([['caption', null, 'caption'], ['title', null, 'title'], ['hashtags', null, 'tags'], ['caption of one place', 'instagram', 'caption'], ['title of one place', 'youtube', 'title']])(
    'the %s: the last words are in the field, and the others are kept beside it', (_, place, what) => {
      const { a, b, one } = tabs()
      a.edit('one', say({ [what]: 'from 1' }, place))
      b.edit('one', say({ [what]: 'from 2' }, place))
      expect((place ? one().spots[place].own! : one().words)[what]).toBe('from 2')
      expect(others(one())).toEqual([{ what, place, text: 'from 1' }])
      a.refresh()
      expect(others(a.get().posts[0])).toEqual([{ what, place, text: 'from 1' }])
    })
  test('while storage is full too, and it is said once', () => {
    const { a, b, one, full } = tabs()
    full(b, say({ caption: 'from 2' }))
    a.edit('one', say({ caption: 'from 1' }))
    b.refresh(); b.refresh()
    expect(b.get().posts[0]).toMatchObject({ words: { caption: 'from 2' }, aside: [{ what: 'caption', place: null, text: 'from 1' }] })
    b.edit('one', say({ caption: 'from 2, more' }))
    expect(one()).toMatchObject({ words: { caption: 'from 2, more' }, aside: [{ text: 'from 1' }] })
    expect(others(one())).toHaveLength(1)
  })
  test('the same words, or none in the other tab, need no message', () => {
    for (const theirs of ['Same', ' Same\n', '']) {
      const { a, b, one } = tabs()
      a.edit('one', say({ caption: theirs }))
      b.edit('one', say({ caption: 'Same' }))
      expect(one().words.caption).toBe('Same')
      expect(others(one())).toEqual([])
    }
  })
  test('two different videos are named', () => {
    const { a, b, one } = tabs()
    a.edit('one', (p) => swapVideo(p, facts({ print: B, name: 'b.mp4' }), T3))
    b.edit('one', (p) => swapVideo(p, facts({ print: 'c'.repeat(64), name: 'c.mp4' }), T3))
    expect(one().video.name).toBe('c.mp4')
    expect(others(one())).toEqual([{ what: 'video', place: null, text: 'b.mp4' }])
  })
  test('text of its own, thrown away here and changed there', () => {
    const { a, b, one } = tabs(write(ready(), 'instagram', { caption: 'Own' }, T1))
    a.edit('one', say({ caption: 'Own, better' }, 'instagram'))
    b.edit('one', (p) => shareText(p, 'instagram', T3))
    expect(one().spots.instagram.own).toBeNull()
    expect(others(one())).toEqual([{ what: 'caption', place: 'instagram', text: 'Own, better' }])
  })
  test('"Use the shared text" while both are the same here, and the shared text is another one by now', () => {
    const { a, b, one } = tabs(write(ready(), 'instagram', {}, T1))
    a.edit('one', say({ caption: 'New shared' }))
    b.edit('one', (p) => shareText(p, 'instagram', T3))
    expect(one()).toMatchObject({ words: { caption: 'New shared' }, spots: { instagram: { own: null } } })
    expect(others(one())).toEqual([{ what: 'caption', place: 'instagram', text: 'Two stones and a strop.' }])
  })
  test('text of its own, typed here while the other tab marked it as posted', () => {
    const { a, b, one } = tabs(approved('instagram'))
    a.edit('one', (p) => must(markPosted(p, 'instagram', '', [], T3)))
    b.edit('one', say({ caption: 'Too late' }, 'instagram'))
    expect(one().spots.instagram.posted?.text).toBe(exact(ready(), 'instagram').text)
    expect(others(one())).toEqual([{ what: 'caption', place: 'instagram', text: 'Too late' }])
  })
  test('a place turned off here and posted there stays posted and on', () => {
    const { a, b, one } = tabs(approved('instagram'))
    a.edit('one', (p) => must(markPosted(p, 'instagram', '', [], T3)))
    b.edit('one', (p) => turn(p, 'instagram', false, T3))
    expect(one().spots.instagram).toMatchObject({ on: true, posted: { at: T3 } })
  })
  test('a mark removed here, and given a link there, stays with its link', () => {
    const link = 'https://www.instagram.com/reel/abc/'
    const { a, b, one } = tabs(posted('instagram'))
    a.edit('one', (p) => must(addLink(p, 'instagram', link, [], T3)))
    b.edit('one', (p) => unpost(p, 'instagram', T3))
    expect(one().spots.instagram.posted?.link).toBe(link)
    expect(others(one())).toEqual([{ what: 'posted', place: 'instagram', text: link }])
  })

  test('once the mark is removed after all, nothing says that it is still there', () => {
    const kept: Post = { ...posted('instagram'), aside: [{ what: 'posted', place: 'instagram', text: '' }, { what: 'caption', place: null, text: 'Other words' }] }
    expect(others(turn(kept, 'tiktok', false, T3))).toHaveLength(2)
    expect(others(unpost(kept, 'instagram', T3))).toEqual([{ what: 'caption', place: null, text: 'Other words' }])
    const only: Post = { ...posted('instagram'), aside: [{ what: 'posted', place: 'instagram', text: '' }] }
    expect(unpost(only, 'instagram', T3)).not.toHaveProperty('aside')
  })
})

describe('a post deleted in one tab and changed in the other', () => {
  test('stays, and says why', () => {
    const { a, b, one, full } = tabs()
    full(b, say({ caption: 'Not saved yet' }))
    a.change((p) => p.filter((x) => x.id !== 'one'))
    b.edit('one', say({ caption: 'Not saved yet, more' }))
    expect(one().words.caption).toBe('Not saved yet, more')
    expect(others(one())).toEqual([{ what: 'back', place: null, text: '' }])
  })
  test('goes when nothing in it was waiting to be saved', () => {
    const { a, b, box } = tabs()
    a.change((p) => p.filter((x) => x.id !== 'one'))
    b.edit('one', say({ caption: 'Typed after' }))
    expect(inBox(box).map((p) => p.id)).toEqual(['two'])
    expect(b.get().posts.map((p) => p.id)).toEqual(['two'])
  })
})

describe('a backup', () => {
  test('that is newer replaces a text, and the text that was here is kept beside it', () => {
    const newer = write(ready(), null, { caption: 'From the backup' }, T3)
    const m = merge([write(ready(), null, { caption: 'From here' }, T2)], [newer])
    expect(m).toMatchObject({ updated: 1, posts: [{ words: { caption: 'From the backup' }, aside: [{ what: 'caption', place: null, text: 'From here' }] }] })
    expect(merge(m.posts, [newer])).toEqual({ posts: m.posts, added: 0, updated: 0, same: 1 })
  })
  test('that is older changes no text, and a link and a text in it are not lost', () => {
    const link = 'https://www.instagram.com/reel/abc/'
    const newer = write(posted('instagram'), null, { title: 'Newer' }, '2026-12-09T00:00:00.000Z')
    const m = merge([newer], [posted('instagram', ready(), link)])
    expect(m.posts[0]).toMatchObject({ words: { title: 'Newer' }, spots: { instagram: { posted: { link } } } })
    expect(others(m.posts[0])).toEqual([{ what: 'title', place: null, text: 'How we sharpen a chisel' }])
  })
  test('that is older keeps its text beside the newer one, and says which posts those are', () => {
    const old = write(ready(), 'youtube', { caption: 'Only for YouTube' }, T1)
    const here = write(write(old, null, { caption: 'oops' }, T2), 'youtube', { caption: 'also oops' }, T2)
    const m = merge([here, ready('two')], [old, ready('two')])
    expect(m).toMatchObject({ added: 0, updated: 1, same: 1, posts: [{ words: { caption: 'oops' } }, {}] })
    expect(others(m.posts[0])).toEqual([{ what: 'caption', place: null, text: 'Two stones and a strop.' }, { what: 'caption', place: 'youtube', text: 'Only for YouTube' }])
    expect(keptHere([here, ready('two')], [old, ready('two')])).toEqual(['one'])
    // The same file once more has nothing new to say.
    expect(merge(m.posts, [old])).toEqual({ posts: m.posts, added: 0, updated: 0, same: 1 })
    expect(keptHere(m.posts, [old])).toEqual([])
  })
  test('that is older and only had an empty field, or the same text, adds nothing', () => {
    const old = write(ready(), null, { caption: '' }, T1)
    const here = write(old, null, { caption: 'Written since' }, T2)
    expect(merge([here], [old]).posts).toEqual([here])
    expect(keptHere([here], [old])).toEqual([])
  })
})

/** The same numbers every time, so a failure can be run again. */
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const PLACES = ['instagram', 'youtube', 'tiktok'] as const
/** Everything in a post that a person would miss, and which field has it. With `shown`, a place that uses the shared text counts as showing it. Each text in a walk is written once, so it can be told where it went. */
function fields(post: Post, shown = false): Map<string, string> {
  const out = new Map<string, string>([['video', `video ${post.video.name}`], ...Object.entries(post.words)])
  for (const place of PLACES) {
    const { posted: mark } = post.spots[place]
    if (mark) { out.set(`${place} mark`, `mark ${place}`); out.set(`${place} link`, mark.link) }
    const w = shown ? wordsFor(post, place) : post.spots[place].own
    if (!w) continue
    // Only YouTube shows a title, so the copy in another place's text is nothing anybody typed.
    for (const [f, t] of [['caption', w.caption], ['tags', w.tags], ['title', place === 'youtube' ? w.title : '']] as const) out.set(`${place} ${f}`, t)
  }
  for (const a of others(post)) out.set(`other ${a.place ? `${a.place} ` : ''}${a.what}, ${a.text}`, a.what === 'video' ? `video ${a.text}` : a.text)
  for (const [k, t] of out) if (!t) out.delete(k)
  return out
}
const things = (post: Post) => new Set(fields(post).values())
/** What a change takes out of a field that showed it. Somebody who throws away a text that was kept beside the post has read it, and says no to it in every field. */
const taken = (from: Post, to: Post) => {
  const next = fields(to, true)
  return new Set([...fields(from, true)].filter(([k, t]) => next.get(k) !== t).map(([k, t]) => (k.startsWith('other ') ? `any: ${t}` : `${k}: ${t}`)))
}

/** For a failure: only what matters. */
const brief = (p: Post | undefined) => p && JSON.stringify([p.id, p.video.name, p.words, PLACES.map((q) => [q, p.spots[q].on, p.spots[q].own, p.spots[q].posted?.link]), others(p)])
const sealed = (id: string, place: PlaceId, x: { at: string; title: string; text: string; print: string }) => JSON.stringify([id, place, x.at, x.title, x.text, x.print])

function walk(seed: number, steps: number) {
  const roll = dice(seed)
  const pick = <T,>(list: readonly T[]) => list[Math.floor(roll() * list.length)]!
  let clock = Date.parse(T3)
  let n = 0
  const at = () => new Date((clock += 1000)).toISOString()
  const fresh = (what: string) => `${what}-${seed}-${++n}`
  // An address straight after instagram.com is a profile, and that is not taken as a link to a post.
  const linkTo = (place: PlaceId) => `https://www.${place}.com/${place === 'instagram' ? 'reel/' : ''}${fresh('l')}`
  const box = new Box()
  const all = [new Store(() => box), new Store(() => box), new Store(() => box)]
  const given = new Set<string>()
  /** What each tab did on purpose and could not save yet: things taken out of a post, posts deleted as they were saved then, and posts loaded from a backup. */
  const waiting = new Map(all.map((s) => [s, { things: new Set<string>(), posts: new Map<string, string>(), loaded: new Set<string>() }]))
  const wasSaved = { ids: new Set<string>(), things: new Set<string>() }
  const note = () => { for (const p of inBox(box)) { wasSaved.ids.add(p.id); for (const t of things(p)) wasSaved.things.add(p.id + t) } }
  all[0]!.change(() => [newPost(facts({ name: fresh('v') }), 'p1', at()), newPost(facts({ name: fresh('v') }), 'p2', at())])
  for (const s of all) s.refresh()
  note()
  const log: string[] = []

  for (let i = 0; i < steps; i++) {
    const s = pick(all)
    const drawn = s.get().posts
    const before = inBox(box)
    const post = drawn.length ? pick(drawn) : undefined
    const place = pick(PLACES)
    /** What this step takes away on purpose, as it was on the screen. */
    let meant = new Set<string>()
    let deleted: string | null = null
    let kept = true
    const edit = (name: string, fn: (p: Post) => Post) => {
      if (!post) return
      log.push(`${all.indexOf(s)} ${name} ${post.id} ${place}`)
      meant = taken(post, fn(post))
      kept = s.edit(post.id, fn)
    }
    /** The way the page asks a rule: what was drawn has to be what is saved now. */
    const ask = (name: string, rule: (p: Post, list: Post[]) => Outcome) => {
      if (!post) return
      log.push(`${all.indexOf(s)} ${name} ${post.id} ${place}`)
      kept = s.change((list) => list.map((p) => {
        if (p.id !== post.id || changedSince(post, p, place)) return p
        const out = rule(p, list)
        if (!out.ok) return p
        const seal = out.post.spots[place].approved
        if (seal && seal.at === out.post.changed) {
          expect({ title: seal.title, text: seal.text, print: seal.print }).toEqual({ ...exact(post, place), print: post.video.print })
          given.add(sealed(p.id, place, seal))
        }
        meant = taken(p, out.post)
        return out.post
      }))
    }
    const word = () => pick([{ title: fresh('t') }, { caption: fresh('c') }, { tags: fresh('h') }, { caption: '' }])
    pick<() => void>([
      () => { const w = word(); edit('write', say(w, null, at())) },
      () => { const w = word(); edit('write', say(w, null, at())) },
      () => { const w = word(); edit('own', say(w, place, at())) },
      () => { const w = word(); edit('own', say(w, place, at())) },
      () => { const t = at(); edit('share', (p) => shareText(p, place, t)) },
      () => { const [t, on] = [at(), roll() < 0.6]; edit('turn', (p) => turn(p, place, on, t)) },
      () => { const [t, name, print] = [at(), fresh('v'), Array.from({ length: 64 }, () => pick('0123456789abcdef'.split(''))).join('')]; edit('video', (p) => (PLACES.some((q) => p.spots[q].posted) ? p : swapVideo(p, facts({ name, print }), t))) },
      () => { const t = at(); edit('unapprove', (p) => unapprove(p, place, t)) },
      () => { const t = at(); ask('approve', (p, list) => approve(p, place, list, true, t)) },
      () => { const t = at(); ask('approve', (p, list) => approve(p, place, list, true, t)) },
      () => { const [t, link] = [at(), roll() < 0.5 ? linkTo(place) : '']; ask('mark', (p, list) => markPosted(p, place, link, list, t)) },
      () => { const [t, link] = [at(), linkTo(place)]; ask('link', (p, list) => (p.spots[place].posted?.link ? { ok: false, why: '' } : addLink(p, place, link, list, t))) },
      () => { const t = at(); ask('unpost', (p) => ({ ok: true, post: unpost(p, place, t) })) },
      () => {
        if (!post || roll() < 0.5) return
        log.push(`${all.indexOf(s)} delete ${post.id}`)
        kept = s.change((list) => list.filter((p) => { if (p.id !== post.id || JSON.stringify(p) !== JSON.stringify(post)) return true; deleted = p.id; return false }))
      },
      () => { if (drawn.length > 4) return; const id = fresh('p'); log.push(`${all.indexOf(s)} new ${id}`); const p = newPost(facts({ name: fresh('v') }), id, at()); kept = s.change((list) => [p, ...list]) },
      () => {
        if (!post) return
        log.push(`${all.indexOf(s)} backup ${post.id}`)
        const from = write(post, null, { caption: fresh('b') }, roll() < 0.5 ? at() : T1)
        waiting.get(s)!.loaded.add(post.id)
        kept = s.change((list) => merge(list, [from]).posts)
      },
      () => { const [t, x] = [at(), post && others(post)[0]]; if (x) edit('throw away', (p) => { const { aside, ...rest } = p; const left = aside!.slice(1); return { ...rest, changed: t, ...(left.length ? { aside: left } : {}) } }) },
      () => { log.push(`${all.indexOf(s)} hears`); s.refresh() },
      () => { log.push(`${all.indexOf(s)} hears`); s.refresh() },
      () => { const used = [...box.data].reduce((sum, [k, v]) => sum + k.length + v.length, 0); box.room = pick([used, used + 40, 10, Infinity, Infinity]); log.push(`room ${box.room - used}`) },
      () => { box.broken = roll() < 0.3; log.push(`broken ${box.broken}`) },
    ])()
    const where = () => `seed ${seed}, step ${i}\n${log.slice(-12).join('\n')}`
    const after = inBox(box)
    const now = s.get()
    const mine = waiting.get(s)!
    if (post) for (const t of meant) mine.things.add(post.id + t)

    if (!kept) expect(now.trouble, where()).not.toBeNull()
    // Nothing that was saved is gone, unless it was taken away on purpose by somebody who saw it.
    for (const p of before) {
      const left = after.find((x) => x.id === p.id)
      if (!left) { if (deleted !== p.id) expect(mine.posts.get(p.id), `${p.id} is gone\n${where()}`).toBe(JSON.stringify(p)); continue }
      const have = things(left)
      for (const [k, t] of fields(p)) if (!have.has(t) && !mine.things.has(`${p.id}${k}: ${t}`) && !mine.things.has(`${p.id}any: ${t}`)) expect.fail(`"${t}" was saved and is gone without a message\n${where()}\nsaved ${brief(p)}\nhere ${brief(post)}\nnow ${brief(left)}`)
    }
    // Nothing on this screen that was never saved is gone either.
    for (const p of drawn) {
      const left = now.posts.find((x) => x.id === p.id)
      const have = left ? things(left) : new Set<string>()
      for (const [k, t] of fields(p)) if (!wasSaved.things.has(p.id + t) && !have.has(t) && !meant.has(`${k}: ${t}`) && !meant.has(`any: ${t}`) && deleted !== p.id) expect.fail(`"${t}" was never saved and is gone without a message\n${where()}`)
    }
    // A post that comes back says so.
    for (const p of after) if (!mine.loaded.has(p.id) && wasSaved.ids.has(p.id) && !before.some((x) => x.id === p.id)) expect(others(p).some((x) => x.what === 'back'), `${p.id} is back without a word\n${where()}`).toBe(true)
    // An approval is one that somebody gave, for exactly this text and video.
    for (const p of [...after, ...now.posts]) for (const q of PLACES) {
      const { approved: seal, posted: mark } = p.spots[q]
      if (!seal || mark) continue
      expect(given.has(sealed(p.id, q, seal)), where()).toBe(true)
      expect({ title: seal.title, text: seal.text, print: seal.print }, where()).toEqual({ ...exact(p, q), print: p.video.print })
    }
    if (kept && now.trouble === null) { mine.things.clear(); mine.posts.clear(); mine.loaded.clear() }
    else if (deleted) { const p = after.find((x) => x.id === deleted); if (p) mine.posts.set(p.id, JSON.stringify(p)) }
    note()
  }
}

describe('three tabs doing anything in any order, with storage that fills up and fails', () => {
  test.each(Array.from({ length: 20 }, (_, i) => i))('nothing is lost without a message, %i', (part) => {
    for (let i = 0; i < 100; i++) walk(part * 100 + i, 60)
  })
})
