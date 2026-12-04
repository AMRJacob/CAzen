import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { EMBED } from '../lib/embed'
import { Navigate, NavLink, useNavigate, useParams } from 'react-router-dom'
import { PageTitle } from '../components/PageTitle'
import { TagMark } from '../components/TagMark'
import { glowOf, markOf } from '../lib/tags'
import { NotePad, PadPages, PadStill } from '../components/NotePad'
import IssueForm from './IssueForm'
import { FORM_LABELS, usDate as usDateOf } from '../lib/templates/fields'
import { usDate } from '../lib/dates'
import { listRegister, type RegisterRow } from '../lib/issued'
import { listMarks, listPads, newPad, removePad, setPad, type NotePad as Pad, type PadKind, type PadMark } from '../lib/pads'
import {
  editObservation, listObservations, listTypes, nameOf, punchList,
  STATUS_LABELS, watchObservations, canLinkPages, punchByType, REMOVED_EVENT, canHoldPunch,
  type Observation, type ObservationStatus, type ObservationType,
} from '../lib/observations'
import { ObservationForm } from '../components/ObservationForm'
import { Notebook } from '../components/Notebook'
import { PunchBook } from '../components/PunchBook'
import { listVisits, shortDay, type SiteVisit, type VisitKind } from '../lib/visits'
import { onPage, pageOf, startOf } from '../lib/obsPages'
import { ObsPicker } from '../components/ObsPlaces'
import { Photos } from '../components/Photos'
import type { Project } from '../lib/types'
import { openFile } from '../lib/files'
import { useProject } from '../lib/project'
import { message } from '../lib/errors'
import { buildingKey, buildingsOf, byBuilding, inBuilding, type BuildingFilter } from '../lib/buildings'
import { BuildingGlyph } from '../components/BuildingGlyph'
import { ObsDelete } from '../components/ObsDelete'
import { filterPunch, NO_FILTER, tagsOf } from '../lib/punch'
import { usePref } from '../lib/prefs'

/** Observations listed under a heading per building — kept on this device. */
const GROUP_BY_BUILDING = 'cazen.pref.obsGroupByBuilding'
import type { FormKind } from '../lib/templates/types'

/**
 * Field notes: what was seen and what was said.
 *
 * A field report and a set of meeting notes record the job as it stood on a day. Neither
 * changes the contract, so neither belongs in the change register — they were only written
 * from there because that is where the templates lived. Observations are the same kind of
 * thing at a smaller scale: one item seen on one visit, which may end up in a report, on a
 * punch list, or in neither.
 */

type Area = 'reports' | 'meetings' | 'observations' | 'punch'

const KIND: Record<'reports' | 'meetings', FormKind> = {
  reports: 'field_report',
  meetings: 'meeting_notes',
}

const HEADING: Record<Area, { title: string; lead: string }> = {
  reports: {
    title: 'Field reports',
    lead: 'What the site looked like on the day — written on your firm’s template, numbered and kept with the project.',
  },
  meetings: {
    title: 'Meeting notes',
    lead: 'What was said and who owes what, kept with the project rather than in somebody’s inbox.',
  },
  punch: {
    title: 'Punch List',
    lead: 'Dated punch lists, item by item.',
  },
  observations: {
    title: 'Observations',
    lead: 'One thing seen on one visit — the raw material a field report or a punch list is made of.',
  },
}

export default function FieldNotes() {
  const { area } = useParams<{ area: Area }>()
  // The books themselves are the menu now; with none named, the field notes are the one opened.
  if (!area) return <Navigate to="/field-notes/reports" replace />
  if (area === 'observations') return <Observations />
  if (area === 'punch') return <Punch />
  return <Book area={area === 'meetings' ? 'meetings' : 'reports'} />
}

/** The third book: punch lists (src/components/PunchBook.tsx). */
function Punch() {
  const { current } = useProject()
  if (!current) return <p className="muted page-wait">Choose a project first.</p>
  return <PunchBook key={current.id} project={current} />
}

/**
 * A book, open. On a database that hasn't the pages table yet (migration 0033) there is no book
 * to open, and the list of reports that was here before is shown in its place.
 */
