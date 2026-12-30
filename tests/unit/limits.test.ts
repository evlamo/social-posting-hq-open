import { describe, expect, test } from 'vitest'
import { aged, checkText, checkVideo, clock, countText, type Facts, lengthName, weight } from '../../src/checks.ts'
import { LIMITS, MAX, PLACE, type PlaceId, PLACES } from '../../src/limits.ts'
import { compose } from '../../src/text.ts'
import { facts } from './make.ts'

const see = (place: PlaceId, about: string, change: Partial<Facts>) => checkVideo(place, facts(change)).find((c) => c.about === about)?.state
const OFFICIAL = ['help.instagram.com', 'developers.facebook.com', 'support.google.com', 'developers.google.com', 'support.tiktok.com', 'developers.tiktok.com']
const n = (x: number) => x.toLocaleString('en-US')
const words = (caption: string, tags = '', title = 'T') => ({ title, caption, tags })
const check = (place: PlaceId, w: ReturnType<typeof words>) => checkText(place, compose(place, w), w).map((c) => `${c.about} ${c.state}`)

describe('the limits file', () => {
  test.each(Object.entries(LIMITS))('%s has a source and a date, and is confirmed only by the platform itself', (_, l) => {
    const host = new URL(l.source.url).hostname
    expect(l.checked).toMatch(/^2\d{3}-\d\d-\d\d$/)
    expect(OFFICIAL.includes(host)).toBe(l.confirmed)
    expect(l.source.kind === 'news').toBe(!l.confirmed)
  })
  test('the words say the same as the numbers', () => {
    expect(LIMITS.igCaption.says).toContain(n(MAX.igCaption))
    expect(LIMITS.igTags.says).toContain(n(MAX.igTags))
    expect(LIMITS.igPixels.says).toContain(n(MAX.igPixels))
    expect(LIMITS.igRate.says).toContain(n(MAX.igRate))
    expect(LIMITS.igLength.says).toContain(n(MAX.igSeconds / 60))
    expect(LIMITS.igReach.says).toContain(n(MAX.igReachSeconds / 60))
    expect(LIMITS.ytTitle.says).toContain(n(MAX.ytTitle))
    expect(LIMITS.ytText.says).toContain(n(MAX.ytText))
    expect(LIMITS.ytTags.says).toContain(n(MAX.ytTags))
    expect(LIMITS.ytLength.says).toContain(n(MAX.ytSeconds / 60))
    expect(LIMITS.ytBytes.says).toContain(n(MAX.ytBytes / 1e9))
    expect(LIMITS.ttCaption.says).toContain(n(MAX.ttCaption))
    expect(LIMITS.ttTags.says).toContain(n(MAX.ttTags))
    expect(LIMITS.ttPixels.says).toBe(`${MAX.ttShort} x ${MAX.ttLong} or higher`)
    expect(LIMITS.igLengthApi.says).toContain(`${MAX.igShortest} seconds`)
    expect(LIMITS.ttPixelsApi.says).toBe(`${MAX.ttSmallest} to ${n(MAX.ttBiggest)} pixels on each side`)
    expect(LIMITS.ttLength.says).toContain(n(MAX.ttSeconds / 60))
    expect(LIMITS.ttBytes.says).toContain(n(MAX.ttBytes / 1e9))
    expect(LIMITS.ttRate.says).toContain(`${MAX.ttSlowest} to ${MAX.ttFastest}`)
  })
  test('the upload pages are plain https links on the place\'s own site', () => {
    for (const p of PLACES) {
      const url = new URL(PLACE[p].opens)
      expect(url.protocol).toBe('https:')
      expect(PLACE[p].hosts.some((h) => url.hostname.endsWith(h))).toBe(true)
      expect(url.search).toBe('')
    }
  })
})

