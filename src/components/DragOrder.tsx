import { useRef, useState } from 'react'

/**
 * Things put in a different order by dragging (Jacob, 12/14: "click and drag photos into a
 * different order in the documentation photos").
 *
 * A mouse drags as soon as it moves; a finger or pencil holds still a moment first, so a swipe
 * over the photographs still scrolls the page. While dragging, a bar shows where it will go, and a
 * small copy follows the pointer. The click that ends a drag doesn't open what was dragged.
 *
 * Each item's element carries `data-order={id}`; the items are found by that under the pointer.
 *
 * Several can be chosen first (Jacob, 12/18) — Shift-click for a run, Ctrl/⌘-click for one more —
 * and dragging any chosen one moves them all, in their order, to where it is let go.
 */
export function placedAt<T>(list: T[], item: T, before: number): T[] {
  const from = list.indexOf(item)
  if (from < 0) return list
  const rest = list.filter((x) => x !== item)
  const at = before > from ? before - 1 : before
  return [...rest.slice(0, at), item, ...rest.slice(at)]
}

/** Several moved together: kept in their own order, put in at one place. `before` is a place in the list as it was. */
export function placedAllAt<T>(list: T[], items: T[], before: number): T[] {
  const set = new Set(items)
  const moving = list.filter((x) => set.has(x))
  if (!moving.length) return list
  const rest = list.filter((x) => !set.has(x))
  const at = before - list.slice(0, before).filter((x) => set.has(x)).length
  return [...rest.slice(0, at), ...moving, ...rest.slice(at)]
}

/** `count`: how many are being moved (several when a chosen one is dragged). */
export interface DragState { id: string; x: number; y: number; before: number | null; img: string | null; count: number }

export function useDragOrder(ids: string[], onOrder: (next: string[]) => void) {
  const [drag, setDrag] = useState<DragState | null>(null)
  const moved = useRef(false)
  const host = useRef<HTMLDivElement | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const last = useRef<string | null>(null)
  /** For the item's onClick: true when the click chose (Shift, Ctrl or ⌘ held) rather than opened. */
  function pick(e: React.MouseEvent, id: string): boolean {
    if (!(e.shiftKey || e.ctrlKey || e.metaKey)) return false
    setPicked((cur) => {
      const n = new Set(cur)
      const from = last.current ? ids.indexOf(last.current) : -1, to = ids.indexOf(id)
      // A chosen one clicked again, Shift held or not, is let go (Jacob, 12/18).
      if (n.has(id)) n.delete(id)
      else if (e.shiftKey && from >= 0 && to >= 0) for (let k = Math.min(from, to); k <= Math.max(from, to); k++) n.add(ids[k])
      else n.add(id)
      return n
    })
    last.current = id
    return true
  }
  const clear = () => { setPicked(new Set()); last.current = null }
  // Only what is still in the list counts (a photo removed since stays unchosen).
  const chosen = ids.filter((x) => picked.has(x))

  /** The place among the items nearest the pointer: before the one it is over, or after it on its right half. */
  const beforeAt = (x: number, y: number): number | null => {
    const els = [...(host.current?.querySelectorAll<HTMLElement>('[data-order]') ?? [])]
    let best: { i: number; d: number; r: DOMRect } | null = null
    els.forEach((el, i) => {
      const r = el.getBoundingClientRect()
      const d = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))
      if (!best || d < best.d) best = { i, d, r }
    })
    if (!best) return null
    const b = best as { i: number; d: number; r: DOMRect }
    // The empty space after the last one — the rest of its row, or the blank rows under it — is
    // the end (Jacob, 12/18), anywhere inside the gallery.
    const lastR = els[els.length - 1].getBoundingClientRect()
    const box = host.current!.getBoundingClientRect()
    const inside = x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
    if (inside && (y > lastR.bottom || (y >= lastR.top && x > lastR.right))) return els.length
    if (b.d > 60 && !inside) return null
    return x > b.r.left + b.r.width / 2 ? b.i + 1 : b.i
  }

  function start(e: React.PointerEvent, id: string) {
    if (e.button !== 0) return
    const x0 = e.clientX, y0 = e.clientY, touch = e.pointerType !== 'mouse'
    const img = (e.currentTarget as HTMLElement).querySelector('img')?.getAttribute('src') ?? null
    let live = false, held = !touch
    moved.current = false
    // A chosen one dragged takes the others chosen with it.
    const group = picked.has(id) && chosen.length > 1 ? chosen : [id]
    const count = group.length
    const hold = touch ? window.setTimeout(() => { held = true; begin(x0, y0) }, 300) : 0
    function begin(x: number, y: number) { live = true; moved.current = true; setDrag({ id, x, y, before: beforeAt(x, y), img, count }) }
    const at = (x: number, y: number) => {
      if (!live) {
        if (Math.hypot(x - x0, y - y0) < 6) return
        if (!held) { stop(); return }
        begin(x, y)
      }
      setDrag({ id, x, y, before: beforeAt(x, y), img, count })
    }
    const pm = (ev: PointerEvent) => at(ev.clientX, ev.clientY)
    const tm = (ev: TouchEvent) => { if (live) { ev.preventDefault(); at(ev.touches[0].clientX, ev.touches[0].clientY) } }
    const end = (ev: PointerEvent | TouchEvent) => {
      const p = 'changedTouches' in ev ? ev.changedTouches[0] : ev
      const before = live && p ? beforeAt(p.clientX, p.clientY) : null
      stop()
      if (before == null) return
      const next = count > 1 ? placedAllAt(ids, group, before) : placedAt(ids, id, before)
      if (next.join('\n') !== ids.join('\n')) onOrder(next)
    }
    const stop = () => {
      window.clearTimeout(hold); setDrag(null)
      window.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', end)
      window.removeEventListener('touchmove', tm); window.removeEventListener('touchend', end)
    }
    window.addEventListener('pointermove', pm); window.addEventListener('pointerup', end)
    window.addEventListener('touchmove', tm, { passive: false }); window.addEventListener('touchend', end)
  }

  /** For the item's onClick: true when this click only ended a drag. */
  const wasDrag = () => { if (moved.current) { moved.current = false; return true } return false }

  /** Where the bar goes: beside the item it stands before, or after the last. */
  function bar(): { left: number; top: number; height: number } | null {
    if (!drag || drag.before == null || !host.current) return null
    const els = [...host.current.querySelectorAll<HTMLElement>('[data-order]')]
    const box = host.current.getBoundingClientRect()
    const el = els[Math.min(drag.before, els.length - 1)]
    if (!el) return null
    const r = el.getBoundingClientRect()
    const left = drag.before >= els.length ? r.right + 3 : r.left - 4
    return { left: left - box.left, top: r.top - box.top, height: r.height }
  }

  return { drag, host, start, wasDrag, bar, picked: chosen, isPicked: (id: string) => picked.has(id), pick, clear }
}
