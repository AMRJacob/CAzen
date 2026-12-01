import { PDFArray, PDFDocument, PDFDict, PDFName, PDFRawStream, decodePDFRawStream, type PDFRef } from 'pdf-lib'
import { getDocument } from './pdfjs'

/**
 * Make a heavy sheet lighter without making it worse to work with.
 *
 * A sheet is heavy for one of two reasons, and they want opposite treatment:
 *
 *  - It carries images — an aerial, a rendering, a photographed detail — on an otherwise
 *    vector sheet. A PDF keeps those as separate objects that the page's drawing instructions
 *    only refer to, so a smaller one can be put in their place and nothing else on the sheet is
 *    touched: the linework stays vector, and the text layer that sheet search and the
 *    sheet-number links read stays exactly where it was.
 *
 *  - It is a scan: the whole page is one image and there is no text layer. Then there is nothing
 *    to preserve, and re-drawing the page at a sensible size is both simpler and more effective.
 *
 * Resolution is worked out from the sheet's own size rather than taken as a number. "300 dpi" is
 * advice meant for letter paper; a 36 x 24 sheet at 300 dpi is 78 megapixels, which is not a
 * reduction at all. What matters is pixels across the sheet, so the target dpi is applied to the
 * page's real width in inches.
 */

export interface ShrinkResult {
  bytes: Uint8Array
  before: number
  after: number
  /** What was done, for showing in the review table. */
  note: string
  changed: boolean
}

export const DEFAULT_DPI = 150

/** Told what is happening, so the caller can say so while it happens. */
export type OnStage = (stage: string) => void

/** PDF user-space units are 1/72 inch. */
const inches = (points: number) => points / 72

/**
 * Hand the browser a frame.
 *
 * Reducing a sheet is a few hundred milliseconds of work that cannot be broken up any further —
 * decoding an image, re-encoding it, writing the file. Run back to back over a set, that reads as
 * a hung tab. Stopping between the steps lets the page paint what it is doing and stay answerable,
 * which is the difference between slow and broken.
 */
const breathe = (): Promise<void> => new Promise((resolve) => {
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(resolve, 0))
  else setTimeout(resolve, 0)
})

/**
 * A canvas, wherever this is running. In a worker there is no document to make one from, so the
 * same code reaches for OffscreenCanvas instead — which is also what lets this work move off the
 * thread the page is drawn on.
 */
type AnyCanvas = HTMLCanvasElement | OffscreenCanvas

export const canOffscreen = typeof OffscreenCanvas !== 'undefined'

function makeCanvas(width: number, height: number): AnyCanvas {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas')
    c.width = width
    c.height = height
    return c
  }
  return new OffscreenCanvas(width, height)
}

async function canvasToJpeg(canvas: AnyCanvas, quality: number): Promise<Uint8Array> {
  const blob = canvas instanceof OffscreenCanvas
    ? await canvas.convertToBlob({ type: 'image/jpeg', quality })
    : await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', quality))
  if (!blob) throw new Error('The browser could not re-encode the image.')
  const bytes = new Uint8Array(await blob.arrayBuffer())
  canvas.width = canvas.height = 0   // let the pixels go now rather than at the next collection
  return bytes
}

/** An image the sheet draws, wherever in the file it was reached from. */
export interface PageImage {
  ref: PDFRef
  dict: PDFDict
  raw: Uint8Array
  width: number
  height: number
  filter: string | null
  /** How wide it is actually drawn, in points. Zero when the content stream didn't say. */
  drawnWidth: number
  /** How tall it is drawn, in points, at its largest appearance. */
  drawnHeight: number
}

type Matrix = [number, number, number, number, number, number]
const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0]
const times = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3],
  m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3],
  m[4] * n[0] + m[5] * n[2] + n[4], m[4] * n[1] + m[5] * n[3] + n[5],
]

