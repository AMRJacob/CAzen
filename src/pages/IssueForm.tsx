import { flushSync } from 'react-dom'
import { PhoneInput } from '../components/PhoneInput'
import { isPhoneField } from '../lib/phone'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MoneyInput } from '../components/MoneyInput'
import { OutlineTools } from '../components/OutlineTools'
import { outlineKey } from '../lib/outline'
import { Link } from 'react-router-dom'
import { PLACEHOLDER_BRAND, loadBrand, type Brand } from '../lib/brand'
import { isConfigured } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useFirm } from '../lib/firm'
import { useProject } from '../lib/project'
import { ProjectFolder } from '../components/ProjectFolder'
import { PdfPreview } from '../components/PdfPreview'
import { listIssued, nextNumber, openIssued, saveIssued, type IssuedForm } from '../lib/issued'
import { DIVISION_OPTIONS, divisionFor, nextInSection, normaliseSection, sectionOf } from '../lib/csi'
import { db } from '../lib/supabase'
import { defaultLayout } from '../lib/templates/defaults'
import { exportName } from '../lib/exportName'
import { replaceIssued } from '../lib/issued'
import { FORM_LABELS, firmValues, headingsIn, inputFieldsFor, outlineOf, tradeSuggestions, usDate, withHeading, type FieldDef } from '../lib/templates/fields'
import { hasTemperature, momentOf, weatherAt, withTemperature } from '../lib/weather'
import { prependTo, renderForm, tailWidth, tableTrouble, FIT_TABLES, type TailBlock } from '../lib/templates/render'
import { observationsTail } from '../lib/obsTail'
import { LOOK_EVENT } from '../lib/ribbonLook'
import { ArrangePhotos } from '../components/ArrangePhotos'
import type { Observation } from '../lib/observations'
import { CarryOver, shortObsDay } from '../components/CarryOver'
import { loadLayouts } from '../lib/templates/store'
import type { FormKind, Layout } from '../lib/templates/types'
import type { Project } from '../lib/types'
import { PhotoSheet } from '../components/PhotoSheet'
import { PrintedForm } from '../components/PrintedForm'
import { photosForPdf, sheetFor, type SheetState } from '../lib/photoSheetBytes'
import { appendPhotoPages } from '../lib/templates/photoPages'
import { remember, remembered } from '../lib/remembered'

/** Where a report's photo table is kept: what was saved, and how to save it again. */
export interface SheetStore { saved: unknown; save: (sheet: SheetState) => void }

/** A photograph that could go in the report's photo table, and what it was labelled. */
/** A photograph offered for the table behind a report; `use: false` offers it unticked (a sketch). */
export interface ReportPhoto { path: string; label: string; use?: boolean; /** Hidden from the report on its page. */ hidden?: boolean }

/** Fill in a form and download it on the firm's template. Most fields fill themselves in. */
export default function IssueForm({ kind, prefill, photos, sheetKey, sheetStore, onIssued, observations, others }: {
  kind: FormKind
  /** A field report's observations, printed as ribbons under its body (Jacob, 12/1). */
  observations?: Observation[]
  /** Open observations from earlier visits that could be brought into it (12/18). */
  others?: Observation[]
  /** Fields filled in before anybody types — a report written from the day's observations. */
  prefill?: Record<string, string>
  /** The day's photographs, offered as a table behind the report. */
  photos?: ReportPhoto[]
  /** What the table's crops and choices are remembered under — the page they belong to. */
  sheetKey?: string
  /** Where the photo table's arrangement is kept with the report, to follow it to other devices. */
  sheetStore?: SheetStore
  /** Told once the document has been issued and kept — a register that sent it here can move on. */
  onIssued?: () => void
}) {
  return isConfigured
    ? <SignedIn kind={kind} prefill={prefill} photos={photos} sheetKey={sheetKey} sheetStore={sheetStore} onIssued={onIssued} observations={observations} others={others} />
    : <Form kind={kind} brand={PLACEHOLDER_BRAND} layouts={{ general: defaultLayout('general'), [kind]: defaultLayout(kind) }} project={null} signer="" />
}

