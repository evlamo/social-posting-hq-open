/**
 * Makes the small test clips with ffmpeg: test patterns and tones, nothing downloaded. They go to tests/clips, which Git ignores.
 * The sample clip of the page is made the same way. It is part of the repository, so it is only made again after you delete it.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const OUT = 'tests/clips'
mkdirSync(OUT, { recursive: true })
const run = (name: string, args: string[], out = OUT) => {
  if (existsSync(`${out}/${name}`)) return
  try { execFileSync('ffmpeg', ['-v', 'error', '-y', ...args, `${out}/${name}`], { stdio: ['ignore', 'inherit', 'inherit'] }) } catch (e) {
    throw new Error(`ffmpeg could not make ${name}. The browser tests need ffmpeg with libx264, libvpx-vp9 and libopus.`, { cause: e })
  }
}
const picture = (size: string, seconds: number, rate = 30) => ['-f', 'lavfi', '-i', `testsrc2=size=${size}:rate=${rate}:duration=${seconds}`]
const tone = (seconds: number) => ['-f', 'lavfi', '-i', `sine=frequency=440:duration=${seconds}`]
const hush = (seconds: number) => ['-f', 'lavfi', '-t', String(seconds), '-i', 'anullsrc=r=48000:cl=mono']
const H264 = ['-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
const VP9 = ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-b:v', '300k']
const AAC = ['-c:a', 'aac', '-shortest']
const OPUS = ['-c:a', 'libopus', '-shortest']

run('sample.mp4', [
  '-f', 'lavfi', '-i', 'gradients=size=1080x1920:rate=30:duration=12:c0=0x2f4858:c1=0xd8a25e:x0=200:y0=0:x1=900:y1=1900:speed=0.00001',
  '-f', 'lavfi', '-i', 'sine=frequency=330:duration=12', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', '-movflags', '+faststart',
], 'public')
run('tall.mp4', [...picture('1080x1920', 2), ...tone(2), ...H264, ...AAC])
run('tall.webm', [...picture('720x1280', 2), ...tone(2), ...VP9, ...OPUS])
run('other.webm', [...picture('720x1280', 3), ...tone(3), ...VP9, ...OPUS])
run('wide.mp4', [...picture('1920x1080', 2), ...tone(2), ...H264, ...AAC])
run('square.mp4', [...picture('1080x1080', 2), ...tone(2), ...H264, ...AAC])
run('silent.mp4', [...picture('1080x1920', 2), ...H264])
run('hush.webm', [...picture('720x1280', 2), ...hush(2), ...VP9, ...OPUS])
run('small.mp4', [...picture('360x640', 2), ...tone(2), ...H264, ...AAC])
run('slow.mp4', [...picture('1080x1920', 2, 24), ...tone(2), ...H264, ...AAC])
run('phone.mov', [...picture('1080x1920', 2), ...tone(2), ...H264, ...AAC])
run('box.mkv', [...picture('1080x1920', 2), ...tone(2), ...H264, ...AAC])
// Three minutes exactly, and ten seconds more. The picture stays small and slow so the files do too.
run('three.mp4', [...picture('720x1280', 180, 30), ...hush(180), ...H264, '-crf', '51', ...AAC])
run('long.mp4', [...picture('720x1280', 190, 30), ...hush(190), ...H264, '-crf', '51', ...AAC])
run('sound.mp3', [...tone(2), '-c:a', 'libmp3lame'])
run('turned.mp4', ['-display_rotation', '90', '-i', `${OUT}/wide.mp4`, '-c', 'copy'])
if (!existsSync(`${OUT}/cut.mp4`)) { const whole = readFileSync(`${OUT}/tall.mp4`); writeFileSync(`${OUT}/cut.mp4`, whole.subarray(0, Math.floor(whole.length * 0.4))) }
// Only the last bit is missing, so the length it gives is still about right.
if (!existsSync(`${OUT}/clipped.mp4`)) { const whole = readFileSync(`${OUT}/tall.mp4`); writeFileSync(`${OUT}/clipped.mp4`, whole.subarray(0, Math.floor(whole.length * 0.92))) }
// The list of what is inside sits at the end of this one, so half a file has no list at all.
run('late.mp4', ['-i', `${OUT}/tall.mp4`, '-c', 'copy'])
if (!existsSync(`${OUT}/unfinished.mp4`)) { const whole = readFileSync(`${OUT}/late.mp4`); writeFileSync(`${OUT}/unfinished.mp4`, whole.subarray(0, Math.floor(whole.length * 0.4))) }
if (!existsSync(`${OUT}/notes.mp4`)) writeFileSync(`${OUT}/notes.mp4`, 'These are notes, not a video. Only the name says so.\n'.repeat(40))
