import { useEffect, useMemo, useRef, useState } from 'react'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import { getDocument } from '../lib/pdf/pdfjs'
import { COVER_LINES, COVER_SUMS, FIGURES, columnsOn, layoutOf, moneyOn, withLayout, type Col, type G702Key, type ReadLayout, type TableRead } from '../lib/payTable'
import type { PayText } from '../lib/pdf/payText'
import { message } from '../lib/errors'

/**
 * Showing the app where a contractor's form keeps things.
 *
 * For a form the reader cannot make out on its own. The PDF is shown with a tag on each column of
 * the continuation sheet and on each figure of the cover sheet, where the reader took them from.
 * A tag is dragged (or tapped, then its place tapped) to where it belongs; the sheet is read again
 * as each one lands, and a tag turns green when the sums it is part of hold. What is shown is kept
 * with this application and used for the ones after it, until it is shown again.
 */

const COLS: { key: Col; name: string; hue: number }[] = [
  { key: 'C', name: 'Scheduled value', hue: 212 },
  { key: 'D', name: 'From previous', hue: 268 },
  { key: 'E', name: 'This period', hue: 172 },
  { key: 'F', name: 'Stored material', hue: 32 },
  { key: 'G', name: 'Completed & stored', hue: 138 },
  { key: 'pct', name: '% complete', hue: 300 },
  { key: 'H', name: 'Balance to finish', hue: 352 },
  { key: 'I', name: 'Retainage', hue: 52 },
]
const COVER_NAME: Record<G702Key, string> = {
  originalSum: 'Original contract sum', changeOrders: 'Change orders', contractSum: 'Contract sum to date',
  completedAndStored: 'Completed & stored', retainageTotal: 'Retainage', earnedLessRetainage: 'Earned less retainage',
  previousCertificates: 'Previous certificates', due: 'Payment due', balanceToFinish: 'Balance to finish',
}
const lineNo = (k: G702Key) => COVER_LINES.indexOf(k) + 1

export type Tag = { kind: 'col'; key: Col } | { kind: 'cover'; key: G702Key }
type Spot = { page: number; x: number; y: number }
const same = (a: number, b: number) => Math.abs(a - b) < 1.005

