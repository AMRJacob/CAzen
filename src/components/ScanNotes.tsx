import { useMemo, useState } from 'react'
import { readOutline } from '../lib/aiRevise'
import { countScan, forScan, mergePeople, mergeScan, splitScan, type ScanContext } from '../lib/scanNotes'
import { InFrame } from './PageGrid'

/**
 * Notes written on paper, scanned, and brought in (Jacob, 12/2), the same way as Check with AI:
 * 1. Copy the request — it knows the page's project, date, people and headings.
 * 2. In an AI chat, attach the scanned pages and paste it.
 * 3. Paste the reply here: it shows as the outline it will become, headings and notes nested as
 *    the AI put them, then goes into the notes — added under the page's headings, or in place of
 *    them. From there they are ordinary notes, to be worked with on the page.
 */
export function ScanNotes({ notes, names = '', context, onApply, onClose }: {
  notes: string
  /** The page's attendees, one "Name | Company | Email" to a line, for a sign-in sheet to join (12/15). */
  names?: string
  context: ScanContext
  /** The notes as they will be, and the attendees when a sign-in sheet changed them. */
  onApply: (next: string, names?: string) => void
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [reply, setReply] = useState('')
  const split = useMemo(() => splitScan(reply), [reply])
  const lines = useMemo(() => readOutline(split.notes), [split])
  const signed = useMemo(() => mergePeople(names, split.people), [names, split])
  const isNew = (l: string) => !names.split('\n').some((x) => x.split('|')[0].trim().toLowerCase() === l.split('|')[0].trim().toLowerCase())
  const apply = (next: string) => onApply(next, signed.added || signed.filled ? signed.names : undefined)
  const n = useMemo(() => countScan(reply), [reply])
  const has = !!notes.trim()

  const copy = async () => {
    const text = forScan(context)
    try { await navigator.clipboard.writeText(text) } catch {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove()
    }
    setCopied(true)
  }
  const pasteIn = async () => { try { setReply(await navigator.clipboard.readText()) } catch { /* the box takes a paste */ } }

  return (
    <InFrame>
    <div className="take-ask" onClick={onClose}>
      <div className="take-card aic scan-notes" role="dialog" aria-label="Notes from a scan" onClick={(e) => e.stopPropagation()}>
        <h3>Notes from a scan</h3>
        <ol className="aic-steps">
          <li>
            <button className="primary" onClick={() => void copy()}>{copied ? 'Copied ✓' : 'Copy the request'}</button>
            <span className="muted small"> Asks for your handwriting as draft notes, under {context.headings?.length ? 'this page’s headings' : 'category headings'}, in the outline this page uses — and for the sign-in sheet, which it asks for if it isn’t attached.</span>
          </li>
          <li>In your AI chat, attach the scanned pages (and the sign-in sheet, if there is one) and paste the request.</li>
          <li>
            Paste its reply here:
            <textarea className="aic-reply" rows={lines.length ? 4 : 9} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="1. Site&#10;  a. Note…" />
            <button className="link" onClick={() => void pasteIn()}>Paste from the clipboard</button>
          </li>
        </ol>
        {split.people.length > 0 && (
          <div className="scan-signin">
            <p className="muted small scan-say">
              Sign-in sheet: {split.people.length} {split.people.length === 1 ? 'person' : 'people'}
              {' · '}{signed.added ? `${signed.added} new to this page` : 'all on this page already'}
              {signed.filled > 0 && ` · ${signed.filled} with a company or email filled in`}
            </p>
            <ul className="scan-people" aria-label="From the sign-in sheet">
              {split.people.map((l, i) => {
                const [n, c, e] = l.split('|').map((x) => x.trim())
                return (
                  <li key={i} className={isNew(l) ? 'new' : ''}>
                    {[n, c, e].map((t, k) => t ? <span key={k}>{(t ?? '').split(/(\[\?\])/).map((x, j) => (x === '[?]' ? <mark key={j} className="scan-unsure">[?]</mark> : x))}</span> : <span key={k} className="muted">—</span>)}
                  </li>
                )
              })}
            </ul>
          </div>
        )}
        {lines.length > 0 && (
          <>
            <p className="muted small scan-say">
              {n.headings} {n.headings === 1 ? 'heading' : 'headings'} · {n.notes} {n.notes === 1 ? 'note' : 'notes'}
              {n.unsure > 0 && <> · <span className="scan-unsure-n">{n.unsure} with a word marked [?]</span></>}
            </p>
            <ul className="scan-preview" aria-label="What will be brought in">
              {lines.map((l, i) => (
                <li key={i} className={l.level === 0 ? 'scan-head' : ''} style={{ paddingLeft: `${l.level * 18}px` }}>
                  {l.text.split(/(\[\?\])/).map((t, k) => (t === '[?]' ? <mark key={k} className="scan-unsure">[?]</mark> : t))}
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="actions">
          {lines.length > 0 || !split.people.length ? (
            <button className="primary" disabled={!lines.length} onClick={() => apply(mergeScan(notes, reply, 'add'))}>
              {has ? 'Add to the notes' : 'Bring in the notes'}
            </button>
          ) : (
            // A reply with the sign-in alone (the sheet found after the notes were in): the attendees, notes untouched.
            <button className="primary" disabled={!signed.added && !signed.filled} onClick={() => apply(notes)}>
              {signed.added || signed.filled ? 'Add to the attendees' : 'All on this page already'}
            </button>
          )}
          {has && <button disabled={!lines.length} onClick={() => { if (window.confirm('Replace this page’s notes with these?')) apply(mergeScan(notes, reply, 'replace')) }}>Replace the notes</button>}
          <button className="link" onClick={onClose}>Cancel</button>
        </div>
        {has && lines.length > 0 && <p className="muted small">Adding puts each heading’s notes under the page’s heading of the same name; new headings go at the end.</p>}
        {signed.added + signed.filled > 0 && lines.length > 0 && <p className="muted small">The sign-in sheet goes into the page’s attendees either way; nobody already there is taken off.</p>}
      </div>
    </div>
    </InFrame>
  )
}
