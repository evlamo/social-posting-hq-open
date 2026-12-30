/** What a copy of this page changes to make it its own: the name, the link to its source, and the folder it is served from. */
export const NAME = 'Social Posting HQ'
/** What the first screen is called in a browser tab and in search results. */
export const TITLE = 'Video checker for Reels, Shorts and TikTok'
export const REPO = 'https://github.com/evlamo/social-posting-hq-open'
export const FOLDER = '/social-posting-hq-open/'

/** The name the saved list has had since version 1.0.0. The web version keeps it, so the lists people already have are found. */
const FIRST = 'social-posting-hq'

/** Browsers keep saved data per domain, not per folder. So the folder is part of the name, and two copies on one domain have two lists. */
export function keyFor(path: string): string {
  const folder = path.slice(0, path.lastIndexOf('/') + 1)
  return folder === '/social-posting-hq-open/' ? FIRST : `${FIRST}:${folder}`
}

/** The name of the saved list in this browser. Outside a browser there is no address, so the tests get the one of the web version. */
export const KEY = keyFor(globalThis.location?.pathname ?? '/social-posting-hq-open/')
