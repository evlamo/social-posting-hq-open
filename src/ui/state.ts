import { useSyncExternalStore } from 'react'
import type { Facts } from '../checks.ts'
import { type PlaceId, PLACES } from '../limits.ts'
import { changedSince, MOVED, newPost, OTHER, type Outcome, type Post } from '../posts.ts'
import { KEY } from '../storage.ts'
import { Tab } from '../tab.ts'

/** The sample to look around with, at ?sample. Its list lives in this tab's own storage, so it cannot reach the person's posts. */
export const SAMPLE = new URLSearchParams(window.location.search).has('sample')
const locks = (() => { try { return navigator.locks } catch { return undefined } })()
export const store = SAMPLE
  ? new Tab(() => window.sessionStorage, async (work) => work())
  : new Tab(() => window.localStorage, locks && ((work) => locks.request(KEY, work)))
window.addEventListener('storage', (event) => {
  if (event.key?.startsWith(`${KEY}-typing-`)) { if (event.newValue) store.recover() }
  else store.refresh()
})
window.addEventListener('pagehide', store.leave)
window.addEventListener('pageshow', store.recover)
// A page that comes back from the browser's memory, or a tab that was asleep, may not have been told what changed meanwhile.
window.addEventListener('pageshow', store.refresh)
document.addEventListener('visibilitychange', () => { if (!document.hidden) store.refresh() })
window.addEventListener('beforeunload', (e) => { if (!SAMPLE && store.unsaved()) e.preventDefault() })

export const useSaved = () => useSyncExternalStore(store.listen, store.get)
export const newest = (id: string) => store.get().posts.find((p) => p.id === id)

/**
 * The video files themselves. They live in this tab only and are gone after a reload.
 * A file counts for a post only while its fingerprint is the one saved with that post. Another tab or a backup can change that at any time.
 */
type Held = { file: File; url: string; print: string }
let held: ReadonlyMap<string, Held> = new Map()
const heard = new Set<() => void>()
const listen = (fn: () => void) => { heard.add(fn); return () => { heard.delete(fn) } }
export function hold(id: string, file: File | null, print = '') {
  const old = held.get(id)
  if (old) URL.revokeObjectURL(old.url)
  const next = new Map(held)
  if (file) next.set(id, { file, url: URL.createObjectURL(file), print })
  else next.delete(id)
  held = next
  for (const fn of heard) fn()
}
const fits = (post: Post) => { const h = held.get(post.id); return h?.print === post.video.print ? h : undefined }
/** True when this tab has a file for the post, but the post has moved on to another video. */
const moved = (post: Post) => held.has(post.id) && !fits(post)
/** The file for a post. `moved` is true when there is one, but the post has another video by now. */
export function useFile(post: Post): { file: Held | undefined; moved: boolean } {
  useSyncExternalStore(listen, () => held)
  return { file: fits(post), moved: moved(post) }
}

export const now = () => new Date().toISOString()

const GONE = 'This post is no longer in your list.'

export const update = store.edit

/** Asks the browser not to clear the list by itself. It may say no, and some ask the person. Nothing here depends on the answer. */
export function askToKeep() {
  if (!SAMPLE) try { void navigator.storage?.persist?.().catch(() => {}) } catch { /* Then a backup is the only way. */ }
}

/** Makes a post for a video that was just read, and opens it. */
export async function begin(file: File, facts: Facts) {
  const id = crypto.randomUUID()
  hold(id, file, facts.print)
  await store.change((all) => [newPost(facts, id, now()), ...all])
  askToKeep()
  window.location.hash = `#/post/${id}/check`
}

/**
 * Runs a rule that can refuse, for one place of a post. `seen` is the post as it was drawn when the person pressed.
 * If the newest copy has another video or text, nothing happens. Returns the reason, or null when it went through.
 */
export async function attempt(seen: Post, place: PlaceId, rule: (post: Post, all: Post[], fileHere: boolean) => Outcome): Promise<string | null> {
  let why: string | null = GONE
  const kept = await store.change((posts) => posts.map((p) => {
    if (p.id !== seen.id) return p
    why = !seen.spots[place].posted && moved(p) ? MOVED : changedSince(seen, p, place)
    if (why) return p
    const out = rule(p, posts, !!fits(p))
    why = out.ok ? null : out.why
    return out.ok ? out.post : p
  }))
  return why ?? (!kept && store.get().trouble === 'refused' ? 'This could not be saved, so nothing was changed.' : null)
}

