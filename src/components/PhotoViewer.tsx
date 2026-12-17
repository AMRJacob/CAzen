import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NotePad, PadStill } from './NotePad'
import { ZoomPhoto } from './ZoomPhoto'
import { isPicture, listMarks, newPad, setPad, type NotePad as Pad, type PadMark } from '../lib/pads'
import { forgetPhotoPads, inkedCanvas, PHOTO_PAD, photoPadsOf } from '../lib/photoInk'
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

/** The photo window's buttons as pictures (Jacob, 12/14): pencil, camera, turn clockwise, red ×, green ✓. */
const ICON = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
const Pencil = () => <svg {...ICON}><path d="M4 20l1-4.5L15.5 5a2.1 2.1 0 013 3L8 18.5 4 20z" /><path d="M13.5 7l3.5 3.5" /></svg>
const Camera = () => <svg {...ICON}><path d="M4 8h3l1.6-2.2h6.8L17 8h3v11H4z" /><circle cx="12" cy="13.2" r="3.4" /></svg>
// Turn clockwise: a circle of arrow running round to the right, its head at the top right.
const TurnRight = () => <svg {...ICON}><path d="M21 4v5.5h-5.5" /><path d="M19.4 14.5a8 8 0 11-1.9-8.3L21 9.5" /></svg>
const Cross = () => <svg {...ICON} strokeWidth={2.4}><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg>
const CheckBox = () => <svg {...ICON} strokeWidth={2.2}><rect x="3.5" y="3.5" width="17" height="17" rx="3.5" /><path d="M7.5 12.3l3 3 6-6.6" /></svg>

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
  // Right-click, or a long press, on the photograph: Make cover and Copy (Jacob, 12/14).
  const [menu, setMenu] = useState<{ x: number; y: number; at: number } | null>(null)
  const [said, setSaid] = useState<string | null>(null)
  const press = useRef<{ t: number; x: number; y: number } | null>(null)
  const pressDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') return
    const x = e.clientX, y = e.clientY
    press.current = { t: window.setTimeout(() => { press.current = null; setMenu({ x, y, at: Date.now() }) }, 550), x, y }
  }
  const pressMove = (e: React.PointerEvent) => {
    const p = press.current
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 8) { window.clearTimeout(p.t); press.current = null }
  }
  const pressEnd = () => { if (press.current) { window.clearTimeout(press.current.t); press.current = null } }
  /** The photograph as shown, its drawing included, onto the clipboard as a picture. */
  function copy() {
    setMenu(null)
    const png = (async () => {
      const url = await photoUrl(project, path)
      try {
        const img = new Image(); img.src = url; await img.decode()
        const inked = await inkedCanvas(project.id, path, img).catch(() => null)
        const c = inked ?? Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight })
        if (!inked) c.getContext('2d')!.drawImage(img, 0, 0)
        const b = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'))
        if (!b) throw new Error('The photograph couldn’t be copied.')
        return b
      } finally { URL.revokeObjectURL(url) }
    })()
    // Safari takes the clipboard only within the tap, so the picture is handed over as a promise.
    navigator.clipboard.write([new ClipboardItem({ 'image/png': png })])
      .then(() => setSaid('Photograph copied'))
      .catch((e) => setTrouble(message(e) || 'This browser wouldn’t copy the photograph.'))
  }
  useEffect(() => {
    if (!menu) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setMenu(null) } }
    window.addEventListener('keydown', esc, true); return () => window.removeEventListener('keydown', esc, true)
  }, [menu])
  useEffect(() => { if (!said) return; const t = window.setTimeout(() => setSaid(null), 1800); return () => window.clearTimeout(t) }, [said])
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
        {/* A plain way out, apart from the buttons below (Jacob, 12/17: people reached for the red ×). */}
        <button className="photo-close" onClick={() => { keepCaption(); onClose() }} aria-label="Close">Close</button>
        <div className="nb-light-img"
          onContextMenu={(e) => { e.preventDefault(); pressEnd(); setMenu({ x: e.clientX, y: e.clientY, at: Date.now() }) }}
          onPointerDown={pressDown} onPointerMove={pressMove} onPointerUp={pressEnd} onPointerCancel={pressEnd}>
          <ZoomPhoto key={path}>
            <InkedThumb project={project} path={path} pads={pads} />
          </ZoomPhoto>
        </div>
        {trouble && <p className="notice">{trouble}</p>}
        {said && <p className="photo-said" role="status">{said}</p>}
        {menu && (
          <>
            {/* The finger lifting after a long press lands here as a click: that one doesn't close it. */}
            <div className="photo-menu-off" onClick={() => { if (Date.now() - menu.at > 700) setMenu(null) }} onContextMenu={(e) => { e.preventDefault(); setMenu(null) }} />
            <div className="padctx photo-menu" role="menu" style={{ left: Math.min(menu.x, window.innerWidth - 200), top: Math.min(menu.y, window.innerHeight - 110) }}>
              {cover && (
                <button role="menuitem" disabled={cover.on} onClick={() => { setMenu(null); cover.set() }}>
                  {cover.on ? 'The cover photograph' : 'Make cover'}
                </button>
              )}
              <button role="menuitem" onClick={copy}>Copy</button>
            </div>
          </>
        )}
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
        <div className="nb-light-row nb-light-foot photo-icons">
          {/* Remove at the far end from Done, set apart, so a thumb going for Done can't catch it (12/17). */}
          {onRemove && <button className="photo-x" onClick={() => setAsking(true)} aria-label="Remove" title="Remove"><Cross /></button>}
          {!phone && <span>{at + 1} of {paths.length}</span>}
          <button onClick={() => void draw()} aria-label={pads[path] ? 'Draw again' : 'Draw on it'} title={pads[path] ? 'Draw again' : 'Draw on it'}
            className={pads[path] ? 'drawn' : undefined}><Pencil /></button>
          {onRetake && (
            <button onClick={() => { keepCaption(); onRetake(path, captionBox.current?.value.trim() ?? label(path)) }} aria-label="Retake" title="Retake"><Camera /></button>
          )}
          {onReplace && (
            <button onClick={() => void turn()} disabled={turning || !!pads[path]} aria-label="Rotate"
              title={pads[path] ? 'A photograph with a drawing on it keeps its way up' : 'Turn a quarter clockwise'}
              className={turning ? 'turning' : undefined}><TurnRight /></button>
          )}
          <button className="nb-light-done photo-ok" onClick={() => { keepCaption(); onClose() }} aria-label="Done" title="Done"><CheckBox /></button>
        </div>
      </div>
    </div>, document.body)
}
