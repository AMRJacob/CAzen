import { rgb, type PDFDocument, type PDFFont, type PDFImage, type PDFPage, type RGB } from 'pdf-lib'
import { safe, wrap } from './templates/render'
import { PAGE_H } from './templates/types'
import type { Picture } from './punchImages'

/**
 * An item as a horizontal ribbon (Jacob, 11/30): its number, room, what it is and its notes on the
 * left, its photographs and the piece of drawing where it is tagged on the right. Drawn the same
 * on a punch list and in a field report's Observations (12/1).
 */
export interface RibbonItem {
  name: string
  room: string | null
  title: string
  detail: string | null
  closed: boolean
  /** Printed top right of the words: CLOSED on a punch list; the status on a field report. */
  status?: string
  trade: string | null
  tags: string[]
  photos: Picture[]
  drawing: Picture | null
}

export const RIBBON = { TEXT_W: 186, GAP: 10, PIC_H: 92, PIC_GAP: 6, PAD: 7, HEAD_H: 24, SPACE: 6, CAP_H: 10 }
const { TEXT_W, GAP, PIC_H, PIC_GAP, PAD, CAP_H } = RIBBON
const lineH = (size: number) => size * 1.28

export interface RibbonFonts { font: PDFFont; bold: PDFFont }
interface Lines { name: string; room: string; title: string[]; detail: string[]; tags: string; status: string }
interface Row { pics: { pic: Picture; w: number; h: number; cap: number; drawing: boolean }[]; h: number }
export interface Measured { h: number; lines: Lines; rows: Row[]; textW: number; picW: number }

/** How wide the picture side of a ribbon is, at a ribbon width. */
export const picWidthOf = (width: number) => width - TEXT_W - GAP

/**
 * Pictures placed across the picture side (12/1): each its own size (arranged), in rows, a row as
 * tall as its tallest. The arrange window places them with this too, so what it shows is the page.
 */
export function placePictures(pics: { width: number; height: number; scale?: number; caption?: string }[], picW: number): { row: number; x: number; y: number; w: number; h: number; cap: number }[] {
  const out: { row: number; x: number; y: number; w: number; h: number; cap: number }[] = []
  let row = 0, used = 0, rowH = 0, y = 0, inRow = 0
  for (const p of pics) {
    let h = PIC_H * Math.min(2.2, Math.max(0.4, p.scale ?? 1))
    let w = h * (p.width / Math.max(1, p.height))
    if (w > picW) { h *= picW / w; w = picW }
    // A caption, when it has one, is a line under it (12/1).
    const cap = p.caption?.trim() ? CAP_H : 0
    if (inRow && used + PIC_GAP + w > picW) { y += rowH + PIC_GAP; row++; used = 0; rowH = 0; inRow = 0 }
    const x = used + (inRow ? PIC_GAP : 0)
    out.push({ row, x, y, w, h, cap }); used = x + w; rowH = Math.max(rowH, h + cap); inRow++
  }
  return out
}

function rowsOf(item: RibbonItem, picW: number): Row[] {
  const all = [...item.photos.map((pic) => ({ pic, drawing: !!pic.drawing })), ...(item.drawing ? [{ pic: item.drawing, drawing: true }] : [])]
  const at = placePictures(all.map((p) => p.pic), picW)
  const rows: Row[] = []
  all.forEach((p, i) => {
    const r = (rows[at[i].row] ??= { pics: [], h: 0 })
    r.pics.push({ ...p, w: at[i].w, h: at[i].h, cap: at[i].cap }); r.h = Math.max(r.h, at[i].h + at[i].cap)
  })
  return rows
}

/** How tall an item's ribbon is at this width; `room` is the most height a page has for one. */
export function measureRibbon(item: RibbonItem, f: RibbonFonts, width: number, room: number): Measured {
  const picW = picWidthOf(width)
  // With nothing to show beside it, an item's words take the whole width of its ribbon.
  const pictured = item.photos.length > 0 || !!item.drawing
  const textW = (pictured ? TEXT_W : width) - 2 * PAD
  const lines: Lines = {
    name: safe(item.name), room: safe((item.room ?? '').toUpperCase()),
    title: wrap(safe(item.title), f.bold, 9.5, textW),
    detail: item.detail ? wrap(safe(item.detail), f.font, 8, textW).slice(0, 14) : [],
    tags: safe([item.trade, ...item.tags].filter(Boolean).join('  ·  ')),
    status: safe(item.status ?? (item.closed ? 'CLOSED' : '')),
  }
  const textH = PAD + lineH(9) + (lines.room ? lineH(7.5) : 0) + lines.title.length * lineH(9.5) + (lines.detail.length ? 3 + lines.detail.length * lineH(8) : 0) + (lines.tags ? 3 + lineH(7) : 0) + PAD
  let rows = rowsOf(item, picW)
  // A ribbon never runs past a page: pictures beyond what one page holds are left off, and said.
  let sum = 0, keep = 0
  for (const r of rows) { if (keep && PAD + sum + r.h + PAD > room) break; sum += (keep ? PIC_GAP : 0) + r.h; keep++ }
  if (rows.length > keep) rows = rows.slice(0, Math.max(1, keep))
  const picH = rows.length ? PAD + rows.reduce((a, r) => a + r.h, 0) + (rows.length - 1) * PIC_GAP + PAD : 0
  return { h: Math.max(textH, picH, 34), lines, rows, textW, picW }
}

