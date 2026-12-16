/**
 * A contractor's continuation sheet (the AIA G703, or a contractor's own form laid out like it),
 * read as a table from the words on its pages and where they sit.
 *
 * No template. Three things every such sheet has are found instead:
 *
 * - **Its columns of figures.** Money is printed right-aligned, so the right ends of the figures
 *   on the page stack up in a few tight columns, and the percent column is the one whose figures
 *   end in %. Which column is which (scheduled value, from previous, this period, stored, total,
 *   balance) is settled by the sheet's own arithmetic: the choice under which the most rows come
 *   out G = D + E + F and H = C − G.
 * - **Its line numbers.** Every row of figures has its item number at the left. They should run
 *   in order, so a number misread between two good ones is put right by them, and a number that
 *   should be there and isn't is said to be missing — nothing is let go quietly.
 * - **Its grand total.** Each column's figures are added up and compared with the total the sheet
 *   prints. Where they agree, every figure in that column is borne out at once.
 *
 * Within a row, a figure the reader got wrong breaks the row's arithmetic, and the other figures
 * say what it must have been. Such a figure is mended, and said to be mended.
 *
 * Nothing here knows about PDFs or pictures (`checks/paytable.test.ts`).
 */

export interface PlacedWord { text: string; x: number; y: number; w: number; h: number; conf?: number }

export type Col = 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'pct'
export const FIGURES = ['C', 'D', 'E', 'F', 'G', 'H'] as const
export type Fig = (typeof FIGURES)[number]
export const COLUMN_NAME: Record<Fig, string> = {
  C: 'scheduled value', D: 'from previous', E: 'this period', F: 'stored', G: 'completed and stored', H: 'balance to finish',
}

export interface TableRow {
  page: number
  /** As printed (after a scan's O for 0 and the like); null where the row has none. */
  item: string | null
  /** The number was not read, or read wrong, and was put right from the numbers either side. */
  itemFixed?: boolean
  name: string
  /** A line of the schedule; the grand total (or a running total of everything above); a total of part of the sheet — a page or a section. */
  kind: 'line' | 'total' | 'subtotal'
  /** The figures as read; null where a column had nothing in it. */
  read: Partial<Record<Col, number | null>>
  /** The figures once the row's arithmetic has been made to hold. */
  value: Record<Fig, number>
  /** Columns whose figure was worked out from the others rather than taken as read. */
  mended: Fig[]
  /** The arithmetic could not be made to hold, or could be made to hold more than one way. */
  doubt?: string
  /** The form prints no line number for this row: the one it has here was given by its place on the form. */
  numbered?: boolean
  /** The form gives only what is complete to date on this row (a change order on the state's pay estimate): what of it is this period's comes from the application before. */
  toDate?: boolean
  /** The row as it appeared, for showing beside a doubtful figure. */
  text: string
  y: number
  /** Where the row is on its page, as fractions of the page: the whole line, and each figure read on it. */
  at?: Box
  cellsAt?: Partial<Record<Col, Box>>
}
/** A box on a page, as fractions of the page. */
export interface Box { x: number; y: number; w: number; h: number }

/**
 * Where a contractor's form keeps things, as someone showed the app on one of its PDFs — for a form
 * the reader cannot make out on its own. Kept with the application it was set on and used for that
 * one and the ones after it, until it is set again.
 */
export interface ReadLayout {
  /** The continuation sheet's columns: where each one's figures end, as a fraction of the page's width. A column not here is one the form does not have. */
  cols?: Partial<Record<Col, number>>
  /** The cover sheet's figures: the page (1-based), and where the figure ends and its middle height, as fractions of the page. */
  cover?: Partial<Record<G702Key, { page: number; x: number; y: number }>>
  /** When it was shown — what tells a reading made by it from one made before it. */
  at?: string
}

/** A page's columns of figures as found: where each ends (fraction of the width), which is which, and the rows' top and bottom (fractions of the height). */
export interface PageColumns { page: number; edges: number[]; widths: number[]; roles: Partial<Record<Col, number>>; top: number; bottom: number }

/** A dollar figure on a page and where it is (fractions of the page). */
export interface MoneyAt { value: number; box: Box }

export interface TableRead {
  /** The columns of figures on each page a table was read from, for showing where the reader took each from. */
  columns?: PageColumns[]
  /** Where no sheet could be made out: the page that came nearest — how many rows of figures and columns of figures it has — so what went wrong can be said. */
  nearest?: { page: number; rows: number; cols: number }
  /** What of a layout shown to the app was used in this reading. */
  layout?: { cols: boolean; cover: G702Key[] }
  rows: TableRow[]
  /** Pages on which a table of figures was found. */
  pages: number
  /** Item numbers that should have been there, by the run of the others, and were not read. */
  missing: string[]
  /** Each column's figures added up, against the grand total the sheet prints, where it prints one. */
  totals: { col: Fig; printed: number; added: number; agree: boolean }[]
  /** "Application No." as printed, where it could be read. */
  application?: string
  /** "Period To" as printed, as an ISO date. */
  periodTo?: string
  /** "Application Date" as printed, as an ISO date. */
  appliedOn?: string
  /** The G702's numbered lines as printed, where they could be read. */
  g702?: G702Read
  /** Where on the PDF each of those figures was read: the page (1-based) and the box, as fractions of the page. */
  g702At?: Partial<Record<G702Key | CoKey, FigureAt>>
  /** Figures standing by each cover label, for choosing between two readings of the cover. Not kept with the reading. */
  g702Near?: Partial<Record<G702Key, number[]>>
  /** Where the architect's certificate is filled in on the cover sheet: the amount, the signature and its date. */
  certAt?: CertAt
  /** The rows were read from a picture of the page, not from words the PDF carries. */
  scan?: boolean
  /** Lines of a description with no figures on them — a name run onto a second line — with the rows above and below. */
  wraps: { text: string; above: number | null; below: number | null }[]
}

