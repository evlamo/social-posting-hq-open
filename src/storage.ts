import { bundle, pack, type Sifted, sift } from './backup.ts'
import { back, join } from './join.ts'
import type { Post } from './posts.ts'
import { STORE } from './site.ts'

/**
 * Keeps the list in this browser. The video files are never stored, only what was read from them.
 * blocked: nothing can be saved. full: no room for the last change. refused: the last change was not made, because it could not be read back.
 * damaged: a whole list could not be read. part: some posts in it could not be read, and the others are here.
 */
export type Trouble = 'blocked' | 'full' | 'refused' | 'damaged' | 'part' | null
/** `damaged` is what could not be read, as the text of a file the person can save and load again. */
export type View = { posts: Post[]; trouble: Trouble; damaged: string | null; saving?: boolean }

export const KEY = STORE
export const ASIDE = `${KEY}-unreadable`
/** When the person last saved a backup of this list. */
export const SAVED = `${KEY}-backup`

type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export class Store {
  private view: View = { posts: [], trouble: null, damaged: null }
  /** The saved list as this tab last read or wrote it. */
  private saved: Post[] = []
  /** Each post as it was saved when this tab last read it. What is different on screen was changed in this tab. */
  private base: ReadonlyMap<string, Post> = new Map()
  /** Posts that could not be read. They stay in the saved list as they are, and every save writes them back. */
  private unread: unknown[] = []
  /** Why what is on screen is not saved yet. Null when it is. */
  private behind: 'full' | 'blocked' | null = null
  private box: Box | null = null
  private readonly heard = new Set<() => void>()

  constructor(open: () => Box, shared = false) {
    try {
      this.box = open()
      this.load(!shared)
    } catch {
      this.box = null
      this.view = { posts: [], trouble: 'blocked', damaged: null }
    }
  }

  /** Reads the saved list. Work of this tab that is not saved yet is put on top of it. */
  private load(writing = false) {
    if (!this.box) return
    const raw = this.box.getItem(KEY)
    const read: Sifted = raw !== null ? sift(raw) : { posts: [], unread: [], lost: [] }
    if (raw !== null && read.lost.length) {
      if (!writing) {
        this.view = { ...this.view, trouble: 'damaged', damaged: bundle(this.box.getItem(ASIDE), [], raw) }
        return
      }
      if (!this.setAside(raw)) {
        this.box = null
        this.view = { posts: this.view.posts, trouble: 'blocked', damaged: raw }
        return
      }
    }
    const posts = this.behind ? onTop(this.base, this.view.posts, read.posts) : read.posts
    // A post with unsaved work that was deleted in another tab is still compared with how it was last saved.
    this.base = byId([...posts.flatMap((p) => this.base.get(p.id) ?? []), ...read.posts])
    this.saved = read.posts
    this.unread = read.unread
    this.view = this.look(posts)
  }

  private look(posts: Post[], damaged = bundle(this.box?.getItem(ASIDE) ?? null, this.unread)): View {
    return { posts, trouble: this.behind ?? (this.unread.length ? 'part' : damaged === null ? null : 'damaged'), damaged }
  }

  /** Never writes over something that could not be read. It is moved, next to any earlier copy, and the screen offers it as a file. */
  private setAside(raw: string): boolean {
    const box = this.box!
    const all = bundle(box.getItem(ASIDE), [], raw)!
    try { box.setItem(ASIDE, all); box.removeItem(KEY); return true } catch { /* Perhaps there is only room for it once. */ }
    try { box.removeItem(KEY); box.setItem(ASIDE, all); return true } catch { /* Then it goes back to where it was. */ }
    try { box.setItem(KEY, raw) } catch { /* It is still on screen, as a file to save. */ }
    return false
  }

  readonly get = () => this.view
  readonly listen = (fn: () => void) => { this.heard.add(fn); return () => { this.heard.delete(fn) } }
  /** True while something on screen would be gone after a reload. */
  readonly unsaved = () => this.behind !== null || (!this.box && this.view.posts.length > 0)
  block() {
    this.box = null
    this.show({ ...this.view, trouble: 'blocked' })
  }
  /** Only the lock holder can move a broken list. */
  repair() {
    try { this.load(true); this.show(this.view) } catch { this.block() }
  }
  private show(view: View) { this.view = view; for (const fn of this.heard) fn() }

  /** Reads the list again: when another tab saved something, and right before a video is used. */
  readonly refresh = () => {
    if (!this.box) return false
    try { this.load() } catch { return false }
    this.show(this.view)
    return true
  }

  /** A post as it is saved right now, without putting it on the screen. A change made here is compared with what this tab last showed, so it may not learn of the newer one first. */
  readonly stored = (id: string): Post | undefined => {
    try { return sift(this.box?.getItem(KEY) ?? '').posts.find((p) => p.id === id) } catch { return undefined }
  }

  /** Changes the list, or a post by a rule that looks at the newest copy. Starts from the newest saved list, so two open tabs do not undo each other. */
  readonly change = (fn: (posts: Post[]) => Post[], deleting?: 'one' | 'all'): boolean => {
    try { this.load(true) } catch { this.block() }
    const next = fn(this.view.posts)
    const raw = pack([...next, ...this.unread])
    // Nothing is saved that could not be read back. What goes on screen is what was read back.
    const { posts, unread, lost } = sift(raw)
    if (lost.length || posts.length !== next.length || unread.length !== this.unread.length) {
      this.show({ ...this.view, trouble: 'refused' })
      return false
    }
    if (!this.box) { this.show({ ...this.view, posts: deleting ? this.view.posts : posts, trouble: 'blocked' }); return false }
    try {
      this.box.setItem(KEY, raw)
    } catch (e) {
      this.behind = isFull(e) ? 'full' : 'blocked'
      this.show({ ...this.view, posts: deleting ? this.view.posts : posts, trouble: this.behind })
      return false
    }
    if (deleting === 'all' && !posts.length) this.backup(null)
    this.behind = null
    this.saved = posts
    this.base = byId(posts)
    this.show(this.look(posts, this.view.damaged))
    return true
  }

  /**
   * Changes one post the way it is on this screen. Only what this tab changed is saved, on top of whatever is saved by now.
   * If another tab changed the same thing meanwhile, both are kept.
   */
  readonly edit = (id: string, fn: (post: Post) => Post): boolean => {
    const seen = this.view.posts.find((p) => p.id === id)
    if (!seen) return this.change((posts) => posts)
    const was = this.base.get(id)
    const mine = fn(seen)
    return this.change((posts) => posts.map((p) => {
      if (p.id !== id) return p
      const there = this.saved.find((x) => x.id === id)
      return there ? join(was, mine, there) : was ? back(mine) : mine
    }))
  }

  /** The day of the last backup, or null. With a time it is noted, with null it is forgotten. */
  readonly backup = (at?: string | null): string | null => {
    try {
      if (at === null) this.box?.removeItem(SAVED)
      else if (at) this.box?.setItem(SAVED, at)
      const read = this.box?.getItem(SAVED)
      return read && !Number.isNaN(Date.parse(read)) ? read : null
    } catch { return null }
  }

  /** Deletes what could not be read, once the person has saved it or does not want it. Only what they were shown: if there is more by now, nothing goes and the answer is false. */
  readonly drop = (shown = this.view.damaged): boolean => {
    if (!this.box) return false
    try {
      this.load(true)
      if (!this.box || this.view.damaged !== shown) { this.show(this.view); return false }
      if (this.unread.length) this.box.setItem(KEY, pack(this.saved))
      this.box.removeItem(ASIDE)
      this.unread = []
      this.show(this.look(this.view.posts))
      return true
    } catch { return false }
  }
}

const text = (p: Post | undefined) => JSON.stringify(p)
const byId = (posts: Post[]): ReadonlyMap<string, Post> => new Map(posts.map((p) => [p.id, p]))

/** Puts work that could not be saved yet on top of what another tab saved since. Only what this tab changed goes over the saved list. */
function onTop(was: ReadonlyMap<string, Post>, mine: Post[], theirs: Post[]): Post[] {
  const now = new Map(theirs.map((p) => [p.id, p]))
  const kept = new Set(mine.map((p) => p.id))
  const out: Post[] = []
  for (const p of mine) {
    const [old, there] = [was.get(p.id), now.get(p.id)]
    if (there) out.push(join(old, p, there))
    else if (!old) out.push(p)
    else if (text(p) !== text(old)) out.push(back(p))
  }
  // What is left is new in the other tab, or was deleted here. A post deleted here comes back only if it was changed there since.
  for (const p of theirs) if (!kept.has(p.id) && text(p) !== text(was.get(p.id))) out.push(was.has(p.id) ? back(p) : p)
  return out
}

const isFull = (e: unknown) => e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED')
