import { coverBroken, type ReadLayout, type TableRead } from './payTable'
import type { PdfRead } from './payCompare'
import type { Application, Figures } from './payapps'
import { carryFixes, pairRows, scheduleName, sheetFromTable, splitToDate, withFixes, type Sheet, type SheetRow } from './payReview'
import { addSovLines, loadContract, newApplication, setApplication, setLinesMany, setReview, setSovLine, type LoadedContract } from './payappsDb'
import { deleteStoredFiles, putFile, safeName, SECTIONS, type ProjectStore } from './files'
import { today } from './dates'

/**
 * Filing a contractor's application as it was read off its PDF.
 *
 * The PDF says which application it is, so it goes where its number puts it — a new application,
 * or the one already there with that number. Its sheet is kept as printed (that is what gets
 * reviewed), the PDF is kept with the project's files, and the schedule of values the rest of
 * CAzen reads — the schedule page, the trades board, the overview — is brought into line with it
 * without anything being asked: lines are matched by number and name, lines the PDF has and the
 * schedule does not are added, and each line's completed work is made to come to what the PDF shows.
 */

/** The sheet an application is reviewed from: as its PDF printed it, or — entered by hand — as CAzen works it out. */
export function sheetOf(app: Application, data: LoadedContract, figures: Figures | undefined): { sheet: Sheet; source: 'pdf' | 'hand' } {
  const pdf = app.pdf_read
  // Figures the reviewer corrected stand in place of what was read.
  const fixes = (app.review ?? pdf?.review)?.fixes
  if (pdf?.sheet?.length) {
    // Each row kept against a schedule line is shown by the schedule's spelling where the words read
    // are plainly that line's — also on a reading filed before that was done at filing.
    // (Rows the form gives only "to date" take their from-previous from the application before, as it stands now.)
    const split = splitToDate({ rows: shownRows(pdf.sheet, data.lines), ...(pdf.total ? { total: pdf.total } : {}) }, sheetBefore(data, app.number))
    const rows = split.rows
    return { source: 'pdf', sheet: withFixes({ rows, ...(split.total ? { total: split.total } : {}), ...(pdf.g702 ? { cover: pdf.g702 } : {}), ...(pdf.missing?.length ? { missing: pdf.missing } : {}), ...(pdf.totalAt ? { totalAt: pdf.totalAt } : {}), ...(pdf.g702At ? { coverAt: pdf.g702At } : {}) }, fixes) }
  }
  // A PDF read before sheets were kept whole: its lines, in the schedule's order.
  if (pdf && Object.keys(pdf.lines ?? {}).length) {
    const rows: SheetRow[] = data.lines.filter((l) => pdf.lines[l.id]).map((l) => {
      const p = pdf.lines[l.id]
      return { item: l.item_no, name: l.description, id: l.id, C: p.C ?? 0, D: p.D ?? 0, E: p.E ?? 0, F: p.F ?? 0, G: p.G ?? 0, H: p.H ?? 0, ...(p.pct != null ? { pct: p.pct } : {}), ...(p.I != null ? { I: p.I } : {}) }
    })
    return { source: 'pdf', sheet: withFixes({ rows, ...(pdf.total ? { total: pdf.total } : {}), ...(pdf.g702 ? { cover: pdf.g702 } : {}) }, fixes) }
  }
  const f = figures
  if (!f) return { source: 'hand', sheet: { rows: [] } }
  const g = f.g702
  return {
    source: 'hand',
    sheet: {
      rows: f.lines.map((x) => ({ item: x.line.item_no, name: x.line.description, id: x.line.id, C: x.line.scheduled_value, D: x.previous, E: x.thisPeriod, F: x.stored, G: x.toDate, H: x.balance, pct: x.percent, I: x.retainage })),
      total: { C: f.totals.scheduled, D: f.totals.previous, E: f.totals.thisPeriod, F: f.totals.stored, G: f.totals.toDate, H: f.totals.balance, I: f.totals.retainage },
      cover: { originalSum: g.originalSum, changeOrders: g.changeOrders, contractSum: g.contractSum, completedAndStored: g.completedAndStored, retainageTotal: g.retainageTotal, earnedLessRetainage: g.earnedLessRetainage, previousCertificates: g.previousCertificates, due: g.due, balanceToFinish: g.balanceToFinish },
    },
  }
}

