import { byDivision, divisionHeading } from '../lib/tradeDivisions'
import { photoOpens, watchMovedOn } from '../lib/photoOpen'
import { takePhoto } from '../lib/camera'
import { usePhoneActionsShown } from '../lib/phoneActions'
import { listProjectPeople } from '../lib/access'
import { whoAmI } from '../lib/supabase'
import { readClip, writeClip, type Clip } from '../lib/punchClip'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { BookMenu } from './Notebook'
import { ObservationForm } from './ObservationForm'
import { ObsPicker } from './ObsPlaces'
import { PunchExport } from './PunchExport'
import { PunchSettings } from './PunchSettings'
import { PunchImport } from './PunchImport'
import { RecoverItems } from './RecoverItems'
import { TagMark } from './TagMark'
import { keepPhoto, photoUrl } from '../lib/photos'
import { PhotoViewer } from './PhotoViewer'
import { PunchBatchExport } from './PunchBatchExport'
import { SheetSpot, type Spot } from './SheetSpot'
import { useFirm } from '../lib/firm'
import { byTrade, glowOf, listCustomTags, markOf, type Tag } from '../lib/tags'
import {
  removeObservation,
  buildObservation, canHoldPunch, editObservation, listObservations, listTypes, lookForPunch, REMOVED_EVENT,
  saveObservation, watchObservations, STATUS_LABELS, type Observation, type ObservationType,
} from '../lib/observations'
import { buildVisit, canHoldWidgets, listVisits, removeVisit, saveVisit, setVisit, shortDay, type SiteVisit } from '../lib/visits'
import { buildingsOf, buildingKey } from '../lib/buildings'
import { arrange, filterPunch, groupPunch, headerFieldsOf, moveGroup, NO_FILTER, readNumbers, roomsOf, SORTS, tagsOf, titleSuggestions, type PunchFilter, type SortBy } from '../lib/punch'
import { readPref, writePref } from '../lib/prefs'
import { today, usDate } from '../lib/dates'
import { message } from '../lib/errors'
import type { Project } from '../lib/types'

/**
 * The third notebook: punch lists (Jacob, 11/30 — it was \"Observations\"). Each page is a punch
 * list with a date and a name; on it, a running list of observations under headings, which are
 * whatever the list is sorted by. Items go in fast — a room, what is wrong, Enter — and open into
 * the full observation for photos and a drawing tag. The page exports on the title block.
 *
 * A punch list is a notebook page (`site_visits`, kind 'punch'), and an item is an observation
 * made on it or added to it — the same observation everywhere else it is listed.
 */

/** How a punch list is sorted and narrowed — kept on this device, per punch list. */
const VIEW = (pageId: string) => `cazen.pref.punchView.${pageId}`
type PunchCol = 'room' | 'trade' | 'by' | 'tags' | 'status' | 'seen' | 'due' | 'photos'
const PUNCH_COLS: { key: PunchCol; label: string }[] = [
  { key: 'room', label: 'Room' }, { key: 'trade', label: 'Trade' }, { key: 'by', label: 'Made by' }, { key: 'tags', label: 'Tags' },
  { key: 'status', label: 'Status' }, { key: 'seen', label: 'Seen' }, { key: 'due', label: 'Due' }, { key: 'photos', label: 'Photos' },
]
const COLS = 'cazen.punch.columns'
const COL_SORT = (id: string) => `cazen.punch.colsort.${id}`
const COL_FILTER = (id: string) => `cazen.punch.colfilter.${id}`
const natural = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

/**
 * Items ordered by a column: under a heading for each value of who made it, its status or its tags;
 * in date order (none last) for seen and due; the most photos first. Within, by their number.
 */
function groupByColumn<T extends Observation>(list: readonly T[], col: PunchCol, cell: (o: T) => string, noOf: (o: T) => number | null): { name: string | null; items: T[] }[] {
  const byNo = (a: T, b: T) => (noOf(a) ?? 1e9) - (noOf(b) ?? 1e9)
  if (col === 'seen' || col === 'due') {
    const d = (o: T) => (col === 'seen' ? o.observed_on : o.due_on) || '9999'
    return [{ name: null, items: [...list].sort((a, b) => d(a).localeCompare(d(b)) || byNo(a, b)) }]
  }
  if (col === 'photos') return [{ name: null, items: [...list].sort((a, b) => b.photos.length - a.photos.length || byNo(a, b)) }]
  const heads = new Map<string, T[]>()
  for (const o of [...list].sort(byNo)) { const h = cell(o) || `No ${PUNCH_COLS.find((c) => c.key === col)!.label.toLowerCase()}`; heads.set(h, [...(heads.get(h) ?? []), o]) }
  return [...heads.entries()].sort(([a], [b]) => (a.startsWith('No ') ? 1 : 0) - (b.startsWith('No ') ? 1 : 0) || natural.compare(a, b)).map(([name, items]) => ({ name, items }))
}
const colDay = (d: string) => { const [y, m, dd] = d.split('-').map(Number); return y && m && dd ? `${m}/${dd}` : d }

/** The room typed last on a punch list, so the next item starts in it. */
const ROOM = (pageId: string) => `cazen.pref.punchRoom.${pageId}`
/** The building the observation form last used on a project today (see ObservationForm). */
const LAST_BUILDING = (projectId: string) => `cazen.pref.lastBuilding.${projectId}`

const onList = (o: Observation, id: string) => o.visit_id === id || (o.also_on ?? []).includes(id)

/**
 * Whether a punch list is kept by building (Jacob, 12/1): chosen when it is started, and can be
 * turned on later. Most projects are one building, so it is off unless asked for — and with it
 * off nothing on the list, its items or its PDF speaks of buildings (no "No building" heading).
 */
const PUNCH = '_punch'
/** What a punch list's menu (right-click, or ⋯) can open (Jacob, 12/1: the less used things live there). */
type PageAction = 'import' | 'existing' | 'export' | 'settings' | 'delete' | 'recover'
export const usesBuildings = (p: SiteVisit) => { const w = p.widgets?.[PUNCH]; return !!w && 'buildings' in w && !!w.buildings }
/** The list's own settings, whatever is kept there (buildings, item numbers). */
const punchOf = (p: SiteVisit) => { const w = p.widgets?.[PUNCH]; return w && 'buildings' in w ? w : { buildings: false } }

export function PunchBook({ project }: { project: Project }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [ready, setReady] = useState<boolean | null>(canHoldPunch() ? true : null)
  const [lists, setLists] = useState<SiteVisit[] | null>(null)
  const [all, setAll] = useState<Observation[]>([])
  const [types, setTypes] = useState<ObservationType[]>([])
  const [custom, setCustom] = useState<Tag[]>([])
  const [trouble, setTrouble] = useState<string | null>(null)
  const { firm } = useFirm()
  const openId = params.get('list')
  const open = lists?.find((l) => l.id === openId) ?? null

  useEffect(() => { lookForPunch().then(setReady).catch(() => setReady(canHoldPunch())) }, [])
  const load = useCallback(() => {
    listVisits(project.id, 'punch').then((l) => setLists([...l].sort((a, b) => b.visited_on.localeCompare(a.visited_on) || b.created_at.localeCompare(a.created_at)))).catch(() => setLists([]))
    listObservations(project.id).then(setAll).catch((e) => setTrouble(message(e)))
  }, [project.id])
  useEffect(() => { if (ready) load() }, [ready, load])
  useEffect(() => { listTypes().then(setTypes).catch(() => setTypes([])) }, [])
  useEffect(() => { if (firm) listCustomTags(firm.id).then(setCustom).catch(() => setCustom([])) }, [firm])
  // Two people walking the same punch list see each other's items as they are made.
  useEffect(() => {
    try {
      return watchObservations(project.id, {
        added: (o) => setAll((l) => (l.some((x) => x.id === o.id) ? l : [o, ...l])),
        changed: (o) => setAll((l) => l.map((x) => (x.id === o.id ? { ...x, ...o } : x))),
        removed: (id) => setAll((l) => l.filter((x) => x.id !== id)),
      })
    } catch { return }
  }, [project.id])
  useEffect(() => {
    const gone = (e: Event) => { const id = (e as CustomEvent<string>).detail; setAll((l) => l.filter((x) => x.id !== id)) }
    window.addEventListener(REMOVED_EVENT, gone)
    return () => window.removeEventListener(REMOVED_EVENT, gone)
  }, [])

  const goTo = (id: string | null, then?: PageAction) => setParams(id ? { list: id, ...(then ? { do: then } : {}) } : {}, { replace: false })
  // Something chosen from a list's menu on the contents page, done once the list is open.
  const startWith = params.get('do') as PageAction | null

  if (ready === null) return <p className="muted page-wait">Opening the book…</p>
  if (!ready) {
    return (
      <section className="pb">
        <h1 className="pb-h">Punch List</h1>
        <div className="notice">
          Punch lists need a change to CAzen’s database (migration <code>0055_punch_lists_and_tags</code>: rooms and tags on
          observations, and punch lists as notebook pages) that has not been applied yet. Everything already on the punch list is
          on the Observations list, under its Punch list tab.
        </div>
        <button className="link" onClick={() => navigate('/field-notes/observations')}>Observations list</button>
      </section>
    )
  }

  return (
    <>
      {trouble && <div className="notice error pb-trouble" onClick={() => setTrouble(null)}>{trouble}</div>}
      {open
        ? <PunchPage key={open.id} project={project} page={open} all={all} setAll={setAll} types={types} custom={custom}
            others={(lists ?? []).filter((l) => l.id !== open.id)} onOpenList={(id) => goTo(id)}
            startWith={startWith} onStarted={() => setParams({ list: open.id }, { replace: true })}
            onPage={(p) => setLists((l) => (l ?? []).map((x) => (x.id === p.id ? p : x)))}
            onGone={() => { setLists((l) => (l ?? []).filter((x) => x.id !== open.id)); goTo(null) }}
            onContents={() => goTo(null)} onNew={() => goTo(null)} onTrouble={setTrouble} />
        : <Contents project={project} lists={lists} all={all} custom={custom}
            onOpen={(id, then) => goTo(id, then)}
            onMade={(p) => { setLists((l) => [p, ...(l ?? [])]); goTo(p.id) }}
            onGone={(id) => setLists((l) => (l ?? []).filter((x) => x.id !== id))}
            onClose={() => navigate('/project')} onTrouble={setTrouble} />}
      {/* From the in-app notice: lost items recovered from their photos onto a chosen punch list. */}
      {!open && params.get('recover') && lists && (
        <RecoverItems project={project} where="a punch list" from={params.get('from')} to={params.get('to')} pages={lists.map((l) => ({ id: l.id, title: `${l.title || 'Punch list'} · ${shortDay(l.visited_on)}` }))}
          onClose={() => setParams({}, { replace: true })}
          onMake={async (list, pageId) => {
            if (!pageId) return
            const base = Date.now()
            const rows = list.map((it, k) => ({
              ...buildObservation({
                projectId: project.id, typeId: null, title: it.title, room: null, visitId: pageId, photos: it.photos, trade: null, tags: [],
                observedOn: it.observedOn, detail: 'Recovered from its photos; anything else typed into it was lost before it reached the server.',
              }),
              created_at: new Date(base + k).toISOString(),
            }))
            setAll((l) => [...rows.slice().reverse(), ...l])
            for (const row of rows) { try { await saveObservation(row) } catch (e) { setTrouble(message(e)); break } }
            goTo(pageId)
          }} />
      )}
    </>
  )
}

