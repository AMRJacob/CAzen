import { useEffect, useRef, useState } from 'react'
import { photoUrl } from '../lib/photos'
import { DRAWING, orderOf, readLook, writeLook, type RibbonLook } from '../lib/ribbonLook'
import { sheetPainter } from '../lib/punchImages'
import { markOf, type Tag } from '../lib/tags'
import { RIBBON } from '../lib/ribbons'
import type { Observation } from '../lib/observations'
import type { ProjectStore } from '../lib/files'
import type { Crop } from '../lib/photoSheet'

/**
 * An observation's pictures as they print on its ribbon, to arrange (Jacob, 12/1: "drag and resize
 * photos … to make them either more efficient or easy to see … even a crop option"). Drag a picture
 * to change the order, drag its corner to make it bigger or smaller, crop it, or leave it off. Drawn
 * at the size the ribbon has, so what fits here fits on the page. Kept for the observation, on this
 * device; a field report and a punch list both print it so.
 */
const PIC_W = 308 // the picture side of a ribbon, in points
const K = 1.55 // screen pixels to a point here

interface Tile { key: string; url: string; w: number; h: number }

export function ArrangePhotos({ project, o, custom = [], onClose }: { project: ProjectStore; o: Observation; custom?: Tag[]; onClose: () => void }) {
  const [look, setLook] = useState<RibbonLook>(() => readLook(o.id))
  const [tiles, setTiles] = useState<Tile[] | null>(null)
  const [cropping, setCropping] = useState<string | null>(null)
  const change = (next: RibbonLook) => { setLook(next); writeLook(o.id, next) }

  // The pictures: each photo, and the drawing where it is tagged.
  useEffect(() => {
    let gone = false
    const made: string[] = []
    ;(async () => {
      const out: Tile[] = []
      for (const path of o.photos) {
        try {
          const url = await photoUrl(project, path); made.push(url)
          const img = await load(url)
          out.push({ key: path, url, w: img.naturalWidth, h: img.naturalHeight })
        } catch { /* not to hand */ }
      }
      if (o.sheet_id && o.region) {
        const pic = await sheetPainter(project)(o, markOf(o.trade, o.title, custom)).catch(() => null)
        if (pic) { const url = URL.createObjectURL(new Blob([pic.bytes as BlobPart], { type: 'image/jpeg' })); made.push(url); out.push({ key: DRAWING, url, w: pic.width, h: pic.height }) }
      }
      if (!gone) setTiles(out)
    })()
    return () => { gone = true; made.forEach((u) => URL.revokeObjectURL(u)) }
  }, [o.id, o.photos.join(), o.sheet_id]) // eslint-disable-line react-hooks/exhaustive-deps

  const keys = tiles ? orderOf(look, tiles.map((t) => t.key)) : []
  const tileOf = (k: string) => tiles!.find((t) => t.key === k)!
  const hidden = (k: string) => (look.hidden ?? []).includes(k)
  const scaleOf = (k: string) => look.size?.[k] ?? 1
  const ratioOf = (t: Tile) => {
    const c = look.crop?.[t.key]
    return (t.w * (c ? c.w : 1)) / Math.max(1, t.h * (c ? c.h : 1))
  }

  // Dragging a picture to another place, or its corner to resize it.
  const tileEls = useRef<Map<string, HTMLElement>>(new Map())
  const drag = useRef<{ key: string; mode: 'move' | 'size'; y: number; s: number } | null>(null)
  const down = (e: React.PointerEvent, key: string, mode: 'move' | 'size') => {
    e.preventDefault(); e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { key, mode, y: e.clientY, s: scaleOf(key) }
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    if (d.mode === 'size') {
      const s = Math.round(Math.min(2.2, Math.max(0.4, d.s + (e.clientY - d.y) / (RIBBON.PIC_H * K))) * 20) / 20
      if (s !== scaleOf(d.key)) change({ ...look, size: { ...(look.size ?? {}), [d.key]: s } })
      return
    }
    // The picture under the finger is where it goes.
    const over = [...tileEls.current.entries()].find(([k, el]) => {
      if (k === d.key) return false
      const r = el.getBoundingClientRect()
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
    })
    if (!over) return
    const rest = keys.filter((k) => k !== d.key)
    const i = rest.indexOf(over[0])
    const r = over[1].getBoundingClientRect()
    const next = [...rest.slice(0, e.clientX > r.left + r.width / 2 ? i + 1 : i), d.key, ...rest.slice(e.clientX > r.left + r.width / 2 ? i + 1 : i)]
    if (next.join() !== keys.join()) change({ ...look, order: next })
  }
  const up = () => { drag.current = null }

  const crop = cropping && tiles ? tileOf(cropping) : null
  return (
    <div className="take-ask" role="dialog" aria-label="Arrange photos" onClick={onClose}>
      <div className="take-card arr-card" onClick={(e) => e.stopPropagation()}>
        <h3>Arrange photos · {o.title}</h3>
        <p className="muted small">As they print on the ribbon. Drag a photo to move it, drag its corner to make it bigger or smaller, crop it, or leave it off.</p>
        {tiles === null ? <p className="muted">Getting the photos…</p> : !tiles.length ? <p className="muted">This observation has no photos or drawing tag.</p> : (
          <div className="arr-stage" style={{ width: PIC_W * K }}>
            {keys.map((k) => {
              const t = tileOf(k), s = scaleOf(k)
              let h = RIBBON.PIC_H * s * K, w = h * ratioOf(t)
              if (w > PIC_W * K) { h *= (PIC_W * K) / w; w = PIC_W * K }
              const c = look.crop?.[k]
              return (
                <div key={k} ref={(el) => { if (el) tileEls.current.set(k, el); else tileEls.current.delete(k) }}
                  className={`arr-tile${hidden(k) ? ' off' : ''}${k === DRAWING ? ' drawing' : ''}`} style={{ width: w, height: h }}
                  onPointerDown={(e) => down(e, k, 'move')} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
                  <span className="arr-pic">
                    <img src={t.url} alt="" draggable={false} style={c ? { width: `${100 / c.w}%`, height: `${100 / c.h}%`, left: `${-c.x / c.w * 100}%`, top: `${-c.y / c.h * 100}%` } : undefined} />
                  </span>
                  <span className="arr-acts" onPointerDown={(e) => e.stopPropagation()}>
                    <button type="button" onClick={() => setCropping(k)}>Crop</button>
                    <button type="button" onClick={() => change({ ...look, hidden: hidden(k) ? (look.hidden ?? []).filter((x) => x !== k) : [...(look.hidden ?? []), k] })}>{hidden(k) ? 'Show' : 'Hide'}</button>
                  </span>
                  <span className="arr-size" title="Drag to make it bigger or smaller" onPointerDown={(e) => down(e, k, 'size')} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
                </div>
              )
            })}
          </div>
        )}
        <div className="actions">
          <button className="primary" onClick={onClose}>Done</button>
          <button className="link" onClick={() => change({})}>Back to as taken</button>
        </div>
        {crop && (
          <CropBox url={crop.url} w={crop.w} h={crop.h} crop={look.crop?.[crop.key] ?? null}
            onChange={(c) => { const next = { ...(look.crop ?? {}) }; if (c) next[crop.key] = c; else delete next[crop.key]; change({ ...look, crop: next }) }}
            onDone={() => setCropping(null)} />
        )}
      </div>
    </div>
  )
}

