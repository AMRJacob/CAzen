import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from 'pdf-lib'
import type { Brand } from '../brand'
import {
  DEFAULT_CONTINUATION, PAGE_H, PAGE_W,
  type Align, type ChoicesEl, type ColorRole, type El, type FieldEl, type Layout, type TableEl, type TextEl,
} from './types'

interface Fonts {
  sans: PDFFont; sansBold: PDFFont; sansItalic: PDFFont
  serif: PDFFont; serifBold: PDFFont; serifItalic: PDFFont
}

interface Ctx {
  page: PDFPage
  fonts: Fonts
  colors: Record<ColorRole, RGB>
  tint: RGB
  wash: RGB
  logo?: PDFImage
  value: (key: string) => string
}

export interface RenderInput {
  layout: Layout
  letterhead: Layout | null   // shared letterhead; null when editing the letterhead itself
  brand: Brand
  values: Record<string, string>
  /** Blocks after the flowing body, in its column, onto further pages as needed (a field report's Observations). */
  tail?: TailBlock[]
}

/** Something drawn after a form's body: measured first so pages can be counted, then drawn. */
export interface TailBlock {
  /** Kept on the same page as the block after it (a heading with its first item). */
  keepWithNext?: boolean
  measure: (f: { font: PDFFont; bold: PDFFont }, width: number, room: number) => number
  draw: (page: PDFPage, x: number, yTop: number, width: number, f: { font: PDFFont; bold: PDFFont }, doc: PDFDocument) => Promise<void>
}

export const LINE_HEIGHT = 1.3

/** A field's text; combined fields become headed sections. */
export function fieldText(el: FieldEl, get: (k: string) => string): string {
  if (!el.combine?.length) return get(el.field)
  return el.combine
    .filter((c) => get(c.field).trim())
    .map((c) => (c.heading ? `# ${c.heading}\n` : '') + get(c.field))
    .join('\n')
}

export function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.replace('#', ''), 16)
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

/** The standard PDF fonts only cover Latin-1 plus a few typographic marks. */
export function safe(s: string) {
  return s
    .replace(/\t/g, '    ')
    .replace(/[^\x20-\x7E\xA0-\xFF‘’“”–—…•\n]/g, '?')
}

const fontFor = (f: Fonts, serif?: boolean, bold?: boolean, italic?: boolean) =>
  serif
    ? (bold ? f.serifBold : italic ? f.serifItalic : f.serif)
    : (bold ? f.sansBold : italic ? f.sansItalic : f.sans)

/** Word-wrap one paragraph-set of text to a width. */
export function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = []
  for (const para of safe(text).split('\n')) {
    if (!para.trim()) { out.push(''); continue }
    let line = ''
    for (const word of para.split(/ +/)) {
      const test = line ? `${line} ${word}` : word
      if (line && font.widthOfTextAtSize(test, size) > width) {
        out.push(line)
        line = word
      } else line = test
    }
    out.push(line)
  }
  return out
}

// ---------- Rich (outline) text: numbered / bulleted lists with nesting and headings ----------

export interface RichLine { text: string; bold: boolean; italic?: boolean; underline?: boolean; indent: number; marker?: string; markerX?: number }

/* Markers an outline line can start with. Roman numerals come before the single-letter case so
   "ii." and "iv." are read whole rather than leaving a stray letter to be drawn as text. */
const MARKER = /^((?:\d+|[ivxlcIVXLC]{1,6}|[a-zA-Z])[.)]|[-•*])\s+/

