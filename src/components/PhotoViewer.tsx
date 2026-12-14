import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NotePad, PadStill } from './NotePad'
import { ZoomPhoto } from './ZoomPhoto'
import { isPicture, listMarks, newPad, setPad, type NotePad as Pad, type PadMark } from '../lib/pads'
import { forgetPhotoPads, PHOTO_PAD, photoPadsOf } from '../lib/photoInk'
import { photoUrl, turnPhoto } from '../lib/photos'
import { message } from '../lib/errors'
import type { ProjectStore } from '../lib/files'

/** Said when something has been drawn over a photograph, so every view of it shows the drawing. */
export const INKED_EVENT = 'cazen:photo-inked'

/** A project's photograph pads, kept current as photographs are drawn on. */
export function usePhotoPads(projectId: string): Record<string, Pad> {
  const [pads, setPads] = useState<Record<string, Pad>>({})
  useEffect(() => {
    let gone = false
    const read = () => { photoPadsOf(projectId).then((m) => { if (!gone) setPads(m) }) }
    read()
    window.addEventListener(INKED_EVENT, read)
    return () => { gone = true; window.removeEventListener(INKED_EVENT, read) }
  }, [projectId])
  return pads
}

/** What has been drawn over a photograph, laid back over it. */
export function PhotoInk({ pad }: { pad: Pad }) {
  const [marks, setMarks] = useState<PadMark[] | null>(null)
  useEffect(() => { let gone = false; listMarks(pad.id).then((m) => { if (!gone) setMarks(m) }).catch(() => {}); return () => { gone = true } }, [pad.id, pad.updated_at])
  const pic = marks?.find(isPicture)
  if (!marks || !pic) return null
  const g = pic.geometry as { x: number; y: number; w: number; h?: number }
  return <span className="nb-light-ink"><PadStill marks={marks.filter((m) => !isPicture(m))} rule="blank" frame={{ x: g.x, y: g.y, w: g.w, h: g.h ?? g.w }} contrast={!!pad.contrast} /></span>
}

export function PhotoThumb({ project, path }: { project: ProjectStore; path: string | null }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!path) { setUrl(null); return }
    let made: string | null = null, gone = false
    photoUrl(project, path).then((u) => { if (gone) URL.revokeObjectURL(u); else { made = u; setUrl(u) } }).catch(() => {})
    return () => { gone = true; if (made) URL.revokeObjectURL(made) }
  }, [project, path])
  // A photograph that won't load leaves its frame empty; it doesn't show a broken picture.
  return url ? <img src={url} alt="" data-photo={path ?? undefined} onError={() => setUrl(null)} /> : null
}

/** A photograph with its drawing over it, as a tile. */
export function InkedThumb({ project, path, pads }: { project: ProjectStore; path: string; pads: Record<string, Pad> }) {
  return <span className="nb-light-pic"><PhotoThumb project={project} path={path} />{pads[path] && <PhotoInk pad={pads[path]} />}</span>
}

/**
 * The one photograph viewer (Jacob, 12/1: "the photo tools when taking a photo need to be
 * identical in both locations") — a field-notes page's documentation photographs and an
 * observation's or punch list item's: the photograph with its drawing, ‹ ›, what it shows, when and
 * who took it, Draw on it, Remove, Done. A photograph just taken opens here asking what it shows.
 */
/** On a phone the viewer's buttons are on the circle menu (Jacob, 12/1: "use the circle menu when possible to clean up the screen"). */
function usePhone(): boolean {
  const q = '(max-width: 899px)'
  const [on, setOn] = useState(() => typeof matchMedia === 'function' && matchMedia(q).matches)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const m = matchMedia(q), see = () => setOn(m.matches)
    m.addEventListener('change', see); return () => m.removeEventListener('change', see)
  }, [])
  return on
}

