import { useState } from 'react'
import type { HeaderField } from '../lib/punchPdf'

/**
 * A punch list's settings (Jacob, 12/1): kept out of the list itself so it stays simple. Whether
 * it is kept by building, and rows of its own for the PDF's header — a client's project number,
 * the contractor, who walked it — added whenever, and printed under DATE and LOCATION.
 */
const OFFERED = ['Client project no.', 'Contractor', 'Attendees']

export function PunchSettings({ fields, buildings, canBuildings, onSave, onClose }: {
  fields: HeaderField[]
  buildings: boolean
  /** Whether this database keeps list settings (needs the page's settings column). */
  canBuildings: boolean
  onSave: (next: { fields: HeaderField[]; buildings: boolean }) => void
  onClose: () => void
}) {
  const [rows, setRows] = useState<HeaderField[]>(fields)
  const [byBuilding, setByBuilding] = useState(buildings)
  const set = (i: number, patch: Partial<HeaderField>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)))
  const add = (label: string) => setRows((r) => [...r, { label, value: '' }])
  const unused = OFFERED.filter((o) => !rows.some((r) => r.label.trim().toLowerCase() === o.toLowerCase()))
  const done = () => {
    onSave({ fields: rows.map((r) => ({ label: r.label.trim(), value: r.value.trim() })).filter((r) => r.label || r.value), buildings: byBuilding })
    onClose()
  }
  return (
    <div className="take-ask" role="dialog" aria-label="Punch list settings" onClick={done}>
      <div className="take-card pb-settings" onClick={(e) => e.stopPropagation()}>
        <h3>Punch list settings</h3>
        {canBuildings && (
          <label className="pb-set-opt"><input type="checkbox" checked={byBuilding} onChange={(e) => setByBuilding(e.target.checked)} /> Covers more than one building <span className="muted small">— sort, filter and head the list by building</span></label>
        )}
        <div className="pb-set-h">In the PDF header</div>
        <p className="muted small">Printed under DATE and LOCATION, in this order. Leave a value blank to keep the row off the PDF.</p>
        {rows.map((r, i) => (
          <div key={i} className="pb-set-row">
            <input className="pb-set-label" value={r.label} placeholder="Label" aria-label="Label" onChange={(e) => set(i, { label: e.target.value })} />
            {/^attendee|^present|^walked/i.test(r.label)
              ? <textarea className="pb-set-value" rows={3} value={r.value} placeholder="One per line" aria-label={r.label || 'Value'} onChange={(e) => set(i, { value: e.target.value })} />
              : <input className="pb-set-value" value={r.value} placeholder="Value" aria-label={r.label || 'Value'} onChange={(e) => set(i, { value: e.target.value })} />}
            <span className="pb-set-move">
              <button type="button" className="link" disabled={i === 0} aria-label="Move up" onClick={() => setRows((x) => { const y = [...x]; [y[i - 1], y[i]] = [y[i], y[i - 1]]; return y })}>↑</button>
              <button type="button" className="link pb-delete" aria-label={`Remove ${r.label || 'this row'}`} onClick={() => setRows((x) => x.filter((_, k) => k !== i))}>×</button>
            </span>
          </div>
        ))}
        <div className="pb-set-add">
          {unused.map((o) => <button key={o} type="button" className="pb-with" onClick={() => add(o)}>+ {o}</button>)}
          <button type="button" className="pb-with" onClick={() => add('')}>+ Other…</button>
        </div>
        <div className="pb-set-end"><button className="primary" onClick={done}>Done</button></div>
      </div>
    </div>
  )
}