export function richLines(text: string, fonts: Fonts, size: number, width: number, serif?: boolean, spaced?: boolean, headings?: 'bold' | 'plain'): RichLine[] {
  const regular = fontFor(fonts, serif, false)
  const bold = fontFor(fonts, serif, true)
  const step = size * 1.9
  const out: RichLine[] = []
  let lastLevel = 0
  for (const raw of safe(text).split('\n')) {
    if (!raw.trim()) { out.push({ text: '', bold: false, indent: 0 }); lastLevel = 0; continue }
    const spaces = raw.match(/^ */)![0].length
    const level = Math.min(5, Math.floor(spaces / 2))
    // A list that is really a set of groups — a PR's sheets under their disciplines — reads
    // better with air where it steps back out. Opt in per field, since minutes don't want it.
    if (spaced && level < lastLevel && out.length && out[out.length - 1].text !== '') {
      out.push({ text: '', bold: false, indent: 0 })
    }
    lastLevel = level
    let body = raw.trim()
    let isBold = false
    let isItalic = false
    let isUnderline = false
    if (headings === 'bold' && level === 0 && body && !/^\*\*.*\*\*$/.test(body) && !body.startsWith('# ')) {
      isBold = true
    }
    if (body.startsWith('# ')) {
      body = body.slice(2)
      isBold = true
      if (out.length && out[out.length - 1].text !== '') out.push({ text: '', bold: false, indent: 0 })
    }

    /**
     * How a line says it is bold, italic or underlined.
     *
     * Around the whole line, or around whatever follows its list marker — "1. **Site**" sets
     * the word bold and leaves the number alone. Read twice for that reason, and the longer
     * wrappers are tried first so "**" is never read as two italics.
     */
    const emphasis = (t: string) => {
      let text = t.trim()
      let bold = false, italic = false, underline = false
      for (let i = 0; i < 3; i++) {
        if (/^\*\*.+\*\*$/.test(text)) { text = text.slice(2, -2); bold = true }
        else if (/^__.+__$/.test(text)) { text = text.slice(2, -2); underline = true }
        else if (/^_.+_$/.test(text)) { text = text.slice(1, -1); underline = true }
        else if (/^\*.+\*$/.test(text)) { text = text.slice(1, -1); italic = true }
        else break
      }
      return { text, bold, italic, underline }
    }

    const whole = emphasis(body)
    body = whole.text
    isBold = isBold || whole.bold
    isItalic = isItalic || whole.italic
    isUnderline = isUnderline || whole.underline

    const lead = body.match(MARKER)
    if (lead) {
      const after = emphasis(body.slice(lead[0].length))
      isBold = isBold || after.bold
      isItalic = isItalic || after.italic
      isUnderline = isUnderline || after.underline
      body = lead[0] + after.text
    }

    const m = body.match(MARKER)
    const font = isBold ? bold : isItalic ? fontFor(fonts, serif, false, true) : regular
    const base = level * step
    let marker: string | undefined
    let textIndent = base
    if (m) {
      marker = m[1].replace('*', '•').replace(/^-$/, '•')
      body = body.slice(m[0].length)
      textIndent = base + Math.max(step, font.widthOfTextAtSize(marker, size) + size * 0.6)
    }
    const lines = wrap(body, font, size, Math.max(40, width - textIndent))
    lines.forEach((t, i) => out.push({
      text: t, bold: isBold, italic: isItalic, underline: isUnderline, indent: textIndent,
      ...(i === 0 && marker ? { marker, markerX: base } : {}),
    }))
  }
  return out
}

// ---------- Drawing primitives ----------

const pdfY = (yTop: number) => PAGE_H - yTop

function alignedX(font: PDFFont, s: string, size: number, x: number, w: number, align: Align) {
  if (align === 'left') return x
  const tw = font.widthOfTextAtSize(s, size)
  return align === 'center' ? x + (w - tw) / 2 : x + w - tw
}

/** Draw wrapped text inside a box (top-left x/y), clipping with "…" if it doesn't fit. */
function drawBlock(c: Ctx, text: string, x: number, y: number, w: number, h: number, size: number, font: PDFFont, color: RGB, align: Align) {
  const lh = size * LINE_HEIGHT
  const max = Math.max(1, Math.floor((h + size * 0.3) / lh))
  let lines = wrap(text, font, size, w)
  if (lines.length > max) {
    lines = lines.slice(0, max)
    let last = lines[max - 1]
    while (last && font.widthOfTextAtSize(last + '…', size) > w) last = last.slice(0, -1)
    lines[max - 1] = last + '…'
  }
  lines.forEach((line, i) => {
    if (!line) return
    c.page.drawText(line, { x: alignedX(font, line, size, x, w, align), y: pdfY(y + size * 0.9 + i * lh), size, font, color })
  })
}

function drawText(c: Ctx, el: TextEl) {
  const font = fontFor(c.fonts, el.serif, el.bold, el.italic)
  const text = el.caps ? el.text.toUpperCase() : el.text
  let size = el.size
  if (el.fit) {
    // Step down until every line fits, to no less than 75% of the set size.
    while (size > el.size * 0.75 && wrap(text, font, size, el.w).length > Math.floor((el.h + size * 0.3) / (size * LINE_HEIGHT))) size -= el.size * 0.03
  }
  drawBlock(c, text, el.x, el.y, el.w, el.h, size, font, c.colors[el.color], el.align)
}

