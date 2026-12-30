import { readFileSync } from 'node:fs'
import { afterEach, expect, test, vi } from 'vitest'
import { STORE } from '../../src/site.ts'
import { Store } from '../../src/storage.ts'

const list = readFileSync(new URL('../old/list-1.1.0.json', import.meta.url), 'utf8')
const shared = () => {
  const data = new Map<string, string>()
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) }
}
afterEach(() => { vi.unstubAllGlobals(); vi.doUnmock('../../src/site.ts'); vi.resetModules() })

test('the name of the saved list is the one it has had since version 1.0.0', () => {
  expect(STORE).toBe('social-posting-hq')
})
test('a list saved by the version before is found under that name', () => {
  const box = shared()
  box.data.set('social-posting-hq', list)
  expect(new Store(() => box).get().posts.length).toBe(JSON.parse(list).posts.length)
})
test('the name does not come from the address, so a page that moves to another folder still finds its list', async () => {
  for (const pathname of ['/client-a/', '/', '/social-posting-hq-open/index.html']) {
    vi.resetModules()
    vi.stubGlobal('location', { pathname, href: `https://example.com${pathname}`, search: '', hash: '' })
    expect((await import('../../src/storage.ts')).KEY).toBe('social-posting-hq')
  }
})
test('two copies with their own name in src/site.ts do not see each other on one domain', async () => {
  const box = shared()
  const copy = async (name: string) => {
    vi.resetModules()
    vi.doMock('../../src/site.ts', async (real) => ({ ...(await real<object>()), STORE: name }))
    const own = await import('../../src/storage.ts')
    return { ...own, store: new own.Store(() => box) }
  }
  box.data.set('client-a', list)
  const a = await copy('client-a')
  const b = await copy('client-b')
  expect(a.store.get().posts.length).toBe(JSON.parse(list).posts.length)
  expect(b.store.get().posts).toEqual([])
  const names = [a, b].flatMap((c) => [c.KEY, c.ASIDE, c.SAVED])
  expect(new Set(names).size).toBe(names.length)
  // What "Delete everything" does in one of them.
  b.store.change(() => [])
  expect(box.data.has('client-b')).toBe(true)
  expect(box.data.get('client-a')).toBe(list)
})
