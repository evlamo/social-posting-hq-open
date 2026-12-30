import type { PlaceId } from './limits.ts'

export type Words = { title: string; caption: string; tags: string }
export type Exact = { title: string; text: string }

/** The most one field takes, far above any platform limit. The fields refuse more, and reading a saved list allows exactly this. */
export const LONGEST = 100_000
export const LONGEST_LINK = 5000

const tidy = (s: string) => s.replace(/\r\n?/g, '\n').trim()

/**
 * The length the way JavaScript and TikTok's own page count it, in UTF-16 units. A plain letter is 1, most emoji are 2 or more.
 * Instagram and YouTube do not say how they count emoji, so this takes the count that can only be too high, never too low.
 */
export const size = (s: string) => s.length

/** Reads hashtags however they were typed: with or without #, split by spaces, commas or new lines. Repeats are dropped. */
export function readTags(raw: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of raw.split(/[\s,，、;#＃]+/u)) {
    const key = part.toLowerCase()
    if (!part || seen.has(key)) continue
    seen.add(key)
    out.push(`#${part}`)
  }
  return out
}

/** Hashtags with a sign inside, such as #new-york. A sign ends a hashtag, so it would come out as #new. */
export const brokenTags = (raw: string) => readTags(raw).filter((t) => /[!-/:-@[-^`{-~]/.test(t.slice(1)))

/** The hashtags anywhere in a text, without their #. The part after # in a web address is not one. */
const tagsIn = (text: string) => text.split(/\s+/).filter((word) => !/:\/\/|^www\./i.test(word)).flatMap((word) => word.match(/[#＃][\p{L}\p{M}\p{N}_\p{Extended_Pictographic}]+/gu)?.map((t) => t.slice(1)) ?? [])
export const countTags = (text: string) => tagsIn(text).length

/** The hashtags of the field: `added` go under the caption, `there` stand in the caption already and would count twice. */
export function tagsOf(w: Words): { added: string[]; there: string[] } {
  const inside = new Set(tagsIn(w.caption).map((t) => t.toLowerCase()))
  const all = readTags(w.tags)
  const has = (t: string) => inside.has(t.slice(1).toLowerCase())
  return { added: all.filter((t) => !has(t)), there: all.filter(has) }
}

/**
 * Exactly what gets copied for a place. Only YouTube has a title of its own.
 * `twice` is how it was before version 1.2.0: a hashtag in the caption and in the field went out two times. Only old approvals need it.
 */
export function compose(place: PlaceId, w: Words, twice = false): Exact {
  const text = [tidy(w.caption), (twice ? readTags(w.tags) : tagsOf(w).added).join(' ')].filter(Boolean).join('\n\n')
  return { title: place === 'youtube' ? tidy(w.title).replace(/\s+/g, ' ') : '', text }
}
