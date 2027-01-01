/**
 * Every platform limit the tool uses, in one place, with the page it came from and the day that page was read.
 * To correct a limit: change its number in MAX, then `source` and `checked`. The words here and in every message are built from that number.
 */
export const PLACES = ['instagram', 'youtube', 'tiktok'] as const
export type PlaceId = (typeof PLACES)[number]

type Source = {
  title: string
  url: string
  /** help: written for people who post. developer: written for software that posts. news: not the platform's own page. */
  kind: 'help' | 'developer' | 'news'
}

export type Limit = {
  place: PlaceId
  about: string
  says: string
  source: Source
  checked: string
  /** False when no page from the platform itself confirms it. An unconfirmed limit can warn. It never stops an approval. */
  confirmed: boolean
}

const READ = '2026-12-29'
const AGAIN = '2026-12-30'

const IG_SIZE: Source = { title: 'Reel size and aspect ratios on Instagram', url: 'https://help.instagram.com/1038071743007909', kind: 'help' }
const IG_LENGTH: Source = { title: 'Record a reel on Instagram', url: 'https://help.instagram.com/270963803047681', kind: 'help' }
const IG_TAGS: Source = { title: 'How to use hashtags on Instagram', url: 'https://help.instagram.com/351460621611097', kind: 'help' }
const IG_API: Source = { title: 'Instagram Platform, IG User Media', url: 'https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media', kind: 'developer' }
const YT_SHORTS: Source = { title: 'Understand three-minute YouTube Shorts', url: 'https://support.google.com/youtube/answer/15424877', kind: 'help' }
const YT_UPLOAD: Source = { title: 'Upload YouTube videos', url: 'https://support.google.com/youtube/answer/57407', kind: 'help' }
const YT_SIZE: Source = { title: 'Upload videos longer than 15 minutes', url: 'https://support.google.com/youtube/answer/71673', kind: 'help' }
const YT_TYPES: Source = { title: 'Supported YouTube file formats', url: 'https://support.google.com/youtube/troubleshooter/2888402', kind: 'help' }
const YT_TAGS: Source = { title: 'Find playlists and videos using hashtags', url: 'https://support.google.com/youtube/answer/6390658', kind: 'help' }
const YT_ENCODING: Source = { title: 'YouTube recommended upload encoding settings', url: 'https://support.google.com/youtube/answer/1722171', kind: 'help' }
const YT_API: Source = { title: 'YouTube Data API, Videos', url: 'https://developers.google.com/youtube/v3/docs/videos', kind: 'developer' }
const TT_WEB: Source = { title: 'Tools for creators (TikTok Studio on the web)', url: 'https://support.tiktok.com/en/using-tiktok/creating-videos/creator-tools-on-tiktok', kind: 'help' }
const TT_MEDIA: Source = { title: 'Content Posting API, Media Requirements', url: 'https://developers.tiktok.com/docs/en/content-posting-api-media-requirements', kind: 'developer' }
const TT_POST: Source = { title: 'Content Posting API, Direct Post', url: 'https://developers.tiktok.com/docs/en/content-posting-api-reference-direct-post', kind: 'developer' }
const TT_TAGS: Source = { title: 'Social Media Today, Aug 17, 2025', url: 'https://www.socialmediatoday.com/news/tiktok-implements-five-hashtag-limit-per-post/757857/', kind: 'news' }

const GB = 1e9
const MB = 1e6

/** The limits as numbers, for the code that compares and for every sentence that names one. */
export const MAX = {
  igCaption: 2200, igTags: 5, igWidest: 1.91, igTallest: 9 / 16, igPixels: 720, igRate: 30, igSeconds: 20 * 60, igReachSeconds: 3 * 60, igShortest: 3, igSlowest: 23, igFastest: 60, igApiBytes: 300 * MB,
  ytTitle: 100, ytText: 5000, ytTags: 60, ytSeconds: 3 * 60, ytBytes: 256 * GB,
  ttCaption: 2200, ttTags: 5, ttShort: 720, ttLong: 1280, ttSmallest: 360, ttBiggest: 4096, ttSeconds: 30 * 60, ttBytes: 10 * GB, ttSlowest: 23, ttFastest: 60,
} as const
export const num = (n: number) => n.toLocaleString('en-US')
export const minutes = (seconds: number) => `${num(seconds / 60)} minutes`
export const gb = (bytes: number) => `${num(bytes / GB)} GB`
/** The shape of a phone held upright, as people write it. */
export const TALLEST = `${MAX.igTallest * 16}:16`
export const TT_SIZE = `${MAX.ttShort} x ${MAX.ttLong}`