/** Drawing instructions as text, from a stream or the array of streams a page may use. */
function streamText(doc: PDFDocument, contents: unknown): string {
  if (!contents) return ''
  const streams = contents instanceof PDFArray
    ? contents.asArray().map((ref) => doc.context.lookup(ref))
    : [contents]
  const parts: string[] = []
  for (const s of streams) {
    if (!(s instanceof PDFRawStream)) continue
    try {
      parts.push(new TextDecoder('latin1').decode(decodePDFRawStream(s).decode()))
    } catch { /* a stream we can't read just means less information */ }
  }
  return parts.join('\n')
}

/**
 * How large each image is actually drawn on the sheet, in points.
 *
 * This is the number that decides how many pixels an image needs — not the page size. An aerial
 * placed in a 18in corner of a 36in sheet needs 18in worth of pixels, and judging it by the sheet
 * would leave it four times larger than it has to be.
 *
 * A PDF draws an image into a unit square shaped by the current transformation matrix, so the
 * drawn size falls out of that matrix. Walking the stream for `q`, `Q`, `cm` and `Do` is enough;
 * strings are stepped over so their contents can't be mistaken for operators.
 */
/** Thrown when reading a sheet's images runs past the time it was given. */
export class OutOfTime extends Error {}

/** An image as a form (or the page) draws it: its largest drawn size in that form's own units. */
interface Placed { img: Omit<PageImage, 'drawnWidth' | 'drawnHeight'>; w: number; h: number }

// Character classes for the content-stream scanner, by char code: far quicker than a regex per
// character on the multi-megabyte streams a dense CAD sheet carries.
const SPACE = new Uint8Array(128), DELIM = new Uint8Array(128)
for (const ch of ' \t\r\n\f\0') SPACE[ch.charCodeAt(0)] = 1
for (const ch of ' \t\r\n\f\0/<>[](){}%') DELIM[ch.charCodeAt(0)] = 1
const isSpaceOrBracket = (c: number) => c < 128 && (SPACE[c] === 1 || c === 91 || c === 93 || c === 123 || c === 125)
const isDelim = (c: number) => c < 128 && DELIM[c] === 1

/**
 * The images a content stream draws, each at its largest drawn size, in the stream's own units.
 *
 * A form (a CAD block: a symbol, a detail, a whole sheet wrapped as one) is read **once** and its
 * result reused every time it is drawn — scaled by how it is drawn there. Reading it again at each
 * use was what froze the app on a dense electrical sheet (Jacob, 12/01, CAW PR 4): blocks drawn
 * hundreds of times, with blocks inside them, multiplied into minutes of work on the page's own
 * thread. `deadline` stops it outright (OutOfTime) when it is given one.
 */
