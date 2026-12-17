import { useEffect, useRef, useState } from 'react'
import {
  areaOf, buildMarkup, cloudPath, measure, SHEET_STORE, squareFeet, type MarkupStore,
  type Geometry, type Markup, type MarkupKind, type Point,
} from '../lib/markups'
import { inkRuns, samplesFrom, type InkPoint } from '../lib/ink'
import { message } from '../lib/errors'
import type { Snap, Snapper } from '../lib/pdf/geometry'

/**
 * What people have drawn on a sheet, and the drawing of it.
 *
 * Shapes are kept and drawn in fractions of the page, so one SVG with a 0–1 viewBox sits over the
 * sheet at any zoom and never has to be recalculated. Strokes are told not to scale with it, or a
 * line drawn at fit-to-screen would become a stripe at 400%.
 */
export interface StylusReading {
  pressure: number
  tiltX: number
  tiltY: number
  /** How many samples came behind the last move event — 0 where the browser doesn't hand them over. */
  coalesced: number
  at: number
}

export function MarkupLayer({ store = SHEET_STORE, selected: sel = [], markups, tool, colour, width = 2, highlight = '#f4e07a', highlightWidth = 14, projectId, sheetId, revisionId, revisionNames, scale, aspect, me, onChange, onTheirs, onPick, onSelect, keep = true, onTrouble, onStylus, snapper }: {
  /** Where the markups are kept: a drawing's (the default) or a project manual page's (12/17). */
  store?: MarkupStore
  markups: Markup[]
  /** Null when the sheet is being read rather than drawn on. */
  tool: MarkupKind | 'highlight' | 'erase' | 'select' | null
  colour: string
  /** The pen's weight and the highlighter's colour and weight, for what is drawn next (12/17). */
  width?: number
  highlight?: string
  highlightWidth?: number
  projectId: string
  sheetId: string
  revisionId: string
  /** What each revision of this sheet is called, so an older mark can say where it came from. */
  revisionNames?: Map<string, string>
  scale: { from: Point; to: Point; inches: number } | null
  aspect: number
  me: string | null
  onChange: (markups: Markup[]) => void
  /** Asked to remove a markup somebody else drew: the viewer warns before it goes. */
  onTheirs?: (m: Markup) => void
  /** Picking the two ends of the scale line, when that's what's being set. */
  onPick?: (from: Point, to: Point) => void
  /** False while marks are scratch: drawn on screen, never written anywhere. */
  keep?: boolean
  /** Something went wrong keeping a mark — worth saying, never worth losing the mark over. */
  onTrouble?: (m: string) => void
  /** Which markups are picked up — Shift-click adds (12/17). The viewer holds them so the palette can restyle them. */
  selected?: string[]
  onSelect?: (ids: string[]) => void
  /** What a stylus is reporting, for the readout that says whether this device reports anything. */
  onStylus?: (r: StylusReading) => void
  /** The lines on the sheet, for snapping to what is actually drawn. Null on a scan. */
  snapper?: Snapper | null
}) {
  const [drawing, setDrawing] = useState<{ kind: MarkupKind; geometry: Geometry } | null>(null)
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null)
  const start = useRef<Point | null>(null)
  /** Where a click-click line began, while it waits for its second click. */
  const waiting = useRef<Point | null>(null)
  /**
   * The shape being drawn, as a ref as well as state.
   *
   * A click is a pointerdown and a pointerup in the same tick, and React has not re-rendered in
   * between — so the state `drawing` is still null when pointerup runs, and a click that starts
   * a line looked to the release like nothing had started. The ref is written synchronously and
   * is what the release reads; the state is what draws.
   */
  const live = useRef<{ kind: MarkupKind; geometry: Geometry } | null>(null)
  /** The corners put down so far on an area, while it is still being clicked out. */
  const poly = useRef<[number, number][] | null>(null)
  const layer = useRef<HTMLDivElement>(null)
  /** A note whose leader is about to be placed by the next press (12/17). */
  const [pointing, setPointing] = useState<string | null>(null)
  /** A note being carried or scaled by its frame or a corner: where it is now, and its type size. */
  const [noteLive, setNoteLive] = useState<{ id: string; g: NoteBox; size: number } | null>(null)
  const tipGrab = useRef<{ id: string; i: number; moved: boolean } | null>(null)
  /** A note's box (and leaders) changed by hand: on screen and kept. */
  function keepGeometry(m: Markup, geometry: Geometry) {
    onChange(markups.map((x) => (x.id === m.id ? { ...x, geometry } : x)))
    if (!isScratch(m.id)) store.edit(m.id, { geometry }).catch((err) => onTrouble?.(message(err)))
  }
  /** A note's words made larger or smaller, from + or − while it is typed in. */
  function resize(m: Markup, by: number) {
    const style = { ...(m.style ?? {}), size: Math.round(Math.max(0.1, Math.min(8, (m.style?.size ?? 1) * by)) * 1000) / 1000 }
    onChange(markups.map((x) => (x.id === m.id ? { ...x, style } : x)))
    if (!isScratch(m.id)) store.edit(m.id, { style }).catch((err) => onTrouble?.(message(err)))
  }
  const noteGrab = useRef<{ id: string; how: 'move' | 'nw' | 'ne' | 'se' | 'sw'; at: Point; from: NoteBox; size: number; moved: boolean } | null>(null)
  /**
   * The type size a new note gets: about 14 px on the screen at the zoom it is made at, as a
   * multiple of the layer's own size (which follows the sheet), so a note made zoomed in is not
   * huge (12/17).
   */
  const typeSize = () => {
    const w = layer.current?.getBoundingClientRect().width ?? 1200
    return Math.round(Math.max(0.1, Math.min(1.6, 1300 / w)) * 1000) / 1000
  }
  const setLive = (d: { kind: MarkupKind; geometry: Geometry } | null) => { live.current = d; setDrawing(d) }
  /** Which handle of the selected markup is being dragged, and where it started. */
  const grabbed = useRef<{ id: string; handle: Handle; from: Geometry; at: Point } | null>(null)
  const [dragGeom, setDragGeom] = useState<{ id: string; geometry: Geometry } | null>(null)

  useEffect(() => {
    setMark(null)
    if (tool) return
    waiting.current = null
    setLive(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool])

  const mineToEdit = (m: Markup) => !m.created_by || !me || m.created_by === me
  const picked = sel.length === 1 ? markups.find((m) => m.id === sel[0]) ?? null : null
  const isOn = (id: string) => sel.includes(id)
  /** Shift-, Ctrl- or ⌘-click: add to the selection or take out of it (12/17). */
  const toggle = (id: string) => onSelect?.(isOn(id) ? sel.filter((x) => x !== id) : [...sel, id])
  const several = (e: { shiftKey: boolean; metaKey: boolean; ctrlKey: boolean }) => e.shiftKey || e.metaKey || e.ctrlKey

  // ---- Several picked up at once (12/17): moved or scaled together, from a frame round them all.
  /** The group as it is being dragged: moved by (dx, dy), scaled by k about (ax, ay). */
  const [group, setGroup] = useState<{ ids: Set<string>; dx: number; dy: number; k: number; ax: number; ay: number } | null>(null)
  const groupGrab = useRef<{ how: 'move' | 'nw' | 'ne' | 'se' | 'sw'; at: Point; box: { x: number; y: number; w: number; h: number }; ids: string[]; moved: boolean } | null>(null)
  /** Swept out on bare paper with Select: everything it touches is picked up. */
  const [marquee, setMarquee] = useState<{ a: Point; b: Point; add: boolean } | null>(null)
  const geomOf = (m: Markup): Geometry =>
    group?.ids.has(m.id) ? transform(m.geometry, group) : dragGeom?.id === m.id ? dragGeom.geometry : m.geometry
  const groupIds = sel.filter((id) => { const m = markups.find((x) => x.id === id); return !!m && mineToEdit(m) })
  const groupBox = sel.length > 1 && groupIds.length
    ? groupIds.map((id) => pad(boundsOf(geomOf(markups.find((x) => x.id === id)!)))).reduce((a, b) => {
      const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y)
      return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
    }) : null
  function startGroup(e: React.PointerEvent, how: 'move' | 'nw' | 'ne' | 'se' | 'sw') {
    if (!groupBox) return
    e.stopPropagation(); e.preventDefault()
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* move anyway */ }
    groupGrab.current = { how, at: at(e), box: groupBox, ids: groupIds, moved: false }
  }
  function moveGroup(e: React.PointerEvent): boolean {
    const h = groupGrab.current
    if (!h) return false
    const p = at(e), b = h.box
    if (!h.moved && Math.hypot((p.x - h.at.x) * aspect, p.y - h.at.y) < 0.004) return true
    h.moved = true
    if (h.how === 'move') { setGroup({ ids: new Set(h.ids), dx: p.x - h.at.x, dy: p.y - h.at.y, k: 1, ax: 0, ay: 0 }); return true }
    const ax = h.how === 'nw' || h.how === 'sw' ? b.x + b.w : b.x
    const ay = h.how === 'nw' || h.how === 'ne' ? b.y + b.h : b.y
    const k = Math.max(0.1, Math.min(10, Math.max(Math.abs(p.x - ax) / b.w, Math.abs(p.y - ay) / b.h)))
    setGroup({ ids: new Set(h.ids), dx: 0, dy: 0, k, ax, ay })
    return true
  }
  function dropGroup(): boolean {
    const h = groupGrab.current
    if (!h) return false
    groupGrab.current = null
    const g = group
    setGroup(null)
    if (!h.moved || !g) return true
    const next = markups.map((m) => {
      if (!g.ids.has(m.id)) return m
      const geometry = transform(m.geometry, g)
      const style = m.kind === 'text' && g.k !== 1 ? { ...(m.style ?? {}), size: Math.round((m.style?.size ?? 1) * g.k * 1000) / 1000 } : m.style
      return { ...m, geometry, style }
    })
    onChange(next)
    for (const m of next) {
      if (!g.ids.has(m.id) || isScratch(m.id)) continue
      store.edit(m.id, m.kind === 'text' && g.k !== 1 ? { geometry: m.geometry, style: m.style } : { geometry: m.geometry }).catch((err) => onTrouble?.(message(err)))
    }
    return true
  }

  /** Kinds drawn from one point to another, which are the ones shift and click-click apply to. */
  const twoEnded = (k: string) => k === 'line' || k === 'arrow' || k === 'dimension'

  /**
   * Square the second point up with the first while shift is held.
   *
   * Orthographic on a drawing means horizontal or vertical, so whichever of the two the line is
   * closer to wins. The page is wider than it is tall in page fractions, so the horizontal
   * distance is weighted by the aspect before they are compared, or a line that looks 45° would
   * not behave like one.
   */
  const square = (from: Point, to: Point, on: boolean): Point => {
    if (!on) return to
    const dx = Math.abs(to.x - from.x) * aspect
    const dy = Math.abs(to.y - from.y)
    return dx >= dy ? { x: to.x, y: from.y } : { x: from.x, y: to.y }
  }

  const at = (e: { clientX: number; clientY: number; currentTarget?: EventTarget | null }): Point => {
    // The layer, not whatever the event happened to land on — a handle's own box would give
    // coordinates in the wrong frame, and a detached one gives none at all.
    const r = (layer.current ?? (e.currentTarget as HTMLElement)).getBoundingClientRect()
    return {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    }
  }

  /**
   * Snapping to the lines on the sheet.
   *
   * A drawing is vector, so the end of that wall has a real coordinate in the file. Measuring to
   * within a few pixels of it by eye is the part of using a drawing on screen that has always
   * been worse than using one on paper, and there is no reason for it: the geometry is right
   * there. Ends win over middles and middles over anywhere-along-a-line, which is the order of
   * how much somebody means it.
   *
   * Freehand doesn't snap — a sketch is a sketch — and holding Alt turns it off for one stroke,
   * which is the usual way out when the thing you want isn't drawn.
   */
  const SNAPS = new Set(['line', 'arrow', 'dimension', 'rect', 'cloud', 'area'])
  const [mark, setMark] = useState<Snap | null>(null)

  const pt = (e: React.PointerEvent): Point => {
    const raw = at(e)
    if (!snapper || !tool || !SNAPS.has(tool) || e.altKey) { if (mark) setMark(null); return raw }
    const box = layer.current?.getBoundingClientRect()
    // A dozen screen pixels, whatever the zoom — close enough to mean it, far enough to reach.
    const tol = box?.height ? 12 / box.height : 0.012
    const found = snapper.near(raw, tol)
    setMark(found)
    return found ? { x: found.x, y: found.y } : raw
  }

  /**
   * Every sample behind one move event.
   *
   * The screen reports a pointer move once a frame; a stylus samples several times faster, and
   * the samples in between are merged into the move event rather than thrown away.
   * getCoalescedEvents hands them back, which is the difference between a traced wall and a
   * chain of short straight segments. Safari got it in 18.2, so it is asked for rather than
   * assumed.
   *
   * iOS Safari reports the wrong pointerId on coalesced samples — Flutter hit this and worked
   * around it — so a sample is taken when its id matches or when it has none to speak of,
   * rather than trusting the id to route anything.
   */
  const samples = (e: React.PointerEvent): InkPoint[] => samplesFrom(e.nativeEvent as PointerEvent, at)

  /**
   * The pen's own hand, and keeping the hand it rests on out of the way.
   *
   * iOS already drops touches while a pen is in use, but not every device does and the drop is
   * not instant, so a touch arriving within a couple of seconds of a pen sample is taken for a
   * palm and ignored.
   */
  const penAt = useRef(0)
  const penned = (e: React.PointerEvent) => {
    if (e.pointerType === 'pen') { penAt.current = Date.now(); report(e); return false }
    return e.pointerType === 'touch' && Date.now() - penAt.current < 2000
  }

  const report = (e: React.PointerEvent) => {
    if (!onStylus) return
    const n = e.nativeEvent as PointerEvent
    onStylus({
      pressure: n.pressure, tiltX: n.tiltX ?? 0, tiltY: n.tiltY ?? 0,
      coalesced: typeof n.getCoalescedEvents === 'function' ? n.getCoalescedEvents().length : 0,
      at: Date.now(),
    })
  }

  function down(e: React.PointerEvent) {
    if (penned(e)) return
    // A note's Leader button was pressed: this press is where its arrow points (12/17).
    if (pointing) {
      const m = markups.find((x) => x.id === pointing)
      setPointing(null)
      if (m) {
        const box = m.geometry as NoteBox
        const next: Geometry = withLeaders(box, [...leadersOf(box), at(e)])
        onChange(markups.map((x) => (x.id === m.id ? { ...x, geometry: next } : x)))
        if (!isScratch(m.id)) store.edit(m.id, { geometry: next }).catch((err) => onTrouble?.(message(err)))
      }
      e.stopPropagation()
      return
    }
    // An area is clicked corner by corner, and closed by coming back to where it started,
    // by double-clicking, or by pressing Enter.
    if (tool === 'area') {
      const p = pt(e)
      const started = poly.current
      if (!started) {
        poly.current = [[p.x, p.y]]
        setLive({ kind: 'area', geometry: { points: [[p.x, p.y], [p.x, p.y]] } })
        return
      }
      const [fx, fy] = started[0]
      if (started.length >= 3 && Math.hypot((p.x - fx) * aspect, p.y - fy) < 0.012) { closeArea(); return }
      poly.current = [...started, [p.x, p.y]]
      setLive({ kind: 'area', geometry: { points: [...poly.current, [p.x, p.y]] } })
      return
    }

    // A shape begun with a click is finished by the next one.
    if (waiting.current && live.current) {
      const from = waiting.current
      const kind = live.current.kind
      waiting.current = null
      start.current = null
      const to = square(from, pt(e), e.shiftKey)
      setLive(null)
      finish({ kind, geometry: { from, to } }, from)
      return
    }
    if (tool === 'select') {
      // Pressing bare paper lets go of what is in hand and sweeps a box: what it touches is
      // picked up (Shift adds to what was already) — the way to pick several on a phone (12/17).
      if (!(e.target as HTMLElement).closest('.mk-pickable, .mk-handle, .mk-note, .mk-group')) {
        // A plain press on bare paper moves the sheet (the viewer does that) and lets go of what
        // is in hand; Shift-drag sweeps a box instead.
        if (!e.shiftKey) { onSelect?.([]); return }
        try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* sweep anyway */ }
        const p = at(e)
        setMarquee({ a: p, b: p, add: true })
      }
      return
    }
    if (!tool || tool === 'erase') return
    if ((e.target as HTMLElement).closest('.mk-note, .mk-hit')) return
    // Capture keeps the stroke with this layer if the finger leaves it, but a browser that
    // refuses the capture must not cost the stroke — the drawing goes on without it.
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* draw anyway */ }
    const p = pt(e)
    start.current = p
    setLive(tool === 'ink' || tool === 'highlight'
      ? { kind: 'ink', geometry: { points: samples(e) } }
      : twoEnded(tool)
        ? { kind: tool as MarkupKind, geometry: { from: p, to: p } }
        : { kind: tool as MarkupKind, geometry: { x: p.x, y: p.y, w: 0, h: 0 } })
  }

  function move(e: React.PointerEvent) {
    if (penned(e)) return
    if (moveGroup(e)) return
    if (marquee) { setMarquee({ ...marquee, b: at(e) }); return }
    // Hovering shows where a point would land, before anything is committed to.
    if (!live.current && !grabbed.current) { pt(e); return }
    if (tool === 'area' && poly.current) {
      const p = at(e)
      setLive({ kind: 'area', geometry: { points: [...poly.current, [p.x, p.y]] } })
      return
    }
    // Waiting for a second click: the shape follows the pointer with nothing held down.
    if (waiting.current && live.current) {
      const from = waiting.current
      setLive(live.current ? { ...live.current, geometry: { from, to: square(from, pt(e), e.shiftKey) } } : null)
      return
    }
    const g = grabbed.current
    if (g) {
      setDragGeom({ id: g.id, geometry: moveHandle(g.from, g.handle, at(e), g.at) })
      return
    }
    if (!live.current || !start.current) return
    const p = pt(e)
    const s = start.current
    setLive((() => {
      const d = live.current
      if (!d) return d
      if (d.kind === 'ink') {
        const g = d.geometry as { points: InkPoint[] }
        return { ...d, geometry: { points: [...g.points, ...samples(e)] } }
      }
      if (twoEnded(d.kind)) return { ...d, geometry: { from: s, to: square(s, p, e.shiftKey) } }
      return { ...d, geometry: { x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) } }
    })())
  }

  /**
   * A finished shape.
   *
   * It goes on screen first and is written down second. The other way round — awaiting storage
   * and then adding it — means any failure takes the line with it, silently, because the preview
   * has already been cleared by then. Nothing you have just drawn should depend on a database
   * being reachable.
   */
  function finish(made: { kind: MarkupKind; geometry: Geometry }, _from: Point) {
    waiting.current = null
    if (onPick && made.kind === 'dimension') {
      const g = made.geometry as { from: Point; to: Point }
      onPick(g.from, g.to)
      return
    }

    const row = buildMarkup({
      sheetId, projectId, revisionId, kind: made.kind, geometry: made.geometry,
      style: made.kind === 'text' ? { ...liveStyle('text'), size: typeSize() } : liveStyle(made.kind),
      body: made.kind === 'text' ? '' : null,
      by: me,
    })
    // Scratch marks are the same thing on screen and nothing at all on disk.
    const saved = keep ? row : { ...row, id: `scratch:${row.id}` }
    onChange([...markups, saved])
    if (saved.kind === 'text') setEditing({ id: saved.id, body: '' })
    if (keep) void store.save(row).catch((e: unknown) => onTrouble?.(message(e)))
  }

  async function up(e: React.PointerEvent) {
    if (dropGroup()) return
    if (marquee) {
      const x = Math.min(marquee.a.x, marquee.b.x), y = Math.min(marquee.a.y, marquee.b.y)
      const w = Math.abs(marquee.b.x - marquee.a.x), h = Math.abs(marquee.b.y - marquee.a.y)
      setMarquee(null)
      if (w < 0.003 && h < 0.003) return
      const hit = markups.filter((m) => { const b = boundsOf(m.geometry); return b.x <= x + w && b.x + b.w >= x && b.y <= y + h && b.y + b.h >= y }).map((m) => m.id)
      onSelect?.(marquee.add ? [...new Set([...sel, ...hit])] : hit)
      return
    }
    // Finishing a handle drag, not a new shape.
    const g = grabbed.current
    if (g) {
      grabbed.current = null
      const moved = dragGeom
      setDragGeom(null)
      if (moved && JSON.stringify(moved.geometry) !== JSON.stringify(g.from)) {
        onChange(markups.map((m) => (m.id === g.id ? { ...m, geometry: moved.geometry } : m)))
        if (!isScratch(g.id)) await store.edit(g.id, { geometry: moved.geometry })
      }
      return
    }
    if (waiting.current) return   // mid click-click: the next press is what finishes it

    const made = live.current
    const from = start.current
    start.current = null
    if (!made || !from) { setLive(null); return }

    const travelled = made.kind === 'ink'
      ? (made.geometry as { points: InkPoint[] }).points.length >= 3
      : twoEnded(made.kind)
        ? Math.hypot((made.geometry as { from: Point; to: Point }).to.x - from.x,
                     (made.geometry as { from: Point; to: Point }).to.y - from.y) >= 0.004
        : (made.geometry as { w: number; h: number }).w >= 0.004 && (made.geometry as { w: number; h: number }).h >= 0.004

    // A press and release in one spot starts a line rather than throwing it away: the second
    // click sets the far end. Dragging it out in one go still works, which is what most hands do.
    if (!travelled && twoEnded(made.kind)) {
      waiting.current = from
      setLive({ kind: made.kind, geometry: { from, to: square(from, pt(e), e.shiftKey) } })
      return
    }

    setLive(null)
    if (!travelled) return
    finish(made, from)
  }

  /** Three corners or more is an area; anything less is abandoned. */
  function closeArea() {
    const pts = poly.current
    poly.current = null
    setLive(null)
    if (!pts || pts.length < 3) return
    finish({ kind: 'area', geometry: { points: pts } }, { x: pts[0][0], y: pts[0][1] })
  }

  useEffect(() => {
    if (tool !== 'area') { poly.current = null; return }
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea')) return
      if (e.key === 'Enter') { e.preventDefault(); closeArea() }
      if (e.key === 'Escape' && poly.current) { e.preventDefault(); poly.current = null; setLive(null) }
      // Backspace takes back the last corner rather than the whole thing.
      if (e.key === 'Backspace' && poly.current && poly.current.length > 1) {
        e.preventDefault()
        poly.current = poly.current.slice(0, -1)
        setLive({ kind: 'area', geometry: { points: [...poly.current, poly.current[poly.current.length - 1]] } })
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tool])

  const isScratch = (id: string) => id.startsWith('scratch:')

  async function erase(m: Markup) {
    // Somebody else's markup can be removed, but not by a slip of the eraser: it is handed up
    // to be asked about first.
    if (m.created_by && me && m.created_by !== me) { onTheirs?.(m); return }
    onChange(markups.filter((x) => x.id !== m.id))
    if (!isScratch(m.id)) await store.remove(m.id)
  }

  async function saveNote() {
    if (!editing) return
    onChange(markups.map((m) => (m.id === editing.id ? { ...m, body: editing.body } : m)))
    setEditing(null)
    if (!isScratch(editing.id)) await store.edit(editing.id, { body: editing.body })
  }

  const stroke = (m: Markup | { style: Markup['style'] }) => m.style?.colour ?? '#c0392b'
  /** The style of what is being drawn now: the highlighter's, or the pen's colour and weight. */
  const liveStyle = (kind: MarkupKind): Markup['style'] =>
    tool === 'highlight' && kind === 'ink' ? { colour: highlight, width: highlightWidth, highlight: true } : { colour, width }
  const pct = (g: { x: number; y: number; w: number; h: number }) => ({
    left: `${g.x * 100}%`, top: `${g.y * 100}%`, width: `${g.w * 100}%`, height: `${g.h * 100}%`,
  })

  /**
   * A mark drawn on a revision that is no longer on screen.
   *
   * It is still true — a note about a detail doesn't stop being true because the sheet was
   * reissued — but it was drawn over different linework, so it is shown faintly rather than as
   * though somebody had just drawn it on this one. Bringing it forward is a deliberate act and
   * the bar offers it; until then, faint and labelled with where it came from.
   */
  const olderThan = (m: { revision_id?: string | null }) =>
    !!m.revision_id && m.revision_id !== revisionId

  const drawnOn = (m: { revision_id?: string | null }) =>
    m.revision_id ? revisionNames?.get(m.revision_id) ?? 'an earlier revision' : null

  const shape = (m: Markup | { kind: MarkupKind; geometry: Geometry; style: Markup['style']; id?: string; revision_id?: string | null }, key: string, live = false) => {
    const colourOf = stroke(m)
    const older = !live && olderThan(m)
    const common = {
      stroke: colourOf, fill: 'none', strokeWidth: (m.style?.width ?? 2),
      vectorEffect: 'non-scaling-stroke' as const, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
      opacity: live ? 0.75 : older ? 0.32 : 1,
      strokeDasharray: older ? '5 4' : undefined,
    }
    switch (m.kind) {
      case 'ink': {
        const g = m.geometry as { points: InkPoint[] }
        // A highlighter: one even, see-through stroke, flat-ended, darkening what is under it.
        if (m.style?.highlight) {
          return <path key={key} {...common} strokeLinecap="butt" opacity={(live ? 0.45 : older ? 0.25 : 0.55)}
            style={{ mixBlendMode: 'multiply' }} d={g.points.map((p, i) => `${i ? 'L' : 'M'} ${p[0]} ${p[1]}`).join(' ')} />
        }
        const runs = inkRuns(g.points, m.style?.width ?? 2)
        // One path at one width is what a finger or a mouse draws, and what everything drawn
        // before a stylus was ever held draws too.
        if (runs.length <= 1) {
          return <path key={key} {...common} d={g.points.map((p, i) => `${i ? 'L' : 'M'} ${p[0]} ${p[1]}`).join(' ')} />
        }
        return (
          <g key={key} opacity={common.opacity}>
            {runs.map((r, i) => (
              <path key={i} {...common} opacity={1} strokeWidth={r.width} d={r.d} />
            ))}
          </g>
        )
      }
      case 'area': {
        const g = m.geometry as { points: [number, number][] }
        if (g.points.length < 2) return null
        const d = `M ${g.points.map(([x, y]) => `${x} ${y}`).join(' L ')} Z`
        return <path key={key} {...common} d={d} fill={(m.style?.colour ?? colour)} fillOpacity={0.12} />
      }
      case 'line': {
        const g = m.geometry as { from: Point; to: Point }
        return <line key={key} {...common} x1={g.from.x} y1={g.from.y} x2={g.to.x} y2={g.to.y} />
      }
      case 'arrow':
      case 'dimension': {
        const g = m.geometry as { from: Point; to: Point }
        const angle = Math.atan2(g.to.y - g.from.y, (g.to.x - g.from.x) * aspect)
        const head = 0.012
        const wing = (turn: number) => [
          g.to.x - (Math.cos(angle + turn) * head) / aspect,
          g.to.y - Math.sin(angle + turn) * head,
        ]
        const [ax, ay] = wing(0.4)
        const [bx, by] = wing(-0.4)
        return (
          <g key={key}>
            <line {...common} x1={g.from.x} y1={g.from.y} x2={g.to.x} y2={g.to.y} />
            <path {...common} d={`M ${ax} ${ay} L ${g.to.x} ${g.to.y} L ${bx} ${by}`} />
            {m.kind === 'dimension' && (
              <path {...common} d={`M ${g.from.x - (Math.cos(angle + 0.4) * -head) / aspect} ${g.from.y + Math.sin(angle + 0.4) * head} L ${g.from.x} ${g.from.y} L ${g.from.x - (Math.cos(angle - 0.4) * -head) / aspect} ${g.from.y + Math.sin(angle - 0.4) * head}`} />
            )}
          </g>
        )
      }
      case 'rect': {
        const g = m.geometry as { x: number; y: number; w: number; h: number }
        return <rect key={key} {...common} x={g.x} y={g.y} width={g.w} height={g.h} />
      }
      case 'cloud': {
        const g = m.geometry as { x: number; y: number; w: number; h: number }
        return <path key={key} {...common} d={cloudPath(g.x, g.y, g.w, g.h)} />
      }
      default:
        return null
    }
  }

  return (
    <div ref={layer} className={`mk-layer${tool ? ' on' : ''}${tool === 'select' ? ' picking' : ''}`}
      onPointerDown={down} onPointerMove={move} onPointerUp={up}
      onDoubleClick={(e) => { if (tool === 'area' && poly.current) { e.preventDefault(); closeArea() } }}>
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="mk-svg">
        {[...markups.filter((m) => m.kind !== 'text')].sort((a, b) => Number(!!b.style?.highlight) - Number(!!a.style?.highlight)).map((m) => {
          const drawn = shape({ ...m, geometry: geomOf(m) }, m.id)
          if (!olderThan(m)) return drawn
          // Faint and dashed is the signal; this says what it means to anyone who hovers it.
          return <g key={`older-${m.id}`}><title>{`Drawn on ${drawnOn(m)}`}</title>{drawn}</g>
        })}
        {/* A note's leader: drawn under the note itself, so the line runs to the box's edge
            and stops there rather than crossing the words. */}
        {markups.filter((m) => m.kind === 'text').map((m) => {
          const g = (noteLive?.id === m.id ? noteLive.g : geomOf(m)) as NoteBox
          const tips = leadersOf(g)
          if (!tips.length) return null
          return tips.map((tip, i) => <Leader key={`${m.id}-leader-${i}`} box={g} tip={tip} aspect={aspect} width={m.style?.width ?? 2}
            colour={m.style?.colour ?? colour} />)
        })}
        {drawing && shape({ ...drawing, style: liveStyle(drawing.kind) }, 'live', true)}
      </svg>

      {/* What a dimension says, while it is being drawn and after. */}
      {[...markups.filter((m) => m.kind === 'dimension'), ...(drawing?.kind === 'dimension' ? [{ ...drawing, id: 'live', style: { colour } } as unknown as Markup] : [])].map((m) => {
        const g = m.geometry as { from: Point; to: Point }
        const label = measure(g.from, g.to, scale, aspect)
        if (!label) return null
        return (
          <span key={`d${m.id}`} className="mk-dim" style={{ left: `${((g.from.x + g.to.x) / 2) * 100}%`, top: `${((g.from.y + g.to.y) / 2) * 100}%`, color: stroke(m) }}>
            {label}
          </span>
        )
      })}

      {/* What an area comes to, once there's a scale to work it out from. */}
      {[...markups.filter((m) => m.kind === 'area'), ...(drawing?.kind === 'area' ? [{ ...drawing, id: 'live', style: { colour } } as unknown as Markup] : [])].map((m) => {
        const pts = (m.geometry as { points: [number, number][] }).points
        const sqft = areaOf(pts, scale, aspect)
        if (sqft == null) return null
        const mid = pts.reduce((a, [x, y]) => ({ x: a.x + x / pts.length, y: a.y + y / pts.length }), { x: 0, y: 0 })
        return (
          <span key={`a${m.id}`} className="mk-dim mk-area" style={{ left: `${mid.x * 100}%`, top: `${mid.y * 100}%`, color: stroke(m) }}>
            {squareFeet(sqft)}
          </span>
        )
      })}

      {/* Notes are HTML, so the words wrap and can be typed into. With a tool in hand, one of
          your own is moved by dragging it, scaled — box and words together — by a corner, and
          pointed at something with Leader (12/17, as a sketch pad's text). A click without a
          drag types into it. */}
      {markups.filter((m) => m.kind === 'text').map((m) => {
        const live = noteLive?.id === m.id ? noteLive : null
        // While it is being dragged the note is drawn where it has got to, not where it was.
        const g = (live ? live.g : geomOf(m)) as NoteBox
        const size = live ? live.size : (m.style?.size ?? 1) * (group?.ids.has(m.id) ? group.k : 1)
        const mine = !m.created_by || m.created_by === me
        const handles = mine && tool !== null && editing?.id !== m.id
        const grabNote = (how: 'move' | 'nw' | 'ne' | 'se' | 'sw') => (e: React.PointerEvent) => {
          if (!handles) return
          // Shift-click adds it to (or takes it from) what is picked up; one of several moves them all.
          if (how === 'move' && (several(e) || (tool === 'select' && e.pointerType === 'touch' && sel.length > 0 && !isOn(m.id)))) { e.stopPropagation(); e.preventDefault(); toggle(m.id); return }
          if (how === 'move' && sel.length > 1 && isOn(m.id)) { startGroup(e, 'move'); return }
          e.stopPropagation(); e.preventDefault()
          try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* not fatal */ }
          onSelect?.([m.id])
          noteGrab.current = { id: m.id, how, at: at(e), from: m.geometry as NoteBox, size: m.style?.size ?? 1, moved: false }
        }
        const dragNote = (e: React.PointerEvent) => {
          if (moveGroup(e)) { e.stopPropagation(); return }
          const h = noteGrab.current
          if (!h || h.id !== m.id) return
          e.stopPropagation()
          const p = at(e), f = h.from
          if (!h.moved && Math.hypot((p.x - h.at.x) * aspect, p.y - h.at.y) < 0.004) return
          h.moved = true
          if (h.how === 'move') {
            const dx = p.x - h.at.x, dy = p.y - h.at.y
            setNoteLive({ id: m.id, size: h.size, g: { ...f, x: f.x + dx, y: f.y + dy } })
            return
          }
          // A corner: the opposite corner stays put and the box follows the pointer; the words
          // keep their size and wrap to the new width (12/17 — + and − change their size).
          const ax = h.how === 'nw' || h.how === 'sw' ? f.x + f.w : f.x
          const ay = h.how === 'nw' || h.how === 'ne' ? f.y + f.h : f.y
          const w = Math.max(0.02, Math.abs(p.x - ax)), hh = Math.max(0.012, Math.abs(p.y - ay))
          setNoteLive({ id: m.id, size: h.size, g: { ...f, w, h: hh, x: p.x < ax ? ax - w : ax, y: p.y < ay ? ay - hh : ay } })
        }
        const dropNote = (e: React.PointerEvent) => {
          if (dropGroup()) { e.stopPropagation(); return }
          const h = noteGrab.current
          if (!h || h.id !== m.id) return
          e.stopPropagation()
          noteGrab.current = null
          const done = noteLive?.id === m.id ? noteLive : null
          setNoteLive(null)
          if (!h.moved || !done) {
            // A click: type into it.
            if (h.how === 'move' && tool !== 'erase') setEditing({ id: m.id, body: m.body ?? '' })
            return
          }
          const style = { ...(m.style ?? {}), size: done.size }
          const sized = done.size !== (m.style?.size ?? 1)
          onChange(markups.map((x) => (x.id === m.id ? { ...x, geometry: done.g, ...(sized ? { style } : {}) } : x)))
          if (!isScratch(m.id)) store.edit(m.id, sized ? { geometry: done.g, style } : { geometry: done.g }).catch((err) => onTrouble?.(message(err)))
        }
        return (
          <div key={m.id} className={`mk-note${olderThan(m) ? ' mk-older' : ''}${handles ? ' movable' : ''}${isOn(m.id) ? ' on' : ''}`}
            style={{ ...pct(g), borderColor: stroke(m), color: stroke(m), fontSize: `${size}em` }}
            title={olderThan(m) ? `Drawn on ${drawnOn(m)}` : undefined}
            onPointerDown={grabNote('move')} onPointerMove={dragNote} onPointerUp={dropNote}
            onPointerCancel={() => { noteGrab.current = null; setNoteLive(null) }}>
            {olderThan(m) && <span className="mk-older-tag">{drawnOn(m)}</span>}
            {handles && !(sel.length > 1 && isOn(m.id)) && (['nw', 'ne', 'se', 'sw'] as const).map((c) => (
              <span key={c} className={`mk-note-corner ${c}`} title="Drag to make the box larger or smaller; the words wrap to it"
                onPointerDown={grabNote(c)} onPointerMove={dragNote} onPointerUp={dropNote} />
            ))}
            {handles && (
              <button className={`mk-note-lead${pointing === m.id ? ' on' : ''}`}
                title="Add a leader — then click where it points (any number, from any side)"
                aria-label="Add a leader"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); setPointing(pointing === m.id ? null : m.id) }}>
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h9" /><path d="M12 6 19 17" /><path d="M15.5 16.5 19 17l.4-3.6" /></svg>
              </button>
            )}
            {/* Each leader's tip: drag it to point elsewhere, double-click it to take that leader off. */}
            {handles && leadersOf(g).map((tip, i) => (
              <span key={`tip${i}`} className="mk-leader-tip" title="Drag to point elsewhere · double-click to take this leader off"
                style={{ left: `${((tip.x - g.x) / g.w) * 100}%`, top: `${((tip.y - g.y) / g.h) * 100}%`, borderColor: stroke(m) }}
                onPointerDown={(e) => {
                  e.stopPropagation(); e.preventDefault()
                  try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* not fatal */ }
                  tipGrab.current = { id: m.id, i, moved: false }
                }}
                onPointerMove={(e) => {
                  const t = tipGrab.current
                  if (!t || t.id !== m.id || t.i !== i) return
                  e.stopPropagation(); t.moved = true
                  const tips = leadersOf(m.geometry as NoteBox); tips[i] = at(e)
                  setNoteLive({ id: m.id, size, g: withLeaders(m.geometry as NoteBox, tips) })
                }}
                onPointerUp={(e) => {
                  const t = tipGrab.current
                  if (!t || t.id !== m.id || t.i !== i) return
                  e.stopPropagation(); tipGrab.current = null
                  const done = noteLive?.id === m.id ? noteLive.g : null
                  setNoteLive(null)
                  if (t.moved && done) keepGeometry(m, done)
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation()
                  keepGeometry(m, withLeaders(m.geometry as NoteBox, leadersOf(m.geometry as NoteBox).filter((_, k) => k !== i)))
                }} />
            ))}
            {/* While typing: the words larger or smaller (12/17). */}
            {editing?.id === m.id && (
              <span className="mk-note-size" onPointerDown={(e) => { e.stopPropagation(); e.preventDefault() }}>
                <button aria-label="Smaller text" title="Smaller text" onMouseDown={(e) => e.preventDefault()} onClick={() => resize(m, 1 / 1.2)}>−</button>
                <button aria-label="Larger text" title="Larger text" onMouseDown={(e) => e.preventDefault()} onClick={() => resize(m, 1.2)}>+</button>
              </span>
            )}
            {editing?.id === m.id ? (
              <textarea
                autoFocus value={editing.body}
                onPointerDown={(e) => e.stopPropagation()}
                onChange={(e) => setEditing({ id: m.id, body: e.target.value })}
                onBlur={saveNote}
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) saveNote() }}
                placeholder="Note"
              />
            ) : (
              <div className="mk-note-body" onClick={() => { if (mine && !handles) setEditing({ id: m.id, body: m.body ?? '' }) }}>
                {m.body || <span className="muted">Empty note</span>}
              </div>
            )}
          </div>
        )
      })}
      {pointing && <div className="mk-pointing" role="status">Click where the leader points</div>}

      {/* Where a point would land, if it would land on something drawn. */}
      {mark && (
        <span className={`mk-snap mk-snap-${mark.kind}`} aria-hidden="true"
          style={{ left: `${mark.x * 100}%`, top: `${mark.y * 100}%` }} />
      )}

      {/* Select: something to click on each markup, then handles on the one that's picked up. */}
      {/* A note is moved, scaled and selected by itself (12/17), so it has no stand-in here. */}
      {tool === 'select' && markups.filter((m) => m.kind !== 'text').map((m) => {
        const box = pad(boundsOf(geomOf(m)))
        const can = mineToEdit(m)
        return (
          <button key={`s${m.id}`} className={`mk-pickable${isOn(m.id) ? ' on' : ''}${can ? ' movable' : ''}`} style={pct(box)}
            aria-label={`Select this ${m.kind}`}
            title={can ? 'Drag to move' : undefined}
            // Pressing picks it up; dragging from there moves it. A press that does not travel
            // is just a selection — nothing is saved unless the shape actually went somewhere.
            onPointerDown={(e) => {
              e.stopPropagation()
              // Shift-click adds or takes away; on a touch screen (no Shift) a tap on another adds it.
              if (several(e) || (e.pointerType === 'touch' && sel.length > 0 && !isOn(m.id))) { toggle(m.id); return }
              if (sel.length > 1 && isOn(m.id)) { startGroup(e, 'move'); return }
              onSelect?.([m.id])
              if (!can) return
              try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId) } catch { /* move anyway */ }
              grabbed.current = { id: m.id, handle: 'move', from: m.geometry, at: at(e) }
            }}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={() => { grabbed.current = null; setDragGeom(null) }}
            onDoubleClick={() => { if (m.kind === 'text' && can) setEditing({ id: m.id, body: m.body ?? '' }) }} />
        )
      })}
      {tool === 'select' && picked && picked.kind !== 'text' && mineToEdit(picked) && handlesOf(dragGeom?.id === picked.id ? dragGeom.geometry : picked.geometry).map((h) => (
        <button key={`h${h.name}`} className="mk-handle" aria-label={`Drag ${h.name}`}
          style={{ left: `${h.at.x * 100}%`, top: `${h.at.y * 100}%` }}
          onPointerDown={(e) => {
            e.stopPropagation()
            ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
            grabbed.current = { id: picked.id, handle: h.name, from: picked.geometry, at: at(e) }
          }}
          onPointerMove={move}
          onPointerUp={up}
        />
      ))}

      {/* Several picked up: one frame round them all — drag it to move them, a corner to scale them. */}
      {groupBox && tool === 'select' && (
        <div className="mk-group" style={pct(groupBox)} onPointerDown={(e) => startGroup(e, 'move')} onPointerMove={move} onPointerUp={up}
          title={`${groupIds.length} picked up — drag to move them, a corner to make them larger or smaller`}>
          {(['nw', 'ne', 'se', 'sw'] as const).map((c) => (
            <span key={c} className={`mk-note-corner ${c}`} onPointerDown={(e) => startGroup(e, c)} onPointerMove={move} onPointerUp={up} />
          ))}
          <span className="mk-group-count">{groupIds.length}</span>
        </div>
      )}
      {marquee && (
        <div className="mk-marquee" style={pct({ x: Math.min(marquee.a.x, marquee.b.x), y: Math.min(marquee.a.y, marquee.b.y), w: Math.abs(marquee.b.x - marquee.a.x), h: Math.abs(marquee.b.y - marquee.a.y) })} />
      )}

      {/* In erase mode every markup gets something to hit. */}
      {tool === 'erase' && markups.map((m) => {
        const box = boundsOf(m.geometry)
        const mine = !m.created_by || m.created_by === me
        return (
          <button key={`e${m.id}`} className={`mk-hit${mine ? '' : ' theirs'}`} style={pct(box)}
            title={mine ? 'Remove this markup' : 'Drawn by someone else — you will be asked before it is removed'}
            onClick={() => erase(m)} />
        )
      })}
    </div>
  )
}

