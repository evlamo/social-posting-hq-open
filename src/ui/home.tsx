import { PLACE } from '../limits.ts'
import { day, nameOf, newPost, placesOn, type Post, statusOf } from '../posts.ts'
import { Badge, Heading, PickVideo } from './kit.tsx'
import { hold, now, store, useSaved } from './state.ts'

const SAID = { draft: <Badge kind="plain">Draft</Badge>, approved: <Badge kind="info">Approved</Badge>, posted: <Badge kind="good">Posted</Badge> }

function Row({ post }: { post: Post }) {
  const status = statusOf(post)
  const posted = placesOn(post).filter((p) => post.spots[p].posted).map((p) => PLACE[p].short)
  const step = status === 'draft' ? 'check' : 'post'
  const name = nameOf(post)
  return (
    <li>
      <a href={`#/post/${post.id}/${step}`}>
        <span className="name">{name}</span>
        <span className="note">{[name === post.video.name ? '' : post.video.name, day(post.made), posted.length ? `posted to ${posted.join(', ')}` : ''].filter(Boolean).join(', ')}</span>
      </a>
      {SAID[status]}
    </li>
  )
}

export function Home() {
  const { posts } = useSaved()
  const start = <PickVideo label="Choose a video" main done={(file, { facts }) => {
    const id = crypto.randomUUID()
    hold(id, file, facts.print)
    store.change((all) => [newPost(facts, id, now()), ...all])
    window.location.hash = `#/post/${id}/check`
  }} />
  if (!posts.length) return (
    <section className="start">
      <Heading title="Start">Get a short video ready to post</Heading>
      <p>Check it for Instagram Reels, YouTube Shorts and TikTok. Approve the exact words. Then post it yourself.</p>
      {start}
      <p className="note">The video never leaves this device.</p>
    </section>
  )
  const newest = posts.toSorted((a, b) => b.made.localeCompare(a.made))
  return (
    <>
      <div className="head"><Heading title="Posts">Posts</Heading>{start}</div>
      <ul className="posts">{newest.map((p) => <Row key={p.id} post={p} />)}</ul>
    </>
  )
}
