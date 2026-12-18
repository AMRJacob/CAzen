import { useMemo, useState } from 'react'
import type { Observation } from '../lib/observations'

/** 2026-11-24 as 11/24. */
export const shortObsDay = (iso: string) => { const [, m, d] = (iso ?? '').slice(0, 10).split('-'); return m && d ? `${+m}/${+d}` : iso }

/**
 * Open observations from earlier visits, to bring into a field report (Jacob, 12/18: "add old open
 * Observations to a field report"). Newest first, each with its day, status and room; ticked
 * ones are added after the report's own. Nothing about the observations themselves changes.
 */
export function CarryOver({ open, onAdd, onClose }: {
  open: Observation[]
  onAdd: (ids: string[]) => void
  onClose: () => void
}) {
  const [picked, setPicked] = useState<string[]>([])
  const [find, setFind] = useState('')
  const list = useMemo(() => {
    const q = find.trim().toLowerCase()
    return [...open]
      .sort((a, b) => (b.observed_on ?? '').localeCompare(a.observed_on ?? '') || (b.created_at ?? '').localeCompare(a.created_at ?? ''))
      .filter((o) => !q || [o.title, o.room, o.trade, o.detail].some((t) => (t ?? '').toLowerCase().includes(q)))
  }, [open, find])
  const flip = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  // In the order they are listed, not the order they were ticked.
  const chosen = () => list.filter((o) => picked.includes(o.id)).map((o) => o.id)

  return (
    <div className="take-ask" onClick={onClose}>
      <div className="take-card carry-over" role="dialog" aria-label="Add open observations" onClick={(e) => e.stopPropagation()}>
        <h3>Add open observations</h3>
        <p className="muted small">Open and in-progress observations from earlier visits. They print after this report’s own, with when each was first observed; they stay where they are.</p>
        {open.length === 0 ? <p className="muted">There are no other open observations on this project.</p> : (
          <>
            {open.length > 6 && <input className="carry-find" placeholder="Find by title, room or trade" value={find} onChange={(e) => setFind(e.target.value)} aria-label="Find" />}
            <ul className="carry-list">
              {list.map((o) => (
                <li key={o.id}>
                  <label>
                    <input type="checkbox" checked={picked.includes(o.id)} onChange={() => flip(o.id)} />
                    <span className="carry-t">{o.title}</span>
                    <span className="muted small">{shortObsDay(o.observed_on)} · {o.status === 'in_progress' ? 'in progress' : 'open'}{o.room ? ` · ${o.room}` : ''}{o.trade ? ` · ${o.trade}` : ''}</span>
                  </label>
                </li>
              ))}
              {!list.length && <li className="muted small">None match.</li>}
            </ul>
          </>
        )}
        <div className="actions">
          {open.length > 1 && (
            <button type="button" className="link" onClick={() => setPicked(picked.length === list.length ? [] : list.map((o) => o.id))}>
              {picked.length === list.length ? 'Tick none' : 'Tick all'}
            </button>
          )}
          <button type="button" onClick={onClose}>Cancel</button>
          <button type="button" className="primary" disabled={!picked.length} onClick={() => onAdd(chosen())}>
            {picked.length ? `Add ${picked.length}` : 'Add'}
          </button>
        </div>
      </div>
    </div>
  )
}
