import { LIMITS, NOT_FOUND, PLACE, PLACES } from '../limits.ts'
import { day } from '../posts.ts'
import { Heading } from './kit.tsx'

const KIND = { help: '', developer: 'Written for software that posts', news: 'News report, not confirmed by TikTok' }

export function Limits() {
  const all = Object.entries(LIMITS)
  const days = [...new Set(all.map(([, l]) => l.checked))].toSorted().map((d) => day(`${d}T12:00:00`))
  const read = days.length > 1 ? `from ${days[0]!} to ${days.at(-1)!}` : `on ${days[0]!}`
  return (
    <>
      <Heading title="Limits">Limits</Heading>
      <p>Each one links to the page it came from. All were read {read}. Platforms change them without notice.</p>
      {PLACES.map((place) => (
        <section key={place}>
          <h2>{PLACE[place].name}</h2>
          <dl className="limits">
            {all.filter(([, l]) => l.place === place).map(([id, l]) => (
              <div key={id}>
                <dt>{l.about}</dt>
                <dd>{l.says}</dd>
                <dd className="note"><a href={l.source.url} target="_blank" rel="noreferrer">{l.source.title}</a>{KIND[l.source.kind] && <span>{KIND[l.source.kind]}</span>}</dd>
              </div>
            ))}
          </dl>
          <p className="note">What we could not find: {NOT_FOUND[place]}</p>
        </section>
      ))}
    </>
  )
}