function collect(
  doc: PDFDocument,
  src: string,
  resources: PDFDict | undefined,
  forms: Map<string, Map<string, Placed>>,
  depth: number,
  deadline: number,
): Map<string, Placed> {
  const out = new Map<string, Placed>()
  if (depth > 8) return out                     // a form that refers to itself must not spin
  const xobjects = resources?.lookup(PDFName.of('XObject'), PDFDict)
  if (!xobjects) return out                     // nothing here can draw an image
  const stack: Matrix[] = []
  let ctm: Matrix = IDENTITY
  let operands: (number | string)[] = []
  const add = (key: string, img: Placed['img'], w: number, h: number) => {
    const seen = out.get(key)
    // The same image drawn more than once needs enough pixels for its largest appearance.
    if (seen) { seen.w = Math.max(seen.w, w); seen.h = Math.max(seen.h, h) }
    else out.set(key, { img, w, h })
  }

  let steps = 0
  for (let i = 0; i < src.length; i++) {
    if (deadline && (++steps & 0x3fff) === 0 && performance.now() > deadline) throw new OutOfTime()
    const c = src.charCodeAt(i)
    if (c === 40) {                                    // ( literal string: skip to its close
      let d = 1
      while (++i < src.length && d) {
        const x = src.charCodeAt(i)
        if (x === 92) i++
        else if (x === 40) d++
        else if (x === 41) d--
      }
      operands.push('')
      continue
    }
    if (c === 60) { i = src.indexOf('>', i); if (i < 0) break; operands.push(''); continue }   // <hex> or <<
    if (c === 37) { while (i < src.length && src.charCodeAt(i) !== 10) i++; continue }        // % comment
    if (isSpaceOrBracket(c)) continue
    if (c === 47) {                                    // /Name
      let j = i + 1
      while (j < src.length && !isDelim(src.charCodeAt(j))) j++
      operands.push(src.slice(i + 1, j))
      i = j - 1
      continue
    }
    let j = i
    while (j < src.length && !isDelim(src.charCodeAt(j))) j++
    // A delimiter not dealt with above (the second '>' of a '>>', a stray ')' ): step over it.
    // Leaving i where it was is what looped forever on CAW PR 4's sheets.
    if (j === i) continue
    const token = src.slice(i, j)
    i = j - 1
    if ((c >= 48 && c <= 57) || c === 45 || c === 43 || c === 46) {    // a number
      if (operands.length > 12) operands = operands.slice(-6)        // only cm and Do read operands
      operands.push(parseFloat(token))
      continue
    }

    switch (token) {
      case 'q': stack.push(ctm); break
      case 'Q': ctm = stack.pop() ?? IDENTITY; break
      case 'cm': {
        const m = operands.slice(-6)
        if (m.length === 6 && m.every((v) => typeof v === 'number')) ctm = times(m as Matrix, ctm)
        break
      }
      case 'Do': {
        const name = operands[operands.length - 1]
        if (typeof name !== 'string' || !name) break
        const ref = xobjects.get(PDFName.of(name))
        const stream = ref ? doc.context.lookup(ref) : undefined
        if (!(stream instanceof PDFRawStream)) break
        const dict = stream.dict
        const subtype = dict.lookup(PDFName.of('Subtype'))?.toString()
        const key = String(ref)
        const sx = Math.hypot(ctm[0], ctm[1]), sy = Math.hypot(ctm[2], ctm[3])

        if (subtype === '/Image') {
          const width = Number(dict.lookup(PDFName.of('Width'))?.toString() ?? 0)
          const height = Number(dict.lookup(PDFName.of('Height'))?.toString() ?? 0)
          if (!width || !height) break
          add(key, { ref: ref as PDFRef, dict, raw: stream.contents, width, height, filter: dict.lookup(PDFName.of('Filter'))?.toString() ?? null }, sx, sy)
        } else if (subtype === '/Form') {
          // CAD exporters routinely wrap a sheet's content in a form, with the images in the
          // form's own resources. Looking only at the page's resources misses them entirely.
          let inner = forms.get(key)
          if (!inner) {
            forms.set(key, new Map())                  // a form drawn inside itself sees nothing
            const matrix = dict.lookup(PDFName.of('Matrix'), PDFArray)
            const m = matrix ? (matrix.asArray().map((v) => Number(v.toString())) as Matrix) : IDENTITY
            const fm = { a: Math.hypot(m[0], m[1]), d: Math.hypot(m[2], m[3]) }
            inner = new Map()
            for (const [k, p] of collect(doc, streamText(doc, stream), dict.lookup(PDFName.of('Resources'), PDFDict), forms, depth + 1, deadline)) {
              inner.set(k, { img: p.img, w: p.w * fm.a, h: p.h * fm.d })
            }
            forms.set(key, inner)
          }
          for (const [k, p] of inner) add(k, p.img, p.w * sx, p.h * sy)
        }
        break
      }
    }
    operands = []
  }
  return out
}