export function ReadSetup({ bytes, read, title, inherited, pick, onKeep, onClose }: {
  /** A tag to open with already picked up — the figure someone asked to move. */
  pick?: Tag
  bytes: Uint8Array
  /** The PDF as it was read: the reading, and the words it was read from. */
  read: PayText
  title: string
  /** The layout this PDF was read by, where one was on hand. */
  inherited?: ReadLayout
  /** Keep what was shown, with the reading it gives; nothing in the layout (and no reading) leaves the reader to itself. */
  onKeep: (layout: ReadLayout, table: TableRead | null) => Promise<void>
  onClose: () => void
}) {
  // Where the reader took things from. Where it made out no sheet — a new form, or one whose columns
  // have moved since a layout was shown — every column's tag starts off the page.
  const start = useMemo<ReadLayout>(() => layoutOf(read.table), [read])
  const lost = !read.table.rows.some((r) => r.kind === 'line')
  const [cols, setCols] = useState<Partial<Record<Col, number>>>(start.cols ?? {})
  const [cover, setCover] = useState<Partial<Record<G702Key, Spot>>>(start.cover ?? {})
  const [tab, setTab] = useState<'sheet' | 'cover'>(pick?.kind === 'cover' ? 'cover' : 'sheet')
  const [picked, setPicked] = useState<Tag | null>(pick ?? null)
  const [drag, setDrag] = useState<{ tag: Tag; x: number; y: number; over: number } | null>(null)
  const [busy, setBusy] = useState<'keep' | 'auto' | null>(null)
  const [error, setError] = useState<string | null>(null)

  // What is kept is only what was shown: columns if any was moved, and the cover figures that were.
  const colsMoved = useMemo(() => COLS.some(({ key }) => (cols[key] ?? -1) !== (start.cols?.[key] ?? -1)), [cols, start])
  const coverMoved = useMemo(() => COVER_LINES.filter((k) => cover[k] && (cover[k]!.page !== start.cover?.[k]?.page || cover[k]!.x !== start.cover?.[k]?.x || cover[k]!.y !== start.cover?.[k]?.y)), [cover, start])
  const layout: ReadLayout = useMemo(() => {
    const keptCols = colsMoved ? cols : inherited?.cols
    const keptCover = { ...inherited?.cover, ...Object.fromEntries(coverMoved.map((k) => [k, cover[k]!])) }
    return { ...(keptCols && Object.keys(keptCols).length ? { cols: keptCols } : {}), ...(Object.keys(keptCover).length ? { cover: keptCover } : {}) }
  }, [cols, cover, colsMoved, coverMoved, inherited])
  const changed = colsMoved || coverMoved.length > 0
  const table = useMemo(() => (changed ? withLayout(read.table, read.words, read.sizes, layout) : read.table), [changed, layout, read])

  // ── the page shown ─────────────────────────────────────────────────────────────
  const pages = read.words.length
  const firstSheet = useMemo(() => {
    const at = read.table.columns?.[0]?.page
    if (at) return at
    let best = 1, most = 0
    read.words.forEach((w, i) => { const c = read.sizes[i] ? columnsOn(w, read.sizes[i]!) : null; if (c && c.edges.length > most) { most = c.edges.length; best = i + 1 } })
    return best
  }, [read])
  const firstCover = useMemo(() => {
    const on = Object.values(read.table.g702At ?? {}).map((a) => a!.page)
    return on.length ? on.sort((a, b) => on.filter((x) => x === b).length - on.filter((x) => x === a).length)[0] : 1
  }, [read])
  const [pageOf, setPageOf] = useState({ sheet: firstSheet, cover: firstCover })
  const page = pageOf[tab]
  const size = read.sizes[page - 1]
  const words = useMemo(() => read.words[page - 1] ?? [], [read, page])

  const canvas = useRef<HTMLCanvasElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const room = useRef<HTMLDivElement>(null)
  const doc = useRef<PDFDocumentProxy | null>(null)
  const [ratio, setRatio] = useState<number | null>(null)
  const ratioNow = useRef<number | null>(null)
  const [width, setWidth] = useState(900)
  useEffect(() => {
    ratioNow.current = ratio
    const el = room.current
    if (!el) return
    // As wide as the window allows; a tall page not so wide that only a strip of it shows.
    const fit = () => setWidth(Math.min(el.clientWidth, 1500, Math.max(640, el.clientHeight * (ratioNow.current ?? 1.29) * 1.8)))
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ratio])
  useEffect(() => {
    let live = true
    const draw = async () => {
      doc.current ??= await getDocument({ data: bytes.slice() }).promise
      const p = await doc.current.getPage(Math.min(page, doc.current.numPages))
      const one = p.getViewport({ scale: 1 })
      const viewport = p.getViewport({ scale: Math.min(2.5, 1800 / one.width) })
      const c = canvas.current
      if (!live || !c) return
      c.width = Math.floor(viewport.width); c.height = Math.floor(viewport.height)
      await p.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport }).promise
      if (live) setRatio(viewport.width / viewport.height)
    }
    draw().catch((e) => { if (live) setError(message(e)) })
    return () => { live = false }
  }, [bytes, page])
  useEffect(() => () => { void doc.current?.loadingTask.destroy() }, [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose() }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [busy, onClose])

  // ── what a tag can be put on ───────────────────────────────────────────────────
  // The columns of figures on this page, and one more wherever a tag stands with none found under it.
  const bands = useMemo(() => {
    const found = size ? columnsOn(words, size) : null
    const edges = [...(found?.edges ?? [])], widths = [...(found?.widths ?? [])]
    const usual = widths.length ? [...widths].sort((a, b) => a - b)[widths.length >> 1] : 0.06
    for (const f of Object.values(cols)) if (f != null && !edges.some((e) => Math.abs(e - f) < 0.015)) { edges.push(f); widths.push(usual) }
    const order = edges.map((_, i) => i).sort((a, b) => edges[a] - edges[b])
    return { edges: order.map((i) => edges[i]), widths: order.map((i) => widths[i]), top: found?.top ?? 0.08, bottom: found?.bottom ?? 0.95 }
  }, [words, size, cols])
  const bandOf = (f: number | undefined) => {
    if (f == null) return -1
    let best = -1
    bands.edges.forEach((e, k) => { if (Math.abs(e - f) < 0.015 && (best < 0 || Math.abs(e - f) < Math.abs(bands.edges[best] - f))) best = k })
    return best
  }
  const figures = useMemo(() => (size ? moneyOn(words, size) : []), [words, size])
  const figureOf = (s: Spot | undefined) => {
    if (!s || s.page !== page) return -1
    let best = -1, d = Infinity
    figures.forEach((m, k) => {
      const dx = Math.abs(m.box.x + m.box.w - s.x), dy = Math.abs(m.box.y + m.box.h / 2 - s.y)
      if (dx < 0.03 && dy < 0.02 && Math.hypot(dx, dy * 2) < d) { d = Math.hypot(dx, dy * 2); best = k }
    })
    return best
  }

  const place = (tag: Tag, target: number) => {
    if (tag.kind === 'col') {
      setCols((was) => {
        const next = { ...was }
        const from = was[tag.key]
        const there = COLS.find((c) => c.key !== tag.key && bandOf(was[c.key]) === target)?.key
        // The tag already there changes places with this one, or goes back to the tray.
        if (there) { if (from != null) next[there] = from; else delete next[there] }
        next[tag.key] = bands.edges[target]
        return next
      })
    } else {
      const m = figures[target]
      setCover((was) => {
        const next = { ...was }
        const spot = { page, x: m.box.x + m.box.w, y: m.box.y + m.box.h / 2 }
        const there = COVER_LINES.find((k) => k !== tag.key && was[k]?.page === page && Math.abs(was[k]!.x - spot.x) < 0.004 && Math.abs(was[k]!.y - spot.y) < 0.004)
        if (there) { if (was[tag.key]) next[there] = was[tag.key]!; else delete next[there] }
        next[tag.key] = spot
        return next
      })
    }
    setPicked(null)
  }
  const lift = (tag: Tag) => {
    if (tag.kind === 'col') setCols((was) => { const next = { ...was }; delete next[tag.key]; return next })
    else setCover((was) => ({ ...was, ...(start.cover?.[tag.key] ? { [tag.key]: start.cover[tag.key]! } : {}) }))
    setPicked(null)
  }

  // ── dragging, or tapping a tag and then its place ───────────────────────────────
  const targetAt = (kind: Tag['kind'], x: number, y: number): number => {
    const box = sheet.current?.getBoundingClientRect()
    if (!box) return -1
    const fx = (x - box.left) / box.width, fy = (y - box.top) / box.height
    if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return -1
    let best = -1, d = Infinity
    if (kind === 'col') bands.edges.forEach((e, k) => { const mid = e - bands.widths[k] / 2, dd = Math.abs(fx - mid); if (dd < Math.max(bands.widths[k] * 0.75, 0.02) && dd < d) { d = dd; best = k } })
    else figures.forEach((m, k) => { const dd = Math.hypot(fx - (m.box.x + m.box.w / 2), (fy - (m.box.y + m.box.h / 2)) * 2); if (dd < Math.max(m.box.w * 0.7, 0.035) && dd < d) { d = dd; best = k } })
    return best
  }
  const grab = (tag: Tag) => (e: React.PointerEvent) => {
    if (e.button === 2 || busy) return
    e.preventDefault()
    const x0 = e.clientX, y0 = e.clientY
    let moved = false
    const move = (m: PointerEvent) => {
      if (!moved && Math.hypot(m.clientX - x0, m.clientY - y0) < 6) return
      moved = true
      setDrag({ tag, x: m.clientX, y: m.clientY, over: targetAt(tag.kind, m.clientX, m.clientY) })
    }
    const up = (u: PointerEvent) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up)
      setDrag(null)
      if (!moved) { setPicked((was) => (was && was.kind === tag.kind && was.key === tag.key ? null : tag)); return }
      const target = targetAt(tag.kind, u.clientX, u.clientY)
      if (target >= 0) place(tag, target)
      // Dropped off the page: a column the form does not have; a cover figure goes back where it was.
      else if (!sheet.current || !inside(sheet.current.getBoundingClientRect(), u.clientX, u.clientY)) lift(tag)
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
  }

  // ── how it reads now ───────────────────────────────────────────────────────────
  const lines = table.rows.filter((r) => r.kind === 'line')
  const clean = lines.filter((r) => !r.doubt && !r.mended.length)
  const totalsOk = table.totals.length > 0 && table.totals.every((t) => t.agree)
  const colState = (key: Col): 'ok' | 'off' | '' => {
    if (cols[key] == null || !lines.length) return ''
    if (key === 'pct') { const with_ = lines.filter((r) => r.read.pct != null && r.value.C); return with_.length && with_.filter((r) => Math.abs((r.value.G / r.value.C) * 100 - r.read.pct!) < 0.6).length >= with_.length * 0.9 ? 'ok' : with_.length ? 'off' : '' }
    if (key === 'I') return ''
    const fig = key as (typeof FIGURES)[number]
    // Nearly every row adding up with this column's figure as read: the column is the right one,
    // and a row or a total that still does not add up is the contractor's.
    return lines.filter((r) => r.doubt || r.mended.includes(fig)).length <= Math.max(1, lines.length * 0.1) ? 'ok' : 'off'
  }
  const g = table.g702 ?? {}
  const grand = [...table.rows].reverse().find((r) => r.kind === 'total')
  const checks: { text: string; keys: G702Key[]; state: 'ok' | 'off' | '' }[] = [
    ...COVER_SUMS.map(([a, b, c]) => {
      const [na, nb, nc] = [lineNo(a), lineNo(b), lineNo(c)]
      const text = a === 'originalSum' ? `Line ${na} + line ${nc} = line ${nb}` : `Line ${nb} − line ${nc} = line ${na}`
      const state = g[a] == null || g[b] == null || g[c] == null ? '' as const : same(g[a]!, g[b]! - g[c]!) ? 'ok' as const : 'off' as const
      return { text, keys: [a, b, c], state }
    }),
    { text: 'Line 3 = the sheet’s scheduled value total', keys: ['contractSum'], state: g.contractSum == null || grand?.read.C == null ? '' : same(g.contractSum, grand.read.C) ? 'ok' : 'off' },
    { text: 'Line 4 = the sheet’s completed & stored total', keys: ['completedAndStored'], state: g.completedAndStored == null || grand?.read.G == null ? '' : same(g.completedAndStored, grand.read.G) ? 'ok' : 'off' },
  ]
  const coverState = (key: G702Key): 'ok' | 'off' | '' => {
    const mine = checks.filter((c) => c.keys.includes(key) && c.state)
    return mine.some((c) => c.state === 'off') ? 'off' : mine.length ? 'ok' : ''
  }
  const sheetGood = lines.length > 0 && clean.length === lines.length && (table.totals.length === 0 || totalsOk)
  const coverGood = checks.some((c) => c.state === 'ok') && !checks.some((c) => c.state === 'off')
  const allGood = sheetGood && coverGood

  async function keep(auto: boolean) {
    if (busy) return
    setBusy(auto ? 'auto' : 'keep'); setError(null)
    try { await onKeep(auto ? {} : layout, auto ? null : table) } catch (e) { setError(message(e)); setBusy(null) }
  }

  const tray: Tag[] = tab === 'sheet'
    ? COLS.filter((c) => bandOf(cols[c.key]) < 0).map((c) => ({ kind: 'col', key: c.key }))
    : COVER_LINES.filter((k) => figureOf(cover[k]) < 0).map((k) => ({ kind: 'cover', key: k }))
  const isPicked = (t: Tag) => picked?.kind === t.kind && picked.key === t.key
  const chip = (t: Tag, extra = '') => {
    const state = t.kind === 'col' ? colState(t.key) : coverState(t.key)
    const hue = t.kind === 'col' ? COLS.find((c) => c.key === t.key)!.hue : 212
    return (
      <span key={t.key} className={`rs-tag ${state} ${isPicked(t) ? 'picked' : ''} ${extra}`} style={{ '--hue': hue } as React.CSSProperties}
        onPointerDown={grab(t)} role="button" tabIndex={0} aria-pressed={isPicked(t)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPicked(isPicked(t) ? null : t) } }}>
        {t.kind === 'cover' && <b>{lineNo(t.key)}</b>}
        {t.kind === 'col' ? COLS.find((c) => c.key === t.key)!.name : COVER_NAME[t.key]}
        {state === 'ok' && <i aria-label="adds up">✓</i>}
      </span>
    )
  }

  return (
    <div className="certify readsetup" role="dialog" aria-label={`Show where things are on ${title}`}>
      <div className="certify-bar">
        <strong>{title} — where things are</strong>
        <span className="rs-tabs" role="tablist">
          <button role="tab" aria-selected={tab === 'sheet'} className={tab === 'sheet' ? 'on' : ''} onClick={() => { setTab('sheet'); setPicked(null) }}>
            Continuation sheet {sheetGood ? <i>✓</i> : null}
          </button>
          <button role="tab" aria-selected={tab === 'cover'} className={tab === 'cover' ? 'on' : ''} onClick={() => { setTab('cover'); setPicked(null) }}>
            Cover sheet {coverGood ? <i>✓</i> : null}
          </button>
        </span>
        <span className="rs-pager">
          <button className="link" disabled={page <= 1} onClick={() => setPageOf((p) => ({ ...p, [tab]: page - 1 }))} aria-label="Page before">‹</button>
          <span className="muted small">Page {page} of {pages}</span>
          <button className="link" disabled={page >= pages} onClick={() => setPageOf((p) => ({ ...p, [tab]: page + 1 }))} aria-label="Page after">›</button>
        </span>
        <span className="certify-go">
          <button className="link" onClick={onClose} disabled={!!busy}>Cancel</button>
          {(inherited || read.table.layout) && <button className="link" onClick={() => void keep(true)} disabled={!!busy}>{busy === 'auto' ? 'Reading…' : 'Leave it to the reader'}</button>}
          <button className="primary-lite" disabled={!!busy || !changed} onClick={() => void keep(false)}>{busy === 'keep' ? 'Keeping…' : 'Read it this way from here on'}</button>
        </span>
      </div>
      {error && <div className="notice error">{error}</div>}

      <div className={`rs-status ${allGood ? 'good' : ''}`} aria-live="polite">
        {tab === 'sheet' ? (
          <>
            <span className="rs-meter" style={{ '--p': lines.length ? clean.length / lines.length : 0 } as React.CSSProperties} />
            <span>{lines.length ? `${clean.length} of ${lines.length} rows add up as printed` : lost && inherited?.cols ? 'The columns shown on an earlier application aren’t where this one has them' : 'No rows read yet'}</span>
            {table.totals.length > 0 && <span className={totalsOk ? 'rs-ok' : 'rs-off'}>{totalsOk ? '✓ Column totals agree' : `${table.totals.filter((t) => !t.agree).length} column total${table.totals.filter((t) => !t.agree).length === 1 ? '' : 's'} off`}</span>}
          </>
        ) : (
          checks.map((c) => <span key={c.text} className={c.state === 'ok' ? 'rs-ok' : c.state === 'off' ? 'rs-off' : 'muted'}>{c.state === 'ok' ? '✓ ' : c.state === 'off' ? '✗ ' : ''}{c.text}</span>)
        )}
        {allGood && <strong className="rs-cheer">It all adds up.</strong>}
      </div>

      <div className="rs-tray">
        {tray.length > 0 && <span className="muted small">{tab === 'sheet' ? (lines.length ? 'Not on this form:' : 'To place:') : 'Not placed on this page:'}</span>}
        {tray.map((t) => chip(t))}
        <span className="muted small rs-hint">
          {picked ? `Tap where “${picked.kind === 'col' ? COLS.find((c) => c.key === picked.key)!.name : COVER_NAME[picked.key]}” is.`
            : tab === 'sheet' ? 'Drag a tag onto its column. Off the page means the form has no such column.' : 'Drag a tag onto its figure.'}
        </span>
      </div>

      <div className="certify-page rs-page" ref={room}>
        <div className={`certify-sheet rs-sheet ${picked ? 'picking' : ''}`} ref={sheet} style={ratio ? { width, height: width / ratio } : { width: '100%', aspectRatio: '1.294' }}>
          <canvas ref={canvas} />
          {ratio && tab === 'sheet' && bands.edges.map((e, k) => {
            const owner = COLS.find((c) => bandOf(cols[c.key]) === k)
            const state = owner ? colState(owner.key) : ''
            return (
              <div key={k} className={`rs-band ${owner ? 'has' : ''} ${state} ${drag?.tag.kind === 'col' && drag.over === k ? 'over' : ''}`}
                style={{ left: `${(e - bands.widths[k]) * 100 - 0.4}%`, width: `${bands.widths[k] * 100 + 0.8}%`, top: `${bands.top * 100}%`, height: `${(bands.bottom - bands.top) * 100}%`, '--hue': owner?.hue ?? 0 } as React.CSSProperties}
                onClick={() => { if (picked?.kind === 'col') place(picked, k) }}>
                <span className="rs-band-tag">{owner ? chip({ kind: 'col', key: owner.key }) : <span className="rs-empty">＋</span>}</span>
              </div>
            )
          })}
          {ratio && tab === 'cover' && figures.map((m, k) => {
            const owner = COVER_LINES.find((key) => figureOf(cover[key]) === k)
            return (
              <div key={k} className={`rs-fig ${owner ? 'has' : ''} ${owner ? coverState(owner) : ''} ${drag?.tag.kind === 'cover' && drag.over === k ? 'over' : ''}`}
                style={{ left: `${m.box.x * 100 - 0.3}%`, top: `${m.box.y * 100 - 0.3}%`, width: `${m.box.w * 100 + 0.6}%`, height: `${m.box.h * 100 + 0.6}%` }}
                title={m.value.toLocaleString("en-US", { style: "currency", currency: "USD" })} data-value={m.value} onClick={() => { if (picked?.kind === 'cover') place(picked, k) }}>
                {owner && <span className="rs-fig-tag">{chip({ kind: 'cover', key: owner })}</span>}
              </div>
            )
          })}
        </div>
      </div>
      {drag && <span className="rs-tag rs-ghost" style={{ left: drag.x, top: drag.y, '--hue': drag.tag.kind === 'col' ? COLS.find((c) => c.key === drag.tag.key)!.hue : 212 } as React.CSSProperties}>
        {drag.tag.kind === 'col' ? COLS.find((c) => c.key === drag.tag.key)!.name : COVER_NAME[drag.tag.key]}
      </span>}
      <p className="muted small certify-foot">Used to read this application and the ones after it. If the contractor moves things on a later one, it can be shown again there.</p>
    </div>
  )
}

const inside = (r: DOMRect, x: number, y: number) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom
