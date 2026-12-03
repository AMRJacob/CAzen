import { byDivision, divisionHeading } from '../lib/tradeDivisions'
import type { PhotoPlace } from '../lib/photoOpen'
import { usePhoneActions, type PhoneAction } from '../lib/phoneActions'
import { ObsFor } from './ObsPlaces'
import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { SheetSpot } from './SheetSpot'
import { byTrade, listCustomTags, markOf, markOfTag, type Mark, type Tag } from '../lib/tags'
import { TagMark } from './TagMark'
import { useFirm } from '../lib/firm'
import { listPeople } from '../lib/people'
import { buildingsOf, settle } from '../lib/buildings'
import { roomsOf, settleTag, tagsOf, titleSuggestions } from '../lib/punch'
import { BuildingGlyph } from './BuildingGlyph'

/**
 * Who it was talked over with, kept as the last line of the detail — "Discussed with: …" — so
 * it travels with the observation into a report without the observation needing another field.
 */
const WITH = /\n?^Discussed with:\s*(.*)$/im
const splitDetail = (d: string | null | undefined) => {
  const m = (d ?? '').match(WITH)
  return { detail: (d ?? '').replace(WITH, '').trimEnd(), discussed: m?.[1]?.trim() ?? '' }
}
const joinDetail = (detail: string, discussed: string) =>
  [detail.trim(), discussed.trim() ? `Discussed with: ${discussed.trim()}` : ''].filter(Boolean).join('\n') || null
import { Photos } from './Photos'
import { PagePhotoPicker, type PagePhoto } from './PagePhotoPicker'
import { today } from '../lib/dates'
import { message } from '../lib/errors'
import {
  buildObservation, saveObservation, STATUS_LABELS,
  type Observation, type ObservationStatus, type ObservationType, type Region,
  canLinkPages, canHoldPunch, listObservations, nameOf, saveChanges, dropTag,
} from '../lib/observations'
import { ObsDelete } from './ObsDelete'
import { FieldPhotoPicker } from './FieldPhotoPicker'
import { RecoverPhotos } from './RecoverPhotos'
import type { ProjectStore } from '../lib/files'
import { readPref, writePref } from '../lib/prefs'

/** The building last chosen on a project on this device, and the day: a walk is usually one
 *  building at a time, so a new observation that day starts in it. Kept per project. */
const LAST_BUILDING = (projectId: string) => `cazen.pref.lastBuilding.${projectId}`


/**
 * Writing an observation down.
 *
 * Kept short on purpose: standing in a building holding a phone, the only fields anybody
 * fills in are what it is and what kind of thing it is. Everything else is there when it
 * matters and out of the way when it doesn't.
 */