/** The rectangle a shape occupies, for hit targets. */
function boundsOf(g: Geometry): { x: number; y: number; w: number; h: number } {
  if ('points' in g) {
    const xs = g.points.map((p) => p[0]), ys = g.points.map((p) => p[1])
    const x = Math.min(...xs), y = Math.min(...ys)
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
  }
  if ('from' in g) {
    const x = Math.min(g.from.x, g.to.x), y = Math.min(g.from.y, g.to.y)
    return { x, y, w: Math.abs(g.to.x - g.from.x), h: Math.abs(g.to.y - g.from.y) }
  }
  return g
}

/** 'move' is the whole shape taken hold of by its body rather than by a corner or an end. */
type Handle = 'from' | 'to' | 'nw' | 'ne' | 'se' | 'sw' | 'move'

const pad = (b: { x: number; y: number; w: number; h: number }) => ({
  x: b.x - 0.004, y: b.y - 0.004, w: b.w + 0.008, h: b.h + 0.008,
})

/**
 * Where a shape can be taken hold of.
 *
 * A line has its two ends; a box and a cloud have their corners. Ink is left alone — a freehand
 * stroke has no handle that means anything, and the way to change one is to rub it out and draw
 * it again.
 */
function handlesOf(g: Geometry): { name: Handle; at: Point }[] {
  if ('from' in g) return [{ name: 'from', at: g.from }, { name: 'to', at: g.to }]
  if ('points' in g) return []
  return [
    { name: 'nw', at: { x: g.x, y: g.y } },
    { name: 'ne', at: { x: g.x + g.w, y: g.y } },
    { name: 'se', at: { x: g.x + g.w, y: g.y + g.h } },
    { name: 'sw', at: { x: g.x, y: g.y + g.h } },
  ]
}