function Book({ area }: { area: 'reports' | 'meetings' }) {
  const { current, loading } = useProject()
  const kind: VisitKind = area === 'meetings' ? 'meeting' : 'visit'
  const [pages, setPages] = useState<SiteVisit[] | null | false>(null)
  const projectId = current?.id
  useEffect(() => {
    if (!projectId) { setPages(false); return }
    setPages(null)
    listVisits(projectId, kind).then(setPages).catch(() => setPages(false))
  }, [projectId, kind])

  if (pages === null) return <p className="muted page-wait">Opening the book…</p>
  // Framed in archMGMT there is only the book: while the project is being found, wait; if this
  // person is not on it, say so.
  if (EMBED && !current) return <p className="muted page-wait">{loading ? 'Opening the book…' : 'You are not on this project yet. Someone on it can add you from its Overview, under People.'}</p>
  if (!pages || !current) return <Reports area={area} />
  return <Notebook key={`${current.id}-${kind}`} project={current} kind={kind} pages={pages} onPages={setPages} />
}

/**
 * The three parts of field notes, side by side. A desk has them in the sidebar; a phone has no
 * sidebar, and without this two of the three could not be reached from one at all.
 */
function AreaSwitch({ here }: { here: Area }) {
  const parts: [Area, string][] = [['observations', 'Observations'], ['punch', 'Punch lists'], ['reports', 'Field reports'], ['meetings', 'Meeting notes']]
  return (
    <nav className="area-switch" aria-label="Field notes">
      {parts.map(([to, label]) => (
        <NavLink key={to} to={`/field-notes/${to}`} className={to === here ? 'on' : ''}>{label}</NavLink>
      ))}
    </nav>
  )
}

// ---------- Field reports and meeting notes ----------

