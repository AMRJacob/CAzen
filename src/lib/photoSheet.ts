/**
 * The photo table behind a field report: which photograph goes where on which page.
 *
 * Nothing here knows about a PDF or a screen. It is given shapes and hands back boxes, so the
 * dialog's small preview and the printed pages are laid out by the same hand and cannot
 * disagree — and so it can be checked without a browser.
 *
 * Two things are wanted of it. Photographs in a row stand at one height, whatever their
 * shapes, so the rows read as rows; and a page is not left half empty because the next row was
 * a little too tall to join it.
 */

/** A part of a photograph, as fractions of it. */
export interface Crop { x: number; y: number; w: number; h: number }

export interface SheetPhoto {
  id: string
  /** Width over height, after any crop. */
  ratio: number
  /**
   * Where it sits in a cell that trims it, from 0 (its left or top edge showing) to 1 (its right
   * or bottom edge); the middle when not set (Jacob, 12/18: drag the photo to choose what shows).
   */
  focus?: Focus | null
}

/** A trimmed photograph's place in its cell, each from 0 to 1. */
export interface Focus { x: number; y: number }

export interface SheetBox {
  id: string
  /** Its number in the table, from 1. */
  n: number
  page: number
  /** The cell: photograph and caption together, which is what the table rules are drawn round. */
  x: number; y: number; w: number; h: number
  /** The photograph inside the cell. */
  px: number; py: number; pw: number; ph: number
  /** The whole photograph's place, from the photograph box's corner: larger than it where it is trimmed. */
  fx: number; fy: number; fw: number; fh: number
  /** Where the caption starts, and how much room it has. */
  cy: number; ch: number
}

export interface SheetOptions {
  /** The room on a page for the table. */
  width: number
  height: number
  /** About how many photographs to a row. Shapes decide the rest. */
  perRow: number
  /** Space inside a cell, round the photograph. */
  pad: number
  /** Height of one line of caption. */
  line: number
  /** How many lines a photograph's caption takes at a given width. */
  lines: (id: string, width: number) => number
  /** Rows arranged by hand (12/3): which photographs share a row, and how high it stands. */
  rows?: HandRow[] | null
}

/** A row set by hand: its photographs in order, and its photographs' height in points if dragged. */
export interface HandRow { ids: string[]; high?: number }

/** A row as laid out, for the preview to drag: where it is, and how far its height can go. */
export interface SheetRow {
  ids: string[]
  page: number
  /** Top and whole height (photographs and captions) on the page, in points. */
  y: number; total: number
  /** The photographs' height as set, before a page squeezes it, and the scale the page drew it at. */
  high: number; k: number
  /** The most it can be, and the height at which its photographs show whole. */
  most: number; natural: number
}

/** Where a dragged photograph would go: into a row at a place, or into a new row of its own. */
export type Drop = { into: number; at: number } | { before: number }
/** A photograph moved to a place in the rows: out of where it was, in where it is dropped. */
export function placed(rows: HandRow[], id: string, drop: Drop): HandRow[] {
  const gone = '\u0000'
  const marked = rows.map((r) => ({ ...r, ids: r.ids.map((x) => (x === id ? gone : x)) }))
  if ('into' in drop) marked[drop.into]?.ids.splice(drop.at, 0, id)
  else marked.splice(drop.before, 0, { ids: [id] })
  return settled(marked.map((r) => ({ ...r, ids: r.ids.filter((x) => x !== gone) })), rows)
}

/**
 * Rows after a change, with any row whose photographs changed back at the height that shows them
 * whole (Jacob, 12/18: a photograph left alone in a row kept the row's old height and printed as a
 * thin strip). Only a row whose edge was dragged, and that has kept its photographs since, trims.
 * Moving within a row keeps its height: the same photographs fill the same width.
 */
function settled(next: HandRow[], before: HandRow[]): HandRow[] {
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x))
  return next.filter((r) => r.ids.length).map((r) => {
    if (r.high == null || before.some((b) => b.high === r.high && same(b.ids, r.ids))) return r
    const { high: _h, ...rest } = r
    void _h
    return rest
  })
}

