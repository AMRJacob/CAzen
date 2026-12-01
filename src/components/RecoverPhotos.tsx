import { useEffect, useState } from 'react'
import { photoUrl } from '../lib/photos'
import { strayPhotos, type ProjectStore } from '../lib/files'
import { keptFromName } from '../lib/photoInfo'
import { message } from '../lib/errors'

/**
 * Photographs stored for the project that nothing shows any more — taken off a page, or left by
 * an observation that was deleted — to put back on this page (Jacob, 12/1). Nothing here deletes.
 */
export function RecoverPhotos({ project, onAdd, onClose, where = 'this page' }: { project: ProjectStore; onAdd: (paths: string[]) => void; onClose: () => void; where?: string }) {
  const [list, setList] = useState<{ path: string; modified: string | null }[] | null>(null)
  const [picked, setPicked] = useState<string[]>([])
  const [trouble, setTrouble] = useState<string | null>(null)
  useEffect(() => { strayPhotos(project).then(setList).catch((e) => { setList([]); setTrouble(message(e)) }) }, [project])
  const flip = (p: string) => setPicked((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]))
  const when = (f: { path: string; modified: string | null }) => {
    const t = keptFromName(f.path) ?? f.modified
    return t ? new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''
  }
  return (
    <div className="take-ask" onClick={onClose}>
      <div className="take-card ppp" role="dialog" aria-label="Recover photos" onClick={(e) => e.stopPropagation()}>
        <h3>Recover photos</h3>
        <p className="muted small">Photos stored for this project that no page, observation or sketch shows now. Choose any to put back on {where}.</p>
        {trouble && <p className="small error-text">{trouble}</p>}
        {list === null ? <p className="muted">Looking through the project’s photos…</p> : !list.length ? <p className="muted">Every stored photo is on a page or an observation.</p> : (
          <div className="ppp-grid">
            {list.map((f) => (
              <button key={f.path} type="button" className={`ppp-tile${picked.includes(f.path) ? ' on' : ''}`} aria-pressed={picked.includes(f.path)} onClick={() => flip(f.path)}>
                <span className="ppp-pic"><Pic project={project} path={f.path} /></span>
                <span className="ppp-label">{f.path.split('/').pop()!.replace(/ \d{8}-\d{6}( \(\d+\))?.*$/, (_m, n) => (n ? n : ''))} · {when(f)}</span>
                {picked.includes(f.path) && <span className="ppp-tick" aria-hidden="true">{picked.indexOf(f.path) + 1}</span>}
              </button>
            ))}
          </div>
        )}
        <div className="actions">
          <button className="primary" disabled={!picked.length} onClick={() => onAdd(picked)}>Put {picked.length || ''} back on {where}</button>
          <button className="link" onClick={onClose}>Close</button>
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