/** How wide blocks after a form's body print (the flowing field's text width), or null with none. */
export function tailWidth(layout: Layout): number | null {
  const flow = layout.elements.find((e): e is FieldEl => e.type === 'field' && !!e.flow)
  return flow ? fieldParts(flow).vw : null
}

function fieldParts(el: FieldEl) {
  const gap = 6
  if (el.labelMode === 'left' && el.label) return { vx: el.x + el.labelWidth + gap, vy: el.y, vw: el.w - el.labelWidth - gap, vh: el.h }
  if (el.labelMode === 'above' && el.label) { const lh = el.size * LINE_HEIGHT; return { vx: el.x, vy: el.y + lh, vw: el.w, vh: el.h - lh } }
  return { vx: el.x, vy: el.y, vw: el.w, vh: el.h }
}

function drawFieldLabel(c: Ctx, el: FieldEl) {
  if (el.labelMode === 'none' || !el.label) return
  const font = fontFor(c.fonts, el.serif, false)
  const w = el.labelMode === 'left' ? el.labelWidth : el.w
  const s = safe(el.label)
  c.page.drawText(s, { x: alignedX(font, s, el.size, el.x, w, el.labelMode === 'left' ? el.labelAlign : 'left'), y: pdfY(el.y + el.size * 0.9), size: el.size, font, color: c.colors.muted })
}

function drawField(c: Ctx, el: FieldEl, flowSlice?: RichLine[]) {
  drawFieldLabel(c, el)
  const { vx, vy, vw, vh } = fieldParts(el)
  const font = fontFor(c.fonts, el.serif, el.bold)
  const color = c.colors[el.color]
  if (flowSlice) return drawRich(c, flowSlice, vx, vy, el)
  const value = fieldText(el, c.value)
  if (!value) return
  if (el.rich) {
    const lines = richLines(pruneOutline(value, el.headings ? 'heading' : 'line'), c.fonts, el.size, vw, el.serif, el.spaced, el.headings)
    const max = Math.floor((vh + el.size * 0.3) / (el.size * LINE_HEIGHT))
    return drawRich(c, lines.slice(0, max), vx, vy, el)
  }
  if (el.field === 'firm.address' && value.includes('\n')) {
    // A title block's street line reads a touch larger than the city line under it (Jacob, 12/3).
    const [first, ...rest] = value.split('\n')
    const big = el.size * 1.15
    drawBlock(c, first, vx, vy, vw, big * LINE_HEIGHT, big, font, color, el.align)
    drawBlock(c, rest.join('\n'), vx, vy + big * LINE_HEIGHT, vw, Math.max(el.size, vh - big * LINE_HEIGHT), el.size, font, color, el.align)
    return
  }
  drawBlock(c, value, vx, vy, vw, vh, el.size, font, color, el.align)
}

function drawRich(c: Ctx, lines: RichLine[], x: number, y: number, el: FieldEl) {
  const lh = el.size * LINE_HEIGHT
  lines.forEach((l, i) => {
    const baseline = pdfY(y + el.size * 0.9 + i * lh)
    const font = fontFor(c.fonts, el.serif, l.bold || el.bold, l.italic)
    const color = c.colors[el.color]
    if (l.marker) c.page.drawText(l.marker, { x: x + (l.markerX ?? 0), y: baseline, size: el.size, font, color })
    if (l.text) {
      c.page.drawText(l.text, { x: x + l.indent, y: baseline, size: el.size, font, color })
      // Underline is drawn rather than set, because the standard fonts have no underlined cut.
      if (l.underline) {
        c.page.drawLine({
          start: { x: x + l.indent, y: baseline - el.size * 0.14 },
          end: { x: x + l.indent + font.widthOfTextAtSize(l.text, el.size), y: baseline - el.size * 0.14 },
          thickness: Math.max(0.4, el.size * 0.05),
          color,
        })
      }
    }
  })
}

function tick(c: Ctx, x: number, yTop: number, s: number, on: boolean) {
  c.page.drawRectangle({ x, y: pdfY(yTop + s), width: s, height: s, borderWidth: 0.8, borderColor: c.colors.ink })
  if (on) c.page.drawRectangle({ x: x + s * 0.2, y: pdfY(yTop + s * 0.8), width: s * 0.6, height: s * 0.6, color: c.colors.accent })
}

