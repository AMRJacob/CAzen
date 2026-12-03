import { PDFDocument } from 'pdf-lib'
import { usDate } from './dates'
import { photoForPrint, sheetPainter, type Picture } from './punchImages'
import { punchPdf, type RibbonItem } from './punchPdf'
import { arrange, filterPunch, groupPunch, headerFieldsOf, NO_FILTER, readNumbers, type PunchFilter, type SortBy } from './punch'
import { arranged } from './ribbonLook'
import { firmValues } from './templates/fields'
import { readPref } from './prefs'
import { markOf, type Tag } from './tags'
import type { Brand } from './brand'
import type { ProjectStore } from './files'
import type { Layout } from './templates/types'
import type { Observation } from './observations'
import type { SiteVisit } from './visits'

/**
 * A punch list's PDF made without opening it (Jacob, 12/3: "shift select multiple punch lists and
 * export to 1 or separate pdf files"). The same PDF its own Export makes: its saved sort and filter
 * (open items, tags, building, made by), its own numbers and order, what was left off or hidden
 * there, photos as arranged. Column sorts and filters chosen on its headings are not carried.
 */
export const HIDDEN = (pageId: string) => `cazen.pref.punchHidden.${pageId}`
export const LEFT_OUT = (pageId: string) => `cazen.pref.punchOut.${pageId}`
export const VIEW = (pageId: string) => `cazen.pref.punchView.${pageId}`
export const DRAWING = '#drawing'
const PUNCH = '_punch'

type Project = ProjectStore & { number?: string; name?: string; owner_name?: string | null; address?: string | null }
export interface PdfKit { brand: Brand; layouts: Record<string, Layout> }

/** The photographs and drawing pieces of some items, read once and shared between lists. */
export class PictureStore {
  pics = new Map<string, Picture | null>()
  crops = new Map<string, Picture | null>()
  project: ProjectStore
  custom: Tag[]
  constructor(project: ProjectStore, custom: Tag[]) { this.project = project; this.custom = custom }
  /** How many photographs and drawing pieces these items need that are not read yet. */
  needs(items: Observation[]) { return items.reduce((n, o) => n + o.photos.filter((p) => !this.pics.has(p)).length + (o.sheet_id && o.region && !this.crops.has(o.id) ? 1 : 0), 0) }
  async read(items: Observation[], step: () => void) {
    const crop = sheetPainter(this.project)
    for (const o of items) {
      for (const path of o.photos) {
        if (this.pics.has(path)) continue
        try { this.pics.set(path, await photoForPrint(this.project, path)) } catch { this.pics.set(path, null) }
        step()
      }
      if (o.sheet_id && o.region && !this.crops.has(o.id)) {
        this.crops.set(o.id, await crop(o, markOf(o.trade, o.title, this.custom)).catch(() => null))
        step()
      }
    }
  }
}

const SORT_LABEL: Record<SortBy, string> = { room: 'location', building: 'building', trade: 'trade (CSI division)', number: 'number', date: 'date' }

/** A list's items in its saved order and grouping, numbered as on the list. */
export function listLayout(page: SiteVisit, items: Observation[]) {
  const w = page.widgets?.[PUNCH] as Record<string, unknown> | undefined
  const withBuildings = !!w && 'buildings' in w && !!w.buildings
  const view = readPref<{ by: SortBy; filter: PunchFilter }>(VIEW(page.id), { by: 'room', filter: NO_FILTER })
  const by: SortBy = !withBuildings && view.by === 'building' ? 'room' : view.by
  const filter = withBuildings ? view.filter : { ...view.filter, building: null }
  const seq = w && Array.isArray(w.seq) ? (w.seq as string[]) : null
  const kept = arrange(items, seq, readNumbers(w as never).numbers)
  const numberOf = (o: { id: string }) => kept.numbers[o.id] ?? null
  const shown = new Set(filterPunch(items, filter).map((o) => o.id))
  const groups = by === 'room'
    ? kept.groups.map((g) => ({ ...g, items: g.items.filter((o) => shown.has(o.id)) })).filter((g) => g.items.length)
    : groupPunch(items.filter((o) => shown.has(o.id)), by, numberOf)
  const summary = [`sorted by ${SORT_LABEL[by]}`, filter.open ? 'open items' : '', ...filter.tags.map((t) => `# ${t}`)].filter(Boolean).join(' · ')
  return { groups, numberOf, summary }
}

export async function punchListPdf(project: Project, page: SiteVisit, items: Observation[], kit: PdfKit, store: PictureStore): Promise<Uint8Array> {
  const { groups, numberOf, summary } = listLayout(page, items)
  const hidden = readPref<Record<string, string[]>>(HIDDEN(page.id), {})
  const out = readPref<string[]>(LEFT_OUT(page.id), [])
  const isHidden = (o: Observation, key: string) => (hidden[o.id] ?? []).includes(key)
  const ribbons: { name: string | null; items: RibbonItem[] }[] = []
  for (const g of groups) {
    const list: RibbonItem[] = []
    for (const o of g.items) {
      if (out.includes(o.id)) continue
      list.push({
        name: String(numberOf(o) ?? ''), title: o.title,
        room: o.room && !(g.name && g.name.trim().toLowerCase() === o.room.trim().toLowerCase()) ? o.room : null,
        detail: o.detail?.replace(/\n?^Discussed with:.*$/im, '').trim() || null,
        closed: o.status === 'closed', trade: o.trade, tags: o.tags ?? [],
        photos: (await arranged(o.id,
          o.photos.filter((p) => !isHidden(o, p)).map((p) => { const pic = store.pics.get(p); const cap = o.photo_labels?.[p]?.trim(); return { key: p, pic: pic && cap ? { ...pic, caption: cap } : pic } }).filter((x): x is { key: string; pic: Picture } => !!x.pic),
          isHidden(o, DRAWING) ? null : store.crops.get(o.id) ?? null)).all,
        drawing: null,
      })
    }
    if (list.length) ribbons.push({ name: g.name, items: list })
  }
  const day = usDate(page.visited_on)
  return punchPdf(
    { title: page.title || 'Punch list', day, summary, groups: ribbons, fields: headerFieldsOf(page) },
    {
      layout: kit.layouts.field_report, letterhead: kit.layouts.general, brand: kit.brand,
      values: {
        'project.name': project.name ?? '', 'project.number': project.number ?? '', 'project.owner': project.owner_name ?? '',
        ...firmValues(kit.brand),
        'fr.date': day, 'fr.location': (page.location ?? '').split('\n')[0] || (project.address ?? ''),
      },
    },
  )
}

/** Several PDFs as one, in the order given. */
export async function joinPdfs(parts: Uint8Array[]): Promise<Uint8Array> {
  const out = await PDFDocument.create()
  for (const b of parts) {
    const d = await PDFDocument.load(b)
    for (const p of await out.copyPages(d, d.getPageIndices())) out.addPage(p)
  }
  return out.save()
}
