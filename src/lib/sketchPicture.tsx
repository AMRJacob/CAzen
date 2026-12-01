import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { PadStill } from '../components/NotePad'
import { isPicture, listMarks } from './pads'
import { cacheFile } from './offline/store'

/**
 * A page's sketch as a picture, for the photographs behind a field report (Jacob, 12/1: "sketches
 * can be added to the pdf if chosen"). Drawn here, on white, and kept on this device under
 * `sketch:<pad>` so the photo table can show it, crop it and print it like a photograph. Nothing is
 * stored on the server. Null when the sketch has nothing drawn on it.
 */
export const SKETCH = 'sketch:'
export async function sketchPicture(projectId: string, padId: string): Promise<string | null> {
  const marks = (await listMarks(padId).catch(() => [])).filter((m) => !isPicture(m))
  if (!marks.length) return null
  const host = document.createElement('div')
  host.style.cssText = 'position:fixed;left:-10000px;top:0;width:1100px;height:850px;'
  document.body.appendChild(host)
  const root = createRoot(host)
  try {
    flushSync(() => root.render(<PadStill marks={marks} rule="blank" ratio={8.5 / 11} />))
    const svg = host.querySelector('svg')
    if (!svg) return null
    const W = 2000, H = Math.round(W * 8.5 / 11)
    const copy = svg.cloneNode(true) as SVGSVGElement
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    copy.setAttribute('width', String(W)); copy.setAttribute('height', String(H))
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }))
    try {
      const img = new Image()
      await new Promise<void>((ok, no) => { img.onload = () => ok(); img.onerror = () => no(new Error('The sketch could not be drawn.')); img.src = url })
      const c = document.createElement('canvas')
      c.width = W; c.height = H
      const g = c.getContext('2d')!
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H)
      g.drawImage(img, 0, 0, W, H)
      const blob = await new Promise<Blob | null>((done) => c.toBlob(done, 'image/jpeg', 0.9))
      if (!blob) return null
      const path = `${SKETCH}${padId}`
      await cacheFile(path, projectId, blob)
      return path
    } finally { URL.revokeObjectURL(url) }
  } finally {
    root.unmount(); host.remove()
  }
}
