import { getDocument } from './pdfjs'
import { readPageText } from './pageText'
import { reader, type Reader } from './scheduleText'
import { coverShort, g702Places, mendCover, mergeCover, printedOver, readTable, type PlacedWord, type ReadLayout, type TableRead } from '../payTable'

/**
 * A contractor's application for payment, read as a table — from the words the PDF carries where
 * it carries good ones, and from the picture of the page where it does not.
 *
 * An exported PDF has its words and they are simply used. A scan either has none, or has the
 * scanner's own guess at them, which may be good (the Westrock applications' are) or not. So the
 * words the file has are tried first and judged by the sheet's own checks — every column adding up
 * to its grand total, no line number missing. If they do not pass, the pages are read from the
 * picture here, and whichever reading passes more of the checks is used.
 *
 * Before a page's picture is read, the table's ruled lines are taken out of it. A rule touching
 * the end of a figure is what makes the reader lose decimal points and read 0.00 as "ooo]"; with
 * the rules gone, a scan that read as nonsense reads clean.
 */

const MAX_PAGES = 40
const DPI = 300

export interface PayText {
  table: TableRead
  pages: number
  /** Pages read from the picture. */
  scanned: number
  /** The words the table was read from, page by page, and each page's size in their units — for reading it again another way without opening the PDF again. */
  words: PlacedWord[][]
  sizes: ({ w: number; h: number } | null)[]
  /** A layout was given and the reading with it came out worse than the reader's own, which was used. */
  layoutMissed?: boolean
}

const score = (t: TableRead) =>
  t.totals.filter((x) => x.agree).length * 5 - t.totals.filter((x) => !x.agree).length * 3
  - t.rows.filter((r) => r.doubt).length - t.missing.length * 2 + t.rows.filter((r) => r.kind === 'line').length * 0.1
const passes = (t: TableRead) =>
  t.pages > 0 && t.missing.length === 0 && !t.rows.some((r) => r.doubt) &&
  (t.totals.length ? t.totals.every((x) => x.agree) : true)