/** Looks at the newest list right before something approved is handed over. Returns the reason when it is not what was drawn, or not approved any more. */
export function stopped(seen: Post, place: PlaceId): string | null {
  store.refresh()
  const post = newest(seen.id)
  if (!post) return GONE
  if (post.spots[place].posted) return 'This is already marked as posted.'
  return changedSince(seen, post, place) ?? (post.spots[place].approved ? null : 'This is not approved any more.')
}

/**
 * What this tab copied last for each place of a post. That is most likely what was pasted on the site.
 * It outlives the step, because words can also be changed and approved again in this same tab.
 */
type Part = 'title' | 'text'
const copies = new Map<string, Partial<Record<Part, string>>>()
const at = (post: Post, place: PlaceId) => `${post.id}/${place}`
export const copied = (post: Post, place: PlaceId, part: Part, text: string) => { copies.set(at(post, place), { ...copies.get(at(post, place)), [part]: text }) }

/** Links that were pasted and not marked yet, or whose mark was taken back. They stay while this tab is open, so a look at another place or step loses nothing. */
const links = new Map<string, string>()
export const linkFor = (post: Post, place: PlaceId) => links.get(at(post, place)) ?? ''
export const keepLink = (post: Post, place: PlaceId, link: string) => { links.set(at(post, place), link) }

/** Says once that the approved text is not the one that was copied, so a mark never records other words without the person knowing. */
export function copiedOld(seen: Post, place: PlaceId): string | null {
  store.refresh()
  const approved = newest(seen.id)?.spots[place].approved
  const mine = copies.get(at(seen, place))
  if (!approved || !mine || ((mine.title ?? approved.title) === approved.title && (mine.text ?? approved.text) === approved.text)) return null
  copies.delete(at(seen, place))
  return 'The text was changed since you pressed Copy. Nothing is marked yet. If the old text is on the site, change it there. Then press Mark as posted again, and the text you see here is kept as what you posted.'
}

/** Hands over the approved file, after reading it once more. Returns the reason when it does not. */
export async function handOver(seen: Post, place: PlaceId, name: string): Promise<string | null> {
  const mine = held.get(seen.id)
  const stop = () => {
    const no = stopped(seen, place)
    const post = newest(seen.id)
    return post && (!mine || fits(post) !== mine) ? MOVED : no
  }
  const before = stop()
  if (before || !mine) return before
  const { fingerprint } = await import('../media.ts')
  const print = await fingerprint(mine.file).catch(() => null)
  const after = stop()
  if (after) return after
  if (print !== mine.print) {
    hold(seen.id, null)
    return `${mine.file.name} was changed or moved after you chose it. Choose it again.`
  }
  // Only the part that was just read. If the file grew since it was chosen, Firefox reads the old length but would save all of it.
  saveFile(mine.file.slice(0, mine.file.size, mine.file.type), name)
  return null
}

/** `again`: something was changed since the person was asked, so they have to be asked again. `no`: it could not be done, and the notice above the page says why. */
export type Deleted = { again?: string; no?: string }
const YET = `${OTHER}. Nothing is deleted yet.`

/** Runs a delete that can find out it was asked about something older. */
async function del(fn: (posts: Post[], again: (why: string) => void) => Post[], all = false): Promise<Deleted> {
  let again = ''
  const kept = await store.change((posts) => fn(posts, (why) => { again = `${why} ${YET}` }), all ? 'all' : 'one')
  return again ? { again } : !kept ? { no: 'Nothing was deleted.' } : {}
}

/** Deletes a post, unless it was changed since the person was asked. */
export async function remove(seen: Post): Promise<Deleted> {
  const out = await del((posts, again) => posts.filter((p) => {
    if (p.id !== seen.id) return true
    if (JSON.stringify(p) === JSON.stringify(seen)) return false
    again(PLACES.some((q) => p.spots[q].posted && !seen.spots[q].posted) ? 'This post was marked as posted' : 'This post was changed')
    return true
  }))
  if (!out.again && !out.no) hold(seen.id, null)
  return out
}

/** Deletes every post, unless the list was changed since the person was asked. */
export async function removeAll(seen: Post[]): Promise<Deleted> {
  const out = await del((posts, again) => {
    if (JSON.stringify(posts) === JSON.stringify(seen)) return []
    again('Your list was changed')
    return posts
  }, true)
  if (!out.again && !out.no) for (const id of held.keys()) hold(id, null)
  return out
}

export const requested = (name: string) => `Asked the browser to download a file. Look for ${name} in your downloads.`

export function saveFile(blob: Blob, name: string) {
  const a = document.createElement('a')
  const url = URL.createObjectURL(blob)
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
