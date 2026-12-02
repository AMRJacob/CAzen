import { useEffect, useMemo, useState } from 'react'
import { photoUrl } from '../lib/photos'
import { strayPhotos, type ProjectStore } from '../lib/files'
import { keptFromName } from '../lib/photoInfo'
import { message } from '../lib/errors'

/**
 * Items lost before they reached the server, rebuilt from their photographs (Devil's Den, 12/2).
 *
 * A punch item's photos are named after the item's title as it stood when they were taken, and
 * stamped with the time. Photos nothing shows any more are grouped by that title and by being
 * taken within a few minutes of each other; each group ticked becomes one item on this page.
 * The text typed into an item is not in its photos, so it cannot come back.
 */
export interface Recovered { title: string; photos: string[]; observedOn: string }

const GAP_MS = 5 * 60 * 1000

function titleOf(path: string): string {
  const name = path.split('/').pop() ?? ''
  return name.replace(/ \d{8}-\d{6}( \(\d+\))? \w{3}\.jpe?g$/i, '').trim() || 'Punch item'
}

export function groupStray(list: { path: string; modified: string | null }[]): (Recovered & { at: number })[] {
  const dated = list
    .map((f) => ({ path: f.path, title: titleOf(f.path), at: Date.parse(keptFromName(f.path) ?? f.modified ?? '') || 0 }))
    .sort((a, b) => a.at - b.at || a.path.localeCompare(b.path))
  const groups: (Recovered & { at: number; last: number })[] = []
  for (const f of dated) {
    const g = groups.find((x) => x.title === f.title && f.at - x.last <= GAP_MS)
    if (g) { g.photos.push(f.path); g.last = f.at }
    else groups.push({ title: f.title, photos: [f.path], at: f.at, last: f.at, observedOn: localDay(f.at) })
  }
  return groups.map(({ last: _l, ...g }) => g)
}

function localDay(t: number): string {
  const d = t ? new Date(t) : new Date()
  const pad = (x: number) => String(x).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function RecoverItems({ project, where, pages, from, to, onMake, onClose }: {
  project: ProjectStore
  where: string
  /** Photos taken in this stretch only, until "Show all" (a notice naming when one person's items were lost). */
  from?: string | null
  to?: string | null
  /** Punch lists to choose from, when opened from outside one (the in-app notice). */
  pages?: { id: string; title: string }[]
  onMake: (items: Recovered[], pageId?: string) => void
  onClose: () => void
}) {
  const [pageId, setPageId] = useState(pages?.[0]?.id ?? '')
  const [list, setList] = useState<{ path: string; modified: string | null }[] | null>(null)
  const [trouble, setTrouble] = useState<string | null>(null)
  const [picked, setPicked] = useState<Set<number>>(new Set())
  useEffect(() => { strayPhotos(project).then(setList).catch((e) => { setList([]); setTrouble(message(e)) }) }, [project])
  const [all, setAll] = useState(false)
  const lo = from ? Date.parse(from) : NaN, hi = to ? Date.parse(to) : NaN
  const windowed = !all && (!Number.isNaN(lo) || !Number.isNaN(hi))
  const every = useMemo(() => (list ? groupStray(list) : []), [list])
  const groups = useMemo(() => (windowed ? every.filter((g) => (Number.isNaN(lo) || g.at >= lo) && (Number.isNaN(hi) || g.at <= hi)) : every), [every, windowed, lo, hi])
  useEffect(() => setPicked(new Set()), [windowed])
  const hm = (t: number) => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  const flip = (i: number) => setPicked((s) => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n })
  const when = (t: number) => (t ? new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '')
  const chosen = groups.filter((_g, i) => picked.has(i))
  return (
    <div className="take-ask" onClick={onClose}>
      <div className="take-card ppp" role="dialog" aria-label="Recover lost items" onClick={(e) => e.stopPropagation()}>
        <h3>Recover lost items</h3>
        <p className="muted small">
          Photos stored for this project that no item shows, grouped by the item title they were taken under. Each one ticked
          becomes an item on {pages ? 'the punch list chosen below' : where}, with its photos and that title. Rooms, notes and tags were not kept in the photos.
        </p>
        {(windowed || (all && every.length !== groups.length) || (!Number.isNaN(lo) || !Number.isNaN(hi))) && list && (
          <p className="small muted">
            {windowed
              ? <>Showing photos taken {!Number.isNaN(lo) ? `from ${hm(lo)}` : ''}{!Number.isNaN(hi) ? ` to ${hm(hi)}` : ''} ({groups.length} of {every.length} groups). </>
              : <>Showing all {every.length} groups. </>}
            <button className="link" onClick={() => setAll((a) => !a)}>{windowed ? 'Show all' : 'Show only that time'}</button>
          </p>
        )}
        {trouble && <p className="small error-text">{trouble}</p>}
        {list === null ? <p className="muted">Looking through the project’s photos…</p> : !groups.length ? <p className="muted">Every stored photo is on a page or an item.</p> : (
          <div className="ri-list">
            {groups.map((g, i) => (
              <label key={g.photos[0]} className={`ri-row${picked.has(i) ? ' on' : ''}`}>
                <input type="checkbox" checked={picked.has(i)} onChange={() => flip(i)} />
                <span className="ri-text"><b>{g.title}</b><span className="muted small"> · {when(g.at)} · {g.photos.length} {g.photos.length === 1 ? 'photo' : 'photos'}</span></span>
                <span className="ri-pics">{g.photos.slice(0, 4).map((p) => <Pic key={p} project={project} path={p} />)}</span>
              </label>
            ))}
          </div>
        )}
        {pages && (
          <label className="ri-page">Put them on{' '}
            <select value={pageId} onChange={(e) => setPageId(e.target.value)}>
              {pages.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </label>
        )}
        <div className="actions">
          <button className="primary" disabled={!chosen.length || (!!pages && !pageId)} onClick={() => onMake(chosen.map(({ at: _a, ...g }) => g), pages ? pageId : undefined)}>
            Make {chosen.length || ''} {chosen.length === 1 ? 'item' : 'items'}
          </button>
          {groups.length > 0 && <button className="link" onClick={() => setPicked(picked.size === groups.length ? new Set() : new Set(groups.map((_g, i) => i)))}>{picked.size === groups.length ? 'Tick none' : 'Tick all'}</button>}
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
  return url ? <img src={url} alt="" data-photo={path} onError={() => setUrl(null)} /> : <span className="ri-pic-wait" />
}
