import { useMemo, useState } from 'react'
import { readOutline } from '../lib/aiRevise'
import { countScan, forScan, mergeScan, type ScanContext } from '../lib/scanNotes'
import { InFrame } from './PageGrid'

/**
 * Notes written on paper, scanned, and brought in (Jacob, 12/2), the same way as Check with AI:
 * 1. Copy the request — it knows the page's project, date, people and headings.
 * 2. In an AI chat, attach the scanned pages and paste it.
 * 3. Paste the reply here: it shows as the outline it will become, headings and notes nested as
 *    the AI put them, then goes into the notes — added under the page's headings, or in place of
 *    them. From there they are ordinary notes, to be worked with on the page.
 */
export function ScanNotes({ notes, context, onApply, onClose }: {
  notes: string
  context: ScanContext
  onApply: (next: string) => void
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const [reply, setReply] = useState('')
  const lines = useMemo(() => readOutline(reply), [reply])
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
            <span className="muted small"> Asks for your handwriting as draft notes, under {context.headings?.length ? 'this page’s headings' : 'category headings'}, in the outline this page uses.</span>
          </li>
          <li>In your AI chat, attach the scanned pages and paste the request.</li>
          <li>
            Paste its reply here:
            <textarea className="aic-reply" rows={lines.length ? 4 : 9} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="1. Site&#10;  a. Note…" />
            <button className="link" onClick={() => void pasteIn()}>Paste from the clipboard</button>
          </li>
        </ol>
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
          <button className="primary" disabled={!lines.length} onClick={() => onApply(mergeScan(notes, reply, 'add'))}>
            {has ? 'Add to the notes' : 'Bring in the notes'}
          </button>
          {has && <button disabled={!lines.length} onClick={() => { if (window.confirm('Replace this page’s notes with these?')) onApply(mergeScan(notes, reply, 'replace')) }}>Replace the notes</button>}
          <button className="link" onClick={onClose}>Cancel</button>
        </div>
        {has && lines.length > 0 && <p className="muted small">Adding puts each heading’s notes under the page’s heading of the same name; new headings go at the end.</p>}
      </div>
    </div>
    </InFrame>
  )
}
