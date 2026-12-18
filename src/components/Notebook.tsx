import { sketchPicture } from '../lib/sketchPicture'
import { photoOpens, watchMovedOn } from '../lib/photoOpen'
import { takePhoto } from '../lib/camera'
import { RecoverPhotos } from './RecoverPhotos'
import { useVisibleLift } from '../lib/phoneActions'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { PhoneInput } from './PhoneInput'
import { useNavigate } from 'react-router-dom'
import { EMBED } from '../lib/embed'
import { ArchLink, archPage, archTeam } from './ArchMgmt'
import { Mark } from './Logo'
import { NotePad, PadStill } from './NotePad'
import { ObservationForm } from './ObservationForm'
import { glowOf } from '../lib/tags'
import { NoteBoard } from './NoteBoard'
import { NoteSpread } from './NoteSpread'
import { ArrangeMenu, CheckBlock, InFrame, PageGrid, shownBlocks, TextBlock, usePageLayout, useScreen } from './PageGrid'
import { ADDED, BUILT_IN, COLS, HIDDEN_PHOTOS, hiddenPhotos, holds, LABEL, ON, onOf, PHOTO_SHEET, sheetKept, settle, SPREAD, spreadOf, widgetsForReport, type Block, type BlockKind, type Layout, type Widget, type Widgets } from '../lib/pageLayout'
import { tearOut } from '../lib/tearOut'
import IssueForm from '../pages/IssueForm'
import { usDate as usDateOf } from '../lib/templates/fields'
import { getPad, listMarks, newPad, type NotePad as Pad, type PadMark } from '../lib/pads'
import {
  editObservation, listObservations, listTypes, nameOf, photosOf, STATUS_LABELS,
  type Observation, type ObservationType,
} from '../lib/observations'
import { keepPhoto, photoUrl } from '../lib/photos'
import { madeAt, onPage, pageOf } from '../lib/obsPages'
import { defaultName, groupNames, groupNotes, groupPlaces, groupsOf, sectionTitle, type GroupPage } from '../lib/pageGroups'
import { dropEmpty } from '../lib/noteBoard'
import { ObsPicker } from './ObsPlaces'
import { AgendaBlock } from './AgendaBlock'
import { PhotoInk, PhotoViewer, usePhotoPads } from './PhotoViewer'
import { AiCheck } from './AiCheck'
import { ScanNotes } from './ScanNotes'
import { canRedo, canUndo, onHistory, record, recordDo, redo as redoStep, undo as undoStep, type Patch } from '../lib/pageHistory'
import { readOutline } from '../lib/aiRevise'
import { canLinkPages, REMOVED_EVENT } from '../lib/observations'
import {
  canHoldLocation, clockTime, coverOf, longDay, setVisit, setVisitWidget, shortDay, startVisit,
  canGroupPages, canHoldWidgets, type SiteVisit, type BookKind as VisitKind,
  PAGE_CHANGED,
} from '../lib/visits'
import { addPerson, asLine, setPerson, linesOf, listPeople, listPeopleElsewhere, nameIn, type Person } from '../lib/people'
import { hasTemperature, metresBetween, placeAt, weatherAt, withTemperature } from '../lib/weather'
import { useDragOrder } from './DragOrder'
import { readPref, usePref } from '../lib/prefs'
import { useAuth } from '../lib/auth'
import { useFirm } from '../lib/firm'
import { message } from '../lib/errors'
import type { Project } from '../lib/types'

/**
 * Field notes, as a notebook.
 *
 * Standing on a site nobody wants a form. They want the book in their pocket: open it, turn to
 * today's page, and write, draw or photograph what is in front of them. So this is a book — a
 * cover, a contents page, and a page a visit — taking the whole screen. The page already has
 * its categories on it, taken from the firm's own report template, so what is written lands in
 * the right place without being filed afterwards. The report in its title block is still made,
 * from the page, when it is wanted; it is something the book produces, not how the book is used.
 *
 * The meeting book is the same book with the photographs and observations left out, so there is
 * nothing on the page but the paper.
 */

/** What the writing lines look like, as on the sketch pads: ruled, squared, dotted or plain. */
const PAPERS = ['lines', 'grid', 'dots', 'blank'] as const
type Paper = typeof PAPERS[number]
const paperKey = (kind: VisitKind) => `cazen.pref.notebookPaper.${kind}`

const BOOK: Record<VisitKind, { title: string; page: string; exportAs: string }> = {
  visit: { title: 'Field Notes', page: 'visit', exportAs: 'Make the field report' },
  meeting: { title: 'Meeting Notes', page: 'meeting', exportAs: 'Make the meeting notes' },
}

function Thumb({ project, path }: { project: Project; path: string | null }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!path) { setUrl(null); return }
    let made: string | null = null, gone = false
    photoUrl(project, path).then((u) => { if (gone) URL.revokeObjectURL(u); else { made = u; setUrl(u) } }).catch(() => {})
    return () => { gone = true; if (made) URL.revokeObjectURL(made) }
  }, [project, path])
  // A photograph that won't load leaves its frame empty; it doesn't show a broken picture.
  return url ? <img src={url} alt="" data-photo={path ?? undefined} onError={() => setUrl(null)} /> : null
}

