import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ContractSetup } from '../components/ContractSetup'
import { Money } from '../components/Money'
import { PageTitle } from '../components/PageTitle'
import { PayReview } from '../components/PayReview'
import { PdfPreview } from '../components/PdfPreview'
import { downloadPdf, readFile, strayPayPdfs } from '../lib/files'
import { usDate } from '../lib/dates'
import { message, withRetry } from '../lib/errors'
import { money, percent, roughPercent } from '../lib/money'
import { figure, type Application, type Billed, type Figures } from '../lib/payapps'
import { createContract, listContracts, loadContract, newApplication, setContract, type LoadedContract } from '../lib/payappsDb'
import { datedOf, fileApplication, keepReading, layoutFor, pdfState, readingFaults, sheetOf } from '../lib/payFile'
import { applicationFromName, type ReadLayout, type TableRead } from '../lib/payTable'
import type { PayText } from '../lib/pdf/payText'
import { ReadSetup, type Tag } from '../components/ReadSetup'
import { checkCarry, checkMath, coverOf, headMarks, issueKey, sheetFromTable, zonesOf, type Rates, type Sheet } from '../lib/payReview'
import { useProject } from '../lib/project'
import { AgainstTheSchedule, Figure, OneApplication, Retainage } from './PayLedger'

/**
 * Applications for payment.
 *
 * The contractor's PDF is dropped here — one, or a year of them at once — and read. Each lands
 * where its own application number puts it. Opening one shows the three things a certificate
 * rests on: whether the figures add up, what is being billed against how far along the work is,
 * and the amount to certify (`PayReview.tsx`).
 */

/** Why no sheet was made out of a PDF, as nearly as the reading can say. */
function whyNoSheet(t: PayText): string {
  const near = t.table.nearest
  if (near && near.rows >= 2) return `A table was found on page ${near.page} (${near.rows} rows of figures), but its columns couldn’t be told apart — which is the scheduled value, which this period, which the total.`
  return `No rows of dollar figures were found on ${t.pages === 1 ? 'its page' : `any of its ${t.pages} pages`}.`
}

interface Reading { name: string; say: string; done?: boolean; failed?: boolean; exists?: { file: File; number: number }; other?: { file: File; number: number }
  /** No sheet could be made out: what was read, for showing the app where things are. */
  lost?: { file: File; bytes: Uint8Array; read: PayText } }

