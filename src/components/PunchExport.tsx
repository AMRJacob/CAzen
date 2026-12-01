import { useEffect, useMemo, useRef, useState } from 'react'
import { useFirm } from '../lib/firm'
import { loadBrand, type Brand } from '../lib/brand'
import { loadLayouts } from '../lib/templates/store'
import { firmValues } from '../lib/templates/fields'
import { getDocument } from '../lib/pdf/pdfjs'
import { usDate } from '../lib/dates'
import { message } from '../lib/errors'
import { photoUrl } from '../lib/photos'
import type { Observation } from '../lib/observations'
import { arranged, LOOK_EVENT } from '../lib/ribbonLook'
import { ArrangePhotos } from './ArrangePhotos'
import { exportName } from '../lib/exportName'
import { headerFieldsOf } from '../lib/punch'
import { markOf, type Tag } from '../lib/tags'
import { photoForPrint, sheetPainter, type Picture } from '../lib/punchImages'
import { punchPdf, type RibbonItem, punchRibbonWidth } from '../lib/punchPdf'
import { readPref, writePref } from '../lib/prefs'
import type { ProjectStore } from '../lib/files'
import type { Layout } from '../lib/templates/types'
import type { SiteVisit } from '../lib/visits'
import { TagMark } from './TagMark'

/** Photographs left out of a punch list's PDF, by observation — kept on this device, per punch list. */
const HIDDEN = (pageId: string) => `cazen.pref.punchHidden.${pageId}`
/** Items left off a punch list's PDF — kept on this device, per punch list. */
const LEFT_OUT = (pageId: string) => `cazen.pref.punchOut.${pageId}`
/** Stands for an item's piece of drawing in the hidden list. */
const DRAWING = '#drawing'
/** Pages drawn in the preview; a longer list still downloads whole. */
const PREVIEW_PAGES = 20

/**
 * The punch list's PDF, shown as it will print (Jacob, 12/1), with its items beside it: untick
 * one to leave it off, touch a photograph or the drawing to leave that out (Jacob, 11/30). The
 * PDF is made again a moment after each change. Photographs and drawing pieces are prepared once,
 * so a change only lays the pages out again.
 */