/** Most photographs one row takes by hand. */
export const MOST_ACROSS = 6

/** One fewer in a row (Jacob, 12/18: "changing up the number of images in a row"): its last goes to the start of the next row, or a row of its own. */
export function fewerIn(rows: HandRow[], i: number): HandRow[] {
  const r = rows[i]
  if (!r || r.ids.length < 2) return rows
  const last = r.ids[r.ids.length - 1]
  const next = rows.map((x) => ({ ...x, ids: [...x.ids] }))
  next[i].ids.pop()
  if (next[i + 1] && next[i + 1].ids.length < MOST_ACROSS) next[i + 1].ids.unshift(last)
  else next.splice(i + 1, 0, { ids: [last] })
  return settled(next, rows)
}

/** One more in a row: the first of the next row comes up to its end. */
export function moreIn(rows: HandRow[], i: number): HandRow[] {
  const r = rows[i]
  if (!r || !rows[i + 1] || r.ids.length >= MOST_ACROSS) return rows
  const next = rows.map((x) => ({ ...x, ids: [...x.ids] }))
  next[i].ids.push(next[i + 1].ids.shift()!)
  return settled(next, rows)
}

/** No row's photographs are made lower than this, in points. */
export const LOWEST = 36

interface Row { items: SheetPhoto[]; high: number; natural: number }


const wantOf = (o: SheetOptions) => (o.width - o.perRow * 2 * o.pad) / (o.perRow * (4 / 3))
/** The height at which these photographs, side by side, fill the width. */
const fillHeight = (items: SheetPhoto[], o: SheetOptions) =>
  (o.width - items.length * 2 * o.pad) / items.reduce((sum, p) => sum + p.ratio, 0)

/**
 * Photographs into rows.
 *
 * Every row spans the table from margin to margin (Jacob, 12/3), its photographs at one height,
 * so a row's height is set by what is in it and the question is only where each row ends. Every
 * way of ending the rows is weighed, by how far each row lands from the height asked for, and
 * the best whole arrangement is kept — taking rows greedily leaves the awkward one for last,
 * which is how a table ends in one enormous photograph.
 */
function rowsOf(photos: SheetPhoto[], o: SheetOptions): Row[] {
  const want = wantOf(o)
  const most = Math.min(6, o.perRow + 2)
  const n = photos.length
  const heightOf = (from: number, to: number) => fillHeight(photos.slice(from, to), o)
  const best: { cost: number; from: number }[] = [{ cost: 0, from: -1 }]
  for (let end = 1; end <= n; end++) {
    let pick = { cost: Infinity, from: 0 }
    for (let from = Math.max(0, end - most); from < end; from++) {
      const off = Math.log(heightOf(from, end) / want)
      const cost = best[from].cost + off * off
      if (cost < pick.cost) pick = { cost, from }
    }
    best.push(pick)
  }
  const rows: Row[] = []
  for (let end = n; end > 0; end = best[end].from) {
    const from = best[end].from
    const natural = heightOf(from, end)
    rows.unshift({ items: photos.slice(from, end), high: natural, natural })
  }
  return rows
}

/**
 * Rows as arranged by hand, where they have been: each keeps its photographs together, as high as
 * it was dragged to. Photographs not in any — taken since, or put back in — are laid out the
 * usual way after them.
 */
function rowsFrom(photos: SheetPhoto[], o: SheetOptions): Row[] {
  if (!o.rows?.length) return rowsOf(photos, o)
  const byId = new Map(photos.map((p) => [p.id, p]))
  const placed = new Set<string>()
  const out: Row[] = []
  for (const r of o.rows) {
    const items = r.ids.filter((id) => byId.has(id) && !placed.has(id)).map((id) => byId.get(id)!)
    if (!items.length) continue
    items.forEach((p) => placed.add(p.id))
    const natural = fillHeight(items, o)
    out.push({ items, high: Math.min(tallest(o), Math.max(LOWEST, r.high ?? natural)), natural })
  }
  const rest = photos.filter((p) => !placed.has(p.id))
  return rest.length ? [...out, ...rowsOf(rest, o)] : out
}

