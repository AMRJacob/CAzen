import { useState } from 'react'
import { message } from '../lib/errors'
import { removeObservation, type Observation } from '../lib/observations'

/**
 * "Delete this observation?" — asked before it goes, since it goes from everywhere at once.
 * Says where it is listed, so it is plain what disappears with it.
 */
export function ObsDelete({ o, name, onGone, onClose }: {
  o: Observation
  /** What it is called in the list: "Gl · 14". */
  name: string
  onGone: () => void
  onClose: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const where = [
    o.visit_id || (o.also_on?.length ?? 0) > 0 ? 'its field-notes pages' : '',
    o.on_punch ? 'the punch list' : '',
    o.sheet_id ? 'the drawings' : '',
  ].filter(Boolean)
  const photos = o.photos.length

  async function go() {
    setBusy(true); setError(null)
    try { await removeObservation(o); onGone() } catch (e) { setError(message(e)); setBusy(false) }
  }

  return (
    <div className="take-ask obs-delete" role="alertdialog" aria-label={`Delete observation ${name}`}
      onClick={() => { if (!busy) onClose() }}>
      <div className="take-card" onClick={(e) => e.stopPropagation()}>
        <h3>Delete {name}?</h3>
        <p className="obs-delete-title">{o.title}</p>
        <p className="muted small">
          It is removed from the Observations list{where.length ? `, ${where.join(', ')}` : ''} and any agenda it is on
          {photos ? `, and its ${photos === 1 ? 'photograph goes' : `${photos} photographs go`} with it (one also on a notebook page stays there)` : ''}. This can’t be undone.
        </p>
        {error && <div className="notice error">{error}</div>}
        <div className="take-choices">
          <button className="take-remove" disabled={busy} onClick={() => void go()} autoFocus>
            <strong>{busy ? 'Deleting…' : 'Delete it'}</strong>
          </button>
        </div>
        <button className="link" disabled={busy} onClick={onClose}>Keep it</button>
      </div>
    </div>
  )
}
