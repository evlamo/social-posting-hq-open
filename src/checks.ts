import { gb, type LimitId, LIMITS, MAX, minutes, num, PLACE, type PlaceId, TALLEST, TT_SIZE } from './limits.ts'
import { brokenTags, countTags, type Exact, size, type Words } from './text.ts'

/** What could be read from the video file. Null means it could not be read, and is never treated as fine. */
export type Facts = {
  name: string
  bytes: number
  /** Proof that a file is the same one: a SHA-256 made from every byte. See media.ts. */
  print: string
  width: number | null
  height: number | null
  seconds: number | null
  /** The length the file gives for itself. When it holds much less than that, part of it is missing. */
  claimed: number | null
  /** The file itself says that its end is missing. See end.ts. Left out in lists saved before this was checked. */
  cut?: boolean
  rate: number | null
  type: string | null
  codec: string | null
  sound: 'yes' | 'silent' | 'none' | 'unknown'
}

/** ok: fits. warn: allowed, worth knowing. bad: outside the place's limit. unknown: could not check. open: the place gives no limit. */
export type State = 'ok' | 'warn' | 'bad' | 'unknown' | 'open'
export type Check = { about: string; state: State; says: string; limit?: LimitId }

const CODECS: Record<string, string> = { avc: 'H.264', hevc: 'HEVC', vp8: 'VP8', vp9: 'VP9', av1: 'AV1', prores: 'ProRes' }
export const codecName = (c: string | null) => (c ? CODECS[c] ?? c : null)

export function clock(seconds: number) {
  const s = Math.floor(seconds)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`
}
/** For the length on screen. A bit over a limit must not read like the limit itself, so what is left of a second is shown. */
export function lengthName(seconds: number) {
  const tenths = Math.floor(seconds * 10 + 1e-6) % 10
  return `${clock(seconds)}${tenths ? `.${tenths}` : ''}`
}
export function weight(bytes: number) {
  if (bytes < 1e6) return `${Math.max(1, Math.round(bytes / 1e3))} KB`
  return bytes < 1e9 ? `${(bytes / 1e6).toFixed(1)} MB` : `${(bytes / 1e9).toFixed(2)} GB`
}
export const rateName = (r: number) => String(Math.round(r * 100) / 100)

/** A file can run a few hundredths of a second over because its last frame or sound block does. */
const SLACK = 0.1
/** A frame rate of 29.97 is what cameras call 30. */
const NEAR = 0.05
const cannot = (about: string, limit?: LimitId): Check => ({ about, state: 'unknown', says: 'Could not check.', limit })
const over = (n: number, max: number) => n > max + SLACK

function shape(place: PlaceId, f: Facts): Check {
  const about = 'Shape'
  if (!f.width || !f.height) return cannot(about, place === 'youtube' ? 'ytShape' : place === 'instagram' ? 'igShape' : undefined)
  const r = f.width / f.height
  const word = r > 1.01 ? 'Wide' : r < 0.99 ? 'Tall' : 'Square'
  if (place === 'youtube') return r > 1 ? { about, state: 'bad', says: 'Wide. A Short has to be square or tall.', limit: 'ytShape' } : { about, state: 'ok', says: `${word}. Fits.`, limit: 'ytShape' }
  if (place === 'tiktok') return { about, state: word === 'Wide' ? 'warn' : 'open', says: `${word}. TikTok gives no rule we could find.` }
  if (r > MAX.igWidest + 0.01) return { about, state: 'warn', says: `Very wide. Instagram takes up to ${MAX.igWidest}:1, so it may be cropped.`, limit: 'igShape' }
  if (r < MAX.igTallest - 0.005) return { about, state: 'warn', says: `Taller than ${TALLEST}. Instagram may crop it.`, limit: 'igShape' }
  if (r > MAX.igTallest + 0.005) return { about, state: 'warn', says: `${word}. Instagram may crop it or leave blank space. ${TALLEST} fills the screen.`, limit: 'igFill' }
  return { about, state: 'ok', says: `${TALLEST}. Fits.`, limit: 'igFill' }
}

function pixels(place: PlaceId, f: Facts): Check {
  const about = 'Picture size'
  const limit = place === 'instagram' ? 'igPixels' : place === 'tiktok' ? 'ttPixels' : undefined
  if (!f.width || !f.height) return cannot(about, limit)
  const short = Math.min(f.width, f.height)
  const long = Math.max(f.width, f.height)
  if (place === 'youtube') return { about, state: 'open', says: 'YouTube gives no smallest size for Shorts that we could find.' }
  if (place === 'instagram') return short < MAX.igPixels ? { about, state: 'warn', says: `Small. Instagram asks for at least ${MAX.igPixels} pixels, so it may look blurry.`, limit } : { about, state: 'ok', says: 'Fits.', limit }
  // TikTok's two pages disagree: the web upload page asks for more than the page for software. Only what both refuse is a stop.
  if (short < MAX.ttSmallest) return { about, state: 'bad', says: `Too small. TikTok needs at least ${MAX.ttSmallest} pixels on each side.`, limit: 'ttPixelsApi' }
  if (short < MAX.ttShort || long < MAX.ttLong) return { about, state: 'warn', says: `TikTok asks for ${TT_SIZE} or higher on its website, but takes smaller ones elsewhere. It may be refused.`, limit }
  if (long > MAX.ttBiggest) return { about, state: 'warn', says: `Over ${num(MAX.ttBiggest)} pixels. One of TikTok's pages stops there, so it may be refused.`, limit: 'ttPixelsApi' }
  return { about, state: 'ok', says: 'Fits.', limit }
}