describe('the video', () => {
  test('a normal tall clip fits everywhere', () => {
    for (const p of PLACES) expect(checkVideo(p, facts()).filter((c) => c.state !== 'ok' && c.state !== 'open')).toEqual([])
  })
  test('nothing that could not be read counts as a pass, and nothing that could not be read stops a post', () => {
    const blank = facts({ width: null, height: null, seconds: null, rate: null, type: null, codec: null, sound: 'unknown' })
    for (const p of PLACES) for (const c of checkVideo(p, blank)) {
      if (c.about === 'File size') continue
      expect(c.state, `${p} ${c.about}`).toBe('unknown')
      expect(c.says).toMatch(/could not check/i)
    }
  })
  test('shape', () => {
    const wide = { width: 1920, height: 1080 }
    const square = { width: 1080, height: 1080 }
    expect(see('youtube', 'Shape', wide)).toBe('bad')
    expect(see('youtube', 'Shape', square)).toBe('ok')
    expect(see('youtube', 'Shape', { width: 1081, height: 1080 })).toBe('bad')
    expect(see('instagram', 'Shape', wide)).toBe('warn')
    expect(see('instagram', 'Shape', square)).toBe('warn')
    expect(see('instagram', 'Shape', { width: 720, height: 1280 })).toBe('ok')
    expect(see('instagram', 'Shape', { width: 1080, height: 2400 })).toBe('warn')
    // No rule was found, so it is no stop. It is no "Fits" either, and the person sees it without opening anything.
    expect(see('tiktok', 'Shape', wide)).toBe('warn')
    expect(see('tiktok', 'Shape', square)).toBe('open')
  })
  test('size', () => {
    expect(see('instagram', 'Picture size', { width: 720, height: 1280 })).toBe('ok')
    expect(see('instagram', 'Picture size', { width: 719, height: 1280 })).toBe('warn')
    expect(see('tiktok', 'Picture size', { width: 720, height: 1280 })).toBe('ok')
    expect(see('youtube', 'Picture size', { width: 100, height: 200 })).toBe('open')
  })
  test('TikTok\'s two pages disagree about size, so only what both refuse is a stop', () => {
    for (const [width, height] of [[720, 1279], [1080, 1080], [1082, 1080], [718, 1280], [480, 848], [360, 640], [640, 360]] as const)
      expect(see('tiktok', 'Picture size', { width, height }), `${width} x ${height}`).toBe('warn')
    expect(see('tiktok', 'Picture size', { width: 358, height: 640 })).toBe('bad')
    expect(see('tiktok', 'Picture size', { width: 1280, height: 720 })).toBe('ok')
    expect(see('tiktok', 'Picture size', { width: 2304, height: 4096 })).toBe('ok')
    expect(see('tiktok', 'Picture size', { width: 2304, height: 4098 })).toBe('warn')
  })
  test('Instagram names 3 seconds as the shortest, on its page for software only, so less is a warning', () => {
    expect(see('instagram', 'Length', { seconds: 3 })).toBe('ok')
    expect(see('instagram', 'Length', { seconds: 2.95 })).toBe('ok')
    expect(see('instagram', 'Length', { seconds: 1 })).toBe('warn')
    expect(see('tiktok', 'Length', { seconds: 1 })).toBe('ok')
  })
  test('length, at the limit and just past it', () => {
    expect(see('youtube', 'Length', { seconds: 180 })).toBe('ok')
    expect(see('youtube', 'Length', { seconds: 180.05 })).toBe('ok')
    expect(see('youtube', 'Length', { seconds: 180.5 })).toBe('bad')
    expect(see('instagram', 'Length', { seconds: 180 })).toBe('ok')
    expect(see('instagram', 'Length', { seconds: 181 })).toBe('warn')
    expect(see('instagram', 'Length', { seconds: 1200 })).toBe('warn')
    expect(see('instagram', 'Length', { seconds: 1201 })).toBe('bad')
    expect(see('tiktok', 'Length', { seconds: 1800 })).toBe('ok')
    expect(see('tiktok', 'Length', { seconds: 1801 })).toBe('bad')
  })
  test('file size', () => {
    expect(see('youtube', 'File size', { bytes: 256e9 })).toBe('ok')
    expect(see('youtube', 'File size', { bytes: 256e9 + 1 })).toBe('bad')
    expect(see('tiktok', 'File size', { bytes: 10e9 - 1 })).toBe('ok')
    expect(see('tiktok', 'File size', { bytes: 10e9 })).toBe('bad')
    expect(see('instagram', 'File size', { bytes: 1e9 })).toBe('open')
  })
  test('a file that holds less than it says is pointed out, and a small difference is not', () => {
    expect(see('tiktok', 'File', { seconds: 20, claimed: 20.4 })).toBeUndefined()
    expect(see('tiktok', 'File', { seconds: 20, claimed: null })).toBeUndefined()
    expect(see('tiktok', 'File', { seconds: 8, claimed: 20 })).toBe('warn')
  })
  test('a file with its end missing is pointed out, also when its length looks right', () => {
    for (const p of PLACES) expect(see(p, 'File', { cut: true })).toBe('warn')
    expect(see('tiktok', 'File', { cut: false })).toBeUndefined()
  })
  test('sound', () => {
    for (const p of PLACES) {
      expect(see(p, 'Sound', { sound: 'none' })).toBe('warn')
      expect(see(p, 'Sound', { sound: 'silent' })).toBe('warn')
      expect(see(p, 'Sound', { sound: 'unknown' })).toBe('unknown')
    }
  })
  test('file type, video format and frame rate', () => {
    expect(see('instagram', 'File type', { type: 'MOV' })).toBe('ok')
    expect(see('instagram', 'File type', { type: 'WebM' })).toBe('warn')
    expect(see('tiktok', 'File type', { type: 'MOV' })).toBe('warn')
    expect(see('tiktok', 'File type', { type: 'MKV' })).toBe('bad')
    expect(see('youtube', 'File type', { type: 'MKV' })).toBe('warn')
    expect(see('instagram', 'Video format', { codec: 'hevc' })).toBe('ok')
    expect(see('instagram', 'Video format', { codec: 'vp9' })).toBe('warn')
    expect(see('tiktok', 'Video format', { codec: 'vp9' })).toBe('ok')
    expect(see('tiktok', 'Video format', { codec: 'av1' })).toBe('warn')
    expect(see('instagram', 'Frame rate', { rate: 29.97 })).toBe('ok')
    expect(see('instagram', 'Frame rate', { rate: 24 })).toBe('warn')
    expect(see('tiktok', 'Frame rate', { rate: 23.976 })).toBe('ok')
    expect(see('tiktok', 'Frame rate', { rate: 120 })).toBe('warn')
  })
  test('a length that is a bit over a limit does not read like the limit', () => {
    expect(see('youtube', 'Length', { seconds: 180.6 })).toBe('bad')
    expect([lengthName(180.6), lengthName(180.11), lengthName(180), lengthName(180.05), lengthName(2.04), lengthName(3661.25)]).toEqual(['3:00.6', '3:00.1', '3:00', '3:00', '0:02', '1:01:01.2'])
  })
  test('a limit that was read more than six months ago says when', () => {
    expect(aged('ytShape', new Date('2027-06-28T12:00:00'))).toBe('')
    expect(aged('ytShape', new Date('2027-06-30T12:00:00'))).toBe('This limit was read in Dec 2026 and may have changed.')
    expect(aged(undefined, new Date('2030-01-01T12:00:00'))).toBe('')
  })
  test('lengths and sizes read well', () => {
    expect([clock(0.4), clock(59.9), clock(180), clock(3661)]).toEqual(['0:00', '0:59', '3:00', '1:01:01'])
    expect([weight(10), weight(84_720), weight(4_000_000), weight(1.5e9)]).toEqual(['1 KB', '85 KB', '4.0 MB', '1.50 GB'])
  })
})

