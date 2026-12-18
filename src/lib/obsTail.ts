import { photoForPrint, sheetPainter, type Picture } from './punchImages'
import { drawRibbon, drawRibbonHeading, imageCache, measureRibbon, ribbonInk, RIBBON, type RibbonItem } from './ribbons'
import { STATUS_LABELS, type Observation } from './observations'
import { markOf, type Tag } from './tags'
import { arranged } from './ribbonLook'

/** A photograph's caption printed under it on the ribbon (12/1). */
const captioned = (pic: Picture, caption?: string): Picture => (caption?.trim() ? { ...pic, caption: caption.trim() } : pic)
import { hexToRgb, type TailBlock } from './templates/render'
import type { ProjectStore } from './files'
import type { PDFDocument } from 'pdf-lib'

/**
 * A field report's Observations (Jacob, 12/1): under the meeting notes, a heading and each
 * observation as a ribbon, as on a punch list — number, room, what it is, notes, status, trade and
 * tags, its photographs and the piece of drawing where it is tagged. Numbered 1, 2, 3 in the report.
 */
export async function observationsTail(project: ProjectStore, list: Observation[], accent: string, custom: Tag[] = [], onProgress?: (done: number, total: number) => void,
  /** Observations brought in from earlier visits (12/18): their notes start with when they were first seen. */
  carried: Set<string> = new Set()): Promise<TailBlock[]> {
  if (!list.length) return []
  // Each photograph and each piece of drawing is a step, so a progress bar can follow it (12/1).
  const total = list.reduce((n, o) => n + o.photos.length + (o.sheet_id && o.region ? 1 : 0), 0) || list.length
  let done = 0
  const step = () => { done++; onProgress?.(Math.min(done, total), total) }
  onProgress?.(0, total)
  const crop = sheetPainter(project)
  const items: RibbonItem[] = []
  for (const [k, o] of list.entries()) {
    const got: { key: string; pic: Picture }[] = []
    for (const path of o.photos) { try { got.push({ key: path, pic: captioned(await photoForPrint(project, path), o.photo_labels?.[path]) }) } catch { /* not to hand: left off */ } step() }
    const cropped = o.sheet_id && o.region ? await crop(o, markOf(o.trade, o.title, custom)).catch(() => null) : null
    if (o.sheet_id && o.region) step()
    if (!o.photos.length && !(o.sheet_id && o.region) && total === list.length) step()
    // As arranged for this observation: order, size, crop, left off (12/1).
    const { all: photos } = await arranged(o.id, got, cropped)
    const drawing = null
    items.push({
      name: String(k + 1), room: o.room ?? null, title: o.title,
      detail: [carried.has(o.id) ? `First observed ${usDate(o.observed_on)}.` : '', o.detail?.replace(/\n?^Discussed with:.*$/im, '').trim() ?? ''].filter(Boolean).join(' ') || null,
      closed: o.status === 'closed', status: (STATUS_LABELS[o.status] ?? o.status).toUpperCase(),
      trade: o.trade, tags: o.tags ?? [], photos, drawing,
    })
  }
  return tailOf(items, accent)
}

/** 2026-11-24 as 11/24/2026. */
const usDate = (iso: string) => { const [y, m, d] = (iso ?? '').slice(0, 10).split('-'); return y && m && d ? `${+m}/${+d}/${y}` : iso }

/** Ribbons under an OBSERVATIONS heading, as blocks to follow a form's body. */
export function tailOf(items: RibbonItem[], accent: string): TailBlock[] {
  const c = ribbonInk(hexToRgb(accent))
  // One picture cache per PDF being made.
  const caches = new WeakMap<PDFDocument, ReturnType<typeof imageCache>>()
  const cache = (doc: PDFDocument) => { if (!caches.has(doc)) caches.set(doc, imageCache(doc)); return caches.get(doc)! }
  const heading: TailBlock = {
    keepWithNext: true,
    measure: () => RIBBON.HEAD_H,
    draw: async (pg, x, y, w, f) => drawRibbonHeading(pg, 'Observations', x, y, w, f, c),
  }
  return [heading, ...items.map((it): TailBlock => {
    let room = 10000 // drawn as it was measured: the same pictures left off for a page's height
    return {
      measure: (f, w, r) => { room = r; return measureRibbon(it, f, w, r).h },
      draw: async (pg, x, y, w, f, doc) => drawRibbon(pg, it, measureRibbon(it, f, w, room), x, y, w, f, c, cache(doc)),
    }
  })]
}

/** Two made-up observations, for the template editor's preview of where they print. */
export function sampleTail(accent: string): TailBlock[] {
  return tailOf([
    { name: '1', room: 'Lobby', title: 'Storefront sealant gap at north jamb', detail: 'Seen from inside; daylight visible at the head.', closed: false, status: 'OPEN', trade: 'Glazing', tags: ['Non-conforming'], photos: [], drawing: null },
    { name: '2', room: 'Roof', title: 'Clean up seams on standing seam roof', detail: null, closed: true, status: 'CLOSED', trade: 'Roofing', tags: [], photos: [], drawing: null },
  ], accent)
}
