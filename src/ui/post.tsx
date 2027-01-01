import { useEffect, useId, useRef, useState } from 'react'
import { type Check, checkText, checkVideo, codecName, countText, type Facts, lengthName, rateName, weight } from '../checks.ts'
import { PLACE, type PlaceId, PLACES } from '../limits.ts'
import {
  addLink, approve, type Aside, blockers, dateOf, day, exact, isOut, lastWords, markPosted, MOVED, nameOf, oldTags, placesOn, type Post, postedBefore, repeat, setDay, shareText, startFrom, swapVideo, turn, twin, unapprove, unpost, wentAs, wordsFor, write,
} from '../posts.ts'
import { LONGEST_LINK, tagsOf, type Words } from '../text.ts'
import { Ask, Badge, bringUp, Checks, Field, Heading, PickVideo, useOnPhone, Video } from './kit.tsx'
import { Others } from './other.tsx'
import { attempt, begin, copied, copiedOld, handOver, hold, keepLink, linkFor, newest, now, remove, requested, SAMPLE, stopped, store, update, useFile, useSaved } from './state.ts'

export const STEPS = [{ id: 'check', name: 'Check' }, { id: 'write', name: 'Write' }, { id: 'approve', name: 'Approve' }, { id: 'post', name: 'Post' }] as const
export type Step = (typeof STEPS)[number]['id']

const CLEARED = { text: 'The text changed, so the approval was cleared.', video: 'The video changed, so the approval was cleared.' }
const list = (places: PlaceId[]) => new Intl.ListFormat('en-US').format(places.map((p) => PLACE[p].short))

type Picked = { file: File; facts: Facts }
const swap = (id: string, { file, facts }: Picked) => { hold(id, file, facts.print); update(id, (p) => swapVideo(p, facts, now())) }

/** Another file than the one of this post. A post that went out keeps its video, so there the other file gets a post of its own. */
function Different({ post, other, details, close }: { post: Post; other: Picked; details?: boolean; close: () => void }) {
  const out = PLACES.filter((p) => post.spots[p].posted)
  return (
    <div className="again" role="alert">
      <p><b>{other.file.name} is a different video.</b> {out.length ? `This post is marked as posted to ${list(out)}, so it keeps its video.` : 'Using it clears any approval.'}{details && ` The details here are for ${post.video.name}.`}</p>
      <div className="row">
        <button type="button" className="button" onClick={close}>Keep the first video</button>
        {out.length
          ? <button type="button" className="button" onClick={() => begin(other.file, other.facts)}>Make a new post with it</button>
          : <button type="button" className="button" onClick={() => { swap(post.id, other); close() }}>Use this video</button>}
      </div>
    </div>
  )
}

const SKIP = 'Skip this if you still have the video.'

/** Asks for the video again after a reload or a change in another tab, and refuses to pretend a different file is the same one. */
function Again({ post, main, details, skip }: { post: Post; main?: boolean; details?: boolean; skip?: boolean }) {
  const { moved } = useFile(post)
  const [other, setOther] = useState<Picked | null>(null)
  if (other) return <Different post={post} other={other} details={details} close={() => setOther(null)} />
  // Reading a file takes a while, so the answer is compared with the post as it is by then.
  const done = (file: File, facts: Facts) => { if (facts.print === newest(post.id)?.video.print) hold(post.id, file, facts.print); else setOther({ file, facts }) }
  return (
    <div className="again" role={moved ? 'alert' : undefined}>
      {moved
        ? <p><b>{MOVED}</b> Choose <b>{post.video.name}</b> again to go on.</p>
        : <p>{skip && <><b>{SKIP}</b> </>}This page does not keep your video. Choose <b>{post.video.name}</b> again and it checks that it is the same file.</p>}
      <PickVideo label="Choose the video again" main={main} done={(file, { facts }) => done(file, facts)} />
    </div>
  )
}

