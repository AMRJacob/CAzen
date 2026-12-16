/**
 * The Arkansas DBA "Construction Contract — Periodic Pay Estimate" (the state's form, used on State
 * Parks work in place of the AIA G702/G703).
 *
 * The form is not a G703: it has no line numbers and no "stored" or "balance" columns, it gives
 * each line's earnings as "completed at last pay estimate" and "completed since last pay estimate",
 * lists change orders in a schedule of their own with only what is complete to date, and closes
 * with an eleven-line summary instead of a cover sheet. It is read here by what it prints, and
 * handed on in the shape everything else works from:
 *
 *   schedule of values line → a line numbered by its place: scheduled value = total cost,
 *                             from previous = earned at last estimate, this period = earned since
 *   change order            → a line "CO n": scheduled value = net change, completed = amount to
 *                             date. What of that is this period's is not on the form: it is the
 *                             amount to date less the amount on the estimate before (`toDate`).
 *   total for material stored → one line, "Materials stored", in the stored column
 *   the summary             → the cover figures (original, change orders, adjusted amount, earned
 *                             and stored, retainage, due to date, previous payments, payable)
 *
 * Most of these arrive as scans. A figure the page's reading missed is asked for again by its box
 * (`holes`), read on its own, and handed back in `filled`.
 */
import { figure, isoOf, linesOf, type Box, type G702Key, type G702Read, type FigureAt, type PlacedWord, type TableRead, type TableRow, type CertAt } from './payTable.ts'