function length(place: PlaceId, f: Facts): Check {
  const about = 'Length'
  const limit = place === 'instagram' ? 'igLength' : place === 'youtube' ? 'ytLength' : 'ttLength'
  if (!f.seconds) return cannot(about, limit)
  if (place === 'youtube' && over(f.seconds, MAX.ytSeconds)) return { about, state: 'bad', says: `Too long. A Short can be ${minutes(MAX.ytSeconds)} at most.`, limit }
  if (place === 'tiktok' && over(f.seconds, MAX.ttSeconds)) return { about, state: 'bad', says: `Too long. TikTok takes up to ${minutes(MAX.ttSeconds)}.`, limit }
  if (place === 'instagram' && over(f.seconds, MAX.igSeconds)) return { about, state: 'bad', says: `Too long. A reel can be ${minutes(MAX.igSeconds)} at most.`, limit }
  if (place === 'instagram' && over(f.seconds, MAX.igReachSeconds)) return { about, state: 'warn', says: `Over ${minutes(MAX.igReachSeconds)}. Instagram will not recommend it to new audiences.`, limit: 'igReach' }
  if (place === 'instagram' && f.seconds < MAX.igShortest - SLACK) return { about, state: 'warn', says: `Under ${MAX.igShortest} seconds. Instagram may refuse it, because one of its pages gives ${MAX.igShortest} seconds as the shortest.`, limit: 'igLengthApi' }
  return { about, state: 'ok', says: 'Fits.', limit }
}

function fileSize(place: PlaceId, f: Facts): Check {
  const about = 'File size'
  if (place === 'instagram') return { about, state: 'open', says: 'Instagram gives no limit for posting by hand that we could find.' }
  if (place === 'youtube') return f.bytes > MAX.ytBytes ? { about, state: 'bad', says: `Too big. YouTube takes up to ${gb(MAX.ytBytes)}.`, limit: 'ytBytes' } : { about, state: 'ok', says: 'Fits.', limit: 'ytBytes' }
  return f.bytes >= MAX.ttBytes ? { about, state: 'bad', says: `Too big. TikTok takes less than ${gb(MAX.ttBytes)}.`, limit: 'ttBytes' } : { about, state: 'ok', says: 'Fits.', limit: 'ttBytes' }
}

function whole(f: Facts): Check | null {
  const about = 'File'
  if (f.claimed && f.seconds && f.claimed > f.seconds * 1.05 + 0.5) return { about, state: 'warn', says: `This file seems to stop early. It should run ${clock(f.claimed)} and holds ${clock(f.seconds)}. Save or download it again.` }
  return f.cut ? { about, state: 'warn', says: 'The end of this file is missing. Save or download it again.' } : null
}

function sound(f: Facts): Check {
  const about = 'Sound'
  if (f.sound === 'none') return { about, state: 'warn', says: 'This video has no sound.' }
  if (f.sound === 'silent') return { about, state: 'warn', says: 'There is a sound track, but it is silent.' }
  if (f.sound === 'unknown') return { about, state: 'unknown', says: 'There is a sound track. Could not check if you can hear it.' }
  return { about, state: 'ok', says: 'Has sound.' }
}

function type(place: PlaceId, f: Facts): Check {
  const about = 'File type'
  const limit = place === 'instagram' ? 'igType' : place === 'youtube' ? 'ytType' : 'ttType'
  if (!f.type) return cannot(about, limit)
  const fits: Check = { about, state: 'ok', says: 'Fits.', limit }
  if (f.type === 'MP4') return fits
  if (place === 'youtube') return f.type === 'MOV' || f.type === 'WebM' ? fits : { about, state: 'warn', says: `${f.type} is not on YouTube's list. Save the video as MP4 to be safe.`, limit }
  if (place === 'instagram') return f.type === 'MOV' ? fits : { about, state: 'warn', says: `Instagram lists MP4 and MOV, not ${f.type}. Save the video as MP4 to be safe.`, limit }
  if (f.type === 'WebM') return fits
  // TikTok's two pages disagree about MOV: the web upload page leaves it out, the page for software lists it.
  if (f.type === 'MOV') return { about, state: 'warn', says: 'TikTok lists MP4 and WebM for its website, not MOV. Another of its pages does list MOV. If the website refuses it, save the video as MP4.', limit }
  return { about, state: 'bad', says: `TikTok takes MP4 or WebM, not ${f.type}.`, limit }
}

