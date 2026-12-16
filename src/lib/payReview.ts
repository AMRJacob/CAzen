/**
 * Reviewing a contractor's application for payment.
 *
 * The contractor's PDF is the application. What was read off it — the continuation sheet row by
 * row, its grand total, the cover sheet's nine lines — is kept as it was printed, and three
 * questions are asked of it:
 *
 * - **Does the math check?** Each row, each column against its total, the cover sheet against the
 *   sheet and against itself.
 * - **Does it carry on from the application before?** "From previous" on each line, and line 7.
 * - **What is being billed this period?** The lines that moved, with how far along each says it
 *   is — which is what gets judged against the site.
 *
 * Nothing here needs a schedule of values kept apart from the PDF, so a job whose schedule is
 * rewritten along the way (a construction manager's, priced in stages) is read the same as any
 * other: what changed since the last application is listed, and that is all.
 *
 * Free of the database and of PDFs (`checks/payreview.test.ts`).
 */
import type { Box, G702Read, TableRead, TableRow } from './payTable.ts'
import { matchTable } from './payRead.ts'

export type SheetCol = 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'pct'

/** One line of the continuation sheet, as printed. */
export interface SheetRow {
  item: string | null
  name: string
  page?: number
  C: number; D: number; E: number; F: number; G: number; H: number
  /** % complete and retainage, where the sheet prints them. */
  pct?: number
  I?: number
  /** Where the row is on its page, and each of its figures (fractions of the page), for pointing at it on the PDF. */
  at?: Box
  cellsAt?: Partial<Record<SheetCol, Box>>
  /** The reader could not make the row out for certain; why. */
  unsure?: string
  /** The form prints no line number for this row; the one here was given by its place, and is what findings call it by. */
  numbered?: boolean
  /** The form gives only what is complete to date on this row: "from previous" is what the application before had complete, and "this period" the rest (`splitToDate`). */
  toDate?: boolean
  /** The schedule-of-values line this row is kept against, once filed. */
  id?: string
}

/** The cover sheet (G702) figures used here, by line. */
export type Cover = G702Read

export interface Sheet {
  /** Figures the reviewer corrected, by key (see `fixKey`), each with what the PDF read there — null where it read nothing. */
  fixed?: Record<string, number | null>
  rows: SheetRow[]
  /** The grand total row as printed. */
  total?: Partial<Record<SheetCol, number>>
  cover?: Cover
  /** Item numbers the run of numbers says should be there and were not read. */
  missing?: string[]
  /** Where the grand total row is, and each of its figures. */
  totalAt?: { page: number; at?: Box; cellsAt?: Partial<Record<SheetCol, Box>> }
  /** Where each cover sheet figure is. */
  coverAt?: Partial<Record<string, { page: number } & Box>>
}

/** A place on the PDF to point at. */
export interface Place extends Box { page: number }

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
const sum = (ns: number[]) => r2(ns.reduce((a, b) => a + b, 0))
/** Sheets are stated to the nearest dollar, so a dollar either way is rounding, not a mistake. */
const near = (a: number, b: number, tol = 1.005) => Math.abs(a - b) <= tol

const usd = (n: number) => {
  const cents = Math.round(n * 100)
  const p = cents % 100 === 0 ? 0 : 2
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: p, maximumFractionDigits: p })
}
const pc = (n: number) => `${(Math.round(n * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}%`

/** The sheet as a table read off a PDF has it: each figure as printed, or as its row's arithmetic gives it where it was not read. */
export function sheetFromTable(table: TableRead): Sheet {
  const lines = table.rows.filter((r) => r.kind === 'line')
  // Names that wrap onto a second line are joined the way the row matcher joins them.
  const named = matchTable(table, []).extra
  const val = (r: TableRow, c: 'C' | 'D' | 'E' | 'F' | 'G' | 'H') => r2(r.read[c] ?? r.value[c])
  const rows: SheetRow[] = lines.map((r, i) => ({
    item: r.item, name: named[i]?.name ?? r.name, page: r.page,
    C: val(r, 'C'), D: val(r, 'D'), E: val(r, 'E'), F: val(r, 'F'), G: val(r, 'G'), H: val(r, 'H'),
    ...(r.read.pct != null ? { pct: r.read.pct } : {}),
    ...(r.read.I != null ? { I: r2(r.read.I) } : {}),
    ...(r.toDate ? { toDate: true } : {}),
    ...(r.numbered ? { numbered: true } : {}),
    ...(r.at ? { at: r.at, ...(r.cellsAt ? { cellsAt: r.cellsAt } : {}) } : {}),
    // A row whose figures were all read is left to the arithmetic to speak for; only one with a figure missing is in doubt.
    ...(r.doubt && (['C', 'D', 'E', 'F', 'G', 'H'] as const).some((c) => r.read[c] == null) ? { unsure: r.doubt } : {}),
  }))
  const t = [...table.rows].reverse().find((r) => r.kind === 'total')
  const total = t ? Object.fromEntries(Object.entries(t.read).filter(([, v]) => v != null)) as Sheet['total'] : undefined
  // Only a picture is misread; words the PDF carries are the contractor's own figures.
  if (total && table.scan) mendFromTotals(rows, total)
  return {
    rows, ...(total ? { total } : {}), ...(table.g702 ? { cover: table.g702 } : {}), ...(table.missing.length ? { missing: table.missing } : {}),
    ...(t?.at ? { totalAt: { page: t.page, at: t.at, ...(t.cellsAt ? { cellsAt: t.cellsAt } : {}) } } : {}),
    ...(table.g702At ? { coverAt: table.g702At } : {}),
  }
}

/**
 * Rows a form gives only "complete to date" for (change orders on the state's periodic pay estimate),
 * divided into from-previous and this-period by the application before: what it had complete on the
 * row is "from previous"; the rest is this period's. With no application before, all of it is this
 * period's. The grand total's two columns move by the same amounts, so the sheet's own sums go on
 * holding. Doing it again changes nothing.
 */
