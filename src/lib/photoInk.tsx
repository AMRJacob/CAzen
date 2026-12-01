import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { PadStill } from '../components/NotePad'
import { isPicture, listMarks, listPads, type NotePad as Pad } from './pads'

/**
 * Markup drawn over a photograph (Jacob, 12/1: the same on a punch list's photographs as on the
 * documentation photographs). Each photograph can have a pad of its own, titled "photo:" and its
 * path, drawn on with the very same pad the page's sketch is — wherever the photograph is shown.
 * Here, too, it is laid into the photograph for printing, so a report or a punch list prints what
 * was drawn.
 */
export const PHOTO_PAD = 'photo:'

let pads: { projectId: string; got: Promise<Record<string, Pad>> } | null = null
/** A project's photograph pads by photograph path, read once and kept until something is drawn. */
export function photoPadsOf(projectId: string): Promise<Record<string, Pad>> {
  if (pads?.projectId !== projectId) {
    pads = {
      projectId,
      got: listPads(projectId, 'field_report').then((all) => {
        const map: Record<string, Pad> = {}
        for (const p of all) if (p.title?.startsWith(PHOTO_PAD)) map[p.title.slice(PHOTO_PAD.length)] = p
        return map
      }).catch(() => ({})),
    }
  }
  return pads.got
}
/** After drawing on a photograph, so the next print reads its pad again. */
export function forgetPhotoPads() { pads = null }

/**
 * The photograph with what is drawn on it laid in, at the photograph's own size; null when nothing
 * is drawn on it. The drawing fills the picture's frame on its pad, as it is shown over it.
 */
export async function inkedCanvas(projectId: string, path: string, photo: CanvasImageSource & { width: number; height: number }): Promise<HTMLCanvasElement | null> {
  const pad = (await photoPadsOf(projectId))[path]
  if (!pad) return null
  const marks = await listMarks(pad.id).catch(() => [])
  const pic = marks.find(isPicture)
  const ink = marks.filter((m) => !isPicture(m))
  if (!pic || !ink.length) return null
  const g = pic.geometry as { x: number; y: number; w: number; h?: number }
  const W = photo.width, H = photo.height
  const host = document.createElement('div')
  host.style.cssText = `position:fixed;left:-10000px;top:0;width:${Math.min(W, 1600)}px;height:${Math.min(W, 1600) * H / W}px;`
  document.body.appendChild(host)
  const root = createRoot(host)
  try {
    flushSync(() => root.render(<PadStill marks={ink} rule="blank" frame={{ x: g.x, y: g.y, w: g.w, h: g.h ?? g.w }} contrast={!!pad.contrast} />))
    const svg = host.querySelector('svg')
    if (!svg) return null
    const copy = svg.cloneNode(true) as SVGSVGElement
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    copy.setAttribute('width', String(W)); copy.setAttribute('height', String(H))
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }))
    try {
      const img = new Image()
      await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error('The markup could not be drawn.')); img.src = url })
      const c = document.createElement('canvas')
      c.width = W; c.height = H
      const x = c.getContext('2d')!
      x.drawImage(photo, 0, 0, W, H)
      x.drawImage(img, 0, 0, W, H)
      return c
    } finally { URL.revokeObjectURL(url) }
  } catch { return null } finally { root.unmount(); host.remove() }
}
