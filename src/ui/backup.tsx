import { useState } from 'react'
import { MAX_FILE, merge, pack, unpack } from '../backup.ts'
import { Ask, Heading, PickFile } from './kit.tsx'
import { hold, now, saveFile, store, useSaved } from './state.ts'

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

export function Backup() {
  const { posts } = useSaved()
  const [said, setSaid] = useState('')
  const [why, setWhy] = useState('')
  const load = async (file: File) => {
    setSaid('')
    setWhy('')
    if (file.size > MAX_FILE) { setWhy('That file is too big to be a backup from this page.'); return }
    const read = unpack(await file.text().catch(() => ''))
    if ('why' in read) { setWhy(read.why); return }
    let text = ''
    store.change((here) => {
      const m = merge(here, read.posts)
      text = [m.added && `${many(m.added, 'post')} added`, m.updated && `${many(m.updated, 'post')} updated`, m.same && `${many(m.same, 'post')} already here`].filter(Boolean).join(', ')
      return m.posts
    })
    setSaid(text ? `${text}.` : 'That backup has no posts in it.')
  }
  return (
    <>
      <Heading title="Backup">Backup</Heading>
      <p>Your posts are kept in this browser only. A backup is one file with all your text, approvals and links. It does not hold your videos.</p>
      <div className="row">
        {posts.length > 0 && <button type="button" className="button main" onClick={() => {
          saveFile(new Blob([pack(posts, now())], { type: 'application/json' }), `social-posting-hq-backup-${new Date().toLocaleDateString('en-CA')}.json`)
          setWhy('')
          setSaid(`${many(posts.length, 'post')} saved to your downloads.`)
        }}>Save a backup</button>}
        <PickFile label="Load a backup" main={!posts.length} accept=".json,application/json" pick={(f) => void load(f)} />
      </div>
      <p role="status">{said}</p>
      <p role="alert" className="refused">{why}</p>
      {posts.length > 0 && <div className="end"><Ask
        label="Delete everything" title="Delete everything?" yes="Delete everything" keep="Keep my posts"
        text={`This removes ${many(posts.length, 'post')} from this browser, with the record of what you posted. Your video files are not touched.`}
        onYes={() => { for (const p of posts) hold(p.id, null); store.change(() => []); setWhy(''); setSaid('Everything was deleted.') }}
      /></div>}
    </>
  )
}