export async function payText(
  bytes: Uint8Array,
  onProgress: (p: { page: number; pages: number; reading: boolean }) => void = () => {},
  /** Where this contractor's form keeps things, as shown on an earlier application. */
  layout?: ReadLayout,
): Promise<PayText> {
  // With a layout: the reading by it, unless the reader's own passes more of the sheet's checks —
  // the contractor may have moved things since it was shown. The cover figures it places are
  // kept either way; each is only taken where a figure is found at its place.
  let missed = false
  const read = (words: PlacedWord[][], sizes: ({ w: number; h: number } | null)[]): TableRead => {
    const auto = readTable(words, sizes)
    if (!layout) return auto
    const shown = readTable(words, sizes, layout)
    if (!layout.cols || !Object.keys(layout.cols).length) return shown
    if (shown.pages > 0 && score(shown) >= score(auto)) { missed = false; return shown }
    missed = true
    return readTable(words, sizes, { cover: layout.cover })
  }
  const pdf = await getDocument({ data: bytes.slice() }).promise
  let ocr: Reader | null = null
  try {
    const pages = Math.min(pdf.numPages, MAX_PAGES)
    const own: (PlacedWord[] | null)[] = []
    // Each page's size in the units its words are in, so where a figure was read can be kept.
    const sizes: ({ w: number; h: number } | null)[] = []
    for (let n = 1; n <= pages; n++) {
      onProgress({ page: n, pages, reading: false })
      const text = await readPageText(await pdf.getPage(n))
      const words = text.words.filter((w) => !w.vertical)
      sizes.push(words.length >= 12 ? { w: text.width, h: text.height } : null)
      own.push(words.length >= 12
        ? words.map((w) => ({ text: w.str, x: w.x * text.width, y: w.y * text.height, w: w.w * text.width, h: w.h * text.height }))
        : null)
    }
    const fromOwn = read(own.map((w) => w ?? []), sizes)
    const ownMissed = missed
    // A cover whose own sums do not hold as the file's words give them: the words may be a scanner's
    // reading and not the contractor's typing, so the cover's pages are read from their picture too.
    const coverPages = new Set<number>(coverShort(fromOwn.g702)
      ? (Object.values(fromOwn.g702At ?? {}).length ? Object.values(fromOwn.g702At!).map((a) => a.page) : [1])
      : [])
    const bare = (t: TableRead): TableRead => { if (!t.g702Near) return t; const { g702Near: _near, ...rest } = t; return rest }
    if (passes(fromOwn) && own.every(Boolean) && !coverPages.size) return { table: bare(fromOwn), pages, scanned: 0, words: own.map((w) => w ?? []), sizes, ...(missed ? { layoutMissed: true } : {}) }

    // Read the pictures: every page if the file's own words did not pass, otherwise only the
    // pages that had none. Stop after the page with the grand total — what follows is lien
    // waivers and insurance certificates.
    const seen: (PlacedWord[] | null)[] = [...own]
    const seenSizes = [...sizes]
    let scanned = 0
    const all = !passes(fromOwn)
    for (let n = 1; n <= pages; n++) {
      if (!all && own[n - 1] && !coverPages.has(n)) continue
      onProgress({ page: n, pages, reading: true })
      const page = await pdf.getPage(n)
      const one = page.getViewport({ scale: 1 })
      const scale = Math.min(DPI / 72, Math.sqrt(16e6 / (one.width * one.height)))
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.floor(viewport.width)
      canvas.height = Math.floor(viewport.height)
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      await page.render({ canvas, canvasContext: ctx, viewport }).promise
      removeRules(ctx, canvas.width, canvas.height, scale * 72)
      ocr ??= await reader()
      const { data } = await ocr.recognize(canvas, {}, { text: true, blocks: true })
      seenSizes[n - 1] = { w: canvas.width, h: canvas.height }
      canvas.width = canvas.height = 0
      scanned++
      seen[n - 1] = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)))
        .filter((w) => w.text.trim())
        .map((w) => ({ text: w.text.trim(), x: w.bbox.x0, y: w.bbox.y0, w: w.bbox.x1 - w.bbox.x0, h: w.bbox.y1 - w.bbox.y0, conf: w.confidence }))
      // Where the page has words of its own, a digit the picture mistook is put right from them.
      if (own[n - 1] && sizes[n - 1]) seen[n - 1] = printedOver(seen[n - 1]!, seenSizes[n - 1]!, own[n - 1]!, sizes[n - 1]!)
      const so_far = read(seen.slice(0, n).map((w) => w ?? []), seenSizes)
      // The grand total ends the sheet. A total that is not the contract sum may be a page's, so
      // reading goes on until a page has no rows of figures on it.
      const grand = [...so_far.rows].reverse().find((r) => r.kind === 'total')
      if (so_far.pages > 0 && grand) {
        const sum = so_far.g702?.contractSum ?? fromOwn.g702?.contractSum
        const coverLeft = [...coverPages].some((c) => c > n)
        if (!coverLeft && (sum == null || Math.abs((grand.read.C ?? grand.value.C) - sum) < 1.005 || !so_far.rows.some((r) => r.page === n))) break
      }
    }
    const fromPicture = read(seen.map((w) => w ?? []), seenSizes)
    const pictureMissed = missed
    ;(globalThis as { __payText?: unknown }).__payText = { fromOwn, fromPicture, seen }
    // A PDF that carries words on every page keeps them unless the picture reads strictly better:
    // its figures are exact, and a sheet that does not add up may simply not add up.
    // A reading with lines in it is used before one with none, however many of its rows are in doubt:
    // rows that do not add up can be looked at and put right; "no sheet" cannot.
    const lines = (t: TableRead) => t.rows.some((r) => r.kind === 'line')
    let table = lines(fromPicture) !== lines(fromOwn) ? (lines(fromPicture) ? fromPicture : fromOwn)
      : (own.every(Boolean) ? score(fromPicture) > score(fromOwn) : score(fromPicture) >= score(fromOwn)) ? fromPicture : fromOwn
    // The cover's figures: the file's own, except where its own sums hold better with the picture's
    // figure for a line or with another figure standing by the line's label. Each is placed where
    // it is found on the page, in the file's words before the picture's.
    const cover = (other: TableRead) => {
      const merged = mergeCover(fromOwn.g702!, other.g702 ?? {}, [fromOwn.g702Near, other.g702Near])
      // A figure only the picture gave, one digit off what the cover's sums require: the digit was misread.
      const g702 = mendCover(merged, (k) => fromOwn.g702![k] != null && fromOwn.g702![k] === merged[k])
      const g702At = { ...other.g702At, ...fromOwn.g702At }
      const moved = (Object.keys(merged) as (keyof typeof merged)[]).filter((k) => merged[k] !== fromOwn.g702![k])
      if (moved.length) {
        // A figure taken from the other reading stands where that reading found it; one taken from
        // beside a label is looked for on the page, in the picture before the file's words.
        const at = { ...g702Places(own.map((w) => w ?? []), sizes, merged), ...g702Places(seen.map((w) => w ?? []), seenSizes, merged) }
        for (const k of moved) {
          const key = k as keyof typeof g702At
          if (other.g702?.[k] === merged[k] && other.g702At?.[key]) g702At[key] = other.g702At[key]
          else if (at[key]) g702At[key] = at[key]
          else delete g702At[key]
        }
      }
      return { g702, g702At }
    }
    // The cover sheet's figures, dates and application number are taken from the file's own words
    // wherever it has them: they are exact, and a picture's reading of "$1,682,671.00" is not always.
    if (table === fromPicture) {
      table = {
        ...table,
        // A scan proper: the sheet's pages carry no words of their own. (A printed PDF read from its
        // picture because a row on it does not add up is still the contractor's own figures.)
        ...(table.rows.some((r) => !own[r.page - 1]) ? { scan: true } : {}),
        ...(fromOwn.application ? { application: fromOwn.application } : {}),
        ...(fromOwn.periodTo ? { periodTo: fromOwn.periodTo } : {}),
        ...(fromOwn.appliedOn ? { appliedOn: fromOwn.appliedOn } : {}),
        ...(fromOwn.g702 ? cover(table) : {}),
        ...(fromOwn.certAt ? { certAt: fromOwn.certAt } : {}),
      }
    }
    else if (coverPages.size && fromOwn.g702 && fromPicture.g702) table = { ...table, ...cover(fromPicture) }
    table = bare(table)
    // The words handed back are the ones the table was read from — or, where none was made out,
    // whichever reading has more to show where things are on.
    const count = (ws: (PlacedWord[] | null)[]) => ws.reduce((n, w) => n + (w?.length ?? 0), 0)
    const picture = table !== fromOwn || (!lines(table) && count(seen) > count(own))
    if (!lines(table) && picture && fromPicture.nearest && (fromPicture.nearest.rows > (table.nearest?.rows ?? 0))) table = { ...table, nearest: fromPicture.nearest }
    return {
      table, pages, scanned,
      words: (picture ? seen : own).map((w) => w ?? []), sizes: picture ? seenSizes : sizes,
      ...((picture ? pictureMissed : ownMissed) ? { layoutMissed: true } : {}),
    }
  } finally {
    await ocr?.terminate().catch(() => {})
    await pdf.loadingTask.destroy()
  }
}