/** The shape after a handle has been dragged to a point. */
function moveHandle(g: Geometry, handle: Handle, to: Point, from: Point): Geometry {
  if (handle === 'move') return shifted(g, to.x - from.x, to.y - from.y)
  if ('from' in g) return handle === 'from' ? { from: to, to: g.to } : { from: g.from, to }
  if ('points' in g) return g
  const x1 = g.x, y1 = g.y, x2 = g.x + g.w, y2 = g.y + g.h
  const [ax, ay] = handle === 'nw' ? [x2, y2] : handle === 'ne' ? [x1, y2] : handle === 'se' ? [x1, y1] : [x2, y1]
  // A note keeps pointing at what it was pointing at while its box is reshaped.
  return { x: Math.min(ax, to.x), y: Math.min(ay, to.y), w: Math.abs(to.x - ax), h: Math.abs(to.y - ay), ...(g.leader ? { leader: g.leader } : {}) }
}

/**
 * A shape slid across the sheet without changing it. Kept on the page: it stops at the edge
 * rather than being dropped where it can never be picked up again.
 */
function shifted(g: Geometry, dx: number, dy: number): Geometry {
  const b = boundsOf(g)
  dx = Math.max(-b.x, Math.min(1 - b.x - b.w, dx))
  dy = Math.max(-b.y, Math.min(1 - b.y - b.h, dy))
  if ('from' in g) return { from: { x: g.from.x + dx, y: g.from.y + dy }, to: { x: g.to.x + dx, y: g.to.y + dy } }
  if ('points' in g) return { points: g.points.map((p) => (p.length === 3 ? [p[0] + dx, p[1] + dy, p[2]] : [p[0] + dx, p[1] + dy]) as InkPoint) }
  // The note moves; what it points at stays where it is.
  return { ...g, x: g.x + dx, y: g.y + dy }
}