export function splitToDate(sheet: Sheet, before: SheetRow[] | null | undefined): Sheet {
  if (!sheet.rows.some((r) => r.toDate)) return sheet
  const pair = before ? pairRows(sheet.rows, before) : []
  let moved = 0
  const rows = sheet.rows.map((r, i) => {
    if (!r.toDate) return r
    const was = before && pair[i] >= 0 ? before[pair[i]].G : 0
    const D = r2(was), E = r2(r.G - r.F - D)
    moved = r2(moved + (E - r.E))
    return D === r.D && E === r.E ? r : { ...r, D, E }
  })
  if (!moved) return rows.every((r, i) => r === sheet.rows[i]) ? sheet : { ...sheet, rows }
  const total = sheet.total ? { ...sheet.total, ...(sheet.total.D != null ? { D: r2(sheet.total.D - moved) } : {}), ...(sheet.total.E != null ? { E: r2(sheet.total.E + moved) } : {}) } : undefined
  return { ...sheet, rows, ...(total ? { total } : {}) }
}

/**
 * A figure a scan misread, put right by the sheet itself. A row whose arithmetic fails has one
 * figure wrong; the column that figure is in then fails to add up to its printed total by exactly
 * the same amount. Where a row and a column agree like that on which figure it is and what it
 * should be, it was the reading, not the contractor — a contractor's own slip breaks the row or
 * the column, not both by the same dollar. Anything else is left for the checks to report.
 */
function mendFromTotals(rows: SheetRow[], total: NonNullable<Sheet['total']>): void {
  type K = 'C' | 'D' | 'E' | 'F' | 'G' | 'H'
  const off = (k: K) => (total[k] == null ? null : r2(total[k]! - sum(rows.map((r) => r[k]))))
  for (const r of rows) {
    if (r.unsure) continue
    const okG = near(r.D + r.E + r.F, r.G), okH = near(r.C - r.G, r.H)
    if (okG && okH) continue
    const tries: [K, number][] = !okG
      ? [['G', r.D + r.E + r.F], ['D', r.G - r.E - r.F], ['E', r.G - r.D - r.F], ['F', r.G - r.D - r.E]]
      : [['H', r.C - r.G], ['C', r.H + r.G]]
    for (const [k, v] of tries) {
      const gap = off(k)
      if (gap == null || near(gap, 0) || !near(gap, v - r[k])) continue
      r[k] = r2(v)
      break
    }
  }
}

// ── the checks ──

export interface Issue {
  /**
   * math: the application does not add up. carry: it does not follow the one before. read: the
   * reader could not be sure. note: worth knowing, but no dollar is wrong — the money comes to the
   * same either way.
   */
  kind: 'math' | 'carry' | 'read' | 'note'
  text: string
  /** On a retainage finding: the one round rate the application itself holds on everything, where it differs from the contract's — the contract's rate may be what is wrong. */
  rate?: number
  /** What it is about, where its wording carries figures that may be worded differently later: what an ignored finding is remembered by. */
  topic?: string
  /** The figures behind it, for whoever wants them. */
  detail?: string
  /** Rows the issue is about, as indexes into the sheet's rows. */
  rows?: number[]
  /** The page of the PDF to look at. */
  page?: number
  /** The grand total's columns the issue is about, and the cover sheet lines. */
  totals?: SheetCol[]
  cover?: string[]
}

// Room around what is pointed at, so the box frames the figures instead of sitting on them.
const pad = (b: Box, page: number, by = 0.008): Place => ({ page, x: Math.max(0, b.x - by), y: Math.max(0, b.y - by), w: b.w + by * 2, h: b.h + by * 2 })

/**
 * Where an issue shows on the PDF: the rows it names (the whole line, so the description is in the
 * box with the figures), the figures of the grand total it is about, and the cover sheet lines.
 * Empty for an application read before places were kept — then only the page is known.
 */
export function placesOf(issue: Issue, sheet: Sheet): Place[] {
  const out: Place[] = []
  for (const i of issue.rows ?? []) { const r = sheet.rows[i]; if (r?.at && r.page) out.push(pad(r.at, r.page)) }
  for (const k of issue.totals ?? []) { const b = sheet.totalAt?.cellsAt?.[k]; if (b && sheet.totalAt) out.push(pad(b, sheet.totalAt.page)) }
  for (const k of issue.cover ?? []) { const b = sheet.coverAt?.[k]; if (b) out.push(pad(b, b.page)) }
  return out
}

const label = (r: SheetRow) => (r.item ? `Line ${r.item}` : `“${r.name}”`)
const list = (rs: SheetRow[]) => {
  const names = rs.map((r) => r.item ?? `“${r.name}”`)
  const shown = names.slice(0, 6).join(', ')
  return `${rs.length === 1 ? (rs[0].item ? 'Line' : '') : 'Lines'} ${shown}${names.length > 6 ? ` and ${names.length - 6} more` : ''}`.trim()
}

/** The cover sheet with what it leaves out worked from what it has, so a figure the reader missed is not a figure in doubt. */
export function coverOf(sheet: Sheet): Required<Pick<Cover, 'contractSum' | 'completedAndStored' | 'retainageTotal' | 'earnedLessRetainage' | 'due'>> & Cover {
  const c = sheet.cover ?? {}
  const colSum = (k: 'C' | 'G') => sum(sheet.rows.map((r) => r[k]))
  const contractSum = c.contractSum ?? sheet.total?.C ?? colSum('C')
  const completedAndStored = c.completedAndStored ?? sheet.total?.G ?? colSum('G')
  const retainageTotal = c.retainageTotal ?? sheet.total?.I ?? sum(sheet.rows.map((r) => r.I ?? 0))
  const earnedLessRetainage = c.earnedLessRetainage ?? r2(completedAndStored - retainageTotal)
  const previousCertificates = c.previousCertificates ?? (c.due != null ? r2(earnedLessRetainage - c.due) : undefined)
  const due = c.due ?? r2(earnedLessRetainage - (previousCertificates ?? 0))
  return { ...c, contractSum, completedAndStored, retainageTotal, earnedLessRetainage, due, ...(previousCertificates != null ? { previousCertificates } : {}) }
}

/** The retainage the contract holds: each rate that can be in force on completed work (the base rate and any stepped ones), and the rate on stored material — percent. */
export interface Rates { work: number[]; stored: number }

