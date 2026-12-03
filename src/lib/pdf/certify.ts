import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'
import type { CertAt } from '../payTable.ts'

/**
 * The architect's certificate, put on the contractor's own application: the amount certified, a
 * signature and the date, written onto the cover sheet where the form leaves room for them. The
 * rest of the PDF is left exactly as it came.
 *
 * Places are fractions of the page as it is looked at — x from its left, y from its top — so a
 * cover sheet that was scanned sideways (and is turned upright by the PDF's own rotation) is
 * written on the right way up.
 */
export interface Places {
  page: number
  /** Where each starts, and the line it sits on (y is the baseline for words, the bottom edge for the signature). */
  amount: { x: number; y: number }
  signature: { x: number; y: number; h: number }
  date: { x: number; y: number }
}

/** Text sizes as fractions of the page's height as looked at: 13.5 pt and 11 pt on a letter sheet on its side. */
export const AMOUNT_SIZE = 0.022
export const DATE_SIZE = 0.018

/** Where to write on a G702 nothing was found on, and where the labels read off the cover sheet put it. */
export function placesFrom(at?: CertAt | null): Places {
  const amount = at?.amount ?? { x: 0.572, y: 0.72, h: 0.011 }
  const by = at?.by ?? { x: 0.495, y: 0.832, h: 0.013 }
  const date = at?.date ?? { x: by.x + 0.257, y: by.y, h: by.h }
  return {
    page: at?.page ?? 1,
    amount: { x: amount.x + 0.012, y: amount.y - 0.001 },
    signature: { x: by.x + 0.02, y: by.y + 0.012, h: 0.062 },
    date: { x: date.x + 0.008, y: date.y - 0.004 },
  }
}

/** Pen blue: what is written on a certificate is in it, so an original reads apart from the print. */
export const INK_BLUE = '#1546c8'
const INK = rgb(0x15 / 255, 0x46 / 255, 0xc8 / 255)

export async function certifyPdf(bytes: Uint8Array, what: {
  places: Places
  amount: string
  date: string
  /** The signature, a PNG. */
  signature: Uint8Array | null
}): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true })
  const page = pdf.getPage(Math.min(Math.max(what.places.page, 1), pdf.getPageCount()) - 1)
  const box = page.getCropBox()
  const turn = ((page.getRotation().angle % 360) + 360) % 360
  const flat = turn === 90 || turn === 270
  // The page as it is looked at.
  const W = flat ? box.height : box.width, H = flat ? box.width : box.height
  /** A point on the page as looked at (from its top left) in the PDF's own coordinates. */
  const at = (u: number, v: number) => {
    const px = u * W, py = v * H
    const [x, y] = turn === 90 ? [py, px] : turn === 180 ? [box.width - px, py] : turn === 270 ? [box.width - py, box.height - px] : [px, box.height - py]
    return { x: box.x + x, y: box.y + y }
  }
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const write = (text: string, where: { x: number; y: number }, size: number) => {
    if (!text) return
    page.drawText(text, { ...at(where.x, where.y), size: size * H, font, color: INK, rotate: degrees(turn) })
  }
  write(what.amount, what.places.amount, AMOUNT_SIZE)
  write(what.date, what.places.date, DATE_SIZE)
  if (what.signature) {
    const img = await pdf.embedPng(what.signature)
    const h = what.places.signature.h * H
    const w = (h * img.width) / img.height
    page.drawImage(img, { ...at(what.places.signature.x, what.places.signature.y), width: w, height: h, rotate: degrees(turn) })
  }
  return pdf.save()
}