export function ObservationForm({ project, types, existing, pin, day, visitId, fromPage, known, onSaved, onCancel, onTrouble, onMark, onDeleted, initial, label, buildings: withBuildings = true, photoPlace = 'field' }: {
  /** Opened from a punch list or elsewhere: which photo-window setting applies (12/3). */
  photoPlace?: PhotoPlace
  /** What the window is headed with in place of the observation's own number (an item's number on a punch list). */
  label?: string
  /** Whether a building is offered — off from a punch list not kept by building (Jacob, 12/1). One already set still shows. */
  buildings?: boolean
  /** A new one's room and what was seen, as already typed (the punch list's quick add). */
  initial?: { room?: string; title?: string }
  /** It was deleted from here. Without it, the form simply closes as on Cancel. */
  onDeleted?: (o: Observation) => void
  /** Told the mark the observation would wear, as the kind of tag is chosen — so a tag being
   *  placed on a sheet behind the form can wear it too. */
  onMark?: (m: Mark | null) => void
  /** The day it was seen, when it is being added to a visit that has one. */
  day?: string
  project: ProjectStore
  /** The notebook page it is being made on, when it is made on one. */
  visitId?: string
  /** Made on a notebook page: its documentation photographs to choose from (PagePhotoPicker), and taking some off the page. */
  fromPage?: { photos: PagePhoto[]; tile: (path: string) => React.ReactNode; offPage: (paths: string[]) => void }
  types: ObservationType[]
  existing?: Observation
  /** Where on a sheet it was raised, when it was raised from one. */
  pin?: { sheetId: string; revisionId: string; region: { x: number; y: number } } | null
  /** What is already on the project: the buildings it names are offered. Read here when not given. */
  known?: Observation[] | null
  /** `another` is true when the form has stayed open for the next one. */
  onSaved: (o: Observation, another?: boolean) => void
  onCancel: () => void
  onTrouble: (m: string) => void
}) {
  // Types are gone from the form (Jacob, 11/30): tags do their filtering, and the For row says
  // which punch lists and field reports it is on. An existing observation keeps its type
  // unless its old punch-list chip is taken off below.
  const [typeId, setTypeId] = useState<string | null>(existing?.type_id ?? null)
  const [room, setRoom] = useState(existing?.room ?? initial?.room ?? '')
  // Tags are only what is typed for this project. The old types (Non-conforming…) are not
  // offered or carried over as tags (Jacob, 12/1): where an observation is put — a field report,
  // a punch list — says what it is.
  const [tags, setTags] = useState<string[]>(existing?.tags ?? [])
  const [suggesting, setSuggesting] = useState(false)
  const [pick, setPick] = useState(-1)
  const [title, setTitle] = useState(existing?.title ?? initial?.title ?? '')
  const [detail, setDetail] = useState(() => splitDetail(existing?.detail).detail)
  const [discussed, setDiscussed] = useState(() => splitDetail(existing?.detail).discussed)
  const [people, setPeople] = useState<string[]>([])
  useEffect(() => { listPeople(project.id).then((p) => setPeople(p.map((x) => x.name))).catch(() => setPeople([])) }, [project.id])
  // The building is the `area` column (src/lib/buildings.ts). A new one starts in the building
  // last chosen on this project today, on this device.
  const [area, setArea] = useState(() => {
    if (existing) return existing.area ?? ''
    if (!withBuildings) return ''
    const last = readPref<{ day: string; name: string } | null>(LAST_BUILDING(project.id), null)
    return last && last.day === today() ? last.name : ''
  })
  const [read, setRead] = useState<Observation[]>([])
  useEffect(() => {
    if (known) return
    listObservations(project.id).then(setRead).catch(() => setRead([]))
  }, [known, project.id])
  const buildings = useMemo(() => buildingsOf(known ?? read), [known, read])
  const projectTags = useMemo(() => tagsOf(known ?? read), [known, read])
  // The project's tags, then this one's own new ones.
  // Tags taken off the list here (Jacob, 12/1) stay hidden while the window is open.
  const [dropped, setDropped] = useState<string[]>([])
  const [dropping, setDropping] = useState<{ tag: string; n: number } | null>(null)
  const offeredTags = useMemo(() => {
    const out: string[] = []
    for (const t of [...projectTags.filter((x) => !dropped.includes(x.toLowerCase())), ...tags]) if (!out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t)
    return out
  }, [projectTags, tags, dropped])
  const rooms = useMemo(() => roomsOf(known ?? read), [known, read])
  const offered = useMemo(() => titleSuggestions(title, known ?? read), [title, known, read])
  const [newTag, setNewTag] = useState('')
  // What is typed in the search at the top of the trade and tag panels (Jacob, 12/1).
  const [tradeQ, setTradeQ] = useState('')
  // Every word typed is somewhere in it, in any order and however it is spaced: "door clo" finds
  // "Closer adjust · Doors / Hardware", "bldg   10" finds "Bldg 10".
  const has = (text: string, q: string) => { const t = text.toLowerCase(); return q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => t.includes(w)) }
  const flipTag = (t: string) => setTags((ts) => (ts.some((x) => x.toLowerCase() === t.toLowerCase()) ? ts.filter((x) => x.toLowerCase() !== t.toLowerCase()) : [...ts, t]))
  const addTag = (typed: string) => { const t = settleTag(typed, offeredTags); if (t && !tags.some((x) => x.toLowerCase() === t.toLowerCase())) setTags((ts) => [...ts, t]); setNewTag('') }
  const [placing, setPlacing] = useState(false)
  const chooseBuilding = (name: string | null) => {
    const b = name ? settle(name, buildings) ?? '' : ''
    setArea(b); setNewTag('')
    if (!existing) writePref(LAST_BUILDING(project.id), b ? { day: today(), name: b } : null)
  }
  const [trade, setTrade] = useState(existing?.trade ?? '')
  const [status, setStatus] = useState<ObservationStatus>(existing?.status ?? 'open')
  const [observedOn, setObservedOn] = useState(existing?.observed_on ?? day ?? today())
  const [dueOn, setDueOn] = useState(existing?.due_on ?? '')
  const [photos, setPhotos] = useState<string[]>(existing?.photos ?? [])
  // What each photograph shows (12/1), as on a field-notes page.
  const [photoLabels, setPhotoLabels] = useState<Record<string, string>>(existing?.photo_labels ?? {})
  const addLabels = (got: Record<string, string>) => setPhotoLabels((l) => ({ ...l, ...Object.fromEntries(Object.entries(got).filter(([, t]) => t.trim())) }))
  const [fromPagePicking, setFromPagePicking] = useState(false)
  // Anything typed or added that has not been kept yet; leaving then asks first (12/2).
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)
  const unkept = existing
    ? !(same(title, existing.title) && same(detail, splitDetail(existing.detail).detail) && same(photos, existing.photos) && same(tags, existing.tags ?? [])
      && same(trade, existing.trade ?? '') && same(room, existing.room ?? '') && same(status, existing.status) && same(dueOn, existing.due_on ?? '')
      && same(photoLabels, existing.photo_labels ?? {}))
    : !!(title.trim() && title.trim() !== (initial?.title ?? '').trim()) || !!detail.trim() || photos.length > 0 || tags.length > 0 || !!trade
  const leave = () => {
    if (unkept && !window.confirm(existing ? 'Leave without keeping your changes to this observation?' : 'Leave without keeping this observation? What you have typed and added will be lost.')) return
    onCancel()
  }
  const [recovering, setRecovering] = useState(false)
  const [fieldPicking, setFieldPicking] = useState(false)
  // Where on the drawings it is: given by the sheet it was raised from, already on the
  // observation, or chosen here with "Tag to drawing".
  // It can be in several places — more than one spot on a sheet, or on several sheets. The
  // first is the observation's own; the rest ride along with it (`Region.more`).
  type Place = { sheetId: string; revisionId: string; region: { x: number; y: number }; number?: string; thumb?: string }
  const [spots, setSpots] = useState<Place[]>(() => {
    const first: Place | null = pin ?? (existing?.sheet_id && existing.region
      ? { sheetId: existing.sheet_id, revisionId: existing.revision_id ?? '', region: { x: existing.region.x, y: existing.region.y } } : null)
    const more: Place[] = (existing?.region?.more ?? []).map((m) => ({ sheetId: m.sheet_id, revisionId: m.revision_id ?? '', region: { x: m.x, y: m.y }, number: m.number }))
    return first ? [first, ...more] : more
  })
  const spot = spots[0] ?? null
  /** The places as they are stored: the first as the observation's own, the others inside it. */
  const regionNow = (): Region | null => (spot ? {
    ...spot.region,
    ...(spots.length > 1 ? { more: spots.slice(1).map((p) => ({ sheet_id: p.sheetId, revision_id: p.revisionId || null, ...(p.number ? { number: p.number } : {}), x: p.region.x, y: p.region.y })) } : {}),
  } : null)
  /** Which place the drawing is open on: one being moved, or a new one (`spots.length`). */
  const [spotting, setSpotting] = useState<number | null>(null)
  const [tagging, setTagging] = useState(false)
  const [tagTrade, setTagTrade] = useState<string | null>(null)
  const { firm } = useFirm()
  const [custom, setCustom] = useState<Tag[]>([])
  useEffect(() => { if (firm) listCustomTags(firm.id).then(setCustom).catch(() => setCustom([])) }, [firm])
  const groups = useMemo(() => byTrade(custom), [custom])
  const mark = markOf(trade, title, custom)
  const markKey = mark ? `${mark.shape}|${mark.colour}|${mark.text}|${mark.glyph ? 'g' : ''}` : ''
  useEffect(() => { onMark?.(mark) }, [markKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [kept, setKept] = useState(0)
  const titleBox = useRef<HTMLInputElement | null>(null)
  const listId = useId()
  // The other places it is listed (src/components/ObsPlaces.tsx), kept with everything else on Save.
  const [places, setPlaces] = useState({ alsoOn: existing?.also_on ?? [], onPunch: existing?.on_punch ?? false })

  async function save(another = false) {
    if (!title.trim() || busy) return
    setBusy(true)
    try {
      const patch = {
        type_id: typeId, title: title.trim(), detail: joinDetail(detail, discussed),
        area: settle(area, buildings), trade: trade.trim() || null,
        room: room.trim() || null, tags,
        status, observed_on: observedOn, due_on: dueOn || null, photos,
        ...(Object.keys(photoLabels).length || Object.keys(existing?.photo_labels ?? {}).length
          ? { photo_labels: Object.fromEntries(Object.entries(photoLabels).filter(([p]) => photos.includes(p))) } : {}),
        sheet_id: spot?.sheetId ?? null, revision_id: spot?.revisionId || null, region: regionNow(),
        // Only to a database that keeps them (0049), or the edit would be refused whole.
        ...(canLinkPages() ? { also_on: places.alsoOn, on_punch: places.onPunch } : {}),
      }
      if (existing) {
        onSaved(await saveChanges(existing, patch))
      } else {
        const row = buildObservation({
          projectId: project.id,
          typeId,
          title: patch.title,
          detail: patch.detail,
          area: patch.area,
          trade: patch.trade,
          status,
          observedOn,
          dueOn: patch.due_on,
          photos,
          sheetId: spot?.sheetId ?? null,
          revisionId: spot?.revisionId || null,
          region: regionNow(),
          visitId,
          alsoOn: places.alsoOn,
          onPunch: places.onPunch,
          room: patch.room,
          tags,
          photoLabels: Object.fromEntries(Object.entries(photoLabels).filter(([p]) => photos.includes(p))),
        })
        await saveObservation(row)
        onSaved(row, another)
        if (another) {
          // The next one on a walk is usually the same kind of thing in the same room, so the
          // room, tags, building, trade and the day stay; what was seen starts empty.
          setTitle(''); setDetail(''); setPhotos([]); setPhotoLabels({}); setDueOn(''); setStatus('open')
          setKept((n) => n + 1)
          titleBox.current?.focus()
        }
      }
    } catch (e) { onTrouble(message(e)) } finally { setBusy(false) }
  }

  const placeTile = (p: { thumb?: string; number?: string }, n: number) => (
    <span key={n} className="obs-spot-wrap">
      <button type="button" className="photo obs-spot" onClick={() => setSpotting(n)} title="Move it">
        {p.thumb && <img src={p.thumb} alt="" />}
        {/* The tag as it will be on the drawing: its mark if a trade has been chosen, a plain pin if not. */}
        <span className="obs-spot-mark" aria-hidden="true">{mark ? <TagMark mark={mark} size={26} /> : <span className="obs-spot-pin" />}</span>
        <span className="obs-spot-no">{p.number ?? 'On a sheet'}</span>
      </button>
      {!(pin && n === 0) && <button type="button" className="obs-spot-off" aria-label={`Take the tag off ${p.number ?? 'the sheet'}`} title="Take off"
        onClick={() => setSpots((all) => all.filter((_, k) => k !== n))}>×</button>}
    </span>
  )
  const takeTitle = (t: string) => { setTitle(t); setSuggesting(false); setPick(-1); titleBox.current?.focus() }

  return (
    <div className="card obs-form">
      {/* Which one it is, and the way out of it, above the four parts. */}
      <div className="obs-form-top">
        <span className="obs-form-name">{existing ? label ?? nameOf(existing, types, custom) : 'New observation'}</span>
        {kept > 0 && <span className="muted small" role="status">{kept} kept</span>}
      </div>

      {/* The four parts that matter, as quadrants (Jacob, 11/30): what it is, the notes, the
          photographs, and where it is on the drawings. On a phone they stack in that order. */}
      <div className="obs-quads">
        <section className="obs-quad obs-quad-title" aria-label="What was seen">
          {canHoldPunch() && (
            <>
              <input className="obs-room" value={room} onChange={(e) => setRoom(e.target.value)}
                placeholder="Room / location" aria-label="Room or location" list={`${listId}-rooms`} autoCapitalize="words" />
              <datalist id={`${listId}-rooms`}>{rooms.map((r) => <option key={r} value={r} />)}</datalist>
            </>
          )}
          <div className="obs-title-wrap">
            <input ref={titleBox} className="obs-title-box" value={title} autoFocus enterKeyHint="done" autoCapitalize="sentences"
              aria-label="What was seen" placeholder="What was seen — sealant missing at the storefront head"
              aria-autocomplete="list" aria-expanded={suggesting && offered.length > 0}
              onChange={(e) => { setTitle(e.target.value); setSuggesting(true); setPick(-1) }}
              onFocus={() => setSuggesting(true)}
              onBlur={() => window.setTimeout(() => setSuggesting(false), 150)}
              onKeyDown={(e) => {
                const open = suggesting && offered.length > 0
                if (open && e.key === 'ArrowDown') { e.preventDefault(); setPick((n) => Math.min(offered.length - 1, n + 1)); return }
                if (open && e.key === 'ArrowUp') { e.preventDefault(); setPick((n) => Math.max(-1, n - 1)); return }
                if (open && e.key === 'Escape') { setSuggesting(false); return }
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault()
                  if (open && pick >= 0) { takeTitle(offered[pick]); return }
                  void save(!existing && !pin && kept > 0)
                }
              }} />
            {/* Titles typed before on this project that match (Jacob, 11/30). */}
            {suggesting && offered.length > 0 && (
              <ul className="obs-suggest" role="listbox" aria-label="Earlier titles">
                {offered.map((t, n) => (
                  <li key={t} role="option" aria-selected={n === pick}>
                    <button type="button" className={n === pick ? 'on' : ''} onPointerDown={(e) => e.preventDefault()} onClick={() => takeTitle(t)}>{t}</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {/* Under the title: the day, the trade, the building and the tags (Jacob, 11/30). */}
          <div className="obs-meta">
            <input type="date" className="obs-date" value={observedOn} onChange={(e) => setObservedOn(e.target.value)} aria-label="Date" />
            <button type="button" className={`chip obs-tag-open${trade ? ' set' : ''}`} onClick={() => { setTagging(!tagging); setPlacing(false); setTradeQ('') }}
              aria-expanded={tagging} style={mark ? { borderColor: mark.colour } : undefined}>
              {mark && <TagMark mark={mark} size={18} />}
              {trade || '+ Trade'}
            </button>
            {trade && (
              <button type="button" className="obs-tag-x obs-trade-x" aria-label={`Take off ${trade}`} title="No trade"
                onClick={() => { setTrade(''); setTagging(false) }}>×</button>
            )}
            {area && (
              <button type="button" className="chip obs-tag-open set obs-building-open" onClick={() => { setPlacing(!placing); setTagging(false) }}>
                <BuildingGlyph />{area}
              </button>
            )}
            {tags.map((t) => (
              <span key={t} className="chip obs-tag-chip">
                {t}<button type="button" className="obs-tag-x" aria-label={`Take off ${t}`} onClick={() => flipTag(t)}>×</button>
              </span>
            ))}
            <button type="button" className="chip obs-tag-open obs-tag-add" aria-expanded={placing}
              onClick={() => { setPlacing(!placing); setTagging(false); setNewTag('') }}>+ Tag</button>
            <select className="obs-status" value={status} onChange={(e) => setStatus(e.target.value as ObservationStatus)} aria-label="Status">
              {(Object.keys(STATUS_LABELS) as ObservationStatus[]).map((s) => (
                <option key={s} value={s}>{STATUS_LABELS[s]}</option>
              ))}
            </select>
          </div>
          {placing && (() => {
            const q = newTag.trim()
            const allBuildings = [...buildings, ...(area && !buildings.some((x) => x.toLowerCase() === area.toLowerCase()) ? [area] : [])]
            const shownBuildings = q ? allBuildings.filter((b) => has(b, q)) : allBuildings
            const shownTags = q ? offeredTags.filter((t) => has(t, q)) : offeredTags
            const norm = (x: string) => x.toLowerCase().replace(/\s+/g, ' ').trim()
            const exactTag = offeredTags.some((t) => norm(t) === norm(q))
            const exactBuilding = allBuildings.some((b) => norm(b) === norm(q))
            const isOn = (b: string) => (settle(area, buildings) ?? '').toLowerCase() === b.toLowerCase()
            return (
              <div className="obs-tags obs-buildings">
                {/* Search as it is typed; Enter takes the first tag found, or adds it as a new tag. */}
                <input className="obs-tag-search" type="search" value={newTag} autoFocus enterKeyHint="done" autoCapitalize="words"
                  placeholder={!canHoldPunch() ? 'Search or add a building' : withBuildings || area ? 'Search or add a tag or building' : 'Search or add a tag'} aria-label="Search tags"
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') { setPlacing(false); return }
                    if (e.key !== 'Enter' || e.nativeEvent.isComposing || !q) return
                    e.preventDefault()
                    if (canHoldPunch()) { if (shownTags[0] && !exactTag) flipTag(shownTags[0]); else addTag(q); setNewTag('') }
                    else if (shownBuildings[0]) chooseBuilding(shownBuildings[0]); else chooseBuilding(q)
                  }} />
                {(withBuildings || area) && (shownBuildings.length > 0 || !canHoldPunch()) && <div className="obs-tags-h">Building</div>}
                {(withBuildings || area) && <div className="obs-tag-trades">
                  {shownBuildings.map((b) => (
                    <button key={b} type="button" className={`chip${isOn(b) ? ' on' : ''}`} onClick={() => chooseBuilding(isOn(b) ? null : b)}>
                      <BuildingGlyph />{b}
                    </button>
                  ))}
                  {q && !exactBuilding && (
                    <button type="button" className="chip obs-tag-new" onClick={() => chooseBuilding(q)}>+ Building “{q}”</button>
                  )}
                </div>}
                {canHoldPunch() && (
                  <>
                    <div className="obs-tags-h">Tags</div>
                    <div className="obs-tag-trades">
                      {shownTags.map((t) => {
                        const n = (known ?? read).filter((o) => o.id !== existing?.id && (o.tags ?? []).some((x) => x.toLowerCase() === t.toLowerCase())).length
                        return (
                          <span key={t} className={`chip obs-tag-offer${tags.some((x) => x.toLowerCase() === t.toLowerCase()) ? ' on' : ''}`}>
                            <button type="button" className="obs-tag-pick" onClick={() => flipTag(t)}>{t}</button>
                            <button type="button" className="obs-tag-x" aria-label={`Remove the tag ${t}`} title="Remove this tag"
                              onClick={() => {
                                if (n) setDropping({ tag: t, n })
                                else { setTags((ts) => ts.filter((x) => x.toLowerCase() !== t.toLowerCase())); setDropped((d) => [...d, t.toLowerCase()]) }
                              }}>×</button>
                          </span>
                        )
                      })}
                      {dropping && (
                        <div className="obs-tag-drop" role="alertdialog" aria-label="Remove tag">
                          <span>Remove “{dropping.tag}”? It comes off {dropping.n} other observation{dropping.n === 1 ? '' : 's'} on this project.</span>
                          <button type="button" className="danger small" onClick={() => {
                            const { tag } = dropping
                            setDropping(null)
                            setTags((ts) => ts.filter((x) => x.toLowerCase() !== tag.toLowerCase()))
                            setDropped((d) => [...d, tag.toLowerCase()])
                            dropTag((known ?? read).filter((o) => o.id !== existing?.id), tag).catch((e) => onTrouble(message(e)))
                          }}>Remove</button>
                          <button type="button" className="small" onClick={() => setDropping(null)}>Cancel</button>
                        </div>
                      )}
                      {q && !exactTag && (
                        <button type="button" className="chip obs-tag-new" onClick={() => addTag(q)}>+ Tag “{q}”</button>
                      )}
                      {!q && !shownTags.length && <span className="muted small">No tags yet — type one above.</span>}
                    </div>
                  </>
                )}
                <button type="button" className="link small" onClick={() => setPlacing(false)}>Done</button>
              </div>
            )
          })()}
          {tagging && (() => {
            const q = tradeQ.trim()
            const pickIssue = (g: (typeof groups)[number], t: (typeof groups)[number]['tags'][number]) => {
              setTrade(g.trade)
              // The tag is what was seen until somebody says more; it never overwrites what was typed.
              if (!title.trim()) setTitle(t.label)
              else if (!title.toLowerCase().includes(t.label.toLowerCase())) setTitle(`${t.label} — ${title.trim()}`)
              setTagging(false)
              titleBox.current?.focus()
            }
            // Typed: every trade whose name has it, and every issue, of any trade, whose words have it.
            // A division's name finds its trades too ("openings" → doors, glazing…).
            const trades = q ? groups.filter((g) => has(`${g.trade} ${divisionHeading(g.trade)}`, q)) : groups
            const issues = q ? groups.flatMap((g) => g.tags.filter((t) => has(`${t.label} ${g.trade}`, q)).map((t) => ({ g, t }))) : []
            return (
              <div className="obs-tags">
                <input className="obs-tag-search" type="search" value={tradeQ} autoFocus enterKeyHint="done"
                  placeholder="Search trades — door, paint, roofing…" aria-label="Search trades"
                  onChange={(e) => setTradeQ(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') { setTagging(false); return }
                    if (e.key !== 'Enter' || e.nativeEvent.isComposing || !q) return
                    e.preventDefault()
                    if (issues[0] && !trades.length) pickIssue(issues[0].g, issues[0].t)
                    else if (trades[0]) { setTrade(trades[0].trade); setTagging(false) }
                    else if (issues[0]) pickIssue(issues[0].g, issues[0].t)
                  }} />
                {/* Under their CSI divisions (Jacob, 12/1). */}
                {byDivision(trades).map((d) => (
                  <div key={d.title} className="obs-div">
                    <div className="obs-div-h">{d.code ? <><span className="obs-div-no">{d.code}</span>{d.title}</> : d.title}</div>
                    <div className="obs-tag-trades">
                      {d.groups.map((g) => (
                        <button key={g.trade} type="button" className={`chip${(tagTrade ?? trade) === g.trade && !q ? ' on' : ''}`}
                          onClick={() => { if (q || !g.tags.length || (tagTrade ?? trade) === g.trade) { setTrade(g.trade); setTagging(false) } else setTagTrade(g.trade) }}>
                          <TagMark mark={g.mark} size={18} />{g.trade}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
                <div className="obs-tag-trades">
                  {!q && trade && <button type="button" className="chip obs-building-none" onClick={() => { setTrade(''); setTagTrade(null); setTagging(false) }}>No trade</button>}
                  {q && !trades.length && !issues.length && <span className="muted small">Nothing matches “{q}”.</span>}
                </div>
                {q ? (
                  issues.length > 0 && (
                    <div className="obs-tag-issues">
                      {issues.slice(0, 24).map(({ g, t }) => (
                        <button key={g.trade + t.label} type="button" className="chip" style={{ borderColor: g.colour }} onClick={() => pickIssue(g, t)}>
                          <TagMark mark={markOfTag(g, t)} size={16} />{t.label}<span className="muted small"> · {g.trade}</span>
                        </button>
                      ))}
                    </div>
                  )
                ) : groups.filter((g) => g.trade === (tagTrade ?? trade)).map((g) => (
                  <div key={g.trade} className="obs-tag-issues">
                    {g.tags.map((t) => (
                      <button key={t.label} type="button" className="chip" style={{ borderColor: g.colour }} onClick={() => pickIssue(g, t)}>
                        <TagMark mark={markOfTag(g, t)} size={16} />{t.label}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )
          })()}
        </section>

        <section className="obs-quad obs-quad-notes" aria-label="Notes">
          <span className="obs-attach-label">Notes</span>
          <textarea rows={4} value={detail} onChange={(e) => setDetail(e.target.value)} aria-label="Notes" placeholder="More, if it needs it" />
          <input className="obs-with" value={discussed} onChange={(e) => setDiscussed(e.target.value)} placeholder="Discussed with (optional)"
            aria-label="Discussed with" list={`${listId}-people`} />
          <datalist id={`${listId}-people`}>{people.map((n) => <option key={n} value={n} />)}</datalist>
        </section>

        <section className="obs-quad obs-quad-photos" aria-label="Photos">
          <span className="obs-attach-label">Photos</span>
          <Photos project={project} paths={photos} about={title.trim() || 'Observation'}
            editable onChange={setPhotos} onTrouble={onTrouble}
            labels={photoLabels} onLabels={setPhotoLabels} day={observedOn} place={photoPlace} />
          {/* Where else a photo can come from, as small buttons (Jacob, 12/2). */}
          <span className="obs-photo-from">
            {fromPage && fromPage.photos.length > 0 && (
              <button type="button" className="obs-src obs-from-page" onClick={() => setFromPagePicking(true)} title="This page’s documentation photos">
                <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2" /><rect x="7" y="7" width="10" height="7" rx="1" /><path d="M7 17h7" /></svg>
                This page’s photos
              </button>
            )}
            {/* Any field report's documentation photos, at any time (Jacob, 12/1). */}
            <button type="button" className="obs-src obs-from-field" onClick={() => setFieldPicking(true)} title="Documentation photos from any field report on this project">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h10l4 4v12H5Z" /><path d="M14 4v5h5" /><path d="M8 13h8M8 16h5" /></svg>
              Field reports…
            </button>
          </span>
          {recovering && (
            <RecoverPhotos project={project} where="this observation" onClose={() => setRecovering(false)}
              onAdd={(paths) => { setRecovering(false); setPhotos((ps) => [...ps, ...paths.filter((p) => !ps.includes(p))]) }} />
          )}
          {fieldPicking && (
            <FieldPhotoPicker project={project} startOn={existing?.visit_id ?? visitId ?? null} onTrouble={onTrouble}
              onRecover={() => { setFieldPicking(false); setRecovering(true) }}
              onClose={() => setFieldPicking(false)}
              onTaken={({ paths, labels, named }) => {
                setFieldPicking(false)
                setPhotos((ps) => [...ps, ...paths.filter((p) => !ps.includes(p))])
                // Their labels come as their captions (12/1); the first names it if it has no name yet.
                addLabels(named)
                if (labels.length && !title.trim()) setTitle(labels[0])
              }} />
          )}
          {fromPage && fromPagePicking && (
            <PagePhotoPicker project={project} photos={fromPage.photos} tile={fromPage.tile} onTrouble={onTrouble}
              onClose={() => setFromPagePicking(false)}
              onTaken={({ paths, labels, offPage, named }) => {
                setFromPagePicking(false)
                setPhotos((ps) => [...ps, ...paths.filter((p) => !ps.includes(p))])
                // Their labels come as their captions (12/1); the first names it if it has no name yet.
                addLabels(named)
                if (labels.length && !title.trim()) setTitle(labels[0])
                if (offPage.length) fromPage.offPage(offPage)
              }} />
          )}
        </section>

        <section className="obs-quad obs-quad-drawing" aria-label="Drawing tag">
          <span className="obs-attach-label">Drawing tag</span>
          <div className="photo-strip">
            {spots.map(placeTile)}
            <button type="button" className="photo photo-add" onClick={() => setSpotting(spots.length)}>
              <span aria-hidden="true">+</span>
              <span className="small">{spots.length ? 'Another' : 'Drawing'}</span>
            </button>
          </div>
          {pin && <p className="muted small">Pinned to the sheet it was raised from.</p>}
        </section>
      </div>

      {spotting !== null && (
        <SheetSpot project={project} mark={mark}
          // A new place opens on the sheet the last one was put on: the same thing seen again is usually nearby.
          start={(spots[spotting] ?? spots[spots.length - 1]) ? { sheetId: (spots[spotting] ?? spots[spots.length - 1]).sheetId, region: (spots[spotting] ?? spots[spots.length - 1]).region } : null}
          fresh={spotting >= spots.length}
          groups={groups} trade={trade}
          onTag={(tr, t) => {
            setTrade(tr)
            if (!t) return
            if (!title.trim()) setTitle(t.label)
            else if (!title.toLowerCase().includes(t.label.toLowerCase())) setTitle(`${t.label} — ${title.trim()}`)
          }}
          onPick={(s) => { const n = spotting; setSpots((all) => (n >= all.length ? [...all, s] : all.map((p, k) => (k === n ? s : p)))); setSpotting(null) }}
          onClose={() => setSpotting(null)} />
      )}

      {/* What it is for: the field reports and punch lists it is on (Jacob, 11/30). Made on a
          page, it starts on that page. */}
      <ObsFor project={project} types={types} typeId={typeId} madeOn={existing?.visit_id ?? visitId ?? null}
        alsoOn={places.alsoOn} onPunch={places.onPunch}
        onChange={(next) => { setPlaces({ alsoOn: next.alsoOn, onPunch: next.onPunch }); if (next.clearType) setTypeId(null) }} />

      <PhoneActions actions={[
        { label: existing ? 'Save' : 'Keep it', icon: 'save', primary: true, disabled: !title.trim() || busy, act: () => void save() },
        { label: kept > 0 ? 'Done' : 'Cancel', icon: 'cancel', act: leave },
      ]} />
      <div className="actions">
        <button className="primary" disabled={!title.trim() || busy} onClick={() => void save()}>
          {busy ? 'Keeping…' : existing ? 'Save' : 'Keep it'}
        </button>
        {!existing && !pin && (
          <button disabled={!title.trim() || busy} onClick={() => void save(true)}>Keep and add another</button>
        )}
        <button className="link" onClick={leave}>{kept > 0 ? 'Done' : 'Cancel'}</button>
        {/* At the far right, away from Save and Cancel (Jacob, 11/30); it asks first. */}
        {existing && (
          <button type="button" className="obs-delete-btn" disabled={busy} onClick={() => setDeleting(true)}>Delete</button>
        )}
      </div>
      {existing && deleting && (
        <ObsDelete o={existing} name={nameOf(existing, types, custom)} onClose={() => setDeleting(false)}
          onGone={() => { setDeleting(false); if (onDeleted) onDeleted(existing); else onCancel() }} />
      )}
    </div>
  )
}

/** Save and Cancel on the phone's circle menu too, while this window is open (Jacob, 12/1). */
function PhoneActions({ actions }: { actions: PhoneAction[] }) { usePhoneActions(actions); return null }
