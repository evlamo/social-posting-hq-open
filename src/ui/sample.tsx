import { useEffect, useState } from 'react'
import { newPost, write } from '../posts.ts'
import { Heading } from './kit.tsx'
import { hold, now, store } from './state.ts'

/** The clip is made by scripts/make-clips.ts: two colors and a tone. */
const NAME = 'sample.mp4'
const WORDS = { title: 'How we sharpen a chisel', caption: 'Two stones and a strop. That is all it takes to get a working edge back.', tags: 'woodworking handtools sharpening' }

/** Loads the clip and puts it to the sample post, which is made when there is none. Returns whether that worked. */
async function open(): Promise<boolean> {
  try {
    const got = await fetch(NAME)
    if (!got.ok) return false
    const file = new File([await got.blob()], NAME, { type: 'video/mp4' })
    const { readVideo } = await import('../media.ts')
    const read = await readVideo(file)
    if (!('facts' in read)) return false
    const { posts } = store.get()
    for (const p of posts) hold(p.id, file, read.facts.print)
    if (posts.length) return true
    const id = crypto.randomUUID()
    hold(id, file, read.facts.print)
    await store.change(() => [write(newPost(read.facts, id, now()), null, WORDS, now())])
    window.location.hash = `#/post/${id}/check`
    return true
  } catch { return false }
}

let first: Promise<boolean> | null = null
/** True until the clip is there, so no step asks for a video the visitor does not have. */
export function useOpening(on: boolean) {
  const [opening, setOpening] = useState(on)
  useEffect(() => { if (on) void (first ??= open()).then(() => setOpening(false)) }, [on])
  return opening
}

/** The start page of the sample, when it has no post: the clip did not load, or the post was deleted. */
export function SampleStart() {
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('busy')
  useEffect(() => { void first?.then((ok) => setState(ok ? 'idle' : 'failed')) }, [])
  return (
    <>
      <Heading title="Sample">Sample</Heading>
      <p role="alert" className="refused">{state === 'failed' ? 'The sample could not be loaded.' : ''}</p>
      <div className="row"><button type="button" className="button main" disabled={state === 'busy'} onClick={() => { setState('busy'); void open().then((ok) => { if (!ok) setState('failed') }) }}>Open the sample again</button></div>
    </>
  )
}

/** On every page of the sample. The link loads the page afresh, with the person's own list. */
export const SampleNote = () => <p className="again sample"><span><b>This is a made-up sample.</b> It is kept apart from your own posts and is gone when you close this tab.</span> <a href="./">Leave the sample</a></p>
