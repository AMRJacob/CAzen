import { useEffect, useMemo, useRef, useState } from 'react'
import type { ProjectStore } from '../lib/files'
import { photoUrl } from '../lib/photos'
import { captionOf, layOut, LOWEST, ratioOf, whole, type Crop, type Drop, type HandRow, type SheetRow, placed, fewerIn, moreIn, MOST_ACROSS } from '../lib/photoSheet'
import type { SheetItem, SheetState } from '../lib/photoSheetBytes'
import { SHEET, sheetRoom } from '../lib/templates/photoPages'
import { PAGE_H, PAGE_W } from '../lib/templates/types'

/**
 * The photo table of a field report, before it is one.
 *
 * What is on screen is the pages as they will print, small: the same layout draws both. A
 * photograph is clicked to say what part of it is worth printing, what it is called, and
 * whether it is in the table at all — and the pages rearrange behind it as that is decided.
 */

interface Seen { url: string; width: number; height: number }

/** Screen pixels either side of a row's edge that mean "a new row here". */
const EDGE = 9


export function PhotoSheet({ project, state, onChange }: {
  project: ProjectStore
  state: SheetState
  onChange: (next: SheetState) => void
}) {
  const [seen, setSeen] = useState<Record<string, Seen>>({})
  const [editing, setEditing] = useState<string | null>(null)
  const paths = state.items.map((i) => i.path).join('|')

  // Every photograph is opened once, for its picture and its shape.
  useEffect(() => {
    let gone = false
    const made: string[] = []
    for (const path of paths ? paths.split('|') : []) {
      photoUrl(project, path).then((url) => {
        if (gone) { URL.revokeObjectURL(url); return }
        made.push(url)
        const img = new Image()
        img.onload = () => { if (!gone) setSeen((s) => ({ ...s, [path]: { url, width: img.naturalWidth, height: img.naturalHeight } })) }
        img.src = url
      }).catch(() => { /* a photograph that will not open is left out of the picture */ })
    }
    return () => { gone = true; made.forEach((u) => URL.revokeObjectURL(u)) }
  }, [project, paths])

  const used = state.items.filter((i) => i.use && seen[i.path])
  const left = state.items.filter((i) => !i.use)
  const waiting = state.items.filter((i) => i.use && !seen[i.path]).length

  const { boxes, pages, rows } = useMemo(() => layOut(
    used.map((i) => ({ id: i.path, ratio: ratioOf(seen[i.path].width, seen[i.path].height, i.crop), focus: i.focus })),
    {
      ...sheetRoom(), perRow: state.perRow, rows: state.rows, pad: SHEET.pad, line: SHEET.line,
      // Near enough to the printed wrap for the preview: Helvetica capitals run about 0.6 em.
      lines: (id, width) => {
        const item = used.find((i) => i.path === id)
        return Math.max(1, Math.ceil(captionOf(0, item?.label ?? '').length * SHEET.size * 0.6 / Math.max(1, width)))
      },
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [JSON.stringify(used), seen, state.perRow, JSON.stringify(state.rows ?? null)])

  // The rows as they stand, to be changed by hand: the first change keeps every row as it was drawn.
  const handRows = (): HandRow[] => rows.map((r) => {
    const kept = state.rows?.find((h) => h.ids[0] === r.ids[0])
    return { ids: r.ids, high: kept?.high ?? r.high }
  })
  // The photographs' order follows the rows, so numbering and Earlier/Later agree with them.
  const withRows = (next: HandRow[]): SheetState => {
    const order = new Map(next.flatMap((r) => r.ids).map((id, n) => [id, n]))
    const items = [...state.items].sort((a, b) => (order.get(a.path) ?? 1e6) - (order.get(b.path) ?? 1e6))
    return { ...state, items, rows: next }
  }

  // Dragging a photograph to another place or a row of its own (Jacob, 12/3).
  const pagesEl = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; drop: Drop | null } | null>(null)
  const dragged = useRef(false)
  const dropAt = (x: number, y: number): Drop | null => {
    const pageEls = [...(pagesEl.current?.querySelectorAll<HTMLElement>('.psheet-page') ?? [])]
    const at = pageEls.findIndex((el) => { const r = el.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom })
    if (at < 0) return null
    const box = pageEls[at].getBoundingClientRect(), ppp = box.width / PAGE_W
    const sx = (x - box.left) / ppp - SHEET.margin, sy = (y - box.top) / ppp - top
    const edge = EDGE / ppp
    const on = rows.map((r, i) => ({ r, i })).filter(({ r }) => r.page === at)
    if (!on.length) return null
    for (const { r, i } of on) {
      if (Math.abs(sy - r.y) <= edge) return { before: i }
      if (Math.abs(sy - (r.y + r.total)) <= edge) return { before: i + 1 }
    }
    const last = on[on.length - 1]
    if (sy > last.r.y + last.r.total) return { before: last.i + 1 }
    const hit = on.find(({ r }) => sy >= r.y && sy <= r.y + r.total) ?? on[0]
    const cells = boxes.filter((b) => hit.r.ids.includes(b.id))
    return { into: hit.i, at: cells.filter((b) => b.x + b.w / 2 < sx).length }
  }
  /**
   * A photograph trimmed to its cell slides within it (Jacob, 12/18: "click and drag drags the
   * photo within the crop"): pressed on the picture itself, a drag moves what shows; a click still
   * opens it. Its caption strip still drags it to another place, as does the picture of one that
   * shows whole.
   */
  const trimmed = (b: (typeof boxes)[number]) => b.fw - b.pw > 0.5 || b.fh - b.ph > 0.5
  function startPan(e: React.PointerEvent, b: (typeof boxes)[number]) {
    const page = (e.currentTarget as HTMLElement).closest('.psheet-page')?.getBoundingClientRect()
    if (!page) return
    const ppp = page.width / PAGE_W, x0 = e.clientX, y0 = e.clientY, touch = e.pointerType !== 'mouse'
    const item = state.items.find((i) => i.path === b.id)
    const from = { x: item?.focus?.x ?? 0.5, y: item?.focus?.y ?? 0.5 }
    const ox = b.fw - b.pw, oy = b.fh - b.ph
    let live = false, held = !touch
    dragged.current = false
    const hold = touch ? window.setTimeout(() => { held = true; live = true; dragged.current = true; setPanning(b.id) }, 280) : 0
    const at = (x: number, y: number) => {
      if (!live) {
        if (Math.hypot(x - x0, y - y0) < 4) return
        if (!held) { stop(); return }
        live = true; dragged.current = true; setPanning(b.id)
      }
      // The picture follows the pointer: moved right, more of its left edge shows.
      const fx = ox > 0.5 ? Math.min(1, Math.max(0, from.x - (x - x0) / ppp / ox)) : from.x
      const fy = oy > 0.5 ? Math.min(1, Math.max(0, from.y - (y - y0) / ppp / oy)) : from.y
      onChange({ ...state, items: state.items.map((i) => (i.path === b.id ? { ...i, focus: { x: +fx.toFixed(3), y: +fy.toFixed(3) } } : i)) })
    }
    const pm = (ev: PointerEvent) => at(ev.clientX, ev.clientY)
    const tm = (ev: TouchEvent) => { if (live) { ev.preventDefault(); at(ev.touches[0].clientX, ev.touches[0].clientY) } }
    const stop = () => {
      window.clearTimeout(hold); setPanning(null)
      window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', stop)
      window.removeEventListener('touchmove', tm); window.removeEventListener('touchend', stop)
    }
    window.addEventListener('pointermove', pm); window.addEventListener('pointerup', stop)
    window.addEventListener('touchmove', tm, { passive: false }); window.addEventListener('touchend', stop)
  }
  const [panning, setPanning] = useState<string | null>(null)

  function startDrag(e: React.PointerEvent, id: string) {
    if (e.button !== 0) return
    const b = boxes.find((x) => x.id === id)
    if (b && trimmed(b) && (e.target as HTMLElement).closest('.psheet-photo')) { startPan(e, b); return }
    const x0 = e.clientX, y0 = e.clientY, touch = e.pointerType !== 'mouse'
    let live = false, held = !touch
    dragged.current = false
    // A finger or pencil holds still a moment first, so the page still scrolls under a swipe.
    const hold = touch ? window.setTimeout(() => { held = true; begin(x0, y0) }, 280) : 0
    const begin = (x: number, y: number) => { live = true; dragged.current = true; setDrag({ id, x, y, drop: dropAt(x, y) }) }
    const at = (x: number, y: number) => {
      if (!live) {
        if (Math.hypot(x - x0, y - y0) < 6) return
        if (!held) { stop(); return }
        begin(x, y)
      }
      setDrag({ id, x, y, drop: dropAt(x, y) })
    }
    const pm = (ev: PointerEvent) => at(ev.clientX, ev.clientY)
    const tm = (ev: TouchEvent) => { if (live) { ev.preventDefault(); at(ev.touches[0].clientX, ev.touches[0].clientY) } }
    const end = (ev: PointerEvent | TouchEvent) => {
      const p = 'changedTouches' in ev ? ev.changedTouches[0] : ev
      const drop = live && p ? dropAt(p.clientX, p.clientY) : null
      stop()
      if (!drop) return
      const next = placed(handRows(), id, drop)
      if (JSON.stringify(next.map((r) => r.ids)) !== JSON.stringify(rows.map((r) => r.ids))) onChange(withRows(next))
    }
    const stop = () => {
      window.clearTimeout(hold); setDrag(null)
      window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', end)
      window.removeEventListener('touchmove', tm); window.removeEventListener('touchend', end)
    }
    window.addEventListener('pointermove', pm); window.addEventListener('pointerup', end)
    window.addEventListener('touchmove', tm, { passive: false }); window.addEventListener('touchend', end)
  }

  // A row's height dragged at its lower edge; double-click puts it back (Jacob, 12/3).
  function startRow(e: React.PointerEvent, i: number, row: SheetRow) {
    e.preventDefault(); e.stopPropagation()
    const page = (e.currentTarget as HTMLElement).closest('.psheet-page')?.getBoundingClientRect()
    if (!page) return
    const ppp = page.width / PAGE_W, y0 = e.clientY, base = handRows(), from = row.high
    const pm = (ev: PointerEvent) => {
      const high = Math.round(Math.min(row.most, Math.max(LOWEST, from + (ev.clientY - y0) / ppp / row.k)))
      onChange(withRows(base.map((r, n) => (n === i ? { ...r, high } : r))))
    }
    const up = () => { window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', pm); window.addEventListener('pointerup', up)
  }
  const autoHeight = (i: number) => onChange(withRows(handRows().map((r, n) => (n === i ? { ids: r.ids } : r))))  // back to showing its photographs whole

  const setItem = (path: string, change: Partial<SheetItem>) =>
    onChange({ ...state, items: state.items.map((i) => (i.path === path ? { ...i, ...change } : i)) })
  const move = (path: string, by: number) => {
    if (state.rows?.length) {
      // Arranged by hand: it trades places with its neighbour, and the rows keep their sizes.
      const hand = handRows(), flat = hand.flatMap((r) => r.ids), at = flat.indexOf(path), to = at + by
      if (at < 0 || to < 0 || to >= flat.length) return
      ;[flat[at], flat[to]] = [flat[to], flat[at]]
      let n = 0
      onChange(withRows(hand.map((r) => ({ ...r, ids: r.ids.map(() => flat[n++]) }))))
      return
    }
    const items = [...state.items]
    const at = items.findIndex((i) => i.path === path)
    // Past the ones left out, to the next photograph that is actually in the table.
    let to = at + by
    while (to >= 0 && to < items.length && !items[to].use) to += by
    if (at < 0 || to < 0 || to >= items.length) return
    const [it] = items.splice(at, 1)
    items.splice(to, 0, it)
    onChange({ ...state, items })
  }

  const item = editing ? state.items.find((i) => i.path === editing) : null
  const top = SHEET.margin + SHEET.head
  const pct = (v: number, of: number) => `${(v / of) * 100}%`

  return (
    <section className="psheet card">
      <label className="psheet-on">
        <input type="checkbox" checked={state.on} onChange={(e) => onChange({ ...state, on: e.target.checked })} />
        <span>Attach the photographs as a table <em>{state.items.length} taken</em></span>
      </label>

      {state.on && (
        <>
          <div className="psheet-bar">
            <span className="chips-label">Across a row</span>
            {[1, 2, 3, 4].map((n) => (
              <button key={n} type="button" className={`chip${state.perRow === n ? ' on' : ''}`} aria-pressed={state.perRow === n}
                onClick={() => onChange({ ...state, perRow: n, rows: null })}
                title={state.rows?.length ? 'Lays the rows out again by shape, in place of the rows arranged by hand' : undefined}>{n}</button>
            ))}
            {state.rows?.length ? (
              <button type="button" className="link psheet-auto" onClick={() => onChange({ ...state, rows: null })}>Rows arranged by hand · back to automatic</button>
            ) : null}
            <span className="psheet-count">
              {used.length} {used.length === 1 ? 'photograph' : 'photographs'} on {pages} {pages === 1 ? 'page' : 'pages'}
              {waiting ? ` · opening ${waiting} more` : ''}
            </span>
          </div>
          <p className="muted small">Click a photograph to crop it, caption it, or leave it out. Drag it to another place, or between rows for a row of its own; use − and + beside a row to send its last photo down or bring the next one up; drag a row’s lower edge to make it taller or shorter — its photos trim to keep the row across the page, and dragging a trimmed photo picks what shows. A row whose photos change shows them whole again.</p>

          <div className={`psheet-pages${drag ? ' dragging' : ''}`} ref={pagesEl}>
            {Array.from({ length: pages }, (_, p) => (
              <div key={p} className="psheet-page" style={{ aspectRatio: `${PAGE_W} / ${PAGE_H}` }}>
                <span className="psheet-head" style={{ left: pct(SHEET.margin, PAGE_W), top: pct(SHEET.margin, PAGE_H) }}>SITE PHOTOS</span>
                {boxes.filter((b) => b.page === p).map((b) => {
                  const it = used.find((i) => i.path === b.id)!
                  const c: Crop = whole(it.crop) ? { x: 0, y: 0, w: 1, h: 1 } : it.crop!
                  return (
                    <button key={b.id} type="button" className={`psheet-cell${drag?.id === b.id ? ' lifted' : ''}${trimmed(b) ? ' trimmed' : ''}${panning === b.id ? ' panning' : ''}`}
                      title={trimmed(b) ? 'Click to crop, caption or leave out · drag the picture to choose what shows · drag its caption to move it' : 'Click to crop, caption or leave out · drag to move'}
                      style={{ left: pct(SHEET.margin + b.x, PAGE_W), top: pct(top + b.y, PAGE_H), width: pct(b.w, PAGE_W), height: pct(b.h, PAGE_H) }}
                      onPointerDown={(e) => startDrag(e, b.id)} onDragStart={(e) => e.preventDefault()}
                      onClick={() => { if (dragged.current) { dragged.current = false; return } setEditing(b.id) }}>
                      <span className="psheet-photo" style={{
                        left: pct(b.px - b.x, b.w), top: pct(b.py - b.y, b.h), width: pct(b.pw, b.w), height: pct(b.ph, b.h),
                      }}>
                        <span className="psheet-fit" style={{ left: pct(b.fx, b.pw), top: pct(b.fy, b.ph), width: pct(b.fw, b.pw), height: pct(b.fh, b.ph) }}>
                          <img src={seen[b.id].url} alt="" data-photo={b.id} style={{
                            width: `${100 / c.w}%`, height: `${100 / c.h}%`,
                            left: `${-c.x / c.w * 100}%`, top: `${-c.y / c.h * 100}%`,
                          }} />
                        </span>
                      </span>
                      <span className="psheet-cap" style={{ top: pct(b.cy - b.y, b.h) }}>{captionOf(b.n, it.label)}</span>
                    </button>
                  )
                })}
                {/* How many in a row, by hand (Jacob, 12/18): − sends its last photo down to the next row, + brings the next row's first up. */}
                {rows.map((r, i) => r.page === p && (
                  <span key={`n${i}`} className="psheet-rowcount" style={{ top: pct(top + r.y + r.total / 2, PAGE_H), left: pct(PAGE_W - SHEET.margin, PAGE_W) }}>
                    <button type="button" disabled={r.ids.length < 2} aria-label={`Fewer photos in row ${i + 1}`}
                      title="One fewer in this row: its last photo goes to the start of the next row" onClick={() => onChange(withRows(fewerIn(handRows(), i)))}>−</button>
                    <span aria-label={`${r.ids.length} across`}>{r.ids.length}</span>
                    <button type="button" disabled={!rows[i + 1] || r.ids.length >= MOST_ACROSS} aria-label={`More photos in row ${i + 1}`}
                      title="One more in this row: the next row's first photo comes up" onClick={() => onChange(withRows(moreIn(handRows(), i)))}>+</button>
                  </span>
                ))}
                {rows.map((r, i) => r.page === p && (
                  <span key={`g${i}`} className="psheet-rowgrip" role="separator" aria-orientation="horizontal" aria-label={`Row ${i + 1} height`}
                    title="Drag to make this row taller or shorter (its photos trim to fit) · double-click to show them whole"
                    style={{ top: pct(top + r.y + r.total, PAGE_H), left: pct(SHEET.margin, PAGE_W), width: pct(PAGE_W - 2 * SHEET.margin, PAGE_W) }}
                    onPointerDown={(e) => startRow(e, i, r)} onDoubleClick={() => autoHeight(i)} />
                ))}
                {drag?.drop && rows[('into' in drag.drop ? drag.drop.into : Math.max(0, drag.drop.before - 1))]?.page === p && <DropMark drop={drag.drop} rows={rows} boxes={boxes} page={p} />}
              </div>
            ))}
          </div>
          {drag && seen[drag.id] && <img className="psheet-ghost" src={seen[drag.id].url} alt="" style={{ left: drag.x, top: drag.y }} />}

          {left.length > 0 && (
            <div className="psheet-left">
              <span className="chips-label">Left out</span>
              {left.map((i) => (
                <button key={i.path} type="button" className="psheet-out" title="Put back in the table"
                  onClick={() => setItem(i.path, { use: true })}>
                  {seen[i.path] ? <img src={seen[i.path].url} alt="" data-photo={i.path} /> : null}<span>+</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {item && seen[item.path] && (
        <Cropper key={item.path} seen={seen[item.path]} item={item}
          number={boxes.find((b) => b.id === item.path)?.n ?? 0}
          onChange={(change) => setItem(item.path, change)}
          onMove={(by) => move(item.path, by)}
          onDone={() => setEditing(null)} />
      )}
    </section>
  )
}

/** Where a dragged photograph will land: a bar between photographs, or a line between rows. */
function DropMark({ drop, rows, boxes, page }: { drop: Drop; rows: SheetRow[]; boxes: ReturnType<typeof layOut>['boxes']; page: number }) {
  const top = SHEET.margin + SHEET.head
  const pct = (v: number, of: number) => `${(v / of) * 100}%`
  if ('into' in drop) {
    const r = rows[drop.into]
    const cells = boxes.filter((b) => r.ids.includes(b.id)).sort((a, b) => a.x - b.x)
    const x = drop.at < cells.length ? cells[drop.at].x : cells[cells.length - 1].x + cells[cells.length - 1].w
    return <span className="psheet-drop in" style={{ left: pct(SHEET.margin + x, PAGE_W), top: pct(top + r.y, PAGE_H), height: pct(r.total, PAGE_H) }} />
  }
  const before = rows[drop.before]
  const y = before && before.page === page ? before.y : (rows[drop.before - 1]?.y ?? 0) + (rows[drop.before - 1]?.total ?? 0)
  return <span className="psheet-drop row" style={{ top: pct(top + y, PAGE_H), left: pct(SHEET.margin, PAGE_W), width: pct(PAGE_W - 2 * SHEET.margin, PAGE_W) }} />
}

type Grip = 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w'
/** No smaller than this, as a share of the photograph: past it a slip of the hand loses it. */
const LEAST = 0.08

function Cropper({ seen, item, number, onChange, onMove, onDone }: {
  seen: Seen
  item: SheetItem
  number: number
  onChange: (change: Partial<SheetItem>) => void
  onMove: (by: number) => void
  onDone: () => void
}) {
  const stage = useRef<HTMLDivElement>(null)
  const drag = useRef<{ grip: Grip; x: number; y: number; from: Crop; w: number; h: number } | null>(null)
  const c: Crop = whole(item.crop) ? { x: 0, y: 0, w: 1, h: 1 } : item.crop!

  function down(e: React.PointerEvent, grip: Grip) {
    const box = stage.current?.getBoundingClientRect()
    if (!box) return
    e.preventDefault(); e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { grip, x: e.clientX, y: e.clientY, from: c, w: box.width, h: box.height }
  }
  function moved(e: React.PointerEvent) {
    const d = drag.current
    if (!d) return
    const dx = (e.clientX - d.x) / d.w, dy = (e.clientY - d.y) / d.h
    let { x, y, w, h } = d.from
    const right = x + w, bottom = y + h
    if (d.grip === 'move') {
      x = Math.min(1 - w, Math.max(0, x + dx)); y = Math.min(1 - h, Math.max(0, y + dy))
    } else {
      if (d.grip.includes('w')) { x = Math.min(right - LEAST, Math.max(0, x + dx)); w = right - x }
      if (d.grip.includes('e')) w = Math.min(1 - x, Math.max(LEAST, w + dx))
      if (d.grip.includes('n')) { y = Math.min(bottom - LEAST, Math.max(0, y + dy)); h = bottom - y }
      if (d.grip.includes('s')) h = Math.min(1 - y, Math.max(LEAST, h + dy))
    }
    onChange({ crop: { x, y, w, h } })
  }
  const up = () => { drag.current = null }

  return (
    <div className="pcrop" role="dialog" aria-label="Crop and caption" onClick={onDone}>
      <div className="pcrop-card" onClick={(e) => e.stopPropagation()}>
        <div className="pcrop-stage" ref={stage} style={{ aspectRatio: `${seen.width} / ${seen.height}` }}>
          <img src={seen.url} alt="" draggable={false} />
          <div className="pcrop-box"
            style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%` }}
            onPointerDown={(e) => down(e, 'move')} onPointerMove={moved} onPointerUp={up} onPointerCancel={up}>
            {(['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as Grip[]).map((g) => (
              <span key={g} className={`pcrop-grip g-${g}`}
                onPointerDown={(e) => down(e, g)} onPointerMove={moved} onPointerUp={up} onPointerCancel={up} />
            ))}
          </div>
        </div>
        <label className="pcrop-cap">Caption
          <input value={item.label} placeholder="What this shows" autoFocus
            onChange={(e) => onChange({ label: e.target.value })}
            onKeyDown={(e) => { if (e.key === 'Enter') onDone() }} />
        </label>
        <div className="pcrop-acts">
          <button type="button" onClick={() => onMove(-1)} disabled={number <= 1}>‹ Earlier</button>
          <button type="button" onClick={() => onMove(1)}>Later ›</button>
          <button type="button" onClick={() => onChange({ crop: null })} disabled={whole(item.crop)}>Whole photograph</button>
          <button type="button" onClick={() => { onChange({ use: false }); onDone() }}>Leave out</button>
          <span className="pcrop-gap" />
          <button type="button" className="primary" onClick={onDone}>Done</button>
        </div>
      </div>
    </div>
  )
}
