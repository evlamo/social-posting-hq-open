import { useEffect, useRef } from 'react'
import { PLACE } from '../limits.ts'
import { type Aside, asideKey, day, dropAside, type Post, swapAside } from '../posts.ts'
import { bringUp } from './kit.tsx'
import { now, update } from './state.ts'

const FIELD = { title: 'title', caption: 'caption', tags: 'hashtags' }

/** A long text scrolls in its own box, so the keyboard has to be able to get into it. */
// oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
const Text = ({ children }: { children: string }) => <p className="text" tabIndex={0}>{children}</p>

function Said({ post, a }: { post: Post; a: Aside }) {
  const { what, place, text } = a
  if (what === 'back') return <p>This post was deleted in one tab and changed in another, so it was kept.</p>
  if (what === 'video') return <p><b>Another video was chosen: {text}.</b> It was changed in two tabs, or by a backup. This post uses {post.video.name}.</p>
  const on = place ? PLACE[place].short : ''
  if (a.mark) {
    const { at, file, title, text: words, link, print, name } = a.mark
    const counts = post.spots[place!].posted
    const alike = post.aside?.some((b) => b !== a && b.place === place && b.mark && day(b.mark.at) === day(at) && b.mark.file === file && b.mark.link === link && b.mark.title === title && b.mark.text === words)
    return (
      <>
        <p><b>There is another mark for {on}: posted {day(at)}.</b>{counts && ` The mark from the last edited version of the post counts: ${day(counts.at)}.`}</p>
        {alike && <p>These records look alike. Post name: {name || 'not kept'}. Video fingerprint starts with {print.slice(0, 8)}.</p>}
        <p>Marked as posted on {day(at)}: {file ?? 'a video (its file name was not kept)'}{title || words ? ', with this text:' : ', without text.'}</p>
        {(title || words) && <Text>{[title, words].filter(Boolean).join('\n\n')}</Text>}
        {link ? <><p>Its link:</p><Text>{link}</Text></> : <p>It has no link.</p>}
        <p><b>Delete this record</b> deletes only this other record from your list{counts && ` and keeps the mark for ${day(counts.at)}`}.{link && ' Copy its link first if you still need it.'}</p>
      </>
    )
  }
  if (what === 'posted') return text && text !== post.spots[place!].posted?.link
    ? <><p><b>There is another link for {on}.</b> It was changed in two tabs, or by a backup.</p><Text>{text}</Text></>
    : <p><b>{on} is still marked as posted.</b> The mark was removed in one tab and changed in another.</p>
  return <><p><b>There {what === 'tags' ? 'are other' : 'is another'} {FIELD[what]}{on && ` for ${on}`}.</b> {what === 'tags' ? 'They were' : 'It was'} changed in two tabs, or by a backup. If you delete {what === 'tags' ? 'them' : 'it'}, the text in your post stays.</p><Text>{text}</Text></>
}

/** What two tabs, or this browser and a backup, had differently, with a way to use it or be done with it. */
export function Others({ post, show }: { post: Post; show: (a: Aside) => boolean }) {
  // Older lists can repeat the same notice. Its button dismisses all identical copies.
  const all = [...new Map((post.aside ?? []).filter(show).map((a) => [asideKey(a), a])).values()]
  const box = useRef<HTMLDivElement>(null)
  const had = useRef(all.length)
  useEffect(() => {
    if (all.length > had.current) bringUp(box.current?.lastElementChild)
    had.current = all.length
  }, [all.length])
  // The button that was pressed goes away, so the focus moves to the name of the post.
  const act = async (fn: (post: Post) => Post) => {
    await update(post.id, fn)
    const heading = document.querySelector('h1')
    heading?.focus({ preventScroll: true })
    heading?.scrollIntoView({ block: 'center' })
  }
  return (
    <div ref={box} className="others">
      {all.map((a) => {
        const { what, place } = a
        const words = what === 'title' || what === 'caption' || what === 'tags'
        const about = words ? <span className="hidden">, {FIELD[what]}{place && ` for ${PLACE[place].short}`}</span> : null
        return (
          <div key={asideKey(a)} className="other" role="status">
            <Said post={post} a={a} />
            <div className="row">
              {words && !(place && post.spots[place].posted) && <button type="button" className="button" onClick={() => act((p) => swapAside(p, a, now()))}>Use this one{about}</button>}
              <button type="button" className={words ? 'quiet' : 'button'} onClick={() => act((p) => dropAside(p, a, now()))}>{words ? <>Delete this one{about}</> : a.mark ? 'Delete this record' : 'OK'}</button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
