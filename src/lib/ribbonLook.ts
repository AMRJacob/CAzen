import type { Picture } from './punchImages'
import type { Crop } from './photoSheet'

/**
 * How an observation's pictures are laid out on its ribbon when printed (Jacob, 12/1: "drag and
 * resize photos … more efficient or easy to see … even a crop option"): their order, each one's
 * size, crop, and whether it is left off. Kept on this device per observation, so a field report
 * and a punch list print it the same. The drawing crop is the key `drawing`.
 */
export interface RibbonLook { order?: string[]; size?: Record<string, number>; crop?: Record<string, Crop>; hidden?: string[] }
export const DRAWING = 'drawing'
const KEY = (id: string) => `cazen.ribbon.${id}`
export const LOOK_EVENT = 'cazen:ribbon-look'

export function readLook(obsId: string): RibbonLook {
  try { return JSON.parse(localStorage.getItem(KEY(obsId)) ?? '{}') as RibbonLook } catch { return {} }
}
export function writeLook(obsId: string, look: RibbonLook) {
  try { localStorage.setItem(KEY(obsId), JSON.stringify(look)) } catch { /* private mode: for this time only */ }
  window.dispatchEvent(new CustomEvent(LOOK_EVENT, { detail: obsId }))
}

/** Keys of an observation's pictures in their printed order: its photos, then the drawing crop. */
export function orderOf(look: RibbonLook, keys: string[]): string[] {
  const at = new Map((look.order ?? []).map((k, i) => [k, i]))
  return [...keys].sort((a, b) => (at.get(a) ?? 1e6 + keys.indexOf(a)) - (at.get(b) ?? 1e6 + keys.indexOf(b)))
}

const whole = (c?: Crop | null) => !c || (c.x <= 0 && c.y <= 0 && c.w >= 1 && c.h >= 1)

/** A picture cut to its crop and given its size. */
export async function lookPicture(pic: Picture, key: string, look: RibbonLook): Promise<Picture> {
  const scale = look.size?.[key]
  const crop = look.crop?.[key]
  if (whole(crop)) return scale ? { ...pic, scale } : pic
  const bitmap = await createImageBitmap(new Blob([pic.bytes as BlobPart], { type: 'image/jpeg' }))
  const c = crop!
  const sx = c.x * bitmap.width, sy = c.y * bitmap.height, sw = Math.max(1, c.w * bitmap.width), sh = Math.max(1, c.h * bitmap.height)
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(sw); canvas.height = Math.round(sh)
  canvas.getContext('2d')!.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
  bitmap.close?.()
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85))
  if (!blob) return pic
  return { bytes: new Uint8Array(await blob.arrayBuffer()), width: canvas.width, height: canvas.height, ...(scale ? { scale } : {}), ...(pic.caption ? { caption: pic.caption } : {}) }
}

/** An observation's printed pictures, as arranged: ordered, without the hidden, cropped and sized. */
export async function arranged(obsId: string, photos: { key: string; pic: Picture }[], drawing: Picture | null): Promise<{ photos: Picture[]; drawing: Picture | null; all: Picture[] }> {
  const look = readLook(obsId)
  const byKey = new Map(photos.map((p) => [p.key, p.pic]))
  if (drawing) byKey.set(DRAWING, drawing)
  const keys = orderOf(look, [...photos.map((p) => p.key), ...(drawing ? [DRAWING] : [])]).filter((k) => !(look.hidden ?? []).includes(k))
  const all: Picture[] = []
  for (const k of keys) all.push({ ...(await lookPicture(byKey.get(k)!, k, look)), ...(k === DRAWING ? { drawing: true } : {}) })
  return { photos: all, drawing: null, all }
}