/** A date as printed — "6/30/2026", "6-30-26", "June 30, 2026", "30-Jun-26", "2026-06-30" — as an ISO date; undefined if it is not a real date. */
export function isoOf(t: string): string | undefined {
  const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
  const monthOf = (w: string) => months.indexOf(w.slice(0, 3).toLowerCase()) + 1
  const s = t.trim()
  let mo = 0, d = 0, y = 0, m: RegExpMatchArray | null
  // "February 24, 2026", "Feb. 24 2026"; "24 February 2026", "24-Feb-26"; "2026-02-24"; "2/24/26".
  if ((m = s.match(/^([A-Za-z]{3,9})\.?\s*(\d{1,2})(?:st|nd|rd|th)?\s*,?\s*(\d{4})$/))) { mo = monthOf(m[1]); d = Number(m[2]); y = Number(m[3]) }
  else if ((m = s.match(/^(\d{1,2})[\s-]*([A-Za-z]{3,9})\.?[\s,-]*(\d{2,4})$/))) { mo = monthOf(m[2]); d = Number(m[1]); y = Number(m[3]) }
  else if ((m = s.replace(/\s+/g, '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) { mo = Number(m[2]); d = Number(m[3]); y = Number(m[1]) }
  else if ((m = s.replace(/\s+/g, '').match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/))) { mo = Number(m[1]); d = Number(m[2]); y = Number(m[3]) }
  else return undefined
  if (y < 100) y += 2000
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) return undefined
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}
/**
 * A date as a scanner's own text layer gives it, the slashes read as 1, t, l or I and a stray
 * mark or two thrown in: "212812026" for 2/28/2026, "04t01t26", "o2t18126", "313'112026". Taken
 * only where exactly one reading of it is a real date.
 */
export function isoOfScan(raw: string): string | undefined {
  const t = raw.replace(/[Oo]/g, '0').replace(/['’`".,]/g, '')
  const found = new Set<string>()
  for (const m of [1, 2]) for (const d of [1, 2]) for (const y of [4, 2]) {
    const r = new RegExp(`^(\\d{${m}})[/1tTlI|\\-](\\d{${d}})[/1tTlI|\\-](\\d{${y}})$`).exec(t)
    if (!r) continue
    const iso = isoOf(`${r[1]}/${r[2]}/${r[3]}`)
    if (iso) found.add(iso)
  }
  return found.size === 1 ? [...found][0] : undefined
}
/** A date as a pay application prints one, for finding it after a label. */
const DATE = String.raw`(\d{4}-\d{1,2}-\d{1,2}|\d{1,2}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{2,4}|[A-Za-z]{3,9}\.?\s*\d{1,2}(?:st|nd|rd|th)?\s*,?\s*\d{4}|\d{1,2}[\s-]*[A-Za-z]{3,9}\.?[\s,-]*\d{2,4})`
const PERIOD_TO = new RegExp(String.raw`(?:PERIOD\s*(?:TO|ENDING|ENDED|END|THROUGH|THRU)|(?:FOR\s*)?(?:WORK|PERIOD)\s*(?:COMPLETED\s*)?THROUGH|THROUGH\s*DATE)\s*:?\s*` + DATE, 'i')
const APPLIED_ON = new RegExp(String.raw`(?:APPLICATION\s*DATE|DATE\s*OF\s*APPLICATION|(?:REQUEST|INVOICE|ESTIMATE)\s*DATE)\s*:?\s*` + DATE, 'i')
/** The same labels with whatever run of digits and scanner's marks follows, for `isoOfScan`. */
const PERIOD_TO_SCAN = /(?:PERIOD\s*(?:TO|ENDING|ENDED|END|THROUGH|THRU)|(?:FOR\s*)?(?:WORK|PERIOD)\s*(?:COMPLETED\s*)?THROUGH|THROUGH\s*DATE)\s*:?\s*([\dOo][\dOoIlTt|/'’`".,\-]{5,12})(?!\S)/i
const APPLIED_ON_SCAN = /(?:APPLICATION\s*DATE|DATE\s*OF\s*APPLICATION|(?:REQUEST|INVOICE|ESTIMATE)\s*DATE)\s*:?\s*([\dOo][\dOoIlTt|/'’`".,\-]{5,12})(?!\S)/i
/** The application's number by its label: "APPLICATION NO", "PAY APP #", "PAY REQUEST NO.", "REQUISITION #", "ESTIMATE NO". */
const APPLICATION_NO = /(?:APPLICATION|PAY\s*APP|PAY(?:MENT)?\s*REQUEST|REQUISITION|(?:PAY\s*)?ESTIMATE|DRAW(?:\s*REQUEST)?)\s*(?:NO|NUMBER|NUM|#)[.:#\s]*([\dOoIl](?:\s?[\dOoIl]){0,3})(?![\w])/i
/** The number written out, with or without the figure after it: "One (1)", "Twelve", "Three (3)". */
const APPLICATION_WORD = /(?:APPLICATION|PAY\s*APP|PAY(?:MENT)?\s*REQUEST|REQUISITION|(?:PAY\s*)?ESTIMATE|DRAW(?:\s*REQUEST)?)\s*(?:NO|NUMBER|NUM|#)[.:#\s]*(?:([A-Za-z]+(?:[-\s][A-Za-z]+)?)\s*)?(?:\(\s*(\d{1,3})\s*\))?/i
const NUMBER_WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty']
function applicationInWords(s: string): number {
  const m = s.match(APPLICATION_WORD)
  if (!m) return 0
  if (m[2]) return Number(m[2])
  const w = (m[1] ?? '').toLowerCase().replace(/\s+/g, '-')
  const tens = w.match(/^(twenty|thirty|forty|fifty)-(\w+)$/)
  if (tens) { const u = NUMBER_WORDS.indexOf(tens[2]) + 1; return u >= 1 && u <= 9 ? (['twenty', 'thirty', 'forty', 'fifty'].indexOf(tens[1]) + 2) * 10 + u : 0 }
  return NUMBER_WORDS.indexOf(w.split('-')[0]) + 1 || ({ thirty: 30, forty: 40, fifty: 50 } as Record<string, number>)[w] || 0
}

/** The application's number as a file's name gives it — "Pay App 09 - October", "Pay App #001-approved", "PayApp_3", "Application 12" — where the PDF itself did not say. */
export function applicationFromName(name: string): string | undefined {
  const m = name.replace(/\.pdf$/i, '').match(/(?:pay\s*app(?:lication)?|payment\s*app(?:lication)?|application|pay\s*request|requisition|pay\s*estimate|estimate|draw|\bapp|\bpa)[\s._-]*(?:no|number|#)?[\s._#-]*0*(\d{1,3})(?!\d)/i)
  return m && Number(m[1]) > 0 ? String(Number(m[1])) : undefined
}

// ── the G702 page ──

export type G702Key = 'originalSum' | 'changeOrders' | 'contractSum' | 'completedAndStored' | 'retainageTotal'
  | 'earnedLessRetainage' | 'previousCertificates' | 'due' | 'balanceToFinish'
/** The change order summary at the foot of the G702: additions and deductions, before and this month. */
export type CoKey = 'coPreviousAdditions' | 'coPreviousDeductions' | 'coThisAdditions' | 'coThisDeductions'
/** Lines 5a and 5b: the retainage on completed work and on stored material, and the rates printed beside them (percent). */
export type RetainageKey = 'retainageWork' | 'retainageStored' | 'rateWork' | 'rateStored'
export type G702Read = Partial<Record<G702Key | CoKey | RetainageKey, number>>

/** Where a figure was read: its page (1-based), and its box as fractions of the page's width and height. */
export interface FigureAt { page: number; x: number; y: number; w: number; h: number }

/** Where writing starts: x and the baseline y as fractions of the page, and the height of the label beside it. */
export interface Spot { x: number; y: number; h: number }
export interface CertAt { page: number; amount?: Spot; by?: Spot; date?: Spot }

/**
 * Where an architect fills in the certificate on a G702: after the "AMOUNT CERTIFIED" label that
 * starts a line (the phrase also runs through two sentences of the form), and on the "By: … Date: …"
 * line under "ARCHITECT:" — the contractor's own By line is the one above it.
 */
export function certifyWhere(words: PlacedWord[], page: number, size: { w: number; h: number }): CertAt | undefined {
  const sameLine = (a: PlacedWord, b: PlacedWord) => Math.abs((a.y + a.h / 2) - (b.y + b.h / 2)) < Math.max(a.h, b.h) * 0.7
  const spot = (x: number, w: PlacedWord, h = w.h): Spot => ({ x: x / size.w, y: (w.y + w.h) / size.h, h: h / size.h })
  const out: CertAt = { page }
  let amountY = -Infinity
  for (const w of words) {
    const t = w.text.trim()
    if (/^AMOUNT\s+CERTIFIED:?$/.test(t)) { out.amount = spot(w.x + w.w + w.h, w); amountY = w.y; break }
    if (t !== 'AMOUNT') continue
    const next = words.find((n) => n !== w && sameLine(n, w) && n.x > w.x && n.x - (w.x + w.w) < w.h * 2.5 && /^CERTIFIED:?$/.test(n.text.trim()))
    const led = words.some((n) => n !== w && sameLine(n, w) && n.x < w.x && w.x - (n.x + n.w) < w.h * 3)
    if (next && !led) { out.amount = spot(next.x + next.w + w.h, next); amountY = w.y; break }
  }
  const heads = words.filter((w) => /^ARCHITECT:?$/.test(w.text.trim())).sort((a, b) => a.y - b.y)
  const head = heads.find((w) => w.y > amountY) ?? heads[heads.length - 1]
  if (head) {
    const by = words.filter((w) => /^By\b:?/.test(w.text.trim()) && w.y > head.y - head.h).sort((a, b) => a.y - b.y)[0]
    if (by) {
      const t = by.text.trim()
      // The label's own height: a reader takes the rule and a signature over it into the word's box.
      const h = Math.min(by.h, head.h)
      const base: PlacedWord = { ...by, y: by.y + by.h - h, h }
      const merged = t.length > 4
      out.by = spot(merged ? by.x + (by.w * 3) / t.length : by.x + by.w, base, h)
      const at = t.indexOf('Date')
      const date = words.find((w) => w !== by && sameLine(w, base) && w.x > by.x && /^Date:?$/.test(w.text.trim()))
      if (merged && at > 0) out.date = spot(by.x + (by.w * (at + 5)) / t.length, base, h)
      else if (date) out.date = spot(date.x + date.w, { ...date, y: date.y + date.h - h, h }, h)
    }
  }
  return out.amount || out.by ? out : undefined
}

const CO_PAIRS: [RegExp, CoKey, CoKey][] = [
  [/previous\s*months/i, 'coPreviousAdditions', 'coPreviousDeductions'],
  [/approved\s*this\s*month/i, 'coThisAdditions', 'coThisDeductions'],
]

/**
 * Where each G702 figure read on a page sits: on the line carrying its label, the first word after
 * the label that reads as that figure. Words are in the page's own units; size is the page's.
 */
function g702Where(lines: { words: PlacedWord[] }[], found: G702Read, page: number, size: { w: number; h: number }): Partial<Record<G702Key | CoKey, FigureAt>> {
  const out: Partial<Record<G702Key | CoKey, FigureAt>> = {}
  const labels: [G702Key | CoKey, RegExp][] = [...G702_LABELS, ...CO_PAIRS.flatMap(([re, a, b]) => [[a, re], [b, re]] as [CoKey, RegExp][])]
  for (const [key, re] of labels) {
    const v = found[key]
    if (v == null || out[key]) continue
    for (const l of lines) {
      const text = l.words.map((w) => w.text).join(' ')
      const m = re.exec(text)
      if (!m) continue
      // The word the label ends in, by counting characters along the joined line.
      let at = 0, after = 0
      l.words.forEach((w, i) => { if (at < m.index + m[0].length) after = i + 1; at += w.text.length + 1 })
      // A change order deduction is the second figure after its label, the addition the first.
      const second = CO_PAIRS.some(([, , take]) => take === key)
      // The figure may be printed on the line or two under the label's words (the AIA form's line 9).
      const below = second ? [] : lines.slice(lines.indexOf(l) + 1, lines.indexOf(l) + 3).flatMap((x) => x.words)
      const figs = [...l.words.slice(after), ...below].filter((w) => { const f = figure(w.text.replace(/[Oo]/g, '0')); return !!f && !f.pct })
      const hit = second ? figs[1] : figs.find((w) => Math.abs(Math.abs(figure(w.text.replace(/[Oo]/g, '0'))!.n) - Math.abs(v)) < 0.005)
      if (hit) { out[key] = { page, x: hit.x / size.w, y: hit.y / size.h, w: hit.w / size.w, h: hit.h / size.h }; break }
    }
  }
  return out
}

/** The G702's lines by their printed labels, in the order they come; a scan runs words together. */
const G702_LABELS: [G702Key, RegExp][] = [
  // The AIA wording first in each, then what contractors' own forms and other standard forms call the same line.
  ['originalSum', /original\s*contract\s*(?:sum|amount|price|value)/i],
  ['changeOrders', /net\s*changes?\s*by\s*change\s*orders?|net\s*change\s*orders?|(?:approved\s*)?change\s*orders?\s*to\s*date|total\s*(?:approved\s*)?change\s*orders/i],
  ['contractSum', /contract\s*(?:sum|amount|price|value)\s*to\s*date|(?:revised|current|adjusted)\s*contract\s*(?:sum|amount|price|value)/i],
  ['completedAndStored', /total\s*(?:work\s*)?completed\s*(?:(?:and|&)\s*(?:materials?\s*)?stored|to\s*date)/i],
  ['retainageTotal', /total\s*retain(?:age|ed)|retainage\s*(?:held\s*)?to\s*date|(?<!(?:earned|completed)\s*)less\s*(?:total\s*)?retain(?:age|ed)/i],
  ['earnedLessRetainage', /total\s*(?:earned|completed)\s*less\s*retain(?:age|ed)/i],
  ['previousCertificates', /less\s*previous\s*(?:certificates?|payments?|applications?|billings?|requests?)|previous(?:ly)?\s*(?:certified|paid|billed)|less\s*amount\s*previously/i],
  ['due', /current\s*(?:payment|amount)\s*due|(?:net\s*)?amount\s*due\s*this|payment\s*due\s*this|amount\s*due\s*(?:for\s*)?(?:this\s*)?(?:application|request|period|estimate)/i],
  ['balanceToFinish', /balance\s*to\s*(?:finish|complete|completion)|remaining\s*contract\s*balance|balance\s*of\s*contract/i],
]

/**
 * The first dollar figure among a line's words after a label, as a scan gives them:
 * - "$8 000,000.00": a figure broken in two where a comma was lost is put back together;
 * - "7.295,431.00": a comma read as a full stop is still a thousands mark;
 * - "$854,226": a figure with no cents is whole dollars, not dollars with its point lost.
 */
function firstMoney(tokens: string[]): number | null {
  const clean = (tok: string) => tok.replace(/^[.:,]+|[.:,]+$/g, '')
  for (let i = 0; i < tokens.length; i++) {
    let t = clean(tokens[i])
    if (!t || /%/.test(t)) continue
    let digits = t.replace(/[Oo]/g, '0')
    const dollar = /\$/.test(t)
    if (!dollar && !/^\(?-?\d[\d.,]*[.,]\d\d\)?$/.test(digits)) continue
    // Broken after the first group: "$8" then "000,000.00".
    if (dollar && /^\$\d{1,3}$/.test(digits)) {
      const next = clean(tokens[i + 1] ?? '').replace(/[Oo]/g, '0')
      if (/^\d{3}(?:[.,]\d{3})*[.,]\d\d$/.test(next) || /^\d{3}(?:[.,]\d{3})+$/.test(next)) { digits += ',' + next; t = digits }
    }
    const hasCents = /[.,]\d\d\)?$/.test(digits)
    const f = figure(dollar ? '$' + digits.replace(/\$/g, '') : digits, hasCents)
    if (f && !f.pct) return f.n
  }
  return null
}

/** The cover sheet's own sums. Each: the first is the second less the third (line 1 is line 3 less line 2). */
const COVER_SUMS: [G702Key, G702Key, G702Key][] = [
  ['originalSum', 'contractSum', 'changeOrders'],
  ['earnedLessRetainage', 'completedAndStored', 'retainageTotal'],
  ['due', 'earnedLessRetainage', 'previousCertificates'],
  ['balanceToFinish', 'contractSum', 'earnedLessRetainage'],
]
const coverSumHolds = (v: G702Read, a: G702Key, b: G702Key, c: G702Key) =>
  v[a] != null && v[b] != null && v[c] != null && Math.abs(v[a]! - (v[b]! - v[c]!)) < 1.005

/**
 * A cover figure that rests on a picture's reading alone (`firm` says which do not), put right where it
 * is one digit away from what the cover's own sums require of it — every sum it stands in, to the cent.
 * "$2,507,795.92" read as …795.02 from a scan: lines 4 less 5, 7 plus 8, and 3 less 9 all say .92.
 * A figure the file's own words give is never touched: a contractor's own slip stays as printed.
 */
export function mendCover(v: G702Read, firm: (k: G702Key) => boolean): G702Read {
  const cents = (n: number) => Math.round(n * 100)
  const out: G702Read = { ...v }
  for (const k of [...new Set(COVER_SUMS.flat())]) {
    const had = out[k]
    if (had == null || firm(k)) continue
    const wants: number[] = []
    for (const [a, b, c] of COVER_SUMS) {
      if (![a, b, c].includes(k)) continue
      const [x, y, z] = [out[a], out[b], out[c]]
      if (k === a && y != null && z != null) wants.push(cents(y) - cents(z))
      else if (k === b && x != null && z != null) wants.push(cents(x) + cents(z))
      else if (k === c && x != null && y != null) wants.push(cents(y) - cents(x))
    }
    if (!wants.length || wants.some((w) => w !== wants[0]) || wants[0] === cents(had)) continue
    const p = String(Math.abs(cents(had))), q = String(Math.abs(wants[0]))
    if (p.length !== q.length || Math.sign(cents(had)) !== Math.sign(wants[0])) continue
    if ([...p].filter((d, i) => d !== q[i]).length === 1) out[k] = wants[0] / 100
  }
  return out
}

/** How many of the cover's own sums a reading satisfies, and whether any it could be held to is not satisfied. */
const coverSumsHeld = (v: G702Read) => COVER_SUMS.filter(([a, b, c]) => coverSumHolds(v, a, b, c)).length
/**
 * Whether a cover reading falls short of its own sums: one of them, with at least two of its three
 * figures read, does not hold. A cover with no figures read is not short — there is nothing to hold.
 */
export function coverShort(v: G702Read | undefined): boolean {
  if (!v) return false
  return COVER_SUMS.some(([a, b, c]) => [a, b, c].filter((k) => v[k] != null).length >= 2 && !coverSumHolds(v, a, b, c))
}

/** A cover reading one of whose own sums, with all three of its figures read, does not hold. */
export function coverBroken(v: G702Read | undefined): boolean {
  return !!v && COVER_SUMS.some(([a, b, c]) => v[a] != null && v[b] != null && v[c] != null && !coverSumHolds(v, a, b, c))
}

/**
 * One reading of a cover sheet laid over another (the file's own words over the picture's): the
 * first is taken wherever it has a figure, except where other figures make more of the cover's own
 * sums hold. A file's words are not always the contractor's typing — a scanner writes its own
 * reading into the file, and it can break a figure in pieces on several lines at once — so for each
 * line every figure either reading has for it is tried (and, given `beside`, every figure standing
 * by its label), and the mix holding the most sums with the fewest changes is used.
 */
export function mergeCover(first: G702Read, second: G702Read, beside: (CoverNear | undefined)[] = []): G702Read {
  const base: G702Read = { ...second, ...first }
  const keys = [...new Set(COVER_SUMS.flat())]
  const choices = keys.map((k) => {
    const all = [base[k], second[k], ...beside.flatMap((b) => b?.[k] ?? [])].filter((n): n is number => n != null)
    return [...new Set(all)].slice(0, 5)
  })
  if (choices.reduce((n, c) => n * Math.max(1, c.length), 1) > 300000) return base
  let best = base, held = coverSumsHeld(base), changed = 0
  const v: G702Read = { ...base }
  const walk = (i: number, n: number) => {
    if (i === keys.length) {
      const h = coverSumsHeld(v)
      if (h > held || (h === held && n < changed)) { best = { ...v }; held = h; changed = n }
      return
    }
    const k = keys[i]
    if (!choices[i].length) return walk(i + 1, n)
    for (const c of choices[i]) { v[k] = c; walk(i + 1, n + (c === base[k] ? 0 : 1)) }
    if (base[k] == null) delete v[k]; else v[k] = base[k]
  }
  walk(0, 0)
  return best
}

/**
 * The G702's figures, from the lines of text on its page: each label, and the first dollar figure
 * after it on the same line. The right half of the page (the certifications) shares those lines,
 * which is why it is the first figure after the label and not the last on the line.
 */
export function g702From(lines: string[]): G702Read { return coverRead(lines).out }
/** Beside each cover line's label, every dollar figure on its line and the two under it: what the line's figure could be. */
export function g702Near(lines: string[]): CoverNear { return coverRead(lines).beside }
export type CoverNear = Partial<Record<G702Key, number[]>>
function coverRead(lines: string[]): { out: G702Read; beside: CoverNear } {
  const out: G702Read = {}
  // The change order summary's two rows, each an addition and a deduction.
  const pairs: [RegExp, CoKey, CoKey][] = [
    [/previous\s*months/i, 'coPreviousAdditions', 'coPreviousDeductions'],
    [/approved\s*this\s*month/i, 'coThisAdditions', 'coThisDeductions'],
  ]
  const labelled: Partial<Record<G702Key, { line: number; after: number }>> = {}
  for (const line of lines) {
    for (const [label, add, take] of pairs) {
      if (out[add] != null) continue
      const m = label.exec(line)
      if (!m) continue
      const got: number[] = []
      for (const tok of line.slice(m.index + m[0].length).split(/\s+/)) {
        const t = tok.replace(/^[.:,]+|[.:,]+$/g, '').replace(/[Oo]/g, '0')
        if (!t || /%/.test(t) || !/\d/.test(t)) continue
        if (!/\$/.test(t) && !/^\(?-?[\d,]+[.,]\d\d\)?$/.test(t)) continue
        const f = figure(t)
        if (f && !f.pct) got.push(f.n)
        if (got.length === 2) break
      }
      if (got.length === 2) { out[add] = got[0]; out[take] = Math.abs(got[1]) }
    }
    for (const [key, label] of G702_LABELS) {
      if (out[key] != null) continue
      const m = label.exec(line)
      if (!m) continue
      const n = firstMoney(line.slice(m.index + m[0].length).split(/\s+/))
      if (n != null) out[key] = n
      labelled[key] = { line: lines.indexOf(line), after: m.index + m[0].length }
    }
    // 5a and 5b: "a. 5.00% of Completed Work $80,688.00" (or "of Completed Amount", "of Materials Stored", in either order) — the rate stands before the words, the amount after.
    for (const [label, amount, rate] of [[/of\s*completed\s*(?:work|amount)/i, 'retainageWork', 'rateWork'], [/of\s*(?:stored\s*materials?|materials?\s*stored)/i, 'retainageStored', 'rateStored']] as [RegExp, RetainageKey, RetainageKey][]) {
      if (out[amount] != null) continue
      const m = label.exec(line)
      if (!m) continue
      const n = firstMoney(line.slice(m.index + m[0].length).split(/\s+/))
      if (n != null) out[amount] = n
      const pct = /(\d{1,2}(?:[.,]\d{1,2})?)\s*%\s*$/.exec(line.slice(0, m.index).replace(/[Oo](?=[.,]?\d|\s*%)/g, '0'))
      if (pct) out[rate] = Number(pct[1].replace(',', '.'))
    }
  }
  // The form's own sums say when the figure taken for a label is not that label's. On the AIA form
  // line 9's figure is printed a line below its words, beside "(Line 3 less Line 6)", and the amount
  // certified stands on the words' own line across the page. Where a sum does not hold — or a figure
  // was not found — and one of the figures by a label, on its line or the two below, makes it hold,
  // that one is the label's.
  const near = (key: G702Key): number[] => {
    const at = labelled[key]
    if (!at) return []
    const found: number[] = []
    for (let i = at.line; i < Math.min(lines.length, at.line + 3); i++) {
      const text = i === at.line ? lines[i].slice(at.after) : lines[i]
      if (i > at.line && G702_LABELS.some(([, label]) => label.test(text))) break
      const tokens = text.split(/\s+/)
      for (let k = 0; k < tokens.length; k++) { const n = firstMoney(tokens.slice(k, k + 2)); if (n != null && !found.includes(n)) found.push(n) }
    }
    return found
  }
  for (const [a, b, c] of COVER_SUMS) {
    const holds = (v: G702Read) => coverSumHolds(v, a, b, c)
    if (holds(out) || [a, b, c].filter((k) => out[k] == null).length > 1) continue
    const fixes: [G702Key, number][] = []
    for (const key of [a, b, c]) {
      if (out[key] != null && [a, b, c].some((k) => out[k] == null)) continue // one is missing: only it is looked for
      for (const n of near(key)) if (n !== out[key] && holds({ ...out, [key]: n })) fixes.push([key, n])
    }
    if (fixes.length === 1) out[fixes[0][0]] = fixes[0][1]
  }
  const beside: CoverNear = {}
  for (const [key] of G702_LABELS) { const n = near(key); if (n.length) beside[key] = n }
  return { out, beside }
}

/**
 * A dollar figure a scanner's reading broke apart inside one word — "$2,556,6 15. 13", "$ 124.7 14.30",
 * or "$43 1.369.45 1" with the edge of the box it is printed in read as a digit — put back together.
 * Only where the pieces close up into a whole figure with cents; anything else is left as it is.
 */
export function mendMoney(text: string): string {
  const t = text.trim()
  if (!/^\$/.test(t) || !/\s/.test(t)) return text
  const whole = (x: string) => /^\$\d{1,3}(?:[.,]\d{3})*[.,]\d\d$/.test(x)
  const parts = t.split(/\s+/)
  const all = parts.join('')
  if (whole(all)) return all
  // A stray stroke at either end: the rule of a box, read as "1", "l" or "|".
  if (parts.length > 2 && /^[1lI|]$/.test(parts[parts.length - 1]) && whole(parts.slice(0, -1).join(''))) return parts.slice(0, -1).join('')
  return text
}
const mended = <T extends { words: PlacedWord[] }>(lines: T[]): T[] =>
  lines.map((l) => (l.words.some((w) => mendMoney(w.text) !== w.text) ? { ...l, words: l.words.map((w) => ({ ...w, text: mendMoney(w.text) })) } : l))

/** Where each of a cover's figures stands, looked for on every page by its label and its value. */
export function g702Places(pages: PlacedWord[][], sizes: ({ w: number; h: number } | null)[], found: G702Read): Partial<Record<G702Key | CoKey, FigureAt>> {
  let out: Partial<Record<G702Key | CoKey, FigureAt>> = {}
  pages.forEach((all, pi) => {
    const size = sizes[pi]
    const words = all.filter((w) => w.text.trim() && !JUNK.test(w.text.trim()))
    if (!size || !words.length) return
    out = { ...g702Where(mended(linesOf(words)), found, pi + 1, size), ...out }
  })
  return out
}

// ── words to figures ────────────────────────────────────────────────────────────────────────────

const JUNK = /^[|[\]{}_~—–\-=.,:;'"`‘’“”!()]+$/

/** A figure as the reader left it: grid rules stuck to its ends, O for 0, and so on. Null if not a figure. */
export function figure(raw: string, cents = true): { n: number; pct: boolean; dotless: boolean } | null {
  // (A box drawn round a figure is read as a stroke at its end: ] | } / \\ and the like.)
  let t = raw.trim().replace(/^[[|{]+(?=[\d$OoIl!(-])/, '').replace(/[\]|}f'/\\]+$/, '')
  const pct = /%\)?$/.test(t)
  t = t.replace(/%/g, '')
  const neg = /^\(.*\)$/.test(t) || /^-/.test(t) || /^\$-/.test(t)
  t = t.replace(/[()$\s-]/g, '')
  if (!t) return null
  // Letters a scan makes of digits, only where the token is otherwise digits.
  t = t.replace(/!/g, '1')
  const digitsish = t.replace(/[^0-9OoIl|SsB]/g, '')
  if (digitsish.length < t.replace(/[.,]/g, '').length) return null
  if (!/\d/.test(t)) {
    if (!/^[Oo0.,]+$/.test(t) || t.replace(/[.,]/g, '').length < 2) return null
  }
  t = t.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1').replace(/[Ss]/g, '5').replace(/B/g, '8')
  // The decimal point is the last separator with exactly two digits after it.
  const m = t.match(/^([\d.,]*?)[.,](\d{1,2})$/)
  let n: number, dotless = false
  if (m && (m[2].length === 2 || pct)) n = Number(m[1].replace(/[.,]/g, '') + '.' + m[2])
  else {
    const whole = t.replace(/[.,]/g, '')
    if (!/^\d+$/.test(whole)) return null
    // A figure with its point lost: the column prints cents, so the last two digits are cents.
    if (cents && !pct && whole.length >= 3) { n = Number(whole) / 100; dotless = true }
    else n = Number(whole)
  }
  if (!Number.isFinite(n)) return null
  return { n: neg ? -n : n, pct, dotless }
}

const isMoney = (t: string) => {
  const s = t.replace(/\s+/g, '').replace(/[\]|}[{f]+$/g, '').replace(/^[[|{]+/, '')
  return /^\(?-?\$?\s?-?[\dOo][\dOoIl,.]*[.,]\d\d\)?$/.test(s) || /^\(?-?\d[\d,.]*%\)?$/.test(s) || /^[Oo0]{2,4}%?$/.test(s)
}

const edgeless = (t: string) => t.replace(/\s+/g, '').replace(/[\]|}[{f]+$/g, '').replace(/^[[|{]+/, '')
/** A figure in whole dollars, told by its thousands: "28,932", "$1,247,335", "(2,500)". */
const isWholeMoney = (t: string) => /^\(?-?\$?-?\d{1,3}(,\d{3})+\)?$/.test(edgeless(t))
/** A bare whole number of up to three digits: a zero in a whole-dollar column, or a percent printed without its sign. */
const isPlainInt = (t: string) => /^\(?-?\d{1,3}\)?%?$/.test(edgeless(t))
/** Printed with cents. */
const hasCents = (t: string) => /[.,]\d\d\)?%?$/.test(edgeless(t))

const ITEM = /^([A-Za-z]{0,4}[-.]?)([\dOoIlSs]{1,4})([a-z]?|\.\d{1,2})[.)\]|:]*$/

function itemOf(text: string, inColumn = false): { shown: string; n: number | null } | null {
  const t = text.replace(/\s+/g, '').replace(/^[[|{]+/, '').replace(/!/g, '1')
  const m = t.match(ITEM)
  if (!m) return null
  // A word that happens to be letters a scan reads as digits ("Is", "So") is not a number —
  // unless it stands alone in the item column, where only numbers are printed.
  if (!inColumn && /^[A-Za-z]+$/.test(m[1] + m[2])) return null
  if (inColumn && m[1] && /^[A-Za-z]+$/.test(m[1] + m[2])) return null
  const digits = m[2].replace(/[Oo]/g, '0').replace(/[Il]/g, '1').replace(/[Ss]/g, '5')
  return { shown: m[1].toUpperCase() + String(Number(digits)) + m[3], n: m[1] || m[3] ? null : Number(digits) }
}

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0 }
// How far apart two figures may be and still be the same: a cent and a half, or — on a row with a
// column printed in whole dollars, whose figures may be rounded — a dollar.
let SLACK = 0.015
const WHOLE_SLACK = 1.01
const near = (a: number, b: number) => Math.abs(a - b) < SLACK

export interface Line { words: PlacedWord[]; y: number; h: number }

/** Words into lines, by where their middles sit. A scan's slight tilt is allowed for by chaining. */
export function linesOf(words: PlacedWord[]): Line[] {
  const h = median(words.map((w) => w.h)) || 1
  const sorted = [...words].sort((a, b) => (a.y + a.h / 2) - (b.y + b.h / 2))
  const lines: Line[] = []
  for (const w of sorted) {
    const cy = w.y + w.h / 2
    const last = lines[lines.length - 1]
    if (last && Math.abs(cy - last.y) < h * 0.55) { last.words.push(w); last.y = (last.y * (last.words.length - 1) + cy) / last.words.length }
    else lines.push({ words: [w], y: cy, h })
  }
  for (const l of lines) { l.words.sort((a, b) => a.x - b.x); l.words = closedUp(l.words, h) }
  return lines
}

/**
 * A figure a file's text gives in pieces that stand against each other — "108" then ",000.00",
 * "100" then ".00%", "12,5" then "00.00" — made one word again. Only pieces of digits and their
 * separators, closer than a figure's own digits are wide apart from a neighbouring column's, where
 * the left piece is unfinished or the right one starts at a separator, and the two together are
 * (the start of) one figure. Two whole figures side by side are never joined.
 */
function closedUp(words: PlacedWord[], h: number): PlacedWord[] {
  const piece = /^[$(]?[\dOo,.]*[\dOo,.%)]$/
  const start = /^[$(]?\d{1,3}(?:,\d{3})*(?:,\d{0,3})?(?:\.\d{0,2})?%?\)?$/
  const whole = /^[$(]?(?:\d{1,3}(?:,\d{3})*|\d+)(?:\.\d\d)?%?\)?$/
  const out: PlacedWord[] = []
  for (const w of words) {
    const last = out[out.length - 1]
    const a = last?.text.trim() ?? '', b = w.text.trim()
    if (last && piece.test(a) && piece.test(b) && /\d/.test(a + b) && w.x - (last.x + last.w) < h * 0.6 && w.x - (last.x + last.w) > -h * 0.3
      && (/^[,.]/.test(b) || /[,.]$/.test(a) || !whole.test(a)) && start.test(a + b)) {
      const y = Math.min(last.y, w.y)
      out[out.length - 1] = { ...last, text: a + b, y, w: w.x + w.w - last.x, h: Math.max(last.y + last.h, w.y + w.h) - y, ...(last.conf != null && w.conf != null ? { conf: Math.min(last.conf, w.conf) } : {}) }
    } else out.push(w)
  }
  return out
}

interface Column { r: number; maxW: number; pct: boolean; count: number;
  /** Its figures are printed without cents — whole dollars, or whole percents: read as written, and allowed a dollar's rounding. */
  whole?: boolean;
  /** Put where a layout says a column is, the reader having found none there: only what is plainly a figure is taken from it — on a scan an empty column has specks in it. */
  put?: boolean }

/** The columns of figures on a page, by where their right ends stack up. */
function columnsOf(lines: Line[], h: number): Column[] {
  const ends: { r: number; w: number; pct: boolean; cents: boolean }[] = []
  let figureLines = 0
  for (const l of lines) {
    // A row of figures has three that are plainly money — with cents, or in whole dollars with
    // their thousands. On such a row every number from the first of those on is in some column:
    // a zero or a small sum in a whole-dollar column, a percent printed without its sign. (What
    // stands before the first — the item's number, digits in its description — is not.)
    const money = l.words.filter((w) => isMoney(w.text) || isWholeMoney(w.text))
    if (money.length < 3) continue
    figureLines++
    const from = money[0].x
    for (const w of l.words) {
      const plain = !isMoney(w.text) && !isWholeMoney(w.text)
      if (plain && !(isPlainInt(w.text) && w.x >= from)) continue
      ends.push({ r: w.x + w.w - trailingJunk(w), w: w.w, pct: /%/.test(w.text), cents: hasCents(w.text) })
    }
  }
  if (figureLines < 2) return []
  ends.sort((a, b) => a.r - b.r)
  const groups: (typeof ends)[] = []
  for (const e of ends) {
    const g = groups[groups.length - 1]
    if (g && e.r - g[g.length - 1].r < h * 1.6) g.push(e)
    else groups.push([e])
  }
  return groups
    .filter((g) => g.length >= Math.max(2, figureLines * 0.25))
    .map((g) => ({
      r: median(g.map((e) => e.r)), maxW: Math.max(...g.map((e) => e.w)), pct: g.filter((e) => e.pct).length > g.length / 2, count: g.length,
      // Printed in whole dollars (or whole percents): fewer than half its figures carry cents.
      ...(g.filter((e) => e.cents).length < g.length / 2 ? { whole: true } : {}),
    }))
}

/** Width of grid-rule leftovers stuck on the end of a word ("0.00]"), so its true right end is used. */
function trailingJunk(w: PlacedWord): number {
  const m = w.text.match(/[\]|}[{f]+$/)
  return m && w.text.length > m[0].length ? (w.w * m[0].length) / w.text.length : 0
}

// ── a row's arithmetic ──────────────────────────────────────────────────────────────────────────

type Vals = Record<Fig, number | null>
const EQ: Record<Fig, [number, number]> = {
  // Coefficients in the two equations: G − D − E − F = 0 and H − C + G = 0.
  C: [0, -1], D: [-1, 0], E: [-1, 0], F: [-1, 0], G: [1, 1], H: [0, 1],
}
function residual(v: Record<Fig, number>): [number, number] {
  return [v.G - v.D - v.E - v.F, v.H - v.C + v.G]
}
const r2 = (n: number) => Math.round(n * 100) / 100

/** Every way of making the row add up by working out at most `most` of its figures from the rest. */
function solutions(v: Vals, most: number): { value: Record<Fig, number>; mended: Fig[] }[] {
  const out: { value: Record<Fig, number>; mended: Fig[] }[] = []
  const base = (u: Fig[]) => {
    const x = {} as Record<Fig, number>
    for (const k of FIGURES) x[k] = u.includes(k) ? 0 : (v[k] ?? ((k === 'E' || k === 'F') ? 0 : NaN))
    return x
  }
  const sets: Fig[][] = [[]]
  for (const a of FIGURES) sets.push([a])
  if (most >= 2) for (let i = 0; i < FIGURES.length; i++) for (let j = i + 1; j < FIGURES.length; j++) sets.push([FIGURES[i], FIGURES[j]])
  for (const u of sets) {
    if (u.length > most) continue
    // A figure that was not read at all must be among those worked out (blank E and F are nothing).
    if (FIGURES.some((k) => v[k] == null && k !== 'E' && k !== 'F' && !u.includes(k))) continue
    const x = base(u)
    const [p, q] = residual(x)
    if (u.length === 0) { if (near(p, 0) && near(q, 0)) out.push({ value: x, mended: [] }); continue }
    if (u.length === 1) {
      const [a, b] = EQ[u[0]]
      let val: number
      if (a && b) { val = -p / a; if (!near(-q / b, val)) continue }
      else if (a) { if (!near(q, 0)) continue; val = -p / a }
      else { if (!near(p, 0)) continue; val = -q / b }
      out.push({ value: { ...x, [u[0]]: r2(val) }, mended: u })
      continue
    }
    const [a1, b1] = EQ[u[0]], [a2, b2] = EQ[u[1]]
    const det = a1 * b2 - a2 * b1
    if (!det) continue
    const s = (-p * b2 + q * a2) / det, t = (-q * a1 + p * b1) / det
    out.push({ value: { ...x, [u[0]]: r2(s), [u[1]]: r2(t) }, mended: u })
  }
  return out
}

export interface Hint { C?: number; D?: number }

/**
 * The row's figures made to add up, mending as few as it can. Where the percent column was read
 * it chooses between equally small mendings; so does what the app already knows of the line.
 */
export function settle(read: Partial<Record<Col, number | null>>, hint: Hint = {}, dotless: Set<Fig> = new Set(), slack?: number): { value: Record<Fig, number>; mended: Fig[]; doubt?: string } {
  if (slack == null) return settleRow(read, hint, dotless)
  const was = SLACK
  SLACK = slack
  try { return settleRow(read, hint, dotless) } finally { SLACK = was }
}
function settleRow(read: Partial<Record<Col, number | null>>, hint: Hint, dotless: Set<Fig>): { value: Record<Fig, number>; mended: Fig[]; doubt?: string } {
  const v: Vals = { C: read.C ?? null, D: read.D ?? null, E: read.E ?? null, F: read.F ?? null, G: read.G ?? null, H: read.H ?? null }
  for (const most of [0, 1, 2]) {
    let found = solutions(v, most)
    if (!found.length) continue
    if (found.length > 1) {
      const score = (s: (typeof found)[number]) =>
        (read.pct != null && s.value.C ? (Math.abs(s.value.G / s.value.C * 100 - read.pct) < 0.02 ? 2 : 0) : 0)
        + (hint.C != null && near(s.value.C, hint.C) ? 2 : 0)
        + (hint.D != null && near(s.value.D, hint.D) ? 2 : 0)
        + s.mended.filter((k) => dotless.has(k) || v[k] == null).length
      const top = Math.max(...found.map(score))
      found = found.filter((s) => score(s) === top)
    }
    const ef = new Set(found.map((s) => `${s.value.E}|${s.value.F}`))
    const best = found[0]
    if (ef.size > 1) return { ...best, doubt: 'the figures on this row can be made to add up more than one way' }
    return best
  }
  const x = {} as Record<Fig, number>
  for (const k of FIGURES) x[k] = v[k] ?? (hint[k as 'C' | 'D'] ?? 0)
  return { value: x, mended: [], doubt: 'the figures on this row do not add up and could not be mended' }
}

// ── the table ───────────────────────────────────────────────────────────────────────────────────

type Roles = Partial<Record<Col, number>>

/** Which column is which: the reading of the columns under which the most rows add up. */
function rolesOf(cols: Column[], rows: (number | null)[][]): Roles | null {
  const money = cols.map((c, i) => ({ c, i })).filter((x) => !x.c.pct)
  let pct = cols.findIndex((c) => c.pct)
  if (money.length < 4) return null
  const close = (a: number, b: number, ...of: number[]) => Math.abs(a - b) < (of.some((i) => cols[i].whole) ? WHOLE_SLACK : 0.015)
  let best: { roles: Roles; score: number } | null = null
  const n = money.length
  const idx = money.map((m) => m.i)
  const pick = (k: number[]) => k.map((j) => idx[j])
  // C < (D) < E < (F) < G < H in reading order; F may be missing from a contractor's own form, and
  // so may D — a form that leaves "from previous" empty on a first application prints nothing there
  // at all, and no column is found (d === c: none).
  for (let c = 0; c < n; c++) for (let d = c; d < n; d++) for (let e = d + 1; e < n; e++)
    for (let f = e; f < n; f++) for (let g = f + 1; g < n; g++) for (let hh = g + 1; hh < n; hh++) {
      const hasF = f !== e, hasD = d !== c
      const [C, D, E, F, G, H] = pick([c, d, e, f, g, hh])
      let score = 0
      for (const r of rows) {
        const v = (i: number) => r[i] ?? 0
        const ff = hasF ? v(F) : 0, dd = hasD ? v(D) : 0
        if (r[C] == null && r[G] == null) continue
        if (close(v(G), dd + v(E) + ff, G, E, ...(hasD ? [D] : []), ...(hasF ? [F] : [])) && close(v(H), v(C) - v(G), H, C, G)) score += 1
      }
      // A form without a "from previous" column is believed only where its rows say so, most of them.
      if (!hasD && score < Math.max(2, rows.length * 0.6)) continue
      // Tie-breaks: the AIA order, and the percent column between G and H.
      const between = pct < 0 || (cols[G].r < cols[pct].r && cols[pct].r < cols[H].r)
      const tight = (hasD ? 1 : 0) + (hasF ? 1 : 0) + (between ? 1 : 0) + (hasD && d === c + 1 ? 0.5 : 0) + (g === f + 1 ? 0.5 : 0) + (hh === g + 1 ? 0.5 : 0)
      // Last of all, between readings the rows cannot tell apart — a change-order column of zeros beside
      // the previous column of zeros, the value before change orders beside the value after — the
      // columns nearest the work: the revised value, and the one headed previous.
      const nearest = (c + d) * 0.001
      const total = score * 10 + tight + nearest
      if (!best || total > best.score) {
        const roles: Roles = { C, E, G, H }
        if (hasD) roles.D = D
        if (hasF) roles.F = F
        if (pct >= 0) roles.pct = pct
        const after = idx.filter((i) => cols[i].r > cols[H].r)
        if (after.length) roles.I = after[0]
        best = { roles, score: total }
      }
    }
  // A percent column printed without the sign is told by what it says: the total as a share of
  // the scheduled value, row after row. (Found last, so a form with no such column loses nothing.)
  if (best && best.roles.pct == null) {
    const { C, G } = best.roles as Required<Pick<Roles, 'C' | 'G'>>
    const taken = new Set(Object.values(best.roles))
    let found = -1, most = 0
    cols.forEach((c, k) => {
      if (taken.has(k)) return
      const with_ = rows.filter((r) => r[C] != null && r[C]! > 0 && r[G] != null && r[k] != null)
      const fit = with_.filter((r) => Math.abs((r[G]! / r[C]!) * 100 - r[k]!) <= (c.whole ? 1.001 : 0.06)).length
      // Mostly zeros agree with anything: some row must be under way.
      if (with_.length >= 3 && fit >= with_.length * 0.8 && with_.some((r) => r[k]! > 0) && fit > most) { most = fit; found = k }
    })
    if (found >= 0) { pct = found; best.roles.pct = found; if (best.roles.I === found) { const after = idx.filter((i) => i !== found && cols[i].r > cols[best!.roles.H!].r); if (after.length) best.roles.I = after[0]; else delete best.roles.I } }
  }
  return best?.roles ?? null
}

/**
 * Figures read from a page's picture, put right from the words the file itself carries at the
 * same place. A printed PDF is read from its picture when its own words do not hold together —
 * a contractor who types a new figure over an old one leaves both in the file — and the picture
 * can mistake a digit (3,570.00 read as 3,670.00) anywhere on the page. The file's own figure is
 * exact, so where one stands alone under a figure the picture read, and the two are the same
 * length and all but the same, the file's is used. Where two of the file's words sit on top of
 * each other the figure was typed over, and the picture — what is seen on the page — stands.
 */
export function printedOver(
  seen: PlacedWord[], seenSize: { w: number; h: number },
  own: PlacedWord[], ownSize: { w: number; h: number },
): PlacedWord[] {
  const isFigure = (t: string) => /\d/.test(t) && /^[-($]*[\d.,]+[%)]*$/.test(t)
  const frac = (w: PlacedWord, s: { w: number; h: number }) => ({ x: w.x / s.w, y: w.y / s.h, w: w.w / s.w, h: w.h / s.h })
  const figures = own.filter((w) => isFigure(w.text)).map((w) => ({ text: w.text, ...frac(w, ownSize) }))
  const all = own.map((w) => frac(w, ownSize))
  const over = (a: Box, b: Box) =>
    Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
  // A figure of the file's with another of its words lying across it has been typed over.
  const alone = figures.filter((f) => all.filter((o) => over(f, o) > 0.2 * Math.min(f.w * f.h, o.w * o.h)).length === 1)
  return seen.map((w) => {
    if (!isFigure(w.text)) return w
    const b = frac(w, seenSize)
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2
    const under = alone.filter((f) => cx >= f.x && cx <= f.x + f.w && cy >= f.y - f.h * 0.5 && cy <= f.y + f.h * 1.5 && b.w > f.w * 0.6 && b.w < f.w * 1.6)
    if (under.length !== 1) return w
    const p = under[0].text
    if (p === w.text || p.length !== w.text.length) return w
    let differ = 0
    for (let i = 0; i < p.length; i++) if (p[i] !== w.text[i]) differ++
    return differ <= 2 ? { ...w, text: p } : w
  })
}

/** Read every page's table into rows. Pages with no table (the G702, insurance certificates) give none. */
export function readTable(pages: PlacedWord[][], sizes?: ({ w: number; h: number } | null)[], layout?: ReadLayout): TableRead {
  const columns: PageColumns[] = []
  let colsShown = false
  let nearest: TableRead['nearest']
  const rows: TableRow[] = []
  const wraps: TableRead['wraps'] = []
  let tablePages = 0, application: string | undefined, g702: G702Read | undefined, periodTo: string | undefined, appliedOn: string | undefined
  let g702At: TableRead['g702At']
  let g702Near: CoverNear | undefined
  let certAt: CertAt | undefined
  pages.forEach((all, pi) => {
    const words = all.filter((w) => w.text.trim() && !JUNK.test(w.text.trim()))
    if (!words.length) return
    const h = median(words.map((w) => w.h)) || 1
    const lines = linesOf(words)
    {
      const coverLines = mended(lines)
      const { out: found, beside } = coverRead(coverLines.map((l) => l.words.map((w) => w.text).join(' ')))
      if (Object.keys(found).length >= 3) {
        g702 = { ...found, ...g702 }
        g702Near = { ...beside, ...g702Near }
        const size = sizes?.[pi]
        if (size) g702At = { ...g702Where(coverLines, found, pi + 1, size), ...g702At }
        if (size && !certAt) certAt = certifyWhere(all, pi + 1, size)
      }
    }
    for (const l of lines) {
      const s = l.words.map((w) => w.text).join(' ')
      if (!periodTo) { const m = s.match(PERIOD_TO); if (m) periodTo = isoOf(m[1]) }
      if (!periodTo) { const m = s.match(PERIOD_TO_SCAN); if (m) periodTo = isoOfScan(m[1]) }
      if (!appliedOn) { const m = s.match(APPLIED_ON); if (m) appliedOn = isoOf(m[1]) }
      if (!appliedOn) { const m = s.match(APPLIED_ON_SCAN); if (m) appliedOn = isoOfScan(m[1]) }
    }
    if (!application) {
      for (const l of lines) {
        const s = l.words.map((w) => w.text).join(' ')
        // A scan's guess at "001" can be "oo I": letters for digits, and a gap. No application is number 0,
        // so a reading of 0 is no reading, and the next place the number is printed is tried.
        const m = s.match(APPLICATION_NO)
        const n = m ? Number(m[1].replace(/\s/g, '').replace(/[Oo]/g, '0').replace(/[Il]/g, '1')) : 0
        const inWords = n > 0 ? 0 : applicationInWords(s)
        if (n > 0 || inWords > 0) { application = String(n > 0 ? n : inWords); break }
      }
    }
    const cols = columnsOf(lines, h)
    // Columns someone showed the app: each is the column found nearest where it was shown, or one
    // put there where the reader found none.
    const shown = layout?.cols && sizes?.[pi] && Object.keys(layout.cols).length ? (Object.entries(layout.cols) as [Col, number][]) : null
    if (shown) {
      const width = sizes![pi]!.w
      const reach = Math.max(h * 2, width * 0.012)
      for (const [role, f] of shown) {
        if (!cols.some((c) => Math.abs(c.r - f * width) < reach)) cols.push({ r: f * width, maxW: median(cols.map((c) => c.maxW)) || h * 5, pct: role === 'pct', count: 0, put: true })
      }
      cols.sort((a, b) => a.r - b.r)
    }
    {
      // (For saying what went wrong where nothing is made out: the rows of figures on this page.)
      const figureRows = lines.filter((l) => l.words.filter((w) => isMoney(w.text) || isWholeMoney(w.text)).length >= 3).length
      if (figureRows > (nearest?.rows ?? 0)) nearest = { page: pi + 1, rows: figureRows, cols: cols.length }
    }
    if (cols.length < (shown ? 2 : 5)) return
    // Each column takes the words whose right end is at its edge, and no word that starts well
    // before its widest figure would — that is the description's text, digits and all.
    const tol = h * 0.9
    const widest = Math.max(...cols.map((c) => c.maxW))
    const textEdge = cols[0].r - widest * 1.25 - h
    const cellOf = (w: PlacedWord): number => {
      const r = w.x + w.w - trailingJunk(w)
      for (let k = 0; k < cols.length; k++) {
        const prev = k ? cols[k - 1].r + tol * 0.5 : -Infinity
        if (r > prev && r <= cols[k].r + tol) {
          // Only the first column has words (the description) to its left that are not figures.
          if (k === 0 && w.x < textEdge) return -1
          return k
        }
      }
      return -1
    }

    interface Raw { line: Line; cells: string[][]; rest: PlacedWord[] }
    const raws: Raw[] = []
    const orphans: { y: number; text: string }[] = []
    for (const l of lines) {
      const cells: string[][] = cols.map(() => [])
      const rest: PlacedWord[] = []
      for (const w of l.words) { const k = cellOf(w); if (k < 0) rest.push(w); else cells[k].push(w.text) }
      // A row of figures has at least three that are plainly money; a footer's years are not.
      const filled = cells.filter((c, k) => c.length && (isMoney(c.join('')) || isWholeMoney(c.join('')) || (cols[k].whole && !cols[k].pct && isPlainInt(c.join(''))))).length
      if (filled >= 3) raws.push({ line: l, cells, rest })
      else {
        const text = rest.filter((w) => w.x + w.w <= textEdge + h).map((w) => w.text).join(' ').trim()
        if (text) orphans.push({ y: l.y, text })
      }
    }
    if (raws.length < 2) return
    // A column put where a layout says, the reader having found none: whole dollars if what stands in it has no cents.
    for (const c of cols) if (c.put) { const k = cols.indexOf(c); const in_ = raws.map((r) => r.cells[k].join('')).filter(Boolean); if (in_.length && in_.filter(hasCents).length < in_.length / 2) c.whole = true }
    const values = raws.map((r) => r.cells.map((c, k) => {
      if (!c.length) return null
      if (cols[k].put && !isMoney(c.join('')) && !isWholeMoney(c.join('')) && !(cols[k].whole && isPlainInt(c.join('')))) return null
      // A column printed with cents: a figure without them has lost its point. One printed in whole dollars is read as written.
      const f = figure(c.map((t) => t.replace(/^[[|{]+/, '').replace(/[\]|}f!]+$/, '')).join(''), !cols[k].whole)
      return f ? f.n : null
    }))
    let roles: Roles | null
    if (shown) {
      const width = sizes![pi]!.w
      roles = {}
      for (const [role, f] of shown) {
        let best = 0
        cols.forEach((c, k) => { if (Math.abs(c.r - f * width) < Math.abs(cols[best].r - f * width)) best = k })
        roles[role] = best
      }
      // A page of the sheet has rows with a scheduled value or a total in the columns shown.
      const anchor = roles.C ?? roles.G
      if (anchor == null || values.filter((v) => v[anchor] != null).length < 2) return
      colsShown = true
    } else roles = rolesOf(cols, values)
    if (!roles) return
    tablePages++
    // A figure column printed in whole dollars: its rows are allowed a dollar's rounding.
    const rounded = FIGURES.some((k) => roles![k] != null && cols[roles![k]!].whole)
    // Figure columns the form does not have, by what was shown: worked out from the ones it has.
    // (Left to itself the reader may find no "from previous" column: worked out the same way.)
    const absent = shown ? FIGURES.filter((k) => roles![k] == null) : roles.D == null ? (['D'] as Fig[]) : []

    // The left edge of the item numbers: where the first word of most figure rows starts.
    const firstX = median(raws.map((r) => r.rest[0]?.x ?? Infinity).filter(Number.isFinite))
    // And its right edge: where clearly read item numbers end.
    const ends = raws.map((r) => r.rest[0]).filter((w) => w && w.x < firstX + h * 2.5 && itemOf(w.text)?.n != null).map((w) => w.x + w.w)
    const itemRight = ends.length ? median(ends) : firstX + h * 2
    const top = raws[0].line.y, bottom = raws[raws.length - 1].line.y
    raws.forEach((r, ri) => {
      const read: Partial<Record<Col, number | null>> = {}
      const dotless = new Set<Fig>()
      for (const [role, k] of Object.entries(roles) as [Col, number][]) {
        read[role] = values[ri][k]
        const joined = r.cells[k].join('')
        if (role !== 'pct' && role !== 'I' && !cols[k].whole && joined && !/[.,]\d\d\b/.test(joined.replace(/[\]|}f!]+$/, ''))) dotless.add(role as Fig)
      }
      const text = r.rest.filter((w) => w.x + w.w <= textEdge + h)
      let item: string | null = null
      // The item number is whatever stands in the item column — a scan may break it in two ("7 1").
      const inCol: PlacedWord[] = []
      while (text.length && text[0].x < firstX + h * 2.5 && text[0].x + text[0].w <= itemRight + h * 0.6) inCol.push(text.shift()!)
      if (inCol.length) {
        const it = itemOf(inCol.map((w) => w.text).join(''), true)
        if (it) item = it.shown
        else text.unshift(...inCol)
      }
      const name = text.map((w) => w.text).join(' ').replace(/^[[|{]+/, '').replace(/\s+/g, ' ').trim()
        // The item number read again at the start of the name ("59, Misc Flashings"), and scan specks.
        .replace(item ? new RegExp(`^${item.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[.,:;)\\]]*\\s+`) : /^$/, '').replace(/^[:;.,'`]+/, '')
      const whole = { ...read }
      if (absent.length) {
        const has = (k: Fig) => whole[k] != null
        if (absent.includes('F')) whole.F = 0
        if (absent.includes('E')) whole.E = has('G') && has('D') ? r2(whole.G! - whole.D! - (whole.F ?? 0)) : 0
        if (absent.includes('G') && has('D')) whole.G = r2(whole.D! + (whole.E ?? 0) + (whole.F ?? 0))
        if (absent.includes('D') && has('G')) whole.D = r2(whole.G! - (whole.E ?? 0) - (whole.F ?? 0))
        if (absent.includes('H') && has('C') && has('G')) whole.H = r2(whole.C! - whole.G!)
        if (absent.includes('C') && has('G') && has('H')) whole.C = r2(whole.G! + whole.H!)
      }
      const settled = settle(whole, {}, dotless, rounded ? WHOLE_SLACK : undefined)
      const s = absent.length ? { ...settled, mended: settled.mended.filter((k) => !absent.includes(k)) } : settled
      // Where it all is on the page, for pointing at it on the PDF.
      const pageSize = sizes?.[pi]
      const boxOf = (ws: PlacedWord[]): Box | undefined => {
        if (!pageSize || !ws.length) return undefined
        const x0 = Math.min(...ws.map((w) => w.x)), x1 = Math.max(...ws.map((w) => w.x + w.w)), y0 = Math.min(...ws.map((w) => w.y)), y1 = Math.max(...ws.map((w) => w.y + w.h))
        const f = (n: number) => Math.round(n * 1e4) / 1e4
        return { x: f(x0 / pageSize.w), y: f(y0 / pageSize.h), w: f((x1 - x0) / pageSize.w), h: f((y1 - y0) / pageSize.h) }
      }
      const at = boxOf(r.line.words)
      const cellsAt: Partial<Record<Col, Box>> = {}
      if (pageSize) for (const [role, k] of Object.entries(roles) as [Col, number][]) {
        const b = boxOf(r.line.words.filter((w) => cellOf(w) === k))
        if (b) cellsAt[role] = b
      }
      rows.push({
        ...(at ? { at, cellsAt } : {}),
        page: pi + 1, item, name, kind: /\btotals?\b/i.test(name) && !item ? 'total' : 'line',
        read, value: s.value, mended: s.mended, ...(s.doubt ? { doubt: s.doubt } : {}),
        text: [item, name, ...r.cells.map((c) => c.join(''))].filter(Boolean).join(' '), y: r.line.y,
      })
    })
    {
      const size = sizes?.[pi]
      if (size) columns.push({
        page: pi + 1, edges: cols.map((c) => c.r / size.w), widths: cols.map((c) => c.maxW / size.w), roles,
        top: (raws[0].line.y - h) / size.h, bottom: (raws[raws.length - 1].line.y + h) / size.h,
      })
    }
    // Lines of description with no figures: a name that runs onto two lines. Which row each
    // belongs to depends on which way the sheet wraps, decided against the schedule of values.
    const first = rows.length - raws.length
    // A numbered line with no figures of its own — a heading over the lines that follow ("25
    // Allowances") — where its number is the one missing between the rows either side of it.
    const heads: { after: number; row: TableRow }[] = []
    const wrapsFrom = wraps.length
    const numberOf = (k: number | null) => (k != null && rows[k].item && /^\d+$/.test(rows[k].item!) ? Number(rows[k].item) : null)
    for (const o of orphans) {
      if (o.y < top - h * 3 || o.y > bottom + h * 3) continue
      if (o.y < top && /\b(item|description|scheduled|application|previous|period|stored|completed|balance|retainage|value|work)\b/i.test(o.text)) continue
      let above: number | null = null, below: number | null = null
      for (let k = first; k < rows.length; k++) {
        if (rows[k].kind !== 'line') continue
        if (rows[k].y < o.y) above = k
        else if (below == null) below = k
      }
      // Across a page break the row above is the last line of the page before.
      if (above == null) for (let k = first - 1; k >= 0; k--) if (rows[k].kind === 'line') { above = k; break }
      const numbered = o.text.match(/^(\d{1,3})[.)]?\s+(\S.*)$/)
      const na = numberOf(above), nb = numberOf(below)
      if (numbered && o.y > top && !(na != null && nb != null && nb <= na + 1) && ((na != null && Number(numbered[1]) === na + 1) || (nb != null && Number(numbered[1]) === nb - 1))) {
        heads.push({ after: above ?? first - 1, row: { page: pi + 1, item: numbered[1], name: numbered[2].trim(), kind: 'line', read: {}, value: { C: 0, D: 0, E: 0, F: 0, G: 0, H: 0 }, mended: [], text: o.text, y: o.y } })
        continue
      }
      wraps.push({ text: o.text, above, below })
    }
    // Put in among the rows where they stand, the rows after them moving down one.
    for (const hd of [...heads].sort((a, b) => b.after - a.after)) rows.splice(hd.after + 1, 0, hd.row)
    if (heads.length) for (const w of wraps.slice(wrapsFrom)) {
      const moved = (k: number | null) => (k == null ? k : k + heads.filter((hd) => hd.after < k).length)
      w.above = moved(w.above); w.below = moved(w.below)
    }
  })

  // Rows that sum other rows, told by what they add up to as much as by what they are called: a
  // subtotal counted as a line would be counted twice, and a page's total is not the sheet's.
  {
    // On a sheet whose lines are numbered, a row with no number is looked at for what it adds up to.
    const numberedRows = rows.filter((r) => r.item).length
    const mostlyNumbered = numberedRows >= 3 && numberedRows >= rows.filter((r) => r.item || !/totals?\b/i.test(r.name)).length * 0.8
    const all: TableRow[] = [], since: TableRow[] = []
    const sumsTo = (r: TableRow, rs: TableRow[]) =>
      rs.length >= 2 && r.value.C > 0 && (['C', 'G', 'H'] as const).every((k) => near(r.value[k], r2(rs.reduce((t, x) => t + x.value[k], 0))))
    for (const r of rows) {
      if (r.item) { all.push(r); since.push(r); continue }
      const named = /\btotals?\b/i.test(r.name)
      const part = /sub-?\s*totals?|\b(?:page|sheet|section|division|phase)\s*totals?|carried\s*forward|brought\s*forward|totals?\s*(?:this|for)\s*(?:page|sheet|section)/i.test(r.name)
      const whole = sumsTo(r, all), some = since.length < all.length && sumsTo(r, since)
      if (part) r.kind = 'subtotal'
      else if (named) r.kind = !whole && some ? 'subtotal' : 'total'
      else if (mostlyNumbered && whole) r.kind = 'total'
      else if (mostlyNumbered && some) r.kind = 'subtotal'
      else { r.kind = 'line'; all.push(r); since.push(r); continue }
      since.length = 0
    }
  }

  // Line numbers in order: a number that breaks the run, between two that leave room for exactly
  // one, is that one.
  const numbered = rows.filter((r) => r.kind === 'line')
  const num = (r: TableRow | undefined) => (r?.item && /^\d+$/.test(r.item) ? Number(r.item) : null)
  for (let i = 0; i < numbered.length; i++) {
    const r = numbered[i]
    const prev = num(numbered[i - 1]), next = num(numbered[i + 1]), mine = num(r)
    if (prev != null && next === prev + 2 && mine !== prev + 1 && (r.item != null || itemlessLooksNumbered(r))) {
      r.item = String(prev + 1); r.itemFixed = true
    }
    // An item number read into the name, its own column having been missed: "59, Misc Flashings".
    if (r.item) r.name = r.name.replace(new RegExp(`^${r.item}[.,:;)\\]]*\\s+`), '')
  }
  // Stray letters a scan put in front of a number ("RN1" for 1), on a sheet numbered in plain
  // numbers: where the number left fits the run of its neighbours, the letters go.
  if (numbered.filter((r) => r.item && /^\d+$/.test(r.item)).length >= numbered.length * 0.8) {
    for (let i = 0; i < numbered.length; i++) {
      const m = numbered[i].item?.match(/^[A-Za-z]{1,4}[-.]?(\d{1,4})$/)
      if (!m) continue
      const d = Number(m[1]), prev = num(numbered[i - 1]), next = num(numbered[i + 1])
      if ((next != null && next === d + 1) || (prev != null && prev === d - 1)) { numbered[i].item = String(d); numbered[i].itemFixed = true }
    }
  }
  // What should be there and is not.
  const missing: string[] = []
  const seq = numbered.map(num).filter((n): n is number => n != null)
  for (let i = 1; i < seq.length; i++) {
    if (seq[i] > seq[i - 1] + 1 && seq[i] - seq[i - 1] < 25) for (let n = seq[i - 1] + 1; n < seq[i]; n++) missing.push(String(n))
  }

  // Grand totals: the last total row's figures against the lines' figures added up.
  const total = [...rows].reverse().find((r) => r.kind === 'total')
  const totals: TableRead['totals'] = []
  if (total) {
    for (const col of FIGURES) {
      const printed = total.read[col]
      if (printed == null) continue
      const added = r2(numbered.reduce((s, r) => s + r.value[col], 0))
      totals.push({ col, printed, added, agree: near(printed, added) })
    }
  }
  // Cover figures someone showed the app: the dollar figure at each place on the page shown.
  const placed: G702Key[] = []
  if (layout?.cover) {
    const money = pages.map((words, pi) => (sizes?.[pi] ? moneyOn(words, sizes[pi]!) : []))
    for (const [key, spot] of Object.entries(layout.cover) as [G702Key, { page: number; x: number; y: number }][]) {
      // Only on the page it was shown on: the same place on another page is some other figure.
      for (const pi of [spot.page - 1]) {
        const hit = (money[pi] ?? [])
          .filter((m) => Math.abs(m.box.x + m.box.w - spot.x) < 0.03 && Math.abs(m.box.y + m.box.h / 2 - spot.y) < 0.02)
          .sort((a, b) => Math.hypot(a.box.x + a.box.w - spot.x, (a.box.y + a.box.h / 2 - spot.y) * 2) - Math.hypot(b.box.x + b.box.w - spot.x, (b.box.y + b.box.h / 2 - spot.y) * 2))[0]
        if (!hit) continue
        g702 = { ...g702, [key]: hit.value }
        g702At = { ...g702At, [key]: { page: pi + 1, ...hit.box } }
        placed.push(key)
        break
      }
    }
  }
  return { rows, pages: tablePages, missing, totals, wraps, ...(columns.length ? { columns } : {}), ...(!tablePages && nearest ? { nearest } : {}),
    ...(layout ? { layout: { cols: colsShown, cover: placed } } : {}),
    ...(application ? { application } : {}), ...(g702 ? { g702 } : {}), ...(g702At ? { g702At } : {}), ...(g702Near ? { g702Near } : {}), ...(certAt ? { certAt } : {}),
    ...(periodTo ? { periodTo } : {}), ...(appliedOn ? { appliedOn } : {}) }
}

/** Every dollar figure on a page, with where it is — the places a cover sheet's line can be pointed at. */
export function moneyOn(words: PlacedWord[], size: { w: number; h: number }): MoneyAt[] {
  const out: MoneyAt[] = []
  const f = (n: number) => Math.round(n * 1e4) / 1e4
  for (const l of linesOf(words.filter((w) => w.text.trim() && !JUNK.test(w.text.trim())))) {
    for (let i = 0; i < l.words.length; i++) {
      const w = { ...l.words[i], text: mendMoney(l.words[i].text) }
      // A figure may be in two words: "$" then the number, or "$8" then "000,000.00".
      const next = l.words[i + 1]
      const lone = /^\$$/.test(w.text.trim())
      const split = /^\$\d{1,3}$/.test(w.text.trim()) && next && /^\d{3}[.,\d]*$/.test(next.text.trim())
      const tokens = lone || split ? [lone ? '$' + (next?.text ?? '') : w.text, ...(split ? [next!.text] : [])] : [w.text]
      const value = firstMoney(tokens)
      if (value == null) continue
      const ws = lone || split ? [w, next!].filter(Boolean) : [w]
      const x0 = Math.min(...ws.map((x) => x.x)), x1 = Math.max(...ws.map((x) => x.x + x.w)), y0 = Math.min(...ws.map((x) => x.y)), y1 = Math.max(...ws.map((x) => x.y + x.h))
      out.push({ value, box: { x: f(x0 / size.w), y: f(y0 / size.h), w: f((x1 - x0) / size.w), h: f((y1 - y0) / size.h) } })
      if (lone || split) i++
    }
  }
  return out
}

/** The columns of figures on any page, as the reader finds them — what a column's tag can be dropped on. Fractions of the page. */
export function columnsOn(words: PlacedWord[], size: { w: number; h: number }): { edges: number[]; widths: number[]; top: number; bottom: number } | null {
  const clean = words.filter((w) => w.text.trim() && !JUNK.test(w.text.trim()))
  if (!clean.length) return null
  const h = median(clean.map((w) => w.h)) || 1
  const lines = linesOf(clean)
  const cols = columnsOf(lines, h)
  if (!cols.length) return null
  const rows = lines.filter((l) => l.words.filter((w) => isMoney(w.text)).length >= 3)
  return {
    edges: cols.map((c) => c.r / size.w), widths: cols.map((c) => c.maxW / size.w),
    top: (rows[0].y - h) / size.h, bottom: (rows[rows.length - 1].y + h) / size.h,
  }
}

/** The layout a reading amounts to: where it took each column and each cover figure from. What the setup starts from. */
export function layoutOf(table: TableRead): ReadLayout {
  // Each column from the first page that has it: a column with nothing in it on the sheet's first
  // page (stored material, often) is not found there, and is on a later one.
  const cols: ReadLayout['cols'] = {}
  for (const page of table.columns ?? []) for (const [role, k] of Object.entries(page.roles) as [Col, number][]) cols[role] ??= page.edges[k]
  const cover: ReadLayout['cover'] = {}
  for (const [key] of G702_LABELS) {
    const at = table.g702At?.[key]
    if (at && table.g702?.[key] != null) cover[key] = { page: at.page, x: at.x + at.w, y: at.y + at.h / 2 }
  }
  return { cols, cover }
}

/**
 * A reading done over with a layout, from the same words: the sheet and the cover figures placed
 * by the layout are the new reading's; everything else — number, dates, the figures nobody placed,
 * where the certificate is signed — stays as the first reading had it.
 */
export function withLayout(base: TableRead, words: PlacedWord[][], sizes: ({ w: number; h: number } | null)[], layout: ReadLayout): TableRead {
  const t = readTable(words, sizes, layout)
  const g702: G702Read = { ...t.g702, ...base.g702 }
  const g702At = { ...t.g702At, ...base.g702At }
  for (const k of t.layout?.cover ?? []) { g702[k] = t.g702![k]; if (t.g702At?.[k]) g702At[k] = t.g702At[k] }
  // A table the layout does not fit — no rows — leaves the first reading's sheet standing.
  const sheet = t.pages > 0 && t.rows.some((r) => r.kind === 'line') ? t : { ...base, layout: t.layout }
  return {
    ...sheet, g702, g702At,
    ...(base.application ?? t.application ? { application: base.application ?? t.application } : {}),
    ...(base.periodTo ?? t.periodTo ? { periodTo: base.periodTo ?? t.periodTo } : {}),
    ...(base.appliedOn ?? t.appliedOn ? { appliedOn: base.appliedOn ?? t.appliedOn } : {}),
    ...(base.certAt ?? t.certAt ? { certAt: base.certAt ?? t.certAt } : {}),
    ...(base.scan ? { scan: true } : {}),
  }
}

/** The cover sheet's lines that can be placed, in the form's order, with the sums that tie them together. */
export const COVER_LINES: G702Key[] = G702_LABELS.map(([k]) => k)
export { COVER_SUMS }

/** A row with no number whose first word is junk the reader made of one. */
function itemlessLooksNumbered(r: TableRow): boolean {
  return !r.name || /^[^A-Za-z]{1,4}\s/.test(r.name)
}