const list = <T extends Record<string, Limit>>(all: T): T => all

export const LIMITS = list({
  igCaption: { place: 'instagram', about: 'Caption', says: `${num(MAX.igCaption)} characters`, source: IG_API, checked: READ, confirmed: true },
  igTags: { place: 'instagram', about: 'Hashtags', says: `Up to ${MAX.igTags}`, source: IG_TAGS, checked: READ, confirmed: true },
  igShape: { place: 'instagram', about: 'Shape', says: `Between ${MAX.igWidest}:1 and ${TALLEST}`, source: IG_SIZE, checked: READ, confirmed: true },
  igFill: { place: 'instagram', about: 'Best shape', says: `${TALLEST}, to avoid cropping or blank space`, source: IG_API, checked: READ, confirmed: true },
  igPixels: { place: 'instagram', about: 'Picture size', says: `At least ${MAX.igPixels} pixels`, source: IG_SIZE, checked: READ, confirmed: true },
  igRate: { place: 'instagram', about: 'Frame rate', says: `At least ${MAX.igRate} a second`, source: IG_SIZE, checked: READ, confirmed: true },
  igLength: { place: 'instagram', about: 'Length', says: `Up to ${minutes(MAX.igSeconds)}`, source: IG_LENGTH, checked: READ, confirmed: true },
  igReach: { place: 'instagram', about: 'Length for new audiences', says: `Over ${minutes(MAX.igReachSeconds)} is not recommended to new audiences`, source: IG_LENGTH, checked: READ, confirmed: true },
  igTagsApi: { place: 'instagram', about: 'Hashtags, for software that posts', says: 'Up to 30', source: IG_API, checked: AGAIN, confirmed: true },
  igLengthApi: { place: 'instagram', about: 'Length, for software that posts', says: `${MAX.igShortest} seconds to 15 minutes`, source: IG_API, checked: AGAIN, confirmed: true },
  igRateApi: { place: 'instagram', about: 'Frame rate, for software that posts', says: `${MAX.igSlowest} to ${MAX.igFastest} a second`, source: IG_API, checked: AGAIN, confirmed: true },
  igBytesApi: { place: 'instagram', about: 'File size, for software that posts', says: `Up to ${num(MAX.igApiBytes / MB)} MB`, source: IG_API, checked: AGAIN, confirmed: true },
  igType: { place: 'instagram', about: 'File type', says: 'MP4 or MOV', source: IG_API, checked: READ, confirmed: true },
  igCodec: { place: 'instagram', about: 'Video format', says: 'H.264 or HEVC', source: IG_API, checked: READ, confirmed: true },

  ytTitle: { place: 'youtube', about: 'Title', says: `${num(MAX.ytTitle)} characters`, source: YT_UPLOAD, checked: READ, confirmed: true },
  ytText: { place: 'youtube', about: 'Description', says: `${num(MAX.ytText)} characters`, source: YT_UPLOAD, checked: READ, confirmed: true },
  ytSigns: { place: 'youtube', about: 'Title and description', says: 'No < or >', source: YT_API, checked: READ, confirmed: true },
  ytTags: { place: 'youtube', about: 'Hashtags', says: `Over ${MAX.ytTags} and all are ignored`, source: YT_TAGS, checked: READ, confirmed: true },
  ytShape: { place: 'youtube', about: 'Shape', says: 'Square or tall', source: YT_SHORTS, checked: READ, confirmed: true },
  ytLength: { place: 'youtube', about: 'Length', says: `Up to ${minutes(MAX.ytSeconds)}`, source: YT_SHORTS, checked: READ, confirmed: true },
  ytBytes: { place: 'youtube', about: 'File size', says: `Up to ${gb(MAX.ytBytes)}`, source: YT_SIZE, checked: READ, confirmed: true },
  ytType: { place: 'youtube', about: 'File type', says: 'MP4, MOV, WebM and others', source: YT_TYPES, checked: READ, confirmed: true },
  ytCodec: { place: 'youtube', about: 'Video format', says: 'H.264 recommended', source: YT_ENCODING, checked: READ, confirmed: true },

  ttCaption: { place: 'tiktok', about: 'Caption', says: `${num(MAX.ttCaption)} characters`, source: TT_POST, checked: READ, confirmed: true },
  ttTags: { place: 'tiktok', about: 'Hashtags', says: `Up to ${MAX.ttTags}`, source: TT_TAGS, checked: READ, confirmed: false },
  ttPixels: { place: 'tiktok', about: 'Picture size', says: `${TT_SIZE} or higher`, source: TT_WEB, checked: READ, confirmed: true },
  ttLength: { place: 'tiktok', about: 'Length', says: `Up to ${minutes(MAX.ttSeconds)}`, source: TT_WEB, checked: READ, confirmed: true },
  ttBytes: { place: 'tiktok', about: 'File size', says: `Less than ${gb(MAX.ttBytes)}`, source: TT_WEB, checked: READ, confirmed: true },
  ttType: { place: 'tiktok', about: 'File type', says: 'MP4 or WebM', source: TT_WEB, checked: READ, confirmed: true },
  ttPixelsApi: { place: 'tiktok', about: 'Picture size, for software that posts', says: `${MAX.ttSmallest} to ${num(MAX.ttBiggest)} pixels on each side`, source: TT_MEDIA, checked: AGAIN, confirmed: true },
  ttLengthApi: { place: 'tiktok', about: 'Length, for software that posts', says: 'Up to 10 minutes, and 3 or 5 for some accounts', source: TT_MEDIA, checked: AGAIN, confirmed: true },
  ttTypeApi: { place: 'tiktok', about: 'File type, for software that posts', says: 'MP4, WebM or MOV', source: TT_MEDIA, checked: READ, confirmed: true },
  ttCodec: { place: 'tiktok', about: 'Video format', says: 'H.264, HEVC, VP8 or VP9', source: TT_MEDIA, checked: READ, confirmed: true },
  ttRate: { place: 'tiktok', about: 'Frame rate', says: `${MAX.ttSlowest} to ${MAX.ttFastest} a second`, source: TT_MEDIA, checked: READ, confirmed: true },
})
export type LimitId = keyof typeof LIMITS