/** Height a choices element needs, used by both the PDF and the editor. */
export function choiceRowHeights(el: ChoicesEl, measure: (t: string, size: number, w: number) => number) {
  const s = el.size
  return el.options.map((o) => s * 1.5 + (o.note ? measure(o.note, s * 0.85, el.w - s * 2.2) * s * 0.85 * LINE_HEIGHT + s * 0.4 : 0))
}

function drawChoices(c: Ctx, el: ChoicesEl) {
  const s = el.size
  const chosen = c.value(el.field)
  const regular = c.fonts.sans
  const bold = c.fonts.sansBold
  if (el.direction === 'horizontal') {
    const colW = el.w / Math.max(1, el.options.length)
    el.options.forEach((o, i) => {
      const x = el.x + i * colW
      tick(c, x, el.y, s, o.value === chosen)
      c.page.drawText(safe(o.label), { x: x + s * 1.6, y: pdfY(el.y + s * 0.85), size: s, font: o.value === chosen ? bold : regular, color: c.colors.ink })
    })
    return
  }
  const heights = choiceRowHeights(el, (t, size, w) => wrap(t, regular, size, w).length)
  let y = el.y
  el.options.forEach((o, i) => {
    tick(c, el.x, y, s, o.value === chosen)
    c.page.drawText(safe(o.label), { x: el.x + s * 1.6, y: pdfY(y + s * 0.85), size: s, font: o.value === chosen ? bold : regular, color: c.colors.ink })
    if (o.note) {
      wrap(o.note, regular, s * 0.85, el.w - s * 2.2).forEach((line, j) => {
        c.page.drawText(line, { x: el.x + s * 2.2, y: pdfY(y + s * 1.5 + s * 0.85 * (0.9 + j * LINE_HEIGHT)), size: s * 0.85, font: regular, color: c.colors.muted })
      })
    }
    y += heights[i]
  })
}

export function tableRows(value: string) {
  return value.split('\n').map((r) => r.trim()).filter(Boolean).map((r) => r.split(/\s*[|\t]\s*/))
}

/** Asked of a form's values: shrink a table's type when its words will not fit (Jacob, 12/3). */
export const FIT_TABLES = 'doc.fit_tables'
const PAD = 6

/**
 * A table's columns made to hold what is in them (Jacob, 12/3: names cut off in a field report's
 * participants). The table's width stays; it is shared out by what each column needs — a column
 * with room to spare gives it to one that is short. If that is not enough and `shrink` is asked,
 * the type is made smaller, to no less than three quarters of its size. Returns what is still cut.
 */
export function fitTable(el: TableEl, rows: string[][], measure: (t: string, size: number, bold: boolean) => number, shrink: boolean) {
  const cols = el.columns.length
  const needAt = (size: number) => el.columns.map((col, i) => Math.max(
    el.header ? measure(col.label, size, true) : 0,
    ...rows.map((r) => measure(r[i] ?? '', size, false)), 8) + PAD)
  let size = el.size
  let need = needAt(size)
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
  if (shrink && sum(need) > el.w) {
    size = Math.max(el.size * 0.75, Math.floor(el.size * (el.w / sum(need)) * 10) / 10)
    need = needAt(size)
  }
  let widths: number[]
  if (sum(need) <= el.w) {
    // All fits: the room left over goes as the columns were drawn (their set widths).
    const set = el.columns.map((c) => c.width), setSum = sum(set) || 1, spare = el.w - sum(need)
    widths = need.map((n, i) => n + spare * (set[i] / setSum))
  } else {
    // Not all fits: each column gets what it needs up to an even share; what is left goes to those still short.
    widths = new Array(cols).fill(0)
    let left = el.w, open = need.map((_, i) => i)
    while (open.length) {
      const share = left / open.length
      const fits = open.filter((i) => need[i] <= share)
      if (!fits.length) { open.forEach((i) => { widths[i] = share }); break }
      fits.forEach((i) => { widths[i] = need[i]; left -= need[i] })
      open = open.filter((i) => !fits.includes(i))
    }
  }
  const cut: string[] = []
  rows.forEach((r) => r.forEach((t, i) => { if (i < cols && t && measure(t, size, false) > widths[i] - PAD + 0.01) cut.push(t) }))
  return { widths, size, cut }
}