/**
 * A pressure stroke, as a handful of paths rather than one.
 *
 * SVG gives a path a single stroke width, so a line that swells and tapers has to be drawn in
 * pieces. Drawing a piece per sample would put a thousand elements on a page, so widths are
 * rounded to a quarter of a pixel and consecutive samples at the same rounded width become one
 * path — a real stroke comes out as a dozen or so. Each piece starts where the last ended, or
 * the joins would show as gaps.
 *
 * Pressure runs the width from just over a third of the set width to a little over half again,
 * which is about what a felt tip does on paper. A stroke whose samples carry no pressure comes
 * back as one run, which is the caller's signal to draw it the plain way.
 */

/** A note's box, with the point its arrow is pointing at when it has one. */
/** A note's box; `leaders` are the points its arrows run to (12/17: several), `leader` the one older notes have. */
type NoteBox = { x: number; y: number; w: number; h: number; leader?: Point; leaders?: Point[] }
const leadersOf = (g: NoteBox): Point[] => [...(g.leaders ?? []), ...(g.leader ? [g.leader] : [])]
/** A note's box with these leaders, the older single `leader` folded in. */
const withLeaders = (g: NoteBox, leaders: Point[]): NoteBox => { const { leader: _old, leaders: _was, ...box } = g; void _old; void _was; return leaders.length ? { ...box, leaders } : box }