function Next({ post, to, main, note }: { post: Post; to: Step; main: boolean; note?: string }) {
  return <div className="next">
    {note && <p id="progress" className="note">{note}</p>}
    <a className={`button ${main ? 'main' : ''}`} href={`#/post/${post.id}/${to}`} aria-describedby={note ? 'progress' : undefined}>Next: {STEPS.find((s) => s.id === to)!.name.toLowerCase()}</a>
  </div>
}

function FactList({ f }: { f: Facts }) {
  const unknown = 'Could not check'
  const rows: [string, string][] = [
    ['Picture size', f.width && f.height ? `${f.width} x ${f.height}` : unknown],
    ['Length', f.seconds ? lengthName(f.seconds) : unknown],
    ['File size', weight(f.bytes)],
    ['File type', f.type ?? unknown],
    ['Video format', codecName(f.codec) ?? unknown],
    ['Frame rate', f.rate ? `${rateName(f.rate)} a second` : unknown],
    ['Sound', { yes: 'Yes', silent: 'Silent', none: 'None', unknown: 'Could not check' }[f.sound]],
  ]
  return <dl className="facts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}

function Verdict({ checks }: { checks: Check[] }) {
  if (checks.some((c) => c.state === 'bad')) return <Badge kind="bad">Does not fit</Badge>
  if (checks.some((c) => c.state === 'warn')) return <Badge kind="warn">Worth a look</Badge>
  if (checks.some((c) => c.state === 'unknown')) return <Badge kind="warn">Not fully checked</Badge>
  return <Badge kind="good">Fits</Badge>
}

function CheckStep({ post }: { post: Post }) {
  const { file } = useFile(post)
  const { posts } = useSaved()
  /** A file that was still being read when this post was marked as posted. */
  const [late, setLate] = useState<Picked | null>(null)
  const { print } = post.video
  const sent = (p: Post) => PLACES.filter((q) => p.spots[q].posted?.print === print)
  const twins = posts.filter((p) => p.id !== post.id && (p.video.print === print || sent(p).length))
  const again = twins.find((p) => sent(p).length) ?? twins[0]
  return (
    <>
      <div className="split">
        <div className="side">
          {file ? <Video url={file.url} name={post.video.name} onPlay={store.refresh} /> : <Again post={post} details />}
          <FactList f={post.video} />
          {file && !SAMPLE && !isOut(post) && <PickVideo label="Change the video" done={(next, { facts }) => { if ([store.stored(post.id), newest(post.id)].some((p) => p && isOut(p))) { store.refresh(); setLate({ file: next, facts }) } else swap(post.id, { file: next, facts }) }} />}
          {late && <Different post={post} other={late} close={() => setLate(null)} />}
        </div>
        <div className="places">
          {again && <p className="again">This video is also in <a href={`#/post/${again.id}/check`}>{nameOf(again)}</a>, {sent(again).length ? `marked as posted to ${sent(again).map((q) => `${PLACE[q].short} ${day(again.spots[q].posted!.at)}`).join(' and ')}` : `made ${day(again.made)}`}.</p>}
          {PLACES.map((place) => {
            const s = post.spots[place]
            const checks = checkVideo(place, post.video)
            const look = checks.filter((c) => c.state !== 'ok' && c.state !== 'open')
            const rest = checks.filter((c) => c.state === 'ok' || c.state === 'open')
            return (
              <section key={place} className={s.on ? '' : 'off'}>
                <div className="line">
                  <h2><label><input type="checkbox" checked={s.on} disabled={!!s.posted} onChange={(e) => update(post.id, (p) => turn(p, place, e.target.checked, now()), true)} />{PLACE[place].name}</label></h2>
                  {s.on && <Verdict checks={checks} />}
                </div>
                {s.on && <Checks checks={look} />}
                {s.on && s.cleared === 'video' && !s.approved && <p className="cleared" role="status">{CLEARED.video}</p>}
                {s.on && rest.length > 0 && <details><summary>{look.length ? 'Other checks' : 'See the checks'}<span className="hidden"> for {PLACE[place].name}</span></summary><Checks checks={rest} /></details>}
              </section>
            )
          })}
        </div>
      </div>
      <Next post={post} to="write" main />
    </>
  )
}

const TAGS_NOTE = 'With or without #, with spaces between.'

function Fields({ post, words, title, name, change }: { post: Post; words: Words; title: boolean; name?: PlaceId; change: (w: Partial<Words>) => void }) {
  const on = name ? ` for ${PLACE[name].short}` : ''
  const { added, there } = tagsOf(words)
  const users = name ? [name] : sharingIn(post)
  const older = users.filter((p) => oldTags(post, p))
  const many = users.flatMap((place) => countText(place, exact(post, place)).filter((c) => c.about === 'Hashtags' && c.state !== 'ok').map((c) => ({ ...c, place })))
  const other = (what: keyof Words) => <Others post={post} show={(a) => a.what === what && a.place === (name ?? null)} />
  return (
    <>
      {title && <Field label={name ? 'Title' : 'Title, for YouTube only'} value={words.title} onChange={(v) => change({ title: v })}>{other('title')}</Field>}
      <Field label={name ? `${PLACE[name].textName}${on}` : 'Caption'} rows={6} value={words.caption} onChange={(v) => change({ caption: v })}>{other('caption')}</Field>
      <Field label={`Hashtags${on}`} note={TAGS_NOTE} value={words.tags} onChange={(v) => change({ tags: v })}>
        {added.length > 0 && <p className="note">Added under the caption: {added.join(' ')}</p>}
        {there.length > 0 && !older.length && <p className="note">In the caption already, so not added again: {there.join(' ')}</p>}
        {older.length > 0 && <p className="note">The older approval for {list(older)} repeats {there.join(' ')} after the caption. New approvals use it only once.</p>}
        {many.map((c) => <p key={c.place} className={`toomany ${c.state}`}>{c.used} {c.state === 'bad' ? `of ${c.max} for ${PLACE[c.place].short}` : `for ${PLACE[c.place].short}, which may allow only ${c.max}`}</p>)}
        {other('tags')}
      </Field>
    </>
  )
}

const sharingIn = (post: Post) => placesOn(post).filter((p) => !post.spots[p].own && !post.spots[p].posted)
/** True when the Write screen has the field that this belongs to, so it is shown right under it. */
function hasField(post: Post, { what, place }: Aside): boolean {
  if (what === 'video' || what === 'posted' || what === 'back') return false
  const users = place ? (post.spots[place].own && !post.spots[place].posted && placesOn(post).includes(place) ? [place] : []) : sharingIn(post)
  return what === 'title' ? users.includes('youtube') : users.length > 0
}

function WriteStep({ post }: { post: Post }) {
  const on = placesOn(post)
  const sharing = sharingIn(post)
  const last = lastWords(post, useSaved().posts)
  const fields = useRef<HTMLDivElement>(null)
  return (
    <>
      <div className="split words">
        <div ref={fields}>
          {last && (
            <div className="last">
              {/* The button goes away once there are words, so the focus moves to the first field. */}
              <button type="button" className="button" onClick={() => { update(post.id, (p) => (lastWords(p, [last]) ? startFrom(p, last, now()) : p)); fields.current?.querySelector<HTMLElement>('input, textarea')?.focus() }}>Start from the last post</button>
              <p className="note">Copies the words and places of {nameOf(last)}. You approve them again.</p>
            </div>
          )}
          {sharing.length > 0
            ? <Fields post={post} words={post.words} title={sharing.includes('youtube')} change={(w) => update(post.id, (p) => write(p, null, w, now()), true)} />
            : <p>{on.length ? 'Every place has its own text.' : 'No place is chosen.'} {!on.length && <a href={`#/post/${post.id}/check`}>Choose where to post</a>}</p>}
        </div>
        <div className="places">
          {on.map((place) => {
            const s = post.spots[place]
            const { name, short, textName } = PLACE[place]
            if (s.posted) return <section key={place}><div className="line"><h2>{name}</h2><Badge kind="good">Posted</Badge></div></section>
            const e = exact(post, place)
            const w = wordsFor(post, place)
            return (
              <section key={place}>
                <div className="line">
                  <h2>{name}</h2>
                  {s.own
                    ? <button type="button" className="quiet" onClick={() => update(post.id, (p) => shareText(p, place, now()))}>Use the shared text<span className="hidden"> for {short}</span></button>
                    : <button type="button" className="quiet" onClick={() => update(post.id, (p) => write(p, place, {}, now()))}>Change for {short}</button>}
                </div>
                {s.own && <div className="own"><Fields post={post} words={w} title={place === 'youtube'} name={place} change={(c) => update(post.id, (p) => write(p, place, c, now()), true)} /></div>}
                <dl className="counts">
                  {countText(place, e).map((c) => <div key={c.about} className={c.state}><dt>{c.about}{c.about === textName && e.text.includes('#') ? ' with hashtags' : ''}</dt><dd>{c.used.toLocaleString('en-US')} <span>of {c.max.toLocaleString('en-US')}</span></dd></div>)}
                </dl>
                <Checks checks={checkText(place, e, w)} />
                <p className="cleared" role="status">{s.cleared && !s.approved ? `${CLEARED[s.cleared]} Approve it again for ${short}.` : ''}</p>
              </section>
            )
          })}
        </div>
      </div>
      <Next post={post} to="approve" main />
    </>
  )
}

function Card({ post, place, next }: { post: Post; place: PlaceId; next?: PlaceId }) {
  const { file } = useFile(post)
  const { posts } = useSaved()
  const [why, setWhy] = useState('')
  const head = useRef<HTMLHeadingElement>(null)
  const s = post.spots[place]
  const { name, short } = PLACE[place]
  const e = s.posted ?? exact(post, place)
  const issues = s.posted ? [] : [...checkVideo(place, post.video), ...checkText(place, e, wordsFor(post, place))].filter((c) => c.state !== 'ok' && c.state !== 'open')
  const open = !s.posted && !s.approved
  const again = open ? twin(post, place, posts)?.spots[place].posted : undefined
  const before = open && !again ? postedBefore(post, place, posts)?.spots[place].posted : undefined
  const stuck = blockers(post, place).length > 0
  /** Only the text is in the way, so it can be fixed in Write. */
  const words = !checkVideo(place, post.video).some((c) => c.state === 'bad')
  // The button that was pressed goes away, so the focus moves to the name of the place.
  const say = async () => {
    const no = await attempt(post, place, (p, all, fileHere) => approve(p, place, all, fileHere, now()))
    // A changed video is said once, above the places, with the button to choose it again.
    setWhy(no === MOVED ? '' : no ?? '')
    if (!no) head.current?.focus()
  }
  return (
    <section className="card" aria-label={name}>
      <div className="line">
        <h2 ref={head} tabIndex={-1}>{name}</h2>
        {s.posted ? <Badge kind="good">Posted</Badge> : s.approved ? <Badge kind="info">Approved</Badge> : null}
      </div>
      {(s.approved || s.posted) && <button type="button" className="skip quiet" onClick={() => document.querySelector<HTMLAnchorElement>('.next a')?.focus()}>Skip to Post</button>}
      {(s.approved || s.posted) && file && next && <button type="button" className="skip quiet" onClick={() => document.getElementById(`approve-${next}`)?.focus()}>Skip to {PLACE[next].short}</button>}
      {file && (!s.posted || s.posted.print === post.video.print) && <Video url={file.url} name={`${post.video.name} for ${short}`} onPlay={store.refresh} />}
      {e.title && <p className="title">{e.title}</p>}
      {e.text ? <p className="text">{e.text}</p> : <p className="note">No text</p>}
      <div className="foot">
        <Checks checks={issues} />
        {again && <p className="cleared">{repeat(place, again)} To post the video again, change the text in <a href={`#/post/${post.id}/write`}>Write</a> first.</p>}
        {before && <p className="cleared">This video is marked as posted to {short} on {day(before.at)}, with other text.</p>}
        <p className="cleared" role="status">{s.cleared && !s.approved && !s.posted ? CLEARED[s.cleared] : ''}</p>
        {open && !again && (stuck
          ? <p className="note">Fix this first{words && <> in <a href={`#/post/${post.id}/write`}>Write</a></>}, or turn {short} off in <a href={`#/post/${post.id}/check`}>Check</a>.</p>
          : file && <button type="button" id={`approve-${place}`} className={`button ${place === next ? 'main' : ''}`} onClick={say}>Approve for {short}</button>)}
        {s.approved && !s.posted && <button type="button" className="quiet" onClick={() => { update(post.id, (p) => unapprove(p, place, now())); head.current?.focus() }}>Take back approval<span className="hidden"> for {short}</span></button>}
        <p role="alert" className="refused">{why}</p>
      </div>
    </section>
  )
}

function ApproveStep({ post }: { post: Post }) {
  const { file, moved } = useFile(post)
  const { posts } = useSaved()
  const on = placesOn(post)
  const waiting = on.filter((p) => !post.spots[p].approved && !post.spots[p].posted)
  const repeats = waiting.filter(p => twin(post, p, posts))
  const next = waiting.find(p => !blockers(post, p).length && !repeats.includes(p))
  const posted = on.some(p => post.spots[p].posted)
  const count = `${on.length - waiting.length} of ${on.length} approved${posted ? ' or posted' : ''}.`
  const later = posted ? list(waiting) : waiting.length === 1 ? 'the other place' : 'the others'
  const note = !waiting.length ? undefined : repeats.length
    ? `${count} To approve for ${list(repeats)}, change the text first.`
    : `${count} You can approve ${later} later.`
  return (
    <>
      {!file && (next || moved) && <Again post={post} main />}
      {on.length ? <div className="cards">{on.map((p) => <Card key={p} post={post} place={p} next={next} />)}</div> : <p>No place is chosen. <a href={`#/post/${post.id}/check`}>Choose where to post</a></p>}
      {waiting.length < on.length && <Next post={post} to="post" main={!next} note={note} />}
    </>
  )
}

/** `start` looks at the newest list and returns false when this text may not be copied. The reason is shown as `why`. */
function Copy({ label, text, why, start }: { label: string; text: string; why: string; start: () => boolean }) {
  /** What was said, and about which text. It does not count for another one. */
  const [said, setSaid] = useState({ text, says: '' })
  const box = useRef<HTMLParagraphElement>(null)
  const copy = async () => {
    if (!start()) return
    try { await navigator.clipboard.writeText(text); setSaid({ text, says: 'Copied' }) } catch {
      window.getSelection()?.selectAllChildren(box.current!)
      setSaid({ text, says: 'This browser blocked copying. The text is selected, so copy it with your keyboard or a long press.' })
    }
  }
  return (
    <div className="copy">
      <p ref={box} className="text">{text}</p>
      <div className="row"><button type="button" className="button" onClick={() => void copy()}>{label}</button><span role="status">{said.text === text && !why ? said.says : ''}</span></div>
      <p role="alert" className="refused">{why}</p>
    </div>
  )
}

const slug = (s: string) => s.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60)

