import { useState } from 'react'
import { broughtBack, keptHere, markNews, MAX_FILE, merge, pack, sift, unpack } from '../backup.ts'
import { PLACE } from '../limits.ts'
import { day, nameOf, type Post } from '../posts.ts'
import { Ask, Heading, PickFile } from './kit.tsx'
import { askToKeep, newest, now, removeAll, saveFile, store, useSaved } from './state.ts'

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** Says when this list was last saved as a file. The year is there only when it is another one. */
export function LastBackup() {
  const at = store.backup()
  return at ? `Last backup from this browser: ${day(at, new Date(at).getFullYear() !== new Date().getFullYear())}.` : 'No backup date recorded in this browser.'
}

type Marks = ReturnType<typeof broughtBack>
const NONE: Record<'back' | 'swapped' | 'linked', Marks> = { back: [], swapped: [], linked: [] }
const MARKS = [
  ['back', 'These are marked as posted here now, because the backup says so:'],
  ['swapped', 'The version of the post in the backup changed last, so its mark counts. The mark that was here is beside it:'],
  ['linked', 'The mark of these got its link from the backup:'],
] as const

export function Backup() {
  const { posts, trouble } = useSaved()
  const [said, setSaid] = useState('')
  const [why, setWhy] = useState('')
  /** What can be read of a file that is damaged. It is loaded only after a yes. */
  const [part, setPart] = useState<{ posts: Post[]; left: number } | null>(null)
  const [marks, setMarks] = useState(NONE)
  const [newer, setNewer] = useState<string[]>([])
  const say = (good: string, bad = '') => { setSaid(good); setWhy(bad); setPart(null); setMarks(NONE); setNewer([]) }

  const take = async (from: Post[], left = 0) => {
    let text = ''
    let back = NONE
    let older: string[] = []
    const kept = await store.change((here) => {
      const m = merge(here, from)
      back = { back: broughtBack(here, from), ...markNews(here, from) }
      older = keptHere(here, from)
      const updated = m.updated - older.length
      text = [m.added && `${many(m.added, 'post')} added`, updated && `${many(updated, 'post')} updated`, older.length && `${many(older.length, 'post')} kept from this browser`, m.same && `${many(m.same, 'post')} already here`].filter(Boolean).join(', ')
      return m.posts
    })
    // The notice above the page says why.
    if (!kept && store.get().trouble === 'refused') { say('', 'Nothing was loaded.'); return }
    say(text ? `${text}.${left ? ` ${left} could not be read and ${left === 1 ? 'was' : 'were'} left out.` : ''}` : 'That backup has no posts in it.')
    setMarks(back)
    setNewer(older)
    askToKeep()
  }
  const load = async (file: File) => {
    say('')
    if (file.size > MAX_FILE) { setWhy('That file is too big to be a backup from this page.'); return }
    const text = await file.text().catch(() => '')
    const read = unpack(text)
    if ('posts' in read) { take(read.posts); return }
    setWhy(read.why)
    const some = sift(text)
    if (some.posts.length) setPart({ posts: some.posts, left: some.unread.length + some.lost.length })
  }
  return (
    <>
      <Heading title="Backup">Backup</Heading>
      <p>Your posts are kept in this browser only. A backup is one file with all your text, approvals and links. It does not hold your videos.</p>
      <p>{posts.length > 0 && trouble !== 'blocked' && <b><LastBackup /> </b>}Browsers can clear what a page saved. Safari may do it after 7 days without a visit.</p>
      <div className="row">
        {posts.length > 0 && <button type="button" className="button main" onClick={async () => {
          say('')
          let count = 0
          const dated = await store.download((all) => {
            const at = now()
            count = all.length
            saveFile(new Blob([pack(all, at)], { type: 'application/json' }), `social-posting-hq-backup-${new Date().toLocaleDateString('en-CA')}.json`)
            return at
          })
          if (!count) { say('', 'There are no posts left to back up.'); return }
          askToKeep()
          say(`${many(count, 'post')} saved to your downloads.`, dated ? '' : 'The backup date was not saved.')
        }}>Save a backup</button>}
        <PickFile label="Load a backup" main={!posts.length} accept=".json,.txt,application/json,text/plain" pick={(f) => void load(f)} />
      </div>
      <p role="status">{said}</p>
      {MARKS.map(([kind, what]) => marks[kind].length > 0 && (
        <div key={kind} className="again">
          <p>{what}</p>
          <ul>{marks[kind].map(({ id, place }) => { const post = newest(id); return post && <li key={id + place}><a href={`#/post/${id}/post`}>{nameOf(post)}, {PLACE[place].short}</a></li> })}</ul>
        </div>
      ))}
      {newer.length > 0 && (
        <div className="again">
          <p>Kept the version from this browser. The other text or mark is beside the post:</p>
          <ul>{newer.map((id) => { const post = newest(id); return post && <li key={id}><a href={`#/post/${id}/write`}>{nameOf(post)}</a></li> })}</ul>
        </div>
      )}
      <p role="alert" className="refused">{why}</p>
      {part && <button type="button" className="button" onClick={() => take(part.posts, part.left)}>Load the {many(part.posts.length, 'post')} that can be read</button>}
      {posts.length > 0 && <div className="end"><Ask
        quiet label="Delete everything" title="Delete everything?" yes="Delete everything" keep="Keep my posts"
        text={`This removes ${many(posts.length, 'post')} from this browser, with the record of what you posted. Your video files are not touched.`}
        of={posts} onYes={async (seen) => { const { again, no } = await removeAll(seen); if (!again) say(no ? '' : 'Everything was deleted.', no); return again ?? null }}
      /></div>}
    </>
  )
}