/**
 * The reader's version, kept with each application it reads. Raised when the reader starts keeping
 * or getting right something it did not before, so an application read by an older one can be told
 * and read again from the PDF already on file.
 * 2 (12/3): cover figures off a scan, lines 5a/5b, where each row and figure is on the page.
 * 3 (12/4): a printed PDF read from its picture has each figure put right from the file's own words.
 * 4 (12/11): a cover whose words are a scanner's reading — figures broken in pieces — is read from its
 *   picture as well, and each line takes the figure its own sums hold for.
 * 5 (12/16): a figure the file's text gives in pieces ("108" ",000.00") is one figure; a boxed figure with the
 *   box's stroke at its end is read; a cover figure only the picture gave, one digit off its sums, is put right.
 * 6 (12/16): a sheet with no "from previous" column at all is read as one (Devil's Den).
 */
export const READER = 6
/** Readings by this reader or later stand unless their cover sheet does not hold its own sums — what reader 4 learned to put right. */
const READER_SOUND = 3

/** How an application stands with its PDF: read by the current reader; read by an older one (or with nothing kept to show where things are); or with no PDF on file. */
export function pdfState(app: Application, applications?: Application[]): 'read' | 'stale' | 'none' {
  const pdf = app.pdf_read
  if (!pdf?.path) return 'none'
  // Read before a layout that now applies to it was shown (or since one was taken away).
  if (applications && (layoutFor(applications, app.number)?.at ?? '') !== (pdf.layoutAt ?? '')) return 'stale'
  const reader = pdf.reader ?? 0
  // An earlier reader's reading stands where its cover holds together: reading it again would give the same.
  // …and its rows each add up across (completed = previous + this period + stored; balance = scheduled − completed):
  // a row that does not is what a figure read in pieces looks like.
  const rowsBroken = (pdf.sheet ?? []).some((r) => Math.abs(r.G - (r.D + r.E + r.F)) > 1.005 || Math.abs(r.H - (r.C - r.G)) > 1.005)
  return pdf.sheet?.length && (reader >= READER || (reader >= READER_SOUND && !coverBroken(pdf.g702) && !rowsBroken)) ? 'read' : 'stale'
}

/** The date an application goes by: the one the reviewer set, else its application date as the PDF prints it, else as filed. */
export function datedOf(app: Application): string {
  return (app.review ?? app.pdf_read?.review)?.dated ?? ((app.pdf_read?.appliedOn ?? app.applied_on) || app.period_to)
}

/** The layout to read an application's PDF by: the one set on the nearest application at or before its number. */
export function layoutFor(applications: Application[], number: number): ReadLayout | undefined {
  const set = applications.filter((a) => a.pdf_read?.layout && a.number <= number).sort((a, b) => b.number - a.number)[0]?.pdf_read?.layout
  return set && (Object.keys(set.cols ?? {}).length || Object.keys(set.cover ?? {}).length) ? set : undefined
}

export type Filed = { filed: { id: string; number: number; replaced: boolean } } | { exists: Application }

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

/**
 * File one application read off a PDF. If its number is already here with a PDF, nothing is done
 * and the application is handed back, unless `replace` says to put this one in its place.
 */
