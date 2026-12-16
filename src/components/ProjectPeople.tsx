import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { invite, listFirmPeopleToPick, listProjectPeople, PROJECT_ROLES, type FirmPick, type ProjectPerson, type ProjectRole } from '../lib/access'
import { useFirm } from '../lib/firm'

/**
 * Who is on a project, and a way for anyone on it to add someone else.
 *
 * Jacob, 12/1: once an admin has put one person on a project, that person can bring in the rest.
 * Taking someone off stays with admins, in Settings — there is no remove here for anyone.
 * Jacob, 12/16: adding is a drop-down of the site's existing members, for now. Bringing in
 * someone new (an invitation link) is done in Settings → People and access.
 */
export function ProjectPeople({ projectId, firmId }: { projectId: string; firmId: string }) {
  const { isAdmin } = useFirm()
  const [people, setPeople] = useState<ProjectPerson[] | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [firm, setFirm] = useState<FirmPick[] | null>(null)
  const [pick, setPick] = useState('')
  const [role, setRole] = useState<ProjectRole>('architect')
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<string | null>(null)

  const load = () => listProjectPeople(projectId).then((p) => { setPeople(p); setFailed(null) })
    .catch((e) => { setPeople([]); setFailed((e as Error).message) })
  useEffect(() => { setPeople(null); setSaid(null); load() }, [projectId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!adding || firm) return
    listFirmPeopleToPick(firmId).then(setFirm).catch((e) => { setFirm([]); setFailed((e as Error).message) })
  }, [adding, firm, firmId])

  const onIt = new Set((people ?? []).map((p) => p.user_id))
  const choices = (firm ?? []).filter((f) => !onIt.has(f.user_id))

  async function add(e: React.FormEvent) {
    e.preventDefault()
    const who = choices.find((f) => f.user_id === pick)
    if (!who) return
    setBusy(true); setFailed(null); setSaid(null)
    try {
      await invite(firmId, who.email, [projectId], role)
      setSaid(`${who.full_name || who.email} is on this project now.`)
      setPick('')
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
            <select className="ov-people-pick" autoFocus value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Who to add" disabled={!firm || !choices.length}>
              <option value="">{!firm ? 'Looking…' : choices.length ? 'Choose someone…' : 'Everyone is already on this project'}</option>
              {choices.map((f) => <option key={f.user_id} value={f.user_id}>{f.full_name ? `${f.full_name} — ${f.email}` : f.email}</option>)}
            </select>
            <select value={role} onChange={(e) => setRole(e.target.value as ProjectRole)} aria-label="Their part on the project">
              {(Object.keys(PROJECT_ROLES) as ProjectRole[]).map((r) => <option key={r} value={r}>{PROJECT_ROLES[r]}</option>)}
            </select>
            <button className="primary" disabled={busy || !pick}>{busy ? 'Adding…' : 'Add to this project'}</button>
            <button type="button" onClick={() => { setAdding(false); setSaid(null); setPick('') }}>Done</button>
          </div>
          <p className="muted small">Only an admin can take someone off a project once they are on it.{isAdmin ? <> Someone new to CAzen is invited in <Link to="/settings">Settings</Link>.</> : ''}</p>
        </form>
      )}
      {said && <p className="small ok-text">{said}</p>}
      {failed && <p className="small error-text">{failed}</p>}
    </div>
  )
}
