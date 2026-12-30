import { useRef, useState } from 'react'
import { type Check, checkText, checkVideo, clock, codecName, countText, type Facts, rateName, weight } from '../checks.ts'
import { PLACE, type PlaceId, PLACES } from '../limits.ts'
import {
  addLink, approve, type Aside, blockers, day, exact, markPosted, MOVED, nameOf, placesOn, type Post, postedBefore, shareText, swapVideo, turn, unapprove, unpost, wordsFor, write,
} from '../posts.ts'
import { LONGEST_LINK, type Words } from '../text.ts'
import { Ask, Badge, Checks, Field, Heading, PickVideo, Video } from './kit.tsx'
import { Others } from './other.tsx'
import { attempt, copied, copiedOld, handOver, hold, newest, now, remove, SAMPLE, stopped, store, update, useFile, useSaved } from './state.ts'

export const STEPS = [{ id: 'check', name: 'Check' }, { id: 'write', name: 'Write' }, { id: 'approve', name: 'Approve' }, { id: 'post', name: 'Post' }] as const
export type Step = (typeof STEPS)[number]['id']

const CLEARED = { text: 'The text changed, so the approval was cleared.', video: 'The video changed, so the approval was cleared.' }
const list = (places: PlaceId[]) => new Intl.ListFormat('en-US').format(places.map((p) => PLACE[p].short))

/** Asks for the video again after a reload or a change in another tab, and refuses to pretend a different file is the same one. */
function Again({ post, main, details }: { post: Post; main?: boolean; details?: boolean }) {
  const { moved } = useFile(post)
  const [other, setOther] = useState<{ file: File; facts: Facts } | null>(null)
  const use = (file: File, facts: Facts) => { hold(post.id, file, facts.print); update(post.id, (p) => swapVideo(p, facts, now())); setOther(null) }
  if (other) return (
    <div className="again" role="alert">
      <p><b>{other.file.name} is a different video.</b> Using it clears any approval.{details && ` The details here are for ${post.video.name}.`}</p>
      <div className="row">
        <button type="button" className="button" onClick={() => setOther(null)}>Keep the first video</button>
        <button type="button" className="button" onClick={() => use(other.file, other.facts)}>Use this video</button>
      </div>
    </div>
  )
  // Reading a file takes a while, so the answer is compared with the post as it is by then.
  const done = (file: File, facts: Facts) => { if (facts.print === newest(post.id)?.video.print) hold(post.id, file, facts.print); else setOther({ file, facts }) }
  return (
    <div className="again" role={moved ? 'alert' : undefined}>
      {moved
        ? <p><b>{MOVED}</b> Choose <b>{post.video.name}</b> again to go on.</p>
        : <p>This page does not keep your video. Choose <b>{post.video.name}</b> again and it checks that it is the same file.</p>}
      <PickVideo label="Choose the video again" main={main} done={(file, { facts }) => done(file, facts)} />
    </div>
  )
}

function Next({ post, to, main }: { post: Post; to: Step; main: boolean }) {
  return <div className="next"><a className={`button ${main ? 'main' : ''}`} href={`#/post/${post.id}/${to}`}>Next: {STEPS.find((s) => s.id === to)!.name.toLowerCase()}</a></div>
}