export default function PayApps() {
  const { current } = useProject()
  const [contracts, setContracts] = useState<{ id: string; name: string | null }[] | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [data, setData] = useState<LoadedContract | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [byHand, setByHand] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [setup, setSetup] = useState(false)
  const [reading, setReading] = useState<Reading[]>([])
  const working = reading.some((r) => !r.done && !r.failed && !r.exists && !r.other)

  const projectId = current?.id
  const chosenNow = useRef<string | null>(null)
  useEffect(() => { chosenNow.current = chosen }, [chosen])
  // A PDF opened from the list: the contractor's, or the signed one.
  const [viewing, setViewing] = useState<{ bytes: Uint8Array; title: string; path: string; name: string } | null>(null)
  const [opening, setOpening] = useState<string | null>(null)
  async function view(path: string, title: string, name = title) {
    if (!current || opening) return
    if (viewing?.path === path) { setViewing(null); return }
    setOpening(path); setError(null)
    try { setViewing({ bytes: await readFile(current, path), title, path, name }) } catch (e) { setError(message(e)) } finally { setOpening(null) }
  }
  useEffect(() => {
    document.documentElement.classList.toggle('pdf-docked', !!viewing)
    return () => document.documentElement.classList.remove('pdf-docked')
  }, [viewing])
  useEffect(() => { setViewing(null) }, [projectId, chosen, open])
  // The PDF an application already has, read again by the current reader — its review and certificate untouched.
  const [again, setAgain] = useState<string | null>(null)
  /** One application's PDF read again. Throws what went wrong. */
  async function reread(app: Application, auto = false) {
    const path = app.pdf_read?.path
    if (!current || !chosen || !path) return
    const { payText } = await import('../lib/pdf/payText')
    const bytes = await readFile(current, path)
    const layout = layoutFor(data?.applications ?? [], app.number)
    const t = await payText(bytes, undefined, layout)
    const readable = !!t.table.pages && t.table.rows.some((r) => r.kind === 'line')
    if (auto) {
      // Brought up to date without being asked: the new reading takes the old one's place only where
      // it is no worse — no more rows that fail to add up, and no fewer lines than a sound reading had. Otherwise what is on record
      // stands, marked as seen by this reader so it is not tried again.
      const { sheetFromTable } = await import('../lib/payReview')
      const next = readable ? sheetFromTable(t.table) : null
      const lines = (rows: { item: string | null }[] | undefined) => (rows ?? []).filter((r) => r.item).length
      const had = readingFaults(app.pdf_read)
      // (Fewer lines counts against it only where the reading on record had nothing wrong with it: a faulty one may have taken a total for a line.)
      const worse = !next || readingFaults({ sheet: next.rows, g702: t.table.g702, missing: next.missing }) > had || (had === 0 && lines(next.rows) < lines(app.pdf_read?.sheet))
      if (worse) { await keepReading(app); return }
    }
    if (!readable) throw new Error(`Application ${app.number}’s PDF couldn’t be read again. ${whyNoSheet(t)}`)
    await fileApplication(current, chosen, { ...t.table, application: String(app.number) }, bytes, app.pdf_read?.file ?? `Application ${app.number}.pdf`, false, app, { layoutAt: layout?.at, layoutMissed: t.layoutMissed })
  }
  // Showing the app where a form keeps things: the PDF it is shown on, as it was read.
  const [fixing, setFixing] = useState<{ app?: Application; file?: File; bytes: Uint8Array; read: PayText; title: string; pick?: Tag } | null>(null)
  async function showWhere(app: Application, pick?: Tag) {
    const path = app.pdf_read?.path
    if (!current || !chosen || !path || again) return
    setAgain(app.id); setError(null)
    try {
      const { payText } = await import('../lib/pdf/payText')
      const bytes = await readFile(current, path)
      setFixing({ app, bytes, read: await payText(bytes, undefined, layoutFor(data?.applications ?? [], app.number)), title: `Application ${app.number}`, ...(pick ? { pick } : {}) })
      setViewing(null)
    } catch (e) { setError(message(e)) } finally { setAgain(null) }
  }
  /** What was shown, kept: the application read by it and filed. Nothing in the layout: the reader left to itself. */
  async function keepLayout(layout: ReadLayout, table: TableRead | null) {
    if (!current || !fixing) return
    const at = new Date().toISOString()
    const { app, file, bytes } = fixing
    const empty = !Object.keys(layout.cols ?? {}).length && !Object.keys(layout.cover ?? {}).length
    let read = table
    if (!read) { const { payText } = await import('../lib/pdf/payText'); read = (await payText(bytes)).table }
    const how = { layout: { ...layout, at }, ...(empty ? {} : { layoutAt: at }) }
    if (app) {
      if (!chosen) return
      await fileApplication(current, chosen, { ...read, application: String(app.number) }, bytes, app.pdf_read?.file ?? `Application ${app.number}.pdf`, false, app, how)
      setData(await loadContract(chosen))
    } else if (file) {
      const out = await fileOne(file, bytes, read, false, how)
      setReading((rs) => rs.filter((r) => r.name !== file.name))
      if (out) { setOpen(out); setByHand(false) }
    }
    setFixing(null)
  }
  /** One PDF as read, filed under its number (the project's contract set up from it if it is the first). The application's id, or null where one is already there. */
  async function fileOne(f: File, bytes: Uint8Array, read: TableRead, replace: boolean, how: Parameters<typeof fileApplication>[7] = {}): Promise<string | null> {
    if (!current) return null
    const tell = (patch: Partial<Reading>) => setReading((rs) => rs.map((r) => (r.name === f.name ? { ...r, ...patch } : r)))
    // (Kept beside the state: several PDFs dropped on a new project are filed one after another before the page draws again.)
    let contractId = chosenNow.current
    // The first application on a project sets its contract up, from its own cover sheet — and so does the
    // first on a contract with nothing on it yet (its applications removed to start over): what an
    // earlier reading set it up with is not kept.
    const terms = () => {
      const cover = coverOf(sheetFromTable(read))
      const held = cover.completedAndStored > 0 ? Math.round((cover.retainageTotal / cover.completedAndStored) * 400) / 4 : 5
      // The rates the cover prints on lines 5a and 5b come first; what was actually held is the fallback.
      const ok = (n: number | undefined): n is number => n != null && n > 0 && n <= 20
      const printedWork = read.g702?.rateWork, printedStored = read.g702?.rateStored
      // A printed rate the cover's own money contradicts — retainage held is exactly another round rate of
      // everything completed — is a misread digit: the money stands. (Only where one rate covers it all.)
      const share = cover.completedAndStored > 0 ? (cover.retainageTotal / cover.completedAndStored) * 100 : 0
      const heldAll = ok(held) && Math.abs(share - held) < 0.02 && ok(printedWork) && printedWork !== held && (printedStored == null || printedStored === printedWork)
      return {
        original_sum: cover.originalSum ?? cover.contractSum, retainage_work: heldAll ? held : ok(printedWork) ? printedWork : ok(held) ? held : 5,
        // A printed 0% on stored material, beside a printed rate on work, is the contractor's rate and not a blank.
        retainage_stored: heldAll ? held : ok(printedStored) || (printedStored === 0 && ok(printedWork)) ? printedStored : ok(printedWork) ? printedWork : ok(held) ? held : 5,
      }
    }
    if (!contractId) {
      contractId = await createContract(current.id, { contractor: current.contractor_name ?? null, name: null, ...terms() }, [])
      setContracts([{ id: contractId, name: null }]); setChosen(contractId); chosenNow.current = contractId
    } else {
      const now = await loadContract(contractId).catch(() => null)
      if (now && !now.applications.length && !now.lines.length) await setContract(contractId, terms()).catch(() => { /* the review says so if the rates are off */ })
    }
    tell({ say: 'Filing…' })
    // Where the PDF does not give its number, its file's name may.
    const table = read.application ? read : { ...read, ...(applicationFromName(f.name) ? { application: applicationFromName(f.name) } : {}) }
    let out = await fileApplication(current, contractId, table, bytes, f.name, replace, undefined, how)
    // The number printed on it is another application's, which has its own PDF, and the file is named
    // for a different one (a form whose number was not brought up to date — "Pay Request 11" printed
    // as No. 10): it is filed under its name's number, if that one is free.
    let renumbered: string | null = null
    if ('exists' in out && !replace) {
      const named = applicationFromName(f.name)
      if (named && named !== String(out.exists.number)) {
        const second = await fileApplication(current, contractId, { ...table, application: named }, bytes, f.name, false, undefined, how)
        if (!('exists' in second)) { renumbered = String(out.exists.number); out = second }
      }
    }
    if ('exists' in out) { tell({ exists: { file: f, number: out.exists.number }, say: `Application ${out.exists.number} already has a PDF.` }); setData(await loadContract(contractId).catch(() => null) ?? data); return null }
    tell({ done: true, say: `Application ${out.filed.number}${out.filed.replaced ? ' — replaced' : ''}${renumbered ? ` — the PDF says No. ${renumbered}; filed by its file’s name` : ''}` })
    setData(await loadContract(contractId).catch(() => null) ?? data)
    return out.filed.id
  }
  async function readAgain(app: Application) {
    if (!chosen || again) return
    setAgain(app.id); setError(null)
    try { await reread(app); setData(await loadContract(chosen)) } catch (e) { setError(message(e)) } finally { setAgain(null) }
  }
  // Every application read by an earlier reader, one after another, lowest number first.
  const [batch, setBatch] = useState<{ done: number; of: number; auto?: boolean } | null>(null)
  /** Applications already brought up to date, or tried, unasked in this sitting: each is tried once. */
  const autoTried = useRef(new Set<string>())
  /** Read again from the PDFs they already have: the applications marked for it, or every one that has a PDF. */
  async function readAll(every = false, auto = false) {
    if (!chosen || again || batch || !data) return
    const stale = data.applications.filter((a) => (every ? !!a.pdf_read?.path : pdfState(a, data.applications) === 'stale') && !(auto && autoTried.current.has(a.id)))
    if (!stale.length) return
    if (!auto) setError(null)
    const failed: string[] = []
    for (let i = 0; i < stale.length; i++) {
      setBatch({ done: i, of: stale.length, auto }); setAgain(stale[i].id)
      autoTried.current.add(stale[i].id)
      try { await reread(stale[i], auto); setData(await loadContract(chosen)) } catch (e) { failed.push(`Application ${stale[i].number}: ${message(e)}`) }
    }
    setAgain(null); setBatch(null)
    // Done unasked, a PDF that could not be fetched or read leaves its application yellow, to be read again by hand.
    if (failed.length && !auto) setError(`${failed.length === 1 ? 'One application wasn’t' : `${failed.length} applications weren’t`} read again. ${failed.join(' ')}`)
  }
  /**
   * Pay application PDFs already in the project's file storage that no application points at: each
   * read and filed under its number, pointing at the stored file (nothing is uploaded again).
   */
  const [seeking, setSeeking] = useState(false)
  async function linkStored() {
    if (!current || seeking || working || again || batch) return
    setSeeking(true); setError(null)
    try {
      const linked = (data?.applications ?? []).flatMap((a) => [a.pdf_read?.path, (a.review ?? a.pdf_read?.review)?.signedPath]).filter((x): x is string => !!x)
      const found = await strayPayPdfs(current, linked)
      if (!found.length) { setReading([{ name: 'Already uploaded', done: true, say: 'No pay application PDF is in this project’s file storage that isn’t already on an application.' }]); return }
      setReading(found.map((f) => ({ name: f.name, say: 'Waiting…' })))
      const tell = (name: string, patch: Partial<Reading>) => setReading((rs) => rs.map((r) => (r.name === name ? { ...r, ...patch } : r)))
      const { payText } = await import('../lib/pdf/payText')
      for (const f of found) {
        try {
          tell(f.name, { say: 'Opening…' })
          const bytes = await readFile(current, f.path)
          const t = await payText(bytes, (p) => tell(f.name, { say: p.reading ? `Reading page ${p.page} of ${p.pages} from the scan…` : `Reading page ${p.page} of ${p.pages}…` }), layoutFor(data?.applications ?? [], Infinity))
          if (!t.table.pages || !t.table.rows.some((r) => r.kind === 'line')) { tell(f.name, { failed: true, say: whyNoSheet(t), lost: { file: new File([bytes as BlobPart], f.name, { type: 'application/pdf' }), bytes, read: t } }); continue }
          // Its number: as the PDF gives it, else the folder it was kept in, else its name.
          const table = t.table.application ? t.table : { ...t.table, ...(f.number ?? applicationFromName(f.name) ? { application: String(f.number ?? applicationFromName(f.name)) } : {}) }
          await fileOne(new File([bytes as BlobPart], f.name, { type: 'application/pdf' }), bytes, table, false, { storedPath: f.path, layoutMissed: t.layoutMissed })
        } catch (e) { tell(f.name, { failed: true, say: message(e) }) }
      }
    } catch (e) { setError(message(e)) } finally { setSeeking(false) }
  }
  // A PDF chosen for an application that has none.
  const attach = useRef<HTMLInputElement>(null)
  const attachTo = useRef<number | null>(null)
  useEffect(() => {
    setContracts(null); setChosen(null); setData(null); setOpen(null); setReading([])
    if (!projectId) { setContracts([]); return }
    listContracts(projectId)
      .then((cs) => { setContracts(cs); setChosen(cs[0]?.id ?? null) })
      .catch((e) => setError(message(e)))
  }, [projectId])

  const load = useCallback(() => {
    if (!chosen) { setData(null); return }
    withRetry(() => loadContract(chosen)).then(setData).catch((e) => setError(message(e)))
  }, [chosen])
  useEffect(() => { load() }, [load])
  // A reading made by an earlier reader that the current one would better is brought up to date on its
  // own, from the PDF already on file, when the page is open on a computer (a phone does not read PDFs).
  // Reviews, corrections, ignored findings, headings and certificates stay as they are.
  useEffect(() => {
    if (!data || again || batch || working || fixing || !window.matchMedia('(min-width: 900px)').matches) return
    if (data.applications.some((a) => pdfState(a, data.applications) === 'stale' && !autoTried.current.has(a.id))) void readAll(false, true)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, again, batch])

  /** Every application: as CAzen's own arithmetic has it, and the sheet it is reviewed from. */
  const apps = useMemo(() => {
    if (!data) return []
    const history = data.applications.map((a) => ({ billed: data.billed.get(a.id) ?? new Map<string, Billed>(), rounding: a.rounding, moves: a.moves }))
    return data.applications.map((a, i) => {
      const figures: Figures = figure(data.contract, data.lines, a, history[i].billed, history.slice(0, i), data.steps)
      return { app: a, figures, ...sheetOf(a, data, figures) }
    })
  }, [data])

  const ratesOf = useCallback((i: number): Rates => {
    const a = data!.applications[i]
    return { work: [a.retainage_work ?? data!.contract.retainage_work, ...data!.steps.map((s) => s.rate)], stored: a.retainage_stored ?? data!.contract.retainage_stored }
  }, [data])
  /** The application before, by number, where it is here. */
  const beforeOf = useCallback((i: number) => {
    const n = apps[i].app.number
    const b = apps.find((x) => x.app.number === n - 1)
    return b ? { number: b.app.number, sheet: b.sheet, certified: b.app.status !== 'draft' ? b.app.certified_sum : null } : null
  }, [apps])
  const toLookAt = useCallback((i: number) => {
    const x = apps[i]
    if (x.source !== 'pdf') return 0
    const before = beforeOf(i)
    // Notes — nothing wrong in dollars — are not things to look at.
    // …nor are findings the reviewer has set aside as intended.
    const aside = new Set((x.app.review ?? x.app.pdf_read?.review)?.ignored ?? [])
    return [...checkMath(x.sheet, ratesOf(i)), ...(before ? checkCarry(x.sheet, before) : [])].filter((f) => f.kind !== 'note' && !aside.has(issueKey(f))).length
  }, [apps, beforeOf, ratesOf])

  /** Read the PDFs one after another, and file each under its own application number. */
  async function take(files: File[], replace = false) {
    if (!current) return
    const pdfs = files.filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name))
    if (!pdfs.length) { setError('Those aren’t PDFs. Drop the applications as the contractor sent them.'); return }
    setError(null)
    const base = replace ? reading.filter((r) => !pdfs.some((f) => f.name === r.name)) : reading.filter((r) => r.exists || r.failed)
    const list: Reading[] = [...base, ...pdfs.map((f) => ({ name: f.name, say: 'Waiting…' }))]
    setReading(list)
    const tell = (name: string, patch: Partial<Reading>) => setReading((rs) => rs.map((r) => (r.name === name ? { ...r, ...patch } : r)))
    let lastFiled: string | null = null
    const { payText } = await import('../lib/pdf/payText')
    for (const f of pdfs) {
      try {
        tell(f.name, { say: 'Opening…' })
        const bytes = new Uint8Array(await f.arrayBuffer())
        const progress = (p: { page: number; pages: number; reading: boolean }) => tell(f.name, { say: p.reading ? `Reading page ${p.page} of ${p.pages} from the scan…` : `Reading page ${p.page} of ${p.pages}…` })
        // Read by the layout last shown for this contractor's form, where there is one; then, the
        // number known, by the one that applies to that number if it is another.
        const apps = data?.applications ?? []
        let layout = layoutFor(apps, Infinity)
        let t = await payText(bytes, progress, layout)
        const n = Number(t.table.application ?? applicationFromName(f.name))
        if (Number.isInteger(n) && n > 0 && layoutFor(apps, n) !== layout) { layout = layoutFor(apps, n); t = await payText(bytes, progress, layout) }
        if (!t.table.pages || !t.table.rows.some((r) => r.kind === 'line')) {
          tell(f.name, { failed: true, say: whyNoSheet(t), lost: { file: f, bytes, read: t } })
          continue
        }
        const id = await fileOne(f, bytes, t.table, replace, { layoutAt: layout?.at, layoutMissed: t.layoutMissed })
        if (id) lastFiled = id
      } catch (e) { tell(f.name, { failed: true, say: message(e) }) }
    }
    // One PDF opens straight into its review; several are left in the list.
    if (pdfs.length === 1 && lastFiled) { setOpen(lastFiled); setByHand(false); setReading((rs) => rs.filter((r) => !r.done)) }
  }

  async function blank() {
    if (!data) return
    try {
      const next = (data.applications[data.applications.length - 1]?.number ?? 0) + 1
      const d = new Date()
      const id = await newApplication(data.contract.id, next, `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
      setData(await loadContract(data.contract.id)); setOpen(id); setByHand(true)
    } catch (e) { setError(message(e)) }
  }

  if (!current) {
    return (
      <section>
        <PageTitle>Pay applications</PageTitle>
        <div className="card muted">Choose a project first, on the <Link to="/">Projects</Link> page.</div>
      </section>
    )
  }

  const openAt = open ? apps.findIndex((x) => x.app.id === open) : -1
  const latest = apps.length ? apps[apps.length - 1] : null

  return (
    <section>
      {fixing && (
        <ReadSetup bytes={fixing.bytes} read={fixing.read} title={fixing.title} pick={fixing.pick}
          inherited={fixing.app ? layoutFor(data?.applications ?? [], fixing.app.number) : layoutFor(data?.applications ?? [], Infinity)}
          onKeep={keepLayout} onClose={() => setFixing(null)} />
      )}
      {openAt < 0 && (
        <div className="page-head">
          <div>
            <PageTitle>Pay applications</PageTitle>
            <p className="lead">{current.number} {current.name}{data?.contract.contractor ? ` · ${data.contract.contractor}` : ''}</p>
          </div>
        </div>
      )}

      {error && <div className="notice error">{error}</div>}

      {openAt < 0 && contracts && contracts.length > 1 && !adding && (
        <div className="pay-contracts">
          {contracts.map((c, i) => (
            <button key={c.id} className={c.id === chosen ? 'on' : ''} onClick={() => { setChosen(c.id); setOpen(null) }}>
              {c.name ?? (i === 0 ? 'Contract' : `Contract ${i + 1}`)}
            </button>
          ))}
        </div>
      )}
      {(adding || setup) && (
        <ContractSetup project={current} another={adding} onCancel={() => { setAdding(false); setSetup(false) }} onCreated={(id, name) => {
          setContracts([...(contracts ?? []), { id, name }]); setChosen(id); setOpen(null); setAdding(false); setSetup(false)
        }} />
      )}

      {openAt < 0 && contracts && !adding && !setup && (
        <>
          {latest && <Standing sheet={latest.sheet} count={apps.length} certified={apps.filter((x) => x.app.status !== 'draft').length} />}

          <DropPdfs first={!contracts.length} busy={working} onFiles={(fs) => void take(fs)} />
          {reading.length > 0 && (
            <ul className="pay-reading" aria-live="polite">
              {reading.map((r) => (
                <li key={r.name} className={r.failed ? 'failed' : r.done ? 'done' : r.exists ? 'ask' : 'busy'}>
                  <span className="pay-reading-name">{r.name}</span>
                  <span className="pay-reading-say">{r.done ? '✓ ' : ''}{r.say}</span>
                  {r.exists && (
                    <span className="pay-reading-go">
                      <button className="link" disabled={working} onClick={() => void take([r.exists!.file], true)}>Replace it with this one</button>
                      <button className="link" onClick={() => setReading((rs) => rs.filter((x) => x !== r))}>Leave it</button>
                    </span>
                  )}
                  {r.lost && (
                    <span className="pay-reading-go">
                      <button className="link" onClick={() => setFixing({ file: r.lost!.file, bytes: r.lost!.bytes, read: r.lost!.read, title: r.name })}>Show where its columns are</button>
                    </span>
                  )}
                  {(r.failed || r.done) && <button className="link" onClick={() => setReading((rs) => rs.filter((x) => x !== r))} aria-label="Dismiss">×</button>}
                </li>
              ))}
            </ul>
          )}

          {!contracts.length && !working && (
            <p className="muted small pay-first">The first application sets the contract up from its own cover sheet. <button className="link" onClick={() => setSetup(true)}>Set it up by hand instead</button></p>
          )}

          {data && apps.length > 0 && (
            <div className="card pay-list" data-help="pay-list">
              <table className="payrev-table pay-apps">
                <thead><tr><th>Application</th><th>Dated</th><th className="right">Requested</th><th className="right">Certified</th><th>Review</th>
                  <th className="pay-pdf-head">PDF{(() => {
                    const n = data.applications.filter((a) => pdfState(a, data.applications) === 'stale').length
                    return n > 1 || batch ? <button className="pay-pdf-btn stale desk-only" disabled={working || !!again} onClick={() => void readAll()}
                      title="Read every yellow application again from the PDF it already has">{batch ? `${batch.auto ? 'Bringing up to date' : 'Reading'} ${batch.done + 1} of ${batch.of}…` : `Read all ${n} again`}</button> : null
                  })()}</th></tr></thead>
                <tbody>
                  {[...apps].map((x, i) => ({ x, i })).reverse().map(({ x, i }) => {
                    const cover = coverOf(x.sheet)
                    const look = x.app.status === 'draft' ? toLookAt(i) : 0
                    const gap = i > 0 && apps[i - 1].app.number !== x.app.number - 1
                    return (
                      <tr key={x.app.id} onClick={() => { setOpen(x.app.id); setByHand(false) }} tabIndex={0}
                        onKeyDown={(e) => { if (e.key === 'Enter') { setOpen(x.app.id); setByHand(false) } }}>
                        <td><strong>{x.app.number}</strong>{gap && <span className="tag muted" title={`Application ${x.app.number - 1} isn’t in CAzen`}>{x.app.number - 1} missing</span>}</td>
                        <td>{usDate(datedOf(x.app))}</td>
                        <td className="right mono"><Money n={cover.due} /></td>
                        <td className="right mono">{x.app.certified_sum != null ? <Money n={x.app.certified_sum} /> : <span className="muted">—</span>}</td>
                        <td>
                          {x.app.status !== 'draft'
                            ? <span className="payrev-verdict ok">✓ Certified{((x.app.review ?? x.app.pdf_read?.review)?.signedPath) ? ' · signed' : ''}</span>
                            : x.source === 'hand' ? <span className="muted">Entered by hand</span>
                              : look ? <span className="payrev-verdict look">{look} to look at</span>
                                : <span className="payrev-verdict ok">Adds up — to certify</span>}
                        </td>
                        <td className="pay-pdf" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                          {(() => {
                            const path = x.app.pdf_read?.path, signed = (x.app.review ?? x.app.pdf_read?.review)?.signedPath
                            const state = pdfState(x.app, data.applications)
                            const busyHere = again === x.app.id
                            return <>
                              {state === 'none'
                                ? <button className="pay-pdf-btn none desk-only" disabled={working} title="No PDF on file for this application — click to add the contractor’s PDF"
                                    onClick={() => { attachTo.current = x.app.number; attach.current?.click() }}>No PDF</button>
                                : <button className={`pay-pdf-btn ${state}${viewing?.path === path ? ' on' : ''}`} disabled={!!opening}
                                    title={state === 'read' ? `Read from this PDF — ${x.app.pdf_read?.file ?? ''}` : 'Read by an earlier version of the reader — reading it again brings it up to date'}
                                    onClick={() => void view(path!, x.app.pdf_read?.file ?? `Application ${x.app.number}`)}>{opening === path ? 'Opening…' : 'PDF'}</button>}
                              {state === 'stale' && <button className="pay-pdf-btn stale desk-only" disabled={working || !!again} onClick={() => void readAgain(x.app)}>{busyHere ? 'Reading…' : 'Read again'}</button>}
                              {signed && <button className={`pay-pdf-btn${viewing?.path === signed ? ' on' : ''}`} disabled={!!opening} title="The certified, signed copy"
                                onClick={() => void view(signed, `Application ${x.app.number} — signed`, `${(x.app.pdf_read?.file ?? `${current.name} - Pay App ${x.app.number}`).replace(/\.pdf$/i, '')} - Signed.pdf`)}>{opening === signed ? 'Opening…' : 'Signed'}</button>}
                              {state === 'none' && <span className="muted small pay-pdf-none">No PDF</span>}
                            </>
                          })()}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {/* Reading again what is already here: every PDF, or PDFs in file storage that no application points at. */}
              <p className="pay-again desk-only">
                {data.applications.some((a) => a.pdf_read?.path) && <button className="link" disabled={working || !!again || !!batch || seeking} onClick={() => void readAll(true)}>{batch ? `Reading ${batch.done + 1} of ${batch.of}…` : 'Read every PDF again'}</button>}
                {current?.storage === 'r2' && <button className="link" disabled={working || !!again || !!batch || seeking} onClick={() => void linkStored()} title="Pay application PDFs in this project’s file storage that no application points at are read and filed">{seeking ? 'Looking…' : 'Look for PDFs already uploaded'}</button>}
              </p>
            </div>
          )}

          <input ref={attach} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f && attachTo.current != null) void replaceWith(f, attachTo.current) }} />
          {viewing && <PdfPreview key={viewing.path} bytes={viewing.bytes} title={viewing.title} flow docked onDownload={() => downloadPdf(viewing.bytes, viewing.name)}
            zones={(() => {
              // The contractor's PDF, or its signed copy (the same pages): where each figure was read.
              const of = apps.find((x) => x.source === 'pdf' && (x.app.pdf_read?.path === viewing.path || (x.app.review ?? x.app.pdf_read?.review)?.signedPath === viewing.path))
              return of ? zonesOf(of.sheet) : undefined
            })()}
            onZone={(() => {
              // The contractor's PDF of an application not yet certified: a zone can be moved from here.
              const app = data?.applications.find((a) => a.pdf_read?.path === viewing.path && a.status === 'draft')
              return app && !again ? (tag?: { kind: 'col' | 'cover'; key: string }) => void showWhere(app, tag as Tag | undefined) : undefined
            })()}
            onClose={() => setViewing(null)} />}

          {data && latest && (
            <details className="pay-more">
              <summary>Schedule, trades and retainage</summary>
              <AgainstTheSchedule data={data} figures={latest.figures} sheet={latest.source === 'pdf' ? latest.sheet.rows : undefined} />
              <ByTrade sheet={latest.sheet} />
              <Retainage data={data} figures={latest.figures} onChanged={load} onTrouble={setError} />
            </details>
          )}
          {data && (
            <p className="pay-foot muted small">
              <button className="link desk-only" onClick={() => void blank()}>Enter an application by hand</button>
              <button className="link desk-only" onClick={() => setAdding(true)}>Add another contract</button>
            </p>
          )}
        </>
      )}

      {data && openAt >= 0 && (() => {
        const x = apps[openAt]
        const before = beforeOf(openAt)
        const lastOne = data.applications[data.applications.length - 1]?.id === x.app.id
        if (byHand && x.source === 'hand') {
          return (
            <>
              <div className="payrev-top"><button className="link" onClick={() => setByHand(false)}>← Back to the review</button></div>
              <OneApplication data={data} index={openAt} figures={x.figures} onChanged={load}
                onRemoved={() => { setOpen(null); load() }} onTrouble={setError} />
            </>
          )
        }
        return (
          <>
            {reading.some((r) => !r.done) && (
              <ul className="pay-reading" aria-live="polite">
                {reading.filter((r) => !r.done).map((r) => (
                  <li key={r.name} className={r.failed ? 'failed' : r.other ? 'ask' : 'busy'}>
                    <span className="pay-reading-name">{r.name}</span><span className="pay-reading-say">{r.say}</span>
                    {r.other && (
                      <span className="pay-reading-go">
                        <button className="link" onClick={() => void replaceWith(r.other!.file, r.other!.number, true)}>It is Application {r.other.number}</button>
                        <button className="link" onClick={() => setReading((rs) => rs.filter((y) => y !== r))}>Leave it</button>
                      </span>
                    )}
                    {r.failed && <button className="link" onClick={() => setReading((rs) => rs.filter((y) => y !== r))} aria-label="Dismiss">×</button>}
                  </li>
                ))}
              </ul>
            )}
            <PayReview project={current} contractor={data.contract.contractor} app={x.app} sheet={x.sheet} source={x.source}
              before={before} missingBefore={!before && x.app.number > 1 && x.source === 'pdf' ? x.app.number - 1 : null}
              rates={ratesOf(openAt)} last={lastOne}
              onChanged={load} onRemoved={() => { setOpen(null); load() }} onBack={() => setOpen(null)} onTrouble={setError}
              onSetup={(pick) => void showWhere(x.app, pick)} settingUp={again === x.app.id}
              marks={headMarks(apps.filter((y) => y.app.number < x.app.number).sort((a, b) => a.app.number - b.app.number).map((y) => y.app.review ?? y.app.pdf_read?.review))}
              prev={openAt > 0 ? { number: apps[openAt - 1].app.number, go: () => { setOpen(apps[openAt - 1].app.id); setByHand(false) } } : null}
              next={openAt < apps.length - 1 ? { number: apps[openAt + 1].app.number, go: () => { setOpen(apps[openAt + 1].app.id); setByHand(false) } } : null}
              onReplace={(f) => void replaceWith(f, x.app.number)} onByHand={() => setByHand(true)} />
          </>
        )
      })()}
    </section>
  )

  /** Another PDF for the application that is open: it has to be that application's. */
  async function replaceWith(f: File, number: number, anyway = false) {
    if (!current || !chosen) return
    setError(null)
    setReading([{ name: f.name, say: 'Opening…' }])
    const tell = (patch: Partial<Reading>) => setReading((rs) => rs.map((r) => (r.name === f.name ? { ...r, ...patch } : r)))
    try {
      const { payText } = await import('../lib/pdf/payText')
      const bytes = new Uint8Array(await f.arrayBuffer())
      const layout = layoutFor(data?.applications ?? [], number)
      const t = await payText(bytes, (p) => tell({ say: p.reading ? `Reading page ${p.page} of ${p.pages} from the scan…` : `Reading page ${p.page} of ${p.pages}…` }), layout)
      if (!t.table.pages) { tell({ failed: true, say: whyNoSheet(t) }); return }
      // A number read off the PDF that is not this application's: the reading may be wrong, so it is asked, not refused.
      if (!anyway && t.table.application && Number(t.table.application) !== number) { tell({ other: { file: f, number }, say: `This PDF reads as Application ${t.table.application}; the one open is Application ${number}.` }); return }
      await fileApplication(current, chosen, { ...t.table, application: String(number) }, bytes, f.name, true, undefined, { layoutAt: layout?.at, layoutMissed: t.layoutMissed })
      setReading([])
      setData(await loadContract(chosen))
    } catch (e) { tell({ failed: true, say: message(e) }) }
  }
}

/** Where the contract stands, as the latest application has it. */
function Standing({ sheet, count, certified }: { sheet: Sheet; count: number; certified: number }) {
  const c = coverOf(sheet)
  const pct = c.contractSum > 0 ? (c.completedAndStored / c.contractSum) * 100 : 0
  return (
    <div className="card pay-summary">
      <div className="pay-figures">
        <Figure label="Contract sum to date" value={money(c.contractSum)}
          note={c.changeOrders ? `${money(c.originalSum ?? c.contractSum - c.changeOrders)} original + ${money(c.changeOrders)} in change orders` : 'no change orders'} />
        <Figure label="Earned to date" value={money(c.earnedLessRetainage)} note={`${percent(pct)} of the contract completed, less retainage`} />
        <Figure label="Left to pay" value={money(c.contractSum - c.earnedLessRetainage)} note="including retainage still held" />
        <Figure label="Retainage held" value={money(c.retainageTotal)} note={c.completedAndStored > 0 ? `${percent((c.retainageTotal / c.completedAndStored) * 100)} of the work to date` : undefined} />
      </div>
      <div className="pay-bar" role="img" aria-label={`${percent(pct)} complete`}><span style={{ width: `${Math.min(100, pct)}%` }} /></div>
      <p className="muted small">{count} {count === 1 ? 'application' : 'applications'}, {certified} certified.</p>
    </div>
  )
}

/** Where PDFs are dropped: one, or many at once. */
function DropPdfs({ first, busy, onFiles }: { first: boolean; busy: boolean; onFiles: (f: File[]) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <>
      <div className={`drop-spot pay-drop desk-only${over ? ' over' : ''}${busy ? ' busy' : ''}`} data-help="pay-new"
        role="button" tabIndex={0} aria-label="Drop the contractor’s pay application PDFs here, or choose them"
        onClick={() => { if (!busy) file.current?.click() }}
        onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !busy) { e.preventDefault(); file.current?.click() } }}
        onDragOver={(e) => { e.preventDefault(); if (!busy) setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) onFiles(Array.from(e.dataTransfer.files)) }}>
        {busy
          ? <span role="status">Reading…</span>
          : <><strong>{first ? 'Drop the contractor’s first pay application here' : 'Drop pay application PDFs here'}</strong>
            <span className="muted small">or click to choose — one or several, printed or scanned. Each is filed under its own application number.</span></>}
      </div>
      <input ref={file} type="file" accept="application/pdf,.pdf" multiple hidden onChange={(e) => { onFiles(Array.from(e.target.files ?? [])); e.target.value = '' }} />
    </>
  )
}

/** What each line still stands to collect: the balance to finish plus what is held back on it. */
function ByTrade({ sheet }: { sheet: Sheet }) {
  const rows = sheet.rows.filter((r) => r.C > 0).map((r) => ({ r, owed: r.H + (r.I ?? 0) })).sort((a, b) => b.owed - a.owed)
  return (
    <div className="card">
      <h3>By line</h3>
      <p className="muted small">What each line still stands to collect: the balance to finish plus everything held back on what is already done.</p>
      <table className="pay-trades">
        <thead><tr>
          <th>Item</th><th className="right">Scheduled</th><th className="right">Done</th><th>Progress</th>
          <th className="right">Balance</th><th className="right">Retainage held</th><th className="right">Still owed</th>
        </tr></thead>
        <tbody>
          {rows.map(({ r, owed }, i) => (
            <tr key={i}>
              <td className="pay-trade-name">{r.item ? <span className="mono pay-item">{r.item}</span> : null}{r.name}</td>
              <td className="right mono" data-label="Scheduled"><Money n={r.C} /></td>
              <td className="right mono" data-label="Done"><Money n={r.G} /></td>
              <td className="pay-progress" data-label="Progress">
                <span className="pay-bar small"><span style={{ width: `${Math.min(100, (r.G / r.C) * 100)}%` }} /></span>
                <span className="muted small">{roughPercent((r.G / r.C) * 100)}</span>
              </td>
              <td className="right mono" data-label="Balance"><Money n={r.H} /></td>
              <td className="right mono" data-label="Retainage held"><Money n={r.I ?? 0} /></td>
              <td className="right mono" data-label="Still owed"><Money n={owed} strong /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