const r2 = (n: number) => Math.round(n * 100) / 100
const squash = (t: string) => t.toUpperCase().replace(/[^A-Z0-9%#]/g, '')
const DASH = /^[-–—_~.]{1,3}$/
const isMoneyText = (t: string) => /\d/.test(t) && /[.,]\d\d\)?$/.test(t.replace(/[\]|}f'/\\]+$/, '')) && !!figure(t) && !figure(t)!.pct
const isPct = (t: string) => /^[\dOoIl]{1,3}\s?%$/.test(t.trim())

/** Whether the pages are this form: its title and the two "last pay estimate" column heads. */
export function isDba(pages: PlacedWord[][]): boolean {
  const text = squash(pages.slice(0, 2).flat().map((w) => w.text).join(''))
  return /PAYESTIMATE/.test(text) && /SCHEDULEOFVALUES/.test(text) && /LASTPAYESTIMATE/.test(text)
}

/** A figure the page's reading did not give: where it stands (fractions of its page), to be read again on its own. */
export interface DbaHole { key: string; page: number; box: Box }

interface Cell { n: number | null; at?: Box; key: string; page: number; box?: Box }
interface Band { l: number; r: number; edge: number }

/**
 * The form read from its words. `filled` gives the text of figures read again on their own, by
 * hole key. Null if the pages are not this form or its schedule cannot be made out.
 */
export function readDba(pages: PlacedWord[][], sizes: ({ w: number; h: number } | null)[], filled: Record<string, string> = {}): { table: TableRead; holes: DbaHole[]; recheck: DbaHole[] } | null {
  if (!isDba(pages)) return null
  const holes: DbaHole[] = []
  /** Cells taken as the form's dash for zero on a reading that was not plainly a dash. */
  const weak = new Set<string>()
  /** Where each cell stands, for reading a column a second time when it misses its total. */
  const boxes = new Map<string, { page: number; box: Box }>()
  /** Cells to read a second time, each on its own: a column that does not come to its printed total has a misread figure in it. */
  const recheck: DbaHole[] = []
  const parse = (raw: string): number | null => {
    const t = (raw.includes('$') ? raw.slice(raw.lastIndexOf('$') + 1) : raw).replace(/\s+/g, '')
    const piece = t.match(/\(?[\dOo]{1,3}(?:[.,][\dOo]{3})*[.,][\dOo]{2}\)?/)
    const f = piece ? figure(piece[0]) : null
    return f && !f.pct ? f.n : null
  }
  const frac = (b: { x: number; y: number; w: number; h: number }, pi: number): Box | undefined => {
    const s = sizes[pi]
    if (!s) return undefined
    const f = (n: number) => Math.round(n * 1e4) / 1e4
    return { x: f(b.x / s.w), y: f(b.y / s.h), w: f(b.w / s.w), h: f(b.h / s.h) }
  }
  /**
   * The figure in a column on a line. A column is the band from its dollar sign to the next
   * column's: the money word in it, a dash for the form's zero, or — read again — what was handed back.
   */
  const cellIn = (key: string, pi: number, words: PlacedWord[], col: Band | undefined, lineY: number, h: number): Cell => {
    const base = { key, page: pi + 1 }
    if (!col) return { ...base, n: null }
    const mid = (w: PlacedWord) => w.x + w.w / 2
    const inBand = (w: PlacedWord) => mid(w) > col.l && mid(w) < col.r
    const box = frac({ x: col.l + h * 0.6, y: lineY - h * 0.85, w: Math.max(h * 3, col.edge - col.l + h * 0.1), h: h * 1.7 }, pi)
    if (box) boxes.set(key, { page: pi + 1, box })
    const hit = words.filter((w) => isMoneyText(w.text) && inBand(w)).sort((x, y) => (y.x + y.w) - (x.x + x.w))[0]
    if (hit) return { ...base, n: figure(hit.text)!.n, at: frac(hit, pi), box }
    if (filled[key] != null) {
      // What stands after the dollar sign (the reader may see a rule or a speck before it); nothing, or a dash, is the form's zero.
      const raw = filled[key].trim()
      const t = (raw.includes('$') ? raw.slice(raw.lastIndexOf('$') + 1) : raw.replace(/^[sS§>|\]\[]\s*/, '')).replace(/[|\][]+$/, '').replace(/\s+/g, '')
      const piece = t.match(/\(?[\dOo]{1,3}(?:[.,][\dOo]{3})*[.,][\dOo]{2}\)?/)
      const f = piece ? figure(piece[0]) : null
      if (f && !f.pct) return { ...base, n: f.n, at: box, box }
      // Every amount on the form is printed with its cents. A mark or two with none is the dash the
      // form prints for zero, as a reader sees a dash on its own ("=", "~", "«"): taken as zero, and
      // noted as taken (`weak`) so the column's printed total can say otherwise.
      if (t.length <= 3) { weak.add(key); return { ...base, n: 0, box } }
      return { ...base, n: null, box }
    }
    // A dash in the column is the form's zero.
    const dash = words.find((w) => DASH.test(w.text.trim()) && inBand(w) && w.x > col.l + h)
    if (dash) return { ...base, n: 0, box }
    if (box) holes.push({ key, page: pi + 1, box })
    return { ...base, n: null, box }
  }
  /** The columns of a schedule, from where its dollar signs stand: each from its sign to the next one's, ending where its figures end. */
  const bands = (ls: { words: PlacedWord[] }[], want: number, h: number, pageW: number): Band[] | null => {
    const signs = ls.flatMap((l) => l.words.filter((w) => /^\$/.test(w.text.trim())))
    const groups: { x: number; n: number }[] = []
    for (const w of [...signs].sort((a, b) => a.x - b.x)) {
      const last = groups[groups.length - 1]
      if (last && w.x - last.x < h * 2.5) { last.x = (last.x * last.n + w.x) / (last.n + 1); last.n++ } else groups.push({ x: w.x, n: 1 })
    }
    const top = groups.sort((a, b) => b.n - a.n).slice(0, want).sort((a, b) => a.x - b.x)
    if (top.length < want || top[top.length - 1].n < 2) return null
    const money = ls.flatMap((l) => l.words.filter((w) => isMoneyText(w.text)))
    return top.map((g, i) => {
      const l = g.x - h * 0.8, r = i + 1 < top.length ? top[i + 1].x - h * 0.8 : pageW
      const ends = money.filter((w) => w.x + w.w / 2 > l && w.x + w.w / 2 < r).map((w) => w.x + w.w).sort((a, b) => a - b)
      // Where the column's figures end: most of them at one edge. With none read, a guess from the column's width.
      const edge = ends.length ? ends[Math.floor(ends.length * 0.7)] : Math.min(r - h * 3.5, l + (r - l) * 0.72)
      return { l, r, edge }
    })
  }

  const rows: TableRow[] = []
  const g702: G702Read = {}
  const g702At: Partial<Record<G702Key, FigureAt>> = {}
  let application: string | undefined, dated: string | undefined
  let baseTotal: { C: Cell; D: Cell; E: Cell } | null = null, toDate: Cell | null = null
  let coTotal: { C: Cell; G: Cell } | null = null
  let stored: Cell | null = null
  let certAt: CertAt | undefined
  let tablePages = 0
  const summary: Partial<Record<string, Cell>> = {}
  let retRate: number | undefined

  type Mode = 'head' | 'sov' | 'after' | 'co' | 'rest'
  let mode: Mode = 'head'
  let cols: { C?: Band; D?: Band; E?: Band } = {}
  let coCols: { C?: Band; G?: Band } = {}
  let sumCol: Band | undefined
  let n = 0
  let sumPrev = -9, sumPrevPage = -1
  /** Beside "total amount payable this estimate": where an amount certified is written (the form has no line for one). */
  let payableSpot: { page: number; x: number; y: number; h: number } | undefined
  /** The percents printed beside a line's two amounts, for telling a misread amount. */
  const pctOn = new Map<TableRow, { D?: number; E?: number }>()

  pages.forEach((all, pi) => {
    const words = all.filter((w) => w.text.trim())
    if (!words.length) return
    const lines = linesOf(words)
    const h = lines[0]?.h || 10
    const text = (l: { words: PlacedWord[] }) => l.words.map((w) => w.text).join(' ')
    const money = (l: { words: PlacedWord[] }) => l.words.filter((w) => isMoneyText(w.text))

    // The columns on this page, from where its dollar signs stand.
    const pageW = sizes[pi]?.w ?? Math.max(...words.map((w) => w.x + w.w))
    const sovAt = lines.findIndex((l) => /SCHEDULEOFVALUES/.test(squash(text(l))))
    const doneAt = lines.findIndex((l, i) => i > sovAt && /TOTALCOMPLETION/.test(squash(text(l))))
    // The schedule's own totals row: by its word, or — a scan often loses the word in the hatching
    // beside it — the row one row's height above "TOTAL COMPLETION TO DATE". Where the reading has
    // no such row at all, its place is still known, and its figures are asked for there.
    const rowish = lines.filter((l, i) => i > sovAt && (doneAt < 0 || i < doneAt) && l.words.some((w) => /^\$/.test(w.text.trim()) || isMoneyText(w.text)))
    const gaps = rowish.slice(1).map((l, i) => l.y - rowish[i].y).filter((d) => d > h * 0.6).sort((x, y) => x - y)
    const pitch = gaps.length ? gaps[Math.floor(gaps.length / 2)] : h * 1.6
    let sovEnd = lines.findIndex((l, i) => i > sovAt && (doneAt < 0 || i < doneAt) && /TOTALS/.test(squash(text(l))) && money(l).length >= 1)
    if (sovEnd < 0 && doneAt > sovAt) sovEnd = lines.findIndex((l, i) => i > sovAt && i < doneAt && Math.abs(l.y - (lines[doneAt].y - pitch)) < pitch * 0.4 && money(l).length >= 1)
    /** No totals row was read: where it stands. */
    const ghostY = sovAt >= 0 && sovEnd < 0 && doneAt > sovAt ? lines[doneAt].y - pitch : null
    if (ghostY != null) sovEnd = doneAt
    if (sovAt >= 0 && sovEnd > sovAt) {
      const found = bands(lines.slice(sovAt + 1, sovEnd + 1), 3, h, pageW)
      if (found) cols = { C: found[0], D: found[1], E: found[2] }
    }
    const coAt = lines.findIndex((l) => /CONTRACTCHANGEORDERS?$|SCHEDULEOFCONTRACTCHANGE/.test(squash(text(l))))
    const coEnd = lines.findIndex((l, i) => i > coAt && /TOTALFORCHANGEORD/.test(squash(text(l))))
    if (coAt >= 0 && coEnd > coAt) {
      const found = bands(lines.slice(coAt + 1, coEnd + 1), 2, h, pageW)
      if (found) coCols = { C: found[0], G: found[1] }
    }
    const sumAt = lines.findIndex((l) => /ORIGINALCONTRACTAM/.test(squash(text(l))) && !/ORIGCONTRACTAMT/.test(squash(text(l))))
    if (sumAt >= 0) {
      // The summary's one column of figures: from left of where they end to the page's edge.
      const ends = lines.slice(sumAt, sumAt + 14).flatMap(money).map((w) => ({ r: w.x + w.w, w: w.w })).sort((a, b) => a.r - b.r)
      if (ends.length) { const e = ends[Math.floor(ends.length / 2)]; const wide = Math.max(...ends.map((x) => x.w)); sumCol = { l: e.r - wide - h * 3, r: e.r + h * 2, edge: e.r } }
    }

    lines.forEach((l, li) => {
      const s = text(l), q = squash(s)
      // The heading of the form: its number and its date.
      if (!application) { const m = s.match(/PAY\s*ESTIMATE\s*NO\.?\s*[:_]*\s*([0-9OoIl]{1,3})\b/i); if (m) application = String(Number(m[1].replace(/[Oo]/g, '0').replace(/[Il]/g, '1'))) }
      if (!dated && mode === 'head') {
        for (const m of s.matchAll(/(CONTRACT\s+|COMPLETION\s+)?DATE\s*:?\s*([A-Za-z]{3,9}\.?\s+\d{1,2},?\s+\d{4}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})/gi)) {
          if (!m[1]) { dated = isoOf(m[2]); break }
        }
      }
      if (li === sovAt) { mode = 'sov'; tablePages++; return }
      if (mode === 'sov' && sovAt >= 0 && li > sovAt && li <= sovEnd && cols.C) {
        const left = cols.C.l
        const figs = money(l)
        if (li === sovEnd && ghostY != null) {
          baseTotal = { C: cellIn(`t:C`, pi, [], cols.C, ghostY, h), D: cellIn(`t:D`, pi, [], cols.D, ghostY, h), E: cellIn(`t:E`, pi, [], cols.E, ghostY, h) }
          mode = 'after'
          if (/TOTALCOMPLETIONTODATE/.test(q) && cols.E) toDate = cellIn('t:G', pi, l.words, cols.E, l.y, h)
          return
        }
        if (li === sovEnd) {
          baseTotal = { C: cellIn(`t:C`, pi, l.words, cols.C, l.y, h), D: cellIn(`t:D`, pi, l.words, cols.D, l.y, h), E: cellIn(`t:E`, pi, l.words, cols.E, l.y, h) }
          mode = 'after'
          return
        }
        // A line of the schedule: a description, and a total cost (or its place).
        const desc = l.words.filter((w) => w.x + w.w < left + h * 0.5 && !/^\$$/.test(w.text.trim()))
        // (Quantity and unit, where the form is typed: "1 LS" after the description.)
        while (desc.length >= 2 && /^[\d.,]+$/.test(desc[desc.length - 2].text) && /^[A-Za-z]{1,3}\.?$/.test(desc[desc.length - 1].text)) desc.splice(-2)
        const name = desc.map((w) => w.text).join(' ').replace(/^[|[\]{}_.,:;'"`~‘’“”-]+\s*/, '').replace(/\s*[|[\]{}_~]+$/, '').replace(/\s+/g, ' ').trim()
        if (!/[A-Za-z]{2}/.test(name)) return
        // A line of the schedule has its dollar signs, whatever else was read of it: the column heads do not.
        if (!l.words.some((w) => /^\$/.test(w.text.trim()) || isMoneyText(w.text))) return
        if (/DESCRIPTION|QUANTIT|QNTY|EARNED|COMPLETED/i.test(name) && !figs.length) return
        n++
        const C = cellIn(`s${n}:C`, pi, l.words, cols.C, l.y, h)
        const D = cellIn(`s${n}:D`, pi, l.words, cols.D, l.y, h)
        const E = cellIn(`s${n}:E`, pi, l.words, cols.E, l.y, h)
        const pctOf = (w: PlacedWord) => Number(w.text.replace(/[Oo]/g, '0').replace(/[Il]/g, '1').replace(/\D/g, ''))
        const pw = l.words.filter((w) => isPct(w.text))
        const pL = pw.find((w) => w.x + w.w / 2 < cols.D!.l + h), pS = pw.find((w) => w.x + w.w / 2 > cols.D!.l + h)
        const row = line(pi, String(n), name, s, l, { C, D, E })
        pctOn.set(row, { ...(pL ? { D: pctOf(pL) } : {}), ...(pS ? { E: pctOf(pS) } : {}) })
        rows.push(row)
        return
      }
      if (mode === 'after' && /TOTALCOMPLETIONTODATE/.test(q) && cols.E) { toDate = cellIn('t:G', pi, l.words, cols.E, l.y, h); return }
      if (li === coAt) { mode = 'co'; return }
      if (mode === 'co' && coAt >= 0 && li > coAt && li <= coEnd && coCols.C) {
        const left = coCols.C.l
        if (li === coEnd) {
          coTotal = { C: cellIn('ct:C', pi, l.words, coCols.C, l.y, h), G: cellIn('ct:G', pi, l.words, coCols.G, l.y, h) }
          mode = 'rest'
          return
        }
        // A change order: its number, its date, what it is, the change in price and what of it is complete.
        const lead = l.words.filter((w) => w.x + w.w < left + h * 0.5 && !/^\$$/.test(w.text.trim()))
        const m = lead.map((w) => w.text).join(' ').match(/^\D{0,2}(\d{1,3})[.)\]|]?\s+(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4})?\s*(.*)$/)
        if (!m) return
        const no = Number(m[1])
        const C = cellIn(`c${no}:C`, pi, l.words, coCols.C, l.y, h)
        const G = cellIn(`c${no}:G`, pi, l.words, coCols.G, l.y, h)
        const name = `${m[3].replace(/^[|[\]{}_.,:;'"`~‘’“”-]+\s*/, '').replace(/\s*[|[\]{}_~]+$/, '').replace(/\s+/g, ' ').trim() || 'Change order'}${m[2] ? ` (${m[2]})` : ''}`
        // A row of the schedule left empty — no description, nothing in either column — is not a change order.
        if (!m[3].trim() && !C.n && !G.n) { for (const k of [C.key, G.key]) { const i = holes.findIndex((x) => x.key === k); if (i >= 0) holes.splice(i, 1) } return }
        rows.push(coLine(pi, no, name, s, l, C, G))
        return
      }
      // The schedule of materials stored: its total (printed again in the summary).
      if (/TOTALFORMATERIALS?STORED/.test(q) && (!stored || stored.n == null) && (sumCol ?? coCols.G)) {
        const col = sumCol ?? coCols.G!
        stored = cellIn(`ms:${pi}:${li}`, pi, l.words, col, l.y, h)
        return
      }
      // The summary.
      if (sumCol && sumAt >= 0 && li >= sumAt) {
        const which = /ORIGINALCONTRACTAM/.test(q) ? 'original' : /APPROVEDCHANGEORD/.test(q) ? 'changes' : /ADJUSTEDCONTRACT/.test(q) ? 'adjusted'
          : /COMPLETEDTODATEORIG/.test(q) ? 'base' : /EARNEDTODATEONCHANGE/.test(q) ? 'co' : /AMOUNTEARNEDTODATE/.test(q) ? 'earned'
            : /RETAINAGE/.test(q) ? 'retainage' : /TOTALDUETODATE/.test(q) ? 'due' : /PREVIOUSPAYMENTS/.test(q) ? 'previous' : /PAYABLETHIS/.test(q) ? 'payable' : null
        // The last line of the summary, where a signature runs through its words: the line under "previous payments".
        const last = !which && summary.previous && !summary.payable && li === sumPrev + 1 && pi === sumPrevPage ? 'payable' : which
        if (which === 'previous') { sumPrev = li; sumPrevPage = pi }
        if (last && last !== which && !summary[last]) summary[last] = cellIn(`sum:${last}`, pi, l.words, sumCol, l.y, h)
        if ((last ?? which) === 'payable' && sizes[pi] && !payableSpot) {
          const s0 = sizes[pi]!, fx = (v: number) => Math.round(v * 1e4) / 1e4
          payableSpot = { page: pi + 1, x: fx((sumCol.edge + h * 1.6) / s0.w), y: fx((l.y + h * 0.4) / s0.h), h: fx(h / s0.h) }
        }
        if (which && !summary[which]) {
          summary[which] = cellIn(`sum:${which}`, pi, l.words, sumCol, l.y, h)
          if (which === 'retainage') { const m = s.match(/(\d{1,2}(?:\.\d+)?)\s*%/); if (m) retRate = Number(m[1]) }
        }
      }
      // Where the architect signs: the "APPROVED" line over the firm's name, the first after the contractor's.
      if (!certAt && sizes[pi] && /^APPROVED/.test(q) && sumAt >= 0 && li > sumAt) {
        const s0 = sizes[pi]!, a = l.words[0]
        const date = l.words.find((w) => /^DATE:?$/i.test(w.text.trim()) && w.x > a.x + a.w)
        const f = (v: number) => Math.round(v * 1e4) / 1e4
        certAt = { page: pi + 1, by: { x: f((a.x + a.w + h * 4) / s0.w), y: f((a.y + a.h) / s0.h), h: f(a.h / s0.h) }, ...(date ? { date: { x: f((date.x + date.w + h * 2.5) / s0.w), y: f((date.y + date.h) / s0.h), h: f(date.h / s0.h) } } : {}) }
      }
    })
  })
  if (!rows.some((r) => r.item && /^\d+$/.test(r.item))) return null

  function line(pi: number, item: string, name: string, text: string, l: { words: PlacedWord[]; y: number }, c: { C: Cell; D: Cell; E: Cell }, pct?: number): TableRow {
    const C = c.C.n, D = c.D.n, E = c.E.n
    const missing = (['C', 'D', 'E'] as const).filter((k) => c[k].n == null)
    const value = { C: C ?? 0, D: D ?? 0, E: E ?? 0, F: 0, G: r2((D ?? 0) + (E ?? 0)), H: r2((C ?? 0) - (D ?? 0) - (E ?? 0)) }
    const cellsAt: TableRow['cellsAt'] = {}
    for (const k of ['C', 'D', 'E'] as const) if (c[k].at) cellsAt[k] = c[k].at
    return {
      page: pi + 1, item, name, kind: 'line', text, y: l.y,
      read: { C, D, E, F: 0, G: missing.includes('D') || missing.includes('E') ? null : value.G, H: missing.length ? null : value.H, ...(pct != null && pct <= 100 ? { pct } : {}) },
      value, mended: [],
      ...(missing.length ? { doubt: `${missing.map((k) => ({ C: 'the total cost', D: 'the amount earned at the last estimate', E: 'the amount earned since' })[k]).join(' and ')} could not be read` } : {}),
      ...(frac(boxOf(l.words), pi) ? { at: frac(boxOf(l.words), pi) } : {}), cellsAt,
    }
  }
  function coLine(pi: number, no: number, name: string, text: string, l: { words: PlacedWord[]; y: number }, C: Cell, G: Cell): TableRow {
    const missing = [C.n == null ? 'the change in contract price' : '', G.n == null ? 'the amount complete to date' : ''].filter(Boolean)
    const value = { C: C.n ?? 0, D: G.n ?? 0, E: 0, F: 0, G: G.n ?? 0, H: r2((C.n ?? 0) - (G.n ?? 0)) }
    const cellsAt: TableRow['cellsAt'] = {}
    if (C.at) cellsAt.C = C.at
    if (G.at) cellsAt.G = G.at
    return {
      page: pi + 1, item: `CO${no}`, name, kind: 'line', text, y: l.y, toDate: true,
      read: { C: C.n, D: G.n, E: G.n == null ? null : 0, F: 0, G: G.n, H: missing.length ? null : value.H },
      value, mended: [], ...(missing.length ? { doubt: `${missing.join(' and ')} could not be read` } : {}),
      ...(frac(boxOf(l.words), pi) ? { at: frac(boxOf(l.words), pi) } : {}), cellsAt,
    }
  }
  function boxOf(ws: PlacedWord[]) {
    const x0 = Math.min(...ws.map((w) => w.x)), x1 = Math.max(...ws.map((w) => w.x + w.w)), y0 = Math.min(...ws.map((w) => w.y)), y1 = Math.max(...ws.map((w) => w.y + w.h))
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
  }

  const ps = payableSpot as { page: number; x: number; y: number; h: number } | undefined
  const bt = baseTotal as { C: Cell; D: Cell; E: Cell } | null, ct = coTotal as { C: Cell; G: Cell } | null, td = toDate as Cell | null, ms = stored as Cell | null
  const base = rows.filter((r) => !r.toDate), cos = rows.filter((r) => r.toDate)
  const add = (rs: TableRow[], k: 'C' | 'D' | 'E' | 'G') => r2(rs.reduce((a, r) => a + r.value[k], 0))
  // A total the form prints twice — the schedule's total cost and "original contract amount", its
  // completion to date and the summary's — read differently in the two places: the one the lines come to.
  const twice = (c: Cell | null | undefined, other: number | undefined, sum: number) => { if (c && other != null && c.n !== other && Math.abs(other - sum) < 0.015 && (c.n == null || Math.abs(c.n - sum) >= 0.015)) c.n = other }
  twice(bt?.C, summary.original?.n ?? undefined, add(base, 'C'))
  twice(td, summary.base?.n ?? undefined, add(base, 'G'))
  twice(ct?.C, summary.changes?.n ?? undefined, add(cos, 'C'))
  twice(ct?.G, summary.co?.n ?? undefined, add(cos, 'G'))
  // A total taken as a dash on a doubtful reading is no total; nor is a zero over change orders that come to something.
  for (const c of [bt?.C, bt?.D, bt?.E, ct?.C, ct?.G, td]) if (c && weak.has(c.key)) c.n = null
  if (ct && ct.C.n === 0 && Math.abs(add(cos, 'C')) > 0.005) ct.C.n = null
  if (ct && ct.G.n === 0 && Math.abs(add(cos, 'G')) > 0.005) ct.G.n = null

  // A figure not read on a line, where the form's own total for its column gives it: the one gap in a column.
  const gapFill = (rs: TableRow[], k: 'C' | 'D' | 'E' | 'G', printed: number | null | undefined, put: (r: TableRow, v: number) => void) => {
    const gaps = rs.filter((r) => r.read[k] == null)
    if (gaps.length !== 1 || printed == null) return
    put(gaps[0], r2(printed - add(rs.filter((r) => r !== gaps[0]), k)))
  }
  const settleBase = (r: TableRow) => {
    r.value.G = r2(r.value.D + r.value.E); r.value.H = r2(r.value.C - r.value.G)
    if (r.read.C != null && r.read.D != null && r.read.E != null) { r.read.G = r.value.G; r.read.H = r.value.H; delete r.doubt }
  }
  for (const k of ['C', 'D', 'E'] as const) gapFill(base, k, bt?.[k].n, (r, v) => { r.value[k] = v; r.read[k] = v; r.mended.push(k); settleBase(r) })
  gapFill(cos, 'C', ct?.C.n, (r, v) => { r.value.C = v; r.read.C = v; r.mended.push('C'); r.value.H = r2(v - r.value.G); if (r.read.G != null) { r.read.H = r.value.H; delete r.doubt } })
  gapFill(cos, 'G', ct?.G.n, (r, v) => { r.value.G = v; r.value.D = v; r.read.G = v; r.read.D = v; r.read.E = 0; r.mended.push('G'); r.value.H = r2(r.value.C - v); if (r.read.C != null) { r.read.H = r.value.H; delete r.doubt } })

  // A scan's misread digit ($875,766.13 for $375,766.13): a column that misses its printed total by
  // exactly what would put one line's amount right by the percent printed beside it — and that line's
  // amount, as read, does not fit its percent. One such line, or none is touched.
  for (const k of ['D', 'E'] as const) {
    const printed = bt?.[k].n
    if (printed == null || base.some((r) => r.read[k] == null)) continue
    const gap = r2(printed - add(base, k))
    if (Math.abs(gap) < 0.015) continue
    const fits = (r: TableRow, v: number) => { const p = pctOn.get(r)?.[k]; return p != null && r.value.C > 0 && Math.abs((v / r.value.C) * 100 - p) <= 0.75 }
    const can = base.filter((r) => pctOn.get(r)?.[k] != null && !fits(r, r.value[k]) && fits(r, r2(r.value[k] + gap)))
    if (can.length === 1) { const r = can[0]; r.value[k] = r2(r.value[k] + gap); r.read[k] = r.value[k]; r.mended.push(k); settleBase(r) }
  }

  // A cell taken as a dash where the column then misses its printed total: the one such cell in the column is the difference.
  for (const k of ['C', 'D', 'E'] as const) {
    const printed = bt?.[k].n
    if (printed == null || base.some((r) => r.read[k] == null)) continue
    const gap = r2(printed - add(base, k))
    const soft = base.filter((r) => weak.has(`s${r.item}:${k}`))
    const p = soft.length === 1 && k !== 'C' ? pctOn.get(soft[0])?.[k] : undefined
    // (An amount, and one its printed percent allows: a few dollars' difference is a misread digit somewhere else.)
    if (gap >= 0.015 && soft.length === 1 && p != null && soft[0].value.C > 0 && Math.abs((gap / soft[0].value.C) * 100 - p) <= 0.75) { const r = soft[0]; r.value[k] = gap; r.read[k] = gap; r.mended.push(k); settleBase(r) }
  }
  // A column still short of, or over, its printed total: each of its figures is read a second time on
  // its own, and the one line whose second reading differs by exactly the difference is put right.
  for (const k of ['C', 'D', 'E'] as const) {
    const printed = bt?.[k].n
    if (printed == null || base.some((r) => r.read[k] == null)) continue
    const gap = r2(printed - add(base, k))
    if (Math.abs(gap) < 0.015) continue
    const again = base.map((r) => ({ r, key: `again:s${r.item}:${k}` })).filter((x) => boxes.has(`s${x.r.item}:${k}`) && x.r.value[k] !== 0)
    const totalKey = `again:t:${k}`
    if (filled[totalKey] != null || again.some((x) => filled[x.key] != null)) {
      // The total itself may be the figure misread: its second reading is what the lines come to.
      const t2 = filled[totalKey] != null ? parse(filled[totalKey]) : null
      if (t2 != null && Math.abs(t2 - add(base, k)) < 0.015) { bt![k].n = t2; continue }
      const fix = again.filter((x) => { const v = filled[x.key] != null ? parse(filled[x.key]) : null; return v != null && Math.abs(v - (x.r.value[k] + gap)) < 0.015 })
      if (fix.length === 1) { const r = fix[0].r; r.value[k] = r2(r.value[k] + gap); r.read[k] = r.value[k]; r.mended.push(k); settleBase(r) }
    } else {
      for (const x of again) recheck.push({ key: x.key, ...boxes.get(`s${x.r.item}:${k}`)! })
      if (boxes.has(`t:${k}`)) recheck.push({ key: totalKey, ...boxes.get(`t:${k}`)! })
    }
  }

  // Material stored: one line of its own, in the stored column, where there is any.
  if (ms?.n) {
    rows.push({ page: ms.page, item: 'MS', name: 'Materials stored', kind: 'line', text: 'TOTAL FOR MATERIAL STORED', y: 0,
      read: { C: 0, D: 0, E: 0, F: ms.n, G: ms.n, H: -ms.n }, value: { C: 0, D: 0, E: 0, F: ms.n, G: ms.n, H: -ms.n }, mended: [],
      ...(ms.at ? { at: ms.at, cellsAt: { F: ms.at } } : {}) })
  }

  // The summary, as the cover figures everything else knows.
  const S = (k: string) => summary[k]?.n ?? undefined
  const put = (key: G702Key, k: string, v = S(k)) => { if (v != null) { g702[key] = v; const c = summary[k]; if (c?.at) g702At[key] = { page: c.page, ...c.at } } }
  put('originalSum', 'original'); put('changeOrders', 'changes'); put('contractSum', 'adjusted')
  put('retainageTotal', 'retainage'); put('earnedLessRetainage', 'due'); put('previousCertificates', 'previous'); put('due', 'payable')
  const earned = S('earned')
  if (earned != null) put('completedAndStored', 'earned', r2(earned + (ms?.n ?? 0)))
  if (retRate != null) { g702.rateWork = retRate; g702.rateStored = 0 }
  if (g702.originalSum == null && bt?.C.n != null) g702.originalSum = bt.C.n

  // The grand total the two schedules and the stored material come to. "From previous" and "this period"
  // are the schedule of values' own totals, with the change orders' amounts to date under "previous"
  // until the estimate before says what of them is new (`toDate`).
  const grandC = bt?.C.n != null ? r2(bt.C.n + (ct?.C.n ?? (cos.length ? add(cos, 'C') : 0))) : undefined
  const baseG = td?.n ?? (bt?.D.n != null && bt.E.n != null ? r2(bt.D.n + bt.E.n) : undefined)
  const coG = ct?.G.n ?? (cos.length ? add(cos, 'G') : 0)
  const grandG = baseG != null ? r2(baseG + coG + (ms?.n ?? 0)) : undefined
  const total: TableRow = {
    page: bt?.C.page ?? 1, item: null, name: 'TOTALS', kind: 'total', text: 'TOTALS', y: 0, mended: [],
    read: { C: grandC ?? null, D: bt?.D.n != null ? r2(bt.D.n + coG) : null, E: bt?.E.n ?? null, F: ms?.n ?? 0, G: grandG ?? null, H: grandC != null && grandG != null ? r2(grandC - grandG) : null },
    value: { C: grandC ?? 0, D: r2((bt?.D.n ?? 0) + coG), E: bt?.E.n ?? 0, F: ms?.n ?? 0, G: grandG ?? 0, H: r2((grandC ?? 0) - (grandG ?? 0)) },
    ...(bt?.C.at ? { at: bt.C.at, cellsAt: { C: bt.C.at, ...(bt.D.at ? { D: bt.D.at } : {}), ...(bt.E.at ? { E: bt.E.at } : {}), ...(td?.at ? { G: td.at } : {}) } } : {}),
  }
  rows.push(total)
  const lines = rows.filter((r) => r.kind === 'line')
  const totals = (['C', 'D', 'E', 'G'] as const).filter((k) => total.read[k] != null).map((col) => {
    const added = r2(lines.reduce((a, r) => a + r.value[col], 0))
    return { col, printed: total.read[col]!, added, agree: Math.abs(added - total.read[col]!) < 0.015 }
  })
  return {
    table: {
      rows, pages: tablePages || 1, missing: [], totals, wraps: [],
      ...(application ? { application } : {}), ...(dated ? { periodTo: dated, appliedOn: dated } : {}),
      ...(Object.keys(g702).length ? { g702 } : {}), ...(Object.keys(g702At).length ? { g702At } : {}),
      ...(certAt ? { certAt: { ...(certAt as CertAt), ...(ps && ps.page === (certAt as CertAt).page ? { amount: { x: ps.x, y: ps.y, h: ps.h } } : {}) } } : {}),
    },
    holes, recheck,
  }
}
