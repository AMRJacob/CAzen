import { useEffect, useState } from 'react'
import { BUILD, buildLabel, NEWER_EVENT, refreshApp } from '../lib/version'

/** The build this copy is: "CAzen · Nov 30, 2026, 5:20 PM · a85e6de" — at the foot of Settings and the project page. */
export function BuildLine({ refresh = false }: { refresh?: boolean }) {
  const [busy, setBusy] = useState(false)
  return (
    <p className="muted small build-line">
      CAzen version {buildLabel(BUILD)}
      {/* A home-screen app has no reload button of its own (Jacob, 12/1). */}
      {refresh && (
        <button type="button" className="build-refresh" disabled={busy} onClick={() => { setBusy(true); void refreshApp() }}>
          {busy ? 'Refreshing…' : 'Refresh app'}
        </button>
      )}
    </p>
  )
}

/**
 * Says when a newer build is live than the one running, with a reload. It never reloads by
 * itself: something may be half typed.
 */
export function NewerBuildBar() {
  const [live, setLive] = useState<{ sha: string; at: string } | null>(null)
  const [gone, setGone] = useState(false)
  useEffect(() => {
    // A later release brings the bar back, even after "Not now" for an earlier one.
    const on = (e: Event) => { setLive((e as CustomEvent<{ sha: string; at: string }>).detail); setGone(false) }
    window.addEventListener(NEWER_EVENT, on)
    return () => window.removeEventListener(NEWER_EVENT, on)
  }, [])
  if (!live || gone) return null
  return (
    <div className="newer-build" role="status">
      <span>A newer version of CAzen is live ({buildLabel(live)}). This copy is {BUILD.sha}.</span>
      <button className="primary-lite" onClick={() => window.location.reload()}>Reload</button>
      <button className="link" aria-label="Not now" onClick={() => setGone(true)}>Not now</button>
    </div>
  )
}