/** A mark gets the day it was pressed on. The person knows the real one. */
function Day({ post, place, at }: { post: Post; place: PlaceId; at: string }) {
  const id = useId()
  const [value, setValue] = useState<string | null>(null)
  const [why, setWhy] = useState('')
  const opener = useRef<HTMLButtonElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const open = value !== null
  const was = useRef(open)
  useEffect(() => { if (open !== was.current) (open ? field : opener).current?.focus(); was.current = open }, [open])
  const close = () => { setValue(null); setWhy('') }
  if (!open) return <button ref={opener} type="button" className="quiet" onClick={() => setValue(dateOf(at))}>Change the day</button>
  return (
    <form className="link" noValidate onSubmit={async (e) => { e.preventDefault(); const no = await attempt(post, place, (p) => setDay(p, place, value, now())); if (no) setWhy(no); else close() }}>
      <div className="field"><label htmlFor={id}>The day it went out</label><input ref={field} id={id} type="date" max={dateOf(now())} value={value} onChange={(e) => setValue(e.target.value)} /></div>
      <p role="alert" className="refused">{why}</p>
      <div className="row"><button type="submit" className="button">Save the day</button><button type="button" className="quiet" onClick={close}>Keep {day(at)}</button></div>
    </form>
  )
}

function Hand({ post, place, done, undone }: { post: Post; place: PlaceId; done: () => void; undone: () => void }) {
  const phone = useOnPhone()
  const { file, moved } = useFile(post)
  const [link, setText] = useState(() => linkFor(post, place))
  const setLink = (to: string) => { setText(to); keepLink(post, place, to); if (no?.at === 'link') setNo(null) }
  /** Why the last button did nothing, and which one it was. The next button that is pressed takes its place. */
  const [no, setNo] = useState<{ at: 'title' | 'text' | 'save' | 'mark' | 'link'; why: string } | null>(null)
  const why = (at: NonNullable<typeof no>['at']) => (no?.at === at ? no.why : '')
  const [busy, setBusy] = useState(false)
  const [asked, setAsked] = useState('')
  const { posts } = useSaved()
  const refusal = useRef<HTMLParagraphElement>(null)
  const reason = useId()
  useEffect(() => { if (no?.at === 'mark') bringUp(refusal.current) }, [no])
  const error = <p ref={refusal} role="alert" className="refused">{why('mark')}</p>
  const s = post.spots[place]
  const { short, textName, opens, how, example } = PLACE[place]
  const field = <Field label={s.posted ? 'Link to the post' : 'Link to the post (optional)'} value={link} onChange={setLink} max={LONGEST_LINK} placeholder={example} error={no?.at === 'link' ? no : undefined} />
  const submit = async () => {
    let badLink = false
    const says = (!s.posted && copiedOld(post, place)) || await attempt(post, place, (p, all) => {
      const out = (s.posted ? addLink : markPosted)(p, place, link, all, now())
      badLink = !out.ok && out.field === 'link'
      return out
    })
    setNo(says ? { at: badLink ? 'link' : 'mark', why: says } : null)
    if (!says && !s.posted) { keepLink(post, place, ''); done() }
  }
  if (s.posted) {
    const { posted } = s
    const today = exact(post, place)
    const sameText = posted.title === today.title && posted.text === today.text
    return (
      <>
        <p>Marked as posted {day(posted.at)}{wentAs(post, place)}. {posted.link && <a href={posted.link} target="_blank" rel="noreferrer">See it on {short}</a>}</p>
        <Day post={post} place={place} at={posted.at} />
        {!posted.link && (
          <form className="link" onSubmit={(e) => { e.preventDefault(); void submit() }}>
            {field}
            <button type="submit" className="button">Add the link</button>
          </form>
        )}
        {error}
        <Ask quiet label="Mark as not posted" title={`Not posted to ${short}?`} text={`The mark of ${day(posted.at)} goes away${posted.link ? ' with its link' : ''}, and you can mark it again. A new mark gets the day you press it. ${sameText ? '' : 'The text saved with this mark goes away too, because the text of this post is different now. '}This does not delete anything on the site.`} keep="Keep the mark" yes="Remove the mark"
          of={post} onYes={async (seen) => {
            const says = await attempt(seen, place, (p) => {
              // The field opens as soon as the store shows the unmarked post.
              keepLink(p, place, p.spots[place].posted!.link)
              return { ok: true, post: unpost(p, place, now()) }
            })
            if (!says) undone()
            return says
          }} />
      </>
    )
  }
  if (!s.approved) return <p>Not approved yet. <a href={`#/post/${post.id}/approve`}>Go to approve</a></p>
  const earlier = twin(post, place, posts)
  const warning = earlier && <p className="again repeat" role="status">
    <b>{repeat(place, earlier.spots[place].posted!)}</b> You can't mark it again.{' '}
    <a href={`#/post/${earlier.id}/post/${place}`}>View the earlier post</a>
  </p>
  if (moved) return <>{warning}<Again post={post} /></>
  const approved = exact(post, place)
  const ending = /\.[a-z0-9]{2,4}$/i.exec(post.video.name)?.[0] ?? '.mp4'
  const filename = `${slug(nameOf(post)) || 'video'}${ending}`
  const save = async () => {
    if (busy) return
    setBusy(true)
    const says = await handOver(post, place, filename)
    setBusy(false)
    setAsked(says ? '' : filename)
    setNo(says ? { at: 'save', why: says } : null)
  }
  const copy = (at: 'title' | 'text', text: string) => () => {
    const says = stopped(post, place)
    setNo(says ? { at, why: `Not copied. ${says}` } : null)
    if (!says) copied(post, place, at, text)
    return !says
  }

  // One text can wait on the clipboard while the site opens. Of two, the second copy would wipe the first, so then the site comes first.
  const instructions = how(!!approved.text, phone)
  const app = `Open the ${short} app. ${instructions}`
  const video = (
    <li key="video">
      {why('save') && <p role="alert" className="refused">{why('save')}</p>}
      {file
        ? <><div className="row"><button type="button" className="button" onClick={() => void save()}>Save the video</button><span role="status">{busy ? 'Checking the video' : asked === filename ? requested(asked) : ''}</span></div><p className="note">{SKIP}</p></>
        : <Again post={post} skip />}
    </li>
  )
  const text = approved.text && <li key="text"><Copy label={`Copy ${textName.toLowerCase()}`} text={approved.text} why={why('text')} start={copy('text', approved.text)} /></li>
  const visit = <a className={phone ? '' : 'button'} href={opens} target="_blank" rel="noopener noreferrer">Open {short}<span className="hidden"> in a new tab</span></a>
  const site = <li key="site">{phone ? <><p>{app}</p><p className="note">No app? {visit}</p></> : <>{visit}<p className="note">{instructions}</p></>}</li>
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!earlier) void submit() }}>
      {warning}
      <ol className="hand">
        {phone && !approved.title ? [text, video] : video}
        {approved.title && [site, <li key="title"><Copy label="Copy title" text={approved.title} why={why('title')} start={copy('title', approved.title)} /></li>]}
        {(approved.title || !phone) && text}
        {!approved.title && site}
        <li>{field}</li>
        <li>
          <button type="submit" className="button main" disabled={!!earlier} aria-describedby={earlier ? reason : undefined}>Mark as posted</button>
          {earlier && <p className="note" id={reason}>Already marked for {short}.</p>}
          {error}
        </li>
      </ol>
    </form>
  )
}

