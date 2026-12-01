import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { PageTitle } from '../components/PageTitle'
import { useProject } from '../lib/project'
import { TOPICS } from '../help/topics'
import { AREAS, type HelpArea, type HelpTopic } from '../help/types'
import { useTour } from '../help/Tour'

/**
 * The user manual: how to do things in CAzen, searchable, each topic a few numbered steps with a
 * picture of the screen. The pictures are taken by the build from a made-up project, so they
 * show the version of CAzen that is running. "Show me" runs the same steps over the real screen.
 */

const words = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean)

/** How well a topic answers a search: every word searched for must be found somewhere. */
function score(t: HelpTopic, q: string[]): number {
  const fields: [string, number][] = [
    [t.title, 6], [t.keywords.join(' '), 4], [t.summary, 2],
    [t.steps.map((s) => s.text).join(' ') + ' ' + (t.notes ?? []).join(' '), 1],
  ]
  let total = 0
  for (const w of q) {
    let best = 0
    for (const [text, weight] of fields) {
      const ws = words(text)
      if (ws.includes(w)) best = Math.max(best, weight * 1.5)
      else if (ws.some((x) => x.startsWith(w) || (w.length > 4 && x.startsWith(w.slice(0, -1))))) best = Math.max(best, weight)
    }
    if (!best) return 0
    total += best
  }
  return total
}

const shotUrl = (id: string, i: number) => `${import.meta.env.BASE_URL}help/${id}-${i + 1}.png`

export default function Help() {
  const { id } = useParams()
  const topic = id ? TOPICS.find((t) => t.id === id) : undefined
  return topic ? <Topic topic={topic} /> : <Index />
}

function Index() {
  const [q, setQ] = useState('')
  const [area, setArea] = useState<HelpArea | null>(null)
  const found = useMemo(() => {
    const query = words(q)
    const pool = TOPICS.filter((t) => !area || t.area === area)
    if (!query.length) return null
    return pool.map((t) => [t, score(t, query)] as const).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]).map(([t]) => t)
  }, [q, area])

  return (
    <div className="help">
      <PageTitle>Help</PageTitle>
      <p className="muted">How to do things in CAzen. Each topic has its steps with pictures, and <b>Show me</b> walks
        through them on the screen.</p>
      <div className="help-search">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} autoFocus
          placeholder="Search — e.g. upload addendum, punch list, round retainage" aria-label="Search help" />
      </div>
      <div className="help-areas">
        <button className={!area ? 'on' : ''} onClick={() => setArea(null)}>Everything</button>
        {AREAS.map((a) => (
          <button key={a.id} className={area === a.id ? 'on' : ''} onClick={() => setArea(area === a.id ? null : a.id)}>{a.label}</button>
        ))}
      </div>
      {found ? (
        found.length ? <div className="help-list">{found.map((t) => <Item key={t.id} t={t} />)}</div>
          : <p className="help-none">Nothing found for “{q}”. Try fewer or other words.</p>
      ) : AREAS.filter((a) => !area || a.id === area).map((a) => (
        <section key={a.id} className="help-group">
          <h2>{a.label}</h2>
          <div className="help-list">{TOPICS.filter((t) => t.area === a.id).map((t) => <Item key={t.id} t={t} />)}</div>
        </section>
      ))}
    </div>
  )
}

function Item({ t }: { t: HelpTopic }) {
  return (
    <Link className="help-item" to={`/help/${t.id}`}>
      <b>{t.title}</b>
      <span>{t.summary}</span>
    </Link>
  )
}

function Topic({ topic }: { topic: HelpTopic }) {
  const { start } = useTour()
  const { current } = useProject()
  const navigate = useNavigate()
  const [zoom, setZoom] = useState<string | null>(null)
  const [broken, setBroken] = useState<Set<number>>(new Set())
  const tourable = topic.steps.some((s) => s.target)
  const area = AREAS.find((a) => a.id === topic.area)
  const related = TOPICS.filter((t) => t.area === topic.area && t.id !== topic.id)

  return (
    <div className="help help-topic">
      <Link to="/help" className="help-back">‹ Help{area ? ` · ${area.label}` : ''}</Link>
      <h1>{topic.title}</h1>
      <p className="help-summary">{topic.summary}</p>
      {tourable && (
        <div className="help-show">
          <button className="primary" disabled={!current} onClick={() => start(topic.id)}>Show me</button>
          {!current && <span className="muted small"> Choose a project first — <button className="link" onClick={() => navigate('/')}>projects</button>.</span>}
        </div>
      )}
      <ol className="help-steps">
        {topic.steps.map((s, i) => (
          <li key={i}>
            <p>{s.text}</p>
            {s.target && !s.noShot && !broken.has(i) && (
              <img src={shotUrl(topic.id, i)} alt="" loading="lazy" onClick={() => setZoom(shotUrl(topic.id, i))}
                onError={() => setBroken((b) => new Set(b).add(i))} />
            )}
          </li>
        ))}
      </ol>
      {topic.notes?.length ? (
        <div className="help-notes">
          <h2>Good to know</h2>
          <ul>{topic.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </div>
      ) : null}
      {related.length > 0 && (
        <p className="help-related">Also in {area?.label}: {related.map((t, i) => (
          <span key={t.id}>{i ? ' · ' : ''}<Link to={`/help/${t.id}`}>{t.title}</Link></span>
        ))}</p>
      )}
      {zoom && <div className="help-zoom" onClick={() => setZoom(null)}><img src={zoom} alt="" /></div>}
    </div>
  )
}