/** What the tool could not find on any page of the platform, said openly. */
export const NOT_FOUND: Record<PlaceId, string> = {
  instagram: 'a file size limit for posting by hand.',
  youtube: 'a smallest picture size for Shorts.',
  tiktok: 'a rule about shape. The hashtag limit comes from news reports.',
}

export type Place = {
  name: string
  short: string
  /** The site's own page for posting. A plain link, opened in a new tab. */
  opens: string
  how: (hasText: boolean, phone: boolean) => string
  textName: string
  hosts: string[]
  example: string
}

const addVideo = (hasText: boolean) => hasText ? 'Add the video, then paste the caption.' : 'Add the video.'
export const PLACE: Record<PlaceId, Place> = {
  instagram: {
    name: 'Instagram Reels', short: 'Instagram', opens: 'https://www.instagram.com/', textName: 'Caption',
    how: (hasText, phone) => phone ? addVideo(hasText) : `Choose Create, then Post. ${hasText ? 'Add the video and paste the caption.' : 'Add the video.'}`,
    hosts: ['instagram.com'], example: 'instagram.com/reel/...',
  },
  youtube: {
    name: 'YouTube Shorts', short: 'YouTube', opens: 'https://www.youtube.com/upload', textName: 'Description',
    how: (hasText) => hasText ? 'Add the video. Then copy the title and description here and paste them there, one at a time.' : 'Add the video. Then copy the title here and paste it there.',
    hosts: ['youtube.com', 'youtu.be'], example: 'youtube.com/shorts/...',
  },
  tiktok: {
    name: 'TikTok', short: 'TikTok', opens: 'https://www.tiktok.com/tiktokstudio/upload', how: addVideo, textName: 'Caption',
    hosts: ['tiktok.com'], example: 'tiktok.com/@you/video/...',
  },
}
