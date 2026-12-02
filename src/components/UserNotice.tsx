import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { db } from '../lib/supabase'
import { useProject } from '../lib/project'

/**
 * A message left for the person signed in (table user_notices), shown in the same bar as the
 * "newer version" note until they act on it or put it away (Jacob, 12/2: Caroline's lost
 * Devil's Den punch items). A notice of kind 'recover-punch' opens that project's punch list
 * with Recover lost items.
 */
interface Notice { id: string; project_id: string | null; kind: string; message: string; since?: string | null; until?: string | null }

export function UserNotice() {
  const [list, setList] = useState<Notice[]>([])
  const [later, setLater] = useState<string[]>([])
  const { projects, select } = useProject()
  const navigate = useNavigate()
  useEffect(() => {
    let gone = false
    const look = () => {
      if (!navigator.onLine) return
      db().from('user_notices').select('*').is('done_at', null).order('created_at')
        .then(({ data, error }) => { if (!gone && !error) setList((data ?? []) as Notice[]) }, () => {})
    }
    look()
    const back = () => { if (document.visibilityState === 'visible') look() }
    document.addEventListener('visibilitychange', back)
    return () => { gone = true; document.removeEventListener('visibilitychange', back) }
  }, [])
  const n = list.find((x) => !later.includes(x.id))
  if (!n) return null
  const done = async () => {
    setList((l) => l.filter((x) => x.id !== n.id))
    await db().from('user_notices').update({ done_at: new Date().toISOString() }).eq('id', n.id).then(() => {}, () => {})
  }
  const canOpen = n.kind === 'recover-punch' && !!n.project_id && projects.some((p) => p.id === n.project_id)
  return (
    <div className="newer-build" role="status">
      <span>{n.message}</span>
      {canOpen && (
        <button className="primary-lite" onClick={() => { select(n.project_id); navigate(`/field-notes/punch?recover=1${n.since ? `&from=${encodeURIComponent(n.since)}` : ''}${n.until ? `&to=${encodeURIComponent(n.until)}` : ''}`) }}>
          Recover lost items
        </button>
      )}
      <button className="link" onClick={() => setLater((l) => [...l, n.id])}>Not now</button>
      <button className="link" onClick={() => void done()}>Done</button>
    </div>
  )
}