function codec(place: PlaceId, f: Facts): Check {
  const about = 'Video format'
  const limit = place === 'instagram' ? 'igCodec' : place === 'youtube' ? 'ytCodec' : 'ttCodec'
  if (!f.codec) return cannot(about, limit)
  const name = codecName(f.codec)
  const fits: Check = { about, state: 'ok', says: 'Fits.', limit }
  if (f.codec === 'avc') return fits
  if (place === 'youtube') return { about, state: 'warn', says: `YouTube recommends H.264. This is ${name}.`, limit }
  const listed = place === 'instagram' ? ['hevc'] : ['hevc', 'vp8', 'vp9']
  if (listed.includes(f.codec)) return fits
  return { about, state: 'warn', says: `${name} is not on ${PLACE[place].short}'s list. Save the video as H.264 to be safe.`, limit }
}

function rate(place: PlaceId, f: Facts): Check | null {
  if (place === 'youtube') return null
  const about = 'Frame rate'
  const limit = place === 'instagram' ? 'igRate' : 'ttRate'
  if (!f.rate) return cannot(about, limit)
  if (place === 'instagram') return f.rate < MAX.igRate - NEAR ? { about, state: 'warn', says: `Instagram asks for at least ${MAX.igRate} frames a second. Its page for software takes ${MAX.igSlowest} to ${MAX.igFastest}. It may look less smooth${f.rate < MAX.igSlowest - NEAR ? ', or be refused.' : '. You can still post it.'}`, limit } : { about, state: 'ok', says: 'Fits.', limit }
  return f.rate < MAX.ttSlowest - NEAR || f.rate > MAX.ttFastest + NEAR ? { about, state: 'warn', says: `TikTok lists ${MAX.ttSlowest} to ${MAX.ttFastest} frames a second.`, limit } : { about, state: 'ok', says: 'Fits.', limit }
}

/** Platforms change their limits. Half a year after a limit was read, a stop says when that was. */
export function aged(id: LimitId | undefined, now: Date): string {
  if (!id) return ''
  const read = new Date(`${LIMITS[id].checked}T12:00:00`)
  const old = new Date(read)
  old.setMonth(old.getMonth() + 6)
  return now < old ? '' : `This limit was read in ${read.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })} and may have changed.`
}

export const checkVideo = (place: PlaceId, f: Facts): Check[] =>
  [whole(f), shape(place, f), pixels(place, f), length(place, f), fileSize(place, f), sound(f), type(place, f), codec(place, f), rate(place, f)].filter((c) => c !== null)

export type Count = { about: string; used: number; max: number; limit: LimitId; state: State }

const one = (about: string, used: number, max: number, limit: LimitId, past: State = 'bad'): Count => ({ about, used, max, limit, state: used > max ? past : 'ok' })

/** The live counts beside the text. */
export function countText(place: PlaceId, e: Exact): Count[] {
  if (place === 'youtube') return [
    one('Title', size(e.title), MAX.ytTitle, 'ytTitle'),
    one('Description', size(e.text), MAX.ytText, 'ytText'),
    one('Hashtags', countTags(`${e.title}\n${e.text}`), MAX.ytTags, 'ytTags'),
  ]
  if (place === 'instagram') return [one('Caption', size(e.text), MAX.igCaption, 'igCaption'), one('Hashtags', countTags(e.text), MAX.igTags, 'igTags')]
  return [one('Caption', size(e.text), MAX.ttCaption, 'ttCaption'), one('Hashtags', countTags(e.text), MAX.ttTags, 'ttTags', 'warn')]
}

/** What is wrong with the text, in words. Empty when nothing is. */
export function checkText(place: PlaceId, e: Exact, w: Words): Check[] {
  const out: Check[] = []
  for (const c of countText(place, e)) {
    if (c.state === 'ok') continue
    const more = num(c.used - c.max)
    if (place === 'tiktok' && c.about === 'Hashtags') out.push({ about: c.about, state: 'warn', says: `This has ${c.used}. TikTok may allow only ${MAX.ttTags}. That comes from news reports, not from TikTok.`, limit: c.limit })
    else if (c.about === 'Hashtags') out.push({ about: c.about, state: c.state, says: `${more} too many. ${place === 'youtube' ? `YouTube ignores them all above ${MAX.ytTags}.` : `Instagram allows ${MAX.igTags}.`}`, limit: c.limit })
    else out.push({ about: c.about, state: c.state, says: `${more} ${c.used - c.max === 1 ? 'character' : 'characters'} too long.`, limit: c.limit })
  }
  if (place === 'youtube' && !e.title) out.push({ about: 'Title', state: 'bad', says: 'YouTube needs a title.' })
  if (place === 'youtube' && /[<>]/.test(e.title + e.text)) out.push({ about: 'Text', state: 'bad', says: 'YouTube does not allow < or >.', limit: 'ytSigns' })
  const broken = brokenTags(w.tags)
  if (broken.length) out.push({ about: 'Hashtags', state: 'warn', says: `${broken.join(' ')} may be cut short. Use only letters, numbers and _.` })
  return out
}