/** Does the application add up, on its own terms? */
export function checkMath(sheet: Sheet, rates?: Rates): Issue[] {
  const out: Issue[] = []
  const rows = sheet.rows
  const idx = (rs: SheetRow[]) => rs.map((r) => rows.indexOf(r))
  const at = (rs: SheetRow[]) => ({ rows: idx(rs), ...(rs[0]?.page ? { page: rs[0].page } : {}) })

  const unsure = rows.filter((r) => r.unsure)
  if (unsure.length) out.push({ kind: 'read', text: `${list(unsure)} couldn’t be read for certain — check ${unsure.length === 1 ? 'it' : 'them'} against the PDF.`, ...at(unsure) })
  if (sheet.missing?.length) out.push({ kind: 'read', text: `Line${sheet.missing.length === 1 ? '' : 's'} ${sheet.missing.join(', ')} couldn’t be read from the PDF.` })

  const sure = rows.filter((r) => !r.unsure)
  const badG = sure.filter((r) => !near(r.D + r.E + r.F, r.G))
  for (const r of badG.slice(0, 4)) out.push({ kind: 'math', text: `${label(r)}: previous ${usd(r.D)} + this period ${usd(r.E)} + stored ${usd(r.F)} is ${usd(r2(r.D + r.E + r.F))}, not the ${usd(r.G)} shown as completed and stored.`, ...at([r]) })
  if (badG.length > 4) out.push({ kind: 'math', text: `${list(badG.slice(4))}: completed and stored isn’t previous + this period + stored.`, ...at(badG.slice(4)) })
  const badH = sure.filter((r) => !badG.includes(r) && !near(r.C - r.G, r.H))
  if (badH.length) out.push({ kind: 'math', text: `${list(badH)}: balance to finish isn’t scheduled value less completed and stored${badH.length === 1 ? ` (${usd(r2(badH[0].C - badH[0].G))}, shown as ${usd(badH[0].H)})` : ''}.`, ...at(badH) })
  // A sheet that prints its percents whole — every one of them — is right to within the percent it rounds or cuts to.
  const pcts = sure.filter((r) => r.pct != null && r.C > 0)
  const wholePct = pcts.length > 0 && pcts.every((r) => Number.isInteger(r.pct))
  const badP = pcts.filter((r) => Math.abs(r.pct! - (r.G / r.C) * 100) > (wholePct ? 1.0001 : 0.06))
  if (badP.length) out.push({ kind: 'math', text: `${list(badP)}: % complete isn’t completed ÷ scheduled${badP.length === 1 ? ` (${pc((badP[0].G / badP[0].C) * 100)}, shown as ${pc(badP[0].pct!)})` : ''}.`, ...at(badP) })
  // (A row with no scheduled value and no work — material stored, listed apart from the schedule — is not a line billed past its value.)
  const over = sure.filter((r) => r.G > r.C + 1.005 && r.C >= 0 && !(r.C === 0 && r.D === 0 && r.E === 0 && r.F > 0))
  if (over.length) out.push({ kind: 'math', text: `${list(over)} ${over.length === 1 ? 'is' : 'are'} billed past ${over.length === 1 ? 'its' : 'their'} scheduled value${over.length === 1 ? ` (${usd(over[0].G)} of ${usd(over[0].C)})` : ''}.`, ...at(over) })

  // Each column against the total the sheet prints.
  const t = sheet.total
  if (t) {
    const off = (['C', 'D', 'E', 'F', 'G', 'H', 'I'] as const)
      .filter((k) => t[k] != null && (k !== 'I' || rows.some((r) => r.I != null)))
      .map((k) => ({ k, printed: t[k]!, added: sum(rows.map((r) => r[k] ?? 0)) }))
      .filter((x) => !near(x.printed, x.added))
    const e = off.find((x) => x.k === 'E'), f = off.find((x) => x.k === 'F')
    // Stored material on the rows that the totals count as work in place (or the other way).
    if (e && f && near(e.printed - e.added, f.added - f.printed)) {
      const moved = r2(f.added - f.printed)
      // Which rows: the ones carrying stored material, when it is stored material the totals leave out.
      const exact = moved > 0 ? rows.filter((r) => r.F > 0) : []
      // The dollars due are right either way, but the sheet's stored-material total is not what its
      // rows say — and stored material is its own thing to verify — so it is counted as a finding.
      const who = exact.length && exact.length <= 8 ? list(exact) : 'The rows'
      const one = exact.length === 1
      out.push({
        kind: 'math',
        text: moved > 0
          ? `Stored material: ${who.replace(/^L/, 'l').replace(/^The rows/, 'the rows')} ${one ? 'lists' : 'list'} ${usd(f.added)} as stored, but the grand total row shows ${usd(f.printed)} stored — ${near(f.printed, 0) ? 'it is' : `${usd(moved)} of it is`} counted in work this period instead.`
          : `Stored material: the grand total row shows ${usd(f.printed)} stored, but the rows list ${usd(f.added)} — the other ${usd(-moved)} is in work this period on the rows.`,
        totals: ['E', 'F'],
        detail: `Column totals as printed — this period ${usd(e.printed)}, stored ${usd(f.printed)}; as the rows add up — this period ${usd(e.added)}, stored ${usd(f.added)}. The total completed and stored (${usd(t.G ?? sum(rows.map((r) => r.G)))}) and the amount due come out the same either way.`,
        ...at(exact.length <= 8 ? exact : []),
      })
      off.splice(off.indexOf(e), 1); off.splice(off.indexOf(f), 1)
    }
    for (const x of off) out.push({ kind: 'math', totals: [x.k], text: `${COL[x.k]}: the rows add up to ${usd(x.added)}; the grand total shows ${usd(x.printed)} (${usd(Math.abs(r2(x.printed - x.added)))} ${x.printed > x.added ? 'more' : 'less'}).` })
  }

  // The cover sheet against the continuation sheet, and against itself.
  const c = sheet.cover
  if (c) {
    const say = (ok: boolean, text: string, cover: string[] = [], totals: SheetCol[] = []) => { if (!ok) out.push({ kind: 'math', text, page: 1, cover, totals }) }
    const totalOf = (k: 'C' | 'G' | 'I') => t?.[k] ?? sum(rows.map((r) => r[k] ?? 0))
    if (c.originalSum != null && c.changeOrders != null && c.contractSum != null)
      say(near(c.originalSum + c.changeOrders, c.contractSum), `Cover sheet: line 1 ${usd(c.originalSum)} + line 2 ${usd(c.changeOrders)} is ${usd(r2(c.originalSum + c.changeOrders))}, not the ${usd(c.contractSum)} on line 3.`, ['originalSum', 'changeOrders', 'contractSum'])
    if (c.contractSum != null && rows.length) say(near(c.contractSum, totalOf('C')), `Cover sheet line 3 (contract sum ${usd(c.contractSum)}) isn’t the continuation sheet’s scheduled values (${usd(totalOf('C'))}).`, ['contractSum'], ['C'])
    if (c.completedAndStored != null && rows.length) say(near(c.completedAndStored, totalOf('G')), `Cover sheet line 4 (${usd(c.completedAndStored)}) isn’t the continuation sheet’s completed and stored (${usd(totalOf('G'))}).`, ['completedAndStored'], ['G'])
    if (c.retainageTotal != null && (t?.I != null || rows.some((r) => r.I != null))) say(near(c.retainageTotal, totalOf('I')), `Cover sheet line 5 (retainage ${usd(c.retainageTotal)}) isn’t the continuation sheet’s retainage (${usd(totalOf('I'))}).`, ['retainageTotal'], ['I'])
    if (c.completedAndStored != null && c.retainageTotal != null && c.earnedLessRetainage != null)
      say(near(c.completedAndStored - c.retainageTotal, c.earnedLessRetainage), `Cover sheet: line 4 less line 5 is ${usd(r2(c.completedAndStored - c.retainageTotal))}, not the ${usd(c.earnedLessRetainage)} on line 6.`, ['completedAndStored', 'retainageTotal', 'earnedLessRetainage'])
    if (c.earnedLessRetainage != null && c.previousCertificates != null && c.due != null)
      say(near(c.earnedLessRetainage - c.previousCertificates, c.due), `Cover sheet: line 6 less line 7 is ${usd(r2(c.earnedLessRetainage - c.previousCertificates))}, not the ${usd(c.due)} on line 8.`, ['earnedLessRetainage', 'previousCertificates', 'due'])
    if (c.contractSum != null && c.earnedLessRetainage != null && c.balanceToFinish != null)
      say(near(c.contractSum - c.earnedLessRetainage, c.balanceToFinish), `Cover sheet: line 3 less line 6 is ${usd(r2(c.contractSum - c.earnedLessRetainage))}, not the ${usd(c.balanceToFinish)} on line 9.`, ['contractSum', 'earnedLessRetainage', 'balanceToFinish'])
  }

  // Retainage held against what the contract's rates come to on the work and stored material shown.
  const full = coverOf(sheet)
  const work = (rates?.work ?? []).filter((x) => Number.isFinite(x))
  if (rates && work.length && full.completedAndStored > 0 && (c?.retainageTotal != null || t?.I != null || rows.some((r) => r.I != null))) {
    const stored = t?.F ?? sum(rows.map((r) => r.F))
    const at = (rate: number) => r2(((full.completedAndStored - stored) * rate) / 100 + (stored * rates.stored) / 100)
    const lo = at(Math.min(...work)), hi = at(Math.max(...work))
    // Rounded line by line and month by month, it drifts by dollars; a wrong rate is off by far more.
    const tol = full.completedAndStored * 0.0005 + rows.length
    if (full.retainageTotal < lo - tol || full.retainageTotal > hi + tol) {
      const held = (full.retainageTotal / full.completedAndStored) * 100
      // A sheet with its own retainage column shows which lines carry none — where to look, and why
      // the total falls short — and whether the ones that do carry it are at the contract's rate.
      const done = rows.filter((r) => r.G > 0)
      const without = done.filter((r) => !((r.I ?? 0) > 0)), on = done.filter((r) => (r.I ?? 0) > 0)
      const perLine = rows.some((r) => r.I != null) && on.length > 0 && without.length > 0
      const ratesOn = [...new Set(on.map((r) => Math.round((r.I! / r.G) * 1000) / 10))]
      const none = usd(sum(without.map((r) => r.G)))
      const expected = `At the contract’s ${work.length > 1 && lo !== hi ? `${pc(Math.min(...work))}–${pc(Math.max(...work))}` : pc(work[0])}${stored > 0.005 ? ` on work and ${rates.stored ? pc(rates.stored) : '0%'} on stored material` : ''} it comes to ${lo === hi ? usd(lo) : `${usd(lo)}–${usd(hi)}`}.`
      out.push(perLine ? {
        kind: 'math', topic: 'retainage', rows: without.map((r) => rows.indexOf(r)), cover: ['retainageTotal'],
        text: `Retainage: none is held on ${without.length <= 10 ? list(without).replace(/^L/, 'l') : `${without.length} of the ${done.length} lines with work to date`} — ${none} of the ${usd(full.completedAndStored)} completed and stored.`,
        detail: `Held: ${usd(full.retainageTotal)}, on ${on.length <= 10 ? list(on).replace(/^L/, 'l') : `${on.length} lines`}${ratesOn.length === 1 ? ` at ${pc(ratesOn[0])} of each` : ''}. ${expected}`,
      } : {
        kind: 'math', topic: 'retainage', page: 1, cover: ['retainageTotal', 'completedAndStored'],
        text: `Retainage held is ${usd(full.retainageTotal)} — ${pc(held)} of the work to date. ${expected}`,
        // Held at one round rate on everything (5.00%, 7.5%): offered as the contract's rate.
        ...(held > 0 && held <= 20 && Math.abs(held - Math.round(held * 4) / 4) < 0.02 ? { rate: Math.round(held * 4) / 4 } : {}),
      })
    }
  }
  return out
}