export function Notebook({ project, kind, pages, onPages }: {
  project: Project
  kind: VisitKind
  pages: SiteVisit[]
  onPages: (next: SiteVisit[]) => void
}) {
  // A page changed from elsewhere (its photographs moved onto an observation): shown at once.
  const latest = useRef({ pages, onPages })
  latest.current = { pages, onPages }
  useEffect(() => {
    const got = (e: Event) => {
      const v = (e as CustomEvent<SiteVisit>).detail
      const { pages: ps, onPages: set } = latest.current
      if (ps.some((x) => x.id === v.id)) set(ps.map((x) => (x.id === v.id ? { ...x, ...v } : x)))
    }
    window.addEventListener(PAGE_CHANGED, got)
    return () => window.removeEventListener(PAGE_CHANGED, got)
  }, [])
  const navigate = useNavigate()
  /** null is the contents page. */
  // Opened at a page when the link says which (the Observations book's Field Notes tab does).
  const [at, setAt] = useState<string | null>(() => {
    const want = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('page')
    return want && pages.some((p) => p.id === want) ? want : null
  })
  const [turn, setTurn] = useState<'fwd' | 'back'>('fwd')
  const [paper] = useState<Paper>(() => readPref<Paper>(paperKey(kind), 'lines'))
  const [error, setError] = useState<string | null>(null)
  /** A page about to be taken out, with the observations made on it. */
  const [tear, setTear] = useState<{ page: SiteVisit; own: Observation[] } | null>(null)
  const [tearObs, setTearObs] = useState(false)
  async function tearNow() {
    if (!tear) return
    const { page: gone, own } = tear
    setTear(null)
    try {
      await tearOut(project, gone, tearObs ? own : [])
      if (tearObs) setObservations((all) => all.filter((o) => !own.some((x) => x.id === o.id)))
      onPages(pages.filter((x) => x.id !== gone.id))
      if (at === gone.id) go(null, 'back')
    } catch (e) { setError(message(e)) }
    setTearObs(false)
  }
  /** The page a right-click on the contents is asking about, and where the menu goes. */
  const [tearing, setTearing] = useState<{ id: string; x: number; y: number } | null>(null)
  // Chosen from the corner menu: the contents list shows a Delete beside each page until done.
  const [choosing, setChoosing] = useState<'delete' | 'duplicate' | 'group' | null>(null)
  // Pages picked on the contents page — Shift or Ctrl-click at a desk, or Group pages from the
  // corner on a phone — to group into one report (Jacob, 11/24).
  const [sel, setSel] = useState<Set<string>>(new Set())
  const anchor = useRef<string | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  /** A group whose one report is being made. */
  const [groupReport, setGroupReport] = useState<string | null>(null)
  const removing = choosing !== null
  const askTear = (p: SiteVisit) => {
    setTear({ page: p, own: kind === 'visit' ? observations.filter((o) => pageOf(o, pages, canLinkPages()) === p.id) : [] })
  }
  useEffect(() => {
    if (!tearing) return
    const away = (e: Event) => { if (!(e.target as HTMLElement | null)?.closest?.('.nb-tear')) setTearing(null) }
    window.addEventListener('pointerdown', away, true)
    return () => window.removeEventListener('pointerdown', away, true)
  }, [tearing])
  const [observations, setObservations] = useState<Observation[]>([])
  const [types, setTypes] = useState<ObservationType[]>([])
  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 7000)
    return () => clearTimeout(t)
  }, [error])

  // Both books: a meeting page has no observations block, but an agenda on it reviews them.
  useEffect(() => {
    listObservations(project.id).then(setObservations).catch(() => setObservations([]))
    listTypes().then(setTypes).catch(() => setTypes([]))
  }, [project.id, kind])
  // An observation deleted anywhere leaves this book's pages too.
  useEffect(() => {
    const gone = (e: Event) => { const id = (e as CustomEvent<string>).detail; setObservations((all) => all.filter((o) => o.id !== id)) }
    window.addEventListener(REMOVED_EVENT, gone)
    return () => window.removeEventListener(REMOVED_EVENT, gone)
  }, [])

  const i = at ? pages.findIndex((p) => p.id === at) : -1
  const page = i >= 0 ? pages[i] : null
  const go = (id: string | null, dir: 'fwd' | 'back') => { setTurn(dir); setAt(id) }

  /**
   * A new page starts with only what is asked for (Jacob, 11/24): the blocks ticked, last time's
   * choice ticked to begin with. More can be put on from the corner menu at any time.
   */
  const [starting, setStarting] = useState<string[] | null>(null)
  const startKey = `cazen.startWith.${kind}`
  const offered: BlockKind[] = [...BUILT_IN[kind].filter((k) => k !== 'head'), ...ADDED]
  function newPage() {
    if (!canHoldWidgets()) { void startPage(null); return }
    let last: string[] | null = null
    try { last = JSON.parse(localStorage.getItem(startKey) ?? 'null') } catch { /* first time */ }
    setStarting(Array.isArray(last) ? last.filter((k) => offered.includes(k as BlockKind)) : ['names', 'notes'])
  }
  async function startPage(kinds: string[] | null) {
    setStarting(null)
    try {
      const v = await startVisit(project.id, kind, pages[0]?.names ?? null,
        kind === 'visit' ? (project.address ? `Job site\n${project.address}` : 'Job site') : pages[0]?.location ?? null)
      let made: SiteVisit = v
      if (kinds) {
        try { localStorage.setItem(startKey, JSON.stringify(kinds)) } catch { /* not kept */ }
        const on = kinds.map((k) => (ADDED.includes(k as BlockKind) ? `${k}-${crypto.randomUUID().slice(0, 8)}` : k))
        const widgets: Widgets = { [ON]: { on } }
        made = { ...v, widgets }
        await setVisit(v.id, { widgets })
      }
      onPages([made, ...pages])
      go(made.id, 'fwd')
    } catch (e) { setError(message(e)) }
  }

  /**
   * A copy of a page, dated today and opened: its title, who was there, where, and its typed
   * notes. Not its sketch, photographs or observations — those are what happened on the day
   * the original was written, and a photograph shared by two pages would go when either was
   * torn out.
   */
  async function duplicate(p: SiteVisit) {
    try {
      const v = await startVisit(project.id, kind, p.names ?? null, p.location ?? null)
      const carried = { title: p.title ?? null, notes: p.notes ?? '', widgets: freshWidgets(p.widgets) }
      await setVisit(v.id, carried)
      const copy = { ...v, ...carried } as SiteVisit
      setChoosing(null)
      onPages([copy, ...pages])
      go(copy.id, 'fwd')
    } catch (e) { setError(message(e)) }
  }

  /** Pages put together for one report: a new group, named for their shared title or how many. */
  async function group(ids: string[]) {
    const chosen = pages.filter((p) => ids.includes(p.id))
    if (chosen.length < 2) return
    const gid = crypto.randomUUID(), name = defaultName(chosen)
    try {
      for (const p of chosen) await setVisit(p.id, { group_id: gid, group_name: name })
      onPages(pages.map((p) => (ids.includes(p.id) ? { ...p, group_id: gid, group_name: name } : p)))
      setSel(new Set()); setChoosing(null)
    } catch (e) { setError(message(e)) }
  }
  async function regroup(ids: string[], patch: { group_id: string | null; group_name: string | null }) {
    try {
      for (const id of ids) await setVisit(id, patch)
      onPages(pages.map((p) => (ids.includes(p.id) ? { ...p, ...patch } : p)))
    } catch (e) { setError(message(e)) }
  }
  const groups = canGroupPages() ? groupsOf(pages) : []
  const groupOf = (p: SiteVisit) => groups.find((g) => g.id === p.group_id) ?? null
  /** The contents as listed: a group's pages together, under the group, where its newest page falls. */
  const listed: ({ group: (typeof groups)[number] } | { page: SiteVisit })[] = []
  {
    const done = new Set<string>()
    for (const p of pages) {
      const g = groupOf(p)
      if (!g) { listed.push({ page: p }); continue }
      if (done.has(g.id)) continue
      done.add(g.id)
      listed.push({ group: g })
      for (const q of [...g.pages].reverse()) listed.push({ page: q })
    }
  }
  const order = listed.flatMap((x) => ('page' in x ? [x.page.id] : []))
  /** A click on a page in the contents: with Shift a run, with Ctrl or Cmd one more, otherwise open it. */
  const pickPage = (e: React.MouseEvent, p: SiteVisit) => {
    if (choosing === 'delete') return askTear(p)
    if (choosing === 'duplicate') return void duplicate(p)
    const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
    if (canGroupPages() && e.shiftKey && anchor.current) {
      const a = order.indexOf(anchor.current), b = order.indexOf(p.id)
      setSel(new Set(order.slice(Math.min(a, b), Math.max(a, b) + 1)))
      return
    }
    if (canGroupPages() && (e.ctrlKey || e.metaKey || choosing === 'group')) { anchor.current = p.id; toggle(p.id); return }
    anchor.current = p.id
    if (sel.size) { setSel(new Set()); return }
    go(p.id, 'fwd')
  }

  // Arrow keys turn the page, as long as nobody is typing on it.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, textarea, select, [contenteditable]')) return
      // While a page is being arranged, Escape and the arrows belong to that; the book stays on the page.
      if (document.querySelector('.nb-arranging')) return
      // With a dialog open over the page — an observation being written, a photo picker — keys
      // belong to it: Escape must never close the page and lose what is being written (12/2).
      if (document.querySelector('[role="dialog"], .take-ask, .nb-sheet, .padview')) return
      if (e.key === 'Escape') { if (sel.size || choosing) { setSel(new Set()); setChoosing(null); return } if (groupReport) { setGroupReport(null); return } if (at) go(null, 'back'); else navigate('/project') }
      if (!page) return
      // Pages run newest first, so "next" in the book is the older one.
      if (e.key === 'ArrowRight' && i < pages.length - 1) go(pages[i + 1].id, 'fwd')
      if (e.key === 'ArrowLeft') go(i > 0 ? pages[i - 1].id : null, 'back')
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  /** The open page's own ways of adding to itself, for the corner menu to call. */
  const adds = useRef<PageAdds>({})
  const turnBar = (
    <BookMenu
      visit={kind === 'visit'} adds={adds}
      onDuplicate={page ? () => void duplicate(page) : undefined}
      onNew={() => newPage()}
      // Out of a page is back to the book's contents; the contents page has its own way out.
      onClose={() => go(null, 'back')} />
  )

  return (
    <div className={`nb nb-${kind} nb-rule-${paper}`}>
      {starting && (
        <div className="take-ask nb-tearout" role="dialog" aria-label="Start a page" onClick={() => setStarting(null)}>
          <div className="take-card nb-start" onClick={(e) => e.stopPropagation()}>
            <h3>Start the page with</h3>
            <p className="muted small">More can be added from the corner menu’s Add at any time.</p>
            <div className="nb-start-list">
              {offered.map((k) => (
                <label key={k}>
                  <input type="checkbox" checked={starting.includes(k)}
                    onChange={(e) => setStarting(e.target.checked ? [...starting, k] : starting.filter((x) => x !== k))} />
                  <span>{LABEL[k]}</span>
                </label>
              ))}
            </div>
            <div className="take-choices">
              <button className="take-remove primary" onClick={() => void startPage(offered.filter((k) => starting.includes(k)))}><strong>Start the page</strong></button>
            </div>
            <button className="link" onClick={() => setStarting(null)}>Cancel</button>
          </div>
        </div>
      )}
      {tear && (
        <div className="take-ask nb-tearout" role="dialog" aria-label="Tear out this page" onClick={() => setTear(null)}>
          <div className="take-card" onClick={(e) => e.stopPropagation()}>
            <h3>Tear out {shortDay(tear.page.visited_on)}{tear.page.title ? ` · ${tear.page.title}` : ''}?</h3>
            <p className="muted small">
              The page goes, and with it {[
                tear.page.pad_id ? 'its sketch' : '',
                tear.page.photos.length ? `its ${tear.page.photos.length} ${tear.page.photos.length === 1 ? 'photograph' : 'photographs'}` : '',
              ].filter(Boolean).join(' and ') || 'its notes'} — they are not kept anywhere else. This cannot be undone.
            </p>
            {tear.own.length > 0 && (
              <label className="nb-tear-obs">
                <input type="checkbox" checked={tearObs} onChange={(e) => setTearObs(e.target.checked)} />
                <span>Also delete the {tear.own.length} {tear.own.length === 1 ? 'observation' : 'observations'} made on this page
                  <span className="muted small"> — left unticked, {tear.own.length === 1 ? 'it stays' : 'they stay'} on the Observations list</span></span>
              </label>
            )}
            <div className="take-choices">
              <button className="take-remove" onClick={() => void tearNow()}><strong>Tear it out</strong></button>
            </div>
            <button className="link" onClick={() => { setTear(null); setTearObs(false) }}>Keep the page</button>
          </div>
        </div>
      )}
      {/* At the foot of the page, out of the way of the bar and the way out; it goes when
          touched, and by itself after a few seconds. */}
      {error && <button className="notice error nb-error" onClick={() => setError(null)} title="Dismiss">{error}<span aria-hidden="true"> ×</span></button>}
      {groupReport && groups.some((g) => g.id === groupReport) ? (
        <GroupExport kind={kind} group={groups.find((g) => g.id === groupReport)!} all={pages} observations={observations} types={types}
          onBack={() => setGroupReport(null)} />
      ) : page ? (
        <Page key={page.id} turn={turn} project={project} page={page} bar={turnBar} adds={adds}
          pages={pages}
          earlier={pages.filter((x) => x.id !== page.id).flatMap((x) => linesOf(x.names))}
          observations={observations} types={types}
          onObserved={(o) => setObservations((all) => [o, ...all.filter((x) => x.id !== o.id)])}
          onChanged={(v) => onPages(pages.map((x) => (x.id === v.id ? v : x)))}
          onTear={(pg, own) => setTear({ page: pg, own })}
          onTrouble={setError} />
      ) : (
        <article key="contents" className={`nb-paper nb-contents nb-turn-${turn}`}>
          {/* The contents page has its own way to a new page and to every page, so the corner menu
              had one thing left to offer here: the way out. It gets a plain button instead. */}
          {/* Framed in archMGMT there is nowhere of CAzen's to go back to. */}
          {!EMBED && <button className="nb-exit" onClick={() => navigate('/project')} aria-label={`Close ${BOOK[kind].title.toLowerCase()}`} title="Close">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>}
          <h1>{BOOK[kind].title}</h1>
          <p className="nb-sub">{project.number} · {project.name}</p>
          <button className="nb-today" onClick={() => void newPage()}>
            <span className="nb-today-plus" aria-hidden="true">+</span>
            <span>
              <strong>New page</strong>
              <span className="nb-today-day">{longDay(new Date().toISOString().slice(0, 10))}</span>
            </span>
          </button>
          {/* The corner mark is the way to a new page, to deleting one, and the way out. */}
          <BookMenu contents visit={false} onNew={() => newPage()} onClose={() => navigate('/project')}
            onDelete={pages.length ? () => setChoosing('delete') : undefined}
            onDuplicate={pages.length ? () => setChoosing('duplicate') : undefined}
            onGroup={canGroupPages() && pages.length > 1 ? () => { setSel(new Set()); setChoosing('group') } : undefined} />
          {pages.length > 0 && <h2>Pages</h2>}
          {removing && pages.length > 0 && (
            <div className={`nb-removing${choosing !== 'delete' ? ' nb-copying' : ''}`}>
              <span>{choosing === 'duplicate' ? 'Choose a page to duplicate.' : choosing === 'group' ? `Choose the pages for one report${sel.size ? ` · ${sel.size} chosen` : ''}.` : 'Choose a page to delete.'}</span>
              {choosing === 'group' && <button className="primary" disabled={sel.size < 2} onClick={() => void group([...sel])}>Group {sel.size > 1 ? sel.size : ''}</button>}
              <button className="primary-lite" onClick={() => { setChoosing(null); setSel(new Set()) }}>{choosing === 'group' ? 'Cancel' : 'Done'}</button>
            </div>
          )}
          {!removing && sel.size > 0 && (
            <div className="nb-removing nb-copying">
              <span>{sel.size} {sel.size === 1 ? 'page' : 'pages'} chosen — right-click to group them.</span>
              {sel.size > 1 && <button className="primary" onClick={() => void group([...sel])}>Group {sel.size}</button>}
              <button className="primary-lite" onClick={() => setSel(new Set())}>Clear</button>
            </div>
          )}
          <ol className="nb-toc">
            {listed.map((x) => {
              if ('group' in x) {
                const g = x.group
                return (
                  <li key={`g-${g.id}`} className="nb-toc-group" onContextMenu={(e) => { e.preventDefault(); setTearing({ id: g.pages[0].id, x: e.clientX, y: e.clientY }) }}>
                    {renaming === g.id
                      ? <input className="nb-toc-group-name" autoFocus defaultValue={g.name} aria-label="Group name"
                          onBlur={(e) => { setRenaming(null); const t = e.target.value.trim(); if (t && t !== g.name) void regroup(g.pages.map((p) => p.id), { group_id: g.id, group_name: t }) }}
                          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') setRenaming(null) }} />
                      : <button className="nb-toc-group-name" onDoubleClick={() => setRenaming(g.id)} title="Double-click to rename">{g.name}</button>}
                    <span className="nb-toc-what">{g.pages.length} pages · {shortDay(g.pages[0].visited_on)}</span>
                    <button className="primary-lite" onClick={() => setGroupReport(g.id)}>{BOOK[kind].exportAs}</button>
                  </li>
                )
              }
              const p = x.page, n = pages.indexOf(p)
              const seen = kind === 'visit' ? observations.filter((o) => onPage(o, p.id, pages, canLinkPages())) : []
              const photos = p.photos.length + photosOf(seen).length
              return (
                <li key={p.id} className={[removing ? 'nb-toc-removing' : '', sel.has(p.id) ? 'nb-toc-sel' : '', p.group_id && groupOf(p) ? 'nb-toc-in' : ''].filter(Boolean).join(' ')}>
                  {choosing === 'delete' && <button className="nb-toc-delete" onClick={() => askTear(p)} aria-label={`Delete the page for ${shortDay(p.visited_on)}`}>Delete</button>}
                  {choosing === 'duplicate' && <button className="nb-toc-delete nb-toc-copy" onClick={() => void duplicate(p)} aria-label={`Duplicate the page for ${shortDay(p.visited_on)}`}>Duplicate</button>}
                  <button onClick={(e) => pickPage(e, p)} aria-pressed={sel.has(p.id) || undefined}
                    // A right-click on a page in the contents offers to take it out of the book.
                    onContextMenu={(e) => { e.preventDefault(); if (!sel.has(p.id) && sel.size) setSel(new Set()); setTearing({ id: p.id, x: e.clientX, y: e.clientY }) }}>
                    {kind === 'visit' && <span className="nb-toc-thumb"><Thumb project={project} path={coverOf(p, photosOf(seen))} /></span>}
                    <span className="nb-toc-day">{shortDay(p.visited_on)}</span>
                    <span className="nb-toc-title">{p.title || (kind === 'meeting' ? 'Meeting' : 'Site visit')}</span>
                    <span className="nb-toc-dots" aria-hidden="true" />
                    <span className="nb-toc-what">
                      {[p.visited_at ? clockTime(p.visited_at) : '',
                        photos ? `${photos} ${photos === 1 ? 'photo' : 'photos'}` : '',
                        seen.length ? `${seen.length} obs.` : ''].filter(Boolean).join(' · ')}
                    </span>
                    <span className="nb-toc-no">{pages.length - n}</span>
                  </button>
                </li>
              )
            })}
          </ol>
          {tearing && (() => {
            const p = pages.find((x) => x.id === tearing.id)
            if (!p) return null
            return (
              <div className="padctx nb-tear" role="menu" style={{ left: Math.min(tearing.x, window.innerWidth - 290), top: Math.min(tearing.y, window.innerHeight - 260) }}>
                <span className="nb-tear-say">{shortDay(p.visited_on)} · {p.title || (kind === 'meeting' ? 'Meeting' : 'Site visit')}</span>
                <button role="menuitem" onClick={() => { setTearing(null); go(p.id, 'fwd') }}>Open</button>
                <button role="menuitem" onClick={() => { setTearing(null); void duplicate(p) }}>Duplicate this page</button>
                {canGroupPages() && sel.size > 1 && sel.has(p.id) && (
                  <button role="menuitem" onClick={() => { setTearing(null); void group([...sel]) }}>Group these {sel.size} pages</button>
                )}
                {canGroupPages() && groupOf(p) && (() => {
                  const g = groupOf(p)!
                  return <>
                    <button role="menuitem" onClick={() => { setTearing(null); setGroupReport(g.id) }}>{BOOK[kind].exportAs} for “{g.name}”</button>
                    <button role="menuitem" onClick={() => { setTearing(null); setRenaming(g.id) }}>Rename the group</button>
                    <button role="menuitem" onClick={() => { setTearing(null); void regroup(g.pages.length <= 2 ? g.pages.map((q) => q.id) : [p.id], { group_id: null, group_name: null }) }}>Take this page out of the group</button>
                    <button role="menuitem" onClick={() => { setTearing(null); void regroup(g.pages.map((q) => q.id), { group_id: null, group_name: null }) }}>Ungroup</button>
                  </>
                })()}
                <button role="menuitem" className="danger" onClick={() => {
                  setTearing(null); askTear(p)
                }}>Delete this page</button>
              </div>
            )
          })()}
        </article>
      )}
    </div>
  )
}

