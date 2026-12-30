import { describe, expect, test } from 'vitest'
import { endMissing } from '../../src/end.ts'

const u32 = (n: number) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
const name = (s: string) => [...s].map((c) => c.charCodeAt(0))
const zeros = (n: number) => Array.from({ length: n }, () => 0)
/** One box of an MP4: its size, its name, its inside. */
const box = (kind: string, inside: number, says = inside + 8) => [...u32(says), ...name(kind), ...zeros(inside)]
/** The same with its size in 8 bytes, for a part over 4 GB. */
const big = (says: number) => [...u32(1), ...name('mdat'), ...u32(0), ...u32(says), ...zeros(100)]
const file = (...parts: number[][]) => new Blob([new Uint8Array(parts.flat())])

describe('an MP4 or MOV says how long each part of it is', () => {
  test('a whole file', async () => {
    expect(await endMissing(file(box('ftyp', 8), box('moov', 40), box('mdat', 100)))).toBe(false)
    expect(await endMissing(file(box('ftyp', 8), box('mdat', 100), box('moov', 40)))).toBe(false)
  })
  test('a file that stops inside the picture and sound, by one byte or by many', async () => {
    const whole = file(box('ftyp', 8), box('moov', 40), box('mdat', 100))
    for (const less of [1, 50, 99]) expect(await endMissing(whole.slice(0, whole.size - less))).toBe(true)
  })
  test('a size written in 8 bytes', async () => {
    expect(await endMissing(file(box('ftyp', 8), big(116)))).toBe(false)
    expect(await endMissing(file(box('ftyp', 8), big(117)))).toBe(true)
  })
  test('size 0 means up to the end of the file, so it cannot be too short', async () =>
    expect(await endMissing(file(box('ftyp', 8), box('mdat', 100, 0)))).toBe(false))
  test('bytes after the last part that mean nothing are not a missing end', async () => {
    const whole = [box('ftyp', 8), box('moov', 40), box('mdat', 100)]
    expect(await endMissing(file(...whole, zeros(30)))).toBe(false)
    expect(await endMissing(file(...whole, zeros(3)))).toBe(false)
    expect(await endMissing(file(...whole, [255, 255, 255, 255, 1, 2, 3, 4, 5, 6]))).toBe(false)
  })
})

describe('a WebM says how long it is, or that it does not know', () => {
  const start = [0x1a, 0x45, 0xdf, 0xa3, 0x84, ...zeros(4)]
  const segment = (size: number[]) => [0x18, 0x53, 0x80, 0x67, ...size, ...zeros(100)]
  test('a whole one and a short one', async () => {
    expect(await endMissing(file(start, segment([0x80 + 100])))).toBe(false)
    expect(await endMissing(file(start, segment([0x80 + 101])))).toBe(true)
    expect(await endMissing(file(start, segment([0x01, 0, 0, 0, 0, 0, 0, 100])))).toBe(false)
    expect(await endMissing(file(start, segment([0x01, 0, 0, 0, 0, 0, 0, 101])))).toBe(true)
  })
  test('one made while recording does not say, so nothing is claimed', async () => {
    expect(await endMissing(file(start, segment([0xff])))).toBe(false)
    expect(await endMissing(file(start, segment([0x01, 255, 255, 255, 255, 255, 255, 255])))).toBe(false)
  })
})

test('anything else is left alone', async () => {
  for (const f of [file(), file(name('hello')), file(name('ID3 and then a lot of other things'))]) expect(await endMissing(f)).toBe(false)
})