/** Every image this sheet draws, with how large it is drawn. `budgetMs` stops it (OutOfTime) on a sheet too slow to read. */
export function imagesOnPage(doc: PDFDocument, pageIndex: number, budgetMs = 0): PageImage[] {
  const page = doc.getPage(pageIndex)
  const deadline = budgetMs ? performance.now() + budgetMs : 0
  const placed = collect(doc, streamText(doc, page.node.Contents()), page.node.Resources(), new Map(), 0, deadline)
  return [...placed.values()].map((p) => ({ ...p.img, drawnWidth: p.w, drawnHeight: p.h }))
}

/** Decode what the browser can open by itself. Scanner encodings (CCITT, JBIG2, JPEG 2000) can't be. */
async function decodable(image: PageImage): Promise<ImageBitmap | null> {
  const type = image.filter === '/DCTDecode' ? 'image/jpeg'
    : image.filter === '/JPXDecode' ? 'image/jp2'
    : null
  if (!type) return null
  try {
    return await createImageBitmap(new Blob([image.raw as BlobPart], { type }))
  } catch {
    return null
  }
}

async function toJpeg(bitmap: ImageBitmap, width: number, height: number, quality: number): Promise<Uint8Array> {
  const canvas = makeCanvas(width, height)
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, width, height)
  return await canvasToJpeg(canvas, quality)
}

/**
 * Replace the oversized images on a sheet that has a text layer, leaving everything else as it is.
 * Returns null when there was nothing worth replacing.
 */
