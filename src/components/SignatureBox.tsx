import { useEffect, useRef, useState } from 'react'
import { message } from '../lib/errors'
import { inkOnly, mySignature, saveSignature, signatureOnThisComputer } from '../lib/signature'

/**
 * A person's own signature: drawn here, or taken from a picture of one, and kept with their
 * account. It is put on the pay applications they certify, and nobody else can see or use it.
 */
export function SignatureBox({ onChange, start, draw, onCancel }: {
  /** Open on the pad even when there is a signature already: to sign afresh. */
  draw?: boolean
  /** Told when signing afresh is called off. */
  onCancel?: () => void
  /** Told the signature whenever it is loaded, kept or removed. */
  onChange?: (image: string | null) => void
  /** Open ready to draw when there is none yet. */
  start?: boolean
}) {
  const [image, setImage] = useState<string | null | undefined>(undefined)
  const [drawing, setDrawing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pad = useRef<HTMLCanvasElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const inked = useRef(false)
  const told = useRef(onChange)
  told.current = onChange

  useEffect(() => {
    let live = true
    mySignature()
      .then((s) => { if (live) { setImage(s); if (!draw) told.current?.(s); if ((!s && start) || draw) setDrawing(true) } })
      .catch((e) => { if (live) { setImage(null); setError(message(e)) } })
    return () => { live = false }
  }, [start, draw])

  // The pad: ink follows the pen, mouse or finger, smoothed through the midpoints between samples.
  useEffect(() => {
    const c = pad.current
    if (!drawing || !c) return
    const dpr = Math.min(3, window.devicePixelRatio || 1)
    const box = c.getBoundingClientRect()
    c.width = Math.round(box.width * dpr); c.height = Math.round(box.height * dpr)
    const ctx = c.getContext('2d')!
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1b2d6b'
    inked.current = false
    let last: { x: number; y: number } | null = null, mid: { x: number; y: number } | null = null
    // One stroke at a time, from one pointer. Once a pencil has written here, fingers and the heel
    // of the hand are ignored, so a palm resting on the glass leaves no mark.
    let active: number | null = null, pencil = false
    const at = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr } }
    const width = (e: PointerEvent) => (e.pointerType === 'pen' && e.pressure > 0 ? 1.2 + e.pressure * 2.8 : 2.4) * dpr
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'pen') pencil = true
      if (active != null || (pencil && e.pointerType === 'touch') || (e.pointerType === 'mouse' && e.button !== 0)) return
      e.preventDefault()
      active = e.pointerId
      try { c.setPointerCapture(e.pointerId) } catch { /* the pointer is already gone */ }
      last = at(e); mid = last
      ctx.lineWidth = width(e)
      ctx.beginPath(); ctx.arc(last.x, last.y, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fillStyle = ctx.strokeStyle; ctx.fill()
      inked.current = true
    }
    const move = (e: PointerEvent) => {
      if (e.pointerId !== active || !last || !mid) return
      e.preventDefault()
      // Every sample the pencil took since the last frame, not just the latest: fast strokes stay smooth.
      const samples = e.getCoalescedEvents?.() ?? []
      for (const s of samples.length ? samples : [e]) {
        const p = at(s)
        const m = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 }
        ctx.lineWidth = width(s)
        ctx.beginPath(); ctx.moveTo(mid.x, mid.y); ctx.quadraticCurveTo(last.x, last.y, m.x, m.y); ctx.stroke()
        last = p; mid = m
      }
    }
    const up = (e: PointerEvent) => { if (e.pointerId === active) { active = null; last = null; mid = null } }
    // Nothing of the system's while signing: no scrolling under the pencil, no copy / look-up bubble, no menu.
    const stop = (e: Event) => e.preventDefault()
    c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move)
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up)
    c.addEventListener('touchstart', stop, { passive: false }); c.addEventListener('touchmove', stop, { passive: false })
    c.addEventListener('contextmenu', stop); c.addEventListener('selectstart', stop)
    return () => {
      c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move)
      c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up)
      c.removeEventListener('touchstart', stop); c.removeEventListener('touchmove', stop)
      c.removeEventListener('contextmenu', stop); c.removeEventListener('selectstart', stop)
    }
  }, [drawing])

  async function keep(next: string | null) {
    setBusy(true); setError(null)
    try { await saveSignature(next); setImage(next); setDrawing(false); onChange?.(next) }
    catch (e) { setError(message(e)) } finally { setBusy(false) }
  }
  function keepDrawn() {
    const c = pad.current
    const png = c && inked.current ? inkOnly(c) : null
    if (!png) { setError('Sign in the box first.'); return }
    void keep(png)
  }
  function clear() {
    const c = pad.current
    if (c) c.getContext('2d')!.clearRect(0, 0, c.width, c.height)
    inked.current = false; setError(null)
  }
  function fromFile(f: File | undefined) {
    if (!f) return
    const url = URL.createObjectURL(f)
    const img = new Image()
    img.onload = () => {
      const png = inkOnly(img)
      URL.revokeObjectURL(url)
      if (png) void keep(png); else setError('No signature could be made out in that picture.')
    }
    img.onerror = () => { URL.revokeObjectURL(url); setError('That file isn’t a picture CAzen can read. A PNG or JPG of the signature works.') }
    img.src = url
  }

  if (image === undefined) return <p className="muted small">Loading…</p>
  return (
    <div className="sig-box">
      {error && <div className="notice error small">{error}</div>}
      {signatureOnThisComputer && image && <p className="muted small">Kept on this computer for now; it moves to your account once the database is updated.</p>}
      {drawing ? (
        <>
          <canvas ref={pad} className="sig-pad" aria-label="Sign here, with a pencil, finger or mouse" />
          <div className="sig-actions">
            <button className="primary-lite" disabled={busy} onClick={keepDrawn}>{busy ? 'Keeping…' : 'Keep this signature'}</button>
            <button className="link" onClick={clear}>Clear</button>
            <button className="link" onClick={() => { setDrawing(false); setError(null); onCancel?.() }}>Cancel</button>
          </div>
        </>
      ) : (
        <>
          {image
            ? <div className="sig-shown"><img src={image} alt="Your signature" /></div>
            : <p className="muted small">No signature yet.</p>}
          <div className="sig-actions">
            <button className={image ? 'link' : 'primary-lite'} onClick={() => { setDrawing(true); setError(null) }}>{image ? 'Sign again' : 'Sign here'}</button>
            <button className="link" onClick={() => file.current?.click()}>Use a picture of it</button>
            {image && <button className="link danger-link" disabled={busy} onClick={() => void keep(null)}>Remove</button>}
          </div>
          <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { fromFile(e.target.files?.[0]); e.target.value = '' }} />
        </>
      )}
    </div>
  )
}
