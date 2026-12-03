import { db } from './supabase'
import { notMigrated } from './payappsDb'

/**
 * A person's own signature, kept with their account (migration 0062) so it is there on whichever
 * computer they certify from. Nobody else can read it: the table hands each person only their row.
 */
const HERE = 'cazen.signature'
const here = { get: () => { try { return localStorage.getItem(HERE) } catch { return null } }, set: (v: string | null) => { try { if (v) localStorage.setItem(HERE, v); else localStorage.removeItem(HERE) } catch { /* not kept */ } } }
/** True once a signature had to be kept in this browser because the database has no place for it yet (migration 0062). */
export let signatureOnThisComputer = false

export async function mySignature(): Promise<string | null> {
  const { data, error } = await db().from('user_signatures').select('image').maybeSingle()
  if (error) {
    if (!notMigrated(error)) throw error
    signatureOnThisComputer = true
    return here.get()
  }
  const kept = (data as { image: string } | null)?.image ?? null
  // One kept in this browser before the database could take it moves to the account.
  const local = here.get()
  if (!kept && local) { try { await saveSignature(local); here.set(null); return local } catch { return local } }
  return kept
}

export async function saveSignature(image: string | null): Promise<void> {
  const { data: u } = await db().auth.getUser()
  const id = u.user?.id
  if (!id) throw new Error('Sign in to keep a signature.')
  const { error } = image
    ? await db().from('user_signatures').upsert({ user_id: id, image, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
    : await db().from('user_signatures').delete().eq('user_id', id)
  if (error) {
    if (!notMigrated(error)) throw error
    signatureOnThisComputer = true
    here.set(image)
  }
}

/** A PNG data URL as bytes, for putting on a PDF. */
export function pngBytes(dataUrl: string): Uint8Array {
  const b = atob(dataUrl.slice(dataUrl.indexOf(',') + 1))
  const out = new Uint8Array(b.length)
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i)
  return out
}

/**
 * A drawn or uploaded signature made ready to sit on a form: paper taken out (anything light
 * becomes clear, so a photo of a signature on white works), cropped to the ink, and no wider than
 * it needs to be. Returns null when there is no ink in it.
 */
export function inkOnly(source: HTMLCanvasElement | HTMLImageElement, maxWidth = 900): string | null {
  const sw = source instanceof HTMLImageElement ? source.naturalWidth : source.width
  const sh = source instanceof HTMLImageElement ? source.naturalHeight : source.height
  if (!sw || !sh) return null
  const scale = Math.min(1, 1600 / sw)
  const c = document.createElement('canvas')
  c.width = Math.round(sw * scale); c.height = Math.round(sh * scale)
  const ctx = c.getContext('2d')!
  ctx.drawImage(source, 0, 0, c.width, c.height)
  const img = ctx.getImageData(0, 0, c.width, c.height)
  const d = img.data
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1
  for (let i = 0; i < d.length; i += 4) {
    const light = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000
    // Paper is clear; ink keeps its colour and takes its strength from how dark it is.
    const a = d[i + 3] === 0 ? 0 : Math.max(0, Math.min(255, Math.round(((215 - light) / 110) * 255))) * (d[i + 3] / 255)
    d[i + 3] = a
    if (a > 40) {
      const p = i / 4, x = p % c.width, y = (p - x) / c.width
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y
    }
  }
  if (x1 < 0) return null
  ctx.putImageData(img, 0, 0)
  const pad = 6
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(c.width - 1, x1 + pad); y1 = Math.min(c.height - 1, y1 + pad)
  const w = x1 - x0 + 1, h = y1 - y0 + 1
  const k = Math.min(1, maxWidth / w)
  const out = document.createElement('canvas')
  out.width = Math.max(1, Math.round(w * k)); out.height = Math.max(1, Math.round(h * k))
  out.getContext('2d')!.drawImage(c, x0, y0, w, h, 0, 0, out.width, out.height)
  return out.toDataURL('image/png')
}

/** A signature in one ink: every stroke takes the colour, keeping how strongly it was drawn. */
export function inInk(dataUrl: string, colour: string): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = img.naturalWidth; c.height = img.naturalHeight
      const ctx = c.getContext('2d')
      if (!ctx || !c.width) { resolve(dataUrl); return }
      ctx.drawImage(img, 0, 0)
      // Paint the colour only where there is ink.
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = colour
      ctx.fillRect(0, 0, c.width, c.height)
      resolve(c.toDataURL('image/png'))
    }
    img.onerror = () => resolve(dataUrl)
    img.src = dataUrl
  })
}