export async function fileApplication(project: ProjectStore, contractId: string, table: TableRead, bytes: Uint8Array, fileName: string, replace = false,
  /** Reading again the PDF an application already has: the file, its review and its certificate all stay as they are. */
  again?: Application,
  /** A layout shown on this application's PDF, to keep with it (one with nothing in it: the reader left to itself from here on); the layout the PDF was read by, and whether it did not fit. */
  how: { layout?: ReadLayout; layoutMissed?: boolean; layoutAt?: string;
    /** The PDF is already in the project's file storage, here: it is pointed at, not kept a second time. */
    storedPath?: string } = {}): Promise<Filed> {
  let data = await loadContract(contractId)
  const last = data.applications[data.applications.length - 1]?.number ?? 0
  const read = Number(table.application)
  const number = Number.isInteger(read) && read > 0 ? read : last + 1
  const sheet = splitToDate(sheetFromTable(table), sheetBefore(data, number))
  const existing = again ? data.applications.find((a) => a.id === again.id) : data.applications.find((a) => a.number === number)
  if (again && !existing) throw new Error('That application is no longer here.')
  if (existing?.pdf_read && !replace && !again) return { exists: existing }

  const period = table.periodTo ?? table.appliedOn ?? existing?.period_to ?? today()
  const id = existing?.id ?? await newApplication(contractId, number, period)
  const path = again?.pdf_read?.path ?? how.storedPath ?? await putFile(project, bytes, `${project.id}/payapps/${id}-${Date.now().toString(36)}.pdf`, {
    dirs: [SECTIONS.payApps, `Application ${number}`],
    name: safeName(`${period} Application ${number} - contractor - ${fileName.replace(/\.pdf$/i, '')}`) + '.pdf',
  })

  // The schedule of values brought into line. A failure here leaves the application reviewable.
  let rows = sheet.rows
  try { rows = await matchLedger(data, sheet, number) } catch { /* the review does not need it */ }

  const pdf: PdfRead = {
    file: fileName, path, read_at: new Date().toISOString(), reader: READER,
    // Read again: the review kept beside the figures (before migration 0062) stays.
    ...(again && again.review === undefined && again.pdf_read?.review ? { review: again.pdf_read.review } : {}),
    // A layout set on this application stays with it when its PDF is read again or replaced.
    ...((how.layout ?? existing?.pdf_read?.layout) ? { layout: how.layout ?? existing!.pdf_read!.layout } : {}),
    ...(table.layout && (table.layout.cols || table.layout.cover.length) ? { byLayout: true } : {}),
    ...(how.layoutMissed ? { layoutMissed: true } : {}),
    ...(how.layoutAt ? { layoutAt: how.layoutAt } : {}),
    ...(table.application ? { application: table.application } : {}),
    ...(table.periodTo ? { periodTo: table.periodTo } : {}), ...(table.appliedOn ? { appliedOn: table.appliedOn } : {}),
    ...(table.g702 ? { g702: table.g702 } : {}), ...(table.g702At ? { g702At: table.g702At } : {}), ...(table.certAt ? { certAt: table.certAt } : {}),
    ...(sheet.total ? { total: sheet.total } : {}), ...(sheet.totalAt ? { totalAt: sheet.totalAt } : {}), ...(sheet.missing ? { missing: sheet.missing } : {}),
    lines: Object.fromEntries(rows.filter((r) => r.id).map((r) => [r.id!, { C: r.C, D: r.D, E: r.E, F: r.F, G: r.G, H: r.H, ...(r.pct != null ? { pct: r.pct } : {}), ...(r.I != null ? { I: r.I } : {}) }])),
    sheet: rows,
  }
  const patch = { period_to: period, applied_on: table.appliedOn ?? period, pdf_read: pdf }
  // A PDF put in another's place starts its review again; the same PDF read again does not, and
  // neither does a PDF added to an application that had none — what was certified on it stands.
  // Read again: its review and certificate stand, and its dates follow the PDF where the PDF gives
  // them — an earlier reader may not have made them out (a date in words, say).
  // (A date the reviewer set stays.)
  // …and its corrections follow their rows where this reading words a row differently.
  const review = again ? again.review ?? again.pdf_read?.review : undefined
  const fixes = again && review?.fixes ? carryFixes(review.fixes, shownRows(again.pdf_read?.sheet ?? [], data.lines), shownRows(rows, data.lines)) : undefined
  if (again && review && fixes !== review.fixes) {
    const next = { ...review, fixes }
    if (again.review !== undefined) await setApplication(id, { review: next } as never); else pdf.review = next
  }
  if (again) await setApplication(id, { pdf_read: pdf, ...((table.periodTo ?? table.appliedOn) && !(again.review ?? again.pdf_read?.review)?.dated ? { period_to: period, applied_on: table.appliedOn ?? period } : {}) } as never)
  else if (existing?.pdf_read?.path) await setReview(existing, {}, { ...patch, status: 'draft', certified_sum: null })
  else await setApplication(id, patch as never)

  // The PDFs this one takes the place of are not kept: the contractor's earlier one, and a signed copy of it.
  if (existing && !again) {
    const old = [existing.pdf_read?.path, (existing.review ?? existing.pdf_read?.review)?.signedPath].filter((x): x is string => !!x && x !== path)
    // …in CAzen's file storage and in the project folder's CAzen copy alike, so no second copy is left taking up room.
    if (old.length) await deleteStoredFiles(project, old, true).catch(() => { /* left in storage; nothing depends on it */ })
  }

  try {
    data = await loadContract(contractId)
    await syncLedger(data)
  } catch { /* as above */ }
  return { filed: { id, number, replaced: !!existing } }
}