function FactList({ f }: { f: Facts }) {
  const unknown = 'Could not check'
  const rows: [string, string][] = [
    ['Picture size', f.width && f.height ? `${f.width} x ${f.height}` : unknown],
    ['Length', f.seconds ? clock(f.seconds) : unknown],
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
  const twins = posts.filter((p) => p.id !== post.id && p.video.print === post.video.print)
  return (
    <>
      <div className="split">
        <div className="side">
          {file ? <Video url={file.url} name={post.video.name} onPlay={store.refresh} /> : <Again post={post} details />}
          <FactList f={post.video} />
          {file && !SAMPLE && !PLACES.some((p) => post.spots[p].posted) && <PickVideo label="Change the video" done={(next, { facts }) => { hold(post.id, next, facts.print); update(post.id, (p) => swapVideo(p, facts, now())) }} />}
        </div>
        <div className="places">
          {twins[0] && <p className="again">This video is also in <a href={`#/post/${twins[0].id}/check`}>{nameOf(twins[0])}</a>, made {day(twins[0].made)}.</p>}
          {PLACES.map((place) => {
            const s = post.spots[place]
            const checks = checkVideo(place, post.video)
            const look = checks.filter((c) => c.state !== 'ok' && c.state !== 'open')
            const rest = checks.filter((c) => c.state === 'ok' || c.state === 'open')
            return (
              <section key={place} className={s.on ? '' : 'off'}>
                <div className="line">
                  <h2><label><input type="checkbox" checked={s.on} disabled={!!s.posted} onChange={(e) => update(post.id, (p) => turn(p, place, e.target.checked, now()))} />{PLACE[place].name}</label></h2>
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
  const other = (what: keyof Words) => <Others post={post} show={(a) => a.what === what && a.place === (name ?? null)} />
  return (
    <>
      {title && <Field label={name ? 'Title' : 'Title, for YouTube only'} value={words.title} onChange={(v) => change({ title: v })}>{other('title')}</Field>}
      <Field label={name ? `${PLACE[name].textName}${on}` : 'Caption'} rows={6} value={words.caption} onChange={(v) => change({ caption: v })}>{other('caption')}</Field>
      <Field label={`Hashtags${on}`} note={TAGS_NOTE} value={words.tags} onChange={(v) => change({ tags: v })}>{other('tags')}</Field>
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
  return (
    <>
      <div className="split words">
        <div>
          {sharing.length > 0
            ? <Fields post={post} words={post.words} title={sharing.includes('youtube')} change={(w) => update(post.id, (p) => write(p, null, w, now()))} />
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
                {s.own && <div className="own"><Fields post={post} words={w} title={place === 'youtube'} name={place} change={(c) => update(post.id, (p) => write(p, place, c, now()))} /></div>}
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

function Card({ post, place, main }: { post: Post; place: PlaceId; main: boolean }) {
  const { file } = useFile(post)
  const { posts } = useSaved()
  const [why, setWhy] = useState('')
  const head = useRef<HTMLHeadingElement>(null)
  const s = post.spots[place]
  const { name, short } = PLACE[place]
  const e = s.posted ?? exact(post, place)
  const issues = s.posted ? [] : [...checkVideo(place, post.video), ...checkText(place, exact(post, place), wordsFor(post, place))].filter((c) => c.state !== 'ok' && c.state !== 'open')
  const before = s.posted ? undefined : postedBefore(post, place, posts)
  const stuck = blockers(post, place).length > 0
  /** Only the text is in the way, so it can be fixed in Write. */
  const words = !checkVideo(place, post.video).some((c) => c.state === 'bad')
  // The button that was pressed goes away, so the focus moves to the name of the place.
  const say = () => {
    const no = attempt(post, place, (p, all, fileHere) => approve(p, place, all, fileHere, now()))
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
      {file && (!s.posted || s.posted.print === post.video.print) && <Video url={file.url} name={`${post.video.name} for ${short}`} onPlay={store.refresh} />}
      {e.title && <p className="title">{e.title}</p>}
      {e.text ? <p className="text">{e.text}</p> : <p className="note">No text</p>}
      <div className="foot">
        <Checks checks={issues} />
        {before && !s.approved && <p className="cleared">You posted this video to {short} on {day(before.spots[place].posted!.at)}, with other text.</p>}
        <p className="cleared" role="status">{s.cleared && !s.approved && !s.posted ? CLEARED[s.cleared] : ''}</p>
        {!s.posted && !s.approved && (stuck
          ? <p className="note">Fix this first{words && <> in <a href={`#/post/${post.id}/write`}>Write</a></>}, or turn {short} off in <a href={`#/post/${post.id}/check`}>Check</a>.</p>
          : file && <button type="button" className={`button ${main ? 'main' : ''}`} onClick={say}>Approve for {short}</button>)}
        {s.approved && !s.posted && <button type="button" className="quiet" onClick={() => { update(post.id, (p) => unapprove(p, place, now())); head.current?.focus() }}>Take back approval<span className="hidden"> for {short}</span></button>}
        <p role="alert" className="refused">{why}</p>
      </div>
    </section>
  )
}

function ApproveStep({ post }: { post: Post }) {
  const { file, moved } = useFile(post)
  const on = placesOn(post)
  const waiting = on.filter((p) => !post.spots[p].approved && !post.spots[p].posted)
  const next = waiting.find((p) => !blockers(post, p).length)
  return (
    <>
      {!file && (next || moved) && <Again post={post} main />}
      {on.length ? <div className="cards">{on.map((p) => <Card key={p} post={post} place={p} main={p === next} />)}</div> : <p>No place is chosen. <a href={`#/post/${post.id}/check`}>Choose where to post</a></p>}
      {waiting.length < on.length && <Next post={post} to="post" main={!next} />}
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

/** `was` is the link of a mark that was just taken back, so it does not have to be pasted again. */
function Hand({ post, place, was, done, undone }: { post: Post; place: PlaceId; was: string; done: () => void; undone: (link: string) => void }) {
  const { file, moved } = useFile(post)
  const [link, setLink] = useState(was)
  /** Why the last button did nothing, and which one it was. The next button that is pressed takes its place. */
  const [no, setNo] = useState<{ at: 'title' | 'text' | 'save' | 'mark'; why: string } | null>(null)
  const why = (at: NonNullable<typeof no>['at']) => (no?.at === at ? no.why : '')
  const [busy, setBusy] = useState(false)
  const s = post.spots[place]
  const { short, textName, opens, how, example } = PLACE[place]
  if (s.posted) {
    const { posted } = s
    const today = exact(post, place)
    const sameText = posted.title === today.title && posted.text === today.text
    return (
      <>
        <p>Posted {day(posted.at)}. {posted.link && <a href={posted.link} target="_blank" rel="noreferrer">See it on {short}</a>}</p>
        {!posted.link && (
          <form className="link" onSubmit={(e) => { e.preventDefault(); const says = attempt(post, place, (p, all) => addLink(p, place, link, all, now())); setNo(says ? { at: 'mark', why: says } : null) }}>
            <Field label="Link to the post" value={link} onChange={setLink} max={LONGEST_LINK} placeholder={example} />
            <button type="submit" className="button">Add the link</button>
          </form>
        )}
        <p role="alert" className="refused">{why('mark')}</p>
        <Ask quiet label="Mark as not posted" title={`Not posted to ${short}?`} text={`The mark and the link go away, and you can post it again. ${sameText ? '' : 'The text you posted goes away too, because the text of this post is different now. '}This does not delete anything on the site.`} keep="Keep the mark" yes="Remove the mark"
          of={post} onYes={(seen) => { const says = attempt(seen, place, (p) => ({ ok: true, post: unpost(p, place, now()) })); if (!says) undone(posted.link); return says }} />
      </>
    )
  }
  if (!s.approved) return <p>Not approved yet. <a href={`#/post/${post.id}/approve`}>Go to approve</a></p>
  if (moved) return <Again post={post} />
  const ending = /\.[a-z0-9]{2,4}$/i.exec(post.video.name)?.[0] ?? '.mp4'
  const save = async () => {
    if (busy) return
    setBusy(true)
    const says = await handOver(post, place, `${slug(nameOf(post)) || 'video'}${ending}`)
    setBusy(false)
    setNo(says ? { at: 'save', why: says } : null)
  }
  const copy = (at: 'title' | 'text', text: string) => () => {
    const says = stopped(post, place)
    setNo(says ? { at, why: `Not copied. ${says}` } : null)
    if (!says) copied(post, place, at, text)
    return !says
  }
  const mark = () => {
    const says = copiedOld(post, place) ?? attempt(post, place, (p, all) => markPosted(p, place, link, all, now()))
    setNo(says ? { at: 'mark', why: says } : null)
    if (!says) done()
  }
  // One text can wait on the clipboard while the site opens. Of two, the second copy would wipe the first, so then the site comes first.
  const site = <li><a className="button" href={opens} target="_blank" rel="noopener noreferrer">Open {short}<span className="hidden"> in a new tab</span></a><p className="note">{how} On a phone, use the {short} app instead.</p></li>
  return (
    <form onSubmit={(e) => { e.preventDefault(); mark() }}>
      <ol className="hand">
        <li>
          {why('save') && <p role="alert" className="refused">{why('save')}</p>}
          {file ? <div className="row"><button type="button" className="button" onClick={() => void save()}>Save the video</button><span role="status">{busy ? 'Checking the video' : ''}</span></div> : <Again post={post} />}
        </li>
        {s.approved.title && site}
        {s.approved.title && <li><Copy label="Copy title" text={s.approved.title} why={why('title')} start={copy('title', s.approved.title)} /></li>}
        {s.approved.text && <li><Copy label={`Copy ${textName.toLowerCase()}`} text={s.approved.text} why={why('text')} start={copy('text', s.approved.text)} /></li>}
        {!s.approved.title && site}
        <li><Field label="Link to the post (optional)" value={link} onChange={setLink} max={LONGEST_LINK} placeholder={example} /></li>
      </ol>
      <button type="submit" className="button main">Mark as posted</button>
      <p role="alert" className="refused">{why('mark')}</p>
    </form>
  )
}

function PostStep({ post }: { post: Post }) {
  const on = placesOn(post)
  const ready = on.find((p) => post.spots[p].approved && !post.spots[p].posted)
  const [picked, setPicked] = useState<PlaceId | null>(null)
  const open = picked ?? ready ?? on[0]
  const heads = useRef<Partial<Record<PlaceId, HTMLButtonElement | null>>>({})
  const [was, setWas] = useState<Partial<Record<PlaceId, string>>>({})
  const show = (place: PlaceId) => { setPicked(place); heads.current[place]?.focus() }
  /** After one is posted, the next approved one opens. */
  const finish = (place: PlaceId) => show(on.find((p) => p !== place && post.spots[p].approved && !post.spots[p].posted) ?? place)
  const left = on.filter((p) => !post.spots[p].posted)
  return (
    <>
      <p>{!on.length ? 'No place is chosen.' : ready ? 'You post it yourself. Do these steps for each place.' : left.length ? 'Approve it first. After that, the steps for posting it yourself show here.' : `All done. You posted this to ${list(on)}.`}</p>
      <div className="stack">
        {on.map((place) => {
          const s = post.spots[place]
          return (
            <section key={place}>
              <div className="line">
                <h2><button type="button" ref={(b) => { heads.current[place] = b }} aria-expanded={open === place} onClick={() => setPicked(place)}>{PLACE[place].name}</button></h2>
                {s.posted ? <Badge kind="good">Posted</Badge> : s.approved ? <Badge kind="info">Approved</Badge> : <Badge kind="plain">Draft</Badge>}
              </div>
              {open === place && <div className="body"><Hand key={`${place}${!!s.posted}`} post={post} place={place} was={was[place] ?? ''} done={() => finish(place)} undone={(link) => { setWas({ ...was, [place]: link }); show(place) }} /></div>}
            </section>
          )
        })}
      </div>
    </>
  )
}

export function PostPage({ post, step }: { post: Post; step: Step }) {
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
      {step === 'post' && <PostStep post={post} />}
      <div className="end">
        <Ask quiet label="Delete this post" title="Delete this post?" yes="Delete the post" keep="Keep the post"
          text={PLACES.some((p) => post.spots[p].posted) ? 'The text and the record of what you posted go away, so this page can no longer warn you about posting it twice. Your video file is not touched.' : 'The text and approvals go away. Your video file is not touched.'}
          of={post} onYes={(seen) => { const { again, no } = remove(seen); setWhy(no ?? ''); if (!again && !no) window.location.hash = '#/'; return again ?? null }} />
        <p role="alert" className="refused">{why}</p>
      </div>
    </>
  )
}
