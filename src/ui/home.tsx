import { TITLE } from '../site.ts'
import { about, nameOf, placesOn, type Post, statusOf } from '../posts.ts'
import { LastBackup } from './backup.tsx'
import { Badge, Heading, PickVideo } from './kit.tsx'
import { begin, now, SAMPLE, useSaved } from './state.ts'

/** One thing about a post. Something that waits for an answer comes first. */
function Mark({ post, posted }: { post: Post; posted: number }) {
  if (post.aside) return <Badge kind="warn">Needs a look</Badge>
  switch (statusOf(post)) {
    case 'draft': return <Badge kind="plain">Draft</Badge>
    case 'approved': return <Badge kind="info">Approved</Badge>
    case 'part': return <Badge kind="plain">{posted} of {placesOn(post).length} posted</Badge>
    case 'posted': return <Badge kind="good">Posted</Badge>
  }
}

function Row({ post }: { post: Post }) {
  const step = statusOf(post) === 'draft' ? 'check' : 'post'
  return (
    <li>
      <a href={`#/post/${post.id}/${step}`}>
        <span className="name">{nameOf(post)}</span>
        <span className="note">{about(post, now())}</span>
      </a>
      <Mark post={post} posted={placesOn(post).filter((p) => post.spots[p].posted).length} />
    </li>
  )
}

export function Home() {
  const { posts, trouble } = useSaved()
  const start = <PickVideo label="Choose a video" main done={(file, { facts }) => begin(file, facts)} />
  if (!posts.length) return (
    <section className="start">
      <Heading title={TITLE}>Get a short video ready to post</Heading>
      <p>Check it for Instagram Reels, YouTube Shorts and TikTok. It also finds missing sound and files that stop early. Approve the exact words. Then post it yourself.</p>
      {start}
      <p className="note">The video never leaves this device.</p>
      <p>No video at hand? <a href="?sample">Look around with a sample</a></p>
    </section>
  )
  const newest = posts.toSorted((a, b) => b.made.localeCompare(a.made))
  return (
    <>
      <div className="head"><Heading title="Posts">Posts</Heading>{!SAMPLE && start}</div>
      <ul className="posts">{newest.map((p) => <Row key={p.id} post={p} />)}</ul>
      {!SAMPLE && trouble !== 'blocked' && <p className="note">This list is kept in this browser only. Safari may clear it after 7 days without a visit. <LastBackup /> <a href="#/backup">Make a backup</a></p>}
    </>
  )
}