function SignedIn({ kind, prefill, photos, sheetKey, sheetStore, onIssued, observations, others }: { kind: FormKind; prefill?: Record<string, string>; photos?: ReportPhoto[]; sheetKey?: string; sheetStore?: SheetStore; onIssued?: () => void; observations?: Observation[]; others?: Observation[] }) {
  const { firm } = useFirm()
  const { current } = useProject()
  const { session } = useAuth()
  const [brand, setBrand] = useState<Brand | null>(null)
  const [layouts, setLayouts] = useState<Record<string, Layout> | null>(null)

  useEffect(() => {
    if (!firm) return
    loadBrand(firm).then(setBrand)
    loadLayouts(firm.id, ['general', kind]).then(setLayouts)
  }, [firm, kind])

  if (!brand || !layouts) return <p className="muted">Loading your template…</p>
  const signer = (session?.user.user_metadata?.full_name as string | undefined) ?? ''
  return (
    <>
      {current && <ProjectFolder project={current} compact />}
      <Form key={`${kind}-${current?.id ?? ''}`} kind={kind} brand={brand} layouts={layouts}
        project={current} signer={signer} prefill={prefill} photos={photos} sheetKey={sheetKey} sheetStore={sheetStore} onIssued={onIssued} observations={observations} others={others} />
    </>
  )
}

