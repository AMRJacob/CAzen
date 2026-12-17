import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PdfStrip } from './PdfStrip'
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import { getDocument } from '../lib/pdf/pdfjs'
import { useDetailRender, usePageRender, usePageZoom } from '../lib/pdf/zoomPan'
import { useManualMarkup, type ManualTarget } from './ManualMarkup'

/**
 * Look at a document before issuing it, in the app.
 *
 * It replaces opening a tab for it, which on a phone is two problems: the tab is built after the
 * PDF is, by which time Safari no longer counts it as something the person asked for and blocks it;
 * and a submittal package — a transmittal with the contractor's PDF behind it — is the one thing
 * worth paging through on the way out the door. Drawn with the same hand as the sheet viewer, so a
 * document zooms and pans exactly like a drawing does.
 */
/** The gap kept between a page's edge and the window's when reading through. */
const EDGE = 10

export function PdfPreview({ bytes, title, onClose, onDownload, actions, step, extra, flow, docked, startPage, onPageSeen, mark, onMark, marks, zones, onZone, markup }: {
  /** With flow: a project manual section that can be marked up (12/17), with the shared tools. */
  markup?: ManualTarget
  /** Change where a zone is read from (its tag), or open the whole reading setup (none). Without it the overlay is only shown. */
  onZone?: (tag?: { kind: 'col' | 'cover'; key: string }) => void
  /** Where things were read from on the document: offered as a switch in the bar, off to begin with. (Scrolling view only.) */
  zones?: import('./PdfStrip').StripZone[]
  /** Places pointed at on the pages, shown as highlights. */
  marks?: import('./PdfStrip').StripMark[]
  /** With flow: a box on a page (where a figure was read), brought into view when it changes page or is first given. */
  mark?: import('./PdfStrip').StripMark | null
  onMark?: (m: import('./PdfStrip').StripMark) => void
  /** With flow: told the page being read (1-based) as it changes. */
  onPageSeen?: (n: number) => void
  /** With flow: the page to open at (1-based). */
  startPage?: number
  /** Kept to the right of the page rather than over it, to read beside what is on the page. */
  docked?: boolean
  /** Read straight through: every page of the document one under another, scrolled. The
   *  arrows stay and move a page at a time. For a section of the project manual. */
  flow?: boolean
  bytes: Uint8Array
  title: string
  onClose: () => void
  onDownload?: () => void
  /** Other things to do with the document, as buttons beside Download. */
  actions?: { label: string; title?: string; disabled?: boolean; onClick: () => void }[]
  /** Move to the next or previous document in a list — a page of an upload being named. */
  step?: { label: string; onPrev?: () => void; onNext?: () => void }
  /** A strip under the bar: fields that belong with the document being looked at. */
  extra?: React.ReactNode
}) {
  const mk = useManualMarkup(flow ? markup : undefined)
  const canvas = useRef<HTMLCanvasElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const pageEl = useRef<HTMLDivElement>(null)
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [page, setPage] = useState<PDFPageProxy | null>(null)
  const [number, setNumber] = useState(1)
  const [aspect, setAspect] = useState(8.5 / 11)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState<string | null>(null)
  // Opened to point at something: close enough in to read it, not the whole page fitted.
  const [stripZoom, setStripZoom] = useState(marks?.length ? 1.7 : 1)
  const [zonesOn, setZonesOn] = useState(false)
  // With the overlay off, a line pointed at on a form that prints no line numbers still carries its number.
  const numbersShown = zones?.filter((z) => z.kind === 'num' && (marks ?? []).some((m) => m.page === z.page && z.y + z.h / 2 >= m.y && z.y + z.h / 2 <= m.y + m.h))
  const [zoneMenu, setZoneMenu] = useState<{ z: import('./PdfStrip').StripZone; x: number; y: number } | null>(null)
  useEffect(() => {
    if (!zoneMenu) return
    const off = (e: Event) => { if (!(e.target as HTMLElement | null)?.closest?.('.sv-zone-menu')) setZoneMenu(null) }
    // Escape closes the menu and nothing else: the preview behind it stays open.
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); setZoneMenu(null) } }
    window.addEventListener('pointerdown', off, true); window.addEventListener('wheel', off, true); window.addEventListener('keydown', key, true)
    return () => { window.removeEventListener('pointerdown', off, true); window.removeEventListener('wheel', off, true); window.removeEventListener('keydown', key, true) }
  }, [zoneMenu])
  const [goTo, setGoTo] = useState({ page: startPage ?? 1, ask: startPage && startPage > 1 ? 1 : 0 })
  // A box given (or moved to another page) is brought into view; dragging it about is not.
  const markKey = mark ? `${mark.page}` : ''
  const markAsk = useRef('')
  useEffect(() => {
    if (!mark || markAsk.current === markKey + mark.ask) return
    markAsk.current = markKey + mark.ask
    setGoTo((g) => ({ page: mark.page, ask: g.ask + 1 }))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markKey, mark?.ask])
  // How the page now arriving was come to: read on into from the one before, or back into.
  const arrive = useRef<'top' | 'bottom' | null>(null)

  const { zoom, width, height, fit, zoomAbout, view } = usePageZoom(scroller, pageEl, aspect)
  // The page's shape arrives with the page: fitting must use the fit made for that shape, not
  // the one in hand when the page was asked for (it fitted a sheet as if it were letter-size).
  const fitDue = useRef(false)
  useLayoutEffect(() => { if (fitDue.current && page) { fitDue.current = false; fit() } }, [fit, page])
  usePageRender(canvas, page, width, !busy)
  // Past the point where one canvas can hold the whole sheet sharply, the part on screen is
  // drawn again from the original vectors over the top of it.
  const detail = useRef<HTMLCanvasElement>(null)
  useDetailRender(detail, scroller, view, page, width, !busy)

  // pdf.js takes the buffer over, so it gets a copy: the caller still needs these bytes to save
  // and to download.
  useEffect(() => {
    let cancelled = false
    const task = getDocument({ data: bytes.slice() })
    task.promise.then(
      (doc) => { if (!cancelled) setPdf(doc) },
      (e: unknown) => { if (!cancelled) { setError(e instanceof Error ? e.message : String(e)); setBusy(false) } },
    )
    return () => { cancelled = true; task.destroy() }
  }, [bytes])

  useEffect(() => {
    if (!pdf) return
    let cancelled = false
    setBusy(true)
    pdf.getPage(Math.min(number, pdf.numPages)).then((p) => {
      if (cancelled) return
      const vp = p.getViewport({ scale: 1 })
      setAspect(vp.width / vp.height)
      setPage(p)
      setBusy(false)
      const how = arrive.current
      arrive.current = null
      if (!how) { fitDue.current = true; return }
      // Read on into: keep the zoom and the place across the page, and start at the edge that
      // was come through — the top of the next page, the foot of the one before.
      requestAnimationFrame(() => {
        const box = scroller.current?.getBoundingClientRect(), el = pageEl.current
        if (!box || !el) return
        const v = view.current
        const h = (el.offsetWidth * vp.height / vp.width) * v.zoom
        v.y = h <= box.height ? (box.height - h) / 2 : how === 'top' ? EDGE : box.height - h - EDGE
        el.style.transform = `translate3d(${v.x}px, ${v.y}px, 0) scale(${v.zoom})`
        v.onMove?.()
      })
    }, (e: unknown) => { if (!cancelled) { setError(e instanceof Error ? e.message : String(e)); setBusy(false) } })
    return () => { cancelled = true }
  }, [pdf, number])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { onClose(); return }
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      // Typing in the strip under the bar owns its own arrow keys.
      const on = e.target as HTMLElement | null
      if (on && on.closest('input, textarea, select')) return
      const pages = pdf?.numPages ?? 1
      const to = (n: number) => { if (flow) setGoTo((g) => ({ page: n, ask: g.ask + 1 })); else setNumber(n) }
      if (e.key === 'ArrowRight') {
        if (number < pages) to(number + 1)
        else step?.onNext?.()
      } else if (number > 1) to(number - 1)
      else step?.onPrev?.()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [pdf, number, onClose, step, flow])

  const pages = pdf?.numPages ?? 1
  const seenRef = useRef(onPageSeen)
  useEffect(() => { seenRef.current = onPageSeen })
  const seen = useCallback((n: number) => { setNumber(n); seenRef.current?.(n) }, [])
  const toPage = (n: number) => { if (flow) setGoTo((g) => ({ page: n, ask: g.ask + 1 })); else setNumber(n) }

  // Reading through. The wheel moves the page instead of zooming it (Ctrl + wheel and a pinch
  // still zoom); at the foot it carries on into the next page, at the head back into the last.
  const body = useRef<HTMLDivElement>(null)
  const turnByWheel = false
  const turn = useRef({ push: 0, at: 0, last: 0 })
  useEffect(() => {
    const el = body.current
    // Superseded by the strip of pages (PdfStrip); kept for a preview that turns a page at a time.
    if (!turnByWheel || !el) return
    const go = (dir: 1 | -1) => {
      const t = turn.current
      const now = performance.now()
      if (now - t.last < 380) return false
      const next = number + dir
      if (next < 1 || next > pages) return false
      t.last = now; t.push = 0
      arrive.current = dir > 0 ? 'top' : 'bottom'
      setNumber(next)
      return true
    }
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      const box = scroller.current?.getBoundingClientRect(), pg = pageEl.current
      if (!box || !pg) return
      e.preventDefault(); e.stopPropagation()
      const v = view.current
      const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * box.height : e.deltaY
      const h = pg.offsetHeight * v.zoom
      // A page shorter than the window has nowhere to move: it stays put and only turns.
      const top = h <= box.height ? v.y : EDGE, bottom = h <= box.height ? v.y : box.height - h - EDGE
      const want = v.y - d
      const y = Math.min(top, Math.max(bottom, want))
      const t = turn.current, now = performance.now()
      if (y !== v.y) {
        v.y = y; t.push = 0
        pg.style.transform = `translate3d(${v.x}px, ${v.y}px, 0) scale(${v.zoom})`
        v.onMove?.()
        return
      }
      // Against the edge: a little more of the same and the page turns.
      if (now - t.at > 500) t.push = 0
      t.at = now; t.push += d
      if (Math.abs(t.push) >= 90) go(t.push > 0 ? 1 : -1)
    }
    // A page dragged well past its end, and let go, turns too — the way on a phone.
    const up = () => {
      const box = scroller.current?.getBoundingClientRect(), pg = pageEl.current
      if (!box || !pg) return
      const v = view.current, h = pg.offsetHeight * v.zoom
      if (v.y + h < box.height * 0.62) go(1)
      else if (v.y > box.height * 0.38) go(-1)
    }
    el.addEventListener('wheel', wheel, { passive: false, capture: true })
    el.addEventListener('pointerup', up)
    el.addEventListener('touchend', up)
    return () => { el.removeEventListener('wheel', wheel, { capture: true }); el.removeEventListener('pointerup', up); el.removeEventListener('touchend', up) }
  }, [turnByWheel, number, pages, view])

  return (
    <div className={`sheet-viewer${docked ? ' docked' : ''}`} role={docked ? 'complementary' : 'dialog'} aria-label={`Preview of ${title}`}>
      <div className="sv-bar">
        {/* Before the title, against the left edge: beside the tools these moved whenever a
            section had pages of its own to step through. */}
        {step && (
          <div className="sv-bar-group sv-step-fixed">
            <button className="icon" disabled={!step.onPrev} onClick={step.onPrev} aria-label="Previous sheet">‹</button>
            <span className="muted small nowrap sv-step-label">{step.label}</span>
            <button className="icon" disabled={!step.onNext} onClick={step.onNext} aria-label="Next sheet">›</button>
          </div>
        )}
        <div className="sv-title"><span className="sv-name">{title}</span></div>
        {pages > 1 && (
          <div className="sv-bar-group">
            {/* A document that scrolls from page to page needs no arrows to turn them. */}
            {!flow && <button className="icon" disabled={number <= 1} onClick={() => toPage(number - 1)} aria-label="Previous page">‹</button>}
            <span className="muted small nowrap">Page {number} of {pages}</span>
            {!flow && <button className="icon" disabled={number >= pages} onClick={() => toPage(number + 1)} aria-label="Next page">›</button>}
          </div>
        )}
        <div className="sv-bar-group sv-inline-tools">
          <span className="sv-sep" />
          <button className="icon" onClick={() => (flow ? setStripZoom((z) => Math.max(0.4, z / 1.5)) : zoomAbout(1 / 1.5))} aria-label="Zoom out">−</button>
          <button onClick={() => (flow ? setStripZoom(1) : fit())} title="Fit the page to the screen">{Math.round((flow ? stripZoom : zoom) * 100)}%</button>
          <button className="icon" onClick={() => (flow ? setStripZoom((z) => Math.min(6, z * 1.5)) : zoomAbout(1.5))} aria-label="Zoom in">+</button>
        </div>
        <div className="sv-bar-group">
          {flow && mk.can && <button className={mk.on ? 'on' : ''} onClick={mk.start} disabled={mk.on}>Mark up{mk.count ? ` (${mk.count})` : ''}</button>}
          {actions?.map((a) => <button key={a.label} title={a.title} disabled={a.disabled} onClick={a.onClick}>{a.label}</button>)}
          {onDownload && <button onClick={onDownload}>Download</button>}
          <button onClick={onClose} aria-label="Close the preview">Close</button>
        </div>
      </div>
      {extra && <div className="pv-strip">{extra}</div>}
      <div className="sv-body" ref={body}>
        {flow && pdf && <PdfStrip pdf={pdf} zoom={stripZoom} onZoom={setStripZoom} onPage={seen} goTo={goTo} mark={mark} onMark={onMark} marks={marks} zones={zonesOn ? zones : numbersShown}
          onZone={onZone ? (z, x, y) => setZoneMenu({ z, x, y }) : undefined} overlay={mk.can ? mk.overlay : undefined} />}
        {mk.tools}
        {mk.trouble && <div className="sv-said" role="alert"><span>{mk.trouble}</span><button onClick={mk.clearTrouble}>OK</button></div>}
        {/* In the corner of the page view: everything the figures were read from, laid over the PDF. */}
        {flow && zones && zones.length > 0 && (
          <div className="sv-overlay">
            {zonesOn && <span className="sv-overlay-hint">{onZone ? 'Right-click a zone to change where it is read from' : 'Where each figure was read'}</span>}
            <button className={zonesOn ? 'on' : ''} aria-pressed={zonesOn} onClick={() => { setZonesOn((v) => !v); setZoneMenu(null) }}
              title="The parts of the cover sheet and the continuation sheet the figures were read from">{zonesOn ? 'Hide overlay' : 'Show overlay'}</button>
          </div>
        )}
        {zoneMenu && onZone && (
          <div className="certify-menu payrev-menu sv-zone-menu" role="menu" style={{ left: Math.min(zoneMenu.x, window.innerWidth - 300), top: Math.min(zoneMenu.y, window.innerHeight - 130) }}>
            <div className="payrev-menu-title">{zoneMenu.z.label}{zoneMenu.z.kind === 'col' ? ' — column' : ''}</div>
            {zoneMenu.z.tag && <button role="menuitem" onClick={() => { const t = zoneMenu.z.tag; setZoneMenu(null); onZone(t) }}>{zoneMenu.z.kind === 'col' ? 'Move this column…' : 'Move where this is read from…'}</button>}
            <button role="menuitem" onClick={() => { setZoneMenu(null); onZone() }}>Edit every zone…</button>
          </div>
        )}
        <div className="sv-scroll" ref={scroller} style={flow ? { display: 'none' } : undefined}>
          {busy && <p className="muted sv-msg">Drawing the page…</p>}
          {error && <div className="notice error sv-msg">{error}</div>}
          <div ref={pageEl} className="sv-page" style={{ width, height, visibility: busy && !page ? 'hidden' : 'visible' }}>
            <canvas ref={canvas} style={{ width: '100%', height: '100%' }} />
            <canvas ref={detail} className="sv-detail" />
          </div>
        </div>
      </div>
    </div>
  )
}
