import { useEffect, useMemo, useState } from 'react'
import { keepPhoto, photoUrl } from '../lib/photos'
import { inkedCanvas } from '../lib/photoInk'
import { originOf } from '../lib/photoInfo'
import { listVisits, shortDay, takePhotosOff, type SiteVisit } from '../lib/visits'
import { message } from '../lib/errors'
import type { ProjectStore } from '../lib/files'

/**
 * Photographs from any field report's documentation photos, added to an observation at any time
 * (Jacob, 12/1: \"add a photo from the field report documentation photos to an observation item
 * later\"). Opens on the page the observation was made on, if it was, else the latest page with
 * photographs; any other page can be chosen.
 *
 * Each photograph chosen is copied into the observation as its own file. The page keeps its
 * photograph unless "Remove from that page's Documentation photos" is ticked, and tearing the
 * page out later does not take the observation's copy with it. Ink
 * drawn over a page's photograph is not carried: the copy is the photograph as taken.
 */
export function FieldPhotoPicker({ project, startOn, onTaken, onClose, onTrouble, onRecover }: {
  project: ProjectStore
  /** The field-notes page to open on: the one the observation was made on. */
  startOn: string | null
  onTaken: (got: { paths: string[]; labels: string[]; named: Record<string, string> }) => void
  onClose: () => void
  onTrouble: (m: string) => void
  /** Photos kept for the project that no page shows any more (Recover), out of the way (12/2). */
  onRecover?: () => void
}) {
  const [pages, setPages] = useState<SiteVisit[] | null>(null)
  const [pageId, setPageId] = useState<string | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  // Taken off the page's documentation photos once they are on the observation (Jacob, 12/1).
  const [offPage, setOffPage] = useState(false)

  useEffect(() => {
    listVisits(project.id, 'visit').then((all) => {
      const withPhotos = all.filter((p) => p.photos.length)
        .sort((a, b) => b.visited_on.localeCompare(a.visited_on) || b.created_at.localeCompare(a.created_at))
      setPages(withPhotos)
      setPageId((withPhotos.find((p) => p.id === startOn) ?? withPhotos[0])?.id ?? null)
    }).catch((e) => { setPages([]); onTrouble(message(e)) })
  }, [project.id, startOn, onTrouble])

  const page = useMemo(() => pages?.find((p) => p.id === pageId) ?? null, [pages, pageId])
  const label = (path: string) => page?.photo_labels?.[path] ?? ''
  const flip = (p: string) => setPicked((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]))

  async function take() {
    if (!page || !picked.length) return
    setBusy(true)
    try {
      const paths: string[] = []
      let n = 1
      for (const path of picked) {
        const url = await photoUrl(project, path)
        try {
          let blob = await (await fetch(url)).blob()
          // Anything drawn on it comes too, laid into the copy (12/1).
          const bm = await createImageBitmap(blob, { imageOrientation: 'from-image' })
          const inked = await inkedCanvas(project.id, path, bm).catch(() => null)
          bm.close?.()
          if (inked) blob = await new Promise<Blob>((ok, no) => inked.toBlob((b) => (b ? ok(b) : no(new Error('The photograph could not be copied.'))), 'image/jpeg', 0.9))
          paths.push(await keepPhoto(project, blob, label(path) || 'Observation', n++, await originOf(path)))
        } finally { URL.revokeObjectURL(url) }
      }
      const labels = picked.map(label).filter(Boolean)
      const named = Object.fromEntries(picked.map((p, i) => [paths[i], label(p)]).filter(([, t]) => t))
      if (offPage) await takePhotosOff(page, picked)
      onTaken({ paths, labels, named })
    } catch (e) { onTrouble(message(e)); setBusy(false) }
  }

  return (
    <div className="take-ask" onClick={() => { if (!busy) onClose() }}>
      <div className="take-card ppp" role="dialog" aria-label="Photographs from field reports" onClick={(e) => e.stopPropagation()}>
        <h3>Photographs from field reports</h3>
        {pages === null ? <p className="muted">Looking…</p> : !pages.length ? <p className="muted">No field-notes page has documentation photos yet.</p> : (
          <>
            <select className="fpp-page" value={pageId ?? ''} aria-label="Field-notes page"
              onChange={(e) => { setPageId(e.target.value); setPicked([]) }}>
              {pages.map((p) => (
                <option key={p.id} value={p.id}>
                  {shortDay(p.visited_on)}{p.title ? ` · ${p.title}` : ''} · {p.photos.length} {p.photos.length === 1 ? 'photo' : 'photos'}{p.id === startOn ? ' · made here' : ''}
                </option>
              ))}
            </select>
            <div className="ppp-grid">
              {page?.photos.map((path) => (
                <button key={path} type="button" className={`ppp-tile${picked.includes(path) ? ' on' : ''}`} aria-pressed={picked.includes(path)} onClick={() => flip(path)}>
                  <span className="ppp-pic"><Pic project={project} path={path} /></span>
                  <span className="ppp-label">{label(path) || <span className="muted">No label</span>}</span>
                  {picked.includes(path) && <span className="ppp-tick" aria-hidden="true">{picked.indexOf(path) + 1}</span>}
                </button>
              ))}
            </div>
          </>
        )}
        {pages && pages.length > 0 && (
          <label className="ppp-off"><input type="checkbox" checked={offPage} onChange={(e) => setOffPage(e.target.checked)} /> Remove from that page’s Documentation photos</label>
        )}
        <div className="actions">
          <button className="primary" disabled={!picked.length || busy} onClick={() => void take()}>{busy ? 'Adding…' : `Add ${picked.length || ''}`}</button>
          <button className="link" disabled={busy} onClick={onClose}>Cancel</button>
          {onRecover && <button className="link muted small fpp-recover" disabled={busy} onClick={onRecover} title="Photos stored for this project that no page or observation shows any more">Can’t find a photo?</button>}
        </div>
      </div>
    </div>
  )
}

function Pic({ project, path }: { project: ProjectStore; path: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let made: string | null = null, gone = false
    photoUrl(project, path).then((u) => { if (gone) URL.revokeObjectURL(u); else { made = u; setUrl(u) } }).catch(() => {})
    return () => { gone = true; if (made) URL.revokeObjectURL(made) }
  }, [project, path])
  return url ? <img src={url} alt="" data-photo={path} onError={() => setUrl(null)} /> : null
}