/** The sheet of the nearest application before this one that has a PDF's reading, for what a "to date" row had complete then. */
function sheetBefore(data: LoadedContract, number: number): SheetRow[] | null {
  const before = data.applications.filter((a) => a.number < number && a.pdf_read?.sheet?.length).sort((a, b) => b.number - a.number)[0]
  return before ? before.pdf_read!.sheet! : null
}

/** A reading's rows as they are shown: each kept against a schedule line by the schedule's spelling where the words read are plainly that line's. */
function shownRows(rows: SheetRow[], lines: LoadedContract['lines']): SheetRow[] {
  const byId = new Map(lines.map((l) => [l.id, l]))
  return rows.map((r) => { const l = r.id ? byId.get(r.id) : undefined; const name = l ? scheduleName(r.name, r.item, l) : r.name; return name === r.name ? r : { ...r, name } })
}

/**
 * What is plainly wrong with a reading, counted: rows that do not add up across, a cover that fails
 * one of its own sums, line numbers missing. For telling whether a second reading is any worse.
 */
export function readingFaults(read: { sheet?: SheetRow[]; g702?: PdfRead['g702']; missing?: string[] } | null | undefined): number {
  if (!read) return 0
  const rows = (read.sheet ?? []).filter((r) => Math.abs(r.G - (r.D + r.E + r.F)) > 1.005 || Math.abs(r.H - (r.C - r.G)) > 1.005).length
  return rows + (coverBroken(read.g702) ? 1 : 0) + (read.missing?.length ?? 0)
}

/** A reading left as it is and marked as looked at by the current reader, which made nothing better of its PDF. */
export async function keepReading(app: Application): Promise<void> {
  if (app.pdf_read) await setApplication(app.id, { pdf_read: { ...app.pdf_read, reader: READER } } as never)
}

