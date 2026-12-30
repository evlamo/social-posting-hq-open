import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { checkText, checkVideo, type Facts } from '../../src/checks.ts'
import { LIMITS, type LimitId, type PlaceId } from '../../src/limits.ts'
import { compose } from '../../src/text.ts'
import { facts } from './make.ts'

/**
 * Every sentence with a limit in it, written out once more by hand. The code builds them from the numbers in src/limits.ts.
 * So a number that is changed by mistake fails here. If a platform changed its limit, read its page first and then change the number there and the sentence here.
 */
const says = (place: PlaceId, about: string, change: Partial<Facts>) => checkVideo(place, facts(change)).find((c) => c.about === about)?.says
const typed = (place: PlaceId, caption: string, tags = '', title = 'T') => checkText(place, compose(place, { title, caption, tags }), { title, caption, tags }).map((c) => c.says)
const many = (n: number) => Array.from({ length: n }, (_, i) => `t${i}`).join(' ')

test('the Limits page', () => {
  expect(Object.fromEntries(Object.entries(LIMITS).map(([id, l]) => [id, l.says]))).toEqual({
    igCaption: '2,200 characters', igTags: 'Up to 5', igShape: 'Between 1.91:1 and 9:16', igFill: '9:16, to avoid cropping or blank space', igPixels: 'At least 720 pixels', igRate: 'At least 30 a second', igRateApi: '23 to 60 a second', igBytesApi: 'Up to 300 MB',
    igLength: 'Up to 20 minutes', igReach: 'Over 3 minutes is not recommended to new audiences', igTagsApi: 'Up to 30', igLengthApi: '3 seconds to 15 minutes', igType: 'MP4 or MOV', igCodec: 'H.264 or HEVC',
    ytTitle: '100 characters', ytText: '5,000 characters', ytSigns: 'No < or >', ytTags: 'Over 60 and all are ignored', ytShape: 'Square or tall', ytLength: 'Up to 3 minutes', ytBytes: 'Up to 256 GB', ytType: 'MP4, MOV, WebM and others', ytCodec: 'H.264 recommended',
    ttCaption: '2,200 characters', ttTags: 'Up to 5', ttPixels: '720 x 1280 or higher', ttLength: 'Up to 30 minutes', ttBytes: 'Less than 10 GB', ttType: 'MP4 or WebM', ttPixelsApi: '360 to 4,096 pixels on each side',
    ttLengthApi: 'Up to 10 minutes, and 3 or 5 for some accounts', ttTypeApi: 'MP4, WebM or MOV', ttCodec: 'H.264, HEVC, VP8 or VP9', ttRate: '23 to 60 a second',
  } satisfies Record<LimitId, string>)
})

describe('the messages', () => {
  test('about the picture', () => {
    expect(says('instagram', 'Shape', { width: 2000, height: 1000 })).toBe('Very wide. Instagram takes up to 1.91:1, so it may be cropped.')
    expect(says('instagram', 'Shape', { width: 1080, height: 2400 })).toBe('Taller than 9:16. Instagram may crop it.')
    expect(says('instagram', 'Shape', { width: 1080, height: 1080 })).toBe('Square. Instagram may crop it or leave blank space. 9:16 fills the screen.')
    expect(says('instagram', 'Shape', {})).toBe('9:16. Fits.')
    expect(says('tiktok', 'Shape', { width: 1920, height: 1080 })).toBe('Wide. TikTok gives no rule we could find.')
    expect(says('instagram', 'Picture size', { width: 360, height: 640 })).toBe('Small. Instagram asks for at least 720 pixels, so it may look blurry.')
    expect(says('tiktok', 'Picture size', { width: 200, height: 640 })).toBe('Too small. TikTok needs at least 360 pixels on each side.')
    expect(says('tiktok', 'Picture size', { width: 360, height: 640 })).toBe('TikTok asks for 720 x 1280 or higher on its website, but takes smaller ones elsewhere. It may be refused.')
    expect(says('tiktok', 'Picture size', { width: 2304, height: 4098 })).toBe('Over 4,096 pixels. One of TikTok\'s pages stops there, so it may be refused.')
  })
  test('about length and size', () => {
    expect(says('youtube', 'Length', { seconds: 190 })).toBe('Too long. A Short can be 3 minutes at most.')
    expect(says('tiktok', 'Length', { seconds: 1900 })).toBe('Too long. TikTok takes up to 30 minutes.')
    expect(says('instagram', 'Length', { seconds: 1300 })).toBe('Too long. A reel can be 20 minutes at most.')
    expect(says('instagram', 'Length', { seconds: 190 })).toBe('Over 3 minutes. Instagram will not recommend it to new audiences.')
    expect(says('instagram', 'Length', { seconds: 1 })).toBe('Under 3 seconds. Instagram may refuse it, because one of its pages gives 3 seconds as the shortest.')
    expect(says('youtube', 'File size', { bytes: 300e9 })).toBe('Too big. YouTube takes up to 256 GB.')
    expect(says('tiktok', 'File size', { bytes: 10e9 })).toBe('Too big. TikTok takes less than 10 GB.')
  })
  test('about frame rate', () => {
    expect(says('instagram', 'Frame rate', { rate: 24 })).toBe('Instagram asks for at least 30 frames a second. Its page for software takes 23 to 60. It may look less smooth. You can still post it.')
    expect(says('instagram', 'Frame rate', { rate: 15 })).toBe('Instagram asks for at least 30 frames a second. Its page for software takes 23 to 60. It may look less smooth, or be refused.')
    expect(says('tiktok', 'Frame rate', { rate: 120 })).toBe('TikTok lists 23 to 60 frames a second.')
  })
  test('about the file type', () => {
    expect(says('tiktok', 'File type', { type: 'MOV' })).toBe('TikTok lists MP4 and WebM for its website, not MOV. Another of its pages does list MOV. If the website refuses it, save the video as MP4.')
  })
  test('about the text', () => {
    expect(typed('instagram', 'x'.repeat(2201))).toEqual(['1 character too long.'])
    expect(typed('instagram', '', many(7))).toEqual(['2 too many. Instagram allows 5.'])
    expect(typed('youtube', '', many(61))).toEqual(['1 too many. YouTube ignores them all above 60.'])
    expect(typed('tiktok', '', many(6))).toEqual(['This has 6. TikTok may allow only 5. That comes from news reports, not from TikTok.'])
  })
})

test('the docs do not repeat a list of limits that nobody would keep up to date', () => {
  const docs = readFileSync(new URL('../../docs/reference.md', import.meta.url), 'utf8')
  expect(docs).toContain('https://evlamo.github.io/social-posting-hq-open/#/limits')
  // The one table that is left explains where two pages of a platform disagree. It has to say what the Limits page says.
  const table = docs.split('\n').filter((l) => /^\| (TikTok|Instagram), /.test(l)).map((l) => [...l.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)].map(([, words, url]) => ({ words, url })))
  const known = Object.values(LIMITS).map((l) => ({ words: l.says, url: l.source.url }))
  expect(table.length).toBeGreaterThanOrEqual(5)
  for (const row of table) for (const cell of row) expect(known).toContainEqual(cell)
  expect(docs.split('\n').filter((l) => /^\| .*https:/.test(l) && !/^\| (TikTok|Instagram), |^\| Open /.test(l))).toEqual([])
})