const COL: Record<'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I', string> = {
  C: 'Scheduled value', D: 'From previous', E: 'This period', F: 'Stored', G: 'Completed and stored', H: 'Balance to finish', I: 'Retainage',
}

// ── against the application before ──

const norm = (s: string | null | undefined) => (s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
const sameItem = (a: string | null, b: string | null) => !!a && !!b && norm(a).replace(/^0+(?=\d)/, '') === norm(b).replace(/^0+(?=\d)/, '')
/**
 * The description to show for a row kept against a schedule line. A scanner's reading breaks words
 * apart ("Structura l Stee l"), mistakes letters ("Aoo li ances") and the reader may keep part of a
 * description that wraps, or a neighbour's wrapped line with it — so where the row and the line have
 * the same number and the letters read are plainly the line's (all of them, a run of them, or mostly
 * the same pairs of letters), the schedule's own spelling stands. A line renamed keeps the words read.
 */
export function scheduleName(read: string, item: string | null, line: { item_no: string | null; description: string }): string {
  if (!line.description || read === line.description || !sameItem(item, line.item_no)) return read
  const a = norm(read), b = norm(line.description)
  if (a.length < 3 || b.length < 3) return read
  if (a === b || b.includes(a)) return line.description
  const pairs = (t: string) => { const m = new Map<string, number>(); for (let i = 0; i < t.length - 1; i++) { const k = t.slice(i, i + 2); m.set(k, (m.get(k) ?? 0) + 1) } return m }
  const pa = pairs(a), pb = pairs(b)
  let shared = 0
  for (const [k, n] of pa) shared += Math.min(n, pb.get(k) ?? 0)
  return (2 * shared) / (a.length - 1 + b.length - 1) >= 0.6 ? line.description : read
}

/** How alike two descriptions are, 0 to 1, by the words they share. */
function alike(a: string, b: string): number {
  const wa = new Set(a.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)), wb = new Set(b.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean))
  if (!wa.size || !wb.size) return 0
  let n = 0
  for (const w of wa) if (wb.has(w)) n++
  return n / Math.max(wa.size, wb.size)
}

