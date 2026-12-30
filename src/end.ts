/**
 * Is the end of a video file missing? MP4, MOV and WebM files say how long each of their parts is.
 * When the last part should run past the end of the file, the rest did not arrive.
 * True only when the file itself says so. A cut exactly between two parts, and other file types, can't be told.
 */
const BOXES = ['ftyp', 'styp', 'moov', 'mdat', 'moof', 'mfra', 'sidx', 'free', 'skip', 'wide', 'uuid', 'meta', 'pdin', 'pnot']

const at = async (file: Blob, from: number, count: number) => new Uint8Array(await file.slice(from, from + count).arrayBuffer())
const number = (bytes: Uint8Array) => bytes.reduce((n, b) => n * 256 + b, 0)

/** One box after the other: 4 bytes for its size, 4 for its name. Size 1 means the real size follows in 8 bytes, 0 means up to the end. */
async function mp4(file: Blob): Promise<boolean> {
  for (let from = 0; from + 8 <= file.size;) {
    const head = await at(file, from, 16)
    if (!BOXES.includes(String.fromCharCode(...head.subarray(4, 8)))) return false
    const short = number(head.subarray(0, 4))
    if (short === 0 || (short === 1 && head.length < 16)) return false
    const long = short === 1 ? number(head.subarray(8, 16)) : short
    if (long < 8) return false
    from += long
    if (from > file.size) return true
  }
  return false
}

/** A size in a WebM: the first byte tells how many bytes it has. All ones means the size is not known. */
function size(bytes: Uint8Array): { value: number; length: number } | null {
  const first = bytes[0]
  if (!first) return null
  const length = Math.clz32(first) - 23
  if (bytes.length < length) return null
  const rest = [first & (255 >> length), ...bytes.subarray(1, length)]
  const unknown = rest[0] === 255 >> length && rest.slice(1).every((b) => b === 255)
  return unknown ? null : { value: number(Uint8Array.from(rest)), length }
}

const starts = (bytes: Uint8Array, id: number[]) => id.every((b, i) => bytes[i] === b)

/** A short header first, then one long part that holds everything else. */
async function webm(file: Blob): Promise<boolean> {
  const header = size(await at(file, 4, 8))
  if (!header) return false
  const from = 4 + header.length + header.value
  const part = await at(file, from, 12)
  if (!starts(part, [0x18, 0x53, 0x80, 0x67])) return false
  const rest = size(part.subarray(4))
  return rest !== null && from + 4 + rest.length + rest.value > file.size
}

export const endMissing = async (file: Blob): Promise<boolean> => (starts(await at(file, 0, 4), [0x1a, 0x45, 0xdf, 0xa3]) ? webm(file) : mp4(file))