/** The most a row's photographs can stand: a page, less a line of caption. */
const tallest = (o: SheetOptions) => o.height - o.line - 3 * o.pad

/** The boxes of the whole table, page by page. */
export function layOut(photos: SheetPhoto[], o: SheetOptions): { boxes: SheetBox[]; pages: number; rows: SheetRow[] } {
  if (!photos.length) return { boxes: [], pages: 0, rows: [] }
  const rows = rowsFrom(photos, o)

  /**
   * A row across the width: each cell as wide as its share of the row's shapes, so the cells meet
   * the margins; and how high the row stands with its captions. A row higher or lower than its
   * shapes fill shows each photograph trimmed evenly to its cell.
   */
  const sized = (row: Row, high: number) => {
    const across = o.width - row.items.length * 2 * o.pad
    const sum = row.items.reduce((t, p) => t + p.ratio, 0)
    const cells = row.items.map((p) => ({ p, pw: across * p.ratio / sum, w: across * p.ratio / sum + 2 * o.pad }))
    const cap = Math.max(...cells.map((c) => o.lines(c.p.id, c.pw))) * o.line
    return { cells, high, cap, total: high + cap + 3 * o.pad }
  }

  // Rows into pages, each page taking rows while they fit.
  const pages: Row[][] = [[]]
  const total = (r: Row) => sized(r, r.high).total
  for (const row of rows) {
    const page = pages[pages.length - 1]
    if (!page.length || page.reduce((t, r) => t + total(r), 0) + total(row) <= o.height) page.push(row)
    else pages.push([row])
  }

  const boxes: SheetBox[] = []
  const laid: SheetRow[] = []
  let n = 0
  pages.forEach((page, at) => {
    let y = 0
    for (const r of page) {
      let s = sized(r, r.high)
      // One row taller than the page itself, which only a lone portrait can be: made to fit.
      if (s.total > o.height) s = sized(r, Math.max(LOWEST, o.height - s.cap - 3 * o.pad))
      laid.push({ ids: r.items.map((p) => p.id), page: at, y, total: s.total, high: s.high, k: 1, most: tallest(o), natural: r.natural })
      let x = 0
      for (const c of s.cells) {
        n += 1
        // The photograph covers its cell: as wide or as high as the cell, whichever leaves no gap.
        const fw = Math.max(c.pw, s.high * c.p.ratio), fh = fw / c.p.ratio
        boxes.push({
          id: c.p.id, n, page: at,
          x, y, w: c.w, h: s.total,
          px: x + o.pad, py: y + o.pad, pw: c.pw, ph: s.high,
          fx: (c.pw - fw) * (c.p.focus?.x ?? 0.5), fy: (s.high - fh) * (c.p.focus?.y ?? 0.5), fw, fh,
          cy: y + o.pad + s.high + o.pad, ch: s.cap,
        })
        x += c.w
      }
      y += s.total
    }
  })
  return { boxes, pages: pages.length, rows: laid }
}

/** A crop that is the whole photograph, near enough. */
export const whole = (c: Crop | undefined | null): boolean =>
  !c || (c.x < 0.005 && c.y < 0.005 && c.w > 0.99 && c.h > 0.99)

/** Width over height once cropped. */
export const ratioOf = (width: number, height: number, c?: Crop | null): number =>
  whole(c) ? width / height : (width * c!.w) / (height * c!.h)

/** "01 – EROSION CONTROL AT HAY BALE", the way the firm's reports number their photographs. */
export const captionOf = (n: number, label: string): string =>
  `${String(n).padStart(2, '0')}${label.trim() ? ` – ${label.trim().toUpperCase()}` : ''}`