/**
 * Each row of this sheet paired with its row on the sheet before: by item number where the
 * description still fits, otherwise by description — so a schedule renumbered or added to between
 * applications is still followed line by line. -1 where a row is new.
 */
export function pairRows(now: SheetRow[], before: SheetRow[]): number[] {
  const taken = new Set<number>()
  const out = now.map(() => -1)
  // A row before with no value and nothing on it — a line added to the schedule later, or added by
  // mistake — is only paired once every row with something on it has had its turn: a line with
  // money on it carries on from the line that had the money, whatever else shares its number or words.
  const blank = (b: SheetRow) => !b.C && !b.D && !b.E && !b.F && !b.G
  for (const open of [(b: SheetRow) => !blank(b), () => true]) {
    const free = (b: SheetRow, j: number) => !taken.has(j) && open(b)
    now.forEach((r, i) => {
      if (out[i] >= 0) return
      const k = before.findIndex((b, j) => free(b, j) && sameItem(r.item, b.item) && (norm(r.name) === norm(b.name) || alike(r.name, b.name) >= 0.5))
      if (k >= 0) { out[i] = k; taken.add(k) }
    })
    // Same words, another number: the nearest one not yet taken, in order.
    now.forEach((r, i) => {
      if (out[i] >= 0) return
      const k = before.findIndex((b, j) => free(b, j) && norm(r.name) === norm(b.name) && norm(r.name) !== '')
      if (k >= 0) { out[i] = k; taken.add(k) }
    })
    // What is left with the same number: a line renamed where it stands (or its words misread, or
    // cut short at the foot of a page) — its completed work carries on, or its scheduled value is the same.
    now.forEach((r, i) => {
      if (out[i] >= 0) return
      const k = before.findIndex((b, j) => free(b, j) && sameItem(r.item, b.item) && (near(r.D, b.D + b.E) || (!!r.C && near(r.C, b.C))))
      if (k >= 0) { out[i] = k; taken.add(k) }
    })
  }
  return out
}

export interface Before {
  number: number
  sheet: Sheet
  /** What was certified on it, where that is not what was asked. */
  certified?: number | null
}

/** Does it carry on from the application before? */
export function checkCarry(sheet: Sheet, before: Before): Issue[] {
  const out: Issue[] = []
  const rows = sheet.rows, was = before.sheet.rows
  if (!rows.length || !was.length) return out
  const pair = pairRows(rows, was)
  const bad: SheetRow[] = [], fresh: SheetRow[] = []
  rows.forEach((r, i) => {
    if (r.unsure) return
    const b = pair[i] >= 0 ? was[pair[i]] : null
    if (!b) { if (!near(r.D, 0)) fresh.push(r); return }
    if (!b.unsure && !near(r.D, b.D + b.E) && !near(r.D, b.G)) bad.push(r)
  })
  const idx = (rs: SheetRow[]) => rs.map((r) => rows.indexOf(r))
  for (const r of bad.slice(0, 3)) {
    const b = was[pair[rows.indexOf(r)]]
    out.push({ kind: 'carry', text: `${label(r)}: “from previous” is ${usd(r.D)}; Application ${before.number} had ${usd(r2(b.D + b.E))} completed on it.`, rows: [rows.indexOf(r)], ...(r.page ? { page: r.page } : {}) })
  }
  if (bad.length > 3) out.push({ kind: 'carry', text: `${list(bad.slice(3))}: “from previous” isn’t what Application ${before.number} had completed.`, rows: idx(bad.slice(3)) })
  if (fresh.length) out.push({ kind: 'carry', text: `${list(fresh)} ${fresh.length === 1 ? 'isn’t' : 'aren’t'} on Application ${before.number} but ${fresh.length === 1 ? 'shows' : 'show'} work from previous applications.`, rows: idx(fresh) })

  // Line 7 is what the last certificate came to.
  const c = sheet.cover, pcv = coverOf(before.sheet)
  if (c?.previousCertificates != null) {
    const cut = before.certified != null ? r2(pcv.due - before.certified) : 0
    const expect = r2(pcv.earnedLessRetainage - cut)
    if (!near(c.previousCertificates, expect)) {
      out.push({ kind: 'carry', page: 1, cover: ['previousCertificates'], text: `Cover sheet line 7 (previous certificates) is ${usd(c.previousCertificates)}; Application ${before.number} ${cut ? `was certified to ${usd(expect)}` : `came to ${usd(expect)} on its line 6`}.` })
    }
  }
  return out
}

/** What changed in the schedule of values since the application before. */
export interface ScheduleChange {
  added: SheetRow[]
  removed: SheetRow[]
  changed: { row: SheetRow; was: number }[]
  /** The schedule's total, then and now. */
  totalWas: number
  total: number
}
export function scheduleChanges(sheet: Sheet, before: Sheet): ScheduleChange | null {
  const rows = sheet.rows, was = before.rows
  if (!rows.length || !was.length) return null
  const pair = pairRows(rows, was)
  const kept = new Set(pair.filter((k) => k >= 0))
  const added = rows.filter((r, i) => pair[i] < 0 && (r.C !== 0 || r.G !== 0))
  const removed = was.filter((b, j) => !kept.has(j) && (b.C !== 0 || b.G !== 0))
  const changed = rows.map((r, i) => ({ row: r, was: pair[i] >= 0 ? was[pair[i]].C : r.C })).filter((x) => !near(x.row.C, x.was, 0.005))
  if (!added.length && !removed.length && !changed.length) return null
  return { added, removed, changed, totalWas: before.total?.C ?? sum(was.map((r) => r.C)), total: sheet.total?.C ?? sum(rows.map((r) => r.C)) }
}

