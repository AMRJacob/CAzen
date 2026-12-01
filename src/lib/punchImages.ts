import { readFile, type ProjectStore } from './files'
import { fileFromCache } from './offline/store'
import { listCurrentSheets, localCurrentSheets } from './sheets'
import { pdfPageThumb } from './pdf/pdfjs'
import { inkedCanvas } from './photoInk'
import type { Observation } from './observations'
import type { Mark } from './tags'

/**
 * The pictures a punch list prints: each item's photographs, and a piece of the drawing around
 * where it is tagged. Both are made in the browser, as JPEGs sized for a ribbon a couple of
 * inches tall.
 */

/** `scale` sizes it on a ribbon, against the usual height (1); `drawing` marks the drawing crop. */
export interface Picture { bytes: Uint8Array; width: number; height: number; scale?: number; drawing?: boolean; caption?: string }

/** Long side of a photograph on a ribbon: about 300 dpi at 2 inches. */
const PHOTO_LONGEST = 900
/** The piece of drawing round a tag, as a share of the sheet's width, and its pixels across. */
const CROP_SHARE = 0.14
const CROP_PX = 700

async function jpeg(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.82))
  if (!blob) throw new Error('This browser will not prepare pictures for printing.')
  return new Uint8Array(await blob.arrayBuffer())
}

export async function photoForPrint(project: ProjectStore, path: string): Promise<Picture> {
  const cached = await fileFromCache(path).catch(() => null)
  const blob = cached ?? new Blob([(await readFile(project, path)) as BlobPart], { type: 'image/jpeg' })
  const raw = await createImageBitmap(blob, { imageOrientation: 'from-image' })
  // What is drawn on it prints with it (12/1).
  const inked = await inkedCanvas(project.id, path, raw).catch(() => null)
  const bitmap: CanvasImageSource & { width: number; height: number; close?: () => void } = inked ?? raw
  const k = Math.min(1, PHOTO_LONGEST / Math.max(bitmap.width, bitmap.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(bitmap.width * k)); c.height = Math.max(1, Math.round(bitmap.height * k))
  c.getContext('2d')!.drawImage(bitmap, 0, 0, c.width, c.height)
  raw.close?.()
  return { bytes: await jpeg(c), width: c.width, height: c.height }
}

/**
 * Draws a sheet once per export, however many items are tagged on it. Keyed by sheet; the
 * current revision's file is what is drawn, which is where its tags are shown in the app.
 */
export function sheetPainter(project: ProjectStore) {
  const drawn = new Map<string, Promise<HTMLImageElement | null>>()
  let sheets: Promise<Map<string, { path: string; number: string }>> | null = null
  const fileOf = async (sheetId: string) => {
    sheets ??= (async () => {
      const here = await localCurrentSheets(project.id).catch(() => [])
      const all = await listCurrentSheets(project.id).catch(() => here)
      return new Map((all.length ? all : here).map((s) => [s.sheet_id, { path: s.file_path, number: s.number }]))
    })()
    return (await sheets).get(sheetId)?.path ?? null
  }
  const image = (sheetId: string) => {
    if (!drawn.has(sheetId)) drawn.set(sheetId, (async () => {
      const path = await fileOf(sheetId)
      if (!path) return null
      const url = await pdfPageThumb(new Uint8Array(await readFile(project, path)), 5200)
      const img = new Image()
      await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error('A sheet could not be drawn.')); img.src = url })
      return img
    })().catch(() => null))
    return drawn.get(sheetId)!
  }

  /** The drawing round the first place an observation is tagged, with its mark on the spot. */
  return async function cropFor(o: Observation, mark: Mark | null): Promise<Picture | null> {
    if (!o.sheet_id || !o.region) return null
    await fileOf(o.sheet_id)
    const sheetNumber = (await sheets!).get(o.sheet_id)?.number
    const img = await image(o.sheet_id)
    if (!img) return null
    const side = img.naturalWidth * CROP_SHARE
    const c = document.createElement('canvas')
    c.width = c.height = CROP_PX
    const ctx = c.getContext('2d')!
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, CROP_PX, CROP_PX)
    ctx.drawImage(img, o.region.x * img.naturalWidth - side / 2, o.region.y * img.naturalHeight - side / 2, side, side, 0, 0, CROP_PX, CROP_PX)
    // The tag where it was put: a ring in its trade's colour, with its letters.
    const r = CROP_PX * 0.06, m = CROP_PX / 2
    ctx.lineWidth = CROP_PX * 0.012
    ctx.strokeStyle = mark?.colour ?? '#c0392b'
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    ctx.beginPath(); ctx.arc(m, m, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    if (mark?.text) {
      ctx.fillStyle = mark.colour; ctx.font = `600 ${Math.round(r * 0.95)}px Helvetica, Arial, sans-serif`
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(mark.text, m, m + 1)
    }
    if (sheetNumber) {
      ctx.font = `600 ${Math.round(CROP_PX * 0.045)}px Helvetica, Arial, sans-serif`
      const w = ctx.measureText(sheetNumber).width + CROP_PX * 0.04
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(0, 0, w, CROP_PX * 0.075)
      ctx.fillStyle = '#222'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
      ctx.fillText(sheetNumber, CROP_PX * 0.02, CROP_PX * 0.04)
    }
    return { bytes: await jpeg(c), width: CROP_PX, height: CROP_PX }
  }
}
