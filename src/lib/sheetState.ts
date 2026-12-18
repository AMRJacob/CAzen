import type { Crop, Focus, HandRow } from './photoSheet.ts'

/** One photograph as the dialog holds it: whether it prints, what it is called, what part of it. */
export interface SheetItem {
  path: string; label: string; use: boolean; crop?: Crop | null
  /** Where it sits in a cell that trims it (12/18). */
  focus?: Focus | null
  /** The photo's caption on its page when this was made, to tell one changed here from one changed there. */
  source?: string
  /** Whether the photo was hidden from the report on its page when this was made (12/18). */
  hiddenOnPage?: boolean
}
export interface SheetState {
  on: boolean; perRow: number; items: SheetItem[]
  /** Rows arranged by hand (12/3); none, and the rows are made by shape. */
  rows?: HandRow[] | null
  /** Open observations from earlier visits brought into this report, by id, in order (12/18). */
  carried?: string[]
  /** When it was last changed, to tell the newer of two kept copies. */
  at?: number
  /** The order of the photos on their pages when this was made (12/18): when the pages' order
   *  changes, it is the order again; arranged here, it stays until the pages' order changes. */
  pageOrder?: string[]
}

/** Whether the photos both lists hold come in a different order in one than in the other. */
function reordered(was: string[], now: string[]): boolean {
  const both = new Set(was.filter((x) => now.includes(x)))
  const a = was.filter((x) => both.has(x)), b = now.filter((x) => both.has(x))
  return a.some((x, i) => x !== b[i])
}

/** The dialog's state for a set of photographs, keeping what was decided about each before. */
export function sheetFor(photos: { path: string; label: string; use?: boolean; hidden?: boolean }[], kept: SheetState | null): SheetState {
  const was = new Map((kept?.items ?? []).map((i) => [i.path, i]))
  // A photo's caption on its page is what prints (12/1: captions were not picked up — a caption
  // written after the report was first opened lost to the empty one kept then). One changed here,
  // in this report, stays until the page's own caption changes.
  const fresh = photos.map((p): SheetItem => {
    const k = was.get(p.path)
    const hidden = !!p.hidden
    if (!k) return { path: p.path, label: p.label, use: hidden ? false : p.use ?? true, source: p.label, ...(hidden ? { hiddenOnPage: true } : {}) }
    const changedHere = k.source !== undefined ? k.label !== k.source : !p.label.trim()
    const pageChanged = k.source !== undefined && k.source !== p.label
    // Hidden or shown again on the page: that wins over what the report had; put in or left out
    // in the report itself stays until the page changes it again (the way captions do).
    const flipped = !!k.hiddenOnPage !== hidden
    const { hiddenOnPage: _was, ...rest } = k
    void _was
    return { ...rest, use: flipped ? !hidden : k.use, label: changedHere && !pageChanged ? k.label : p.label, source: p.label, ...(hidden ? { hiddenOnPage: true } : {}) }
  })
  // The photos come in the order of their pages (Jacob, 12/18: "this should be the default").
  // An order arranged here stays, with photographs taken since on the end, until the pages'
  // own order changes; then the pages' order is taken again, and rows arranged by hand with it.
  // A sheet kept before this was recorded follows the pages unless its rows were arranged by hand.
  const pageOrder = photos.map((p) => p.path)
  const follow = !kept ? true : kept.pageOrder ? reordered(kept.pageOrder, pageOrder) : !kept.rows?.length
  if (!follow) {
    const order = new Map((kept?.items ?? []).map((i, n) => [i.path, n]))
    fresh.sort((a, b) => (order.get(a.path) ?? 1e6) - (order.get(b.path) ?? 1e6))
  }
  const rows = !follow && kept?.rows?.length ? kept.rows : null
  return { on: kept?.on ?? false, perRow: kept?.perRow ?? 2, items: fresh, ...(rows ? { rows } : {}), ...(kept?.carried?.length ? { carried: kept.carried } : {}), ...(kept?.at ? { at: kept.at } : {}), pageOrder }
}
