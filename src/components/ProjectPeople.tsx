import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { invite, listProjectPeople, PROJECT_ROLES, type ProjectPerson, type ProjectRole } from '../lib/access'
import { useFirm } from '../lib/firm'
import { InviteMail } from './InviteMail'

/**
 * Who is on a project, and a way for anyone on it to add someone else.
 *
 * Jacob, 12/1: once an admin has put one person on a project, that person can bring in the rest.
 * Taking someone off stays with admins, in Settings — there is no remove here for anyone.
 */
export function ProjectPeople({ projectId, firmId }: { projectId: string; firmId: string }) {
  const { isAdmin } = useFirm()
  const [people, setPeople] = useState<ProjectPerson[] | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<ProjectRole>('architect')
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<string | null>(null)
  const [link, setLink] = useState<{ email: string; url: string } | null>(null)

  const load = () => listProjectPeople(projectId).then((p) => { setPeople(p); setFailed(null) })
    .catch((e) => { setPeople([]); setFailed((e as Error).message) })
  useEffect(() => { setPeople(null); setSaid(null); setLink(null); load() }, [projectId]) // eslint-disable-line react-hooks/exhaustive-deps

  async function add(e: React.FormEvent) {
    e.preventDefault()
    const who = email.trim()
    if (!who) return
    setBusy(true); setFailed(null); setSaid(null); setLink(null)
    try {
      const r = await invite(firmId, who, [projectId], role)
      setLink(r.link ? { email: who, url: r.link } : null)
      setSaid(r.link
        ? `${who} is on this project. They have not signed in yet — no email was sent; this link is how they get in and choose a password:`
        : `${who} already signs in and is on this project now.`)
      setEmail('')
      await load()
    } catch (err) { setFailed((err as Error).message) } finally { setBusy(false) }
  }

  return (
    <div className="ov-card ov-wide ov-people">
      <h2>
        <span>People on this project</span>
        {people && people.length > 0 && <span className="ov-count">{people.length}</span>}
      </h2>
      {people === null ? <p className="muted">Looking…</p> : !people.length ? <p className="muted">{failed ? 'Could not load the list.' : 'No one listed.'}</p> : (
        <ul className="ov-list">
          {people.map((p) => (
            <li key={p.user_id}>
              <span className="ov-what">{p.full_name ? <><strong>{p.full_name}</strong> <span className="muted">{p.email}</span></> : p.email}</span>
              <span className="ov-state">{PROJECT_ROLES[p.role as ProjectRole] ?? p.role}{p.last_seen ? '' : ' · not signed in yet'}</span>
            </li>
          ))}
        </ul>
      )}
      {!adding ? (
        <p className="ov-people-add">
          <button type="button" onClick={() => setAdding(true)}>Add someone</button>
          {isAdmin && <span className="muted small"> Taking people off is in <Link to="/settings">Settings</Link>.</span>}
        </p>
      ) : (
        <form className="ov-people-form" onSubmit={add}>
          <div className="inline-form">
            <input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@company.com" aria-label="Their email" />
            <select value={role} onChange={(e) => setRole(e.target.value as ProjectRole)} aria-label="Their part on the project">
              {(Object.keys(PROJECT_ROLES) as ProjectRole[]).map((r) => <option key={r} value={r}>{PROJECT_ROLES[r]}</option>)}
            </select>
            <button className="primary" disabled={busy || !email.trim()}>{busy ? 'Adding…' : 'Add to this project'}</button>
            <button type="button" onClick={() => { setAdding(false); setSaid(null); setLink(null) }}>Done</button>
          </div>
          <p className="muted small">Only an admin can take someone off a project once they are on it.</p>
        </form>
      )}
      {said && <p className="small ok-text">{said}</p>}
      {link && <InviteMail key={link.url} email={link.email} url={link.url} />}
      {failed && <p className="small error-text">{failed}</p>}
    </div>
  )
}