function drawTable(c: Ctx, el: TableEl) {
  const rowsAll = tableRows(c.value(el.field))
  const measure = (t: string, size: number, bold: boolean) => (bold ? c.fonts.sansBold : c.fonts.sans).widthOfTextAtSize(safe(t), size)
  const { widths, size: s } = fitTable(el, rowsAll, measure, c.value(FIT_TABLES) === 'yes')
  const rh = s * 1.55
  const xs: number[] = []
  widths.reduce((x, w) => { xs.push(x); return x + w }, el.x)
  let y = el.y
  const cell = (t: string, i: number, font: PDFFont, color: RGB) => {
    const w = widths[i] - PAD
    let str = safe(t)
    while (str && font.widthOfTextAtSize(str, s) > w) str = str.slice(0, -1)
    if (str) c.page.drawText(str, { x: xs[i], y: pdfY(y + s * 0.95), size: s, font, color })
  }
  if (el.header) {
    el.columns.forEach((col, i) => cell(col.label, i, c.fonts.sansBold, c.colors.muted))
    y += rh
  }
  for (const row of rowsAll) {
    if (y + rh > el.y + el.h + 1) break
    el.columns.forEach((_, i) => cell(row[i] ?? '', i, c.fonts.sans, c.colors.ink))
    y += rh
  }
}

/**
 * What a form's tables will not show as filled in — words cut short, rows past the table's
 * bottom — said before it is issued (Jacob, 12/3: "I need a warning if this is going to happen").
 */
export async function tableTrouble(layout: Layout, values: Record<string, string>): Promise<{ label: string; cut: string[]; rowsLeft: number; shrinkHelps: boolean }[]> {
  const doc = await PDFDocument.create()
  const sans = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const measure = (t: string, size: number, b: boolean) => (b ? bold : sans).widthOfTextAtSize(safe(t), size)
  const out: { label: string; cut: string[]; rowsLeft: number; shrinkHelps: boolean }[] = []
  for (const el of layout.elements) {
    if (el.type !== 'table') continue
    const rows = tableRows(values[el.field] ?? '')
    if (!rows.length) continue
    const shrink = values[FIT_TABLES] === 'yes'
    const now = fitTable(el, rows, measure, shrink)
    const rowsFit = Math.max(0, Math.floor((el.h + 1) / (now.size * 1.55)) - (el.header ? 1 : 0))
    const rowsLeft = Math.max(0, rows.length - rowsFit)
    if (!now.cut.length && !rowsLeft) continue
    const smaller = shrink ? now : fitTable(el, rows, measure, true)
    out.push({ label: el.field.replace(/^[a-z]+\./, '').replace(/_/g, ' '), cut: now.cut, rowsLeft, shrinkHelps: !shrink && smaller.cut.length < now.cut.length })
  }
  return out
}

function drawEl(c: Ctx, el: El, flowSlice?: RichLine[]) {
  switch (el.type) {
    case 'text': return drawText(c, el)
    case 'field': return drawField(c, el, flowSlice)
    case 'box':
      return c.page.drawRectangle({
        x: el.x, y: pdfY(el.y + el.h), width: el.w, height: el.h,
        ...(el.fill === 'wash' ? { color: c.wash } : el.fill === 'tint' ? { color: c.tint } : {}),
        ...(el.stroke !== 'none' ? { borderColor: c.colors[el.stroke], borderWidth: el.lineWidth } : { borderWidth: 0 }),
      })
    case 'line':
      // Drawn as a filled bar, not a stroke (Jacob, 12/3: the title block's bars printed as hairlines).
      // A viewer showing strokes without their weight (Bluebeam's and Acrobat's "line weights" off)
      // thins every stroke to a hairline; a filled shape keeps its width whatever the viewer.
      return el.w >= el.h
        ? c.page.drawRectangle({ x: el.x, y: pdfY(el.y + el.h / 2) - el.lineWidth / 2, width: el.w, height: el.lineWidth, color: c.colors[el.stroke], borderWidth: 0 })
        : c.page.drawRectangle({ x: el.x + el.w / 2 - el.lineWidth / 2, y: pdfY(el.y + el.h), width: el.lineWidth, height: el.h, color: c.colors[el.stroke], borderWidth: 0 })
    case 'logo': {
      if (!c.logo) return
      const r = Math.min(el.w / c.logo.width, el.h / c.logo.height)
      const w = c.logo.width * r, h = c.logo.height * r
      return c.page.drawImage(c.logo, { x: el.x + (el.w - w) / 2, y: pdfY(el.y + (el.h + h) / 2), width: w, height: h })
    }
    case 'checkbox':
      tick(c, el.x, el.y, el.size, false)
      return c.page.drawText(safe(el.label), { x: el.x + el.size * 1.6, y: pdfY(el.y + el.size * 0.85), size: el.size, font: c.fonts.sans, color: c.colors.ink })
    case 'choices': return drawChoices(c, el)
    case 'table': return drawTable(c, el)
  }
}

