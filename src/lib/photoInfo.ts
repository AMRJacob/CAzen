import { db, storedSession, whoAmI } from './supabase'
import { queue } from './offline/outbox'

/**
 * When a photograph was taken and who took it (Jacob, 12/1: hover a photo anywhere to see it).
 *
 * Kept per stored photo (`photo_info`, migration 0057), written when the photo is kept, through
 * the outbox so it waits for signal with the photo. On this device it is remembered at once.
 * Photos from before this have no row; for those the time the file was kept is read from its
 * name ("… 20261201-114003 abc.jpg") and who took it is not known.
 */
export interface PhotoInfo { takenAt: string | null; keptAt: string | null; byName: string | null; known: boolean }

const KEY = 'cazen.photoInfo'
let mine: Record<string, PhotoInfo> | null = null
const local = () => {
  if (!mine) { try { mine = JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { mine = {} } }
  return mine!
}
const keepLocal = (path: string, i: PhotoInfo) => {
  const m = local(); m[path] = i
  // The newest few thousand are enough: older ones are on the server.
  const keys = Object.keys(m); if (keys.length > 3000) for (const k of keys.slice(0, keys.length - 3000)) delete m[k]
  try { localStorage.setItem(KEY, JSON.stringify(m)) } catch { /* full: the server has it */ }
}

/** The person signed in, as a name to show. */
async function myName(): Promise<string | null> {
  try {
    // The session kept on this device answers without the network; asking the library can wait
    // on a token refresh with a weak signal.
    const u = storedSession()?.user ?? (await db().auth.getSession()).data.session?.user
    const meta = (u?.user_metadata ?? {}) as { full_name?: string; name?: string }
    return meta.full_name || meta.name || u?.email || null
  } catch { return null }
}

/** When a JPEG says it was taken (EXIF DateTimeOriginal), if it says. */
export async function exifTakenAt(file: Blob): Promise<string | null> {
  try {
    const b = new DataView(await file.slice(0, 256 * 1024).arrayBuffer())
    if (b.getUint16(0) !== 0xffd8) return null
    let o = 2
    while (o + 4 < b.byteLength) {
      const marker = b.getUint16(o), len = b.getUint16(o + 2)
      if (marker === 0xffe1 && b.getUint32(o + 4) === 0x45786966) {
        const t = o + 10, little = b.getUint16(t) === 0x4949
        const u16 = (x: number) => b.getUint16(x, little), u32 = (x: number) => b.getUint32(x, little)
        const find = (ifd: number, tag: number): number | null => {
          const n = u16(ifd)
          for (let k = 0; k < n; k++) { const e = ifd + 2 + k * 12; if (u16(e) === tag) return e }
          return null
        }
        const ifd0 = t + u32(t + 4)
        const ex = find(ifd0, 0x8769)
        const read = (e: number | null) => {
          if (e === null) return null
          const at = t + u32(e + 8), s = Array.from({ length: 19 }, (_, k) => String.fromCharCode(b.getUint8(at + k))).join('')
          const m = /^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(s)
          return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).toISOString() : null
        }
        return (ex !== null ? read(find(t + u32(ex + 8), 0x9003)) : null) ?? read(find(ifd0, 0x0132))
      }
      if ((marker & 0xff00) !== 0xff00) return null
      o += 2 + len
    }
  } catch { /* not readable: no time from the camera */ }
  return null
}

/** The time in a stored photo's name: when it was kept. */
export function keptFromName(path: string): string | null {
  const m = / (\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})(?: \(\d+\))? \w{3}\.jpg$/.exec(path)
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).toISOString() : null
}

/**
 * Whether the server keeps photo info (migration 0057). Until it is known to, a photo's info is
 * kept on this device only, so nothing waits in the outbox for a table that is not there.
 */
const HAS = 'cazen.photoInfo.ready'
let ready: boolean | null = (() => { try { return localStorage.getItem(HAS) === '1' ? true : null } catch { return null } })()
async function serverKeeps(): Promise<boolean> {
  if (ready !== null) return ready
  if (!navigator.onLine) return false
  try {
    const { error } = await db().from('photo_info').select('path').limit(1)
    ready = !error
    if (ready) try { localStorage.setItem(HAS, '1') } catch { /* fine */ }
    return ready
  } catch { return false }
}

/** Record a photo just kept: taken when (the camera's time, else the file's, else now) and by whom. */
export async function recordPhoto(projectId: string, path: string, from?: { takenAt?: string | null; byName?: string | null; by?: string | null }) {
  const now = new Date().toISOString()
  const info: PhotoInfo = { takenAt: from?.takenAt ?? now, keptAt: now, byName: from?.byName ?? await myName(), known: true }
  keepLocal(path, info)
  if (!(await serverKeeps())) return
  const by = from && 'by' in from ? from.by ?? null : storedSession()?.user.id ?? await whoAmI()
  await queue(projectId, { kind: 'row.put', table: 'photo_info', row: { id: crypto.randomUUID(), project_id: projectId, path, taken_at: info.takenAt, kept_at: now, ...(by ? { taken_by: by } : {}), by_name: info.byName } })
    .catch(() => { /* remembered here; the photo itself still goes */ })
}

/** What is known of a photo, asking the server once for any not on this device. */
const asking = new Map<string, Promise<PhotoInfo>>()
export function photoInfo(path: string): Promise<PhotoInfo> {
  const here = local()[path]
  if (here) return Promise.resolve(here)
  if (!asking.has(path)) asking.set(path, (async () => {
    try {
      const { data: rows, error } = await db().from('photo_info').select('taken_at, kept_at, by_name').eq('path', path).limit(1)
      const data = rows?.[0]
      if (!error && data) { const i: PhotoInfo = { takenAt: data.taken_at, keptAt: data.kept_at, byName: data.by_name, known: true }; keepLocal(path, i); return i }
    } catch { /* offline or not set up: from the name */ }
    const kept = keptFromName(path)
    return { takenAt: null, keptAt: kept, byName: null, known: false }
  })())
  return asking.get(path)!
}

/** What a copy of a kept photo carries over: when the original was taken, and by whom. */
export async function originOf(path: string): Promise<{ takenAt: string | null; byName: string | null }> {
  const i = await photoInfo(path).catch(() => null)
  return { takenAt: i?.takenAt ?? i?.keptAt ?? null, byName: i?.byName ?? null }
}