// ── the sheet's own headings ──

/** Rows made headings (true) or lines again (false) by hand, by `headKey`. */
export type HeadMarks = Record<string, boolean>
/** What a row is remembered by from one application to the next: its schedule line where it has one, else its number and words. */
export const headKey = (r: SheetRow): string => (r.id ? `id:${r.id}` : `${r.item ?? ''}|${norm(r.name)}`)
/** The marks in force on an application: those of every application before it, oldest first, then its own. */
export function headMarks(reviews: (Review | null | undefined)[]): HeadMarks {
  const out: HeadMarks = {}
  for (const r of reviews) Object.assign(out, r?.heads)
  return out
}


export interface Section {
  /** The heading's words: a heading row's description, or the prefix its lines share ("CO 001"). */
  name: string
  /** The heading row itself, as an index into the sheet's rows, where the sheet prints one. */
  heading: number | null
  /** The lines under it, as indexes into the sheet's rows. */
  rows: number[]
  scheduled: number
  toDate: number
  thisPeriod: number
  balance: number
}

const CO_NAME = /^((?:c\.?\s?o\.?|p\.?\s?r\.?|change\s*order|proposal\s*request|asi)\s*#?\s*\d+)\b/i
const bare = (r: SheetRow) => !r.C && !r.D && !r.E && !r.F && !r.G

/**
 * The sections a continuation sheet is set out in, where it has them: scopes of work, change
 * orders. A sheet prints a heading as a row of zeros like any line worth nothing yet, so a heading
 * is told by what follows it:
 * - a row of zeros named as a change order or proposal request and nothing else ("PR 001");
 * - a row of zeros after which the descriptions start over ("General Conditions" again) — the same
 *   list of trades priced a second time under a new heading;
 * - lines in a row that all begin with the same change order's name ("CO 001 Contingency",
 *   "CO 001 GC Fee") are a section with no heading row.
 * The first row of a sheet that has other headings is one too, if it is a row of zeros.
 * Returns nothing for a sheet with no sections.
 */
export function sectionsOf(sheet: Sheet, marks?: HeadMarks): Section[] {
  const rows = sheet.rows
  const heads = new Set<number>()
  // Rows the reviewer made headings, or made lines again: these stand over what the sheet suggests.
  const marked = new Set<number>(), unmarked = new Set<number>()
  if (marks) rows.forEach((r, i) => { const m = marks[headKey(r)]; if (m === true) marked.add(i); else if (m === false) unmarked.add(i) })
  let seen = new Set<string>()
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i], next = rows[i + 1]
    const named = bare(r) && CO_NAME.test(r.name.trim()) && r.name.trim().replace(CO_NAME, '').trim() === ''
    const startsOver = bare(r) && !!next && norm(next.name) !== '' && seen.has(norm(next.name)) && !seen.has(norm(r.name))
    if (marked.has(i) || (!unmarked.has(i) && (named || startsOver))) { heads.add(i); seen = new Set(); continue }
    seen.add(norm(r.name))
  }
  if (heads.size && rows.length > 1 && bare(rows[0]) && !heads.has(1) && !unmarked.has(0)) heads.add(0)

  const out: Section[] = []
  const tagOf = (name: string) => CO_NAME.exec(name.trim())?.[1].replace(/\s+/g, ' ') ?? null
  const open = (name: string, heading: number | null) => { out.push({ name, heading, rows: [], scheduled: 0, toDate: 0, thisPeriod: 0, balance: 0 }) }
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    if (heads.has(i)) {
      open(r.name, i)
      // A heading with figures of its own (a change order carried as one row) counts them in its section.
      if (!bare(r)) { const sec = out[out.length - 1]; sec.scheduled = r2(sec.scheduled + r.C); sec.toDate = r2(sec.toDate + r.G); sec.thisPeriod = r2(sec.thisPeriod + r.E); sec.balance = r2(sec.balance + r.H) }
      continue
    }
    // Lines named for the same change order, with no heading row of their own.
    const tag = tagOf(r.name)
    const cur = out[out.length - 1]
    if (tag && (!cur || norm(cur.name) !== norm(tag)) && norm(tagOf(rows[i + 1]?.name ?? '') ?? '') === norm(tag)) open(tag, null)
    if (!out.length) { if (!heads.size) continue; open('', null) }
    const sec = out[out.length - 1]
    sec.rows.push(i); sec.scheduled = r2(sec.scheduled + r.C); sec.toDate = r2(sec.toDate + r.G); sec.thisPeriod = r2(sec.thisPeriod + r.E); sec.balance = r2(sec.balance + r.H)
  }
  const real = out.filter((x) => x.rows.length || (x.heading != null && (marked.has(x.heading) || !bare(rows[x.heading]))))
  return real.length >= 2 || real.some((x) => x.name) ? real : []
}

// ── what is being billed ──

export interface Progress {
  /** Index into the sheet's rows. */
  index: number
  row: SheetRow
  /** % complete before this application and with it. */
  before: number
  now: number
  /** Work and stored material asked for this period. */
  asked: number
}

/** The lines this application bills: work this period, or stored material that was not stored before. */
export function billedLines(sheet: Sheet, before?: Sheet | null): Progress[] {
  const pair = before ? pairRows(sheet.rows, before.rows) : null
  const out: Progress[] = []
  sheet.rows.forEach((r, index) => {
    const storedBefore = pair && pair[index] >= 0 ? before!.rows[pair[index]].F : 0
    // Stored material that has since gone into the work is not asked for twice; only what is newly stored is.
    const newStored = Math.max(0, before ? r2(r.F - storedBefore) : r.F)
    if (near(r.E, 0, 0.005) && near(newStored, 0, 0.005)) return
    const pctOf = (n: number) => (r.C > 0 ? (n / r.C) * 100 : 0)
    out.push({ index, row: r, before: pctOf(r.G - r.E - newStored), now: pctOf(r.G), asked: r2(r.E + newStored) })
  })
  return out
}

/** A line with material in storage now, or that had some on the application before. */
export interface Stored {
  index: number
  row: SheetRow
  /** In storage on the application before (0 where there is none, or the line is new). */
  was: number
  now: number
  /** Stored for the first time or added to; still there unchanged; partly or wholly gone into the work. */
  change: 'new' | 'more' | 'same' | 'less' | 'gone'
}