describe('the text', () => {
  test('exactly at a limit is fine, one more is not', () => {
    expect(check('instagram', words('x'.repeat(2200)))).toEqual([])
    expect(check('instagram', words('x'.repeat(2201)))).toEqual(['Caption bad'])
    expect(check('tiktok', words('x'.repeat(2201)))).toEqual(['Caption bad'])
    expect(check('youtube', words('x'.repeat(5000)))).toEqual([])
    expect(check('youtube', words('x'.repeat(5001)))).toEqual(['Description bad'])
    expect(check('youtube', words('', '', 'x'.repeat(100)))).toEqual([])
    expect(check('youtube', words('', '', 'x'.repeat(101)))).toEqual(['Title bad'])
  })
  test('hashtags stop an Instagram post, but only warn for TikTok, where the limit is not confirmed', () => {
    expect(check('instagram', words('', 'a b c d e'))).toEqual([])
    expect(check('instagram', words('', 'a b c d e f'))).toEqual(['Hashtags bad'])
    expect(check('tiktok', words('', 'a b c d e f'))).toEqual(['Hashtags warn'])
    expect(check('youtube', words('', Array.from({ length: 60 }, (_, i) => `t${i}`).join(' ')))).toEqual([])
    expect(check('youtube', words('', Array.from({ length: 61 }, (_, i) => `t${i}`).join(' ')))).toEqual(['Hashtags bad'])
  })
  test('hashtags typed in the caption count too', () => {
    const e = compose('instagram', words('Look #one #two', 'three'))
    expect(countText('instagram', e).find((c) => c.about === 'Hashtags')?.used).toBe(3)
  })
  test('YouTube needs a title and refuses < and >', () => {
    expect(check('youtube', words('hi', '', ' '))).toEqual(['Title bad'])
    expect(check('youtube', words('a < b'))).toEqual(['Text bad'])
    expect(check('instagram', words('a < b', '', ''))).toEqual([])
  })
  test('a hashtag with a sign in it is pointed out', () => {
    expect(check('instagram', words('', 'new-york'))).toEqual(['Hashtags warn'])
    expect(check('instagram', words('', 'new_york café 東京'))).toEqual([])
  })
})