/** Render a form (or the letterhead on its own) to a PDF. Long flowing text adds pages. */
/**
 * Where each item of a layout sits once filled in (Jacob, 12/1): an item with others attached under
 * it grows to fit what is in it, and each attached item sits its gap below the bottom of the one it
 * hangs from, all the way down. A flowing body attached under something keeps its bottom where it
 * was, so it starts lower and holds less on the first page. Items attached to nothing are unchanged.
 */
export function settleLayout(els: El[], need: (el: El) => number | null): Map<El, El> {
  const byId = new Map(els.map((e) => [e.id, e]))
  const parents = new Set(els.map((e) => e.below?.id).filter(Boolean) as string[])
  const out = new Map<El, El>()
  const going = new Set<El>()
  const place = (el: El): El => {
    const done = out.get(el)
    if (done) return done
    let next: El = el
    const up = el.below ? byId.get(el.below.id) : undefined
    if (up && !going.has(up) && up !== el) {
      going.add(el)
      const p = place(up)
      going.delete(el)
      const y = p.y + p.h + el.below!.gap
      next = el.type === 'field' && el.flow ? { ...el, y, h: Math.max(el.size * LINE_HEIGHT, el.h - (y - el.y)) } : { ...el, y }
    }
    if (parents.has(el.id) && !(el.type === 'field' && el.flow)) {
      const n = need(next)
      if (n !== null && n > next.h) next = { ...next, h: n }
    }
    out.set(el, next)
    return next
  }
  for (const e of els) place(e)
  return out
}

/** How tall an item needs to be to show all of what is in it, where that can grow. */
function neededHeight(el: El, fonts: Fonts, values: Record<string, string>): number | null {
  if (el.type === 'field' && !el.flow) {
    const { vy, vw } = fieldParts(el)
    const text = fieldText(el, (k) => values[k] ?? '')
    if (!text) return null
    const lines = el.rich
      ? richLines(pruneOutline(text, el.headings ? 'heading' : 'line'), fonts, el.size, vw, el.serif, el.spaced, el.headings).length
      : wrap(text, fontFor(fonts, el.serif, el.bold), el.size, vw).length
    return vy - el.y + lines * el.size * LINE_HEIGHT + el.size * 0.3
  }
  if (el.type === 'table') return (el.header ? 1 : 0) * el.size * 1.55 + tableRows(values[el.field] ?? '').length * el.size * 1.55 + 2
  if (el.type === 'text') {
    const t = el.caps ? el.text.toUpperCase() : el.text
    return wrap(t, fontFor(fonts, el.serif, el.bold, el.italic), el.size, el.w).length * el.size * LINE_HEIGHT + el.size * 0.3
  }
  return null
}