async function shrinkImages(bytes: Uint8Array, dpi: number, onStage: OnStage): Promise<{ out: Uint8Array | null; why: string }> {
  onStage('reading the sheet')
  await breathe()
  const doc = await PDFDocument.load(bytes.slice() as unknown as ArrayBuffer, { ignoreEncryption: true })
  const page = doc.getPage(0)
  // Where the instructions never said how large an image is drawn, fall back to the width of the
  // sheet, which no image on it can exceed.
  const pageCeiling = Math.round(inches(page.getWidth()) * dpi)
  let replaced = 0
  let alreadySmall = 0
  const unreadable = new Set<string>()

  const all = imagesOnPage(doc, 0)
  if (!all.length) return { out: null, why: 'no images on this sheet' }

  for (const [n, image] of all.entries()) {
    const ceiling = Math.max(64, Math.round(image.drawnWidth ? inches(image.drawnWidth) * dpi : pageCeiling))
    if (image.width <= ceiling) { alreadySmall++; continue }
    onStage(all.length > 1 ? `image ${n + 1} of ${all.length}` : 'reducing the image')
    await breathe()
    const bitmap = await decodable(image)
    if (!bitmap) {
      unreadable.add((image.filter ?? 'unknown').replace(/^\//, '').replace(/Decode$/, ''))
      continue
    }
    const width = ceiling
    const height = Math.max(1, Math.round((image.height / image.width) * width))
    let small: Uint8Array
    try {
      small = await toJpeg(bitmap, width, height, 0.82)
    } finally {
      bitmap.close()
    }
    // Only if it actually helps. A small or already-efficient image can come back bigger.
    if (small.length >= image.raw.length) { alreadySmall++; continue }

    const dict = doc.context.obj({
      Type: 'XObject', Subtype: 'Image',
      Width: width, Height: height,
      ColorSpace: 'DeviceRGB', BitsPerComponent: 8,
      Filter: 'DCTDecode', Length: small.length,
    })
    // Carry over the entries that still describe this image. Anything about the old encoding
    // (DecodeParms, Decode) must not come along.
    for (const key of ['SMask', 'Mask', 'Intent']) {
      const value = image.dict.get(PDFName.of(key))
      if (value) dict.set(PDFName.of(key), value)
    }
    // Overwrite the object the page already points at. Pointing the page at a new object instead
    // would leave the original in the file — pdf-lib keeps unreferenced objects — and the sheet
    // would come out bigger than it went in.
    doc.context.assign(image.ref, PDFRawStream.of(dict, small))
    replaced++
  }

  if (!replaced) {
    // Say which of the several quite different reasons this was, so it's clear whether anything
    // could be done about it.
    const why = unreadable.size
      ? `${all.length === 1 ? 'its image is' : 'images are'} ${[...unreadable].join(' and ')}, which this can't open yet`
      : alreadySmall === all.length
        ? `${all.length} image${all.length === 1 ? '' : 's'}, none above ${dpi} dpi`
        : 'nothing to reduce'
    return { out: null, why }
  }
  onStage('writing the sheet')
  await breathe()
  return { out: await doc.save(), why: '' }
}

/**
 * Re-draw a scanned page at the target size. There is no text layer on these to lose.
 *
 * Never above the resolution the scan already has: rendering a 200 dpi scan at 300 would invent
 * pixels and hand back a bigger file than it was given.
 */
async function redrawPage(bytes: Uint8Array, dpi: number, nativeDpi: number, onStage: OnStage): Promise<Uint8Array> {
  onStage('reading the scan')
  await breathe()
  const pdf = await getDocument({ data: bytes.slice() }).promise
  try {
    const page = await pdf.getPage(1)
    const base = page.getViewport({ scale: 1 })
    // PDF units are 1/72 inch, so rendering at dpi/72 puts exactly that many pixels in an inch.
    const vp = page.getViewport({ scale: Math.min(dpi, nativeDpi) / 72 })
    onStage(`redrawing at ${dpi} dpi`)
    await breathe()
    const canvas = makeCanvas(Math.round(vp.width), Math.round(vp.height))
    await page.render({
      canvas: canvas as HTMLCanvasElement,
      canvasContext: canvas.getContext('2d') as CanvasRenderingContext2D,
      viewport: vp,
    }).promise
    await breathe()
    const jpegBytes = await canvasToJpeg(canvas, 0.85)

    onStage('writing the sheet')
    await breathe()
    const out = await PDFDocument.create()
    const jpeg = await out.embedJpg(jpegBytes)
    const sheet = out.addPage([base.width, base.height])
    sheet.drawImage(jpeg, { x: 0, y: 0, width: base.width, height: base.height })
    return await out.save()
  } finally {
    await pdf.loadingTask.destroy()
  }
}

/** The resolution a scanned page is actually carrying: its biggest image across the sheet's width. */
async function scanResolution(bytes: Uint8Array): Promise<number> {
  const doc = await PDFDocument.load(bytes.slice() as unknown as ArrayBuffer, { ignoreEncryption: true })
  const widthInches = inches(doc.getPage(0).getWidth())
  const widest = imagesOnPage(doc, 0).reduce((n, i) => Math.max(n, i.width), 0)
  return widest && widthInches ? widest / widthInches : Infinity
}

/**
 * Make one sheet lighter. `hasText` comes from the split step, which already read each page's
 * words: a page with none is a scan.
 */
export async function shrinkSheet(
  bytes: Uint8Array,
  hasText: boolean,
  { dpi = DEFAULT_DPI, onStage = () => {} }: { dpi?: number; onStage?: OnStage } = {},
): Promise<ShrinkResult> {
  const before = bytes.length
  const keep = (note: string): ShrinkResult => ({ bytes, before, after: before, note, changed: false })

  try {
    if (hasText) {
      const { out, why } = await shrinkImages(bytes, dpi, onStage)
      if (!out) return keep(why)
      if (out.length >= before) return keep('no smaller when reduced')
      return { bytes: out, before, after: out.length, note: `images reduced to ${dpi} dpi`, changed: true }
    }
    const native = await scanResolution(bytes)
    if (native <= dpi) return keep(`already ${Math.round(native)} dpi`)
    const out = await redrawPage(bytes, dpi, native, onStage)
    if (out.length >= before) return keep('nothing to reduce')
    return { bytes: out, before, after: out.length, note: `scan redrawn at ${dpi} dpi`, changed: true }
  } catch (e) {
    return keep(e instanceof Error ? e.message : 'could not be reduced')
  }
}
