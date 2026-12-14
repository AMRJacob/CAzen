import { useEffect, useRef, useState } from 'react'
import { getDocument } from '../lib/pdf/pdfjs'
import { AMOUNT_SIZE, DATE_SIZE, INK_BLUE, certifyPdf, placesFrom, type Places } from '../lib/pdf/certify'
import type { CertAt } from '../lib/payTable'
import { inInk, mySignature, pngBytes } from '../lib/signature'
import { message } from '../lib/errors'
import { SignatureBox } from './SignatureBox'

/**
 * Certifying an application on the contractor's own PDF.
 *
 * The cover sheet is shown with the amount certified, the signature and the date sitting where
 * the form asks for them. Each can be dragged if the form is laid out differently; what is seen
 * here is what is written on the PDF.
 */
export function CertifyPdf({ bytes, at, amount, asked, explain, title, onCertify, onClose }: {
  bytes: Uint8Array
  /** Where the cover sheet's certificate lines were found when the PDF was read. */
  at?: CertAt | null
  amount: number
  asked: number
  /** Why the amount is not the amount applied for, when it is not. */
  explain?: string
  title: string
  /** The signed PDF and what was certified. */
  onCertify: (signed: Uint8Array, amount: number) => Promise<void>
  onClose: () => void
}) {
  const [places, setPlaces] = useState<Places>(() => placesFrom(at))
  // The signature as kept, and as it goes on the certificate: in blue ink, whatever it was drawn or scanned in.
  const [kept, setSignature] = useState<string | null | undefined>(undefined)
  const [signature, setInked] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    let live = true
    if (!kept) { setInked(kept); return }
    void inInk(kept, INK_BLUE).then((x) => { if (live) setInked(x) })
    return () => { live = false }
  }, [kept])
  const [amountText, setAmountText] = useState(() => amount.toLocaleString('en-US', { style: 'currency', currency: 'USD' }))
  const [dateText, setDateText] = useState(() => new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [ratio, setRatio] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [resign, setResign] = useState(false)
  // Any of the three can be left off the PDF — a contractor often fills the amount in already.
  type Part = 'amount' | 'signature' | 'date'
  const NAMES: Record<Part, string> = { amount: 'amount', signature: 'signature', date: 'date' }
  const [off, setOff] = useState<Part[]>([])
  const [menu, setMenu] = useState<{ part: Part; x: number; y: number } | null>(null)
  useEffect(() => {
    if (!menu) return
    const away = (e: Event) => { const t = e.target as HTMLElement | null; if (t?.closest && !t.closest('.certify-menu')) setMenu(null) }  // (the page itself scrolling is no click away)
    window.addEventListener('pointerdown', away); window.addEventListener('scroll', away, true)
    return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('scroll', away, true) }
  }, [menu])
  const ask = (part: Part) => (e: React.MouseEvent) => { e.preventDefault(); setMenu({ part, x: e.clientX, y: e.clientY }) }
  const canvas = useRef<HTMLCanvasElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  // The page is shown as large as the window allows, in its own shape.
  const room = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  useEffect(() => {
    const el = room.current
    if (!el || !ratio) return
    const fit = () => {
      const w = Math.min(el.clientWidth, Math.max(320, el.clientHeight) * ratio, 1500)
      setSize({ w, h: w / ratio })
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ratio])

  useEffect(() => {
    let live = true
    mySignature().then((x) => { if (live) setSignature(x) }).catch(() => { if (live) setSignature(null) })
    return () => { live = false }
  }, [])

  // The cover sheet, drawn once.
  useEffect(() => {
    let live = true
    const task = getDocument({ data: bytes.slice() })
    task.promise.then(async (pdf) => {
      const page = await pdf.getPage(Math.min(places.page, pdf.numPages))
      const one = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: Math.min(2.5, 1800 / one.width) })
      const c = canvas.current
      if (!live || !c) return
      c.width = Math.floor(viewport.width); c.height = Math.floor(viewport.height)
      await page.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport }).promise
      if (live) setRatio(viewport.width / viewport.height)
    }).catch((e) => { if (live) setError(message(e)) })
    return () => { live = false; void task.destroy() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bytes])

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [busy, onClose])

  /** Drag one of the three to where it belongs. */
  const drag = (which: 'amount' | 'signature' | 'date') => (e: React.PointerEvent) => {
    const box = sheet.current?.getBoundingClientRect()
    if (!box) return
    if (e.button === 2) return
    e.preventDefault()
    const from = places[which], x0 = e.clientX, y0 = e.clientY
    // Held still under a finger or pencil: the same menu a right-click gives.
    let held: number | undefined = e.pointerType === 'mouse' ? undefined : window.setTimeout(() => { held = undefined; up(); setMenu({ part: which, x: x0, y: y0 }) }, 550)
    const move = (m: PointerEvent) => {
      if (held != null && Math.hypot(m.clientX - x0, m.clientY - y0) > 6) { window.clearTimeout(held); held = undefined }
      const x = Math.min(0.98, Math.max(0, from.x + (m.clientX - x0) / box.width))
      const y = Math.min(1, Math.max(0.02, from.y + (m.clientY - y0) / box.height))
      setPlaces((p) => ({ ...p, [which]: { ...p[which], x, y } }))
    }
    const up = () => { if (held != null) window.clearTimeout(held); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up) }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
  }
  const resize = (by: number) => setPlaces((p) => ({ ...p, signature: { ...p.signature, h: Math.min(0.2, Math.max(0.025, p.signature.h * by)) } }))

  const typed = Number(amountText.replace(/[$,\s]/g, ''))
  const valid = amountText.trim() !== '' && Number.isFinite(typed)
  async function certify() {
    if (!valid || busy) return
    setBusy(true); setError(null)
    try {
      const signed = await certifyPdf(bytes, { places, amount: off.includes('amount') ? '' : amountText.trim(), date: off.includes('date') ? '' : dateText.trim(), signature: signature && !off.includes('signature') ? pngBytes(signature) : null })
      await onCertify(signed, Math.round(typed * 100) / 100)
    } catch (e) { setError(message(e)); setBusy(false) }
  }

  const differs = valid && Math.abs(typed - asked) >= 0.005
  return (
    <div className="certify" role="dialog" aria-label={title}>
      <div className="certify-bar">
        <strong>{title}</strong>
        <label>Amount certified <input className="mono" value={amountText} onChange={(e) => setAmountText(e.target.value)} aria-invalid={!valid} /></label>
        <label>Date <input value={dateText} onChange={(e) => setDateText(e.target.value)} /></label>
        {signature && (
          <span className="certify-size" title="Signature size">
            <button className="link" onClick={() => resize(1 / 1.12)} aria-label="Smaller signature">−</button>
            <span className="muted small">signature</span>
            <button className="link" onClick={() => resize(1.12)} aria-label="Larger signature">+</button>
          </span>
        )}
        {signature && !resign && <button className="link" onClick={() => setResign(true)}>Sign again</button>}
        <span className="certify-go">
          <button className="link" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="primary-lite" disabled={!valid || busy || signature === undefined} onClick={() => void certify()}>
            {busy ? 'Certifying…' : signature && !off.includes('signature') ? 'Certify and download' : 'Certify without a signature'}
          </button>
        </span>
      </div>
      {error && <div className="notice error">{error}</div>}
      {off.length > 0 && (
        <div className="certify-off">
          <span className="muted small">Left off the PDF:</span>
          {off.map((p) => <button key={p} className="link" onClick={() => setOff((o) => o.filter((x) => x !== p))}>Put the {NAMES[p]} back</button>)}
        </div>
      )}
      {menu && (
        <div className="certify-menu" role="menu" style={{ left: Math.min(menu.x, window.innerWidth - 230), top: Math.min(menu.y, window.innerHeight - 60) }}>
          <button role="menuitem" onClick={() => { setOff((o) => [...o.filter((x) => x !== menu.part), menu.part]); setMenu(null) }}>Leave the {NAMES[menu.part]} off the PDF</button>
        </div>
      )}
      {differs && explain && (
        <div className="notice certify-explain">
          <span>{explain}</span>
          <button className="link" onClick={() => { void navigator.clipboard?.writeText(explain).then(() => setCopied(true)) }}>{copied ? 'Copied' : 'Copy'}</button>
        </div>
      )}
      {(signature === null || resign) && (
        <div className="card certify-sign">
          <strong>Your signature</strong>
          <span className="muted small"> — sign with a pencil, finger or mouse. Kept with your account for next time (Settings → Personal preferences).</span>
          <SignatureBox key={resign ? 'again' : 'first'} start draw={resign} onChange={(x) => { setSignature(x); if (x && resign) setResign(false) }} onCancel={resign ? () => setResign(false) : undefined} />
        </div>
      )}
      <div className="certify-page" ref={room}>
        <div className="certify-sheet" ref={sheet} style={size ? { width: size.w, height: size.h } : { width: '100%', aspectRatio: '1.294' }}>
          <canvas ref={canvas} />
          {ratio && size && (
            <>
              {!off.includes('amount') && <span className="certify-mark certify-text" style={{ left: `${places.amount.x * 100}%`, top: `${places.amount.y * 100}%`, fontSize: `${AMOUNT_SIZE * 100}cqh` }}
                onPointerDown={drag('amount')} onContextMenu={ask('amount')} title="Drag to move; right-click to leave it off">{amountText || ' '}</span>}
              {!off.includes('date') && <span className="certify-mark certify-text" style={{ left: `${places.date.x * 100}%`, top: `${places.date.y * 100}%`, fontSize: `${DATE_SIZE * 100}cqh` }}
                onPointerDown={drag('date')} onContextMenu={ask('date')} title="Drag to move; right-click to leave it off">{dateText || ' '}</span>}
              {signature && !off.includes('signature') && (
                <img className="certify-mark" src={signature} alt="Your signature" draggable={false}
                  style={{ left: `${places.signature.x * 100}%`, top: `${places.signature.y * 100}%`, height: `${places.signature.h * 100}cqh` }}
                  onPointerDown={drag('signature')} onContextMenu={ask('signature')} title="Drag to move; right-click to leave it off" />
              )}
            </>
          )}
        </div>
      </div>
      <p className="muted small certify-foot">Drag the amount, signature or date if they don’t sit on their lines; right-click one (or hold on it) to leave it off. The rest of the PDF is left as the contractor sent it.</p>
    </div>
  )
}