export async function renderForm({ layout: given, letterhead, brand, values, tail }: RenderInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const fonts: Fonts = {
    sans: await doc.embedFont(StandardFonts.Helvetica),
    sansBold: await doc.embedFont(StandardFonts.HelveticaBold),
    sansItalic: await doc.embedFont(StandardFonts.HelveticaOblique),
    serif: await doc.embedFont(StandardFonts.TimesRoman),
    serifBold: await doc.embedFont(StandardFonts.TimesRomanBold),
    serifItalic: await doc.embedFont(StandardFonts.TimesRomanItalic),
  }
  const accent = hexToRgb(brand.accent)
  const colors = { ink: rgb(0.13, 0.14, 0.15), muted: rgb(0.4, 0.42, 0.44), light: rgb(0.8, 0.8, 0.8), accent }
  const tint = rgb(1 - (1 - accent.red) * 0.12, 1 - (1 - accent.green) * 0.12, 1 - (1 - accent.blue) * 0.12)
  const wash = rgb(0.95, 0.94, 0.92)
  const logo = brand.logo ? (brand.logo.type === 'png' ? await doc.embedPng(brand.logo.bytes) : await doc.embedJpg(brand.logo.bytes)) : undefined
  const background = given.useLetterhead && brand.letterhead ? (await doc.embedPdf(brand.letterhead, [0]))[0] : undefined
  // The first page as filled in: items attached under others moved down as those grow.
  const settled = given.elements.some((e) => e.below) ? settleLayout(given.elements, (e) => neededHeight(e, fonts, values)) : null
  const layout: Layout = settled ? { ...given, elements: given.elements.map((e) => settled.get(e) ?? e) } : given
  // Later pages are drawn from the layout as made: their repeating header does not move.
  const origOf = new Map(layout.elements.map((e, i) => [e, given.elements[i]]))

  // Work out how flowing text splits across pages.
  const flow = layout.elements.find((e): e is FieldEl => e.type === 'field' && !!e.flow)
  const cont = layout.continuation ?? DEFAULT_CONTINUATION
  let firstSlice: RichLine[] | undefined
  const laterSlices: RichLine[][] = []
  if (flow) {
    const { vw, vh } = fieldParts(flow)
    const text = fieldText(flow, (k) => values[k] ?? '')
    // A line the document ends on, after its body — "see attachment for photographs" when the
    // field report's photographs go behind it. Added after pruning, which would take a lone
    // top-level line for an empty heading.
    // With blocks after the body (a field report's observations), it goes after them instead (12/1).
    const closing = tail?.length ? '' : (values['doc.closing'] ?? '').trim()
    const end = (t: string) => (closing ? `${t.replace(/\s+$/, '')}\n\n${closing}` : t)
    const all = flow.rich
      ? richLines(end(pruneOutline(text, flow.headings ? 'heading' : 'line')), fonts, flow.size, vw, flow.serif, flow.spaced, flow.headings)
      : wrap(end(text), fontFor(fonts, flow.serif, flow.bold), flow.size, vw).map((t) => ({ text: t, bold: false, indent: 0 }))
    const lh = flow.size * LINE_HEIGHT
    const cap1 = Math.max(1, Math.floor((vh + flow.size * 0.3) / lh))
    const capN = Math.max(1, Math.floor((cont.bottom - cont.top) / lh))
    firstSlice = all.slice(0, cap1)
    for (let i = cap1; i < all.length; i += capN) laterSlices.push(all.slice(i, i + capN))
  }
  // Blocks after the body: where the body ends, then on down, onto pages of their own as needed.
  const placedTail: { page: number; y: number; block: TailBlock }[] = []
  let tailPages = 0
  const closingLast = (values['doc.closing'] ?? '').trim()
  if (flow && tail?.length && closingLast) {
    // The closing line after the observations, in the body's type (Jacob, 12/1).
    const cf = fontFor(fonts, flow.serif, flow.bold), size = flow.size
    const lines = (w: number) => wrap(closingLast, cf, size, w)
    tail = [...tail, {
      measure: (_f, w) => 10 + lines(w).length * size * LINE_HEIGHT,
      draw: async (pg, x, y, w) => {
        lines(w).forEach((l, i) => pg.drawText(safe(l), { x, y: PAGE_H - (y + 10 + i * size * LINE_HEIGHT) - size, size, font: cf, color: colors.ink }))
      },
    }]
  }
  if (flow && tail?.length) {
    const { vy, vw, vh } = fieldParts(flow)
    const lh = flow.size * LINE_HEIGHT
    const f = { font: fonts.sans, bold: fonts.sansBold }
    const flowPages = 1 + laterSlices.length
    const topOf = (p: number) => (p === 0 ? vy : cont.top)
    const bottomOf = (p: number) => (p === 0 ? vy + vh : cont.bottom)
    let page = flowPages - 1
    let y = (page === 0 ? vy + (firstSlice?.length ?? 0) * lh : cont.top + laterSlices[laterSlices.length - 1].length * lh) + 12
    const hs = tail.map((b) => b.measure(f, vw, cont.bottom - cont.top))
    tail.forEach((b, i) => {
      const need = hs[i] + (b.keepWithNext && hs[i + 1] ? hs[i + 1] + 6 : 0)
      if (y + need > bottomOf(page) && y > topOf(page)) { page++; y = topOf(page) }
      placedTail.push({ page, y, block: b })
      y += hs[i] + 6
    })
    tailPages = page + 1 - flowPages
  }
  const pageCount = 1 + laterSlices.length + tailPages

  for (let p = 0; p < pageCount; p++) {
    const page = doc.addPage([PAGE_W, PAGE_H])
    const c: Ctx = {
      page, fonts, colors, tint, wash, logo,
      value: (k) => (k === 'doc.page' ? `Page ${p + 1} of ${pageCount}` : values[k] ?? ''),
    }
    if (background) page.drawPage(background, { x: 0, y: 0, width: PAGE_W, height: PAGE_H })
    if (layout.useLetterhead && letterhead) letterhead.elements.forEach((el) => drawEl(c, el))
    for (const el of layout.elements) {
      if (el === flow) {
        if (p === 0) drawEl(c, el, firstSlice)
        else if (laterSlices[p - 1]) drawRich(c, laterSlices[p - 1], fieldParts(flow).vx, cont.top, flow)
      } else if (p === 0) {
        drawEl(c, el)
      } else if (el.repeat) {
        drawEl(c, origOf.get(el) ?? el)
      }
    }
    if (flow) for (const t of placedTail) if (t.page === p) await t.block.draw(page, fieldParts(flow).vx, t.y, fieldParts(flow).vw, { font: fonts.sans, bold: fonts.sansBold }, doc)
  }
  return doc.save()
}

