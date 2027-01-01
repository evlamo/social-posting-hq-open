import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { PLACES } from '../limits.ts'
import { NAME, REPO } from '../site.ts'
import { Backup } from './backup.tsx'
import { Home } from './home.tsx'
import { Ask, Heading } from './kit.tsx'
import { Limits } from './limits.tsx'
import { PostPage, STEPS, type Step } from './post.tsx'
import { SampleNote, SampleStart, useOpening } from './sample.tsx'
import { requested, SAMPLE, saveFile, store, useSaved } from './state.ts'

const listen = (fn: () => void) => { window.addEventListener('hashchange', fn); return () => window.removeEventListener('hashchange', fn) }

/** Most saves are done at once. The message comes only for one that takes longer, so it does not blink with every letter. */
function Saving() {
  const [long, setLong] = useState(false)
  useEffect(() => {
    const wait = setTimeout(() => setLong(true), 500)
    return () => clearTimeout(wait)
  }, [])
  return long ? <span className="saving" role="status">Saving changes...</span> : null
}

function Trouble() {
  const { trouble, damaged, saving } = useSaved()
  const [copy, setCopy] = useState<string | null>(null)
  const name = 'social-posting-hq-unreadable.txt'
  const note = useRef<HTMLDivElement>(null)
  const stay = trouble === 'full' || trouble === 'refused' || trouble === 'blocked'
  // The message stays at the top of the window. If it lands on the field that is being typed in, the page moves so both are in sight.
  // It waits a moment, because browsers move the page themselves first when something is added above.
  useEffect(() => {
    if (!stay) return
    const wait = setTimeout(() => {
      const field = document.activeElement
      if (!note.current || !field?.matches('input, textarea')) return
      const over = note.current.getBoundingClientRect().bottom + 40 - field.getBoundingClientRect().top
      if (over > 0) window.scrollBy(0, -over)
    }, 60)
    return () => clearTimeout(wait)
  }, [stay])
  if (SAMPLE) return null
  if (!trouble) return saving ? <Saving /> : null
  return (
    <div ref={note} className={stay ? 'trouble stay' : 'trouble'} role="alert">
      {trouble === 'blocked' && <p><b>This browser is not letting the page save.</b> Your changes will be gone when you close this tab. <a href="#/backup">Save a backup</a> and check for the file before you leave.</p>}
      {trouble === 'full' && <p><b>This browser’s storage is full, so your last change is not saved.</b> <a href="#/backup">Save a backup</a> and check for the file before deleting old posts.</p>}
      {trouble === 'refused' && <p><b>Your last change could not be saved, so it was not made.</b> Your posts are as they were.</p>}
      {trouble === 'damaged' && <p><b>Your saved list could not be read.</b> Nothing was thrown away. Save the copy, then load it or a backup in <a href="#/backup">Backup</a>.</p>}
      {trouble === 'part' && <p><b>Part of your saved list could not be read.</b> Your other posts are here. Save a copy of that part.</p>}
      {damaged !== null && (
        <div className="row">
          <button type="button" className="button" onClick={() => { saveFile(new Blob([damaged], { type: 'text/plain' }), name); setCopy(damaged) }}>Save the copy</button>
          {copy === damaged && <p role="status">{requested(name)}</p>}
          {trouble !== 'blocked' && <Ask quiet label="Delete the copy" title="Delete the copy?" text="Check for the file first if you need it. What could not be read is gone after this. Your other posts stay." keep="Keep the copy" yes="Delete the copy" of={damaged} onYes={async (seen) => (await store.drop(seen) ? null : 'The copy could not be deleted. Save it again first.')} />}
        </div>
      )}
    </div>
  )
}

function Screen({ path }: { path: string }) {
  const { posts } = useSaved()
  if (path === '/limits') return <Limits />
  if (path === '/backup') return SAMPLE ? <><Heading title="Backup">Backup</Heading><p>There is nothing to back up here. With your own posts, you can request a file with your text, approvals and links, then load it again.</p></> : <Backup />
  const [, id, step, mark] = /^\/post\/([\w-]+)\/(\w+)(?:\/(\w+))?$/.exec(path) ?? []
  const post = posts.find((p) => p.id === id)
  const place = PLACES.find(p => p === mark)
  if (post && STEPS.some((s) => s.id === step) && (!mark || (step === 'post' && place))) {
    return <PostPage key={path} post={post} step={step as Step} mark={place} />
  }
  if (path !== '/') return <><Heading title="Not found">That post is not here</Heading><p>It may have been deleted, or made in another browser.</p><p><a href="#/">See all posts</a></p></>
  return SAMPLE && !posts.length ? <SampleStart /> : <Home />
}

export function App() {
  const path = useSyncExternalStore(listen, () => window.location.hash.slice(1) || '/')
  const opening = useOpening(SAMPLE)
  return (
    <>
      <header>
        <a href="#/" className="brand">{NAME}</a>
        <nav aria-label="Pages">
          <a href="#/limits" aria-current={path === '/limits' ? 'page' : undefined}>Limits</a>
          <a href="#/backup" aria-current={path === '/backup' ? 'page' : undefined}>Backup</a>
        </nav>
      </header>
      <main>
        {SAMPLE && <SampleNote />}
        <Trouble />
        {opening ? <p role="status">Opening the sample</p> : <Screen path={path} />}
      </main>
      <footer>
        <a href={REPO} target="_blank" rel="noreferrer">Source code</a>
        <a href="licenses.txt">Licenses</a>
      </footer>
    </>
  )
}