export function PhotoViewer({ project, paths, path, fresh, label, onLabel, onGo, onClose, onRemove, onRetake, onReplace, day, cover }: {
  /** A turned copy takes this photograph's place, caption and all (12/14). */
  onReplace?: (path: string, next: string, caption: string) => void
  /** Take this photograph again: the camera opens, and the new one takes its place once it is kept (12/3). */
  onRetake?: (path: string, caption: string) => void
  project: ProjectStore
  paths: string[]
  path: string
  /** Just taken: the label is asked for there and then. */
  fresh?: boolean
  label: (path: string) => string
  onLabel: (path: string, text: string) => void
  onGo: (path: string) => void
  onClose: () => void
  /** Taken off; the viewer goes on to the next (Jacob, 12/1), or closes when none are left. */
  onRemove?: (path: string) => void
  /** The day a new drawing pad is dated. */
  day: string
  /** A field-notes page's cover photograph: whether this is it, and making it so. */
  cover?: { on: boolean; set: () => void }
}) {
  const pads = usePhotoPads(project.id)
  const [drawing, setDrawing] = useState<Pad | null>(null)
  const [trouble, setTrouble] = useState<string | null>(null)
  const phone = usePhone()
  const captionBox = useRef<HTMLInputElement | null>(null)
  // Put back square when the window closes, should anything have panned the page sideways under it (12/3).
  useEffect(() => () => { if (window.scrollX) window.scrollTo(0, window.scrollY) }, [])
  const [asking, setAsking] = useState(false)
  const [turning, setTurning] = useState(false)
  // A different photograph: no question left standing from the last.
  useEffect(() => { setAsking(false) }, [path])
  const at = paths.indexOf(path)
  // Turned a quarter clockwise, as a new photograph in its place (Jacob, 12/14).
  async function turn() {
    if (!onReplace || turning) return
    const caption = (captionBox.current?.value ?? label(path)).trim()
    setTurning(true)
    try {
      const next = await turnPhoto(project, path)
      onReplace(path, next, caption)
      onGo(next)
    } catch (e) { setTrouble(message(e)) } finally { setTurning(false) }
  }
  const remove = () => {
    if (!onRemove) return
    setAsking(false)
    const rest = paths.filter((x) => x !== path)
    onRemove(path)
    const go = rest[Math.min(at, rest.length - 1)]
    if (go) onGo(go); else onClose()
  }
  if (at < 0) return null
  // What is typed in the caption, kept when a button ends the window (blur alone may come too late).
  const keepCaption = () => { const box = captionBox.current; if (box && box.value.trim() !== label(path)) onLabel(path, box.value) }

  async function draw() {
    // The caption's keyboard put away first, so the pad opens on the whole screen.
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    try {
      let p = pads[path]
      if (!p) {
        p = await newPad(project.id, 'field_report', { noted_on: day, title: PHOTO_PAD + path })
        await setPad(p.id, { rule: 'blank' }).catch(() => {})
        p = { ...p, rule: 'blank' }
      }
      setDrawing(p)
    } catch (e) { setTrouble(message(e)) }
  }
  const drawn = () => { forgetPhotoPads(); window.dispatchEvent(new CustomEvent(INKED_EVENT, { detail: path })) }

  if (drawing) {
    // The same pad the page's sketch is drawn on, the photograph laid under it.
    return createPortal(
      <div className="photo-draw">
        <NotePad key={drawing.id} pad={drawing} drawOver={path} backdrop
          onChanged={(p) => { setDrawing(p); drawn() }}
          onClose={() => { setDrawing(null); drawn() }} onTrouble={setTrouble} />
      </div>, document.body)
  }

  return createPortal(
    <div className={`nb-light photo-viewer${phone ? ' on-phone' : ''}`} role="dialog" aria-label="Photograph" onClick={onClose}>
      <div className="nb-light-in" onClick={(e) => e.stopPropagation()}>
        <div className="nb-light-img">
          <ZoomPhoto key={path}>
            <InkedThumb project={project} path={path} pads={pads} />
          </ZoomPhoto>
        </div>
        {trouble && <p className="notice">{trouble}</p>}
        <div className="nb-light-row">
          <button disabled={at <= 0} onClick={() => onGo(paths[at - 1])} aria-label="Previous photograph">‹</button>
          <input key={path} ref={captionBox} autoFocus={fresh} defaultValue={label(path)} placeholder="What does it show?"
            aria-label="Label" enterKeyHint="done"
            onKeyDown={(e) => { if (e.key === 'Enter') { onLabel(path, e.currentTarget.value); onClose() } }}
            onBlur={(e) => { if (e.target.value.trim() !== label(path)) onLabel(path, e.target.value) }} />
          <button disabled={at >= paths.length - 1} onClick={() => onGo(paths[at + 1])} aria-label="Next photograph">›</button>
        </div>
        {/* Remove asks first (Jacob, 12/14: one stray tap took a photograph away). */}
        {asking && (
          <div className="nb-light-row photo-ask" role="alertdialog" aria-label="Remove this photograph?">
            <span>Remove this photograph?</span>
            <button onClick={() => setAsking(false)} autoFocus>Keep it</button>
            <button className="danger" onClick={remove}>Remove</button>
          </div>
        )}
        {/* Draw on it, Retake, Remove, Done — plain buttons on every screen (Jacob, 12/3), not the circle menu. */}
        <div className="nb-light-row nb-light-foot">
          {!phone && <span>{at + 1} of {paths.length}</span>}
          <button onClick={() => void draw()}>{pads[path] ? 'Draw again' : 'Draw on it'}</button>
          {onRetake && <button onClick={() => { keepCaption(); onRetake(path, captionBox.current?.value.trim() ?? label(path)) }}>Retake</button>}
          {onReplace && (
            <button onClick={() => void turn()} disabled={turning || !!pads[path]}
              title={pads[path] ? 'A photograph with a drawing on it keeps its way up' : 'Turn a quarter clockwise'}>
              {turning ? 'Turning…' : 'Rotate'}
            </button>
          )}
          {onRemove && <button onClick={() => setAsking(true)}>Remove</button>}
          {cover && <button className={cover.on ? 'on' : ''} onClick={cover.set} disabled={cover.on}>{cover.on ? 'Cover' : 'Make cover'}</button>}
          <button className="nb-light-done" onClick={() => { keepCaption(); onClose() }}>Done</button>
        </div>
      </div>
    </div>, document.body)
}