function PostStep({ post, mark }: { post: Post; mark?: PlaceId }) {
  const on = placesOn(post)
  const ready = on.find((p) => post.spots[p].approved && !post.spots[p].posted)
  const [picked, setPicked] = useState<PlaceId | null>(mark ?? null)
  const open = picked && on.includes(picked) ? picked : ready ?? on[0]
  const heads = useRef<Partial<Record<PlaceId, HTMLButtonElement | null>>>({})
  useEffect(() => {
    if (!mark) return
    const heading = heads.current[mark]
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView({ block: 'center' })
  }, [mark])
  const show = (place: PlaceId) => { setPicked(place); heads.current[place]?.focus() }
  /** After one is posted, the next approved one opens. */
  const finish = (place: PlaceId) => show(on.find((p) => p !== place && post.spots[p].approved && !post.spots[p].posted) ?? place)
  const left = on.filter((p) => !post.spots[p].posted)
  const drafts = left.filter((p) => !post.spots[p].approved)
  const gone = on.filter((p) => post.spots[p].posted)
  const { moved } = useFile(post)
  const says = () => {
    if (!on.length) return 'No place is chosen.'
    if (moved && left.length) return <>Choose the video again first. <a href={`#/post/${post.id}/check`}>Go to Check</a>{drafts.length > 0 && ` Still to approve: ${list(drafts)}.`}</>
    if (ready) return drafts.length ? `You post it yourself. Do these steps for each approved place. Still to approve: ${list(drafts)}.` : `You post it yourself. Do these steps for each place${gone.length ? ' still to post' : ''}.`
    if (!left.length) return `All done. Marked as posted to ${list(on)}.`
    if (!gone.length) return 'Approve it first. After that, the steps for posting it yourself show here.'
    return <>Marked as posted: {list(gone)}. <a href={`#/post/${post.id}/approve`}>Approve {list(drafts)}</a> to see the steps for posting there.</>
  }
  return (
    <>
      <p>{says()}</p>
      <div className="stack">
        {on.map((place) => {
          const s = post.spots[place]
          return (
            <section key={place}>
              <div className="line">
                <h2><button type="button" ref={(b) => { heads.current[place] = b }} aria-expanded={open === place} onClick={() => setPicked(place)}>{PLACE[place].name}</button></h2>
                {s.posted ? <Badge kind="good">Posted</Badge> : s.approved ? <Badge kind="info">Approved</Badge> : <Badge kind="plain">Draft</Badge>}
              </div>
              {open === place && <div className="body"><Hand key={`${place}${!!s.posted}`} post={post} place={place} done={() => finish(place)} undone={() => show(place)} /></div>}
            </section>
          )
        })}
      </div>
    </>
  )
}