/**
 * Take a table's ruled lines out of a page's picture: runs of dark pixels far longer than any
 * letter is tall — across the page for the row rules, down it for the column rules.
 */
export function removeRules(ctx: CanvasRenderingContext2D, w: number, h: number, dpi: number) {
  const img = ctx.getImageData(0, 0, w, h)
  const px = img.data
  const dark = new Uint8Array(w * h)
  for (let i = 0, j = 0; j < dark.length; i += 4, j++) dark[j] = (px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11) < 150 ? 1 : 0
  const rule = new Uint8Array(w * h)
  const across = Math.round(dpi * 0.6), down = Math.round(dpi * 0.28)
  for (let y = 0; y < h; y++) {
    let start = -1
    for (let x = 0; x <= w; x++) {
      const d = x < w && dark[y * w + x]
      if (d && start < 0) start = x
      else if (!d && start >= 0) { if (x - start >= across) rule.fill(1, y * w + start, y * w + x); start = -1 }
    }
  }
  for (let x = 0; x < w; x++) {
    let start = -1
    for (let y = 0; y <= h; y++) {
      const d = y < h && dark[y * w + x]
      if (d && start < 0) start = y
      else if (!d && start >= 0) { if (y - start >= down) for (let k = start; k < y; k++) rule[k * w + x] = 1; start = -1 }
    }
  }
  // A pixel either side as well: a scanned rule's edge is grey.
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const j = y * w + x
    if (rule[j] || (x && rule[j - 1] === 1) || (x < w - 1 && rule[j + 1] === 1) || (y && rule[j - w] === 1) || (y < h - 1 && rule[j + w] === 1)) {
      const i = j * 4
      if (!rule[j]) rule[j] = 2
      px[i] = px[i + 1] = px[i + 2] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
}

/**
 * Take colour out of a page's picture: what a schedule prints is black and grey, so a strongly
 * coloured pixel is a pen or highlighter note made on the sheet, or a bar of the chart — neither
 * of which is the table's text.
 */
export function dropColour(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const img = ctx.getImageData(0, 0, w, h)
  const px = img.data
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2]
    if (Math.max(r, g, b) - Math.min(r, g, b) > 70) px[i] = px[i + 1] = px[i + 2] = 255
  }
  ctx.putImageData(img, 0, 0)
}