// ---------- One report from a group of pages ----------

/**
 * The field report (or meeting notes) for a group of pages: each page a section under its title
 * or place, with every page's attendees, photographs and observations together (Jacob, 11/24).
 */
function GroupExport({ kind, group, all, observations, onBack }: {
  kind: VisitKind
  group: { id: string; name: string; pages: SiteVisit[] }
  all: SiteVisit[]
  observations: Observation[]
  types: ObservationType[]
  onBack: () => void
}) {
  // The sections in written order to begin with; dragged into another order, remembered for the group.
  const orderKey = `cazen.groupOrder.${group.id}`
  const [order, setOrder] = useState<string[]>(() => {
    try { const o = JSON.parse(localStorage.getItem(orderKey) ?? '[]') as string[]; return o.length ? o : [] } catch { return [] }
  })
  const pages = [...group.pages].sort((a, b) => {
    const x = order.indexOf(a.id), y = order.indexOf(b.id)
    return (x < 0 ? 1e6 + group.pages.indexOf(a) : x) - (y < 0 ? 1e6 + group.pages.indexOf(b) : y)
  })
  const reorder = (next: SiteVisit[]) => {
    const ids = next.map((p) => p.id)
    setOrder(ids)
    try { localStorage.setItem(orderKey, JSON.stringify(ids)) } catch { /* fine */ }
  }
  const [dragging, setDragging] = useState<number | null>(null)
  // Each page's sketch as a picture, offered unticked in the report's photographs (12/1).
  const [sketches, setSketches] = useState<{ path: string; label: string; use: boolean }[] | null>(null)
  useEffect(() => {
    if (kind !== 'visit') { setSketches([]); return }
    let gone = false
    ;(async () => {
      const out: { path: string; label: string; use: boolean }[] = []
      for (const p of group.pages) {
        if (!p.pad_id) continue
        const path = await sketchPicture(p.project_id, p.pad_id).catch(() => null)
        if (path) out.push({ path, label: `Sketch — ${sectionTitle(p)}`, use: false })
      }
      if (!gone) setSketches(out)
    })()
    return () => { gone = true }
  }, [kind, group.pages.map((p) => `${p.id}:${p.pad_id}`).join()]) // eslint-disable-line react-hooks/exhaustive-deps
  const byDate = [...pages].sort((a, b) => `${a.visited_on}${a.visited_at}`.localeCompare(`${b.visited_on}${b.visited_at}`))
  const first = byDate[0], last = byDate[byDate.length - 1]
  // Each page's empty categories left out, and named above the form.
  const trimmed = pages.map((p) => ({ ...p, notes: dropEmpty(p.notes).notes }))
  const emptyNamed = pages.flatMap((p) => dropEmpty(p.notes).empty.map((e) => `${sectionTitle(p)}: ${e}`))
  // Held steady between renders: the report builds its pictures from this list.
  const own = useMemo(() => (kind === 'visit'
    ? observations.filter((o) => pages.some((p) => onPage(o, p.id, all, canLinkPages()))).sort((a, b) => madeAt(a) - madeAt(b))
    : []), [kind, observations, pages.map((p) => p.id).join(), all]) // eslint-disable-line react-hooks/exhaustive-deps
  // Each page's text boxes, checklists and agenda business, after its own notes.
  const extra = (p: GroupPage) => {
    const w = (p as SiteVisit).widgets
    return widgetsForReport(shownBlocks({ v: 1, blocks: [] }, w, 'desktop', true), w, (p.notes ?? '').match(/^\d+\.\s/gm)?.length ?? 0)
  }
  const notes = groupNotes(trimmed, extra)
  // Observations print as ribbons under the notes (Jacob, 12/1), not as lines in them.
  const day = first.visited_on === last.visited_on
    ? usDateOf(new Date(`${first.visited_on}T12:00:00`))
    : `${usDateOf(new Date(`${first.visited_on}T12:00:00`))} – ${usDateOf(new Date(`${last.visited_on}T12:00:00`))}`
  const who = groupNames(pages)
  // The photo table's arrangement is kept on the group's first page as made, whatever the order shown.
  const keeper = [...group.pages].sort((a, b) => startOf(a as SiteVisit) - startOf(b as SiteVisit) || a.id.localeCompare(b.id))[0]
  const weather = pages.map((p) => p.weather?.trim()).find(Boolean)
  return (
    <article className="nb-paper nb-export">
      <div className="pad-head">
        <h2>{BOOK[kind].exportAs} · {group.name}</h2>
        <button onClick={onBack}>Back to the book</button>
      </div>
      <p className="muted small">One report from {pages.length} pages: each is a section, under its title or place. Change anything here; the pages stay as they are.</p>
      <div className="grp-order" aria-label="Order of the sections">
        <span className="grp-order-h">Order of the sections — drag to change{order.length ? '' : ' (as written)'}</span>
        <ol>
          {pages.map((p, i) => (
            <li key={p.id} draggable className={dragging === i ? 'dragging' : ''}
              onDragStart={() => setDragging(i)} onDragEnd={() => setDragging(null)}
              onDragOver={(e) => { e.preventDefault(); if (dragging === null || dragging === i) return; const next = [...pages]; const [m] = next.splice(dragging, 1); next.splice(i, 0, m); reorder(next); setDragging(i) }}>
              <span className="grp-grip" aria-hidden="true">⠿</span>
              <span className="grp-name">{sectionTitle(p)}</span>
              <span className="muted small">{shortDay(p.visited_on)}{p.visited_at ? ` · ${clockTime(p.visited_at)}` : ''}</span>
              <button disabled={i === 0} aria-label="Move up" onClick={() => { const next = [...pages]; [next[i - 1], next[i]] = [next[i], next[i - 1]]; reorder(next) }}>↑</button>
              <button disabled={i === pages.length - 1} aria-label="Move down" onClick={() => { const next = [...pages]; [next[i + 1], next[i]] = [next[i], next[i + 1]]; reorder(next) }}>↓</button>
            </li>
          ))}
        </ol>
        <span className="muted small">Changing the order fills the form again from the pages; changes typed into the form are lost.</span>
      </div>
      {emptyNamed.length > 0 && <p className="notice nb-empty-warn">Left out — nothing under: {emptyNamed.join('; ')}.</p>}
      {kind === 'visit' && sketches === null ? <p className="muted">Getting the sketches ready…</p> : kind === 'visit' ? (
        <IssueForm key={`${group.id}:${pages.map((p) => p.id).join(',')}`} kind="field_report" sheetKey={`group:${group.id}`}
          sheetStore={canHoldWidgets() ? { saved: sheetKept((keeper as SiteVisit).widgets), save: (sh) => { setVisitWidget(keeper.id, PHOTO_SHEET, { sheet: sh }).catch(() => { /* kept on this device meanwhile */ }) } } : undefined}
          photos={[...pages.flatMap((p) => { const off = hiddenPhotos(p.widgets); return p.photos.map((path) => ({ path, label: p.photo_labels?.[path] ?? '', hidden: off.includes(path) })) }), ...(sketches ?? [])]}
          observations={own}
          others={observations.filter((o) => o.status !== 'closed')}
          prefill={{
            'fr.date': day,
            ...(first.visited_at ? { 'fr.time': clockTime(first.visited_at) } : {}),
            ...(weather ? { 'fr.weather': weather } : {}),
            'fr.location': groupPlaces(pages),
            ...(who ? { 'fr.participants': who } : {}),
            'fr.observations': notes,
          }} />
      ) : (
        <IssueForm key={`${group.id}:${pages.map((p) => p.id).join(',')}`} kind="meeting_notes" prefill={{
          'mn.date': day,
          ...(first.visited_at ? { 'mn.time': clockTime(first.visited_at) } : {}),
          'mn.title': group.name,
          'mn.location': groupPlaces(pages),
          ...(who ? { 'mn.participants': who } : {}),
          'mn.notes': notes,
        }} />
      )}
    </article>
  )
}

// ---------- The corner menu ----------

/**
 * Getting around the book, from the corner — the same mark and the same gesture as the phone's
 * own menu: closed it is the ensō and costs the page nothing; open it is a row of what can be
 * done from here, a new page first. It puts itself away once something is chosen, or after a
 * few seconds of not being used.
 */
/** What a page offers to add to itself; the corner menu calls these. Absent where a page has no such part. */
interface BlockMenuAt { id: string; x: number; y: number }

/** Holds a page block's menu by itself, so opening it draws only the menu. */
function BlockMenuHost({ opener, content }: {
  opener: React.MutableRefObject<((m: BlockMenuAt | null) => void) | null>
  content: React.MutableRefObject<(m: BlockMenuAt, close: () => void) => React.ReactNode>
}) {
  const [at, setAt] = useState<BlockMenuAt | null>(null)
  useEffect(() => { opener.current = setAt; return () => { opener.current = null } }, [opener])
  return at ? <>{content.current(at, () => setAt(null))}</> : null
}

interface PageAdds {
  note?: () => void; sketch?: () => void; photo?: () => void; observation?: () => void; arrange?: () => void
  /** Undo and redo of the work on this page (12/2), and whether there is anything to take back or put back. */
  undo?: () => void; redo?: () => void; canUndo?: () => boolean; canRedo?: () => boolean
  /** Blocks not on this page that can be put on it, and putting one on (Jacob, 11/24). */
  addable?: () => BlockKind[]
  add?: (k: BlockKind) => void
}

const EXTRA_ICON: Record<'add' | 'export' | 'contents' | 'delete' | 'save' | 'cancel', React.ReactNode> = {
  save: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  cancel: <><circle cx="12" cy="12" r="9" /><path d="M9 9l6 6M15 9l-6 6" /></>,
  add: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></>,
  export: <><path d="M12 4v11M8 11l4 4 4-4" /><path d="M5 19h14" /></>,
  contents: <><path d="M5 6h14M5 12h14M5 18h9" /></>,
  delete: <><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" /><path d="M10 11v6M14 11v6" /></>,
}