export function PostPage({ post, step, mark }: { post: Post; step: Step; mark?: PlaceId }) {
  const name = nameOf(post)
  const here = STEPS.find((s) => s.id === step)!
  const [why, setWhy] = useState('')
  return (
    <>
      <p className="back"><a href="#/">All posts</a></p>
      <Heading title={`${here.name}, ${name}`}><span className="hidden">{here.name}: </span>{name}</Heading>
      <nav aria-label="Steps" className="steps">
        <ol>{STEPS.map((s) => <li key={s.id}><a href={`#/post/${post.id}/${s.id}`} aria-current={s.id === step ? 'step' : undefined}>{s.name}</a></li>)}</ol>
      </nav>
      <Others post={post} show={(a) => step !== 'write' || !hasField(post, a)} />
      {step === 'check' && <CheckStep post={post} />}
      {step === 'write' && <WriteStep post={post} />}
      {step === 'approve' && <ApproveStep post={post} />}
      {step === 'post' && <PostStep post={post} mark={mark} />}
      <div className="end">
        <Ask quiet label="Delete this post" title="Delete this post?" yes="Delete the post" keep="Keep the post"
          text={PLACES.some((p) => post.spots[p].posted) ? 'The text and the record of what you marked as posted go away, so this page can no longer warn you about posting it twice. Your video file is not touched.' : 'The text and approvals go away. Your video file is not touched.'}
          of={post} onYes={async (seen) => { const { again, no } = await remove(seen); setWhy(no ?? ''); if (!again && !no) window.location.hash = '#/'; return again ?? null }} />
        <p role="alert" className="refused">{why}</p>
      </div>
    </>
  )
}
