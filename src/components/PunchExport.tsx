import { useEffect, useMemo, useState } from 'react'
import { useFirm } from '../lib/firm'
import { loadBrand } from '../lib/brand'
import { loadLayouts } from '../lib/templates/store'
import { firmValues } from '../lib/templates/fields'
import { usDate } from '../lib/dates'
import { message } from '../lib/errors'
import { photoUrl } from '../lib/photos'
import { nameOf, type Observation, type ObservationType } from '../lib/observations'
import { markOf, type Tag } from '../lib/tags'
import { photoForPrint, sheetPainter } from '../lib/punchImages'
import { punchPdf, type RibbonItem } from '../lib/punchPdf'
import { readPref, writePref } from '../lib/prefs'
import type { ProjectStore } from '../lib/files'
import type { SiteVisit } from '../lib/visits'
import { TagMark } from './TagMark'

/** Photographs left out of a punch list's PDF, by observation — kept on this device, per punch list. */
const HIDDEN = (pageId: string) => `cazen.pref.punchHidden.${pageId}`
/** Stands for an item's piece of drawing in the hidden list. */
const DRAWING = '#drawing'

/**
 * The punch list as it will print, before it is made (Jacob, 11/30: every photo on its ribbon,
 * and photos can be hidden in the preview). Each ribbon in the order and under the headings the
 * list is sorted by; a touch on a photo leaves it out, another puts it back.
 */