/** Every line with stored material on this application or the one before: what has to be seen in storage, and what should now be in the work. */
export function storedLines(sheet: Sheet, before?: Sheet | null): Stored[] {
  const pair = before ? pairRows(sheet.rows, before.rows) : null
  const out: Stored[] = []
  sheet.rows.forEach((r, index) => {
    const was = pair && pair[index] >= 0 ? before!.rows[pair[index]].F : 0
    if (near(r.F, 0, 0.005) && near(was, 0, 0.005)) return
    const change: Stored['change'] = near(was, 0, 0.005) ? 'new' : near(r.F, 0, 0.005) ? 'gone' : near(r.F, was, 0.005) ? 'same' : r.F > was ? 'more' : 'less'
    out.push({ index, row: r, was, now: r.F, change })
  })
  return out
}

/** A row's key in a review: its item number and name, which is what stays put if the PDF is read again. */
export const rowKey = (r: SheetRow) => `${r.item ?? ''}|${norm(r.name)}`

/** A part of the PDF the app read from: a column of the continuation sheet on one page, or a figure of the cover sheet. Fractions of the page. */
export interface Zone { page: number; x: number; y: number; w: number; h: number; label: string; /** The label cut down to fit beside a figure: a cover line's number. */ short?: string; kind: 'col' | 'fig' | 'num'; hue: number;
  /** What the reading setup calls it, where it can be moved there: a column, or a line of the cover. */ tag?: { kind: 'col'; key: SheetCol } | { kind: 'cover'; key: string } }

const ZONE_COL: Record<SheetCol, [string, number]> = {
  C: ['Scheduled value', 212], D: ['From previous', 268], E: ['This period', 172], F: ['Stored material', 32],
  G: ['Completed & stored', 138], pct: ['% complete', 300], H: ['Balance to finish', 352], I: ['Retainage', 52],
}
const ZONE_COVER: Record<string, string> = {
  originalSum: '1 Original contract sum', changeOrders: '2 Change orders', contractSum: '3 Contract sum to date', completedAndStored: '4 Completed & stored',
  retainageWork: '5a Retainage on work', retainageStored: '5b Retainage on stored', retainageTotal: '5 Total retainage', earnedLessRetainage: '6 Earned less retainage',
  previousCertificates: '7 Previous certificates', due: '8 Payment due', balanceToFinish: '9 Balance to finish',
  coPreviousAdditions: 'Change orders before +', coPreviousDeductions: 'Change orders before −', coThisAdditions: 'Change orders this month +', coThisDeductions: 'Change orders this month −',
}
const ZONE_CO: Record<string, string> = { coPreviousAdditions: 'CO before +', coPreviousDeductions: 'CO before −', coThisAdditions: 'CO now +', coThisDeductions: 'CO now −' }
/** The cover lines the reading setup has a tag for. */
const COVER_TAGS = ['originalSum', 'changeOrders', 'contractSum', 'completedAndStored', 'retainageTotal', 'earnedLessRetainage', 'previousCertificates', 'due', 'balanceToFinish']

/**
 * Everywhere on the PDF the app took something from: each cover figure, and on each page of the
 * continuation sheet each column, from its first row to its last (the grand total's row included).
 * Worked out from where the figures themselves were read, so it shows any reading kept with them.
 */
export function zonesOf(sheet: Sheet): Zone[] {
  const out: Zone[] = []
  for (const [key, at] of Object.entries(sheet.coverAt ?? {})) {
    if (!at) continue
    const line = /^\d/.test(ZONE_COVER[key] ?? '')
    out.push({ page: at.page, x: at.x - 0.004, y: at.y - 0.004, w: at.w + 0.008, h: at.h + 0.008, label: ZONE_COVER[key] ?? key, ...(line ? { short: ZONE_COVER[key].split(' ')[0] } : ZONE_CO[key] ? { short: ZONE_CO[key] } : {}), kind: 'fig', hue: line ? 212 : 268,
      ...(COVER_TAGS.includes(key) ? { tag: { kind: 'cover' as const, key } } : {}) })
  }
  // A form with no line numbers of its own: the number each row was given, beside it, so a finding's
  // "Line 14" can be found on the page.
  const given = sheet.rows.filter((r) => r.numbered && r.at && r.page && r.item)
  for (const page of new Set(given.map((r) => r.page!))) {
    // In one column down the page's left edge: where most of its rows start (a speck read at a row's left does not move its number).
    const on = given.filter((r) => r.page === page), xs = on.map((r) => r.at!.x).sort((a, b) => a - b)
    const x = Math.max(0, xs[Math.floor(xs.length / 2)] - 0.004)
    for (const r of on) out.push({ page, x, y: r.at!.y, w: 0.004, h: r.at!.h, label: `Line ${r.item}`, short: r.item!, kind: 'num', hue: 28 })
  }
  const pages = new Map<number, Partial<Record<SheetCol, Box[]>>>()
  const add = (page: number | undefined, cells: Partial<Record<SheetCol, Box>> | undefined) => {
    if (!page || !cells) return
    const on = pages.get(page) ?? {}
    for (const [c, b] of Object.entries(cells) as [SheetCol, Box][]) (on[c] ??= []).push(b)
    pages.set(page, on)
  }
  for (const r of sheet.rows) add(r.page, r.cellsAt)
  add(sheet.totalAt?.page, sheet.totalAt?.cellsAt)
  for (const [page, on] of [...pages].sort((a, b) => a[0] - b[0])) {
    // Every column on a page runs the same height: from the first row read on it to the last.
    const all = Object.values(on).flat()
    const top = Math.min(...all.map((b) => b.y)) - 0.004, bottom = Math.max(...all.map((b) => b.y + b.h)) + 0.004
    for (const c of ['C', 'D', 'E', 'F', 'G', 'pct', 'H', 'I'] as SheetCol[]) {
      const boxes = on[c]
      if (!boxes?.length) continue
      const x0 = Math.min(...boxes.map((b) => b.x)) - 0.003, x1 = Math.max(...boxes.map((b) => b.x + b.w)) + 0.003
      out.push({ page, x: x0, y: top, w: x1 - x0, h: bottom - top, label: ZONE_COL[c][0], kind: 'col', hue: ZONE_COL[c][1], tag: { kind: 'col', key: c } })
    }
  }
  return out
}

/** What a finding is remembered by when it is set aside. */
export const issueKey = (i: Issue): string => i.topic ?? i.text

