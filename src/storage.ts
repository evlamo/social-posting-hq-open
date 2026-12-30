import { pack, unpack } from './backup.ts'
import type { Post } from './posts.ts'

/** Keeps the list in this browser. The video files are never stored, only what was read from them. */
export type Trouble = 'blocked' | 'full' | 'damaged' | null
export type View = { posts: Post[]; trouble: Trouble; damaged: string | null }

export const KEY = 'social-posting-hq'
export const ASIDE = 'social-posting-hq-unreadable'

type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export class Store {
  private view: View = { posts: [], trouble: null, damaged: null }
  /** True while what is on screen could not be saved, so the saved copy is older than it. */
  private ahead = false
  private box: Box | null = null
  private readonly heard = new Set<() => void>()

  constructor(open: () => Box) {
    try {
      this.box = open()
      const probe = `${KEY}-probe`
      try { this.box.setItem(probe, '1'); this.box.removeItem(probe) } catch (e) { if (!isFull(e)) throw e }
      this.load()
    } catch {
      this.box = null
      this.view = { posts: [], trouble: 'blocked', damaged: null }
    }
  }

  private load() {
    const raw = this.box?.getItem(KEY)
    const aside = this.box?.getItem(ASIDE) ?? null
    if (!raw) { this.view = { posts: [], trouble: aside ? 'damaged' : null, damaged: aside }; return }
    const read = unpack(raw)
    if ('posts' in read) { this.view = { posts: read.posts, trouble: aside ? 'damaged' : null, damaged: aside }; return }
    // Never write over something that could not be read. It is moved aside, and the screen offers it as a file.
    this.view = { posts: [], trouble: 'damaged', damaged: raw }
    try { this.box?.setItem(ASIDE, raw); this.box?.removeItem(KEY) } catch { this.box = null }
  }

  readonly get = () => this.view
  readonly listen = (fn: () => void) => { this.heard.add(fn); return () => { this.heard.delete(fn) } }
  private show(view: View) { this.view = view; for (const fn of this.heard) fn() }

  /** Another tab saved something. */
  readonly refresh = () => {
    if (this.ahead || !this.box) return
    try { this.load() } catch { return }
    this.show(this.view)
  }

  /** Every change starts from the newest saved list, so two open tabs do not undo each other. */
  readonly change = (fn: (posts: Post[]) => Post[]): boolean => {
    if (this.box && !this.ahead) { try { this.load() } catch { /* The copy on screen is still good. */ } }
    const posts = fn(this.view.posts)
    if (!this.box) { this.show({ ...this.view, posts }); return false }
    try {
      this.box.setItem(KEY, pack(posts))
      this.ahead = false
      this.show({ posts, trouble: this.view.damaged ? 'damaged' : null, damaged: this.view.damaged })
      return true
    } catch (e) {
      this.ahead = true
      this.show({ ...this.view, posts, trouble: isFull(e) ? 'full' : 'blocked' })
      return false
    }
  }

  /** Forgets the unreadable copy, once the person has saved it or does not want it. */
  readonly drop = () => {
    try { this.box?.removeItem(ASIDE) } catch { /* It stays, and the notice comes back next time. */ }
    this.show({ ...this.view, trouble: this.ahead ? this.view.trouble : null, damaged: null })
  }
}

const isFull = (e: unknown) => e instanceof DOMException && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED')