/** The book's first page: every punch list, newest first, and a new one. */
function Contents({ project, lists, all, custom, onOpen, onMade, onGone, onClose, onTrouble }: {
  project: Project
  lists: SiteVisit[] | null
  all: Observation[]
  custom: Tag[]
  onOpen: (id: string, then?: PageAction) => void
  onMade: (p: SiteVisit) => void
  /** A punch list deleted from its right-click (or held) menu. */
  onGone: (id: string) => void
  onClose: () => void
  onTrouble: (m: string) => void
}) {
  const navigate = useNavigate()
  const [day, setDay] = useState(today())
  const [name, setName] = useState('')
  const nameBox = useRef<HTMLInputElement>(null)
  const [menu, setMenu] = useState<{ l: SiteVisit; x: number; y: number; at: number } | null>(null)
  const [asking, setAsking] = useState<SiteVisit | null>(null)
  // Several punch lists chosen at once (Jacob, 12/3): Shift-click for a run, Ctrl/⌘-click one by
  // one; then Export as one PDF or separate ones.
  const [sel, setSel] = useState<Set<string>>(new Set())
  const anchor = useRef<string | null>(null)
  const [batch, setBatch] = useState<SiteVisit[] | null>(null)
  const pick = (e: React.MouseEvent, l: SiteVisit): boolean => {
    const order = (lists ?? []).map((x) => x.id)
    if (e.shiftKey && anchor.current && order.includes(anchor.current)) {
      const a = order.indexOf(anchor.current), b = order.indexOf(l.id)
      setSel(new Set(order.slice(Math.min(a, b), Math.max(a, b) + 1)))
      return true
    }
    if (e.ctrlKey || e.metaKey || e.shiftKey) {
      anchor.current = l.id
      setSel((was) => { const n = new Set(was); if (n.has(l.id)) n.delete(l.id); else n.add(l.id); return n })
      return true
    }
    return false
  }
  const chosen = (lists ?? []).filter((l) => sel.has(l.id))
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape' && sel.size && !batch) setSel(new Set()) }
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc)
  }, [sel, batch])
  async function start() {
    try {
      const p: SiteVisit = { ...buildVisit(project.id, 'punch'), visited_on: day, title: name.trim() || 'Punch list' }
      await saveVisit(p)
      setName('')
      onMade(p)
    } catch (e) { onTrouble(message(e)) }
  }
  return (
    <section className="pb">
      <header className="pb-top">
        <h1 className="pb-h">Punch List</h1>
        <p className="lead">{project.number} {project.name} · a punch list is a dated page of items, under headings by room, building or trade.</p>
      </header>
      <div className="card pb-new">
        <h2>New punch list</h2>
        <div className="pb-new-row">
          <input type="date" value={day} onChange={(e) => setDay(e.target.value)} aria-label="Date" />
          <input ref={nameBox} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name — e.g. Substantial completion walk"
            aria-label="Name" onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) void start() }} />
          <button className="primary" onClick={() => void start()}>Start it</button>
        </div>
      </div>
      {lists === null ? <p className="muted">Looking…</p> : !lists.length ? <p className="muted">No punch lists yet.</p> : (
        <ul className="pb-lists">
          {lists.map((l) => {
            const items = all.filter((o) => onList(o, l.id))
            const open = items.filter((o) => o.status !== 'closed').length
            return (
              <ListRow key={l.id} chosen={sel.has(l.id)}
                onOpen={(e) => { if (pick(e, l)) return; if (sel.size) { setSel(new Set()) } onOpen(l.id) }}
                onMenu={(x, y) => { if (sel.size && !sel.has(l.id)) setSel(new Set()); setMenu({ l, x, y, at: Date.now() }) }}>
                <span className="pb-list-day">{shortDay(l.visited_on)}</span>
                <span className="pb-list-name">{l.title || 'Punch list'}</span>
                <span className="pb-list-n">{items.length ? `${open} open · ${items.length} ${items.length === 1 ? 'item' : 'items'}` : 'No items yet'}</span>
              </ListRow>
            )
          })}
        </ul>
      )}
      {chosen.length > 0 && (
        <div className="pb-sel-bar" role="toolbar" aria-label="Chosen punch lists">
          <span>{chosen.length} punch {chosen.length === 1 ? 'list' : 'lists'} chosen</span>
          <button className="primary" onClick={() => setBatch(chosen)}>Export PDF…</button>
          <button className="link" onClick={() => setSel(new Set())}>Clear</button>
          <span className="muted small pb-sel-hint">Shift-click for a run · Ctrl/⌘-click for one more</span>
        </div>
      )}
      {!chosen.length && lists && lists.length > 1 && <p className="muted small pb-sel-hint">Shift- or Ctrl/⌘-click punch lists to choose several to export together.</p>}
      <p className="small"><button className="link" onClick={() => navigate('/field-notes/observations')}>All observations</button></p>
      {batch && <PunchBatchExport project={project} lists={batch} all={all} custom={custom} onClose={() => setBatch(null)} onTrouble={onTrouble} />}
      <BookMenu contents visit={false} newLabel="New punch list" onNew={() => nameBox.current?.focus()} onClose={onClose} />
      {menu && (
        // The finger that held the row lifts onto this shade: that lift is not a tap away.
        <div className="pick-menu-shade" onClick={() => { if (Date.now() - menu.at > 450) setMenu(null) }} onContextMenu={(e) => { e.preventDefault(); setMenu(null) }}>
          <div className="pick-menu obs-menu" role="menu" onClick={(e) => e.stopPropagation()}
            style={{ left: Math.max(8, Math.min(menu.x, window.innerWidth - 240)), top: Math.max(8, Math.min(menu.y, window.innerHeight - 260)) }}>
            <div className="obs-menu-name">{menu.l.title || 'Punch list'} · {shortDay(menu.l.visited_on)}</div>
            <button role="menuitem" onClick={() => { onOpen(menu.l.id); setMenu(null) }}>Open</button>
            <button role="menuitem" onClick={() => { onOpen(menu.l.id, 'import'); setMenu(null) }}>Import items…</button>
            <button role="menuitem" onClick={() => { onOpen(menu.l.id, 'existing'); setMenu(null) }}>Add existing observations…</button>
            {sel.size > 1 && sel.has(menu.l.id)
              ? <button role="menuitem" onClick={() => { setBatch(chosen); setMenu(null) }}>Export these {sel.size} punch lists…</button>
              : <button role="menuitem" onClick={() => { onOpen(menu.l.id, 'export'); setMenu(null) }}>Export PDF…</button>}
            {canHoldWidgets() && <button role="menuitem" onClick={() => { onOpen(menu.l.id, 'settings'); setMenu(null) }}>Settings…</button>}
            <button role="menuitem" className="obs-menu-delete" onClick={() => { setAsking(menu.l); setMenu(null) }}>Delete…</button>
          </div>
        </div>
      )}
      {asking && (() => {
        const n = all.filter((o) => onList(o, asking.id)).length
        return (
          <div className="take-ask" role="alertdialog" aria-label="Delete this punch list" onClick={() => setAsking(null)}>
            <div className="take-card" onClick={(e) => e.stopPropagation()}>
              <h3>Delete {asking.title || 'this punch list'} · {usDate(asking.visited_on)}?</h3>
              <p className="muted small">The punch list goes. Its {n} {n === 1 ? 'item stays' : 'items stay'} on the Observations list, and on anything else they are on. This can’t be undone.</p>
              <div className="take-choices">
                <button className="take-remove" onClick={async () => { try { await removeVisit(asking.id); onGone(asking.id); setAsking(null) } catch (e) { onTrouble(message(e)) } }}><strong>Delete the punch list</strong></button>
              </div>
              <button className="link" onClick={() => setAsking(null)}>Keep it</button>
            </div>
          </div>
        )
      })()}
    </section>
  )
}

/** A punch list on the contents page: a tap opens it; right-click, or a finger held still, its menu. */
function ListRow({ onOpen, onMenu, chosen, children }: { onOpen: (e: React.MouseEvent) => void; onMenu: (x: number, y: number) => void; chosen?: boolean; children: React.ReactNode }) {
  const hold = useRef<{ t: number; x: number; y: number } | null>(null)
  const held = useRef(false)
  const stopHold = () => { if (hold.current) { window.clearTimeout(hold.current.t); hold.current = null } }
  useEffect(() => stopHold, [])
  return (
    <li className={chosen ? 'pb-list-on' : undefined} onContextMenu={(e) => { e.preventDefault(); stopHold(); onMenu(e.clientX, e.clientY) }}
      onPointerDown={(e) => {
        held.current = false
        if (e.pointerType !== 'touch') return
        const { clientX: x, clientY: y } = e
        stopHold()
        hold.current = { x, y, t: window.setTimeout(() => { hold.current = null; held.current = true; try { navigator.vibrate?.(12) } catch { /* not offered */ } onMenu(x, y) }, 500) }
      }}
      onPointerMove={(e) => { if (hold.current && Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 8) stopHold() }}
      onPointerUp={stopHold} onPointerCancel={stopHold}
      onClickCapture={(e) => { if (held.current) { held.current = false; e.preventDefault(); e.stopPropagation() } }}>
      <button className="pb-list" aria-pressed={chosen || undefined} onClick={onOpen}
        // Shift-click would otherwise select the page's text.
        onMouseDown={(e) => { if (e.shiftKey) e.preventDefault() }}>{children}</button>
    </li>
  )
}

