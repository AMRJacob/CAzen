import type { Session } from '@supabase/supabase-js'
import { readPref, usePref, writePref } from './prefs'
import { db, storedSession } from './supabase'
import type { OvLayouts } from './overviewLayout'

/**
 * Personal preferences (Jacob, 12/3): each person's own choices about how CAzen works for them,
 * under Settings → Personal preferences. Kept with the person's sign-in (their account's own data,
 * `user_metadata.prefs`), so they follow the person to another phone or computer; and on the
 * device, under that person, so they hold with no signal and are read without asking anyone.
 *
 * The newer copy wins: a choice made on this device with no signal is sent when there is one.
 */
export interface Personal {
  /** Photo caption bypass: a photo goes straight onto the punch item, with no caption window. */
  photoBypassPunch: boolean
  /** The same for field-notes pages and observations. */
  photoBypassField: boolean
  /** How the person arranges a project's Overview, per kind of screen (src/lib/overviewLayout.ts). */
  overview: OvLayouts
}
export const PERSONAL_DEFAULTS: Personal = { photoBypassPunch: false, photoBypassField: false, overview: {} }

interface Kept { values: Partial<Personal>; at: string; unsent?: boolean }
const key = (uid: string | null | undefined) => `cazen.personal.${uid ?? 'nobody'}`
const me = () => storedSession()?.user.id ?? null
const kept = (uid = me()): Kept => readPref<Kept>(key(uid), { values: {}, at: '' })

export function personal(): Personal { return { ...PERSONAL_DEFAULTS, ...kept().values } }

/** Each preference and a way to set it, kept in step wherever it is read. */
export function usePersonal(): [Personal, <K extends keyof Personal>(k: K, v: Personal[K]) => void] {
  const [k, write] = usePref<Kept>(key(me()), { values: {}, at: '' })
  const set = <K extends keyof Personal>(name: K, v: Personal[K]) => {
    const next: Kept = { values: { ...k.values, [name]: v }, at: new Date().toISOString(), unsent: true }
    write(next)
    void send(next)
  }
  return [{ ...PERSONAL_DEFAULTS, ...k.values }, set]
}

let sending: string | null = null
async function send(k: Kept) {
  const uid = me()
  if (!uid || !navigator.onLine || sending === k.at) return
  sending = k.at
  try {
    const { error } = await db().auth.updateUser({ data: { prefs: { values: k.values, at: k.at } } })
    if (!error) {
      const now = kept(uid)
      if (now.at === k.at) writePref(key(uid), { ...now, unsent: false })
    }
  } catch { /* sent the next time the app starts with a signal */ }
  finally { if (sending === k.at) sending = null }
}

/**
 * Called whenever the session is known or changes: the account's copy, if newer, comes to this
 * device; a choice made here that has not reached the account goes to it.
 */
export function syncPersonal(session: Session | null) {
  const uid = session?.user.id
  if (!uid) return
  const theirs = (session.user.user_metadata?.prefs ?? null) as Kept | null
  const here = kept(uid)
  if (theirs?.at && theirs.at > here.at) writePref(key(uid), { values: theirs.values ?? {}, at: theirs.at, unsent: false })
  else if (here.unsent) void send(here)
}
