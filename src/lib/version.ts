/**
 * Which build of CAzen this is, and whether a newer one is live.
 *
 * A home-screen app brought back to the front carries on with the page it already had: the
 * service worker takes the new release in behind it, but the code running is the old one until
 * the page is loaded again (Jacob, 11/30: the viewer still stopped at 800% hours after that
 * changed). So whenever the app comes to the front, and every half hour while it is open, the
 * live build's version.json is read; if it is not this one, a bar says so and offers a reload.
 * Nothing reloads by itself — something may be half typed.
 */
declare const __CAZEN_BUILD__: { sha: string; at: string } | undefined

export const BUILD: { sha: string; at: string } =
  typeof __CAZEN_BUILD__ !== 'undefined' ? __CAZEN_BUILD__ : { sha: 'dev', at: new Date().toISOString() }

/** "Nov 30, 2026, 5:20 PM · a85e6de" */
export function buildLabel(b = BUILD): string {
  const at = new Date(b.at)
  const when = Number.isNaN(at.getTime()) ? b.at
    : at.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })
  return `${when} · ${b.sha}`
}

export const NEWER_EVENT = 'cazen:newer-build'

/**
 * The live build last announced. Each newer one is announced in its turn (12/17: once one had
 * been, none after it was, so a copy left open for days never heard of the later releases).
 */
let told: string | null = null
async function look(): Promise<void> {
  if (!navigator.onLine || !import.meta.env.PROD) return
  try {
    const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' })
    if (!res.ok) return
    const live = (await res.json()) as { sha?: string; at?: string }
    if (live.at && live.at !== BUILD.at && live.at !== told) {
      told = live.at
      // Have the service worker take the new files in now, so the reload is quick and works offline after.
      navigator.serviceWorker?.getRegistration().then((r) => r?.update()).catch(() => {})
      window.dispatchEvent(new CustomEvent(NEWER_EVENT, { detail: live }))
    }
  } catch { /* no answer: ask again later */ }
}

export function watchForNewerBuild(): void {
  window.setTimeout(() => void look(), 5000)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') void look() })
  window.addEventListener('online', () => void look())
  window.setInterval(() => void look(), 30 * 60 * 1000)
}

/**
 * Load the app again, newest copy first (Jacob, 12/1: a home-screen app has no reload of its
 * own). The service worker is asked to fetch the live release before the page reloads, so the
 * reload comes up on it; if that takes more than a few seconds, or there is no signal, it reloads
 * anyway with what the device has.
 */
export async function refreshApp(): Promise<void> {
  try {
    const reg = await navigator.serviceWorker?.getRegistration()
    if (reg && navigator.onLine) await Promise.race([reg.update(), new Promise((done) => setTimeout(done, 4000))])
  } catch { /* reload regardless */ }
  window.location.reload()
}
