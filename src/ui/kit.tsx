import { type MouseEvent, type ReactNode, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { aged, type Check, type State } from '../checks.ts'
import type { Read } from '../media.ts'
import { NAME } from '../site.ts'
import { LONGEST } from '../text.ts'

export function Badge({ kind, children }: { kind: 'plain' | 'info' | 'good' | 'warn' | 'bad'; children: ReactNode }) {
  return <span className={`badge ${kind}`}>{children}</span>
}

const SAID: Record<State, string> = { ok: 'Fits', warn: 'Worth a look', bad: 'Fix', unknown: 'Could not check', open: 'No limit found' }
export function Checks({ checks }: { checks: Check[] }) {
  if (!checks.length) return null
  return (
    <ul className="checks">
      {checks.map((c) => <li key={c.about + c.says} className={c.state}><b>{c.about}</b><span className="hidden">, {SAID[c.state]}: </span><span>{c.says}{c.state === 'bad' && ` ${aged(c.limit, new Date())}`.trimEnd()}</span></li>)}
    </ul>
  )
}

const small = window.matchMedia('(max-width: 760px) and (pointer: coarse)')
const turned = (fn: () => void) => { small.addEventListener('change', fn); return () => small.removeEventListener('change', fn) }
/** A small screen that is used with a finger: most likely a phone, with the app of each place on it. */
export const useOnPhone = () => useSyncExternalStore(turned, () => small.matches)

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

/** Scrolls to a message that is out of view. On a phone the keyboard covers a part of the page, so that part does not count. */
export function bringUp(e: Element | null | undefined) {
  if (!e) return
  const { top, bottom } = e.getBoundingClientRect()
  const { offsetTop, height } = window.visualViewport ?? { offsetTop: 0, height: window.innerHeight }
  if (top < offsetTop || bottom > offsetTop + height) e.scrollIntoView({ block: 'center' })
}

/** Text that is too long is refused as a whole and said so. A browser's own limit would cut it off without a word. */
export function Field({ label, note, value, rows, onChange, max = LONGEST, placeholder, error, children }: { children?: ReactNode; label: string; note?: string; value: string; rows?: number; onChange: (v: string) => void; max?: number; placeholder?: string; error?: { why: string } }) {
  const id = useId()
  /** How many times in a row a text was too long. */
  const [long, setLong] = useState(0)
  const refused = useRef<HTMLParagraphElement>(null)
  useEffect(() => { if (long || error) bringUp(refused.current) }, [long, error])
  const invalid = !!error || long > 0
  const shared = { id, value, placeholder, 'aria-invalid': invalid || undefined, 'aria-describedby': invalid ? `${id}-error` : note ? `${id}-note` : undefined }
  const change = (v: string) => { setLong(v.length > max ? long + 1 : 0); if (v.length <= max) onChange(v) }
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {note && <p id={`${id}-note`} className="note">{note}</p>}
      {rows ? <textarea {...shared} rows={rows} onChange={(e) => change(e.target.value)} /> : <input type="text" {...shared} onChange={(e) => change(e.target.value)} />}
      {invalid && <p id={`${id}-error`} ref={refused} role="alert" className="refused">{long ? `That is too long to keep here. The most is ${max.toLocaleString('en-US')} characters. Your text was not changed.` : error?.why}</p>}
      {children}
    </div>
  )
}

const touched = (e: MouseEvent<HTMLElement>) => (e.nativeEvent as PointerEvent).pointerType === 'touch'

/**
 * A button that asks before it does something that cannot be taken back. `of` is what it is about, as it is now.
 * `onYes` gets it as it was when the question was put. If it was changed since, it returns why, and the question is put again.
 */
export function Ask<T>({ label, title, text, yes, keep, quiet, of, onYes }: { label: string; title: string; text: string; yes: string; keep: string; quiet?: boolean; of: T; onYes: (seen: T) => Promise<string | null> }) {
  const box = useRef<HTMLDialogElement>(null)
  const id = useId()
  /** `seen` is null for a moment, until the question is drawn with the newest `of`. */
  const [asked, setAsked] = useState<{ why: string; seen: { of: T } | null }>({ why: '', seen: null })
  if (!asked.seen) setAsked({ ...asked, seen: { of } })
  const opened = useRef(0)
  const [waiting, setWaiting] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const ask = (why: string, touch: boolean) => {
    setAsked({ why, seen: null })
    opened.current = performance.now()
    clearTimeout(timer.current)
    setWaiting(touch)
    if (touch) timer.current = window.setTimeout(() => setWaiting(false), 500)
    box.current?.showModal()
  }
  /** The second tap of a double tap can land on the yes button before anyone has read the question. */

  const tooSoon = (e: MouseEvent<HTMLElement>) => e.detail > 1 || (touched(e) && e.timeStamp - opened.current < 500)
  return (
    <>
      <button type="button" className={quiet ? 'quiet' : 'button'} onClick={(e) => ask('', touched(e))}>{label}</button>
      <dialog ref={box} aria-labelledby={id}>
        <h2 id={id}>{title}</h2>
        <p role="alert" className="refused">{asked.why}</p>
        <p>{text}</p>
        <div className="row">
          <button type="button" className="button" onClick={() => box.current?.close()}>{keep}</button>
          <button type="button" className="button danger" disabled={waiting} onClick={async (e) => { if (tooSoon(e)) return; box.current?.close(); const why = await onYes(asked.seen!.of); if (why) ask(why, touched(e)) }}>{yes}</button>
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
    document.title = `${title} | ${NAME}`
  }, [title])
  useEffect(() => {
    if (!first) { ref.current?.focus({ preventScroll: true }); window.scrollTo(0, 0) }
    first = false
  }, [])
  return <h1 ref={ref} tabIndex={-1}>{children}</h1>
}