/** Put a generated cover in front of another PDF (e.g. the contractor's submittal). */
export async function prependTo(cover: Uint8Array, attachment: ArrayBuffer): Promise<Uint8Array> {
  const out = await PDFDocument.load(cover)
  const src = await PDFDocument.load(attachment)
  const pages = await out.copyPages(src, src.getPageIndices())
  pages.forEach((p) => out.addPage(p))
  return out.save()
}

// ---------- Pruning an outline that was started from a template ----------

/* The marker test used for pruning is looser than MARKER: a line left as just "a." with nothing
   after it has no trailing space, and that is exactly the line we are here to find. */
const LONE_MARKER = /^((?:\d+|[ivxlcIVXLC]{1,6}|[a-zA-Z])[.)]|[-•*])\s*/

interface OutlineLine { raw: string; level: number; blank: boolean; structural: boolean; words: string }

/**
 * An outline as it should print, with the scaffolding taken out.
 *
 * A form that starts from a heading outline is half placeholder until it is filled in: headings
 * nobody wrote under, and the empty "a." left ready to type into. None of that belongs in a
 * document that goes to a contractor, and deleting it by hand before issuing is exactly the kind
 * of tidying the outline was meant to save. So a line with a marker and no words goes, and a
 * heading with nothing left beneath it goes after it — innermost first, so a heading whose only
 * child was a placeholder goes too.
 *
 * `tops` says whether a top-level line is a heading for this field (a PR's disciplines) or just
 * a line (a paragraph in an ASI). Blank lines someone typed between paragraphs are kept, but
 * never count as something written under a heading.
 */
export function pruneOutline(text: string, tops: 'heading' | 'line' = 'line'): string {
  const lines: OutlineLine[] = text.split('\n').map((raw) => {
    const level = Math.min(5, Math.floor((raw.match(/^ */)![0].length) / 2))
    const body = raw.trim()
    const naked = body.replace(/^\*\*(.*)\*\*$/, '$1').replace(/^# /, '').trim()
    const words = naked.replace(LONE_MARKER, '').trim()
    const structural =
      /^\*\*.*\*\*$/.test(body) || body.startsWith('# ') || words.endsWith(':') ||
      (tops === 'heading' && level === 0 && !!words)
    return { raw, level, blank: !body, structural, words }
  })

  // A line earns its place by having words of its own.
  const keep = lines.map((l) => l.blank || l.words.length > 0)

  // Deepest first, so a heading is judged once its children have been.
  for (let level = 5; level >= 0; level--) {
    lines.forEach((l, i) => {
      if (!keep[i] || l.blank || !l.structural || l.level !== level) return
      let hasChild = false
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[j].blank) continue          // a gap is not content
        if (lines[j].level <= l.level) break  // out of this heading's reach
        if (keep[j]) { hasChild = true; break }
      }
      if (!hasChild) keep[i] = false
    })
  }

  // Tidy the gaps the pruning opened: no leading, trailing or doubled blank lines.
  const out: string[] = []
  for (let i = 0; i < lines.length; i++) {
    if (!keep[i]) continue
    if (lines[i].blank && (!out.length || !out[out.length - 1].trim())) continue
    out.push(lines[i].raw)
  }
  while (out.length && !out[out.length - 1].trim()) out.pop()
  return out.join('\n')
}
