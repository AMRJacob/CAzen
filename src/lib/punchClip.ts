import type { Observation } from './observations'

/**
 * Punch items copied or cut from one list, to paste into this list or another (Jacob, 12/1).
 * Kept for the session so it survives going from one list to another; the items' text also goes
 * on the system clipboard, one line each, to paste into a document.
 */
export interface Clip { mode: 'copy' | 'cut'; from: string; items: Observation[] }
const KEY = 'cazen.punch.clip'

export function readClip(): Clip | null {
  try { const c = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Clip | null; return c && Array.isArray(c.items) && c.items.length ? c : null } catch { return null }
}
export function writeClip(c: Clip | null) {
  try { if (c) sessionStorage.setItem(KEY, JSON.stringify(c)); else sessionStorage.removeItem(KEY) } catch { /* private mode */ }
  if (c) {
    const text = c.items.map((o) => [o.room?.trim(), o.title].filter(Boolean).join(' — ')).join('\n')
    navigator.clipboard?.writeText(text).catch(() => { /* not allowed here: the app's own clipboard still has them */ })
  }
}