export function PunchExport({ project, page, groups, types, custom, summary, onClose, onTrouble }: {
  project: ProjectStore & { number?: string; name?: string; owner_name?: string | null; address?: string | null }
  page: SiteVisit
  groups: { name: string | null; items: Observation[] }[]
  types: ObservationType[]
  custom: Tag[]
  /** How the list is ordered and narrowed, printed under its name. */
  summary: string
  onClose: () => void
  onTrouble: (m: string) => void
}) {
  const { firm } = useFirm()
  const [hidden, setHidden] = useState<Record<string, string[]>>(() => readPref(HIDDEN(page.id), {}))
  const [urls, setUrls] = useState<Record<string, string>>({})
  const [making, setMaking] = useState<string | null>(null)
  const items = useMemo(() => groups.flatMap((g) => g.items), [groups])

  useEffect(() => {
    let gone = false
    const made: string[] = []
    ;(async () => {
      for (const o of items) for (const path of o.photos) {
        if (gone) return
        try { const u = await photoUrl(project, path); made.push(u); if (!gone) setUrls((m) => ({ ...m, [path]: u })) } catch { /* shown as a blank tile */ }
      }
    })()
    return () => { gone = true; made.forEach((u) => URL.revokeObjectURL(u)) }
  }, [project, items])

  const isHidden = (o: Observation, key: string) => (hidden[o.id] ?? []).includes(key)
  const flip = (o: Observation, key: string) => {
    const next = { ...hidden, [o.id]: isHidden(o, key) ? (hidden[o.id] ?? []).filter((k) => k !== key) : [...(hidden[o.id] ?? []), key] }
    if (!next[o.id].length) delete next[o.id]
    setHidden(next); writePref(HIDDEN(page.id), next)
  }
  const shown = items.reduce((n, o) => n + o.photos.filter((p) => !isHidden(o, p)).length, 0)
  const all = items.reduce((n, o) => n + o.photos.length, 0)

  async function download() {
    if (!firm || making) return
    setMaking('Getting the title block…')
    try {
      const [brand, layouts] = await Promise.all([loadBrand(firm), loadLayouts(firm.id, ['field_report', 'general'])])
      const crop = sheetPainter(project)
      const ribbons: { name: string | null; items: RibbonItem[] }[] = []
      let n = 0
      for (const g of groups) {
        const out: RibbonItem[] = []
        for (const o of g.items) {
          setMaking(`Preparing ${++n} of ${items.length}…`)
          const photos = []
          for (const p of o.photos.filter((x) => !isHidden(o, x))) {
            try { photos.push(await photoForPrint(project, p)) } catch { /* a photo that won't open is left off */ }
          }
          const drawing = isHidden(o, DRAWING) ? null : await crop(o, markOf(o.trade, o.title, custom)).catch(() => null)
          out.push({
            name: nameOf(o, types, custom), room: o.room ?? null, title: o.title,
            detail: o.detail?.replace(/\n?^Discussed with:.*$/im, '').trim() || null,
            closed: o.status === 'closed', trade: o.trade, tags: o.tags ?? [], photos, drawing,
          })
        }
        ribbons.push({ name: g.name, items: out })
      }
      setMaking('Laying out the pages…')
      const day = usDate(page.visited_on)
      const bytes = await punchPdf(
        { title: page.title || 'Punch list', day, summary, groups: ribbons },
        {
          layout: layouts.field_report, letterhead: layouts.general, brand,
          values: {
            'project.name': project.name ?? '', 'project.number': project.number ?? '', 'project.owner': project.owner_name ?? '',
            ...firmValues(brand),
            'fr.date': day, 'fr.location': (page.location ?? '').split('\n')[0] || (project.address ?? ''),
          },
        },
      )
      const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }))
      const a = document.createElement('a')
      a.href = url
      a.download = `${[project.number, 'Punch List', page.visited_on, page.title].filter(Boolean).join(' ')}.pdf`
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
      setMaking(null)
    } catch (e) { onTrouble(message(e)); setMaking(null) }
  }

  return (
    <div className="take-ask pe" role="dialog" aria-label="Export the punch list" onClick={() => { if (!making) onClose() }}>
      <div className="take-card pe-card" onClick={(e) => e.stopPropagation()}>
        <div className="pe-top">
          <div>
            <h3>{page.title || 'Punch list'} · {usDate(page.visited_on)}</h3>
            <p className="muted small">{items.length} {items.length === 1 ? 'item' : 'items'} · {summary} · {shown} of {all} photos. Touch a photo or drawing to leave it out.</p>
          </div>
          <div className="pe-acts">
            <button className="primary" disabled={!!making || !items.length || !firm} onClick={() => void download()}>{making ?? 'Download PDF'}</button>
            <button className="link" disabled={!!making} onClick={onClose}>Close</button>
          </div>
        </div>
        <div className="pe-list">
          {groups.map((g, gi) => (
            <div key={gi}>
              {g.name && <h4 className="pe-head">{g.name}</h4>}
              {g.items.map((o) => {
                const mark = markOf(o.trade, o.title, custom)
                return (
                  <div key={o.id} className={`pe-ribbon${o.status === 'closed' ? ' closed' : ''}`}>
                    <div className="pe-text">
                      <div className="pe-name">{mark && <TagMark mark={mark} size={16} />}{nameOf(o, types, custom)}{o.status === 'closed' && <span className="pe-closed">Closed</span>}</div>
                      {o.room && <div className="pe-room">{o.room}</div>}
                      <div className="pe-title">{o.title}</div>
                      {o.detail && <div className="pe-detail">{o.detail.replace(/\n?^Discussed with:.*$/im, '').trim()}</div>}
                      {(o.trade || (o.tags ?? []).length > 0) && <div className="pe-tags">{[o.trade, ...(o.tags ?? [])].filter(Boolean).join(' · ')}</div>}
                    </div>
                    <div className="pe-pics">
                      {o.photos.map((p) => (
                        <button key={p} type="button" className={`pe-pic${isHidden(o, p) ? ' off' : ''}`} aria-pressed={!isHidden(o, p)}
                          title={isHidden(o, p) ? 'Left out — touch to print it' : 'Touch to leave it out'} onClick={() => flip(o, p)}>
                          {urls[p] ? <img src={urls[p]} alt="" /> : <span className="pe-pic-wait" />}
                          {isHidden(o, p) && <span className="pe-off">Hidden</span>}
                        </button>
                      ))}
                      {o.sheet_id && o.region && (
                        <button type="button" className={`pe-pic pe-drawing${isHidden(o, DRAWING) ? ' off' : ''}`} aria-pressed={!isHidden(o, DRAWING)}
                          title={isHidden(o, DRAWING) ? 'Left out — touch to print it' : 'Touch to leave it out'} onClick={() => flip(o, DRAWING)}>
                          <span className="pe-drawing-in">{mark ? <TagMark mark={mark} size={26} /> : <span className="obs-spot-pin" />}<span>Drawing</span></span>
                          {isHidden(o, DRAWING) && <span className="pe-off">Hidden</span>}
                        </button>
                      )}
                      {!o.photos.length && !(o.sheet_id && o.region) && <span className="muted small">No photos or drawing tag</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          ))}
          {!items.length && <p className="muted">Nothing on this punch list as it is filtered.</p>}
        </div>
      </div>
    </div>
  )
}
