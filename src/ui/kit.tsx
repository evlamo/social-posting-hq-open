import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import type { Check, State } from '../checks.ts'
import type { Read } from '../media.ts'
import { LONGEST } from '../text.ts'

export function Badge({ kind, children }: { kind: 'plain' | 'info' | 'good' | 'warn' | 'bad'; children: ReactNode }) {
  return <span className={`badge ${kind}`}>{children}</span>
}

const SAID: Record<State, string> = { ok: 'Fits', warn: 'Worth a look', bad: 'Fix', unknown: 'Could not check', open: 'No limit found' }
export function Checks({ checks }: { checks: Check[] }) {
  if (!checks.length) return null
  return (
    <ul className="checks">
      {checks.map((c) => <li key={c.about + c.says} className={c.state}><b>{c.about}</b><span className="hidden">, {SAID[c.state]}: </span><span>{c.says}</span></li>)}
    </ul>
  )
}

/** A button that opens the file picker, reads the video, and says how far it is. */
export function PickVideo({ label, main, done }: { label: string; main?: boolean; done: (file: File, read: Extract<Read, { facts: unknown }>) => void }) {
  const [part, setPart] = useState<number | null>(null)
  const [why, setWhy] = useState('')
  const pick = async (file: File) => {
    setWhy('')
    setPart(0)
    const { readVideo } = await import('../media.ts')
    const read = await readVideo(file, setPart)
    setPart(null)
    if ('why' in read) setWhy(read.why)
    else done(file, read)
  }
  return (
    <div className="pick">
      {part === null
        ? <PickFile label={label} main={main} accept="video/*,.mp4,.mov,.webm,.mkv,.m4v" pick={(f) => void pick(f)} />
        : <p role="status" className="reading">Reading the video{part > 0 ? `, ${Math.floor(part * 100)}%` : ''}</p>}
      <p role="alert" className="refused">{why}</p>
    </div>
  )
}

export function PickFile({ label, main, accept, pick }: { label: string; main?: boolean; accept: string; pick: (file: File) => void }) {
  return (
    <label className={`button ${main ? 'main' : ''}`}>
      {label}
      <input type="file" className="hidden" accept={accept} onChange={(e) => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) pick(file)
      }} />
    </label>
  )
}

/** Text that is too long is refused as a whole and said so. A browser's own limit would cut it off without a word. */
export function Field({ label, note, value, rows, onChange, max = LONGEST, placeholder }: { label: string; note?: string; value: string; rows?: number; onChange: (v: string) => void; max?: number; placeholder?: string }) {
  const id = useId()
  const [long, setLong] = useState(false)
  const shared = { id, value, placeholder, 'aria-describedby': note ? `${id}-note` : undefined }
  const change = (v: string) => { setLong(v.length > max); if (v.length <= max) onChange(v) }
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {note && <p id={`${id}-note`} className="note">{note}</p>}
      {rows ? <textarea {...shared} rows={rows} onChange={(e) => change(e.target.value)} /> : <input type="text" {...shared} onChange={(e) => change(e.target.value)} />}
      {long && <p role="alert" className="refused">That is too long to keep here. The most is {max.toLocaleString('en-US')} characters. Your text was not changed.</p>}
    </div>
  )
}

/** A button that asks before it does something that cannot be taken back. */
export function Ask({ label, title, text, yes, keep, quiet, onYes }: { label: string; title: string; text: string; yes: string; keep: string; quiet?: boolean; onYes: () => void }) {
  const box = useRef<HTMLDialogElement>(null)
  const id = useId()
  return (
    <>
      <button type="button" className={quiet ? 'quiet' : 'button'} onClick={() => box.current?.showModal()}>{label}</button>
      <dialog ref={box} aria-labelledby={id}>
        <h2 id={id}>{title}</h2>
        <p>{text}</p>
        <div className="row">
          <button type="button" className="button" onClick={() => box.current?.close()}>{keep}</button>
          <button type="button" className="button danger" onClick={() => { box.current?.close(); onYes() }}>{yes}</button>
        </div>
      </dialog>
    </>
  )
}

/** The video, or a plain sentence when this browser cannot play it. */
export function Video({ url, name, onPlay }: { url: string; name: string; onPlay: () => void }) {
  const [failed, setFailed] = useState('')
  if (failed === url) return <p className="blank">This browser cannot play this video. You can still post it.</p>
  return <video key={url} src={url} controls playsInline preload="metadata" aria-label={name} onPlay={onPlay} onError={() => setFailed(url)} />
}

/** Moves the reader to the new heading after a change of screen, for keyboards and screen readers. */
let first = true
export function Heading({ children, title }: { children: ReactNode; title: string }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    document.title = `${title} | Social Posting HQ`
  }, [title])
  useEffect(() => {
    if (!first) { ref.current?.focus({ preventScroll: true }); window.scrollTo(0, 0) }
    first = false
  }, [])
  return <h1 ref={ref} tabIndex={-1}>{children}</h1>
}
