import { PDFDocument, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib'
import { renderForm, safe, wrap, hexToRgb } from './templates/render'
import { PAGE_H, PAGE_W, type El, type FieldEl, type Layout } from './templates/types'
import type { Brand } from './brand'
import { drawRibbon, drawRibbonHeading, imageCache, measureRibbon, ribbonInk, RIBBON, type Measured, type RibbonItem } from './ribbons'

/**
 * A punch list on the firm's title block (Jacob, 11/30): the field report's header, then each
 * item as a horizontal ribbon — its number, room, what it is and its notes on the left, its
 * photographs and the piece of drawing where it is tagged on the right — in the order and under
 * the headings the list is sorted by.
 */

export type { RibbonItem } from './ribbons'
/** A row of the punch list's own added to its header (Jacob, 12/1): a client project number, the contractor, who walked it. */
export interface HeaderField { label: string; value: string }

export interface PunchDoc {
  /** The punch list's name, its date as printed, and what it is sorted / narrowed by. */
  title: string
  /** Rows added under DATE and LOCATION, in order; blank ones are left off. */
  fields?: HeaderField[]
  day: string
  summary: string
  groups: { name: string | null; items: RibbonItem[] }[]
}

/**
 * The field report's header, made into a punch list's: its title reads Punch List, and what
 * belongs only to a report — weather, time, participants, the minutes disclaimer, the body —
 * comes out. Where the ribbons start on the first page is under what is left.
 */
export function punchHeader(fr: Layout, valueAt?: number): { first: Layout; later: Layout; top: number; title: { x: number; y: number; w: number }; pageEl: FieldEl | null; cont: { top: number; bottom: number }; margin: number; rows: Rows } {
  const flow = fr.elements.find((e): e is FieldEl => e.type === 'field' && !!e.flow)
  const out: El[] = []
  const gone: { y: number; h: number }[] = []
  let pageEl: FieldEl | null = null
  for (const e of fr.elements) {
    if (e === flow) continue
    if (e.type === 'field' && e.field === 'doc.page') { pageEl = e; continue }
    if (e.type === 'field' && /^(fr\.weather|fr\.time|fr\.location|fr\.participants|fr\.names|mn\.)/.test(e.field)) { gone.push(e); continue }
    if (e.type === 'table') { gone.push(e); continue }
    if (e.type === 'text') {
      if (e.text.length > 120 || /^(weather|time|location|participants)\b/i.test(e.text.trim())) { gone.push(e); continue }
      if (/field report|meeting minutes/i.test(e.text)) { out.push({ ...e, text: 'Punch List' }); continue }
    }
    out.push(e)
  }
  // A rule that only framed something taken out goes with it.
  const kept = out.filter((e) => !(e.type === 'line' && gone.some((g) => Math.abs(e.y - g.y) < 14 || Math.abs(e.y - (g.y + g.h)) < 14)))
  const cont = fr.continuation ?? { top: 128, bottom: 744 }
  // The ribbons line up with the header (Jacob, 12/1): their left edge where the logo and the
  // DATE row start, and the same margin on the right, so both sides match.
  const margin = marginOf(kept, flow?.y ?? PAGE_H * 0.6)

  // The punch list's name goes where the report's DATE row starts, and DATE closes up beneath
  // it where TIME and WEATHER were taken out (Jacob, 12/1) — and LOCATION, which said nothing a
  // punch list needs (12/3). The items start straight after.
  // DATE is its own text on a firm's layout, or the date field's own label on the built-in one.
  const date = kept.find((e) => e.type === 'text' && /^date\b/i.test(e.text.trim()))
    ?? kept.find((e) => e.type === 'field' && e.field === 'fr.date')
  if (date) {
    const end = flow?.y ?? PAGE_H * 0.6
    const region = kept.filter((e) => !e.repeat && e.y >= date.y - 2 && e.y < end)
    const rows = new Map<number, El[]>()
    for (const e of region) { const k = Math.round(e.y / 4); rows.set(k, [...(rows.get(k) ?? []), e]) }
    const moved = new Map<El, El>()
    let y = date.y + TITLE_H + 6
    for (const k of [...rows.keys()].sort((a, b) => a - b)) {
      const row = rows.get(k)!
      const at = Math.min(...row.map((e) => e.y))
      for (const e of row) moved.set(e, { ...e, y: y + (e.y - at) })
      // A field taller than its text (LOCATION allows two lines) keeps its height.
      y += Math.max(...row.map((e) => e.h)) + 4
    }
    // Added rows go on under these, in the same columns and size as DATE.
    const value = row0(kept, date)
    // A label longer than the column (CLIENT PROJECT NO.) moves every value over, DATE's and
    // LOCATION's too, so the values stay in one column.
    if (valueAt && value && valueAt > value.x) {
      for (const [orig, e] of moved) {
        if (e.type !== 'line' && Math.abs(orig.x - value.x) < 3) moved.set(orig, { ...e, x: valueAt, w: Math.max(40, e.w - (valueAt - orig.x)) })
      }
    }
    // On a layout whose rows are fields with their own labels (the built-in one), the labels widen instead.
    if (valueAt && date.type === 'field' && date.labelMode === 'left' && date.label && valueAt > date.x + date.labelWidth + 6) {
      for (const [orig, e] of moved) {
        if (e.type === 'field' && e.labelMode === 'left' && e.label && Math.abs(orig.x - date.x) < 3) moved.set(orig, { ...e, labelWidth: valueAt - e.x - 6, w: Math.max(e.w, valueAt - e.x + 60) })
      }
    }
    const first = kept.map((e) => moved.get(e) ?? e)
    // A label of its own (DATE: as text) sets the style; a field's own label is plain and muted.
    const own = date.type === 'text'
    const rowsAt: Rows = {
      labelX: date.x,
      valueX: own ? (value ? Math.max(value.x, valueAt ?? 0) : Math.max(date.x + 68, valueAt ?? 0))
        : date.type === 'field' && date.labelMode === 'left' && date.label ? Math.max(date.x + date.labelWidth + 6, valueAt ?? 0) : date.x + 68,
      size: 'size' in date ? date.size : 10, y,
      labelBold: own ? date.bold : false, labelMuted: own ? date.color === 'muted' : true,
    }
    return {
      rows: rowsAt,
      first: { ...fr, elements: first },
      later: { ...fr, elements: kept.filter((e) => e.repeat) },
      title: { x: margin, y: date.y, w: PAGE_W - 2 * margin },
      top: y + 4,
      pageEl,
      cont,
      margin,
    }
  }

  // A layout with no DATE row: the name under what is there.
  const header = kept.filter((e) => e.y < (flow?.y ?? 400) && e.y < PAGE_H * 0.6)
  const bottom = Math.max(110, ...header.filter((e) => e.type !== 'line' || e.w > 100).map((e) => e.y + e.h))
  const at = Math.min(flow?.y ?? bottom + 14, bottom + 14)
  return {
    rows: { labelX: margin, valueX: margin + 68, size: 10, y: at + TITLE_H + 6, labelBold: true, labelMuted: false },
    first: { ...fr, elements: kept },
    later: { ...fr, elements: kept.filter((e) => e.repeat) },
    title: { x: margin, y: at, w: PAGE_W - 2 * margin },
    top: at + TITLE_H + 10,
    pageEl,
    cont,
    margin,
  }
}

/** Where added header rows go: the label's column, the value's, their size, and the top of the first. */
export interface Rows { labelX: number; valueX: number; size: number; y: number; labelBold: boolean; labelMuted: boolean }
/** The value beside a row's label: the next thing to its right on the same line. */
function row0(els: El[], label: El): El | null {
  if (label.type === 'field') return null
  const right = els.filter((e) => e !== label && e.type !== 'line' && Math.abs(e.y - label.y) < 4 && e.x > label.x).sort((a, b) => a.x - b.x)
  return right[0] ?? null
}

/** The header's left edge: the leftmost logo, words or field above the body. Rules are left out (they often run wider). */
export function marginOf(els: El[], body: number): number {
  const xs = els.filter((e) => e.type !== 'line' && e.type !== 'table' && e.y < body && e.x > 4).map((e) => e.x)
  const x = xs.length ? Math.min(...xs) : 36
  return Math.round(Math.min(108, Math.max(18, x)))
}

/** The punch list's name in the header. */
const TITLE_H = 16
const HEAD_H = RIBBON.HEAD_H

interface Placed { page: number; y: number; kind: 'heading' | 'item'; text?: string; item?: RibbonItem; h: number; m?: Measured }

/** How wide a punch list's ribbons print with this header (the margin is the header's). */
export const punchRibbonWidth = (fr: Layout) => PAGE_W - 2 * punchHeader(fr).margin

export async function punchPdf(doc: PunchDoc, opts: { layout: Layout; letterhead?: Layout; brand: Brand; values: Record<string, string> }): Promise<Uint8Array> {
  const out = await PDFDocument.create()
  const font = await out.embedFont(StandardFonts.Helvetica)
  const bold = await out.embedFont(StandardFonts.HelveticaBold)
  // The header as laid out; then again with the values moved over if an added label needs the room.
  let head = punchHeader(opts.layout)
  {
    const R0 = head.rows
    const lf = R0.labelBold ? bold : font
    const widest = Math.max(0, ...(doc.fields ?? []).filter((f) => f.value.trim() && f.label.trim())
      .map((f) => lf.widthOfTextAtSize(safe(`${f.label.trim().toUpperCase()}:`), R0.size)))
    const need = Math.ceil(R0.labelX + widest + 8)
    if (need > R0.valueX) head = punchHeader(opts.layout, Math.min(need, R0.labelX + 170))
  }
  const M = head.margin, W = PAGE_W - 2 * M
  const C = ribbonInk(hexToRgb(opts.brand.accent))
  const { ink, muted } = C

  // Where everything goes, before anything is drawn: so the pages can be counted for "Page 1 of N".
  const lineH = (size: number) => size * 1.28
  // The list's own header rows, under DATE; the items start under them.
  const R = head.rows
  const labelFont = R.labelBold ? bold : font
  const added: { label: string[]; ls: number; lines: string[]; y: number }[] = []
  let ry0 = R.y
  for (const f of doc.fields ?? []) {
    // A row with nothing in it stays off the PDF.
    if (!f.value.trim()) continue
    const text = safe(`${f.label.trim().toUpperCase()}${f.label.trim() ? ':' : ''}`)
    // A label wider than the label column wraps within it, a little smaller if need be — never into the value's column.
    const colW = R.valueX - R.labelX - 4
    const ls = R.size
    const label = wrap(text, labelFont, ls, colW).slice(0, 3)
    const lines = wrap(f.value.trim(), font, R.size, PAGE_W - M - R.valueX).slice(0, 12)
    added.push({ label, ls, lines, y: ry0 })
    ry0 += Math.max(lines.length * lineH(R.size), label.length * lineH(ls)) + 6
  }
  const placed: Placed[] = []
  let page = 0
  const top0 = added.length ? Math.max(head.top, ry0 + 4) : head.top, topN = head.cont.top, bottom = head.cont.bottom
  let y = top0
  const room = (h: number) => { if (y + h > bottom && y > (page === 0 ? top0 : topN)) { page++; y = topN } }
  // Each ribbon measured first, so a heading can be kept with the item under it.
  const measure = (item: RibbonItem) => measureRibbon(item, { font, bold }, W, bottom - topN)
  for (const g of doc.groups) {
    const sized = g.items.map((item) => ({ item, m: measure(item) }))
    // A heading never sits alone at the foot of a page (Jacob, 12/1): it goes over with its first item.
    if (g.name) { room(HEAD_H + (sized[0] ? sized[0].m.h + 6 : 0)); placed.push({ page, y, kind: 'heading', text: g.name, h: HEAD_H }); y += HEAD_H }
    for (const s of sized) {
      room(s.m.h + 6)
      placed.push({ page, y, kind: 'item', item: s.item, h: s.m.h, m: s.m })
      y += s.m.h + 6
    }
  }
  const pages = page + 1

  // The header pages, drawn by the forms renderer from the firm's own field report layout.
  const first = await PDFDocument.load(await renderForm({ layout: head.first, letterhead: opts.letterhead ?? null, brand: opts.brand, values: opts.values }))
  const later = pages > 1 ? await PDFDocument.load(await renderForm({ layout: head.later, letterhead: opts.letterhead ?? null, brand: opts.brand, values: opts.values })) : null
  const sheets: PDFPage[] = []
  for (let p = 0; p < pages; p++) {
    const [copy] = await out.copyPages(p === 0 ? first : later!, [0])
    sheets.push(out.addPage(copy))
  }

  const T = (pg: PDFPage, s: string, x: number, yTop: number, size: number, f: PDFFont = font, color = ink) =>
    pg.drawText(s, { x, y: PAGE_H - yTop - size, size, font: f, color })

  // The punch list's name, in the header (Jacob, 12/1). How the list is sorted is not printed.
  const name = safe(doc.title)
  let size = 13
  while (size > 9 && bold.widthOfTextAtSize(name, size) > head.title.w) size -= 0.5
  T(sheets[0], name, head.title.x, head.title.y, size, bold)
  for (const a of added) {
    a.label.forEach((l, k) => T(sheets[0], l, R.labelX, a.y + (R.size - a.ls) + k * lineH(a.ls), a.ls, labelFont, R.labelMuted ? muted : ink))
    a.lines.forEach((l, k) => T(sheets[0], l, R.valueX, a.y + k * lineH(R.size), R.size))
  }

  const imageOf = imageCache(out)
  for (const pl of placed) {
    const pg = sheets[pl.page]
    if (pl.kind === 'heading') drawRibbonHeading(pg, pl.text!, M, pl.y, W, { font, bold }, C)
    else await drawRibbon(pg, pl.item!, pl.m!, M, pl.y, W, { font, bold }, C, imageOf)
  }

  // Page numbers where the field report puts its own.
  if (head.pageEl) {
    const e = head.pageEl
    sheets.forEach((pg, i) => {
      const s = `Page ${i + 1} of ${pages}`
      const w = font.widthOfTextAtSize(s, e.size)
      const x = e.align === 'center' ? e.x + (e.w - w) / 2 : e.align === 'right' ? e.x + e.w - w : e.x
      T(pg, s, x, e.y + Math.max(0, (e.h - e.size) / 2), e.size, font, muted)
    })
  }
  return out.save()
}
