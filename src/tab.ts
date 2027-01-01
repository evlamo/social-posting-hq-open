import { pack, unpack } from './backup.ts'
import { back, join } from './join.ts'
import type { Post } from './posts.ts'
import { KEY, Store, type View } from './storage.ts'

// Compare the posts as read by this page, not the time of the last edit.
// An edit undone in full leaves the same post. The ID distinguishes two copies.
export function fingerprints(posts: Post[]) {
  return Promise.all(posts.map(async (post) => {
    const text = JSON.stringify({ ...post, changed: undefined })
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    return [...new Uint8Array(digest, 0, 16)].map(n => n.toString(16).padStart(2, '0')).join('')
  }))
}

const DRAFT = `${KEY}-typing-`
type Edit = { before: Post; mine: Post }
type Turn = <T>(work: () => T) => Promise<T>

/** Only the changed fields go on top. A stale screen cannot bring back a deleted post. */
function apply({ before, mine }: Edit, posts: Post[], pending = false) {
  if (pending && !posts.some((p) => p.id === before.id)) return [back(mine), ...posts]
  return posts.map((p) => p.id === before.id ? join(before, mine, p) : p)
}

/** One turn per save. The screen can show typing while waiting, but not the result of a button. */
export class Tab {
  private readonly store: Store
  private readonly box?: Storage
  private turn?: Turn
  private pending = 0
  private drafts: Edit[] = []
  private typing?: Edit
  private view: View
  private readonly heard = new Set<() => void>()

  constructor(open: () => Storage, turn?: Turn) {
    try { this.box = open() } catch { /* Work in this tab only. */ }
    this.store = new Store(() => this.box!, true)
    this.turn = this.box && turn
    if (!this.turn) this.store.block()
    this.view = this.store.get()
    this.store.listen(this.draw)
    if (this.view.trouble === 'damaged') void this.run(() => this.store.repair())
    this.recover()
  }

  readonly get = () => this.view
  readonly listen = (fn: () => void) => { this.heard.add(fn); return () => { this.heard.delete(fn) } }
  readonly unsaved = () => !!this.pending || this.store.unsaved()
  readonly refresh = () => this.store.refresh()
  readonly stored = (id: string) => this.store.stored(id)
  private request?: { id: string; at: string; prints: string }
  readonly backup = () => {
    const value = this.store.receipt()
    if (!value) return null
    const [, at, prints] = /^confirmed:([^|]+)(?:\|([a-f0-9,]+))?$/.exec(value) ?? []
    if (!at || Number.isNaN(Date.parse(at))) return 'pending'
    return { at, prints }
  }
  readonly drop = (shown: string) => this.run(() => this.store.drop(shown))
  readonly change = (fn: (posts: Post[]) => Post[], deleting?: 'one' | 'all') => this.run(() => this.store.change(fn, deleting))

  readonly download = (save: (posts: Post[]) => string) => this.run(async () => {
    this.request = undefined
    const fresh = this.store.refresh()
    const { posts } = this.store.get()
    if (!posts.length) return false
    const at = save(posts)
    const id = `pending:${crypto.randomUUID()}`
    if (!fresh || this.store.receipt(id) !== id) return false
    const prints = await fingerprints(posts).catch(() => null)
    if (!prints) return false
    this.request = { id, at, prints: prints.join(',') }
    return true
  })

  /** A later request in another tab, or deleting the list, cancels this confirmation. */
  readonly confirm = (at: string) => this.run(() => {
    const ask = this.request
    if (!ask || ask.at !== at || !this.store.refresh() || !this.store.get().posts.length) return 'failed'
    const current = this.store.receipt()
    if (current !== ask.id) return current ? 'newer' : 'failed'
    const record = `confirmed:${at}|${ask.prints}`
    return this.store.receipt(record) === record ? 'confirmed' : 'failed'
  })

  private draw = () => {
    const view = this.store.get()
    const posts = this.drafts.reduce((all, edit) => apply(edit, all, true), view.posts)
    this.view = { ...view, posts, saving: this.pending > 0 }
    for (const fn of this.heard) fn()
  }

  private async run<T>(work: () => T, draft?: Edit): Promise<T> {
    this.typing = draft
    if (!this.turn) return work()
    this.pending++
    this.draw()
    let started = false
    try {
      return await this.turn(() => { started = true; return work() })
    } catch (error) {
      if (started) throw error
      this.turn = undefined
      this.store.block()
      return work()
    } finally {
      this.pending--
      this.draw()
    }
  }

  /** Take the change from the screen now, not when the lock arrives. */
  readonly edit = (id: string, fn: (post: Post) => Post, typing = false) => {
    // Do not start a draft on a stale screen after deletion. A deletion while we wait is different.
    if (typing && !this.drafts.length && !this.store.unsaved() && !this.store.stored(id)) this.refresh()
    const before = this.view.posts.find((p) => p.id === id)
    if (!before) return
    const edit = { before, mine: fn(before) }
    if (!typing) return this.change((posts) => apply(edit, posts))
    if (this.typing?.mine === before) {
      this.typing.mine = edit.mine
      this.draw()
      return
    }
    this.drafts.push(edit)
    return this.run(() => {
      if (this.typing === edit) this.typing = undefined
      if (!this.drafts.includes(edit)) return false
      this.drafts.shift()
      return this.store.change((posts) => apply(edit, posts, true))
    }, edit)
  }

  /** pagehide cannot wait for a lock. Leave a separate copy, never write the shared list here. */
  readonly leave = () => {
    if (!this.turn || !this.drafts.length) return
    try {
      const text = this.drafts.map(({ before, mine }) => [pack([before]), pack([mine])])
      this.box!.setItem(DRAFT + crypto.randomUUID(), JSON.stringify(text))
      this.drafts = []
      this.typing = undefined
    } catch { /* The browser was already asked to warn before leaving. */ }
  }

  readonly recover = () => {
    if (!this.turn) return
    let keys: string[]
    try { keys = Object.keys(this.box!) } catch { this.store.block(); return }
    for (const key of keys) if (key.startsWith(DRAFT)) void this.run(() => {
      try {
        const raw = this.box!.getItem(key)
        if (!raw) return
        const edits: Edit[] = []
        for (const [a, b] of JSON.parse(raw)) {
          const first = unpack(a), last = unpack(b)
          if (!('posts' in first && 'posts' in last)) throw new Error()
          const before = first.posts[0], mine = last.posts[0]
          if (!before || !mine || before.id !== mine.id) throw new Error()
          edits.push({ before, mine })
        }
        const ok = this.store.change((posts) => edits.reduce((all, edit) => apply(edit, all, true), posts))
        if (ok) this.box!.removeItem(key)
      } catch { this.store.block() }
    })
  }
}
