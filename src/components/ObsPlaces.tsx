import { useEffect, useMemo, useState } from 'react'
import { canHoldPunch, canLinkPages, nameOf, type Observation, type ObservationType } from '../lib/observations'
import { listVisits, shortDay, type SiteVisit } from '../lib/visits'
import { onPage } from '../lib/obsPages'

/**
 * What an observation is for (Jacob, 11/30): the field reports and punch lists it is on. The page
 * it was made on — a field-notes page or a punch list — is always first and stays; others are
 * added and taken off here. One observation in each: edits and closing are shared.
 *
 * Before punch lists were a book, an observation was on "the punch list" by its type or by hand;
 * one still on it that way shows as "Punch list (earlier)", and taking it off clears both.
 */
export function ObsFor({ project, types, typeId, madeOn, alsoOn, onPunch, onChange }: {
  project: { id: string }
  types: ObservationType[]
  typeId: string | null
  /** The page it was (or is being) made on. */
  madeOn: string | null
  alsoOn: string[]
  onPunch: boolean
  onChange: (next: { alsoOn: string[]; onPunch: boolean; clearType?: boolean }) => void
}) {
  const [reports, setReports] = useState<SiteVisit[]>([])
  const [punches, setPunches] = useState<SiteVisit[]>([])
  useEffect(() => {
    listVisits(project.id, 'visit').then(setReports).catch(() => setReports([]))
    if (canHoldPunch()) listVisits(project.id, 'punch').then(setPunches).catch(() => setPunches([]))
  }, [project.id])
  if (!canLinkPages()) return null
  const byType = !!typeId && types.some((t) => t.id === typeId && t.is_punch)
  const all = [...punches, ...reports]
  const label = (p: SiteVisit) => `${p.kind === 'punch' ? 'Punch list' : 'Field report'} · ${shortDay(p.visited_on)}${p.title ? ` · ${p.title}` : ''}`
  const made = all.find((p) => p.id === madeOn)
  const more = alsoOn.map((id) => all.find((p) => p.id === id)).filter((p): p is SiteVisit => !!p && p.id !== madeOn)
  const freeOf = (list: SiteVisit[]) => list.filter((p) => p.id !== madeOn && !alsoOn.includes(p.id))
  const add = (id: string) => { if (id) onChange({ alsoOn: [...alsoOn, id], onPunch }) }
  return (
    <div className="obs-places obs-for" aria-label="What it is for">
      <span className="obs-places-h">For</span>
      {made && <span className={`chip obs-place on obs-place-${made.kind}`} title="Where it was made">{label(made)}</span>}
      {more.map((p) => (
        <span key={p.id} className={`chip obs-place obs-place-${p.kind}`}>
          {label(p)}
          <button type="button" className="obs-place-x" aria-label={`Take off ${label(p)}`}
            onClick={() => onChange({ alsoOn: alsoOn.filter((x) => x !== p.id), onPunch })}>×</button>
        </span>
      ))}
      {(byType || onPunch) && (
        <span className="chip obs-place" title="On the punch list from before punch lists were a book">
          Punch list (earlier)
          <button type="button" className="obs-place-x" aria-label="Take off the earlier punch list"
            onClick={() => onChange({ alsoOn, onPunch: false, clearType: byType })}>×</button>
        </span>
      )}
      {!made && !more.length && !byType && !onPunch && <span className="muted small">Nothing yet — it is on the Observations list.</span>}
      <span className="obs-for-add">
        {freeOf(punches).length > 0 && (
          <select className="obs-place-add" value="" aria-label="Add to a punch list" onChange={(e) => add(e.target.value)}>
            <option value="">+ Punch list…</option>
            {freeOf(punches).map((p) => <option key={p.id} value={p.id}>{shortDay(p.visited_on)}{p.title ? ` · ${p.title}` : ''}</option>)}
          </select>
        )}
        {freeOf(reports).length > 0 && (
          <select className="obs-place-add" value="" aria-label="Add to a field report" onChange={(e) => add(e.target.value)}>
            <option value="">+ Field report…</option>
            {freeOf(reports).map((p) => <option key={p.id} value={p.id}>{shortDay(p.visited_on)}{p.title ? ` · ${p.title}` : ''}</option>)}
          </select>
        )}
      </span>
    </div>
  )
}

/**
 * Choosing observations already on the project to add somewhere — a field-notes page, the punch
 * list, an agenda. Open ones first, newest first; searchable by number, words, trade or area.
 */
export function ObsPicker({ title, all, types, skip, onAdd, onClose }: {
  title: string
  all: Observation[]
  types: ObservationType[]
  /** Already there, so not offered. */
  skip: (o: Observation) => boolean
  onAdd: (picked: Observation[]) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const [closed, setClosed] = useState(false)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return all
      .filter((o) => !skip(o) && (closed || o.status !== 'closed'))
      .filter((o) => {
        const hay = `${nameOf(o, types)} ${o.title} ${o.trade ?? ''} ${o.area ?? ''} ${o.detail ?? ''}`.toLowerCase()
        return words.every((w) => hay.includes(w))
      })
      .sort((a, b) => (a.status === 'closed' ? 1 : 0) - (b.status === 'closed' ? 1 : 0) || b.created_at.localeCompare(a.created_at))
  }, [all, q, closed, skip, types])
  const flip = (id: string) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  return (
    <div className="take-ask" onClick={onClose}>
      <div className="take-card obs-picker" role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h3>{title}</h3>
        <div className="obs-picker-top">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search number, words, trade, area" autoFocus />
          <label className="small"><input type="checkbox" checked={closed} onChange={(e) => setClosed(e.target.checked)} /> Include closed</label>
        </div>
        <ul className="obs-picker-list">
          {list.map((o) => (
            <li key={o.id}>
              <label>
                <input type="checkbox" checked={picked.has(o.id)} onChange={() => flip(o.id)} />
                <span className="mono obs-no">{nameOf(o, types)}</span>
                <span className="obs-picker-t">{o.title}</span>
                <span className="muted small">{[o.area, o.status === 'closed' ? 'closed' : null].filter(Boolean).join(' · ')}</span>
              </label>
            </li>
          ))}
          {!list.length && <li className="muted small">Nothing else to add.</li>}
        </ul>
        <div className="actions">
          <button className="primary" disabled={!picked.size} onClick={() => onAdd(all.filter((o) => picked.has(o.id)))}>
            Add {picked.size || ''}
          </button>
          <button className="link" onClick={onClose}>Cancel</button>
        </div>
      </div>
    </div>
  )
}

export { onPage }