/** One punch list, open. */
function PunchPage({ project, page, all, setAll, types, custom, onPage, onGone, onContents, onNew, onTrouble, startWith, onStarted, others, onOpenList }: {
  /** The project's other punch lists, newest first: where chosen items can be moved or copied to. */
  others: SiteVisit[]
  onOpenList: (id: string) => void
  /** Chosen from the list's menu on the contents page: done as the list opens. */
  startWith?: PageAction | null
  onStarted?: () => void
  project: Project
  page: SiteVisit
  all: Observation[]
  setAll: React.Dispatch<React.SetStateAction<Observation[]>>
  types: ObservationType[]
  custom: Tag[]
  onPage: (p: SiteVisit) => void
  onGone: () => void
  onContents: () => void
  onNew: () => void
  onTrouble: (m: string) => void
}) {
  const [view, setView] = useState<{ by: SortBy; filter: PunchFilter }>(() => readPref(VIEW(page.id), { by: 'room' as SortBy, filter: NO_FILTER }))
  const keepView = (v: typeof view) => { setView(v); writePref(VIEW(page.id), v) }
  const [room, setRoom] = useState(() => readPref<string>(ROOM(page.id), ''))
  const [title, setTitle] = useState('')
  const [suggest, setSuggest] = useState(false)
  const [editing, setEditing] = useState<Observation | 'new' | null>(null)
  const [picking, setPicking] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [asking, setAsking] = useState(false)
  const titleBox = useRef<HTMLInputElement>(null)
  // What goes on the next item with its words (Jacob, 12/1): photographs, a drawing tag, a trade and tags.
  const [qPhotos, setQPhotos] = useState<string[]>([])
  // Captions for them, and the viewer they open in — the same as a field-notes page's (12/1).
  const [qLabels, setQLabels] = useState<Record<string, string>>({})
  const [qViewing, setQViewing] = useState<{ path: string; fresh: boolean } | null>(null)
  const [qSpot, setQSpot] = useState<Spot | null>(null)
  const [qTrade, setQTrade] = useState('')
  const [qTags, setQTags] = useState<string[]>([])
  const [spotting, setSpotting] = useState(false)
  const [tagOpen, setTagOpen] = useState(false)
  const [tagQ, setTagQ] = useState('')
  const [keeping, setKeeping] = useState(0)
  const camera = useRef<HTMLInputElement>(null)
  const library = useRef<HTMLInputElement>(null)
  const groupsOfTrades = useMemo(() => byTrade(custom), [custom])
  const qMark = markOf(qTrade, title, custom)
  // A photo being retaken from the photo window (12/3): the next one kept takes its place.
  const retaking = useRef<{ path: string; caption: string } | null>(null)
  const takePhotos = async (files: FileList | null) => {
    const redo = retaking.current; retaking.current = null
    if (!files?.length) return
    const list = [...files]
    setKeeping((n) => n + list.length)
    // The photo tools open as soon as the first photograph is kept (Jacob, 12/1), asking what it
    // shows; ‹ › go through the rest as they arrive. Unless this person has turned that off for
    // punch lists (Settings → Photos, 12/3): then the photo is simply on the item.
    const opens = photoOpens('punch')
    const since = watchMovedOn()
    let first = true
    for (const f of list) {
      try {
        const path = await keepPhoto(project, f, title.trim() || 'Punch item', qPhotos.length + 1)
        if (first && redo) {
          setQPhotos((ps) => (ps.includes(redo.path) ? ps.map((x) => (x === redo.path ? path : x)) : [...ps, path]))
          setQLabels((l) => { const n = { ...l }; delete n[redo.path]; if (redo.caption) n[path] = redo.caption; return n })
        } else setQPhotos((ps) => [...ps, path])
        if (first && opens && !since.moved()) setQViewing({ path, fresh: true })
        first = false
      }
      catch (e) { onTrouble(message(e)) }
      finally { setKeeping((n) => n - 1) }
    }
    since.stop()
  }

  const items = useMemo(() => all.filter((o) => onList(o, page.id)), [all, page.id])
  const withBuildings = usesBuildings(page)
  const [setting, setSetting] = useState(false)
  const [importing, setImporting] = useState(false)
  const [recovering, setRecovering] = useState(false)
  const [pageMenu, setPageMenu] = useState<{ x: number; y: number; at: number } | null>(null)
  const doAction = (a: PageAction) => {
    setPageMenu(null)
    if (a === 'import') setImporting(true)
    else if (a === 'existing') setPicking(true)
    else if (a === 'export') { if (items.length) setExporting(true) }
    else if (a === 'settings') setSetting(true)
    else if (a === 'delete') setAsking(true)
    else if (a === 'recover') setRecovering(true)
  }
  useEffect(() => { if (startWith) { doAction(startWith); onStarted?.() } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Pasted items, in the order pasted: each a moment after the last, so they number in that order.
  const importItems = async (list: { room: string | null; title: string }[]) => {
    setImporting(false)
    const base = Date.now()
    const rows = list.map((it, k) => ({
      ...buildObservation({ projectId: project.id, typeId: null, title: it.title, room: it.room?.trim() || null, visitId: page.id, photos: [], trade: null, tags: [] }),
      created_at: new Date(base + k).toISOString(),
    }))
    setAll((l) => [...rows.slice().reverse(), ...l])
    for (const row of rows) { try { await saveObservation(row) } catch (e) { onTrouble(message(e)); break } }
  }

  // Several items at once (Jacob, 12/1): Ctrl/⌘-click to add one, Shift-click for a run, as in
  // the other lists; right-click (or hold) for Delete, Copy, Cut and Paste.
  const [sel, setSel] = useState<string[]>([])
  const anchor = useRef<string | null>(null)
  const [itemMenu, setItemMenu] = useState<{ x: number; y: number; at: number } | null>(null)
  const [clip, setClip] = useState<Clip | null>(() => readClip())
  const [deletingMany, setDeletingMany] = useState(false)
  const [manyBusy, setManyBusy] = useState(false)
  const chosen = useMemo(() => items.filter((o) => sel.includes(o.id)), [items, sel])
  useEffect(() => { setSel((s) => s.filter((id) => items.some((o) => o.id === id))) }, [items])
  const choose = (e: React.MouseEvent | null, o: Observation, order: string[]) => {
    if (e && e.shiftKey && anchor.current) {
      const a = order.indexOf(anchor.current), b = order.indexOf(o.id)
      if (a >= 0 && b >= 0) { const run = order.slice(Math.min(a, b), Math.max(a, b) + 1); setSel((s) => [...new Set([...s, ...run])]); return true }
    }
    if ((e && (e.ctrlKey || e.metaKey)) || (!e && sel.length)) {
      setSel((s) => (s.includes(o.id) ? s.filter((x) => x !== o.id) : [...s, o.id])); anchor.current = o.id; return true
    }
    return false
  }
  const copyOut = (mode: Clip['mode']) => {
    // In the order on screen, so a copy pastes in that order.
    const at = new Map(arranged.seq.map((id, k) => [id, k]))
    const c: Clip = { mode, from: page.id, items: [...chosen].sort((a, b) => (at.get(a.id) ?? 1e9) - (at.get(b.id) ?? 1e9)) }
    writeClip(c); setClip(c); setItemMenu(null)
  }
  // Items put on a list (`to`): a copy is new items there (photos and drawing tags too); a cut moves
  // them off the list they came from. Used by Paste here, and by Move to / Copy to another list.
  const putOn = async (c: Clip, to: string) => {
    if (c.mode === 'cut') {
      if (c.from === to) return
      for (const o of c.items) {
        const now = all.find((x) => x.id === o.id) ?? o
        const also = (now.also_on ?? []).filter((x) => x !== c.from && x !== to)
        const patch = now.visit_id === c.from ? { visit_id: to, also_on: also } : { also_on: [...also, to] }
        const next = await editObservation(now, patch)
        setAll((l) => l.map((x) => (x.id === next.id ? next : x)))
      }
    } else {
      const base = Date.now()
      const rows = c.items.map((o, k) => ({
        ...buildObservation({
          projectId: project.id, typeId: null, title: o.title, detail: o.detail, room: o.room ?? null, visitId: to,
          photos: o.photos, trade: o.trade, tags: o.tags ?? [], area: o.area, sheetId: o.sheet_id, revisionId: o.revision_id, region: o.region,
        }),
        created_at: new Date(base + k).toISOString(),
      }))
      setAll((l) => [...rows.slice().reverse(), ...l])
      for (const row of rows) await saveObservation(row)
    }
  }
  const pasteIn = async () => {
    const c = readClip()
    setItemMenu(null); setPageMenu(null)
    if (!c) return
    try {
      await putOn(c, page.id)
      if (c.mode === 'cut') { writeClip(null); setClip(null) }
    } catch (e) { onTrouble(message(e)) }
  }
  // Move to / Copy to another punch list (Jacob, 12/3: on a phone, choose several and send them to
  // a different list without going there to paste).
  const [sending, setSending] = useState<'move' | 'copy' | null>(null)
  const [sendBusy, setSendBusy] = useState(false)
  const [sent, setSent] = useState<{ text: string; to: string } | null>(null)
  useEffect(() => { if (!sent) return; const t = window.setTimeout(() => setSent(null), 7000); return () => window.clearTimeout(t) }, [sent])
  const sendTo = async (to: SiteVisit) => {
    if (!sending || !chosen.length) return
    const at = new Map(arranged.seq.map((id, k) => [id, k]))
    const items = [...chosen].sort((a, b) => (at.get(a.id) ?? 1e9) - (at.get(b.id) ?? 1e9))
    const n = items.length
    setSendBusy(true)
    try {
      await putOn({ mode: sending === 'move' ? 'cut' : 'copy', from: page.id, items }, to.id)
      setSent({ text: `${n} ${n === 1 ? 'item' : 'items'} ${sending === 'move' ? 'moved' : 'copied'} to ${to.title || 'Punch list'}`, to: to.id })
      setSel([]); setSending(null)
    } catch (e) { onTrouble(message(e)) } finally { setSendBusy(false) }
  }
  const countOn = (id: string) => all.filter((o) => onList(o, id)).length
  const deleteChosen = async (everywhere: boolean) => {
    setManyBusy(true)
    try {
      for (const o of chosen) {
        if (everywhere) { await removeObservation(o); setAll((l) => l.filter((x) => x.id !== o.id)) }
        else {
          const next = await editObservation(o, o.visit_id === page.id ? { visit_id: null } : { also_on: (o.also_on ?? []).filter((x) => x !== page.id) })
          setAll((l) => l.map((x) => (x.id === next.id ? next : x)))
        }
      }
      setSel([]); setDeletingMany(false)
    } catch (e) { onTrouble(message(e)) } finally { setManyBusy(false) }
  }
  // Keys, as in a file list: Escape lets go, Delete asks, Ctrl/⌘ C, X and V.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input, textarea, select, [contenteditable]')) return
      const mod = e.ctrlKey || e.metaKey
      if (e.key === 'Escape' && sel.length) setSel([])
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel.length) { e.preventDefault(); setDeletingMany(true) }
      else if (mod && e.key.toLowerCase() === 'c' && sel.length) copyOut('copy')
      else if (mod && e.key.toLowerCase() === 'x' && sel.length) copyOut('cut')
      else if (mod && e.key.toLowerCase() === 'v' && readClip()) { e.preventDefault(); void pasteIn() }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const saveSettings = (next: { fields: { label: string; value: string }[]; buildings: boolean }) => {
    rename({ widgets: { ...(page.widgets ?? {}), [PUNCH]: { ...punchOf(page), buildings: next.buildings, fields: next.fields } } })
    const on = next.buildings
    // Turned off, nothing is narrowed or sorted by a building any more.
    if (!on && (view.by === 'building' || view.filter.building)) keepView({ by: view.by === 'building' ? 'room' : view.by, filter: { ...view.filter, building: null } })
  }
  // Who made the items on this list, by name, to show only one person's (Jacob, 12/1).
  const [people, setPeople] = useState<Record<string, string>>(() => readPref<Record<string, string>>(`cazen.people.${project.id}`, {}))
  const [me, setMe] = useState<string | null>(null)
  useEffect(() => {
    whoAmI().then(setMe).catch(() => {})
    listProjectPeople(project.id).then((ps) => {
      const m = Object.fromEntries(ps.map((p) => [p.user_id, p.full_name || p.email]))
      setPeople(m); writePref(`cazen.people.${project.id}`, m)
    }).catch(() => { /* offline: the names last seen */ })
  }, [project.id])
  const makers = useMemo(() => {
    const n = new Map<string, number>()
    for (const o of items) if (o.created_by) n.set(o.created_by, (n.get(o.created_by) ?? 0) + 1)
    return [...n.entries()].map(([id, k]) => ({ id, n: k, name: people[id] ?? 'Someone' })).sort((a, b) => b.n - a.n)
  }, [items, people])
  const buildings = useMemo(() => buildingsOf(items), [items])
  // Columns beside the items (Jacob, 12/1: "allow columns … to show things like creator or trade",
  // turned on by right-clicking the headings). Kept on this device, the same on every punch list.
  const [cols, setCols] = useState<PunchCol[]>(() => readPref<PunchCol[]>(COLS, []))
  const flipCol = (c: PunchCol) => setCols((was) => { const next = was.includes(c) ? was.filter((x) => x !== c) : PUNCH_COLS.map((x) => x.key).filter((k) => k === c || was.includes(k)); writePref(COLS, next); return next })
  const [colMenu, setColMenu] = useState<{ x: number; y: number; at: number; col?: PunchCol } | null>(null)
  // Sorting and filtering by a column (Jacob, 12/1: right-click a heading → sort by or filter by;
  // a filtered heading shows a toggle to take the filter off). Kept for this punch list, on this device.
  const [colSort, setColSortRaw] = useState<PunchCol | null>(() => readPref<PunchCol | null>(COL_SORT(page.id), null))
  const setColSort = (c: PunchCol | null) => { setColSortRaw(c); writePref(COL_SORT(page.id), c) }
  const [colFilter, setColFilterRaw] = useState<Partial<Record<PunchCol, string>>>(() => readPref(COL_FILTER(page.id), {}))
  const setColFilter = (f: Partial<Record<PunchCol, string>>) => { setColFilterRaw(f); writePref(COL_FILTER(page.id), f) }
  const openCols = (e: React.MouseEvent, col?: PunchCol) => {
    if ((e.target as HTMLElement).closest('input, select, button:not(.pb-colhead-cell)')) return
    e.preventDefault(); e.stopPropagation(); setColMenu({ x: e.clientX, y: e.clientY, at: Date.now(), col })
  }
  const cellOf = (o: Observation, c: PunchCol): string => {
    switch (c) {
      case 'trade': return o.trade ?? ''
      case 'by': return o.created_by ? (o.created_by === me ? (people[o.created_by] ?? 'Me') : people[o.created_by] ?? 'Someone') : ''
      case 'tags': return (o.tags ?? []).join(', ')
      case 'status': return STATUS_LABELS[o.status] ?? o.status
      case 'seen': return o.observed_on ? colDay(o.observed_on) : ''
      case 'due': return o.due_on ? colDay(o.due_on) : ''
      case 'photos': return o.photos.length ? String(o.photos.length) : ''
      case 'room': return o.room ?? ''
    }
  }
  const colLabel = (c: PunchCol) => PUNCH_COLS.find((x) => x.key === c)!.label
  /** What a column is filtered to, as shown on its heading; null when it is not. */
  const filterOn = (c: PunchCol): string | null => {
    if (c === 'by') return view.filter.by ? (view.filter.by === me ? people[view.filter.by] ?? 'Me' : people[view.filter.by] ?? 'Someone') : null
    if (c === 'tags') return view.filter.tags.length ? view.filter.tags.join(', ') : null
    return c in colFilter ? colFilter[c] || `No ${colLabel(c).toLowerCase()}` : null
  }
  const clearFilter = (c: PunchCol) => {
    if (c === 'by') keepView({ ...view, filter: { ...view.filter, by: null } })
    else if (c === 'tags') keepView({ ...view, filter: { ...view.filter, tags: [] } })
    else { const next = { ...colFilter }; delete next[c]; setColFilter(next) }
  }
  /** The values a column can be filtered to, from the items on this list, the most used first. */
  const valuesOf = (c: PunchCol): { label: string; n: number; pick: () => void }[] => {
    if (c === 'by') return makers.map((m) => ({ label: m.id === me ? people[m.id] ?? 'Me' : m.name, n: m.n, pick: () => keepView({ ...view, filter: { ...view.filter, by: m.id } }) }))
    if (c === 'tags') return tags.map((t) => ({ label: t, n: items.filter((o) => (o.tags ?? []).some((x) => x.toLowerCase() === t.toLowerCase())).length, pick: () => keepView({ ...view, filter: { ...view.filter, tags: [...view.filter.tags.filter((x) => x.toLowerCase() !== t.toLowerCase()), t] } }) }))
    const n = new Map<string, number>()
    for (const o of items) { const v = cellOf(o, c); n.set(v, (n.get(v) ?? 0) + 1) }
    return [...n.entries()].sort(([a, x], [b, y]) => (a ? 0 : 1) - (b ? 0 : 1) || y - x || natural.compare(a, b))
      .map(([v, k]) => ({ label: v || `No ${colLabel(c).toLowerCase()}`, n: k, pick: () => setColFilter({ ...colFilter, [c]: v }) }))
  }
  /** Sorting by a column: room, trade and date are the list's own sorts; the rest order it by the column. */
  const NATIVE: Partial<Record<PunchCol, SortBy>> = { room: 'room', trade: 'trade', seen: 'date' }
  const sortedBy = (c: PunchCol) => (colSort ? colSort === c : NATIVE[c] === view.by)
  const sortBy = (c: PunchCol) => { const n = NATIVE[c]; if (n) { setColSort(null); keepView({ ...view, by: n }) } else setColSort(c) }
  // Off, a building left in the stored view is ignored rather than narrowing the list unseen.
  const by: SortBy = !withBuildings && view.by === 'building' ? 'room' : view.by
  const filter = useMemo(() => (withBuildings ? view.filter : { ...view.filter, building: null }), [withBuildings, view.filter])
  const shown = useMemo(() => {
    const cf = Object.entries(colFilter) as [PunchCol, string][]
    return filterPunch(items, filter).filter((o) => cf.every(([c, v]) => cellOf(o, c).toLowerCase() === v.toLowerCase()))
  }, [items, filter, colFilter, people, me]) // eslint-disable-line react-hooks/exhaustive-deps
  // The list's own order (Jacob, 12/1): locations as they are put, items under each, numbered
  // 1, 2, 3 from the top of the page down. The project-wide number is not shown here.
  const kept = punchOf(page)
  const keptSeq = 'seq' in kept && Array.isArray(kept.seq) ? kept.seq : null
  const earlier = useMemo(() => readNumbers(kept).numbers, [page.widgets]) // eslint-disable-line react-hooks/exhaustive-deps
  const arranged = useMemo(() => arrange(items, keptSeq, earlier), [items, keptSeq, earlier])
  const noOf = useCallback((o: { id: string }) => arranged.numbers[o.id] ?? null, [arranged])
  const groups = useMemo(() => {
    if (colSort) return groupByColumn(shown, colSort, (o) => cellOf(o, colSort), noOf)
    if (by !== 'room') return groupPunch(shown, by, noOf)
    const on = new Set(shown.map((o) => o.id))
    return arranged.groups.map((g) => ({ ...g, items: g.items.filter((o) => on.has(o.id)) })).filter((g) => g.items.length)
  }, [shown, by, noOf, arranged, colSort, people, me]) // eslint-disable-line react-hooks/exhaustive-deps
  const tags = useMemo(() => tagsOf(items), [items])
  const rooms = useMemo(() => roomsOf(all), [all])
  const offered = useMemo(() => titleSuggestions(title, all), [title, all])
  const open = items.filter((o) => o.status !== 'closed').length
  const sortLabel = colSort ? PUNCH_COLS.find((c) => c.key === colSort)!.label : SORTS.find((s) => s.key === by)!.label
  const summary = [`sorted by ${sortLabel.toLowerCase()}`, filter.open ? 'open items' : '', filter.building ? buildings.find((b) => buildingKey(b) === filter.building) ?? '' : '', ...filter.tags.map((t) => `# ${t}`), ...(Object.entries(colFilter) as [PunchCol, string][]).map(([c, v]) => `${PUNCH_COLS.find((x) => x.key === c)!.label.toLowerCase()}: ${v || 'none'}`)].filter(Boolean).join(' · ')

  /** Quick add: a room, what is wrong, Enter — kept at once, and the box is ready for the next. */
  async function add(text = title) {
    const t = text.trim()
    if (!t) return
    try {
      const last = readPref<{ day: string; name: string } | null>(LAST_BUILDING(project.id), null)
      const row = buildObservation({
        projectId: project.id, typeId: null, title: t, room: room.trim() || null, visitId: page.id,
        area: withBuildings && last && last.day === today() ? last.name : null,
        photos: qPhotos, trade: qTrade || null, tags: qTags,
        photoLabels: Object.fromEntries(Object.entries(qLabels).filter(([p]) => qPhotos.includes(p))),
        sheetId: qSpot?.sheetId ?? null, revisionId: qSpot?.revisionId || null, region: qSpot ? { x: qSpot.region.x, y: qSpot.region.y } : null,
      })
      setAll((l) => [row, ...l])
      setTitle(''); setSuggest(false)
      setQPhotos([]); setQLabels({}); setQSpot(null); setQTrade(''); setQTags([]); setTagOpen(false)
      writePref(ROOM(page.id), room.trim())
      titleBox.current?.focus()
      await saveObservation(row)
    } catch (e) { onTrouble(message(e)) }
  }
  // Ticked off at once; the change follows to the server (or waits for signal).
  const tick = async (o: Observation) => {
    const status = o.status === 'closed' ? 'open' : 'closed'
    setAll((l) => l.map((x) => (x.id === o.id ? { ...x, status } : x)))
    try { await editObservation(o, { status }) }
    catch (e) { setAll((l) => l.map((x) => (x.id === o.id ? o : x))); onTrouble(message(e)) }
  }
  const rename = (patch: Partial<SiteVisit>) => { void setVisit(page.id, patch).catch((e) => onTrouble(message(e))); onPage({ ...page, ...patch }) }
  const keepSeq = (seq: string[]) =>
    rename({ widgets: { ...(page.widgets ?? {}), [PUNCH]: { ...punchOf(page), seq } } })
  // Items the kept order does not have yet are written into it once, where they were put.
  useEffect(() => {
    if (!arranged.changed || !canHoldWidgets() || !items.length) return
    keepSeq(arranged.seq)
  }, [arranged]) // eslint-disable-line react-hooks/exhaustive-deps

  // Dragging (Jacob, 12/1): an item by its grip, within its location; or a whole location, with
  // everything under it, by the grip on its heading. Letting go saves the order, and the numbers
  // follow it from top to bottom. Only in the list's own order (sorted by room / location) with
  // nothing filtered out, so what is dragged is the whole list.
  const [drag, setDrag] = useState<{ kind: 'item'; g: string; id: string; order: string[] } | { kind: 'group'; key: string; order: string[] } | null>(null)
  const rows = useRef<Map<string, HTMLElement>>(new Map())
  const heads = useRef<Map<string, HTMLElement>>(new Map())
  const place = (list: string[], self: string, y: number, box: (id: string) => DOMRect | undefined) => {
    const others = list.filter((x) => x !== self)
    let at = others.length
    for (let k = 0; k < others.length; k++) { const r = box(others[k]); if (r && y < r.top + r.height / 2) { at = k; break } }
    return [...others.slice(0, at), self, ...others.slice(at)]
  }
  // Dragging, in three steps (Jacob, 12/1: smoother; "preview where the item will go with a small
  // line for like a second, then show a ghost version of the element in the location, and then
  // fill it in once it's released"):
  //   1. A copy of what is dragged floats under the finger; its own place stays, faded.
  //   2. A line shows where it would go. Held there a moment, the others slide apart and a ghost
  //      of it opens in that place.
  //   3. Let go, the copy glides into its place and it fills in.
  // Positions are read from offsetTop, which a slide does not change, so nothing jumps.
  const boxes = useRef<Map<string, HTMLElement>>(new Map())
  const elOf = (d: NonNullable<typeof drag>) => (d.kind === 'item' ? rows.current.get(d.id) : boxes.current.get(d.key))
  const float = useRef<{ el: HTMLElement; y0: number } | null>(null)
  const pending = useRef<string[] | null>(null)
  const dwell = useRef<number | null>(null)
  const [line, setLine] = useState<{ x: number; y: number; w: number } | null>(null)
  const DWELL = 550
  const startDrag = (e: React.PointerEvent, d: NonNullable<typeof drag>) => {
    e.preventDefault(); e.stopPropagation()
    const el = d.kind === 'item' ? rows.current.get(d.id) : boxes.current.get(d.key)
    if (el) {
      const r = el.getBoundingClientRect()
      const copy = el.cloneNode(true) as HTMLElement
      copy.classList.add('pb-floating')
      copy.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;margin:0;z-index:1000;pointer-events:none;`
      document.body.appendChild(copy)
      float.current = { el: copy, y0: e.clientY }
    }
    pending.current = d.order
    setDrag(d)
  }
  // Where each thing sat before this render, to slide it from there.
  const tops = useRef<Map<HTMLElement, number>>(new Map())
  useLayoutEffect(() => {
    const els = [...rows.current.values(), ...boxes.current.values()]
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    for (const el of els) {
      const now = el.offsetTop + (el.offsetParent as HTMLElement | null ?? document.body).getBoundingClientRect().top + window.scrollY
      const was = tops.current.get(el)
      tops.current.set(el, now)
      if (was === undefined || reduce || !drag) continue
      const d = was - now
      if (Math.abs(d) > 1 && el.animate) el.animate([{ transform: `translateY(${d}px)` }, { transform: 'translateY(0)' }], { duration: 220, easing: 'cubic-bezier(0.25, 0.8, 0.25, 1)' })
    }
  })
  // Followed on the window: the finger can go anywhere while it drags.
  const dragRef = useRef<{ move: (e: PointerEvent) => void; end: () => void }>({ move: () => {}, end: () => {} })
  const dragging = !!drag
  const stopDrag = () => {
    if (dwell.current) { window.clearTimeout(dwell.current); dwell.current = null }
    float.current?.el.remove(); float.current = null
    pending.current = null; setLine(null)
  }
  useEffect(() => {
    if (!dragging) return
    const move = (e: PointerEvent) => { e.preventDefault(); dragRef.current.move(e) }
    const end = () => dragRef.current.end()
    const cancel = () => { stopDrag(); ending.current = false; setDrag(null) }
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', cancel)
    return () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', cancel) }
  }, [dragging]) // eslint-disable-line react-hooks/exhaustive-deps
  // Where something laid out sits on screen now (not where a slide has it on the way).
  const at = (el: HTMLElement | undefined, h?: number) => {
    const t = el ? tops.current.get(el) : undefined
    return el && t !== undefined ? ({ top: t - window.scrollY, height: h ?? el.offsetHeight, left: el.getBoundingClientRect().left, width: el.offsetWidth } as DOMRect) : undefined
  }
  const ending = useRef(false)
  const moveDrag = (e: { clientY: number }) => {
    if (!drag || ending.current) return
    if (float.current) float.current.el.style.transform = `translateY(${e.clientY - float.current.y0}px)`
    const self = drag.kind === 'item' ? drag.id : drag.key
    const box = (id: string) => (drag.kind === 'item' ? at(rows.current.get(id)) : at(boxes.current.get(id), heads.current.get(id)?.offsetHeight))
    const next = place(drag.order, self, e.clientY, box)
    if (next.join() === (pending.current ?? drag.order).join()) return
    pending.current = next
    // The line: between the things it would go between, as they sit now.
    const others = next.filter((x) => x !== self)
    const i = next.indexOf(self)
    const after = others[i], before = others[i - 1]
    const ra = after ? box(after) : undefined, rb = before ? (drag.kind === 'item' ? at(rows.current.get(before)) : at(boxes.current.get(before))) : undefined
    const ref = ra ?? rb
    if (ref) setLine({ x: ref.left, w: ref.width, y: ra ? ra.top - 4 : rb!.top + rb!.height + 2 })
    if (dwell.current) window.clearTimeout(dwell.current)
    // Held there a moment: the others make room, and its ghost opens in the place.
    dwell.current = window.setTimeout(() => {
      dwell.current = null
      if (!pending.current) return
      setLine(null)
      setDrag((d) => (d ? { ...d, order: pending.current! } : d))
    }, next.join() === drag.order.join() ? 0 : DWELL)
  }
  dragRef.current = { move: (e) => moveDrag(e), end: () => endDrag() }
  function endDrag() {
    if (!drag || ending.current) return
    ending.current = true
    const order = pending.current ?? drag.order
    const copy = float.current?.el
    float.current = null
    stopDrag()
    // Its place, once laid out in the new order: the copy glides there, then it fills in.
    setDrag({ ...drag, order })
    window.requestAnimationFrame(() => window.requestAnimationFrame(() => {
      const el = elOf(drag)
      if (copy && el) {
        const to = el.getBoundingClientRect()
        const go = copy.animate ? copy.animate([{ transform: copy.style.transform || 'none' }, { transform: `translateY(${to.top - parseFloat(copy.style.top)}px)` }], { duration: 170, easing: 'cubic-bezier(0.25, 0.8, 0.25, 1)', fill: 'forwards' }) : null
        const done = () => { copy.remove(); ending.current = false; setDrag(null) }
        if (go) go.onfinish = done; else done()
      } else { copy?.remove(); ending.current = false; setDrag(null) }
    }))
    if (drag.kind === 'item') {
      const g = arranged.groups.find((x) => x.key === drag.g)
      if (!g || g.items.map((o) => o.id).join() === order.join()) return
      keepSeq(arranged.groups.flatMap((x) => (x.key === drag.g ? order : x.items.map((o) => o.id))))
    } else {
      const was = arranged.groups.map((x) => x.key)
      if (was.join() === order.join()) return
      const i = order.indexOf(drag.key)
      keepSeq(moveGroup(arranged.groups, drag.key, order[i + 1] ?? null))
    }
  }
  const filtered = filter.open || filter.tags.length > 0 || !!filter.building || !!filter.by || Object.keys(colFilter).length > 0 || !!colSort
  const canDrag = by === 'room' && !filtered && canHoldWidgets()
  // Items in the order on screen, for Shift-click runs.
  const order = groups.flatMap((g) => g.items.map((o) => o.id))
  // A finger held on an item: it is chosen and its menu opens; then a tap adds or takes off another.
  const holdTimer = useRef<number | null>(null)
  const held = useRef(false)
  const byTouch = useRef(false)
  const holdItem = (o: Observation) => ({
    onTouchStart: (e: React.TouchEvent) => {
      if ((e.target as HTMLElement).closest('.pb-grip, .pb-tick')) return
      held.current = false
      const t = e.touches[0]; const x = t.clientX, y = t.clientY
      if (holdTimer.current) window.clearTimeout(holdTimer.current)
      holdTimer.current = window.setTimeout(() => {
        holdTimer.current = null; held.current = true
        try { navigator.vibrate?.(12) } catch { /* not offered */ }
        setSel((s) => (s.includes(o.id) ? s : [...s, o.id])); anchor.current = o.id
        setItemMenu({ x, y, at: Date.now() })
      }, 500)
    },
    onTouchMove: () => { if (holdTimer.current) { window.clearTimeout(holdTimer.current); holdTimer.current = null } },
    onTouchEnd: () => { if (holdTimer.current) { window.clearTimeout(holdTimer.current); holdTimer.current = null } },
  })
  // While a location is dragged, the headings are drawn in the order it would leave them.
  const drawn = drag?.kind === 'group' ? drag.order.map((k) => groups.find((g) => 'key' in g && g.key === k)!).filter(Boolean) : groups

  if (editing) {
    return (
      <section className="pb pb-form">
        <ObservationForm project={project} types={types} known={all} visitId={page.id} day={today()} buildings={withBuildings} photoPlace="punch"
          existing={editing === 'new' ? undefined : editing}
          label={editing === 'new' ? undefined : `Item ${noOf(editing) ?? ''} · ${page.title || 'Punch list'}`}
          initial={editing === 'new' ? { room, title } : undefined}
          onSaved={(o, another) => {
            setAll((l) => [o, ...l.filter((x) => x.id !== o.id)])
            if (editing === 'new') { setTitle(''); if (o.room) { setRoom(o.room); writePref(ROOM(page.id), o.room) } }
            if (!another) setEditing(null)
          }}
          onDeleted={() => setEditing(null)}
          onCancel={() => setEditing(null)} onTrouble={onTrouble} />
        <ItemMenu onClose={() => setEditing(null)} />
      </section>
    )
  }

  return (
    // A sheet of paper, like a field report's page, so an open punch list reads as one (Jacob, 12/1).
    <section className="pb pb-page pb-paper" onContextMenu={(e) => {
      // Right-click on the page (not in a box being typed in): the list's menu.
      if ((e.target as HTMLElement).closest('input, textarea, select, .pb-item, .obs-menu, .take-ask')) return
      e.preventDefault(); setPageMenu({ x: e.clientX, y: e.clientY, at: Date.now() })
    }}>
      <header className="pb-page-head">
        <input type="date" className="pb-day" value={page.visited_on} aria-label="Date" onChange={(e) => e.target.value && rename({ visited_on: e.target.value })} />
        <input className="pb-name" defaultValue={page.title ?? ''} placeholder="Punch list" aria-label="Name"
          onBlur={(e) => { if (e.target.value.trim() !== (page.title ?? '')) rename({ title: e.target.value.trim() || null }) }} />
        <span className="pb-count">{open} open · {items.length} {items.length === 1 ? 'item' : 'items'}</span>
        <button type="button" className="pb-gear" title="More: import items, add existing, settings, delete" aria-label="More for this punch list" aria-haspopup="menu"
          onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPageMenu({ x: r.right - 220, y: r.bottom + 6, at: Date.now() }) }}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="currentColor"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
        </button>
      </header>

      {/* Quick add (Jacob, 11/30: rapid creation). Room stays for the next one. */}
      <div className="pb-add">
        <input className="pb-room" value={room} onChange={(e) => setRoom(e.target.value)} placeholder="Room / location"
          aria-label="Room or location" list="pb-rooms" autoCapitalize="words" />
        <datalist id="pb-rooms">{rooms.map((r) => <option key={r} value={r} />)}</datalist>
        <div className="pb-title-wrap">
          <input ref={titleBox} className="pb-title" value={title} placeholder="What needs doing — Enter to add" aria-label="What needs doing"
            enterKeyHint="done" autoCapitalize="sentences"
            onChange={(e) => { setTitle(e.target.value); setSuggest(true) }} onFocus={() => setSuggest(true)}
            onBlur={() => window.setTimeout(() => setSuggest(false), 150)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); void add() } if (e.key === 'Escape') setSuggest(false) }} />
          {suggest && offered.length > 0 && (
            <ul className="obs-suggest" role="listbox" aria-label="Earlier titles">
              {offered.map((t) => <li key={t}><button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => void add(t)}>{t}</button></li>)}
            </ul>
          )}
        </div>
        <button className="primary" disabled={!title.trim() || keeping > 0} onClick={() => void add()}>{keeping > 0 ? 'Keeping…' : 'Add'}</button>
        <button title="Open the full observation: notes, several drawing tags, the punch lists and field reports it is on" onClick={() => setEditing('new')}>Details…</button>
        {/* Photographs, a drawing tag and tags for the item about to be added (Jacob, 12/1). */}
        <div className="pb-add-with">
          <button type="button" className="pb-with" onClick={() => takePhoto(camera.current, (f) => void takePhotos(f))} title="Take a photo">
            <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>Photo
          </button>
          <button type="button" className="pb-with pb-with-lib" onClick={() => library.current?.click()} title="Choose photos">Library</button>
          <button type="button" className={`pb-with${qSpot ? ' set' : ''}`} onClick={() => setSpotting(true)} title="Tag it on a drawing">
            <svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="11" r="3" /><path d="M12 21s-6.5-5.6-6.5-10.2a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z" /></svg>{qSpot ? qSpot.number || 'On a sheet' : 'Drawing'}
          </button>
          <button type="button" className={`pb-with${qTrade || qTags.length ? ' set' : ''}`} aria-expanded={tagOpen} onClick={() => { setTagOpen(!tagOpen); setTagQ('') }} title="A trade or tags">
            {qMark ? <TagMark mark={qMark} size={16} /> : <span aria-hidden="true">#</span>}{qTrade || 'Tag'}{qTags.length ? ` + ${qTags.length}` : ''}
          </button>
          {qPhotos.map((p) => (
            <span key={p} className="pb-with-photo" title={qLabels[p] || 'Open — caption, draw on it'}>
              <button type="button" className="pb-with-open" onClick={() => setQViewing({ path: p, fresh: false })} aria-label={qLabels[p] || 'Open this photo'}><RoundPhoto project={project} path={p} /></button>
              <button type="button" aria-label="Take this photo off" onClick={() => setQPhotos((ps) => ps.filter((x) => x !== p))}>×</button>
            </span>
          ))}
          {keeping > 0 && <span className="muted small">Keeping {keeping} photo{keeping === 1 ? '' : 's'}…</span>}
          {qSpot && <button type="button" className="link small" onClick={() => setQSpot(null)}>Take the drawing tag off</button>}
          {qViewing && qPhotos.includes(qViewing.path) && (
            <PhotoViewer project={project} paths={qPhotos} path={qViewing.path} fresh={qViewing.fresh} day={today()}
              label={(p) => qLabels[p] ?? ''}
              onLabel={(p, t) => setQLabels((l) => { const n = { ...l }; if (t.trim()) n[p] = t.trim(); else delete n[p]; return n })}
              onGo={(p) => setQViewing({ path: p, fresh: false })}
              onClose={() => { setQViewing(null); titleBox.current?.focus() }}
              onRemove={(p) => setQPhotos((ps) => ps.filter((x) => x !== p))}
              onRetake={(p, caption) => { retaking.current = { path: p, caption }; setQViewing(null); takePhoto(camera.current, (f) => void takePhotos(f)) }}
              onReplace={(p, next, caption) => {
                setQPhotos((ps) => ps.map((x) => (x === p ? next : x)))
                setQLabels((l) => { const n = { ...l }; delete n[p]; if (caption) n[next] = caption; return n })
              }} />
          )}
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void takePhotos(e.target.files); e.target.value = '' }} />
          <input ref={library} type="file" accept="image/*" multiple hidden onChange={(e) => { void takePhotos(e.target.files); e.target.value = '' }} />
        </div>
        {tagOpen && (() => {
          const q = tagQ.trim().toLowerCase()
          const words = q.split(/\s+/).filter(Boolean)
          const hit = (t: string) => words.every((w) => t.toLowerCase().includes(w))
          const trades = q ? groupsOfTrades.filter((g) => hit(`${g.trade} ${divisionHeading(g.trade)}`)) : groupsOfTrades
          const own = tags.concat(qTags.filter((t) => !tags.some((x) => x.toLowerCase() === t.toLowerCase())))
          const shownTags = q ? own.filter(hit) : own
          const exact = own.some((t) => t.toLowerCase() === q)
          const flipTag = (t: string) => setQTags((ts) => (ts.some((x) => x.toLowerCase() === t.toLowerCase()) ? ts.filter((x) => x.toLowerCase() !== t.toLowerCase()) : [...ts, t]))
          return (
            <div className="obs-tags pb-add-tags">
              <input className="obs-tag-search" type="search" value={tagQ} autoFocus enterKeyHint="done" placeholder="Search trades and tags, or type a new tag" aria-label="Search trades and tags"
                onChange={(e) => setTagQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') { setTagOpen(false); return }
                  if (e.key !== 'Enter' || e.nativeEvent.isComposing || !q) return
                  e.preventDefault()
                  if (trades[0]) setQTrade(trades[0].trade); else if (shownTags[0]) flipTag(shownTags[0]); else flipTag(tagQ.trim())
                  setTagQ('')
                }} />
              <div className="obs-tags-h">Trade</div>
              {byDivision(trades).map((d) => (
                <div key={d.title} className="obs-div">
                  <div className="obs-div-h">{d.code ? <><span className="obs-div-no">{d.code}</span>{d.title}</> : d.title}</div>
                  <div className="obs-tag-trades">
                    {d.groups.map((g) => (
                      <button key={g.trade} type="button" className={`chip${qTrade === g.trade ? ' on' : ''}`} onClick={() => setQTrade(qTrade === g.trade ? '' : g.trade)}>
                        <TagMark mark={g.mark} size={16} />{g.trade}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              <div className="obs-tags-h">Tags</div>
              <div className="obs-tag-trades">
                {shownTags.map((t) => (
                  <button key={t} type="button" className={`chip${qTags.some((x) => x.toLowerCase() === t.toLowerCase()) ? ' on' : ''}`} onClick={() => flipTag(t)}>{t}</button>
                ))}
                {q && !exact && <button type="button" className="chip obs-tag-new" onClick={() => { flipTag(tagQ.trim()); setTagQ('') }}>+ Tag “{tagQ.trim()}”</button>}
                {!q && !own.length && <span className="muted small">No tags yet — type one above.</span>}
              </div>
              <button type="button" className="link small" onClick={() => setTagOpen(false)}>Done</button>
            </div>
          )
        })()}
      </div>
      {spotting && (
        <SheetSpot project={project} mark={qMark} start={qSpot ? { sheetId: qSpot.sheetId, region: qSpot.region } : null}
          groups={groupsOfTrades} trade={qTrade} onTag={(tr) => setQTrade(tr)}
          onPick={(sp) => { setQSpot(sp); setSpotting(false) }} onClose={() => setSpotting(false)} />
      )}

      <div className="pb-bar">
        <label className="inline-field">Sort by
          <select value={colSort ? `col:${colSort}` : by} onChange={(e) => { setColSort(null); if (!e.target.value.startsWith('col:')) keepView({ ...view, by: e.target.value as SortBy }) }}>
            {colSort && <option value={`col:${colSort}`}>{colLabel(colSort)}</option>}
            {SORTS.filter((s) => withBuildings || s.key !== 'building').map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        {makers.length > 1 && (
          <select className="pb-by" value={view.filter.by ?? ''} aria-label="Made by" title="Only the items one person made"
            onChange={(e) => keepView({ ...view, filter: { ...view.filter, by: e.target.value || null } })}>
            <option value="">Made by anyone</option>
            {makers.map((m) => <option key={m.id} value={m.id}>{m.name}{m.id === me ? ' (me)' : ''} · {m.n}</option>)}
          </select>
        )}
        <label className="small pb-openonly"><input type="checkbox" checked={view.filter.open} onChange={(e) => keepView({ ...view, filter: { ...view.filter, open: e.target.checked } })} /> Open only</label>
        {withBuildings && buildings.length > 0 && (
          <select value={view.filter.building ?? ''} aria-label="Building" onChange={(e) => keepView({ ...view, filter: { ...view.filter, building: e.target.value || null } })}>
            <option value="">All buildings</option>
            {buildings.map((b) => <option key={b} value={buildingKey(b)}>{b}</option>)}
          </select>
        )}
        {tags.map((t) => {
          const on = view.filter.tags.some((x) => x.toLowerCase() === t.toLowerCase())
          return <button key={t} type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on}
            onClick={() => keepView({ ...view, filter: { ...view.filter, tags: on ? view.filter.tags.filter((x) => x.toLowerCase() !== t.toLowerCase()) : [...view.filter.tags, t] } })}># {t}</button>
        })}
        <span className="pb-bar-end">
          <button className="primary-lite" disabled={!shown.length} onClick={() => setExporting(true)}>Export PDF</button>
        </span>
      </div>

      {shown.length > 0 && (
        // The table's headings: right-click (or hold) to choose the columns.
        <div className={`pb-colhead${cols.length ? '' : ' bare'}`} onContextMenu={openCols} title="Right-click to choose columns">
          <span className="pb-colhead-item">Item</span>
          {cols.length > 0 && <span className="pb-cols">{cols.map((c) => {
            const on = filterOn(c)
            return (
              <span key={c} className={`pb-col pb-col-${c} pb-colhead-col${on ? ' filtered' : ''}`} onContextMenu={(e) => openCols(e, c)}
                onClick={(e) => { if (!(e.target as HTMLElement).closest('.pb-col-off')) { const r = e.currentTarget.getBoundingClientRect(); setColMenu({ x: r.left, y: r.bottom + 4, at: Date.now(), col: c }) } }}
                title={on ? `${colLabel(c)}: only ${on}` : `${colLabel(c)} — click or right-click to sort or filter`}>
                {colLabel(c)}{sortedBy(c) && <span className="pb-col-sorted" aria-label="sorted by this">▾</span>}
                {on && (
                  // The filter's toggle: on the heading, touch to take it off.
                  <button type="button" className="pb-colhead-cell pb-col-off" aria-label={`Stop filtering by ${colLabel(c)}`} title={`Showing only ${on} — touch to show all`}
                    onClick={(e) => { e.stopPropagation(); clearFilter(c) }}>{on}<span aria-hidden="true"> ×</span></button>
                )}
              </span>
            )
          })}</span>}
          <button type="button" className="pb-colhead-cell pb-colhead-pick" aria-label="Choose columns" title="Choose columns"
            onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setColMenu({ x: r.right - 200, y: r.bottom + 4, at: Date.now() }) }}>⋮</button>
        </div>
      )}
      {!items.length ? <div className="card muted">Nothing on this punch list yet. Type a room and what needs doing above.</div>
        : !shown.length ? <div className="card muted">Nothing here as it is filtered.</div>
          : drawn.map((g, i) => {
            const gk = 'key' in g ? (g.key as string) : String(i)
            const lifting = drag?.kind === 'item' && drag.g === gk
            return (
            <div key={gk} ref={(el) => { if (el) boxes.current.set(gk, el); else boxes.current.delete(gk) }} className={`pb-group${drag?.kind === 'group' && drag.key === gk ? ' ghost' : ''}`}>
              {g.name && (
                <h3 className="pb-group-h" onContextMenu={openCols} ref={(el) => { if (el) heads.current.set(gk, el); else heads.current.delete(gk) }}>
                  {canDrag && drawn.length > 1 && (
                    <span className="pb-grip pb-grip-h" role="button" aria-label={`Drag ${g.name} and everything under it`} title="Drag this location, with its items"
                      onPointerDown={(e) => startDrag(e, { kind: 'group', key: gk, order: drawn.map((x, k) => ('key' in x ? (x.key as string) : String(k))) })}
                     >
                      <svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true" fill="currentColor"><circle cx="2.5" cy="3" r="1.4" /><circle cx="7.5" cy="3" r="1.4" /><circle cx="2.5" cy="8" r="1.4" /><circle cx="7.5" cy="8" r="1.4" /><circle cx="2.5" cy="13" r="1.4" /><circle cx="7.5" cy="13" r="1.4" /></svg>
                    </span>
                  )}
                  {g.name} <span className="muted small">{g.items.filter((o) => o.status !== 'closed').length} open</span>
                </h3>
              )}
              <ul className={`pb-items${lifting ? ' dragging' : ''}`}>
                {(lifting ? drag.order.map((id) => g.items.find((o) => o.id === id)!).filter(Boolean) : g.items).map((o) => {
                  const mark = markOf(o.trade, o.title, custom)
                  const done = o.status === 'closed'
                  const sub = [by !== 'room' && !cols.includes('room') ? o.room : null, withBuildings && by !== 'building' ? o.area : null, by !== 'trade' && !cols.includes('trade') ? o.trade : null, ...(cols.includes('tags') ? [] : o.tags ?? [])].filter(Boolean)
                  return (
                    // A pill, as observations are on a field-notes page (Jacob, 12/1): the first
                    // photograph in a circle, or the trade's mark in one when there is none.
                    <li key={o.id} ref={(el) => { if (el) rows.current.set(o.id, el); else rows.current.delete(o.id) }}
                      className={`pb-item pb-pill${done ? ' done' : ''}${drag?.kind === 'item' && drag.id === o.id ? ' ghost' : ''}${sel.includes(o.id) ? ' chosen' : ''}`} style={{ ['--tc' as string]: glowOf(o.trade, o.title, false, custom) }}
                      onContextMenu={(e) => {
                        e.preventDefault(); e.stopPropagation()
                        if (!sel.includes(o.id)) { setSel([o.id]); anchor.current = o.id }
                        setItemMenu({ x: e.clientX, y: e.clientY, at: Date.now() })
                      }}
                      {...holdItem(o)}>
                      {canDrag && g.items.length > 1 && (
                        <span className="pb-grip" role="button" aria-label={`Drag ${o.title} up or down`} title="Drag to move it up or down"
                          onPointerDown={(e) => startDrag(e, { kind: 'item', g: gk, id: o.id, order: g.items.map((x) => x.id) })}>
                          <svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true" fill="currentColor"><circle cx="2.5" cy="3" r="1.4" /><circle cx="7.5" cy="3" r="1.4" /><circle cx="2.5" cy="8" r="1.4" /><circle cx="7.5" cy="8" r="1.4" /><circle cx="2.5" cy="13" r="1.4" /><circle cx="7.5" cy="13" r="1.4" /></svg>
                        </span>
                      )}
                      <button className="pb-item-main" onPointerDown={(e) => { byTouch.current = e.pointerType === 'touch' }}
                        onClick={(e) => {
                          if (held.current) { held.current = false; return }
                          // Once something is chosen by a finger, a tap adds or takes off another.
                          if (byTouch.current && sel.length) { choose(null, o, order); return }
                          if (!choose(e, o, order)) { setSel([]); setEditing(o) }
                        }}>
                        <span className={`pb-face${o.photos[0] ? ' photo' : ''}`} aria-hidden="true">
                          {o.photos[0] ? <RoundPhoto project={project} path={o.photos[0]} />
                            : mark ? <TagMark mark={mark} size={26} /> : <span className="pb-face-dot" />}
                        </span>
                        <span className="pb-item-text">
                          <span className="pb-item-line"><span className="pb-item-no">{noOf(o) ?? ''}</span><span className="pb-item-t">{o.title}</span></span>
                          {(sub.length > 0 || o.photos.length > 1 || o.sheet_id) && (
                            <span className="pb-item-sub">
                              {sub.join(' · ')}
                              {o.photos.length > 1 && !cols.includes('photos') && <span title="Photos">{sub.length ? ' · ' : ''}{o.photos.length} photos</span>}
                              {o.sheet_id && <span title="Tagged on a drawing">{sub.length || o.photos.length > 1 ? ' · ' : ''}on a drawing</span>}
                            </span>
                          )}
                        </span>
                      </button>
                      {cols.length > 0 && (
                        <span className="pb-cols">
                          {cols.map((c) => <span key={c} className={`pb-col pb-col-${c}`} title={`${PUNCH_COLS.find((x) => x.key === c)!.label}: ${cellOf(o, c) || '—'}`}>{cellOf(o, c) || <span className="pb-col-none">—</span>}</span>)}
                        </span>
                      )}
                      <button type="button" className="pb-tick" aria-pressed={done} onClick={() => void tick(o)}
                        aria-label={done ? `Reopen ${o.title}` : `Close ${o.title}`} title={done ? 'Closed — touch to reopen' : 'Close it'}>
                        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
            )
          })}


      {recovering && (
        <RecoverItems project={project} where="this punch list" onClose={() => setRecovering(false)}
          onMake={async (list) => {
            setRecovering(false)
            const base = Date.now()
            const rows = list.map((it, k) => ({
              ...buildObservation({
                projectId: project.id, typeId: null, title: it.title, room: null, visitId: page.id, photos: it.photos, trade: null, tags: [],
                observedOn: it.observedOn, detail: 'Recovered from its photos; anything else typed into it was lost before it reached the server.',
              }),
              created_at: new Date(base + k).toISOString(),
            }))
            setAll((l) => [...rows.slice().reverse(), ...l])
            for (const row of rows) { try { await saveObservation(row) } catch (e) { onTrouble(message(e)); break } }
          }} />
      )}
      {picking && (
        <ObsPicker title="Add existing observations to this punch list" all={all} types={types} skip={(o) => onList(o, page.id)}
          onClose={() => setPicking(false)}
          onAdd={async (list) => {
            setPicking(false)
            for (const o of list) {
              try { const next = await editObservation(o, { also_on: [...(o.also_on ?? []), page.id] }); setAll((l) => l.map((x) => (x.id === o.id ? next : x))) }
              catch (e) { onTrouble(message(e)) }
            }
          }} />
      )}
      {exporting && (
        <PunchExport project={project} page={page} groups={groups} numberOf={noOf} custom={custom} summary={summary}
          onClose={() => setExporting(false)} onTrouble={onTrouble} />
      )}
      {pageMenu && (
        <div className="pick-menu-shade" onClick={() => { if (Date.now() - pageMenu.at > 300) setPageMenu(null) }} onContextMenu={(e) => { e.preventDefault(); setPageMenu(null) }}>
          <div className="pick-menu obs-menu" role="menu" onClick={(e) => e.stopPropagation()}
            style={{ left: Math.max(8, Math.min(pageMenu.x, window.innerWidth - 240)), top: Math.max(8, Math.min(pageMenu.y, window.innerHeight - 250)) }}>
            <div className="obs-menu-name">{page.title || 'Punch list'}</div>
            <button role="menuitem" disabled={!clip} onClick={() => void pasteIn()}>{clip ? `Paste ${clip.items.length} ${clip.items.length === 1 ? 'item' : 'items'}` : 'Paste'}</button>
            <button role="menuitem" onClick={() => doAction('import')}>Import items…</button>
            <button role="menuitem" onClick={() => doAction('existing')}>Add existing observations…</button>
            <button role="menuitem" onClick={() => doAction('recover')}>Recover lost items…</button>
            <button role="menuitem" disabled={!items.length} onClick={() => doAction('export')}>Export PDF…</button>
            {canHoldWidgets() && <button role="menuitem" onClick={() => doAction('settings')}>Settings…</button>}
            <button role="menuitem" className="obs-menu-delete" onClick={() => doAction('delete')}>Delete this punch list…</button>
          </div>
        </div>
      )}
      {colMenu && (
        <div className="pick-menu-shade" onClick={() => { if (Date.now() - colMenu.at > 300) setColMenu(null) }} onContextMenu={(e) => { e.preventDefault(); setColMenu(null) }}>
          <div className="pick-menu obs-menu pb-colmenu" role="menu" onClick={(e) => e.stopPropagation()}
            style={{ left: Math.max(8, Math.min(colMenu.x, window.innerWidth - 240)), top: Math.max(8, Math.min(colMenu.y, window.innerHeight - (colMenu.col ? 520 : 330))) }}>
            {colMenu.col && (() => {
              const c = colMenu.col, on = filterOn(c)
              return (
                <>
                  <div className="obs-menu-name">{colLabel(c)}</div>
                  <button role="menuitemcheckbox" aria-checked={sortedBy(c)} onClick={() => { sortBy(c); setColMenu(null) }}>
                    <span className="pb-colmenu-tick">{sortedBy(c) ? '✓' : ''}</span>Sort by {colLabel(c).toLowerCase()}
                  </button>
                  {on && <button role="menuitem" onClick={() => { clearFilter(c); setColMenu(null) }}><span className="pb-colmenu-tick">×</span>Stop filtering ({on})</button>}
                  <div className="pb-colmenu-sub">Filter by {colLabel(c).toLowerCase()}</div>
                  <div className="pb-colmenu-values">
                    {valuesOf(c).map((v) => (
                      <button key={v.label} role="menuitem" onClick={() => { v.pick(); setColMenu(null) }}>
                        <span className="pb-colmenu-tick" />{v.label}<span className="muted small pb-colmenu-n">{v.n}</span>
                      </button>
                    ))}
                  </div>
                </>
              )
            })()}
            <div className="obs-menu-name">Columns</div>
            {PUNCH_COLS.map((c) => (
              <button key={c.key} role="menuitemcheckbox" aria-checked={cols.includes(c.key)} onClick={() => flipCol(c.key)}>
                <span className="pb-colmenu-tick">{cols.includes(c.key) ? '✓' : ''}</span>{c.label}
              </button>
            ))}
          </div>
        </div>
      )}
      {line && <div className="pb-dropline" style={{ left: line.x, top: line.y, width: line.w }} aria-hidden="true" />}
      {itemMenu && (
        <div className="pick-menu-shade" onClick={() => { if (Date.now() - itemMenu.at > 450) setItemMenu(null) }} onContextMenu={(e) => { e.preventDefault(); setItemMenu(null) }}>
          <div className="pick-menu obs-menu" role="menu" onClick={(e) => e.stopPropagation()}
            style={{ left: Math.max(8, Math.min(itemMenu.x, window.innerWidth - 240)), top: Math.max(8, Math.min(itemMenu.y, window.innerHeight - 290)) }}>
            <div className="obs-menu-name">{chosen.length === 1 ? chosen[0].title : `${chosen.length} items chosen`}</div>
            {chosen.length === 1 && <button role="menuitem" onClick={() => { setItemMenu(null); setEditing(chosen[0]); setSel([]) }}>Open</button>}
            <button role="menuitem" onClick={() => copyOut('copy')}>Copy</button>
            <button role="menuitem" onClick={() => copyOut('cut')}>Cut</button>
            <button role="menuitem" disabled={!clip} onClick={() => void pasteIn()}>{clip ? `Paste ${clip.items.length} ${clip.items.length === 1 ? 'item' : 'items'}${clip.mode === 'cut' ? ' (move here)' : ''}` : 'Paste'}</button>
            <button role="menuitem" disabled={!others.length} onClick={() => { setItemMenu(null); setSending('move') }}>Move to another list…</button>
            <button role="menuitem" disabled={!others.length} onClick={() => { setItemMenu(null); setSending('copy') }}>Copy to another list…</button>
            <button role="menuitem" onClick={() => { setSel(order); setItemMenu(null) }}>Choose all {order.length}</button>
            <button role="menuitem" className="obs-menu-delete" onClick={() => { setItemMenu(null); setDeletingMany(true) }}>Delete {chosen.length === 1 ? 'item' : `${chosen.length} items`}…</button>
          </div>
        </div>
      )}
      {deletingMany && chosen.length > 0 && (
        <div className="take-ask" role="alertdialog" aria-label="Delete punch items" onClick={() => { if (!manyBusy) setDeletingMany(false) }}>
          <div className="take-card" onClick={(e) => e.stopPropagation()}>
            <h3>Delete {chosen.length === 1 ? `“${chosen[0].title}”` : `${chosen.length} items`}?</h3>
            <p className="muted small">Deleted, {chosen.length === 1 ? 'it is' : 'they are'} gone from this punch list, the Observations list and any field report or other punch list {chosen.length === 1 ? 'it is' : 'they are'} on, with {chosen.length === 1 ? 'its' : 'their'} photos and drawing tags. This can’t be undone. Taking them off this list only keeps them on the Observations list.</p>
            <div className="take-choices">
              <button className="take-remove" disabled={manyBusy} onClick={() => void deleteChosen(true)}><strong>{manyBusy ? 'Deleting…' : `Delete ${chosen.length === 1 ? 'it' : `all ${chosen.length}`}`}</strong></button>
              <button disabled={manyBusy} onClick={() => void deleteChosen(false)}><strong>Only take {chosen.length === 1 ? 'it' : 'them'} off this list</strong></button>
            </div>
            <button className="link" disabled={manyBusy} onClick={() => setDeletingMany(false)}>Keep {chosen.length === 1 ? 'it' : 'them'}</button>
          </div>
        </div>
      )}
      {sending && chosen.length > 0 && (
        <div className="take-ask" role="dialog" aria-label={sending === 'move' ? 'Move to another punch list' : 'Copy to another punch list'} onClick={() => { if (!sendBusy) setSending(null) }}>
          <div className="take-card pb-send" onClick={(e) => e.stopPropagation()}>
            <h3>{sending === 'move' ? 'Move' : 'Copy'} {chosen.length === 1 ? `“${chosen[0].title}”` : `${chosen.length} items`} to</h3>
            <ul className="pb-send-list">
              {others.map((l) => (
                <li key={l.id}>
                  <button disabled={sendBusy} onClick={() => void sendTo(l)}>
                    <strong>{l.title || 'Punch list'}</strong>
                    <span className="muted small">{shortDay(l.visited_on)} · {countOn(l.id)} {countOn(l.id) === 1 ? 'item' : 'items'}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button className="link" disabled={sendBusy} onClick={() => setSending(null)}>{sendBusy ? (sending === 'move' ? 'Moving…' : 'Copying…') : 'Cancel'}</button>
          </div>
        </div>
      )}
      {sent && sel.length === 0 && (
        <div className="pb-selbar" role="status">
          <span>{sent.text}</span>
          <button className="link" onClick={() => onOpenList(sent.to)}>Open it</button>
          <button className="link" onClick={() => setSent(null)}>OK</button>
        </div>
      )}
      {sel.length > 0 && !itemMenu && !deletingMany && !sending && (
        <div className="pb-selbar" role="status">
          <span>{sel.length} chosen</span>
          <button className="link" onClick={() => copyOut('copy')}>Copy</button>
          <button className="link" onClick={() => copyOut('cut')}>Cut</button>
          {others.length > 0 && <button className="link" onClick={() => setSending('move')}>Move to…</button>}
          {others.length > 0 && <button className="link" onClick={() => setSending('copy')}>Copy to…</button>}
          <button className="link pb-delete" onClick={() => setDeletingMany(true)}>Delete…</button>
          <button className="link" onClick={() => setSel([])}>Done</button>
        </div>
      )}
      {importing && <PunchImport room={room} onAdd={(l) => void importItems(l)} onClose={() => setImporting(false)} />}
      {setting && (
        <PunchSettings fields={headerFieldsOf(page)} buildings={withBuildings}
          onSave={saveSettings} onClose={() => setSetting(false)} />
      )}
      {asking && (
        <div className="take-ask" role="alertdialog" aria-label="Delete this punch list" onClick={() => setAsking(false)}>
          <div className="take-card" onClick={(e) => e.stopPropagation()}>
            <h3>Delete {page.title || 'this punch list'} · {usDate(page.visited_on)}?</h3>
            <p className="muted small">The punch list goes. Its {items.length} {items.length === 1 ? 'item stays' : 'items stay'} on the Observations list, and on anything else they are on. This can’t be undone.</p>
            <div className="take-choices">
              <button className="take-remove" onClick={async () => { try { await removeVisit(page.id); setAsking(false); onGone() } catch (e) { onTrouble(message(e)) } }}><strong>Delete the punch list</strong></button>
            </div>
            <button className="link" onClick={() => setAsking(false)}>Keep it</button>
          </div>
        </div>
      )}
      <BookMenu contents visit={false} newLabel="New punch list" onNew={onNew} onClose={onContents}
        extra={[
          { label: 'Add item', icon: 'add', act: () => titleBox.current?.focus() },
          { label: 'Export', icon: 'export', act: shown.length ? () => setExporting(true) : undefined },
          { label: 'Contents', icon: 'contents', act: onContents },
        ]} />
    </section>
  )
}

/** The circle menu on a punch item's page (Jacob, 12/1): the item window's Save and Cancel, where the thumb is. */
function ItemMenu({ onClose }: { onClose: () => void }) {
  const acts = usePhoneActionsShown() ?? []
  return (
    <BookMenu only visit={false} onNew={() => {}} onClose={onClose}
      extra={acts.map((a) => ({ label: a.label, icon: a.icon === 'save' ? 'save' as const : a.icon === 'delete' ? 'delete' as const : 'cancel' as const, act: a.disabled ? undefined : a.act }))} />
  )
}

/** A photograph cut to a circle, for an item's pill. */
function RoundPhoto({ project, path }: { project: Project; path: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let made: string | null = null, gone = false
    photoUrl(project, path).then((u) => { if (gone) URL.revokeObjectURL(u); else { made = u; setUrl(u) } }).catch(() => {})
    return () => { gone = true; if (made) URL.revokeObjectURL(made) }
  }, [project, path])
  return url ? <img src={url} alt="" data-photo={path} onError={() => setUrl(null)} /> : null
}