function Reports({ area }: { area: 'reports' | 'meetings' }) {
  const kind = KIND[area]
  const { current } = useProject()
  const [writing, setWriting] = useState(false)
  /** The pad this document is being written from, kept open beside the form. */
  const [from, setFrom] = useState<Pad | null>(null)
  const [rows, setRows] = useState<RegisterRow[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const projectId = current?.id
  const load = useCallback(() => {
    if (!projectId) return
    setRows(null)
    listRegister(projectId, [kind]).then(setRows).catch((e) => setError(message(e)))
  }, [projectId, kind])
  useEffect(() => { load() }, [load])

  // Leaving the form behind is the same gesture whichever kind it was.
  useEffect(() => { setWriting(false) }, [kind])

  const listed = useMemo(
    () => [...(rows ?? [])].sort((a, b) => b.issued_at.localeCompare(a.issued_at)),
    [rows])

  if (writing) {
    return (
      <section>
        <div className="page-head">
          <div>
            <PageTitle>New {FORM_LABELS[kind]}</PageTitle>
            <p className="lead">On your firm’s template. It fills itself in, numbers itself and is kept with the project.</p>
          </div>
          <button onClick={() => { setWriting(false); setFrom(null); load() }}>Back to the list</button>
        </div>
        {/* The pad it is being written from, kept open beside the form: typing it up means
            reading what was written in the room, and closing the pad to type is the one thing
            that makes people not bother. */}
        {from && (
          <div className="card">
            <div className="pad-head">
              <h3>{from.title || (kind === 'meeting_notes' ? 'Meeting notes' : 'Site visit')}</h3>
              <span className="muted small">{usDate(from.noted_on)}</span>
              <button className="link" onClick={() => setFrom(null)}>Put it away</button>
            </div>
            <PadPages pad={from} onTrouble={setError} />
          </div>
        )}
        <IssueForm key={kind} kind={kind} />
      </section>
    )
  }

  return (
    <section>
      <AreaSwitch here={area} />
      <div className="page-head">
        <div>
          <PageTitle>{HEADING[area].title}</PageTitle>
          <p className="lead">
            {current ? <>{current.number} {current.name} · </> : null}
            {HEADING[area].lead}
          </p>
        </div>
        <button className="primary" onClick={() => setWriting(true)}>
          New {FORM_LABELS[kind].toLowerCase()}
        </button>
      </div>

      {error && <div className="notice error">{error}</div>}

      <Pads kind={kind === 'meeting_notes' ? 'meeting_notes' : 'field_report'}
        projectId={projectId} onTrouble={setError}
        onWriteUp={(pad) => { setFrom(pad); setWriting(true) }} />

      <h2 className="field-notes-written">Written up</h2>
      {!rows ? <p className="muted">Loading…</p>
        : !listed.length ? <div className="card muted">Nothing written yet.</div> : (
          <table className="register">
            <thead>
              <tr><th>Number</th><th className="col-title">Subject</th><th className="col-date">Issued</th></tr>
            </thead>
            <tbody>
              {listed.map((r) => (
                <tr key={r.id} className={r.file_path ? 'opens' : undefined}
                  onClick={() => {
                    if (!r.file_path || !current) return
                    openFile(current, r.file_path).catch((err) => setError(message(err)))
                  }}>
                  <td className="mono">{r.number ?? '—'}</td>
                  <td className="col-title">{r.title ?? r.values?.[`${r.kind.split('_')[0]}.title`] ?? ''}</td>
                  <td className="col-date">{usDateOf(new Date(r.issued_at))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </section>
  )
}

// ---------- Pads ----------

/**
 * The pads for this kind of note.
 *
 * Opening one gives it the whole page, because handwriting wants room. Closing it comes back
 * here. A pad is not a draft of the document — it goes on existing after the document is
 * written, and the two are linked rather than merged.
 */
function Pads({ kind, projectId, onTrouble, onWriteUp, attached }: {
  /** Pads that belong to a visit and are reached from it. With this given, the card shows only
      the loose ones, and nothing at all when there are none. */
  attached?: Set<string>
  kind: PadKind
  projectId: string | undefined
  onTrouble: (m: string) => void
  /** Open the document form with this pad beside it. */
  onWriteUp?: (pad: Pad) => void
}) {
  const [pads, setPads] = useState<Pad[] | null>(null)
  const [open, setOpen] = useState<Pad | null>(null)
  /** The pad just closed, marked in the list for a moment so it is obvious where it went. */
  const [justClosed, setJustClosed] = useState<string | null>(null)

  const load = useCallback(() => {
    if (!projectId) return
    listPads(projectId, kind).then(setPads).catch((e) => onTrouble(message(e)))
  }, [projectId, kind, onTrouble])
  useEffect(() => { load() }, [load])

  async function start() {
    if (!projectId) return
    try {
      const made = await newPad(projectId, kind, {})
      setPads((all) => [made, ...(all ?? [])])
      setOpen(made)
    } catch (e) { onTrouble(message(e)) }
  }

  async function discard(pad: Pad) {
    try {
      await removePad(pad.id)
      setPads((all) => (all ?? []).filter((p) => p.id !== pad.id))
    } catch (e) { onTrouble(message(e)) }
  }

  if (open) {
    return (
      <NotePad pad={open}
        onChanged={(p) => {
          setOpen(p)
          setPads((all) => (all ?? []).map((x) => (x.id === p.id ? p : x)))
        }}
        onClose={() => { setJustClosed(open.id); setOpen(null); load() }}
        onTrouble={onTrouble} />
    )
  }

  const loose = attached ? (pads ?? []).filter((p) => !attached.has(p.id)) : pads
  if (attached && (!pads || !loose?.length)) return null

  return (
    <div className="card">
      <div className="pad-head">
        <h3>{attached ? 'Pads not part of a visit' : 'Handwritten'}</h3>
        {!attached && <button className="primary-lite" onClick={() => void start()} disabled={!projectId}>New pad</button>}
      </div>
      <p className="muted small">
        Write by hand in the room, and type it up afterwards from what you wrote. Pads live here —
        this is where one you have closed will be waiting. More than one person can write on the
        same pad at once.
      </p>
      {!pads ? <p className="muted small">Loading…</p>
        : !pads.length ? <p className="muted small">No pads yet.</p> : (
          <div className="pad-grid">
            {(loose ?? pads).map((p) => (
              <PadCard key={p.id} pad={p} kind={kind} fresh={justClosed === p.id}
                onOpen={() => setOpen(p)}
                onWriteUp={onWriteUp ? () => onWriteUp(p) : undefined}
                onDiscard={() => void discard(p)}
                onRename={(title) => {
                  setPads((all) => (all ?? []).map((x) => (x.id === p.id ? { ...x, title } : x)))
                  setPad(p.id, { title: title || null }).catch((err) => onTrouble(message(err)))
                }} />
            ))}
          </div>
        )}
    </div>
  )
}

/**
 * One pad in the list, showing the first page of what is actually on it.
 *
 * Pads look alike in a list of titles and dates, and most of them never get titled. A glance
 * at your own handwriting is how you find the one you mean — and seeing it here is also the
 * answer to where a pad goes when you close it.
 */
function PadCard({ pad, kind, fresh, onOpen, onWriteUp, onDiscard, onRename }: {
  pad: Pad
  kind: PadKind
  fresh: boolean
  onOpen: () => void
  onWriteUp?: () => void
  onDiscard: () => void
  onRename: (title: string) => void
}) {
  const [marks, setMarks] = useState<PadMark[] | null>(null)

  useEffect(() => {
    let gone = false
    listMarks(pad.id)
      .then((m) => { if (!gone) setMarks(m.filter((x) => x.page === 1)) })
      .catch(() => { if (!gone) setMarks([]) })
    return () => { gone = true }
  }, [pad.id, pad.pages])

  return (
    <div className={`pad-card-item${fresh ? ' fresh' : ''}`}>
      <button className="pad-thumb" onClick={onOpen} aria-label={`Open ${pad.title || untitled(kind)}`}>
        <PadStill marks={marks ?? []} rule={pad.rule} ink={pad.rule_ink ?? 40} />
        {marks && !marks.length && <span className="pad-thumb-empty muted small">Nothing written yet</span>}
      </button>
      <input className="pad-card-title" defaultValue={pad.title ?? ''} placeholder={untitled(kind)}
        aria-label="What these notes are about"
        onBlur={(e) => { if (e.target.value !== (pad.title ?? '')) onRename(e.target.value) }} />
      <div className="pad-card-foot">
        <span className="muted small nowrap">{usDate(pad.noted_on)}</span>
        <span className="muted small nowrap">{pad.pages} {pad.pages === 1 ? 'page' : 'pages'}</span>
      </div>
      <div className="pad-card-actions">
        {onWriteUp && <button className="link" onClick={onWriteUp}>Type it up</button>}
        <button className="link danger-link" onClick={onDiscard}>Delete</button>
      </div>
    </div>
  )
}

const untitled = (kind: PadKind) => (kind === 'meeting_notes' ? 'Meeting notes' : 'Site visit')

// ---------- Observations ----------

function Observations() {
  const { current } = useProject()
  const [types, setTypes] = useState<ObservationType[]>([])
  const [all, setAll] = useState<Observation[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [writing, setWriting] = useState(false)
  const [editing, setEditing] = useState<Observation | null>(null)
  /**
   * All; General — made in this book (or on a sheet), not on a notebook page; Field Notes — one
   * field-notes page's, chosen from a list; Punch list. (Jacob, 11/23: in place of Everything /
   * One visit / Punch list.)
   */
  const [view, setView] = useState<'all' | 'general' | 'page' | 'punch'>('all')
  const navigate = useNavigate()
  const [pages, setPages] = useState<SiteVisit[]>([])
  const [punches, setPunches] = useState<SiteVisit[]>([])
  // Tags chosen to narrow the list: only observations carrying every one.
  const [withTags, setWithTags] = useState<string[]>([])
  const [pageId, setPageId] = useState<string | null>(null)
  const [picking, setPicking] = useState<'punch' | 'page' | null>(null)

  const projectId = current?.id
  const load = useCallback(() => {
    if (!projectId) return
    listObservations(projectId).then(setAll).catch((e) => setError(message(e)))
  }, [projectId])
  useEffect(() => { load() }, [load])
  useEffect(() => { listTypes().then(setTypes).catch(() => setTypes([])) }, [])
  useEffect(() => {
    if (!projectId) return
    if (canHoldPunch()) listVisits(projectId, 'punch').then(setPunches).catch(() => setPunches([]))
    listVisits(projectId, 'visit').then((p) => {
      const newest = [...p].sort((x, y) => startOf(y) - startOf(x))
      setPages(newest); setPageId((id) => id ?? newest[0]?.id ?? null)
    }).catch(() => setPages([]))
  }, [projectId])

  // Two people walking the same building, neither writing down what the other already has.
  useEffect(() => {
    if (!projectId) return
    try {
      return watchObservations(projectId, {
        added: (o) => setAll((list) => ((list ?? []).some((x) => x.id === o.id) ? list : [o, ...(list ?? [])])),
        changed: (o) => setAll((list) => (list ?? []).map((x) => (x.id === o.id ? { ...x, ...o } : x))),
        removed: (id) => setAll((list) => (list ?? []).filter((x) => x.id !== id)),
      })
    } catch { return }
  }, [projectId])

  // Deleted here, from the form, from a notebook page or on another screen: gone from this list.
  useEffect(() => {
    const gone = (e: Event) => { const id = (e as CustomEvent<string>).detail; setAll((list) => (list ?? []).filter((x) => x.id !== id)) }
    window.addEventListener(REMOVED_EVENT, gone)
    return () => window.removeEventListener(REMOVED_EVENT, gone)
  }, [])
  // Right-click (or press and hold) on a row: Open, Take off, Delete (Jacob, 11/30).
  const [menu, setMenu] = useState<{ o: Observation; x: number; y: number; takeOff?: () => void; at: number } | null>(null)
  const [deleting, setDeleting] = useState<Observation | null>(null)

  const shown = useMemo(() => {
    const list = all ?? []
    const linked = canLinkPages()
    if (view === 'general') return list.filter((o) => pageOf(o, pages, linked) === null)
    if (view === 'page') return pageId ? list.filter((o) => onPage(o, pageId, pages, linked)) : []
    if (view === 'punch') {
      // On any punch list in the book, or on the punch list from before punch lists were a book.
      const ids = new Set(punches.map((p) => p.id))
      const onBook = list.filter((o) => (o.visit_id && ids.has(o.visit_id)) || (o.also_on ?? []).some((x) => ids.has(x)))
      const earlier = punchList(list, types)
      return [...onBook, ...earlier.filter((o) => !onBook.includes(o))]
    }
    return list
  }, [all, view, pages, pageId, types, punches])
  const page = pages.find((p) => p.id === pageId) ?? null

  // Buildings (Jacob, 11/30): the list narrowed to one, under a heading per building, or both.
  const buildings = useMemo(() => buildingsOf(all ?? []), [all])
  // Chosen per project: another project's list starts at all of them.
  const [chosen, setChosen] = useState<{ projectId?: string; f: BuildingFilter }>({ f: { kind: 'all' } })
  const setInB = (f: BuildingFilter) => setChosen({ projectId, f })
  // A building no longer named by anything (renamed or cleared) stops narrowing the list.
  const filter = useMemo<BuildingFilter>(() => {
    const f = chosen.projectId === projectId ? chosen.f : { kind: 'all' as const }
    return f.kind === 'one' && !buildings.some((b) => buildingKey(b) === f.key) ? { kind: 'all' } : f
  }, [chosen, projectId, buildings])
  const [grouped, setGrouped] = usePref<boolean>(GROUP_BY_BUILDING, false)
  const projectTags = useMemo(() => tagsOf(all ?? []), [all])
  const listed = useMemo(() => filterPunch(inBuilding(shown, filter), { ...NO_FILTER, tags: withTags }), [shown, filter, withTags])
  const groups = useMemo(() => (grouped && buildings.length ? byBuilding(listed) : [{ name: undefined as string | null | undefined, items: listed }]), [grouped, buildings.length, listed])

  if (current && (writing || editing)) {
    return (
      <section>
        {error && <div className="notice error">{error}</div>}
        <ObservationForm project={current} types={types} existing={editing ?? undefined} known={all}
          onSaved={(o, another) => {
            if (another) { setAll((list) => [o, ...(list ?? []).filter((x) => x.id !== o.id)]); return }
            setWriting(false); setEditing(null); load()
          }}
          onCancel={() => { setWriting(false); setEditing(null); load() }}
          onDeleted={() => { setWriting(false); setEditing(null) }}
          onTrouble={setError} />
      </section>
    )
  }

  return (
    <section>
      <AreaSwitch here="observations" />
      <div className="page-head">
        <div>
          <PageTitle>{HEADING.observations.title}</PageTitle>
          <p className="lead">
            {current ? <>{current.number} {current.name} · </> : null}
            {HEADING.observations.lead}
          </p>
        </div>
        <button className="primary" data-help="obs-new" disabled={!current} onClick={() => setWriting(true)}>New observation</button>
      </div>

      {error && <div className="notice error">{error}</div>}

      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={view === 'all'} className={view === 'all' ? 'on' : ''}
          onClick={() => setView('all')}>All</button>
        <button role="tab" aria-selected={view === 'general'} className={view === 'general' ? 'on' : ''}
          onClick={() => setView('general')}>General</button>
        <button role="tab" aria-selected={view === 'page'} className={view === 'page' ? 'on' : ''}
          onClick={() => setView('page')}>Field Notes</button>
        <button role="tab" aria-selected={view === 'punch'} className={view === 'punch' ? 'on' : ''}
          onClick={() => setView('punch')}>Punch list</button>
      </div>

      {view === 'general' && (
        <p className="muted small">Made here, or on a drawing — not on a field-notes page.</p>
      )}
      {view === 'page' && (
        !pages.length ? <p className="muted small">No field-notes pages yet.</p> : (
          <div className="set-actions">
            <label className="inline-field">Page
              <select value={pageId ?? ''} onChange={(e) => setPageId(e.target.value)}>
                {pages.map((p) => <option key={p.id} value={p.id}>{shortDay(p.visited_on)}{p.title ? ` · ${p.title}` : ''}</option>)}
              </select>
            </label>
            <span className="muted small">{shown.length} {shown.length === 1 ? 'observation' : 'observations'} made on this page.</span>
            {page && <button className="primary-lite" onClick={() => navigate(`/field-notes/reports?page=${page.id}`)}>Open the page</button>}
          </div>
        )
      )}
      {view === 'punch' && (
        <p className="muted small">
          Everything on the punch lists in the Punch list book{punches.length ? ` (${punches.length})` : ''}, and anything put on the punch list before
          it was a book. Nothing is copied here; closing one closes it everywhere.
          {canHoldPunch() && <> <button className="link" onClick={() => navigate('/field-notes/punch')}>Open the Punch list book</button></>}
          {canLinkPages() && <> <button className="link" onClick={() => setPicking('punch')}>Add existing</button></>}
        </p>
      )}
      {view === 'page' && page && canLinkPages() && (
        <p className="small"><button className="link" onClick={() => setPicking('page')}>Add existing to this page</button></p>
      )}
      {picking && (
        <ObsPicker title={picking === 'punch' ? 'Add existing observations to the punch list' : 'Add existing observations to this page'}
          all={all ?? []} types={types} skip={(o) => shown.includes(o)}
          onClose={() => setPicking(null)}
          onAdd={async (list) => {
            const where = picking; setPicking(null)
            for (const o of list) {
              try {
                const next = await editObservation(o, where === 'punch' ? { on_punch: true } : { also_on: [...(o.also_on ?? []), pageId!] })
                setAll((xs) => (xs ?? []).map((x) => (x.id === o.id ? next : x)))
              } catch (e) { setError(message(e)) }
            }
          }} />
      )}

      {projectTags.length > 0 && (
        <div className="obs-building-bar obs-tag-bar" role="group" aria-label="Tags">
          {projectTags.map((t) => {
            const on = withTags.some((x) => x.toLowerCase() === t.toLowerCase())
            return (
              <button key={t} type="button" className={`chip${on ? ' on' : ''}`} aria-pressed={on}
                onClick={() => setWithTags((ts) => (on ? ts.filter((x) => x.toLowerCase() !== t.toLowerCase()) : [...ts, t]))}>
                # {t} <span className="muted">{filterPunch(shown, { ...NO_FILTER, tags: [t] }).length}</span>
              </button>
            )
          })}
          {withTags.length > 0 && <button type="button" className="link small" onClick={() => setWithTags([])}>Any tag</button>}
        </div>
      )}
      {buildings.length > 0 && (
        <div className="obs-building-bar" role="group" aria-label="Building">
          <button type="button" className={`chip${filter.kind === 'all' ? ' on' : ''}`} onClick={() => setInB({ kind: 'all' })}>
            All buildings <span className="muted">{shown.length}</span>
          </button>
          {buildings.map((b) => {
            const key = buildingKey(b)
            const n = inBuilding(shown, { kind: 'one', key }).length
            return (
              <button key={key} type="button" className={`chip${filter.kind === 'one' && filter.key === key ? ' on' : ''}`}
                onClick={() => setInB({ kind: 'one', key })}>
                <BuildingGlyph />{b} <span className="muted">{n}</span>
              </button>
            )
          })}
          {shown.some((o) => !buildingKey(o.area)) && (
            <button type="button" className={`chip${filter.kind === 'none' ? ' on' : ''}`} onClick={() => setInB({ kind: 'none' })}>
              No building <span className="muted">{inBuilding(shown, { kind: 'none' }).length}</span>
            </button>
          )}
          <label className="small obs-group-toggle">
            <input type="checkbox" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} /> Group by building
          </label>
        </div>
      )}

      {!all ? <p className="muted">Loading…</p>
        : !listed.length ? <div className="card muted">{shown.length ? 'Nothing in this building here.' : 'Nothing here yet.'}</div> : groups.map((g) => (
          <div key={g.name ?? (g.name === null ? '—none' : '—all')}>
          {g.name !== undefined && (
            <h3 className="obs-building-head">
              {g.name ? <><BuildingGlyph />{g.name}</> : 'No building'} <span className="muted small">{g.items.length}</span>
            </h3>
          )}
          <div className="obs-list">
            {g.items.map((o) => (
              <ObservationRow key={o.id} o={o} types={types} project={current} hideBuilding={!!g.name || filter.kind === 'one'}
                onOpen={() => setEditing(o)}
                onMenu={(x, y, takeOff) => setMenu({ o, x, y, takeOff, at: Date.now() })}
                // Put on the punch list or on this page by hand: it can be taken off again here.
                takeOff={view === 'punch' && o.on_punch && !punchByType(o, types)
                  ? async () => { const next = await editObservation(o, { on_punch: false }); setAll((xs) => (xs ?? []).map((x) => (x.id === o.id ? next : x))) }
                  : view === 'page' && pageId && o.also_on?.includes(pageId) && o.visit_id !== pageId
                    ? async () => { const next = await editObservation(o, { also_on: (o.also_on ?? []).filter((x) => x !== pageId) }); setAll((xs) => (xs ?? []).map((x) => (x.id === o.id ? next : x))) }
                    : undefined}
                onStatus={async (status) => {
                  try {
                    const next = await editObservation(o, { status })
                    setAll((list) => (list ?? []).map((x) => (x.id === o.id ? next : x)))
                  } catch (e) { setError(message(e)) }
                }} />
            ))}
          </div>
          </div>
        ))}

      {menu && (
        // The finger that held the row lifts onto this shade: that lift is not a tap away.
        <div className="pick-menu-shade" onClick={() => { if (Date.now() - menu.at > 450) setMenu(null) }} onContextMenu={(e) => { e.preventDefault(); setMenu(null) }}>
          <div className="pick-menu obs-menu" role="menu" onClick={(e) => e.stopPropagation()}
            style={{ left: Math.max(8, Math.min(menu.x, window.innerWidth - 230)), top: Math.max(8, Math.min(menu.y, window.innerHeight - (menu.takeOff ? 160 : 115))) }}>
            <div className="obs-menu-name">{nameOf(menu.o, types)} · {menu.o.title}</div>
            <button role="menuitem" onClick={() => { setEditing(menu.o); setMenu(null) }}>Open</button>
            {menu.takeOff && <button role="menuitem" onClick={() => { menu.takeOff!(); setMenu(null) }}>Take off this list</button>}
            <button role="menuitem" className="obs-menu-delete" onClick={() => { setDeleting(menu.o); setMenu(null) }}>Delete…</button>
          </div>
        </div>
      )}
      {deleting && (
        <ObsDelete o={deleting} name={nameOf(deleting, types)} onClose={() => setDeleting(null)}
          onGone={() => setDeleting(null)} />
      )}
    </section>
  )
}

function ObservationRow({ o, types, project, onOpen, onStatus, takeOff, hideBuilding, onMenu }: {
  o: Observation
  /** Right-click, or a finger held still on it: the row's menu, at that point. */
  onMenu: (x: number, y: number, takeOff?: () => void) => void
  /** Under its building's heading, or narrowed to it: the building would only repeat it. */
  hideBuilding?: boolean
  types: ObservationType[]
  project: Project | null
  onOpen: () => void
  onStatus: (s: ObservationStatus) => void
  takeOff?: () => void
}) {
  const type = types.find((t) => t.id === o.type_id)
  // A finger held still for half a second opens the menu; moving first is a scroll. The tap that
  // ends a hold does not also open the observation.
  const hold = useRef<{ t: number; x: number; y: number } | null>(null)
  const held = useRef(false)
  const stopHold = () => { if (hold.current) { window.clearTimeout(hold.current.t); hold.current = null } }
  useEffect(() => stopHold, [])
  return (
    <div className={`obs-row obs-pillrow obs-${o.status}`} style={{ ['--tc' as string]: glowOf(o.trade, o.title, type?.is_punch) }}
      onContextMenu={(e) => {
        const el = e.target as HTMLElement
        if (el.closest('select, input, textarea')) return
        e.preventDefault(); stopHold(); onMenu(e.clientX, e.clientY, takeOff)
      }}
      onPointerDown={(e) => {
        held.current = false
        if (e.pointerType !== 'touch' || (e.target as HTMLElement).closest('select, input, textarea')) return
        const { clientX: x, clientY: y } = e
        stopHold()
        hold.current = { x, y, t: window.setTimeout(() => { hold.current = null; held.current = true; try { navigator.vibrate?.(12) } catch { /* not offered */ } onMenu(x, y, takeOff) }, 500) }
      }}
      onPointerMove={(e) => { if (hold.current && Math.hypot(e.clientX - hold.current.x, e.clientY - hold.current.y) > 8) stopHold() }}
      onPointerUp={stopHold} onPointerCancel={stopHold}
      onClickCapture={(e) => { if (held.current) { held.current = false; e.preventDefault(); e.stopPropagation() } }}>
      <div className="obs-row-main">
        {/* The tag as it is on the drawing — in the list, and so in the punch list. */}
        {markOf(o.trade, o.title) && <span className="obs-row-mark" title={o.trade ?? undefined}><TagMark mark={markOf(o.trade, o.title)!} size={22} /></span>}
        <span className="mono obs-no">{nameOf(o, types)}</span>
        {o.room && <span className="obs-row-room">{o.room}</span>}
        <button className="link obs-title" onClick={onOpen}>{o.title}</button>
        {(o.tags ?? []).map((t) => <span key={t} className="tag">{t}</span>)}
        {o.sheet_id && <span className="tag">on a sheet</span>}
        {takeOff && <button className="link small" onClick={takeOff} title="Added by hand — take it off this list">Take off</button>}
      </div>
      <div className="obs-row-side">
        {o.area && !hideBuilding && <span className="muted small obs-row-building"><BuildingGlyph size={12} />{o.area}</span>}
        {o.trade && <span className="muted small">{o.trade}</span>}
        <span className="muted small nowrap">{usDate(o.observed_on)}</span>
        <select value={o.status} aria-label={`Status of ${o.title}`}
          onChange={(e) => onStatus(e.target.value as ObservationStatus)}>
          {(Object.keys(STATUS_LABELS) as ObservationStatus[]).map((s) => (
            <option key={s} value={s}>{STATUS_LABELS[s]}</option>
          ))}
        </select>
      </div>
      {o.photos.length > 0 && project && (
        <Photos project={project} paths={o.photos} about={o.title} editable={false} labels={o.photo_labels} day={o.observed_on}
          onChange={() => {}} onTrouble={() => {}} />
      )}
      {o.detail && <p className="muted small obs-detail">{o.detail}</p>}
    </div>
  )
}