export interface RibbonInk { ink: RGB; muted: RGB; rule: RGB; wash: RGB; accent: RGB }
export const ribbonInk = (accent: RGB): RibbonInk => ({ ink: rgb(0.13, 0.14, 0.15), muted: rgb(0.4, 0.42, 0.44), rule: rgb(0.78, 0.77, 0.74), wash: rgb(0.972, 0.967, 0.955), accent })

/** Pictures put into a PDF once each, however many times they are drawn. */
export function imageCache(doc: PDFDocument) {
  // By the picture's bytes: the same photograph with a caption added is still one image.
  const images = new Map<Uint8Array, PDFImage>()
  return async (p: Picture) => { if (!images.has(p.bytes)) images.set(p.bytes, await doc.embedJpg(p.bytes)); return images.get(p.bytes)! }
}

const T = (pg: PDFPage, s: string, x: number, yTop: number, size: number, f: PDFFont, color: RGB) =>
  pg.drawText(s, { x, y: PAGE_H - yTop - size, size, font: f, color })

/** A heading over a run of ribbons: a location on a punch list, OBSERVATIONS on a field report. */
export function drawRibbonHeading(pg: PDFPage, text: string, x: number, yTop: number, width: number, f: RibbonFonts, c: RibbonInk) {
  T(pg, safe(text.toUpperCase()), x, yTop + 7, 9.5, f.bold, c.accent)
  pg.drawLine({ start: { x, y: PAGE_H - yTop - RIBBON.HEAD_H + 4 }, end: { x: x + width, y: PAGE_H - yTop - RIBBON.HEAD_H + 4 }, thickness: 0.5, color: c.rule })
}

export async function drawRibbon(pg: PDFPage, item: RibbonItem, m: Measured, x: number, yTop: number, width: number, f: RibbonFonts, c: RibbonInk, imageOf: (p: Picture) => Promise<PDFImage>) {
  const L = m.lines
  const Y = PAGE_H - yTop - m.h
  pg.drawRectangle({ x, y: Y, width, height: m.h, color: c.wash, borderColor: c.rule, borderWidth: 0.4 })
  pg.drawRectangle({ x, y: Y, width: 2.4, height: m.h, color: item.closed ? c.rule : c.accent })
  let ty = yTop + PAD
  T(pg, L.name, x + PAD, ty, 9, f.bold, c.ink)
  if (L.status) T(pg, L.status, x + PAD + m.textW - f.bold.widthOfTextAtSize(L.status, 7), ty + 1, 7, f.bold, c.muted)
  ty += lineH(9)
  if (L.room) { T(pg, L.room, x + PAD, ty, 7.5, f.bold, c.muted); ty += lineH(7.5) }
  for (const l of L.title) { T(pg, l, x + PAD, ty, 9.5, f.bold, c.ink); ty += lineH(9.5) }
  if (L.detail.length) { ty += 3; for (const l of L.detail) { T(pg, l, x + PAD, ty, 8, f.font, c.ink); ty += lineH(8) } }
  if (L.tags) { ty += 3; T(pg, L.tags, x + PAD, ty, 7, f.font, c.muted) }
  const picX = x + TEXT_W + GAP
  let ry = yTop + PAD
  for (const row of m.rows) {
    let px = picX
    for (const p of row.pics) {
      const img = await imageOf(p.pic)
      pg.drawImage(img, { x: px, y: PAGE_H - ry - p.h, width: p.w, height: p.h })
      pg.drawRectangle({ x: px, y: PAGE_H - ry - p.h, width: p.w, height: p.h, borderColor: p.drawing ? c.ink : c.rule, borderWidth: p.drawing ? 0.6 : 0.4 })
      if (p.cap && p.pic.caption) {
        let t = safe(p.pic.caption.trim())
        while (t.length > 1 && f.font.widthOfTextAtSize(t, 6.5) > p.w) t = t.slice(0, -2) + '…'
        T(pg, t, px, ry + p.h + 2, 6.5, f.font, c.muted)
      }
      px += p.w + PIC_GAP
    }
    ry += row.h + PIC_GAP
  }
  const shown = m.rows.reduce((n, r) => n + r.pics.length, 0)
  const all = item.photos.length + (item.drawing ? 1 : 0)
  if (shown < all) T(pg, `+${all - shown} more not printed`, picX, yTop + m.h - PAD - 7, 7, f.font, c.muted)
}
