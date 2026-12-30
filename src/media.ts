import { AudioSampleSink, BlobSource, FLAC, Input, type InputAudioTrack, MATROSKA, MP3, MP4, MPEG_TS, OGG, QTFF, WAVE, WEBM } from 'mediabunny'
import type { Facts } from './checks.ts'
import { endMissing } from './end.ts'

/** Playlist formats are left out on purpose: a playlist can point to other addresses, and nothing here may load from outside. */
const FORMATS = [MP4, QTFF, WEBM, MATROSKA, MPEG_TS, MP3, WAVE, OGG, FLAC]
const PART = 8 * 1024 * 1024
/** How long to listen for a first sound before saying it could not be checked. */
const LISTEN_MS = 8000
/** About -60 dB. Quieter than this is silence to a person. */
const QUIET = 0.001

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')

/**
 * A fingerprint made from every byte. The file is read in 8 MB parts, each part gets a SHA-256, and the list of those gets one more.
 * That keeps memory small for any size of file. It is not the same number as a plain SHA-256 of the file.
 */
export async function fingerprint(file: Blob, progress?: (done: number) => void): Promise<string> {
  const parts: Uint8Array[] = []
  for (let at = 0; at < file.size; at += PART) {
    parts.push(new Uint8Array(await crypto.subtle.digest('SHA-256', await file.slice(at, at + PART).arrayBuffer())))
    progress?.(Math.min(1, (at + PART) / file.size))
  }
  const all = new Uint8Array(parts.length * 32)
  parts.forEach((p, i) => all.set(p, i * 32))
  return hex(await crypto.subtle.digest('SHA-256', all))
}

const NAMES: Record<string, string> = { 'video/mp4': 'MP4', 'video/quicktime': 'MOV', 'video/webm': 'WebM', 'video/x-matroska': 'MKV', 'video/mp2t': 'MPEG-TS' }

/** Can a person hear something? Listens until the first sound. "unknown" when this browser cannot play the sound format. */
async function listen(track: InputAudioTrack): Promise<Facts['sound']> {
  try {
    if (!(await track.canDecode())) return 'unknown'
    const until = Date.now() + LISTEN_MS
    let heard = 0
    for await (const s of new AudioSampleSink(track).samples()) {
      try {
        const flat = new Float32Array(s.numberOfFrames)
        for (let c = 0; c < s.numberOfChannels; c++) {
          s.copyTo(flat, { planeIndex: c, format: 'f32-planar' })
          if (flat.some((x) => Math.abs(x) > QUIET)) return 'yes'
        }
        heard += s.numberOfFrames
      } finally { s.close() }
      if (Date.now() > until) return 'unknown'
    }
    return heard ? 'silent' : 'unknown'
  } catch { return 'unknown' }
}

const orNull = async <T>(p: Promise<T | null>): Promise<T | null> => { try { return await p } catch { return null } }
const real = (n: number | null) => (n !== null && Number.isFinite(n) && n > 0 ? n : null)

export type Read = { facts: Facts } | { why: string }

/** Reads what a video file is, on this device. It looks inside the file and does not believe its name. */
export async function readVideo(file: File, progress?: (done: number) => void): Promise<Read> {
  if (!file.size) return { why: `${file.name} is empty.` }
  const input = new Input({ source: new BlobSource(file), formats: FORMATS })
  try {
    const kind = await orNull(input.getFormat())
    if (!kind) return { why: `${file.name} is not a video this page can read. Choose an MP4, MOV or WebM file.` }
    let picture, sound
    try { [picture, sound] = [await input.getPrimaryVideoTrack(), await input.getPrimaryAudioTrack()] } catch { return { why: `${file.name} looks damaged or unfinished. Save it from your video editor again.` } }
    if (!picture) return { why: `${file.name} has no picture in it. Choose a video.` }

    const width = real(await orNull(picture.getDisplayWidth()))
    const height = real(await orNull(picture.getDisplayHeight()))
    const seconds = real(await orNull(input.computeDuration()))
    const claimed = real(await orNull(input.getDurationFromMetadata()))
    const speed = await orNull(picture.computeFrameRateMetrics())
    const facts: Facts = {
      name: file.name, bytes: file.size, print: '', width, height, seconds, claimed, cut: await endMissing(file),
      rate: real(speed && speed.probedPacketCount > 1 ? speed.bestGuessFrameRate : null),
      type: NAMES[kind.mimeType] ?? kind.name, codec: await orNull(picture.getCodec()), sound: sound ? await listen(sound) : 'none',
    }
    facts.print = await fingerprint(file, progress)
    return { facts }
  } catch {
    return { why: `${file.name} could not be read. If it was moved or changed, choose it again.` }
  } finally { input.dispose() }
}
