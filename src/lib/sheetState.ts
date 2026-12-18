import type { Crop, HandRow } from './photoSheet.ts'

/** One photograph as the dialog holds it: whether it prints, what it is called, what part of it. */
export interface SheetItem {
  path: string; label: string; use: boolean; crop?: Crop | null
  /** The photo's caption on its page when this was made, to tell one changed here from one changed there. */
  source?: string
}
export interface SheetState {
  on: boolean; perRow: number; items: SheetItem[]
  /** Rows arranged by hand (12/3); none, and the rows are made by shape. */
  rows?: HandRow[] | null
  /** Open observations from earlier visits brought into this report, by id, in order (12/18). */
  carried?: string[]
  /** When it was last changed, to tell the newer of two kept copies. */
  at?: number
}

/** The dialog's state for a set of photographs, keeping what was decided about each before. */
export function sheetFor(photos: { path: string; label: string; use?: boolean }[], kept: SheetState | null): SheetState {
  const was = new Map((kept?.items ?? []).map((i) => [i.path, i]))
  // A photo's caption on its page is what prints (12/1: captions were not picked up — a caption
  // written after the report was first opened lost to the empty one kept then). One changed here,
  // in this report, stays until the page's own caption changes.
  const fresh = photos.map((p): SheetItem => {
    const k = was.get(p.path)
    if (!k) return { path: p.path, label: p.label, use: p.use ?? true, source: p.label }
    const changedHere = k.source !== undefined ? k.label !== k.source : !p.label.trim()
    const pageChanged = k.source !== undefined && k.source !== p.label
    return { ...k, label: changedHere && !pageChanged ? k.label : p.label, source: p.label }
  })
  // What was put in an order stays in it; photographs taken since go on the end.
  const order = new Map((kept?.items ?? []).map((i, n) => [i.path, n]))
  fresh.sort((a, b) => (order.get(a.path) ?? 1e6) - (order.get(b.path) ?? 1e6))
  return { on: kept?.on ?? false, perRow: kept?.perRow ?? 2, items: fresh, ...(kept?.rows?.length ? { rows: kept.rows } : {}), ...(kept?.carried?.length ? { carried: kept.carried } : {}), ...(kept?.at ? { at: kept.at } : {}) }
}