export function PunchExport({ project, page, groups, numberOf, custom, summary, onClose, onTrouble }: {
  project: ProjectStore & { number?: string; name?: string; owner_name?: string | null; address?: string | null }
  page: SiteVisit
  groups: { name: string | null; items: Observation[] }[]
  /** Each item's number on this punch list. */
  numberOf: (o: Observation) => number | null
  custom: Tag[]
  /** How the list is ordered and narrowed, printed under its name. */
  summary: string
  onClose: () => void
  onTrouble: (m: string) => void
}) {
  const { firm } = useFirm()
  const [hidden, setHidden] = useState<Record<string, string[]>>(() => readPref(HIDDEN(page.id), {}))
  const [out, setOut] = useState<string[]>(() => readPref(LEFT_OUT(page.id), []))
  const [thumbs, setThumbs] = useState<Record<string, string>>({})
  const items = useMemo(() => groups.flatMap((g) => g.items), [groups])

  // ---- What the PDF is made from, prepared once ----
  const [kit, setKit] = useState<{ brand: Brand; layouts: Record<string, Layout> } | null>(null)
  const pics = useRef(new Map<string, Picture | null>())
  const crops = useRef(new Map<string, Picture | null>())
  const [prepared, setPrepared] = useState(0)
  const total = items.reduce((n, o) => n + o.photos.length + (o.sheet_id && o.region ? 1 : 0), 0)

  useEffect(() => {
    if (!firm) return
    Promise.all([loadBrand(firm), loadLayouts(firm.id, ['field_report', 'general'])])
      .then(([brand, layouts]) => setKit({ brand, layouts }))
      .catch((e) => onTrouble(message(e)))
  }, [firm, onTrouble])

  useEffect(() => {
    let gone = false
    const made: string[] = []
    const crop = sheetPainter(project)
    ;(async () => {
      for (const o of items) {
        for (const path of o.photos) {
          if (gone) return
          if (pics.current.has(path)) continue
          try { pics.current.set(path, await photoForPrint(project, path)) } catch { pics.current.set(path, null) }
          try { const u = await photoUrl(project, path); made.push(u); if (!gone) setThumbs((m) => ({ ...m, [path]: u })) } catch { /* a blank tile */ }
          if (!gone) setPrepared((n) => n + 1)
        }
        if (o.sheet_id && o.region && !crops.current.has(o.id)) {
          crops.current.set(o.id, await crop(o, markOf(o.trade, o.title, custom)).catch(() => null))
          if (!gone) setPrepared((n) => n + 1)
        }
      }
    })()
    return () => { gone = true; made.forEach((u) => URL.revokeObjectURL(u)) }
  }, [project, items, custom])
  const ready = !!kit && prepared >= total

  const isHidden = (o: Observation, key: string) => (hidden[o.id] ?? []).includes(key)
  const flip = (o: Observation, key: string) => {
    const next = { ...hidden, [o.id]: isHidden(o, key) ? (hidden[o.id] ?? []).filter((k) => k !== key) : [...(hidden[o.id] ?? []), key] }
    if (!next[o.id].length) delete next[o.id]
    setHidden(next); writePref(HIDDEN(page.id), next)
  }
  const flipOut = (o: Observation) => {
    const next = out.includes(o.id) ? out.filter((x) => x !== o.id) : [...out, o.id]
    setOut(next); writePref(LEFT_OUT(page.id), next)
  }
  const included = items.filter((o) => !out.includes(o.id))

  // ---- The PDF, made again a moment after each change ----
  const bytes = useRef<Uint8Array | null>(null)
  const [pages, setPages] = useState<string[]>([])
  const [pageCount, setPageCount] = useState(0)
  const [stale, setStale] = useState(true)
  const urls = useRef<string[]>([])
  const make = async (): Promise<Uint8Array> => {
    const ribbons: { name: string | null; items: RibbonItem[] }[] = []
    for (const g of groups) {
      const list: RibbonItem[] = []
      for (const o of g.items) {
        if (out.includes(o.id)) continue
        list.push({
          name: String(numberOf(o) ?? ''), title: o.title,
          // Under its room's heading, the room is not printed again on the item (Jacob, 12/1).
          room: o.room && !(g.name && g.name.trim().toLowerCase() === o.room.trim().toLowerCase()) ? o.room : null,
          detail: o.detail?.replace(/\n?^Discussed with:.*$/im, '').trim() || null,
          closed: o.status === 'closed', trade: o.trade, tags: o.tags ?? [],
          // As arranged for the observation (order, size, crop), less what is hidden on this list.
          photos: (await arranged(o.id,
            o.photos.filter((p) => !isHidden(o, p)).map((p) => { const pic = pics.current.get(p); const cap = o.photo_labels?.[p]?.trim(); return { key: p, pic: pic && cap ? { ...pic, caption: cap } : pic } }).filter((x): x is { key: string; pic: Picture } => !!x.pic),
            isHidden(o, DRAWING) ? null : crops.current.get(o.id) ?? null)).all,
          drawing: null,
        })
      }
      if (list.length) ribbons.push({ name: g.name, items: list })
    }
    const day = usDate(page.visited_on)
    return punchPdf(
      { title: page.title || 'Punch list', day, summary, groups: ribbons, fields: headerFieldsOf(page) },
      {
        layout: kit!.layouts.field_report, letterhead: kit!.layouts.general, brand: kit!.brand,
        values: {
          'project.name': project.name ?? '', 'project.number': project.number ?? '', 'project.owner': project.owner_name ?? '',
          ...firmValues(kit!.brand),
          'fr.date': day, 'fr.location': (page.location ?? '').split('\n')[0] || (project.address ?? ''),
        },
      },
    )
  }
  const makeNow = useRef(make)
  useEffect(() => { makeNow.current = make })
  // Photos arranged for an observation (order, size, crop) draw the PDF again too.
  const [looks, setLooks] = useState(0)
  useEffect(() => { const on = () => setLooks((n) => n + 1); window.addEventListener(LOOK_EVENT, on); return () => window.removeEventListener(LOOK_EVENT, on) }, [])
  const [arranging, setArranging] = useState<Observation | null>(null)
  const stamp = JSON.stringify([ready, hidden, out, looks])
  useEffect(() => {
    if (!ready) return
    let gone = false
    setStale(true)
    const t = window.setTimeout(async () => {
      try {
        const b = await makeNow.current()
        if (gone) return
        const task = getDocument({ data: b.slice() })
        const doc = await task.promise
        const next: string[] = []
        for (let n = 1; n <= doc.numPages && n <= PREVIEW_PAGES; n++) {
          const pg = await doc.getPage(n)
          const vp = pg.getViewport({ scale: Math.min(2.4, Math.max(1.4, (window.devicePixelRatio || 1) * 1.2)) })
          const c = document.createElement('canvas')
          c.width = Math.round(vp.width); c.height = Math.round(vp.height)
          await pg.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport: vp }).promise
          const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'))
          c.width = c.height = 0
          if (blob) next.push(URL.createObjectURL(blob))
        }
        const count = doc.numPages
        void task.destroy()
        if (gone) { next.forEach((u) => URL.revokeObjectURL(u)); return }
        bytes.current = b
        const old = urls.current
        urls.current = next
        setPages(next); setPageCount(count); setStale(false)
        window.setTimeout(() => old.forEach((u) => URL.revokeObjectURL(u)), 1500)
      } catch (e) { if (!gone) { onTrouble(message(e)); setStale(false) } }
    }, pages.length ? 450 : 0)
    return () => { gone = true; window.clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stamp])
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  function download() {
    if (!bytes.current) return
    const url = URL.createObjectURL(new Blob([bytes.current as BlobPart], { type: 'application/pdf' }))
    const a = document.createElement('a')
    a.href = url
    a.download = exportName(project.name, page.title?.trim() ? `Punch List (${page.title.trim()})` : 'Punch List', page.visited_on)
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }

  const shownPhotos = included.reduce((n, o) => n + o.photos.filter((p) => !isHidden(o, p)).length, 0)
  const allPhotos = included.reduce((n, o) => n + o.photos.length, 0)

  return (
    <div className="take-ask pe" role="dialog" aria-label="Export the punch list" onClick={onClose}>
      <div className="take-card pe-card" onClick={(e) => e.stopPropagation()}>
        <div className="pe-top">
          <div>
            <h3>{page.title || 'Punch list'} · {usDate(page.visited_on)}</h3>
            <p className="muted small">
              {included.length} of {items.length} {items.length === 1 ? 'item' : 'items'} · {shownPhotos} of {allPhotos} photos · {summary}
              {pageCount > 0 && <> · {pageCount} {pageCount === 1 ? 'page' : 'pages'}</>}
            </p>
          </div>
          <div className="pe-acts">
            <button className="primary" disabled={!ready || stale || !bytes.current || !included.length} onClick={download}>
              {!ready ? `Preparing ${Math.min(prepared, total)} of ${total}…` : stale ? 'Laying out…' : 'Download PDF'}
            </button>
            <button className="link" onClick={onClose}>Close</button>
          </div>
        </div>
        {arranging && <ArrangePhotos project={project} o={arranging} custom={custom} width={kit ? punchRibbonWidth(kit.layouts.field_report) : undefined} onClose={() => setArranging(null)} />}
        <div className="pe-body">
          {/* What goes in: untick an item to leave it off; touch a photograph to leave it out. */}
          <div className="pe-items" aria-label="Items">
            {groups.map((g, gi) => (
              <div key={gi}>
                {g.name && <h4 className="pe-head">{g.name}</h4>}
                {g.items.map((o) => {
                  const mark = markOf(o.trade, o.title, custom)
                  const off = out.includes(o.id)
                  return (
                    <div key={o.id} className={`pe-item${off ? ' off' : ''}`}>
                      <label className="pe-item-top">
                        <input type="checkbox" checked={!off} onChange={() => flipOut(o)} aria-label={off ? `Put ${o.title} back` : `Leave ${o.title} off`} />
                        <span className="pe-name">{mark && <TagMark mark={mark} size={14} />}{numberOf(o) ?? ''}</span>
                        <span className="pe-item-title">{o.room ? <span className="pe-room">{o.room} · </span> : null}{o.title}</span>
                      </label>
                      {!off && (o.photos.length > 0 || (o.sheet_id && o.region)) && (
                        <div className="pe-pics">
                          {o.photos.map((p) => (
                            <button key={p} type="button" className={`pe-pic${isHidden(o, p) ? ' off' : ''}`} aria-pressed={!isHidden(o, p)}
                              title={isHidden(o, p) ? 'Left out — touch to print it' : 'Touch to leave it out'} onClick={() => flip(o, p)}>
                              {thumbs[p] ? <img src={thumbs[p]} alt="" /> : <span className="pe-pic-wait" />}
                              {isHidden(o, p) && <span className="pe-off">Hidden</span>}
                            </button>
                          ))}
                          <button type="button" className="link small pe-arrange" onClick={() => setArranging(o)}>Arrange…</button>
                          {o.sheet_id && o.region && (
                            <button type="button" className={`pe-pic pe-drawing${isHidden(o, DRAWING) ? ' off' : ''}`} aria-pressed={!isHidden(o, DRAWING)}
                              title={isHidden(o, DRAWING) ? 'Left out — touch to print it' : 'Touch to leave it out'} onClick={() => flip(o, DRAWING)}>
                              <span className="pe-drawing-in">{mark ? <TagMark mark={mark} size={20} /> : <span className="obs-spot-pin" />}<span>Drawing</span></span>
                              {isHidden(o, DRAWING) && <span className="pe-off">Hidden</span>}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ))}
            {!items.length && <p className="muted">Nothing on this punch list as it is filtered.</p>}
          </div>
          {/* The PDF itself, as it will print. */}
          <div className={`pe-pages${stale && pages.length ? ' stale' : ''}`} aria-label="The PDF">
            {!pages.length && <p className="muted pe-wait">{ready ? 'Laying out the pages…' : `Preparing photos and drawings — ${Math.min(prepared, total)} of ${total}…`}</p>}
            {ready && !included.length && <p className="muted pe-wait">Every item is left off.</p>}
            {included.length > 0 && pages.map((u, n) => <img key={u} className="pe-page" src={u} alt={`Page ${n + 1}`} />)}
            {pageCount > PREVIEW_PAGES && <p className="muted small pe-wait">The first {PREVIEW_PAGES} of {pageCount} pages are shown; the download has them all.</p>}
          </div>
        </div>
      </div>
    </div>
  )
}
