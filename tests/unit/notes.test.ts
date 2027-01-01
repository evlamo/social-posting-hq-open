import { expect, test } from 'vitest'
import { joinBackup } from '../../src/join.ts'
import { dropAside, swapAside, swapVideo, write } from '../../src/posts.ts'
import { B, facts, ready, T1, T2, T3 } from './make.ts'

const words = (caption: string, at: string) => write(ready(), null, { caption }, at)

test('using a caption already in the field or beside it never leaves two copies', () => {
  const loaded = joinBackup(joinBackup(words('Four', T3), words('One', T1)), words('Two', T2))
  const typed = write(loaded, null, { caption: 'One' }, T3)
  const [one, two] = typed.aside!
  expect(swapAside(typed, one!, T3).aside).toEqual([two])
  const changed = swapAside(typed, two!, T3)
  const again = joinBackup(changed, words('Three', T2))
  expect(again.aside?.map((a) => a.text)).toEqual(['One', 'Three'])
  expect(dropAside(again, one!, T3).aside?.map((a) => a.text)).toEqual(['Three'])
})

test('loading the same replacement twice leaves one file name notice', () => {
  const old = ready()
  const replacement = swapVideo(old, facts({ print: B }), T2)
  const first = joinBackup(old, replacement)
  expect(joinBackup(old, first).aside).toEqual([{ what: 'video', place: null, text: old.video.name }])
})