/**
 * The line from a note to the thing it is about.
 *
 * It leaves the note at whichever edge faces the tip, so the line never crosses the words, and
 * it carries the same arrowhead an arrow markup does. The head is drawn in page fractions with
 * the aspect divided back out of x, or it would be a flattened arrow on a landscape sheet.
 */
function Leader({ box, tip, aspect, colour, width = 2 }: {
  box: NoteBox
  tip: Point
  aspect: number
  colour: string
  width?: number
}) {
  const cx = box.x + box.w / 2
  // Where the line leaves the box: the point on its edge nearest the tip.
  const from = {
    x: Math.max(box.x, Math.min(box.x + box.w, tip.x)),
    y: Math.max(box.y, Math.min(box.y + box.h, tip.y)),
  }
  if (from.x > box.x && from.x < box.x + box.w && from.y > box.y && from.y < box.y + box.h) {
    // The tip is inside the box; leave from the nearest side rather than from nowhere.
    from.x = tip.x < cx ? box.x : box.x + box.w
  }
  const angle = Math.atan2(tip.y - from.y, (tip.x - from.x) * aspect)
  const head = 0.012
  const wing = (turn: number) => [
    tip.x - (Math.cos(angle + turn) * head) / aspect,
    tip.y - Math.sin(angle + turn) * head,
  ]
  const [ax, ay] = wing(0.4)
  const [bx, by] = wing(-0.4)
  const common = {
    // In screen pixels (non-scaling): it was 0.0018 — a line too thin to see (12/17).
    stroke: colour, strokeWidth: width, fill: 'none',
    vectorEffect: 'non-scaling-stroke' as const,
    strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const,
  }
  return (
    <g>
      <line {...common} x1={from.x} y1={from.y} x2={tip.x} y2={tip.y} />
      <path {...common} d={`M ${ax} ${ay} L ${tip.x} ${tip.y} L ${bx} ${by}`} />
    </g>
  )
}

/** A geometry moved by (dx, dy) and scaled by k about (ax, ay) — several markups moved or scaled together (12/17). */
function transform(g: Geometry, t: { dx: number; dy: number; k: number; ax: number; ay: number }): Geometry {
  const X = (x: number) => t.ax + (x - t.ax) * t.k + t.dx
  const Y = (y: number) => t.ay + (y - t.ay) * t.k + t.dy
  const P = (p: Point) => ({ x: X(p.x), y: Y(p.y) })
  if ('points' in g) return { points: g.points.map((p) => [X(p[0]), Y(p[1]), ...p.slice(2)] as unknown as InkPoint) } as Geometry
  if ('from' in g) return { from: P(g.from), to: P(g.to) }
  return { x: X(g.x), y: Y(g.y), w: g.w * t.k, h: g.h * t.k, ...(g.leader ? { leader: P(g.leader) } : {}), ...(g.leaders ? { leaders: g.leaders.map(P) } : {}) }
}