/** Each row of a sheet given the schedule-of-values line it is kept against, adding the lines the schedule lacks. */
async function matchLedger(data: LoadedContract, sheet: Sheet, number: number): Promise<SheetRow[]> {
  const lines = data.lines
  // What each line had completed as of the application before this one, to tell a renamed line by.
  // Not this application's own figures: read a second time, they would make every line billed this
  // period look as if it no longer carried on, and a line whose words did not match was added again.
  const done = new Map<string, number>()
  for (const a of data.applications) if (a.number < number) for (const [lid, b] of data.billed.get(a.id) ?? []) done.set(lid, (done.get(lid) ?? 0) + b.this_period)
  const asRows: SheetRow[] = lines.map((l) => ({ item: l.item_no, name: l.description, C: l.scheduled_value, D: done.get(l.id) ?? 0, E: 0, F: 0, G: 0, H: 0 }))
  const pair = pairRows(sheet.rows, asRows)
  const out = sheet.rows.map((r, i) => (pair[i] >= 0 ? { ...r, id: lines[pair[i]].id, name: scheduleName(r.name, r.item, lines[pair[i]]) } : { ...r }))

  // A heading on record that the PDF bills against is a line after all.
  for (let i = 0; i < out.length; i++) {
    const l = pair[i] >= 0 ? lines[pair[i]] : null
    if (l?.is_heading && (out[i].C || out[i].G)) await setSovLine(l.id, { is_heading: false })
  }
  // Lines the PDF has and the schedule does not — only from a sheet whose scheduled values add up
  // to its own total, so a misread row is not taken for a new line.
  const fresh = out.map((r, i) => ({ r, i })).filter(({ r }) => !r.id)
  const added = sheet.rows.reduce((n, r) => n + r.C, 0)
  const clean = sheet.total?.C != null && Math.abs(added - sheet.total.C) < 1.005 && !sheet.missing?.length
  if (fresh.length && clean) {
    let sort = lines.reduce((m, l) => Math.max(m, l.sort), 0)
    const ids = await addSovLines(data.contract.id, fresh.map(({ r }) => ({ item_no: r.item, description: r.name || 'Line', scheduled_value: 0, sort: (sort += 10) })))
    fresh.forEach(({ i }, k) => { if (ids[k]) out[i].id = ids[k] })
  }
  return out
}

/**
 * The applications' lines as the rest of CAzen reads them, made to follow the PDFs: on every
 * application read from a PDF, each line's scheduled value and stored material are the PDF's, and
 * its work this period is whatever brings the line's completed work to the PDF's — so the running
 * totals are right however the contractor moves money between the sheet's columns, and whichever
 * order the PDFs were put in.
 */
export async function syncLedger(data: LoadedContract): Promise<void> {
  const running = new Map<string, number>()
  for (const a of data.applications) {
    // As the review has them: with the reviewer's corrections in.
    const fixedSheet = a.pdf_read?.sheet ? withFixes({ rows: a.pdf_read.sheet, ...(a.pdf_read.total ? { total: a.pdf_read.total } : {}) }, (a.review ?? a.pdf_read.review)?.fixes) : null
    const rows = fixedSheet?.rows
    const billed = data.billed.get(a.id) ?? new Map()
    if (!rows?.some((r) => r.id)) {
      for (const [lid, b] of billed) running.set(lid, (running.get(lid) ?? 0) + b.this_period)
      continue
    }
    const onPdf = new Map(rows.filter((r) => r.id).map((r) => [r.id!, r]))
    const added = rows.reduce((n, r) => n + r.C, 0)
    const whole = fixedSheet?.total?.C != null && Math.abs(added - fixedSheet.total.C) < 1.005
    const next: { id: string; this_period: number; stored: number; scheduled: number | null }[] = []
    for (const l of data.lines) {
      const r = onPdf.get(l.id)
      const before = running.get(l.id) ?? 0
      if (r) {
        const work = r2(r.G - r.F - before)
        next.push({ id: l.id, this_period: work, stored: r.F, scheduled: r.C })
        running.set(l.id, r2(before + work))
      } else if (!l.is_heading && whole) {
        // Not on this PDF: worth nothing on this application.
        next.push({ id: l.id, this_period: 0, stored: 0, scheduled: 0 })
      } else {
        const b = billed.get(l.id)
        if (b) running.set(l.id, before + b.this_period)
      }
    }
    const changed = next.filter((n) => {
      const b = billed.get(n.id)
      return !b ? (n.this_period || n.stored || n.scheduled != null) : Math.abs(b.this_period - n.this_period) > 0.004 || Math.abs(b.stored - n.stored) > 0.004 || (b.scheduled ?? null) !== n.scheduled
    })
    await setLinesMany(a.id, changed)
  }
}
