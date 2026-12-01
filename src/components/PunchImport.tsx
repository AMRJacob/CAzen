import { useMemo, useState } from 'react'
import { parsePasted, type Pasted } from '../lib/punch'

/**
 * Items pasted in from another document (Jacob, 12/1): a Word or Google document, an email, a
 * table. Each line becomes an item; what is read as a location is shown beside it before
 * anything is added.
 */
export function PunchImport({ room, onAdd, onClose }: {
  /** The location for lines that come before any heading: the quick-add's, when there is one. */
  room: string
  onAdd: (items: Pasted[]) => void
  onClose: () => void
}) {
  const [text, setText] = useState('')
  const [colon, setColon] = useState(true)
  const [start, setStart] = useState(room)
  const items = useMemo(() => parsePasted(text, { colon, room: start }), [text, colon, start])
  return (
    <div className="take-ask" role="dialog" aria-label="Import punch list items" onClick={onClose}>
      <div className="take-card pb-import" onClick={(e) => e.stopPropagation()}>
        <h3>Import items</h3>
        <p className="muted small">Paste from Word, Google Docs, an email or a table. Each line becomes an item. A short line ending in a colon, or in capitals, is read as a location for the lines under it.</p>
        <textarea className="pb-import-text" autoFocus rows={8} value={text} onChange={(e) => setText(e.target.value)}
          placeholder={'EXTERIOR:\n• Clean brick faces\n• Touch up paint at door frames\nROOF:\n1. Clean up seams'} aria-label="Pasted items" />
        <div className="pb-import-opts">
          <label className="small"><input type="checkbox" checked={colon} onChange={(e) => setColon(e.target.checked)} /> “Room 104: patch wall” — words before a colon are the location</label>
          <label className="small inline-field">Location for lines with none <input value={start} onChange={(e) => setStart(e.target.value)} placeholder="None" /></label>
        </div>
        {items.length > 0 && (
          <ol className="pb-import-list" aria-label="To be added">
            {items.map((it, k) => <li key={k}><span className="pb-import-room">{it.room || '—'}</span><span>{it.title}</span></li>)}
          </ol>
        )}
        <div className="pb-set-end">
          <button className="link" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={!items.length} onClick={() => onAdd(items)}>{items.length ? `Add ${items.length} ${items.length === 1 ? 'item' : 'items'}` : 'Add items'}</button>
        </div>
      </div>
    </div>
  )
}