function Form({ kind, brand, layouts, project, signer, prefill, photos, sheetKey, sheetStore, onIssued, observations: own, others }: {
  kind: FormKind; brand: Brand; layouts: Record<string, Layout>; project: Project | null
  signer: string; prefill?: Record<string, string>; photos?: ReportPhoto[]; sheetKey?: string; sheetStore?: SheetStore; onIssued?: () => void
  observations?: Observation[]; others?: Observation[]
}) {
  const sheetAt = sheetKey ? `cazen.photoSheet.${sheetKey}` : null
  // Kept with the report when it can be (Jacob, 12/3: save the arrangement), and on this device too.
  const [sheet, setSheet] = useState<SheetState>(() => {
    const there = sheetStore?.saved as SheetState | null, here = sheetAt ? remembered<SheetState>(sheetAt) : null
    return sheetFor(photos ?? [], there && (!here || (there.at ?? 0) > (here.at ?? 0)) ? there : here)
  })
  const sheetSave = useRef<number>(0)
  const changeSheet = (changed: SheetState) => {
    const next = { ...changed, at: Date.now() }
    setSheet(next)
    if (sheetAt) remember(sheetAt, next)
    // A row's height is dragged in many small steps; what it settles at is what is sent.
    window.clearTimeout(sheetSave.current)
    if (sheetStore) sheetSave.current = window.setTimeout(() => sheetStore.save(next), 600)
  }

  // Open observations from earlier visits brought in by hand (Jacob, 12/18), after the report's own,
  // in the order they were added; one closed or gone since simply drops out.
  const carriedIds = sheet.carried ?? []
  const carried = carriedIds.map((id) => (others ?? []).find((o) => o.id === id)).filter((o): o is Observation => !!o && !(own ?? []).some((x) => x.id === o.id))
  const observations = useMemo(() => [...(own ?? []), ...carried], [own, carried.map((o) => `${o.id}:${o.updated_at}`).join(',')]) // eslint-disable-line react-hooks/exhaustive-deps
  const carriedSet = new Set(carried.map((o) => o.id))
  const carry = (ids: string[]) => changeSheet({ ...sheet, carried: ids })
  const [picking, setPicking] = useState(false)
  // The report's observations as ribbons after its body, once their pictures are ready.
  const [tail, setTail] = useState<TailBlock[] | undefined>(undefined)
  const [tailState, setTailState] = useState<'none' | 'making' | 'ready' | 'failed'>('none')
  // Counted each time the tail is made, so the preview draws again when photos are arranged (12/1).
  const [tailMade, setTailMade] = useState(0)
  const [tailProgress, setTailProgress] = useState<{ done: number; total: number } | null>(null)
  // Made once for a set of observations as they are: not again each time the form redraws, which
  // in use could start it over before it finished, so the observations never printed (12/1).
  // Arranging an observation's photos (order, size, crop) makes them again.
  const [looks, setLooks] = useState(0)
  useEffect(() => { const on = () => setLooks((n) => n + 1); window.addEventListener(LOOK_EVENT, on); return () => window.removeEventListener(LOOK_EVENT, on) }, [])
  const [arranging, setArranging] = useState<Observation | null>(null)
  const obsKey = (observations ?? []).map((o) => `${o.id}:${o.updated_at}`).join(',') + `#${looks}`
  const latest = useRef({ project, observations, carriedSet })
  latest.current = { project, observations, carriedSet }
  useEffect(() => {
    const { project: pr, observations: list } = latest.current
    if (!pr || !list?.length) { setTail(undefined); setTailState('none'); return }
    let gone = false
    setTailState('making')
    setTailProgress(null)
    observationsTail(pr, list, brand.accent, [], (done, total) => { if (!gone) setTailProgress({ done, total }) }, latest.current.carriedSet)
      .then((t) => { if (!gone) { setTail(t); setTailState('ready'); setTailMade((n) => n + 1) } })
      .catch((e) => { console.error(e); if (!gone) { setTail(undefined); setTailState('failed') } })
    return () => { gone = true }
  }, [project?.id, obsKey, brand.accent]) // eslint-disable-line react-hooks/exhaustive-deps
  // Captions written on the page while this is open print too (12/1).
  const photoKey = (photos ?? []).map((p) => `${p.path}=${p.label}${p.hidden ? '#h' : ''}`).join('|')
  useEffect(() => { setSheet((was) => sheetFor(photos ?? [], was)) }, [photoKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const layout = layouts[kind]
  const fields = useMemo(() => inputFieldsFor(kind, layout), [kind, layout])
  // Only ask for fields this firm's template actually prints.
  const used = useMemo(() => new Set(layout.elements.flatMap((e) => [...('field' in e ? [e.field] : []), ...(e.type === 'field' && e.combine ? e.combine.map((c) => c.field) : [])])), [layout])
  const shown = fields.filter((f) => used.has(f.key))

  const [log, setLog] = useState<IssuedForm[]>([])
  const [specs, setSpecs] = useState<{ number: string; title: string | null }[]>([])
  const [overrides, setOverrides] = useState<Record<string, string>>(prefill ?? {})
  const [attachment, setAttachment] = useState<ArrayBuffer | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [preview, setPreview] = useState<{ bytes: Uint8Array; name: string } | null>(null)
  // Issuing in place of one issued before (12/1): its number, its entry in the log.
  const [replacing, setReplacing] = useState<IssuedForm | null>(null)
  const [weather, setWeather] = useState<string | null>(null)
  // As printed (the page itself, edited where it is read) or as a list of fields. Per device.
  const [printed, setPrinted] = useState<boolean>(() => remembered<boolean>('cazen.pref.formAsPrinted') ?? true)
  const showAs = (v: boolean) => { setPrinted(v); remember('cazen.pref.formAsPrinted', v) }

  const loadLog = useCallback(async (): Promise<IssuedForm[]> => {
    if (!project) return []
    const got = await listIssued(project.id, kind).catch(() => [] as IssuedForm[])
    setLog(got)
    return got
  }, [project, kind])
  useEffect(() => { loadLog() }, [loadLog])
  // Made again from a page that was issued before: replace that one, unless told to issue a new one
  // (Jacob, 12/1: "on the CAW FR-01, I wanted to change something and export again … I need to
  // replace the original"). Offered once, when the log first comes in.
  const offered = useRef(false)
  useEffect(() => {
    if (offered.current || !sheetKey || !log.length) return
    offered.current = true
    const earlier = log.find((f) => f.values?.['doc.source'] === sheetKey)
    if (earlier) replaceWith(earlier)
  }, [log]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!project || !isConfigured || !fields.some((f) => f.csi === 'section')) return
    db().from('spec_sections').select('number, title').eq('project_id', project.id).order('number')
      .then(({ data }) => setSpecs((data ?? []) as { number: string; title: string | null }[]))
  }, [project, fields])

  // What CAzen fills in by itself. Recomputed as the log loads.
  const auto = useMemo(() => {
    const last = log[0]?.values ?? {}
    const today = usDate(new Date())
    const a: Record<string, string> = {
      'project.name': project?.name ?? '',
      'project.number': project?.number ?? '',
      'project.owner': project?.owner_name ?? '',
      'project.contractor': project?.contractor_name ?? '',
      'project.address': project?.address ?? '',
    }
    for (const f of fields) {
      if (f.auto === 'today') a[f.key] = today
      else if (f.auto === 'user') a[f.key] = signer
      else if (f.auto === 'next') {
        const prev = log[0]?.number ?? last[f.key]
        const section = f.csi === 'section' && prev ? sectionOf(prev) : null
        a[f.key] = section ? nextInSection(section, log.map((l) => l.number ?? '')) : f.csi === 'section' ? '' : nextNumber(kind, prev)
      }
      else if (f.auto === 'carry' && last[f.key]) a[f.key] = last[f.key]
      else if (f.auto === 'outline') {
        // Last form's own headings, emptied out; the firm's starter when there isn't one yet.
        const carried = last[f.key] ? outlineOf(last[f.key]) : ''
        if (carried) a[f.key] = carried
        else if (f.starter) a[f.key] = f.starter
      }
      else if (f.auto === 'contractor') a[f.key] = project?.contractor_name ?? ''
      if (f.choices && !a[f.key]) {
        const el = layout.elements.find((e) => e.type === 'choices' && e.field === f.key)
        a[f.key] = el && el.type === 'choices' ? el.options[0]?.value ?? '' : f.choices[0].value
      }
    }
    return a
  }, [project, signer, log, fields, kind, layout])

  // What it was like at the site, once there's a date and time to ask about. Nothing waits on
  // this: it fills in behind you, and a blank just means it's yours to type.
  const frDate = overrides['fr.date'] ?? auto['fr.date'] ?? ''
  const frTime = overrides['fr.time'] ?? auto['fr.time'] ?? ''
  const lat = project?.latitude, lon = project?.longitude
  useEffect(() => {
    if (kind !== 'field_report' || lat == null || lon == null) { setWeather(null); return }
    const when = momentOf(frDate, frTime)
    if (!when) { setWeather(null); return }
    const stop = new AbortController()
    weatherAt(lat, lon, when, stop.signal).then(setWeather).catch(() => setWeather(null))
    return () => stop.abort()
  }, [kind, lat, lon, frDate, frTime])

  // The page's weather without a temperature gets the one looked up here, while it is still as the
  // page gave it (12/18: "I still don't see a temperature in the weather field").
  useEffect(() => {
    const given = prefill?.['fr.weather']
    if (!weather || !given || hasTemperature(given)) return
    setOverrides((o) => (o['fr.weather'] === given ? { ...o, 'fr.weather': withTemperature(given, weather) } : o))
  }, [weather]) // eslint-disable-line react-hooks/exhaustive-deps

  // The CSI division follows the submittal/section number as it's typed.
  const sectionField = fields.find((f) => f.csi === 'section')
  const liveAuto: Record<string, string> = { ...auto }
  for (const f of fields) {
    if (f.auto === 'division' && sectionField) liveAuto[f.key] = divisionFor(overrides[sectionField.key] ?? auto[sectionField.key] ?? '')
  }
  if (weather) liveAuto['fr.weather'] = weather
  const value = (k: string) => overrides[k] ?? liveAuto[k] ?? ''

  /** As-you-type suggestions for CSI fields. */
  const suggestions = (f: FieldDef): { value: string; label: string }[] => {
    if (f.csi === 'division') return DIVISION_OPTIONS.map((d) => ({ value: d, label: '' }))
    if (f.csi !== 'section') return []
    const used = log.map((l) => l.number ?? '')
    const known = new Map<string, string>()
    for (const sp of specs) known.set(sp.number, sp.title ?? '')
    for (const l of log) { const sec = sectionOf(l.number ?? ''); if (sec && !known.has(sec)) known.set(sec, l.values['sub.title'] ?? '') }
    const typed = normaliseSection(value(f.key))
    if (typed && !known.has(typed)) known.set(typed, '')
    return [...known.entries()].map(([sec, title]) => ({ value: nextInSection(sec, used), label: [title, divisionFor(sec)].filter(Boolean).join(' · ') }))
  }
  // Trades this project's earlier reports already used, so the suggestions are its own before
  // they are the standard list.
  const trades = useMemo(() => {
    if (kind !== 'field_report') return []
    const seen: string[] = []
    for (const l of log) for (const h of headingsIn(l.values['fr.observations'] ?? '')) if (!seen.includes(h)) seen.push(h)
    return seen
  }, [kind, log])

  // What came with the form and is not one of its fields — who a submittal was routed to — is
  // kept with it, so the register still has it once the document is issued.
  const values = (): Record<string, string> => ({
    ...Object.fromEntries(Object.entries(prefill ?? {}).filter(([k]) => !fields.some((f) => f.key === k))),
    ...Object.fromEntries(fields.map((f) => [f.key, value(f.key)])),
    ...(overrides[FIT_TABLES] ? { [FIT_TABLES]: overrides[FIT_TABLES] } : {}),
  })
  // Tables that will not show what is in them, said before issuing, with smaller type offered (12/3).
  const [tableIssues, setTableIssues] = useState<Awaited<ReturnType<typeof tableTrouble>>>([])
  const tableKey = JSON.stringify(values())
  useEffect(() => {
    let gone = false
    const t = window.setTimeout(() => { tableTrouble(layout, values()).then((r) => { if (!gone) setTableIssues(r) }).catch(() => {}) }, 300)
    return () => { gone = true; window.clearTimeout(t) }
  }, [tableKey, layout]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k: string, v: string) => setOverrides((o) => ({ ...o, [k]: v }))
  const reset = (k: string) => setOverrides((o) => { const n = { ...o }; delete n[k]; return n })

  const one = (f: FieldDef) => (
    <Input key={f.key} f={f} value={value(f.key)} onChange={(v) => set(f.key, v)} layout={layout}
      autoValue={liveAuto[f.key]} overridden={f.key in overrides && !!liveAuto[f.key]} onReset={() => reset(f.key)}
      suggestions={suggestions(f)}
      chips={f.key === 'fr.observations' ? tradeSuggestions(value(f.key), trades).slice(0, 10) : []} />
  )

  /** With the photographs going behind the report as a table, the report says so at its foot. */
  const closing = (): Record<string, string> =>
    kind === 'field_report' && sheet.on && sheet.items.some((i) => i.use) ? { 'doc.closing': 'END OF MEETING NOTES - SEE ATTACHMENT FOR DOCUMENTATION PHOTOGRAPHS' } : {}

  async function build(mode: 'issue' | 'preview') {
    setBusy(true)
    setError(null)
    setStatus(null)
    try {
      const v = values()
      let bytes = await renderForm({ layout, letterhead: layouts.general, brand, values: { ...v, ...firmValues(brand), ...closing() }, tail })
      if (attachment) bytes = await prependTo(bytes, attachment)
      if (project && sheet.on && sheet.items.some((i) => i.use)) {
        bytes = await appendPhotoPages(bytes, await photosForPdf(project, sheet), {
          perRow: sheet.perRow, rows: sheet.rows, project: v['project.name'] ?? '', day: v['fr.date'] ?? '',
        })
      }
      const num = Object.entries(v).find(([k]) => k.endsWith('.number') && !k.startsWith('project.'))?.[1]
      // Project name - report type - date (Jacob, 12/1); a numbered form keeps its number with its type.
      // The report's own date — the field report's or meeting's day — not the day it is issued
      // (Jacob, 12/1); the issue date only for a form with no date of its own.
      const day = ['fr.date', 'mn.date', 'ag.date'].map((k) => v[k]).find((x) => x?.trim())
        ?? Object.entries(v).find(([k, x]) => k.endsWith('.date') && k !== 'doc.date' && !k.startsWith('project.') && x?.trim())?.[1]
        ?? v['doc.date']
      const name = exportName(v['project.name'] || project?.name, [FORM_LABELS[kind], num].filter(Boolean).join(' '), day)
      if (mode === 'preview') { setPreview({ bytes, name }); return }
      download(bytes, name)
      if (project && isConfigured) {
        // Which page it was made from, so making it again from there offers to replace it (12/1).
        const kept = sheetKey ? { ...v, 'doc.source': sheetKey } : v
        if (replacing) await replaceIssued(project, replacing, kept, bytes, name)
        else await saveIssued(project, kind, kept, bytes, name)
        // Made from a page, the form goes back to that page's day, time, weather and people, not to
        // blanks and today's date (Jacob, 12/18: an OAC report issued again from here went out dated
        // the day it was issued, with no time or weather). A form not made from a page starts over.
        setOverrides(prefill ?? {})
        setAttachment(null)
        const got = await loadLog()
        // Issued again from here, it replaces the one just issued rather than taking a new number.
        const again = sheetKey ? got.find((f) => f.values?.['doc.source'] === sheetKey) ?? null : null
        // As when the form opens: its number on the form, so it prints the number it replaces.
        if (again) replaceWith(again)
        else setReplacing(null)
        setStatus(replacing
          ? `${FORM_LABELS[kind]} ${replacing.number ?? ''} replaced in ${project.name}. The log opens the new one; the earlier PDF is kept in storage.`
          : again
            ? `${FORM_LABELS[kind]} ${again.number ?? num ?? ''} saved to ${project.name}. Issuing again from here replaces it.`
            : `${FORM_LABELS[kind]} ${num ?? ''} saved to ${project.name}. The next one is ready below.`)
        onIssued?.()
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String((e as { message?: string }).message ?? e))
    } finally {
      setBusy(false)
    }
  }

  /** Hand the finished PDF to the browser to save. */
  function download(bytes: Uint8Array, name: string) {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/pdf' }))
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    // Long enough for the download to have started, then the blob can go.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }

  /** Start a new form from an earlier one (everything except its number and dates). */
  /** Issue this in place of an earlier one: it takes that one's number. Null to issue a new one. */
  function replaceWith(f: IssuedForm | null) {
    setReplacing(f)
    setStatus(f ? `Replacing ${f.number ?? 'an earlier one'}: issuing puts this in its place, with its number. To issue a new one instead, choose “Issue as a new …” beside the button.` : null)
    const numKey = fields.find((x) => x.auto === 'next')?.key
    if (numKey) setOverrides((o) => { const n = { ...o }; if (f?.number) n[numKey] = f.number; else delete n[numKey]; return n })
  }

  function startFrom(f: IssuedForm) {
    const o: Record<string, string> = {}
    for (const field of fields) {
      if (field.auto === 'next' || field.auto === 'today' || field.key === 'doc.date') continue
      if (f.values[field.key] != null && f.values[field.key] !== auto[field.key]) o[field.key] = f.values[field.key]
    }
    setOverrides(o)
    setStatus(`Started from ${f.number ?? 'an earlier form'}. Change what’s different and issue.`)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div>
      {!project && isConfigured && (
        <div className="notice">Choose a project in the sidebar and this form fills itself in, numbers itself, and keeps a record.</div>
      )}
      <div className="tabs pf-tabs" role="tablist" aria-label="How the form is shown">
        <button role="tab" aria-selected={printed} className={printed ? 'on' : ''} onClick={() => showAs(true)}>As printed</button>
        <button role="tab" aria-selected={!printed} className={!printed ? 'on' : ''} onClick={() => showAs(false)}>List of fields</button>
      </div>
      {(tableIssues.length > 0 || overrides[FIT_TABLES] === 'yes') && (
        <div className="notice ir-table-warn" role="status">
          {tableIssues.map((t, i) => (
            <p key={i}>
              <b>{t.label[0].toUpperCase() + t.label.slice(1)}</b>
              {t.cut.length > 0 && <> — won’t fit and will be cut short: {t.cut.slice(0, 4).map((x) => `“${x}”`).join(', ')}{t.cut.length > 4 ? ` and ${t.cut.length - 4} more` : ''}.</>}
              {t.rowsLeft > 0 && <> {t.rowsLeft} {t.rowsLeft === 1 ? 'row is' : 'rows are'} past the bottom of the table and won’t print.</>}
            </p>
          ))}
          <label className="ir-fit">
            <input type="checkbox" checked={overrides[FIT_TABLES] === 'yes'} onChange={(e) => (e.target.checked ? set(FIT_TABLES, 'yes') : reset(FIT_TABLES))} />
            Make the table’s type smaller to fit{tableIssues.some((t) => t.shrinkHelps) ? '' : overrides[FIT_TABLES] === 'yes' ? '' : ' (won’t be enough on its own)'}
          </label>
        </div>
      )}
      {tailState === 'making' && (
        // How far along the observations are (Jacob, 12/1: "it takes a minute … maybe show a progress bar").
        <div className="ir-progress" role="progressbar" aria-label="Getting the observations ready" aria-valuemin={0}
          aria-valuemax={tailProgress?.total ?? 1} aria-valuenow={tailProgress?.done ?? 0}>
          <div className="ir-progress-text muted small">
            Getting the {observations?.length} observation{observations?.length === 1 ? '' : 's'} ready to print, with {observations?.length === 1 ? 'its' : 'their'} photos
            {tailProgress && tailProgress.total > 0 ? ` — ${tailProgress.done} of ${tailProgress.total}` : '…'}
          </div>
          <div className="ir-progress-track"><div className="ir-progress-fill" style={{ width: `${tailProgress && tailProgress.total ? Math.round((100 * tailProgress.done) / tailProgress.total) : 3}%` }} /></div>
        </div>
      )}
      {printed && (
        <PrintedForm layout={layout} fields={shown} value={value}
          stamp={JSON.stringify(fields.map((f) => value(f.key))) + (overrides[FIT_TABLES] ?? '') + (tail ? `|${tail.length}:${tailMade}` : '')}
          render={() => { const v = values(); return renderForm({ layout, letterhead: layouts.general, brand, values: { ...v, ...firmValues(brand), ...closing() }, tail }) }}
          input={one} />
      )}
      <div className={`form card${printed ? ' pf-rest' : ''}`}>
        {!printed && shown.map(one)}
        {kind === 'submittal_cover' && (
          <label className="wide">Contractor’s submittal (PDF) — added behind the transmittal
            <input type="file" accept="application/pdf" onChange={async (e) => setAttachment((await e.target.files?.[0]?.arrayBuffer()) ?? null)} />
          </label>
        )}
      </div>
      {project && sheet.items.length > 0 && <PhotoSheet project={project} state={sheet} onChange={changeSheet} />}
      {project && kind === 'field_report' && (observations.length > 0 || (others ?? []).some((o) => o.status !== 'closed')) && (
        <div className="card ir-obs">
          <h3>Observations in this report</h3>
          {observations.length > 0 && <p className="muted small">Printed after the notes, one ribbon each. Arrange an observation’s photos — order, size, crop — to fit them better or make them easier to see.</p>}
          {observations.length > 0 && (
            <ul>
              {observations.map((o, i) => (
                <li key={o.id}><span className="ir-obs-n">{i + 1}</span><span className="ir-obs-t">{o.title}</span>
                  <span className="muted small">{carriedSet.has(o.id) ? `from ${shortObsDay(o.observed_on)} · ${o.status === 'in_progress' ? 'in progress' : 'open'} · ` : ''}{o.photos.length} photo{o.photos.length === 1 ? '' : 's'}{o.sheet_id ? ' · drawing' : ''}</span>
                  {(o.photos.length > 0 || o.sheet_id) && <button type="button" className="link" onClick={() => setArranging(o)}>Arrange photos…</button>}
                  {carriedSet.has(o.id) && <button type="button" className="link danger-link" onClick={() => carry(carriedIds.filter((x) => x !== o.id))}>Remove</button>}
                </li>
              ))}
            </ul>
          )}
          <button type="button" className="ir-carry" onClick={() => setPicking(true)}>Add open observations…</button>
          {picking && (
            <CarryOver open={(others ?? []).filter((o) => o.status !== 'closed' && !observations.some((x) => x.id === o.id))}
              onAdd={(ids) => { setPicking(false); if (ids.length) carry([...carriedIds, ...ids]) }} onClose={() => setPicking(false)} />
          )}
          {arranging && <ArrangePhotos project={project} o={arranging} width={tailWidth(layout) ?? undefined} onClose={() => setArranging(null)} />}
        </div>
      )}
      {tailState === 'failed' && <p className="small error-text">The observations could not be prepared for printing; the report would go without them.</p>}
      <div className="actions">
        {project && isConfigured && log.length > 0 && (
          <select className="ir-replace" value={replacing?.id ?? ''} aria-label="Issue as new or replace an earlier one"
            onChange={(e) => replaceWith(log.find((f) => f.id === e.target.value) ?? null)}>
            <option value="">Issue as a new {FORM_LABELS[kind].toLowerCase()}</option>
            {log.map((f) => <option key={f.id} value={f.id}>Replace {[...new Set([f.number, f.title, usDate(new Date(f.issued_at))].filter(Boolean))].join(' · ')}</option>)}
          </select>
        )}
        <button className="primary" onClick={() => build('issue')} disabled={busy || tailState === 'making'}>
          {busy ? 'Building…' : !project ? 'Download PDF' : replacing ? `Replace ${replacing.number ?? ''} & download` : 'Issue & download'}
        </button>
        <button onClick={() => build('preview')} disabled={busy}>Preview</button>
        {isConfigured && <Link to="/templates" className="small">Change this layout</Link>}
      </div>
      {status && <div className="notice">{status}</div>}
      {error && <div className="notice error">{error}</div>}

      {project && log.length > 0 && (
        <>
          <h2>Issued on this project</h2>
          <table>
            <thead><tr><th>No.</th><th>Subject</th><th>Issued</th><th /></tr></thead>
            <tbody>
              {log.map((f) => (
                <tr key={f.id}>
                  <td className="mono">{f.number ?? ''}</td>
                  <td>{f.title ?? ''}</td>
                  <td>{usDate(new Date(f.issued_at))}{f.values?.['doc.replaced_at'] && <span className="muted small"> · replaced {usDate(new Date(f.values['doc.replaced_at']))}</span>}</td>
                  <td className="right nowrap">
                    <button className="link" onClick={() => startFrom(f)}>Start new from this</button>{' '}
                    <button className="link" onClick={() => { replaceWith(f); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Replace</button>{' '}
                    {f.file_path && <button onClick={() => openIssued(project!, f.file_path!).catch((e) => setError(e instanceof Error ? e.message : String(e)))}>Open</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {preview && (
        <PdfPreview
          bytes={preview.bytes}
          title={preview.name}
          onClose={() => setPreview(null)}
          onDownload={() => download(preview.bytes, preview.name)}
        />
      )}
    </div>
  )
}

function Input({ f, value, onChange, layout, autoValue, overridden, onReset, suggestions = [], chips = [] }: {
  f: FieldDef; value: string; onChange: (v: string) => void; layout: Layout
  autoValue?: string; overridden: boolean; onReset: () => void; suggestions?: { value: string; label: string }[]
  /** Headings offered under the box, to add rather than type. */
  chips?: string[]
}) {
  const box = useRef<HTMLTextAreaElement | null>(null)
  const tag = overridden && value !== autoValue
    ? <button type="button" className="auto-reset" onClick={onReset} title={`Back to: ${autoValue}`}>↺ reset</button>
    : autoValue ? <span className="auto-tag">auto</span> : null
  const label = <span className="field-head">{f.label}{tag}</span>
  // Grey = filled in for you; bold = filled in for you and then changed.
  const changed = !!autoValue && value !== autoValue
  const state = !autoValue ? '' : changed ? 'is-changed' : 'is-auto'

  if (f.choices) {
    const el = layout.elements.find((e) => e.type === 'choices' && e.field === f.key)
    const options = el && el.type === 'choices' ? el.options : f.choices
    return (
      <label>{label}
        <select value={value} onChange={(e) => onChange(e.target.value)} className={state}>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>
    )
  }
  if (f.money) {
    return (
      <label>{label}
        <MoneyInput value={value} shown onChange={onChange} className={state} />
      </label>
    )
  }
  if (f.multiline) {
    const el = layout.elements.find((e) => e.type === 'field' && (e.field === f.key || e.combine?.some((c) => c.field === f.key)))
    const rich = el && el.type === 'field' && el.rich
    const table = layout.elements.some((e) => e.type === 'table' && e.field === f.key)
    return (
      <label className="wide">{label}
        {rich && <OutlineTools textarea={box} value={value} onChange={onChange} />}
        <textarea
          ref={box}
          rows={rich ? 12 : table ? 5 : 3}
          value={value}
          placeholder={table ? 'One per line: Name | Company | Email' : ''}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={rich ? (e) => indentKeys(e, onChange) : undefined}
          className={`${rich ? 'mono-ish' : ''} ${state}`}
        />
        {chips.length > 0 && (
          <span className="chips">
            <span className="chips-label">Add a trade:</span>
            {chips.map((t) => (
              <button key={t} type="button" className="chip" onClick={() => onChange(withHeading(value, t))}>{t}</button>
            ))}
          </span>
        )}
        {f.hint && <span className="hint">{f.hint}</span>}
        {rich && <span className="hint">Start lines with 1. or - for lists. Tab indents a sub-item (Shift+Tab outdents). Start a line with # for a bold heading.</span>}
      </label>
    )
  }
  const listId = suggestions.length ? `dl-${f.key.replace('.', '-')}` : undefined
  return (
    <label>{label}
      {/* A phone number is hyphenated as it is typed (Jacob, 11/24). */}
      {isPhoneField(f.key, f.label) ? <PhoneInput value={value} onChange={(e) => onChange(e.target.value)} className={state} /> :
      <input value={value} onChange={(e) => onChange(e.target.value)} className={state}
        list={listId} autoComplete="off" placeholder={f.csi === 'section' ? 'Type a section, e.g. 09 30 00' : f.csi === 'division' ? 'Type a number or name' : ''} />}
      {listId && (
        <datalist id={listId}>
          {suggestions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </datalist>
      )}
    </label>
  )
}

/** Enter carries the bullet on; Tab and Shift+Tab move the line in or out, marker and all. */
function indentKeys(e: React.KeyboardEvent<HTMLTextAreaElement>, onChange: (v: string) => void) {
  const ta = e.currentTarget
  outlineKey({ key: e.key, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey, isComposing: e.nativeEvent.isComposing, preventDefault: () => e.preventDefault() }, ta, (next) => {
    // Written and placed in one go, so the next letter typed lands after the new marker.
    flushSync(() => onChange(next.value))
    ta.setSelectionRange(next.start, next.end)
  })
}
