import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useProject } from '../lib/project'
import { all, held } from '../lib/offline/store'
import { drain, retrySetAside, setAside, SET_ASIDE_EVENT, SIGN_IN_EVENT, type SetAside } from '../lib/offline/outbox'
import { db } from '../lib/supabase'

/**
 * Said when the signal goes while somebody is inside a project that is not on this device.
 *
 * A project that was downloaded carries on working and says nothing. One that was not has
 * nothing behind it once the connection drops — pages that load empty, changes that go
 * nowhere — and the kind thing is to say so plainly rather than let each page fail in its own
 * way. It goes away by itself when the connection comes back.
 */
export function OfflineNotice() {
  const { current } = useProject()
  const place = useLocation()
  const [online, setOnline] = useState(() => navigator.onLine)
  const [here, setHere] = useState(true)

  useEffect(() => {
    const now = () => setOnline(navigator.onLine)
    window.addEventListener('online', now); window.addEventListener('offline', now)
    return () => { window.removeEventListener('online', now); window.removeEventListener('offline', now) }
  }, [])

  useEffect(() => {
    let gone = false
    if (!current) return
    held(current.id).then((h) => { if (!gone) setHere(!!h) }).catch(() => { if (!gone) setHere(false) })
    return () => { gone = true }
  }, [current, online])

  // The project list has its own way of saying it: the projects that can't be opened are greyed.
  if (online || !current || here || place.pathname === '/') return <QueueNotice />
  return (
    <div className="offline-notice" role="alert">
      <strong>Not connected to the internet.</strong> Connect to the internet to keep working.
    </div>
  )
}

/**
 * What this device is holding that the server hasn't taken: changes waiting for a sign-in that has
 * lapsed, and changes the server refused and that are set aside here rather than thrown away. Said
 * on every page, because the person holding the phone is the only one who can do anything about it.
 */
export function QueueNotice() {
  const [waiting, setWaiting] = useState(0)
  const [needSignIn, setNeedSignIn] = useState(false)
  const [aside, setAsideList] = useState<SetAside[]>([])
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let gone = false
    const look = async () => {
      const [q, a] = await Promise.all([all('outbox').catch(() => [] as unknown[]), setAside().catch(() => [] as SetAside[])])
      if (gone) return
      setWaiting(q.length); setAsideList(a)
      if (!q.length) setNeedSignIn(false)
    }
    const signIn = () => { setNeedSignIn(true); void look() }
    void look()
    const t = window.setInterval(look, 5000)
    window.addEventListener(SIGN_IN_EVENT, signIn)
    window.addEventListener(SET_ASIDE_EVENT, look)
    return () => { gone = true; window.clearInterval(t); window.removeEventListener(SIGN_IN_EVENT, signIn); window.removeEventListener(SET_ASIDE_EVENT, look) }
  }, [])

  if (needSignIn && waiting) return (
    <div className="offline-notice" role="alert">
      <strong>Your sign-in has run out.</strong> {waiting} change{waiting === 1 ? ' is' : 's are'} kept on this phone and will be sent once you sign in again — nothing is lost.{' '}
      <button className="link" onClick={() => { void db().auth.signOut({ scope: 'local' }) }}>Sign in again</button>
    </div>
  )
  if (!aside.length) return null
  const copy = () => {
    const blob = new Blob([JSON.stringify(aside, null, 2)], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
    a.download = `CAzen changes not sent ${new Date().toISOString().slice(0, 16).replace(':', '')}.json`
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }
  return (
    <div className="offline-notice" role="alert">
      <strong>{aside.length} change{aside.length === 1 ? ' was' : 's were'} refused by the server</strong> and {aside.length === 1 ? 'is' : 'are'} kept on this phone ({aside[0].error}).{' '}
      <button className="link" disabled={busy} onClick={async () => { setBusy(true); try { await retrySetAside(); await drain() } finally { setBusy(false) } }}>Try again</button>{' · '}
      <button className="link" onClick={copy}>Save a copy</button>
    </div>
  )
}
