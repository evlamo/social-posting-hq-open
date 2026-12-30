import { useSyncExternalStore } from 'react'
import type { Outcome, Post } from '../posts.ts'
import { Store } from '../storage.ts'

export const store = new Store(() => window.localStorage)
window.addEventListener('storage', store.refresh)
window.addEventListener('beforeunload', (e) => {
  const { trouble, posts } = store.get()
  if (posts.length && (trouble === 'blocked' || trouble === 'full')) e.preventDefault()
})

export const useSaved = () => useSyncExternalStore(store.listen, store.get)

/** The video files themselves. They live in this tab only and are gone after a reload. */
type Held = { file: File; url: string }
let held: ReadonlyMap<string, Held> = new Map()
const heard = new Set<() => void>()
const listen = (fn: () => void) => { heard.add(fn); return () => { heard.delete(fn) } }
export function hold(id: string, file: File | null) {
  const old = held.get(id)
  if (old) URL.revokeObjectURL(old.url)
  const next = new Map(held)
  if (file) next.set(id, { file, url: URL.createObjectURL(file) })
  else next.delete(id)
  held = next
  for (const fn of heard) fn()
}
export const useHeld = (id: string) => useSyncExternalStore(listen, () => held).get(id)

export const now = () => new Date().toISOString()

/** Changes one post, starting from the newest saved copy of it. */
export const update = (id: string, fn: (post: Post) => Post) => { store.change((posts) => posts.map((p) => (p.id === id ? fn(p) : p))) }

/** Runs a rule that can refuse. Returns the reason, or null when it went through. */
export function attempt(id: string, rule: (post: Post, all: Post[]) => Outcome): string | null {
  let why: string | null = 'This post is no longer in your list.'
  store.change((posts) => posts.map((p) => {
    if (p.id !== id) return p
    const out = rule(p, posts)
    why = out.ok ? null : out.why
    return out.ok ? out.post : p
  }))
  return why
}

export function remove(id: string) {
  hold(id, null)
  store.change((posts) => posts.filter((p) => p.id !== id))
}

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
