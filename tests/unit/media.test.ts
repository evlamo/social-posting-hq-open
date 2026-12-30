import { expect, test } from 'vitest'
import { fingerprint } from '../../src/media.ts'

/** A file is read in parts of 8 MB. Most clips from a phone are bigger than one part. */
test('two files of 9 MB that differ in one byte have two fingerprints, wherever that byte is', async () => {
  const size = 9 * 1024 * 1024
  const print = (at?: number) => { const bytes = new Uint8Array(size).fill(7); if (at !== undefined) bytes[at] = 8; return fingerprint(new Blob([bytes])) }
  const prints = await Promise.all([print(), print(0), print(8 * 1024 * 1024 - 1), print(8 * 1024 * 1024), print(size - 1)])
  expect(new Set(prints).size).toBe(5)
  expect(await print()).toBe(prints[0])
})