/** The key a corrected figure is kept under. */
export const fixKey = {
  cover: (k: string) => `cover:${k}`,
  total: (c: SheetCol) => `total:${c}`,
  cell: (r: SheetRow, c: SheetCol) => `row:${rowKey(r)}:${c}`,
}

/**
 * A review's corrections carried onto the rows of a second reading of the same PDF. A correction to
 * a row's figure is kept by the row's number and words; where the new reading words a row
 * differently, the correction follows the row (by its schedule line, else by `pairRows`) and is
 * kept under its new words. Corrections to the cover and the grand total need no carrying.
 */
export function carryFixes(fixes: Record<string, number> | undefined, was: SheetRow[], now: SheetRow[]): Record<string, number> | undefined {
  if (!fixes || !Object.keys(fixes).some((k) => k.startsWith('row:'))) return fixes
  const pair = pairRows(now, was)
  const byId = new Map(now.filter((r) => r.id).map((r) => [r.id!, r]))
  const to = new Map<string, string>()
  was.forEach((w, j) => {
    const n = (w.id ? byId.get(w.id) : undefined) ?? now[pair.indexOf(j)]
    if (n && rowKey(n) !== rowKey(w)) to.set(rowKey(w), rowKey(n))
  })
  if (!to.size) return fixes
  const out: Record<string, number> = {}
  for (const [k, v] of Object.entries(fixes)) {
    const m = k.match(/^row:(.*):([A-Za-z]+)$/)
    const moved = m && to.get(m[1])
    out[moved ? `row:${moved}:${m![2]}` : k] = v
  }
  return out
}

/** A sheet with the reviewer's corrections in place of what was read, and a note of what each took the place of. */
export function withFixes(sheet: Sheet, fixes?: Record<string, number>): Sheet {
  if (!fixes || !Object.keys(fixes).length) return sheet
  const fixed: Record<string, number | null> = {}
  const cover = { ...sheet.cover } as Record<string, number | undefined>
  const total = { ...sheet.total }
  for (const [key, v] of Object.entries(fixes)) {
    if (key.startsWith('cover:')) { const k = key.slice(6); fixed[key] = cover[k] ?? null; cover[k] = v }
    else if (key.startsWith('total:')) { const c = key.slice(6) as SheetCol; fixed[key] = total[c] ?? null; total[c] = v }
  }
  const rows = sheet.rows.map((r) => {
    const mine = (['C', 'D', 'E', 'F', 'G', 'H', 'I', 'pct'] as SheetCol[]).filter((c) => fixes[fixKey.cell(r, c)] != null)
    if (!mine.length) return r
    const next: SheetRow = { ...r }
    for (const c of mine) { fixed[fixKey.cell(r, c)] = r[c] ?? null; next[c] = fixes[fixKey.cell(r, c)] }
    // A row someone has been through by hand is no longer one the reader was unsure of.
    delete next.unsure
    return next
  })
  return { ...sheet, rows, ...(Object.keys(cover).length ? { cover: cover as Cover } : {}), ...(sheet.total || Object.keys(total).length ? { total } : {}), fixed }
}

export interface Review {
  /** % complete the reviewer will certify on a line, by row key, where it is less than what was asked. */
  observed?: Record<string, number>
  /** The amount certified, where it was typed rather than worked out. */
  amount?: number | null
  /**
   * Figures the reviewer typed over what was read from the PDF, by key (`fixKey`): a cover line, a
   * figure of the grand total row, or a figure of a row. Kept with the review, not with the reading,
   * so reading the PDF again leaves them standing.
   */
  fixes?: Record<string, number>
  /** Findings the reviewer has looked at and set aside as intended (`issueKey`): still listed, no longer counted. */
  ignored?: string[]
  /** Rows made headings, or lines again, by hand (`headKey`): they organise the sheet and change no figure. Carried to the applications after. */
  heads?: Record<string, boolean>
  /** The application's date, where the reviewer set it over what the PDF gave (or did not give) — ISO. */
  dated?: string
  /** Where the certified, signed PDF is kept. */
  signedPath?: string
  signedBy?: string
  signedOn?: string
}

export interface Certified {
  asked: number
  /** What the lines marked down take off the work completed, before retainage. */
  cut: number
  /** The amount to certify. */
  amount: number
  /** Each marked-down line: what it asked, what is certified, and the difference. */
  lines: { row: SheetRow; askedPct: number; pct: number; cut: number; net: number }[]
}

/**
 * The amount to certify: what was asked, less each marked-down line's difference net of the
 * retainage that would have been held on it. A typed amount stands in for the worked one.
 */
export function certifiedAmount(sheet: Sheet, review: Review | null | undefined, retainageRate = 0): Certified {
  const c = coverOf(sheet)
  const whole = Number.isInteger(c.due)
  const lines: Certified['lines'] = []
  for (const r of sheet.rows) {
    const p = review?.observed?.[rowKey(r)]
    if (p == null || !(r.C > 0)) continue
    const askedPct = (r.G / r.C) * 100
    if (p >= askedPct - 0.005) continue
    // No less than what earlier applications already paid on the line; to the dollar on a sheet kept in dollars.
    const allowed = Math.max(r.D, whole && Number.isInteger(r.G) ? Math.round((r.C * p) / 100) : Math.round(r.C * p) / 100)
    const cut = r2(Math.max(0, r.G - allowed))
    if (!cut) continue
    const rate = r.I != null && r.G > 0 ? r.I / r.G : retainageRate / 100
    lines.push({ row: r, askedPct, pct: (allowed / r.C) * 100, cut, net: r2(cut * (1 - rate)) })
  }
  const cut = sum(lines.map((l) => l.cut))
  const worked = c.due - sum(lines.map((l) => l.net))
  const amount = review?.amount != null ? review.amount : whole ? Math.round(worked) : r2(worked)
  return { asked: c.due, cut, amount, lines }
}

/** Why the amount certified is not the amount applied for, in a sentence a line, for the record. */
export function explanation(cert: Certified): string {
  if (near(cert.amount, cert.asked, 0.005)) return ''
  const parts = cert.lines.map((l) => `${l.row.item ? `Line ${l.row.item} ` : ''}${l.row.name}: certified at ${pc(l.pct)} complete (applied for ${pc(l.askedPct)}), ${usd(l.cut)} less`)
  return `Amount certified ${usd(cert.amount)}; amount applied for ${usd(cert.asked)}.${parts.length ? ` ${parts.join('; ')}.` : ''}`
}