type Grip = 'move' | 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
const LEAST = 0.08
function CropBox({ url, w, h, crop, onChange, onDone }: { url: string; w: number; h: number; crop: Crop | null; onChange: (c: Crop | null) => void; onDone: () => void }) {
  const stage = useRef<HTMLDivElement>(null)
  const drag = useRef<{ grip: Grip; x: number; y: number; from: Crop; w: number; h: number } | null>(null)
  const c: Crop = crop ?? { x: 0, y: 0, w: 1, h: 1 }
  const down = (e: React.PointerEvent, grip: Grip) => {
    const box = stage.current?.getBoundingClientRect()
    if (!box) return
    e.preventDefault(); e.stopPropagation()
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    drag.current = { grip, x: e.clientX, y: e.clientY, from: c, w: box.width, h: box.height }
  }
  const moved = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = (e.clientX - d.x) / d.w, dy = (e.clientY - d.y) / d.h
    let { x, y, w: cw, h: ch } = d.from
    const right = x + cw, bottom = y + ch
    if (d.grip === 'move') { x = Math.min(1 - cw, Math.max(0, x + dx)); y = Math.min(1 - ch, Math.max(0, y + dy)) }
    else {
      if (d.grip.includes('w')) { x = Math.min(right - LEAST, Math.max(0, x + dx)); cw = right - x }
      if (d.grip.includes('e')) cw = Math.min(1 - x, Math.max(LEAST, cw + dx))
      if (d.grip.includes('n')) { y = Math.min(bottom - LEAST, Math.max(0, y + dy)); ch = bottom - y }
      if (d.grip.includes('s')) ch = Math.min(1 - y, Math.max(LEAST, ch + dy))
    }
    onChange({ x, y, w: cw, h: ch })
  }
  const up = () => { drag.current = null }
  return (
    <div className="pcrop" role="dialog" aria-label="Crop" onClick={onDone}>
      <div className="pcrop-card" onClick={(e) => e.stopPropagation()}>
        <div className="pcrop-stage" ref={stage} style={{ aspectRatio: `${w} / ${h}` }}>
          <img src={url} alt="" draggable={false} />
          <div className="pcrop-box" style={{ left: `${c.x * 100}%`, top: `${c.y * 100}%`, width: `${c.w * 100}%`, height: `${c.h * 100}%` }}
            onPointerDown={(e) => down(e, 'move')} onPointerMove={moved} onPointerUp={up} onPointerCancel={up}>
            {(['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as Grip[]).map((g) => (
              <span key={g} className={`pcrop-grip g-${g}`} onPointerDown={(e) => down(e, g)} onPointerMove={moved} onPointerUp={up} onPointerCancel={up} />
            ))}
          </div>
        </div>
        <div className="pcrop-acts">
          <button type="button" onClick={() => onChange(null)} disabled={!crop}>Whole photograph</button>
          <span className="pcrop-gap" />
          <button type="button" className="primary" onClick={onDone}>Done</button>
        </div>
      </div>
    </div>
  )
}

function load(url: string) {
  return new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('A photo could not be shown.')); i.src = url })
}
