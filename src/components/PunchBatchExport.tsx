import { useEffect, useRef, useState } from 'react'
import { useFirm } from '../lib/firm'
import { loadBrand } from '../lib/brand'
import { loadLayouts } from '../lib/templates/store'
import { exportName } from '../lib/exportName'
import { message } from '../lib/errors'
import { joinPdfs, PictureStore, punchListPdf, type PdfKit } from '../lib/punchListPdf'
import { zip } from '../lib/zip'
import { usDate } from '../lib/dates'
import type { ProjectStore } from '../lib/files'
import type { Observation } from '../lib/observations'
import type { Tag } from '../lib/tags'
import type { SiteVisit } from '../lib/visits'

type How = 'one' | 'each' | 'zip'
const onList = (o: Observation, id: string) => o.visit_id === id || (o.also_on ?? []).includes(id)

/**
 * Several punch lists exported together (Jacob, 12/3): one PDF with each list after the last, or a
 * PDF for each — downloaded one after another, or together in a .zip. Each is the PDF its own
 * Export makes (its saved order, filter, numbers, and what was left off or hidden there).
 */
export function PunchBatchExport({ project, lists, all, custom, onClose, onTrouble }: {
  project: ProjectStore & { number?: string; name?: string; owner_name?: string | null; address?: string | null }
  lists: SiteVisit[]
  all: Observation[]
  custom: Tag[]
  onClose: () => void
  onTrouble: (m: string) => void
}) {
  const { firm } = useFirm()
  // Oldest first, as they would be read.
  const ordered = [...lists].sort((a, b) => a.visited_on.localeCompare(b.visited_on) || (a.created_at ?? '').localeCompare(b.created_at ?? ''))
  const [how, setHow] = useState<How>('one')
  const [busy, setBusy] = useState<{ done: number; total: number; say: string } | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const kit = useRef<PdfKit | null>(null)
  useEffect(() => {
    if (!firm) return
    Promise.all([loadBrand(firm), loadLayouts(firm.id, ['field_report', 'general'])]).then(([brand, layouts]) => { kit.current = { brand, layouts } }).catch((e) => onTrouble(message(e)))
  }, [firm, onTrouble])
  const itemsOf = (l: SiteVisit) => all.filter((o) => onList(o, l.id))
  const nameOf = (l: SiteVisit) => exportName(project.name, l.title?.trim() ? `Punch List (${l.title.trim()})` : 'Punch List', l.visited_on)

  const save = (bytes: Uint8Array, name: string, type: string) => {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }))
    const a = document.createElement('a'); a.href = url; a.download = name
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }

  async function go() {
    if (!kit.current) { onTrouble('Still getting the firm’s letterhead — try again in a moment.'); return }
    try {
      const store = new PictureStore(project, custom)
      const total = ordered.reduce((n, l) => n + store.needs(itemsOf(l)), 0) + ordered.length
      let n = 0
      const tick = (say: string) => setBusy({ done: ++n, total, say })
      setBusy({ done: 0, total, say: 'Getting photos ready' })
      const parts: { name: string; bytes: Uint8Array }[] = []
      for (const l of ordered) {
        const items = itemsOf(l)
        await store.read(items, () => tick(`Photos for ${l.title || 'Punch list'}`))
        parts.push({ name: nameOf(l), bytes: await punchListPdf(project, l, items, kit.current, store) })
        tick(`Laid out ${l.title || 'Punch list'}`)
      }
      const span = `${usDate(ordered[0].visited_on)}${ordered.length > 1 ? ` – ${usDate(ordered[ordered.length - 1].visited_on)}` : ''}`
      if (how === 'one') {
        save(await joinPdfs(parts.map((p) => p.bytes)), exportName(project.name, `Punch Lists (${ordered.length})`, ordered[ordered.length - 1].visited_on), 'application/pdf')
        setDone(`One PDF of ${ordered.length} punch lists (${span}) downloaded.`)
      } else if (how === 'zip') {
        save(zip(parts), exportName(project.name, `Punch Lists (${ordered.length})`, ordered[ordered.length - 1].visited_on, 'zip'), 'application/zip')
        setDone(`${ordered.length} PDFs downloaded together in a .zip.`)
      } else {
        for (const p of parts) { save(p.bytes, p.name, 'application/pdf'); await new Promise((r) => setTimeout(r, 450)) }
        setDone(`${ordered.length} PDFs downloaded. If the browser asked whether to allow several downloads, it needs a yes.`)
      }
    } catch (e) { onTrouble(message(e)) } finally { setBusy(null) }
  }

  return (
    <div className="take-ask" role="dialog" aria-label="Export punch lists" onClick={() => { if (!busy) onClose() }}>
      <div className="take-card pbx" onClick={(e) => e.stopPropagation()}>
        <h3>Export {ordered.length} punch {ordered.length === 1 ? 'list' : 'lists'}</h3>
        <ul className="pbx-lists">
          {ordered.map((l) => { const n = itemsOf(l).length; return <li key={l.id}><span>{usDate(l.visited_on)}</span> {l.title || 'Punch list'} <span className="muted small">· {n} {n === 1 ? 'item' : 'items'}</span></li> })}
        </ul>
        <fieldset className="pbx-how" disabled={!!busy}>
          <label><input type="radio" name="pbx" checked={how === 'one'} onChange={() => setHow('one')} /> <b>One PDF</b> <span className="muted small">— each list after the last, oldest first</span></label>
          <label><input type="radio" name="pbx" checked={how === 'each'} onChange={() => setHow('each')} /> <b>Separate PDFs</b> <span className="muted small">— one download for each list</span></label>
          <label><input type="radio" name="pbx" checked={how === 'zip'} onChange={() => setHow('zip')} /> <b>Separate PDFs in one .zip</b></label>
        </fieldset>
        <p className="muted small">Each is the PDF its own Export makes: its order and filter, its numbers, and anything left off or hidden there.</p>
        {busy && (
          <div className="ir-progress" role="progressbar" aria-valuemin={0} aria-valuemax={busy.total} aria-valuenow={busy.done}>
            <div className="ir-progress-text muted small">{busy.say} — {busy.done} of {busy.total}</div>
            <div className="ir-progress-track"><div className="ir-progress-fill" style={{ width: `${Math.round((100 * busy.done) / Math.max(1, busy.total))}%` }} /></div>
          </div>
        )}
        {done && !busy && <p className="notice">{done}</p>}
        <div className="actions">
          <button className="primary" disabled={!!busy} onClick={() => void go()}>{busy ? 'Making…' : done ? 'Download again' : 'Download'}</button>
          <button className="link" disabled={!!busy} onClick={onClose}>{done ? 'Done' : 'Cancel'}</button>
        </div>
      </div>
    </div>
  )
}
