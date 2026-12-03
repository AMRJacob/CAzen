import { useEffect, useRef, useState } from 'react'
import { inkRuns, isHandContact, samplesFrom, type InkPoint } from '../lib/ink'
import { INK_BLUE } from '../lib/pdf/certify'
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
  const pad = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const told = useRef(onChange)
  told.current = onChange

  useEffect(() => {
    let live = true
    mySignature()
      .then((s) => { if (live) { setImage(s); if (!draw) told.current?.(s); if ((!s && start) || draw) setDrawing(true) } })
      .catch((e) => { if (live) { setImage(null); setError(message(e)) } })
    return () => { live = false }
  }, [start, draw])

  // The pad is written on the way the sketch pad is: the same sampling of the pencil (every
  // position it passed through, with how hard it pressed), the same telling of a resting hand from
  // a contact that is meant, and the same strokes — cut into runs of even width — drawn as paths.
  const [strokes, setStrokes] = useState<InkPoint[][]>([])
  const wet = useRef<InkPoint[] | null>(null)
  const [, redraw] = useState(0)
  const writing = useRef<number | null>(null)
  const hands = useRef(new Set<number>())
  const penAt = useRef(0)
  const penUsed = useRef(false)
  const frame = useRef(0)
  const BASE = 2.6
  const at = (e: PointerEvent) => { const r = pad.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const show = () => { cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(() => redraw((n) => n + 1)) }
  function down(e: React.PointerEvent) {
    if (e.pointerType === 'pen') { penAt.current = Date.now(); penUsed.current = true }
    // A hand resting while the pencil writes — and any touch at all once a pencil has signed here.
    if (isHandContact(e, { hands: hands.current, fingers: 0, penAt: penAt.current, now: Date.now(), sized: penUsed.current }) || (penUsed.current && e.pointerType === 'touch')) { hands.current.add(e.pointerId); return }
    if (writing.current != null || (e.pointerType === 'mouse' && e.button !== 0)) return
    e.preventDefault()
    writing.current = e.pointerId
    try { pad.current?.setPointerCapture(e.pointerId) } catch { /* not fatal */ }
    wet.current = samplesFrom(e.nativeEvent as PointerEvent, at)
    setError(null); show()
  }
  function move(e: React.PointerEvent) {
    if (e.pointerType === 'pen') penAt.current = Date.now()
    if (writing.current !== e.pointerId || !wet.current) return
    e.preventDefault()
    wet.current.push(...samplesFrom(e.nativeEvent as PointerEvent, at))
    show()
  }
  function up(e: React.PointerEvent) {
    hands.current.delete(e.pointerId)
    if (writing.current !== e.pointerId) return
    writing.current = null
    const done = wet.current
    wet.current = null
    if (done?.length) setStrokes((all) => [...all, done])
  }
  // Nothing of the system's while signing: no scrolling under the pencil, no copy / look-up bubble, no menu.
  useEffect(() => {
    const el = pad.current
    if (!drawing || !el) return
    const stop = (e: Event) => e.preventDefault()
    el.addEventListener('touchstart', stop, { passive: false }); el.addEventListener('touchmove', stop, { passive: false })
    el.addEventListener('contextmenu', stop); el.addEventListener('selectstart', stop)
    return () => {
      el.removeEventListener('touchstart', stop); el.removeEventListener('touchmove', stop)
      el.removeEventListener('contextmenu', stop); el.removeEventListener('selectstart', stop)
    }
  }, [drawing])
  useEffect(() => { if (drawing) { setStrokes([]); wet.current = null; hands.current.clear(); penUsed.current = false } }, [drawing])

  /** The strokes as a picture: drawn large, so the signature stays sharp on a printed certificate. */
  function picture(): HTMLCanvasElement | null {
    const el = pad.current
    if (!el || !strokes.length) return null
    const k = 3, c = document.createElement('canvas')
    c.width = Math.round(el.clientWidth * k); c.height = Math.round(el.clientHeight * k)
    const ctx = c.getContext('2d')!
    ctx.scale(k, k); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK_BLUE; ctx.fillStyle = INK_BLUE
    for (const st of strokes) {
      if (st.length < 2) { ctx.beginPath(); ctx.arc(st[0][0], st[0][1], BASE / 2, 0, Math.PI * 2); ctx.fill(); continue }
      for (const run of inkRuns(st, BASE)) { ctx.lineWidth = run.width; ctx.stroke(new Path2D(run.d)) }
    }
    return c
  }

  async function keep(next: string | null) {
    setBusy(true); setError(null)
    try { await saveSignature(next); setImage(next); setDrawing(false); onChange?.(next) }
    catch (e) { setError(message(e)) } finally { setBusy(false) }
  }
  function keepDrawn() {
    const c = picture()
    const png = c ? inkOnly(c) : null
    if (!png) { setError('Sign in the box first.'); return }
    void keep(png)
  }
  function clear() { setStrokes([]); wet.current = null; setError(null) }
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
          <div ref={pad} className="sig-pad" role="img" aria-label="Sign here, with a pencil, finger or mouse"
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <svg aria-hidden="true">
              {[...strokes, ...(wet.current ? [wet.current] : [])].map((st, i) => st.length < 2
                ? <circle key={i} cx={st[0][0]} cy={st[0][1]} r={BASE / 2} fill={INK_BLUE} />
                : inkRuns(st, BASE).map((run, k) => <path key={`${i}.${k}`} d={run.d} stroke={INK_BLUE} strokeWidth={run.width} fill="none" strokeLinecap="round" strokeLinejoin="round" />))}
            </svg>
          </div>
          <div className="sig-actions">
            <button className="primary-lite" disabled={busy} onClick={keepDrawn}>{busy ? 'Keeping…' : 'Keep this signature'}</button>
            <button className="link" disabled={!strokes.length} onClick={() => setStrokes((all) => all.slice(0, -1))}>Undo</button>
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
