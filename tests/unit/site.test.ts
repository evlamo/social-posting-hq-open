import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { FOLDER, keyFor } from '../../src/site.ts'
import { Store } from '../../src/storage.ts'

/** Browsers keep saved data per domain, so every folder on it needs a name of its own. */
test('the web version still uses the name its saved lists have had from the start', () => {
  expect(FOLDER).toBe('/social-posting-hq-open/')
  expect(keyFor('/social-posting-hq-open/')).toBe('social-posting-hq')
  expect(keyFor('/social-posting-hq-open/index.html')).toBe('social-posting-hq')
})
test('two copies on one domain have two names, and neither is the one of the web version', () => {
  const names = ['/client-a/', '/client-b/', '/', '/client-a/posts/', FOLDER].map(keyFor)
  expect(new Set(names).size).toBe(names.length)
  expect(keyFor('/client-a/index.html')).toBe(keyFor('/client-a/'))
})
test('a list saved by the version before is found under that name', () => {
  const list = readFileSync(new URL('../old/list-1.1.0.json', import.meta.url), 'utf8')
  const data = new Map([['social-posting-hq', list]])
  const box = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) }
  expect(new Store(() => box).get().posts.length).toBe(JSON.parse(list).posts.length)
})