export function BookMenu({ onNew, onClose, onDelete, onDuplicate, onGroup, adds, visit, contents, newLabel = 'New page', extra = [], only = false }: {
  /** What New makes: a page, or a punch list. */
  newLabel?: string
  /** Further items, after New: the punch list book's Add item, Export, Contents. */
  extra?: { label: string; icon: 'add' | 'export' | 'contents' | 'delete' | 'save' | 'cancel'; act?: () => void }[]
  /** Only the extras (and Close): a punch item's page has Save and Cancel, nothing to add or start. */
  only?: boolean
  /** On a page: a copy of it. On the contents page: puts the list into choosing one to copy. */
  onDuplicate?: () => void
  /** On the contents page, when there is a page to delete: puts the list into choosing. */
  onDelete?: () => void
  /** The contents page: choose pages to group into one report. */
  onGroup?: () => void
  /** On the book's contents page: nothing to add to, only a new page or the way out. */
  contents?: boolean
  /** A site visit has photographs and observations; a meeting does not. */
  visit: boolean
  onNew: () => void
  onClose: () => void
  /** The page's own ways of adding to itself, read when the menu is used. */
  adds?: React.RefObject<PageAdds>
}) {

  const [open, setOpen] = useState(false)
  const lift = useVisibleLift()
  /** The list of blocks that can be put on this page, open above the bar. */
  const [adding, setAdding] = useState<BlockKind[] | null>(null)
  // Drawn again when the page's undo history changes, so Undo and Redo are offered when they can be.
  const [, seeHistory] = useState(0)
  useEffect(() => onHistory(() => seeHistory((n) => n + 1)), [])
  useEffect(() => { if (!open) setAdding(null) }, [open])
  const timer = useRef<number | null>(null)
  const rest = useCallback((ms: number) => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setOpen(false), ms)
  }, [])
  useEffect(() => { if (open) rest(4200); return () => { if (timer.current !== null) window.clearTimeout(timer.current) } }, [open, rest])
  // With the mark gone while the menu is open, a touch anywhere else is what puts it away.
  const nav = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => { if (!nav.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest?.('.nb-add-list')) setOpen(false) }
    document.addEventListener('pointerdown', away)
    return () => document.removeEventListener('pointerdown', away)
  }, [open])
  const I = (d: React.ReactNode) => (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
  )
  const spot = (label: string, icon: React.ReactNode, act: (() => void) | undefined, stay = false) => (
    <button className="nb-menu-spot" disabled={!act} onClick={() => { act?.(); if (stay) rest(2600); else setOpen(false) }}>
      {icon}<span>{label}</span>
    </button>
  )
  return (
    <InFrame>
    <nav ref={nav} className={`nb-menu${contents || only ? ' nb-menu-contents' : ''}${open ? ' open' : ''}`} aria-label="The book" onPointerDown={() => { if (open) rest(4200) }}
      style={lift ? { transform: `translateY(${-lift}px)` } : undefined}>
      <button className="nb-menu-mark" aria-expanded={open} aria-label={open ? 'Hide the menu' : 'Show the menu'} onClick={() => setOpen(!open)}>
        <Mark size={30} />
      </button>
      <div className="nb-menu-bar" {...(open ? {} : { inert: '' as unknown as boolean })}>
        {/* The same on every corner menu: a circle with a cross in it and the word Close, first
            in the bar — beside the mark, at the left. */}
        {!only && !(contents && EMBED) && spot('Close', I(<><circle cx="12" cy="12" r="9" /><path d="M9 9l6 6M15 9l-6 6" /></>), onClose)}
        {/* What can be added to this page, where the thumb already is. The parts a page does
            not have — a meeting has no photographs or observations — are not offered. */}
        {!contents && !only && <>
        {spot('Note', I(<><path d="M5 5h14v10H9l-4 4V5Z" /><path d="M9 9h6M9 12h4" /></>), () => adds?.current?.note?.())}
        {spot('Sketch', I(<><path d="M4 20l4-1L19 8l-3-3L5 16l-1 4Z" /><path d="M14 7l3 3" /></>), () => adds?.current?.sketch?.())}
        {visit && spot('Photo', I(<><rect x="3" y="7" width="18" height="13" rx="2" /><path d="M8 7l1.5-3h5L16 7" /><circle cx="12" cy="13.5" r="3.2" /></>), () => adds?.current?.photo?.())}
        {visit && spot('Observation', I(<><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" /><circle cx="12" cy="12" r="2.6" /></>), () => adds?.current?.observation?.())}
        {/* Anything else onto this page: a hidden block, a text box, checklist or agenda (Jacob, 11/24). */}
        {spot('Add', I(<><rect x="4" y="4" width="16" height="16" rx="2" /><path d="M12 8v8M8 12h8" /></>),
          adds?.current?.addable?.().length ? () => setAdding(adding ? null : adds.current!.addable!()) : undefined, true)}
        {/* Move, size, hide and add the page's blocks — this person's own arrangement, for this book on this kind of screen. */}
        {spot('Arrange', I(<><rect x="3.5" y="3.5" width="7" height="7" rx="1" /><rect x="13.5" y="3.5" width="7" height="4" rx="1" /><rect x="13.5" y="10.5" width="7" height="10" rx="1" /><rect x="3.5" y="13.5" width="7" height="7" rx="1" /></>), () => adds?.current?.arrange?.())}
        {/* Undo and redo of the work on this page (Jacob, 12/2); they stay open for another tap. */}
        {spot('Undo', I(<><path d="M9 14L4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>), adds?.current?.canUndo?.() ? adds.current.undo : undefined, true)}
        {spot('Redo', I(<><path d="M15 14l5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></>), adds?.current?.canRedo?.() ? adds.current.redo : undefined, true)}
        </>}
        {!only && spot(newLabel, I(<><path d="M6 3h9l4 4v14H6V3Z" /><path d="M12 10v7M8.5 13.5h7" /></>), onNew)}
        {extra.map((x) => <span key={x.label} style={{ display: 'contents' }}>{spot(x.label, I(EXTRA_ICON[x.icon]), x.act)}</span>)}
        {onDuplicate && spot(contents ? 'Duplicate a page' : 'Duplicate', I(<><rect x="8" y="8" width="11" height="12" rx="1.5" /><path d="M5 16V5.5A1.5 1.5 0 0 1 6.5 4H15" /></>), onDuplicate)}
        {contents && onGroup && spot('Group pages', I(<><rect x="4" y="7" width="12" height="13" rx="1.5" /><path d="M8 7V4h12v13h-4" /></>), onGroup)}
        {contents && onDelete && spot('Delete a page', I(<><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13" /><path d="M10 11v6M14 11v6" /></>), onDelete)}
      </div>
    </nav>
    {open && adding && adding.length > 0 && (
      <div className="nb-arr-show nb-add-list" role="menu" aria-label="Add to this page" onPointerDown={() => rest(4200)}>
        {adding.map((k) => <button key={k} role="menuitem" onClick={() => { adds?.current?.add?.(k); setAdding(null); setOpen(false) }}>{LABEL[k]}</button>)}
      </div>
    )}
    </InFrame>
  )
}

// ---------- One page ----------

/**
 * A day's page, laid out the way Jacob drew it: the day and the weather top left, who was there
 * top right, and beneath them three columns — typed notes, the sketch, and on the right the
 * photographs above the observations. A meeting's page is the same sheet without the right-hand
 * column. Everything is on the one page; nothing is behind a tab.
 */
function Page({ project, page, turn, bar, adds, pages, earlier, observations, types, onObserved, onChanged, onTear, onTrouble }: {
  project: Project
  page: SiteVisit
  turn: 'fwd' | 'back'
  bar: React.ReactNode
  adds: React.RefObject<PageAdds>
  /** When the next page of this book was started, if there is one: what was seen after that is its. */
  pages: SiteVisit[]
  /** Attendee lines from the book's other pages. */
  earlier: string[]
  observations: Observation[]
  types: ObservationType[]
  onObserved: (o: Observation) => void
  onChanged: (v: SiteVisit) => void
  /** Asked to take this page out: the book asks what goes with it. */
  onTear: (page: SiteVisit, own: Observation[]) => void
  onTrouble: (m: string) => void
}) {
  archPage(page) // for a task made from this page, inside archMGMT
  // Pages in this book are field notes or meeting notes; punch lists have their own book.
  const kind: VisitKind = page.kind === 'meeting' ? 'meeting' : 'visit'
  const visit = page.kind === 'visit'
  const screen = useScreen()
  const [layout, keepArrangement] = usePageLayout(kind, screen)
  /** The arrangement being worked on, while the page is being arranged. */
  const [work, setWork] = useState<Layout | null>(null)
  const arranging = work !== null
  // An arrangement is for one kind of screen: turning a phone or unfolding one leaves arranging rather than save it to the wrong one.
  const [arrangedOn, setArrangedOn] = useState(screen)
  if (arrangedOn !== screen) { setArrangedOn(screen); if (work) setWork(null) }
  // While arranging, what is being arranged is what was on this page, and what is added to it.
  const shown = work ? work.blocks : shownBlocks(layout, page.widgets, screen)
  const showing = (k: Block['kind']) => shown.some((b) => b.kind === k)
  /** On a phone, the block shown (PageGrid's tabs); the corner menu's adds go to theirs. */
  const [tab, setTab] = useState<string | null>(null)
  const toTab = (k: Block['kind']) => { const b = shown.find((x) => x.kind === k); if (b) setTab(b.id) }
  const arrange = (next: Block[]) => {
    const gone = work?.gone ?? layout.gone
    setWork({ v: 1, blocks: next, ...(gone?.length ? { gone } : {}) })
  }
  const [notes, setNotes] = useState(page.notes ?? '')
  const [pad, setPadRow] = useState<Pad | null>(null)
  const [marks, setMarks] = useState<PadMark[]>([])
  const [drawing, setDrawing] = useState(false)
  /** The notes spread over the whole screen, to be laid out by hand (Jacob, 11/24). */
  const [spreading, setSpreading] = useState(false)
  // Each photograph can have a sketch laid over it: a pad of its own ("photo:" and its path),
  // drawn on from the photograph viewer — the same viewer an observation's photographs open in.
  const photoPads = usePhotoPads(project.id)
  const [exporting, setExporting] = useState(false)
  // The page's sketch as a picture, offered (unticked) in the report's photographs (Jacob, 12/1).
  // undefined while it is drawn; null when there is none.
  const [sketch, setSketch] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    if (!exporting) { setSketch(undefined); return }
    if (!page.pad_id) { setSketch(null); return }
    let gone = false
    sketchPicture(project.id, page.pad_id).then((p) => { if (!gone) setSketch(p) }).catch(() => { if (!gone) setSketch(null) })
    return () => { gone = true }
  }, [exporting, page.pad_id, project.id])
  const [working, setWorking] = useState(false)
  /** The photograph open in the gallery, and whether its label is waiting to be typed. */
  const [viewing, setViewing] = useState<{ path: string; fresh: boolean } | null>(null)
  const retaking = useRef<{ path: string; caption: string } | null>(null)
  const [recovering, setRecovering] = useState(false)
  // Documentation photos put in order by dragging (Jacob, 12/14).
  const shots = useDragOrder(page.photos, (photos) => change({ photos }))
  /** Documentation photos kept on the page but left out of its field report (Jacob, 12/18). */
  const offReport = new Set(hiddenPhotos(page.widgets))
  // How big the documentation photos' previews are drawn, kept for the person (Jacob, 12/18).
  const [shotSize, setShotSize] = usePref<'small' | 'medium' | 'large'>('cazen.nb.shotSize', 'small')
  const sizeItems = (close: () => void) => (
    <span className="nb-size-row" role="group" aria-label="Photo preview size">
      <span className="small muted">Preview size</span>
      {(['small', 'medium', 'large'] as const).map((z) => (
        <button key={z} role="menuitemradio" aria-checked={shotSize === z} className={shotSize === z ? 'on' : ''} onClick={() => { setShotSize(z); close() }}>{z[0].toUpperCase() + z.slice(1)}</button>
      ))}
    </span>
  )
  const [shotMenu, setShotMenu] = useState<{ path: string; x: number; y: number } | null>(null)
  const hideFromReport = (path: string, hide: boolean) => {
    // Right-clicked on one of several chosen: all of them.
    const these = shots.isPicked(path) && shots.picked.length > 1 ? shots.picked : [path]
    const now = hiddenPhotos(widgetsNow.current).filter((x) => !these.includes(x) && page.photos.includes(x))
    const next: Widgets = { ...widgetsNow.current, [HIDDEN_PHOTOS]: { hidden: hide ? [...now, ...these] : now } }
    widgetsNow.current = next
    change({ widgets: next })
  }
  /** The observation being written or changed, in the same form the sheets and the list use. */
  const [observing, setObserving] = useState<Observation | 'new' | null>(null)
  /** The shape of the sketch's frame, so the still fills it instead of sitting in a letterbox. */
  const frame = useRef<HTMLButtonElement | null>(null)
  const [shape, setShape] = useState(1.3)
  useEffect(() => {
    const el = frame.current
    if (!el) return
    const see = () => { if (el.clientWidth > 0) setShape(el.clientHeight / el.clientWidth) }
    see()
    const ro = new ResizeObserver(see)
    ro.observe(el)
    return () => ro.disconnect()
    // The frame is taken away while the pad or the export is open, and is a new one after.
  }, [drawing, exporting])
  const camera = useRef<HTMLInputElement | null>(null)
  const library = useRef<HTMLInputElement | null>(null)

  // Every change to the page is kept for undo and redo (12/2), except undo's and redo's own.
  const replaying = useRef(false)
  const change = useCallback((patch: Partial<SiteVisit>) => {
    if (!replaying.current) record(page.id, page as unknown as Patch, patch as Patch)
    onChanged({ ...page, ...patch })
    setVisit(page.id, patch).catch((e) => onTrouble(message(e)))
  }, [page, onChanged, onTrouble])
  // A text box or checklist saves a moment after typing stops — by then the page may have
  // changed under it, so it goes through the page as it is now.
  const changeNow = useRef(change)
  const widgetsNow = useRef<Widgets>(page.widgets ?? {})
  useEffect(() => { changeNow.current = change; widgetsNow.current = page.widgets ?? {} })
  /** Drawn afresh after an undo or redo, so blocks holding their own copy of what they show read it again. */
  const [rev, setRev] = useState(0)
  const replay = (patch: Patch) => {
    replaying.current = true
    try {
      if ('notes' in patch) setNotes((patch.notes as string | null) ?? '')
      if ('widgets' in patch) widgetsNow.current = (patch.widgets as Widgets | null) ?? {}
      changeNow.current(patch as Partial<SiteVisit>)
    } finally { replaying.current = false }
    setRev((r) => r + 1)
  }
  const stepBack = async () => {
    // What is being typed is kept first, so undo takes back the latest work.
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    await new Promise((r) => setTimeout(r, 0))
    try { await undoStep(page.id, replay) } catch (e) { onTrouble(message(e)) }
  }
  const stepOn = async () => {
    ;(document.activeElement as HTMLElement | null)?.blur?.()
    try { await redoStep(page.id, replay) } catch (e) { onTrouble(message(e)) }
  }
  // Ctrl/⌘+Z and Ctrl/⌘+Shift+Z (or Ctrl+Y). In a box being typed in, the box's own undo goes first.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      const k = e.key.toLowerCase()
      if (k !== 'z' && k !== 'y') return
      if ((e.target as HTMLElement)?.closest('input, textarea, select, [contenteditable]')) return
      if (document.querySelector('[role="dialog"], .take-ask, .nb-sheet, .padview, .nsp')) return
      e.preventDefault()
      if (k === 'y' || e.shiftKey) void stepOn(); else void stepBack()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const setWidget = (id: string, w: Widget) => {
    const next = { ...widgetsNow.current, [id]: w }
    widgetsNow.current = next
    changeNow.current({ widgets: next })
  }

  // ---- Which blocks this page shows (Jacob, 11/24: a page starts nearly blank; add as needed) ----
  /** This page's blocks by id, the head aside — its own list, or what it shows now on a page from before. */
  const onHere = () => onOf(widgetsNow.current) ?? shown.map((b) => b.id).filter((id) => id !== 'head')
  const canChoose = canHoldWidgets()
  /** A block put on this page: one already kept somewhere is shown again; an added kind is a new one. */
  const putOn = (k: BlockKind): string => {
    const id = ADDED.includes(k) ? `${k}-${crypto.randomUUID().slice(0, 8)}` : k
    if (!onHere().includes(id)) setWidget(ON, { on: [...onHere(), id] })
    return id
  }
  /** Off this page. A text box, checklist or agenda can go with what is written in it. */
  const hideBlock = (id: string, clear = false) => {
    const next: Widgets = { ...widgetsNow.current, [ON]: { on: onHere().filter((x) => x !== id) } }
    if (clear) delete next[id]
    widgetsNow.current = next
    changeNow.current({ widgets: next })
  }
  // A block heading's menu, opened and closed in a small host of its own (12/2: right-click on a
  // heading was sometimes slow): only the menu is drawn, not the whole page again.
  const openBlockMenu = useRef<((m: BlockMenuAt | null) => void) | null>(null)
  const blockMenuOf = useRef<(m: BlockMenuAt, close: () => void) => React.ReactNode>(() => null)
  /**
   * Arranging done: this person's arrangement keeps where everything on this page now is, and
   * where the blocks not on it were; this page shows what was left on it.
   */
  const finishArranging = () => {
    if (!work) return
    const here = new Set(work.blocks.map((b) => b.id))
    const rest = layout.blocks.filter((b) => !here.has(b.id))
    const blocks = screen === 'phone' ? [...work.blocks, ...rest] : settle([...work.blocks, ...rest], COLS[screen])
    keepArrangement({ ...work, blocks })
    if (canChoose) setWidget(ON, { on: work.blocks.map((b) => b.id).filter((id) => id !== 'head') })
    setWork(null)
  }

  const padId = page.pad_id
  useEffect(() => {
    if (!padId || drawing) return
    let gone = false
    getPad(padId).then((p) => { if (!gone) setPadRow(p) }).catch(() => {})
    listMarks(padId).then((m) => { if (!gone) setMarks(m.filter((x) => x.page === 1)) }).catch(() => {})
    return () => { gone = true }
  }, [padId, drawing])

  /**
   * The weather, from where the phone is standing — or, where it won't say, from where the
   * project is. Asked once, for a page that has none; the field stays the user's to overwrite.
   */
  const [asking, setAsking] = useState(false)
  const lookUpWeather = useCallback(async (byHand = false) => {
    setAsking(true)
    try {
      const here = await new Promise<{ lat: number; lon: number } | null>((done) => {
        if (!navigator.geolocation) { done(null); return }
        navigator.geolocation.getCurrentPosition(
          (p) => done({ lat: p.coords.latitude, lon: p.coords.longitude }),
          () => done(null),
          { timeout: 6000, maximumAge: 10 * 60_000 })
      })
      const when = new Date(`${page.visited_on}T${page.visited_at ?? '12:00:00'}`)
      // Where the phone is only for a visit happening now; a past one is looked up at the project
      // (12/18: the ↻ pressed back at the office asked about the office, not the job).
      const now = Math.abs(Date.now() - when.getTime()) < 4 * 3600_000
      const lat = (now ? here?.lat : null) ?? project.latitude ?? here?.lat, lon = (now ? here?.lon : null) ?? project.longitude ?? here?.lon
      const found = await weatherAt(lat, lon, when)
      // By hand, the look-up takes the line's place; by itself, a line already there only gains its temperature.
      if (found) change({ weather: byHand || !page.weather ? found : withTemperature(page.weather, found) })
      // Said only when it was asked for by hand: a page that looks the weather up for itself
      // and cannot simply leaves the line empty.
      else if (lat == null && byHand) onTrouble('No location to look the weather up for: the phone would not give one and the project has none set.')
      // Asked for by hand and nothing came back: say so, so it isn't a button that does nothing.
      else if (byHand) onTrouble('The weather service had no observation for here at that time. It covers the United States and the last six days.')
    } finally { setAsking(false) }
  }, [project.latitude, project.longitude, page.visited_on, page.visited_at, change, onTrouble])
  /**
   * Where the phone is, in words. Standing on the job it says so — the project's own address —
   * and anywhere else it is looked up.
   */
  const [locating, setLocating] = useState(false)
  async function locate() {
    setLocating(true)
    try {
      const here = await new Promise<{ lat: number; lon: number } | null>((done) => {
        if (!navigator.geolocation) { done(null); return }
        navigator.geolocation.getCurrentPosition(
          (p) => done({ lat: p.coords.latitude, lon: p.coords.longitude }), () => done(null),
          { timeout: 8000, maximumAge: 60_000, enableHighAccuracy: true })
      })
      if (!here) { onTrouble('This device would not say where it is. Location has to be allowed for CAzen in the browser’s settings.'); return }
      const atJob = project.latitude != null && project.longitude != null
        && metresBetween(here, { lat: project.latitude, lon: project.longitude }) < 400
      const said = atJob ? (project.address ? `Job site\n${project.address}` : 'Job site')
        : await placeAt(here.lat, here.lon) ?? `${here.lat.toFixed(5)}, ${here.lon.toFixed(5)}`
      change({ location: said })
    } finally { setLocating(false) }
  }

  const askedWeather = useRef(false)
  useEffect(() => {
    if (!visit || askedWeather.current) return
    // A page with no weather looks it up; one whose weather has no temperature, while the weather
    // service still keeps that day (its last six), goes back for the temperature (12/18).
    const age = (Date.now() - new Date(`${page.visited_on}T${page.visited_at ?? '12:00:00'}`).getTime()) / 86_400_000
    if (page.weather && (hasTemperature(page.weather) || age > 6.4)) return
    askedWeather.current = true
    void lookUpWeather()
  }, [visit, page.weather, page.visited_on, page.visited_at, lookUpWeather])

  // What the corner menu can add to this page. Set after every render, so the menu always
  // calls the page as it is now; cleared when the page is put away.
  const root = useRef<HTMLElement | null>(null)
  useEffect(() => {
    adds.current = {
      arrange: () => setWork({ ...layout, blocks: shown }),
      addable: () => canChoose ? [...BUILT_IN[kind].filter((k) => k !== 'head' && !showing(k)), ...ADDED] : [],
      add: (k) => { const id = putOn(k); setTab(id) },
      note: !showing('notes') && !canChoose ? undefined : () => {
        if (!showing('notes')) { setTab(putOn('notes')) } else toTab('notes')
        // On a phone the notes are shown first (a tab); then the cursor goes in.
        requestAnimationFrame(() => { const el = root.current?.querySelector<HTMLInputElement>('.nbd-type input'); el?.scrollIntoView({ block: 'center' }); el?.focus() })
      },
      sketch: () => { if (!showing('sketch') && canChoose) putOn('sketch'); void draw() },
      photo: visit ? () => { if (!showing('photos') && canChoose) putOn('photos'); takePhoto(camera.current, (f) => void taken(f)) } : undefined,
      observation: visit ? () => { if (!showing('seen') && canChoose) putOn('seen'); setObserving('new') } : undefined,
      undo: () => void stepBack(),
      redo: () => void stepOn(),
      canUndo: () => canUndo(page.id),
      canRedo: () => canRedo(page.id),
    }
  })
  useEffect(() => () => { adds.current = {} }, [adds])

  async function draw() {
    try {
      let p = pad
      if (!p) {
        p = await newPad(project.id, visit ? 'field_report' : 'meeting_notes', { noted_on: page.visited_on, title: page.title })
        setPadRow(p)
        change({ pad_id: p.id })
      }
      setDrawing(true)
    } catch (e) { onTrouble(message(e)) }
  }

  // Photographs dragged in from the computer's files (Jacob, 12/17: "drag a photo from Windows
  // Explorer"). Only images are taken; the zone lights while files are over it.
  const [dropping, setDropping] = useState(0)
  const hasFiles = (e: React.DragEvent) => [...(e.dataTransfer?.types ?? [])].includes('Files')
  const dropIn = {
    onDragEnter: (e: React.DragEvent) => { if (hasFiles(e)) { e.preventDefault(); setDropping((n) => n + 1) } },
    onDragOver: (e: React.DragEvent) => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy' } },
    onDragLeave: (e: React.DragEvent) => { if (hasFiles(e)) setDropping((n) => Math.max(0, n - 1)) },
    onDrop: (e: React.DragEvent) => {
      if (!hasFiles(e)) return
      e.preventDefault(); setDropping(0)
      const dt = new DataTransfer()
      for (const f of Array.from(e.dataTransfer.files)) if (f.type.startsWith('image/') || /\.(jpe?g|png|heic|heif|webp|gif)$/i.test(f.name)) dt.items.add(f)
      if (dt.files.length) void taken(dt.files)
      else onTrouble('Only photographs can be dropped here.')
    },
  }
  // A file let go anywhere else on the page isn't opened by the browser in the app's place.
  useEffect(() => {
    const stop = (e: DragEvent) => { if ([...(e.dataTransfer?.types ?? [])].includes('Files')) e.preventDefault() }
    window.addEventListener('dragover', stop); window.addEventListener('drop', stop)
    return () => { window.removeEventListener('dragover', stop); window.removeEventListener('drop', stop) }
  }, [])

  async function taken(files: FileList | null) {
    const redo = retaking.current; retaking.current = null
    const list = Array.from(files ?? [])
    if (list.length) toTab('photos')
    if (camera.current) camera.current.value = ''
    if (library.current) library.current.value = ''
    if (!list.length) return
    setWorking(true)
    const since = watchMovedOn()
    const kept: string[] = []
    for (const file of list) {
      try { kept.push(await keepPhoto(project, file, page.title || 'Site visit', page.photos.length + kept.length + 1)) }
      catch (e) { onTrouble(message(e)) }
    }
    setWorking(false)
    if (!kept.length) return
    if (redo && page.photos.includes(redo.path)) {
      // A retake (12/3): the new photo takes the old one's place, caption and cover.
      const [first, ...more] = kept
      const labels = { ...(page.photo_labels ?? {}) }; delete labels[redo.path]; if (redo.caption) labels[first] = redo.caption
      change({ photos: [...page.photos.map((x) => (x === redo.path ? first : x)), ...more], photo_labels: labels, ...(cover === redo.path ? { cover_photo: first } : {}) })
    } else change({ photos: [...page.photos, ...kept] })
    // The photo tools open as soon as a photograph is taken or brought in (Jacob, 12/1), on the
    // first of them, asking what it shows; ‹ › go through the rest — unless this person has
    // turned that off for field notes (Settings → Photos, 12/3).
    since.stop()
    if (photoOpens('field') && !since.moved()) setViewing({ path: kept[0], fresh: true })
  }

  const label = (path: string) => page.photo_labels?.[path] ?? ''
  const setLabel = (path: string, text: string) => {
    const next = { ...(page.photo_labels ?? {}) }
    if (text.trim()) next[path] = text.trim(); else delete next[path]
    change({ photo_labels: next })
  }

  // On the page itself: what was seen while this page was the one being written, and then —
  // under a line — what was seen before it and is still open.
  const began = startOf(page)
  // Which page an observation is on is the same question the Observations book's Field Notes tab asks (src/lib/obsPages.ts).
  // Made on this page, or put on it afterwards (from the observation, or Add existing here).
  // Held steady between renders: the report builds its pictures from this list.
  const own = useMemo(() => (visit ? observations.filter((o) => onPage(o, page.id, pages, canLinkPages())).sort((a, b) => madeAt(a) - madeAt(b)) : []), [visit, observations, page.id, pages])
  const [picking, setPicking] = useState(false)
  /** The notes out to an AI and its suggestions back (AiCheck). */
  const [checking, setChecking] = useState(false)
  /** Notes written on paper, scanned and read by an AI, brought in (ScanNotes, 12/2). */
  const [scanning, setScanning] = useState(false)
  const alsoOn = async (o: Observation, on: boolean) => {
    const was = observations.find((x) => x.id === o.id) ?? o
    const next = on ? [...new Set([...(was.also_on ?? []), page.id])] : (was.also_on ?? []).filter((x) => x !== page.id)
    onObserved(await editObservation(was, { also_on: next }))
  }
  const addHere = async (list: Observation[]) => {
    setPicking(false)
    for (const o of list) {
      try { await alsoOn(o, true) } catch (e) { onTrouble(message(e)) }
    }
    // Undo takes them off this page again (12/2).
    recordDo(page.id, 'Add existing observations', async () => { for (const o of list) await alsoOn(o, false) }, async () => { for (const o of list) await alsoOn(o, true) })
  }
  const takeOff = async (o: Observation) => {
    try { await alsoOn(o, false) } catch (e) { onTrouble(message(e)); return }
    recordDo(page.id, 'Take an observation off', () => alsoOn(o, true), () => alsoOn(o, false))
  }
  const before = visit ? observations.filter((o) => madeAt(o) < began && o.status !== 'closed' && !own.includes(o)).sort((a, b) => madeAt(b) - madeAt(a)) : []
  const cover = visit ? coverOf(page, photosOf(own)) : null

  if (spreading) {
    return <NoteSpread notes={notes} spots={spreadOf(page.widgets)} onClose={() => setSpreading(false)}
      onSave={({ notes: n, spots }) => {
        const patch: Partial<SiteVisit> = {}
        if (n !== undefined) { setNotes(n); patch.notes = n }
        if (spots && canHoldWidgets()) { const w = { ...widgetsNow.current, [SPREAD]: { spread: spots } }; widgetsNow.current = w; patch.widgets = w }
        if (Object.keys(patch).length) changeNow.current(patch)
      }} />
  }
  if (drawing && pad) {
    return <NotePad pad={pad} onChanged={setPadRow} onClose={() => setDrawing(false)} onTrouble={onTrouble} />
  }

  if (exporting) {
    // The added blocks follow the notes in the report, each a heading of its own — every one with
    // something in it on this page, whether or not it is in this person's layout.
    // Categories with nothing under them are left out of the report, and named above it (Jacob, 11/24).
    const { notes: printed, empty } = dropEmpty(notes)
    const added = widgetsForReport(shownBlocks({ ...layout, gone: [] }, page.widgets, screen, true), page.widgets, printed.match(/^\d+\.\s/gm)?.length ?? 0)
    // The page's observations print as ribbons under the notes, with their photos, status and
    // tags (Jacob, 12/1), not as lines in the notes.
    const day = usDateOf(new Date(`${page.visited_on}T12:00:00`))
    const who = page.names?.trim() ? page.names.trim() : null
    return (
      <article className="nb-paper nb-export">
        <div className="pad-head">
          <h2>{BOOK[kind].exportAs}</h2>
          <button onClick={() => setExporting(false)}>Back to the page</button>
        </div>
        <p className="muted small">On your firm’s template, filled in from the page. Change anything here; the page stays as it is.</p>
        {empty.length > 0 && <p className="notice nb-empty-warn">Left out — nothing under {empty.length === 1 ? 'this category' : 'these categories'}: {empty.join(', ')}.</p>}
        {visit && sketch === undefined ? <p className="muted">Getting the sketch ready…</p> : visit ? (
          <IssueForm key={page.id} kind="field_report" sheetKey={page.id}
            sheetStore={canHoldWidgets() ? { saved: sheetKept(page.widgets), save: (sh) => { setVisitWidget(page.id, PHOTO_SHEET, { sheet: sh }).catch(() => { /* kept on this device meanwhile */ }) } } : undefined}
            photos={[...page.photos.map((path) => ({ path, label: label(path), hidden: offReport.has(path) })), ...(sketch ? [{ path: sketch, label: 'Sketch', use: false }] : [])]}
            observations={own}
            others={observations.filter((o) => o.status !== 'closed')}
            prefill={{
            'fr.date': day,
            ...(page.visited_at ? { 'fr.time': clockTime(page.visited_at) } : {}),
            ...(page.weather ? { 'fr.weather': page.weather } : {}),
            ...(page.location ? { 'fr.location': page.location.replace(/, (?![A-Z]{2}\b)/g, '\n') } : {}),
            ...(who ? { 'fr.participants': who } : {}),
            'fr.observations': printed + added,
          }} />
        ) : (
          <IssueForm key={page.id} kind="meeting_notes" prefill={{
            'mn.date': day,
            ...(page.visited_at ? { 'mn.time': clockTime(page.visited_at) } : {}),
            ...(page.title ? { 'mn.title': page.title } : {}),
            ...(page.location ? { 'mn.location': page.location.replace(/, (?![A-Z]{2}\b)/g, '\n') } : {}),
            ...(who ? { 'mn.participants': who } : {}),
            'mn.notes': printed + added,
          }} />
        )}
      </article>
    )
  }

  const at = viewing ? page.photos.indexOf(viewing.path) : -1

  /** One block of the page, as it is drawn wherever the arrangement puts it. */
  const part = (b: Block): React.ReactNode => {
    switch (b.kind) {
      case 'head': return (
        <section className="nb-z nb-z-head">
          <h1>{longDay(page.visited_on)}</h1>
          <div className="nb-head-fields">
            <input type="date" value={page.visited_on} aria-label="Day"
              onChange={(e) => { if (e.target.value) change({ visited_on: e.target.value }) }} />
            <input type="time" value={(page.visited_at ?? '').slice(0, 5)} aria-label="Time"
              onChange={(e) => change({ visited_at: e.target.value ? `${e.target.value}:00` : null })} />
            {visit && (
              <input key={page.weather ?? ''} className="nb-weather" defaultValue={page.weather ?? ''} aria-label="Weather"
                placeholder={asking ? 'Looking up the weather…' : 'Weather'}
                onBlur={(e) => { if (e.target.value !== (page.weather ?? '')) change({ weather: e.target.value.trim() || null }) }} />
            )}
            {visit && <button className="link nb-weather-again" disabled={asking} onClick={() => void lookUpWeather(true)} title="Look the weather up from where you are">↻</button>}
          </div>
          {canHoldLocation() && (
            <div className="nb-head-fields nb-where">
              <input key={page.location ?? ''} className="nb-location" defaultValue={(page.location ?? '').replace(/\n/g, ', ')} aria-label="Location"
                placeholder={locating ? 'Finding where you are…' : 'Location'}
                onBlur={(e) => { const v = e.target.value.trim(); if (v !== (page.location ?? '').replace(/\n/g, ', ')) change({ location: v || null }) }} />
              <button className="link nb-weather-again" disabled={locating} onClick={() => void locate()} title="Use where you are" aria-label="Use where you are">⌖</button>
            </div>
          )}
          <input className="nb-title" defaultValue={page.title ?? ''} aria-label="What this page is about"
            placeholder={visit ? 'What the visit was for' : 'Which meeting'}
            onBlur={(e) => { if (e.target.value !== (page.title ?? '')) change({ title: e.target.value.trim() || null }) }} />
          {/* In archMGMT: the milestone or task the meeting is for. */}
          {!visit && <ArchLink pageId={page.id} />}
          <div className="nb-head-actions">
            <button className="primary-lite" data-help="nb-report" onClick={() => { if (notes !== (page.notes ?? '')) change({ notes }); setExporting(true) }}>{BOOK[kind].exportAs}</button>
            <button className="link danger-link" onClick={() => {
              onTear(page, own)
            }}>Tear out</button>
          </div>
        </section>
      )
      case 'names': return <Names projectId={project.id} names={page.names} earlier={earlier} onChange={(names) => change({ names })} onTrouble={onTrouble} />
      case 'notes': return (
        <section className="nb-z nb-z-notes">
          {/* Spread out and Check with AI are in the heading's own menu: right-click or hold "Notes" (Jacob, 11/24). */}
          <div className="nb-z-top"><h2 title="Right-click, or hold, for Spread out and Check with AI">Notes</h2></div>
          {/* Typed, then dragged where it belongs. The numbered outline is on the report's page. */}
          <NoteBoard notes={notes} onChange={(next) => { setNotes(next); change({ notes: next }) }} />
          {scanning && <ScanNotes notes={notes} names={page.names ?? ''} onClose={() => setScanning(false)}
            context={{
              kind, project: [project.number, project.name].filter(Boolean).join(' '), date: page.visited_on,
              people: (page.names ?? '').split(/\n|;|,(?![^(]*\))/).map((x) => x.replace(/\(.*?\)/g, '').trim()).filter(Boolean),
              headings: readOutline(notes).filter((l) => l.level === 0).map((l) => l.text),
            }}
            onApply={(next, names) => { setScanning(false); setNotes(next); change({ notes: next, ...(names != null ? { names } : {}) }) }} />}
          {checking && <AiCheck notes={notes} kind={kind} onClose={() => setChecking(false)}
            onApply={(next) => { setChecking(false); setNotes(next); change({ notes: next }) }} />}
        </section>
      )
      case 'sketch': return (
        <section className="nb-z nb-z-sketch">
          <div className="nb-z-top"><h2>Sketch</h2><button className="link" onClick={() => void draw()}>{marks.length ? 'Open' : 'Start'}</button></div>
          <button ref={frame} className="nb-pad" onClick={() => void draw()} aria-label="Open the sketch pad">
            <PadStill marks={marks} rule={pad?.rule ?? 'blank'} ink={pad?.rule_ink ?? 40} ratio={shape} contrast={!!pad?.contrast} />
            {!marks.length && <span className="nb-pad-empty">Tap to draw or write by hand</span>}
          </button>
        </section>
      )
      case 'photos': return !visit ? null : (
        <section className={`nb-z nb-z-photos${dropping ? ' nb-dropping' : ''}`} {...dropIn}>
          {dropping > 0 && <div className="nb-drop-say" aria-hidden="true">Drop photos to add them</div>}
          <div className="nb-z-top">
            <h2>Documentation photos{page.photos.length ? ` · ${page.photos.length}` : ''}</h2>
            <span className="nb-z-do">
              <button className="link" title="Photos stored for this project that nothing shows any more" onClick={() => setRecovering(true)}>Recover…</button>
              <button className="link" disabled={working} onClick={() => library.current?.click()}>Library</button>
              <button className="primary-lite" data-help="nb-photo" disabled={working} onClick={() => takePhoto(camera.current, (f) => void taken(f))}>{working ? 'Keeping…' : 'Take a photo'}</button>
            </span>
          </div>
          {shotMenu && (
            <InFrame>
              <div className="nbd-menu-back" onPointerDown={() => setShotMenu(null)} onContextMenu={(e) => { e.preventDefault(); setShotMenu(null) }}>
                <div className="padctx nbd-menu" role="menu" onPointerDown={(e) => e.stopPropagation()}
                  style={{ left: Math.min(shotMenu.x, window.innerWidth - 250), top: Math.min(shotMenu.y, window.innerHeight - 120) }}>
                  {offReport.has(shotMenu.path)
                    ? <button role="menuitem" onClick={() => { hideFromReport(shotMenu.path, false); setShotMenu(null) }}>Show in field report{shots.isPicked(shotMenu.path) && shots.picked.length > 1 ? ` (${shots.picked.length})` : ''}</button>
                    : <button role="menuitem" disabled={!canHoldWidgets()} title={canHoldWidgets() ? 'It stays on this page' : 'Needs the database update for added blocks'}
                        onClick={() => { hideFromReport(shotMenu.path, true); setShotMenu(null) }}>Hide from field report{shots.isPicked(shotMenu.path) && shots.picked.length > 1 ? ` (${shots.picked.length})` : ''}</button>}
                  <button role="menuitem" onClick={() => { setViewing({ path: shotMenu.path, fresh: false }); setShotMenu(null) }}>Open</button>
                  {sizeItems(() => setShotMenu(null))}
                </div>
              </div>
            </InFrame>
          )}
          {recovering && (
            <RecoverPhotos project={project} onClose={() => setRecovering(false)}
              onAdd={(paths) => { setRecovering(false); change({ photos: [...page.photos, ...paths.filter((x) => !page.photos.includes(x))] }) }} />
          )}
          {!page.photos.length ? <p className="nb-none">None yet — take one, or drag photos here from your computer.</p> : (
            <div className={`nb-gallery shots-${shotSize}${shots.drag ? ' dragging' : ''}`} ref={shots.host}
              onClick={(e) => { if (e.target === e.currentTarget && !shots.wasDrag()) shots.clear() }}
              onKeyDown={(e) => { if (e.key === 'Escape' && shots.picked.length) { e.stopPropagation(); shots.clear() } }}>
              {shots.picked.length > 1 && <span className="nb-shot-say">{shots.picked.length} chosen — drag one to move them together</span>}
              {page.photos.map((p) => (
                <button key={p} data-order={p} className={`nb-shot${cover === p ? ' cover' : ''}${shots.drag && (shots.drag.id === p || (shots.drag.count > 1 && shots.isPicked(p))) ? ' lifted' : ''}${offReport.has(p) ? ' off-report' : ''}${shots.isPicked(p) ? ' picked' : ''}`}
                  aria-pressed={shots.picked.length ? shots.isPicked(p) : undefined}
                  onClick={(e) => { if (shots.wasDrag() || shots.pick(e, p)) return; shots.clear(); setViewing({ path: p, fresh: false }) }}
                  onContextMenu={(e) => { e.preventDefault(); setShotMenu({ path: p, x: e.clientX, y: e.clientY }) }}
                  onPointerDown={(e) => shots.start(e, p)} onDragStart={(e) => e.preventDefault()}
                  aria-label={label(p) || 'Photograph'} title="Click to open · drag to move · Shift-click to choose several">
                  <Thumb project={project} path={p} />
                  {label(p) && <span className="nb-shot-label">{label(p)}</span>}
                  {offReport.has(p) && <span className="nb-shot-off">Not in field report</span>}
                </button>
              ))}
              {(() => { const b = shots.bar(); return b && <span className="nb-shot-bar" style={b} /> })()}
              {shots.drag?.img && <img className="psheet-ghost" src={shots.drag.img} alt="" style={{ left: shots.drag.x, top: shots.drag.y }} />}
              {shots.drag && shots.drag.count > 1 && <span className="nb-shot-count" style={{ left: shots.drag.x + 14, top: shots.drag.y - 10 }}>{shots.drag.count}</span>}
            </div>
          )}
        </section>
      )
      case 'seen': return !visit ? null : (
        <section className="nb-z nb-z-seen">
          <div className="nb-z-top">
            <h2>Observations{own.length ? ` · ${own.length}` : ''}</h2>
            <span className="nb-z-btns">
              {canLinkPages() && <button className="link" onClick={() => setPicking(true)}>Add existing</button>}
              <button className="primary-lite" data-help="nb-observation" onClick={() => setObserving('new')}>New observation</button>
            </span>
          </div>
          {!own.length && <p className="nb-none">None on this page yet.</p>}
          {(own.length > 0 || before.length > 0) && (
            <ul className="nb-seen">
              {own.map((o) => (
                <li key={o.id}>
                  <button className="obs-pill" style={{ ['--tc' as string]: glowOf(o.trade, o.title, types.find((t) => t.id === o.type_id)?.is_punch) }} onClick={() => setObserving(o)}>
                    {o.photos[0] && <span className="nb-seen-thumb"><Thumb project={project} path={o.photos[0]} /></span>}
                    <span className="nb-seen-text">
                      <span><span className="mono muted">{nameOf(o, types)}</span> {o.title}</span>
                      <span className="muted small">{[STATUS_LABELS[o.status], o.area, o.trade, o.also_on?.includes(page.id) && o.visit_id !== page.id ? 'added' : null].filter(Boolean).join(' · ')}</span>
                    </span>
                  </button>
                  {/* One put here afterwards can be taken off again; one made here stays with its page. */}
                  {o.also_on?.includes(page.id) && o.visit_id !== page.id && (
                    <button className="nb-seen-off" aria-label={`Take ${nameOf(o, types)} off this page`} title="Take off this page" onClick={() => void takeOff(o)}>×</button>
                  )}
                </li>
              ))}
              {/* What was seen before this page was started and is not yet closed: on the page
                  so it can be walked and followed up, under a line so it is not taken for new. */}
              {before.length > 0 && <li className="nb-seen-rule" role="separator">Previous observations · {before.length}</li>}
              {before.map((o) => (
                <li key={o.id} className="nb-seen-old">
                  <button className="obs-pill" style={{ ['--tc' as string]: glowOf(o.trade, o.title, types.find((t) => t.id === o.type_id)?.is_punch) }} onClick={() => setObserving(o)}>
                    {o.photos[0] && <span className="nb-seen-thumb"><Thumb project={project} path={o.photos[0]} /></span>}
                    <span className="nb-seen-text">
                      <span><span className="mono muted">{nameOf(o, types)}</span> {o.title}</span>
                      <span className="muted small">{[shortDay(o.observed_on), STATUS_LABELS[o.status], o.area, o.trade].filter(Boolean).join(' · ')}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )
      case 'text': return <TextBlock title={b.title || page.widgets?.[b.id]?.title || LABEL.text} widget={page.widgets?.[b.id]} onSave={(w) => setWidget(b.id, w)} />
      case 'check': return <CheckBlock title={b.title || page.widgets?.[b.id]?.title || LABEL.check} widget={page.widgets?.[b.id]} onSave={(w) => setWidget(b.id, w)} />
      case 'agenda': return <AgendaBlock title={b.title || page.widgets?.[b.id]?.title || LABEL.agenda} widget={page.widgets?.[b.id]} onSave={(w) => setWidget(b.id, w)}
        page={page} observations={observations} types={types} onObserved={onObserved} onTrouble={onTrouble} />
    }
  }

  return (
    <article ref={root} className={`nb-paper nb-page nb-laid nb-on-${screen} nb-turn-${turn}`}>
      {arranging ? (
        <ArrangeMenu kind={kind} screen={screen} layout={{ ...work, blocks: shown }}
          onChange={setWork}
          onClose={finishArranging}
          onDiscard={() => setWork(null)} />
      ) : bar}
      {arranging && <p className="nb-arr-say">{screen === 'phone'
        ? 'Arranging this book’s page for a phone: ↑ ↓ to reorder, × to take off this page.'
        : `Arranging this book’s page for a ${screen}: drag a block to move it, its corner to size it, × to take it off this page.`}</p>}
      <PageGrid key={rev} blocks={shown} screen={screen} arranging={arranging} render={part} onArrange={(next) => arrange(next)}
        tab={tab} onTab={setTab} onTitleMenu={(id, x, y) => { if (id !== 'head') openBlockMenu.current?.({ id, x, y }) }} />
      <BlockMenuHost opener={openBlockMenu} content={blockMenuOf} />
      {(() => { blockMenuOf.current = (blockMenu, close) => {
        const b = shown.find((x) => x.id === blockMenu.id)
        if (!b) return null
        const added = ADDED.includes(b.kind)
        const w = page.widgets?.[b.id]
        const name = b.title || w?.title || LABEL[b.kind]
        return (
          <InFrame>
            <div className="nbd-menu-back" onPointerDown={close} onContextMenu={(e) => { e.preventDefault(); close() }}>
              <div className="padctx nbd-menu" role="menu" onPointerDown={(e) => e.stopPropagation()}
                style={{ left: Math.min(blockMenu.x, window.innerWidth - 250), top: Math.min(blockMenu.y, window.innerHeight - 160) }}>
                <span className="nb-tear-say">{name}</span>
                {b.kind === 'notes' && <>
                  <button role="menuitem" onClick={() => { close(); setSpreading(true) }}>Spread out</button>
                  <button role="menuitem" disabled={!notes.trim()} onClick={() => { close(); setChecking(true) }}>Check with AI</button>
                  <button role="menuitem" onClick={() => { close(); setScanning(true) }}>Notes from a scan…</button>
                </>}
                {b.kind === 'photos' && sizeItems(close)}
                <button role="menuitem" disabled={!canChoose} onClick={() => { close(); hideBlock(b.id) }}
                  title={canChoose ? 'What is in it stays with the page and in its report' : 'Needs the database update for added blocks'}>Hide on this page</button>
                {added && <button role="menuitem" className="danger" disabled={!canChoose} onClick={() => {
                  close()
                  if (holds(w) && !window.confirm(`Remove “${name}” and what is written in it from this page?`)) return
                  hideBlock(b.id, true)
                }}>Remove from this page</button>}
              </div>
            </div>
          </InFrame>
        )
      }; return null })()}
      {/* Kept outside the photographs' block, so the corner menu's Photo works with that block hidden. */}
      <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void taken(e.target.files)} />
      <input ref={library} type="file" accept="image/*" multiple hidden onChange={(e) => void taken(e.target.files)} />
      {viewing && at >= 0 && (
        <PhotoViewer project={project} paths={page.photos} path={viewing.path} fresh={viewing.fresh} day={page.visited_on}
          label={label} onLabel={setLabel} onGo={(p) => setViewing({ path: p, fresh: false })} onClose={() => setViewing(null)}
          onRemove={(p) => {
            const next = { ...(page.photo_labels ?? {}) }; delete next[p]
            change({ photos: page.photos.filter((x) => x !== p), photo_labels: next })
          }}
          onRetake={(p, caption) => { retaking.current = { path: p, caption }; setViewing(null); takePhoto(camera.current, (f) => void taken(f)) }}
          onReplace={(p, next, caption) => {
            const labels = { ...(page.photo_labels ?? {}) }; delete labels[p]; if (caption) labels[next] = caption
            change({ photos: page.photos.map((x) => (x === p ? next : x)), photo_labels: labels, ...(cover === p ? { cover_photo: next } : {}) })
          }}
          cover={{ on: cover === viewing.path, set: () => change({ cover_photo: viewing.path }) }} />
      )}

      {picking && (
        <ObsPicker title="Add existing observations to this page" all={observations} types={types}
          skip={(o) => own.includes(o)} onAdd={(list) => void addHere(list)} onClose={() => setPicking(false)} />
      )}
      {observing && (
        // A click outside does not close it (Jacob, 12/2: "I accidentally clicked outside the window
        // and lost everything – that can't happen"); Cancel and Keep it are the ways out.
        <div className="nb-light nb-sheet" role="dialog" aria-label="Observation">
          <div className="nb-sheet-in" onClick={(e) => e.stopPropagation()}>
            <ObservationForm project={project} types={types} known={observations} day={page.visited_on} visitId={page.id}
              fromPage={observing === 'new' ? {
                photos: page.photos.map((path) => ({ path, label: label(path), inked: !!photoPads[path] })),
                tile: (path) => <span className="nb-light-pic"><Thumb project={project} path={path} />{photoPads[path] && <PhotoInk pad={photoPads[path]} />}</span>,
                offPage: (paths) => {
                  const labels = { ...(page.photo_labels ?? {}) }
                  for (const x of paths) delete labels[x]
                  change({ photos: page.photos.filter((x) => !paths.includes(x)), photo_labels: labels, ...(page.cover_photo && paths.includes(page.cover_photo) ? { cover_photo: null } : {}) })
                },
              } : undefined}
              existing={observing === 'new' ? undefined : observing}
              onSaved={(o, another) => { onObserved(o); if (!another) setObserving(null) }}
              onDeleted={() => setObserving(null)}
              onCancel={() => setObserving(null)} onTrouble={onTrouble} />
          </div>
        </div>
      )}
    </article>
  )
}

/** A duplicated page's text boxes and checklists: the words carried, every tick taken off. */
function freshWidgets(w: Widgets | undefined): Widgets {
  const out: Widgets = {}
  for (const [id, v] of Object.entries(w ?? {})) {
    if (id === PHOTO_SHEET) continue  // the day's photo table stays with its own report
    out[id] = 'items' in v ? { ...v, items: v.items.map((i) => ({ ...i, done: false })) }
      : 'agenda' in v ? { ...v, agenda: { ...v.agenda, old: v.agenda.old.map((i) => ({ ...i, done: false })), fresh: v.agenda.fresh.map((i) => ({ ...i, done: false })) } }
      : v
  }
  return out
}

// ---------- Typing as it comes ----------

/** When a page was started, as a moment: its day and its time, or the start of its day. */
function startOf(v: SiteVisit): number {
  const t = Date.parse(`${v.visited_on}T${v.visited_at ?? '00:00:00'}`)
  return Number.isNaN(t) ? 0 : t
}

// ---------- Who was there ----------

/**
 * The attendees on a page, edited where they are (Jacob, 12/2: no separate window). Clicking a
 * name opens its line in place — name, company, phone, email — and clicking away keeps it.
 * "Add name" puts an empty line at the end to type into; typing a name offers people already
 * known (this project's list, earlier pages, other projects, and whoever is signed in), and
 * choosing one fills the rest. What is kept goes on the project's list too, so later pages
 * offer it. Earlier pages keep what they recorded.
 */
type Draft = { key: string; line: string | null; name: string; company: string; phone: string; email: string }
function Names({ projectId, names, earlier, onChange, onTrouble }: {
  projectId: string
  names: string | null
  /** Attendee lines written on this book's other pages. */
  earlier: string[]
  onChange: (names: string | null) => void
  onTrouble: (m: string) => void
}) {
  const [people, setPeople] = useState<Person[]>([])
  const [elsewhere, setElsewhere] = useState<Person[]>([])
  const [team, setTeam] = useState<Person[]>([])
  const { session } = useAuth()
  const { firm } = useFirm()
  const myName = ((session?.user.user_metadata?.full_name as string | undefined) ?? '').trim() || (session?.user.email ?? '').split('@')[0]
  const me: Person | null = myName ? { id: 'me', project_id: projectId, name: myName, company: firm?.name ?? null, phone: firm?.phone ?? null, email: session?.user.email ?? null } as Person : null
  const [draft, setDraft] = useState<Draft | null>(null)
  useEffect(() => {
    listPeople(projectId).then(setPeople).catch(() => setPeople([]))
    listPeopleElsewhere(projectId).then(setElsewhere).catch(() => setElsewhere([]))
    // In archMGMT the project's Team is offered too.
    archTeam(projectId, firm?.name ?? null).then(setTeam).catch(() => setTeam([]))
  }, [projectId, firm?.name])

  const lines = linesOf(names)
  const here = new Set(lines.map((l) => nameIn(l).toLowerCase()))
  const write = (next: string[]) => onChange(next.length ? next.join('\n') : null)
  const fromLine = (l: string) => { const [name, company = '', email = ''] = l.split('|').map((x) => x.trim()); return { name, company, email } }
  const known = (name: string) => people.find((p) => p.name.toLowerCase() === name.trim().toLowerCase()) ?? null

  const open = (line: string) => {
    if (draft) void keep(draft)
    const l = fromLine(line), p = known(l.name)
    setDraft({ key: line, line, name: p?.name ?? l.name, company: p?.company ?? l.company, phone: p?.phone ?? '', email: p?.email ?? l.email })
  }
  const addNew = () => {
    if (draft) void keep(draft)
    setDraft({ key: `new-${Date.now()}`, line: null, name: '', company: '', phone: '', email: '' })
  }

  /** Keep a line as typed: on this page, and on the project's list. An empty new line just goes. */
  async function keep(d: Draft) {
    setDraft((x) => (x?.key === d.key ? null : x))
    const name = d.name.trim()
    if (!name) { if (d.line) write(lines.filter((l) => l !== d.line)); return }
    const details = { name, company: d.company.trim(), phone: d.phone.trim(), email: d.email.trim() }
    const line = asLine({ name, company: details.company || null, email: details.email || null })
    const before = d.line ? fromLine(d.line) : null
    const p = known(before?.name ?? name) ?? known(name)
    const same = p && p.name === name && (p.company ?? '') === details.company && (p.phone ?? '') === details.phone && (p.email ?? '') === details.email
    if (d.line) write(lines.map((l) => (l === d.line ? line : l)))
    else if (!here.has(name.toLowerCase())) write([...lines, line])
    if (same) return
    try {
      const kept = p ? await setPerson(p.id, details) : await addPerson(projectId, details)
      if (kept) setPeople((all) => [...all.filter((x) => x.id !== kept.id), kept].sort((a, b) => a.name.localeCompare(b.name)))
    } catch (e) { onTrouble(message(e)) }
  }

  // Offered while a name is typed: everyone known, not already on this page.
  const typing = draft?.name.trim().toLowerCase() ?? ''
  const pool: Person[] = []
  const seen = new Set<string>()
  const offer = (p: Person) => { const k = p.name.toLowerCase(); if (!seen.has(k) && (!here.has(k) || k === nameIn(draft?.line ?? '').toLowerCase())) { seen.add(k); pool.push(p) } }
  if (me) offer(me)
  people.forEach(offer)
  team.forEach(offer)
  earlier.forEach((l) => { const x = fromLine(l); offer({ id: `e-${x.name}`, project_id: projectId, name: x.name, company: x.company || null, phone: null, email: x.email || null } as Person) })
  elsewhere.forEach(offer)
  const matches = typing.length >= 1 && draft
    ? pool.filter((p) => {
      if (p.name.toLowerCase() === typing) return false
      const words = p.name.toLowerCase().split(/\s+/)
      return typing.split(/\s+/).every((t) => words.some((w) => w.startsWith(t)))
    }).slice(0, 5)
    : []
  // In archMGMT, before anything is typed: the project's Team, a tap each.
  const fromTeam = EMBED && draft && !draft.line && !typing ? team.filter((p) => !here.has(p.name.toLowerCase())).slice(0, 10) : []

  const editor = (d: Draft) => {
    const set = (k: 'name' | 'company' | 'phone' | 'email') => (e: React.ChangeEvent<HTMLInputElement>) => setDraft({ ...d, [k]: e.target.value })
    const keys = (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') { e.preventDefault(); void keep(d) }
      else if (e.key === 'Escape') { e.preventDefault(); setDraft(null) }
    }
    return (
      <li key={d.key} className="nb-name-edit"
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) void keep(d) }}>
        <div className="nb-name-fields">
          <input autoFocus value={d.name} onChange={set('name')} onKeyDown={keys} placeholder="Name" aria-label="Name" autoComplete="off" />
          <input value={d.company} onChange={set('company')} onKeyDown={keys} placeholder="Company" aria-label="Company" autoComplete="off" />
          <PhoneInput value={d.phone} onChange={set('phone')} onKeyDown={keys} placeholder="Phone" aria-label="Phone" autoComplete="off" />
          <input value={d.email} onChange={set('email')} onKeyDown={keys} placeholder="Email" aria-label="Email" inputMode="email" autoComplete="off" />
        </div>
        {matches.length + fromTeam.length > 0 && (
          <div className="nb-name-match">
            {[...matches, ...fromTeam].map((p) => (
              <button key={p.id} type="button" className="chip"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void keep({ ...d, name: p.name, company: p.company ?? '', phone: p.phone ?? '', email: p.email ?? '' })}>
                {p.name}{p.id === 'me' ? ' (you)' : ''}{p.company ? ` · ${p.company}` : ''}
              </button>
            ))}
          </div>
        )}
      </li>
    )
  }

  return (
    <section className="nb-z nb-z-names">
      <div className="nb-z-top">
        <h2>Attendees{lines.length ? ` · ${lines.length}` : ''}</h2>
        <button className="primary-lite" data-help="nb-add-name" onClick={addNew}>Add name</button>
      </div>
      {!lines.length && !draft ? <p className="nb-none">Nobody yet.</p> : (
        <ul className={`nb-names${draft ? ' editing' : ''}`}>
          {lines.map((l) => {
            if (draft?.line === l) return editor(draft)
            const { name, company } = fromLine(l)
            return (
              <li key={l}>
                <button type="button" className="nb-name-text" title="Click to edit" onClick={() => open(l)}>
                  <strong>{name}</strong>{company ? <span className="muted"> · {company}</span> : null}
                </button>
                <button className="link" aria-label={`Take ${name} off this page`} onClick={() => write(lines.filter((x) => x !== l))}>×</button>
              </li>
            )
          })}
          {draft && !draft.line && editor(draft)}
        </ul>
      )}
    </section>
  )
}
