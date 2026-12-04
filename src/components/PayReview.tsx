import { useEffect, useMemo, useRef, useState } from 'react'
import { ConfirmDelete } from './ConfirmDelete'
import { CertifyPdf } from './CertifyPdf'
import { Money } from './Money'
import { PdfPreview } from './PdfPreview'
import { useAuth } from '../lib/auth'
import { usDate } from '../lib/dates'
import { message, withRetry } from '../lib/errors'
import { deleteStoredFiles, downloadPdf, putFile, readFile, safeName, SECTIONS } from '../lib/files'
import { money, percent } from '../lib/money'
import type { Application } from '../lib/payapps'
import { removeApplication, setReview as keepReview } from '../lib/payappsDb'
import {
  billedLines, certifiedAmount, checkCarry, checkMath, coverOf, explanation, placesOf, rowKey, scheduleChanges, sectionsOf, storedLines,
  type Before, type Issue, type Place, type Rates, type Review, type Sheet,
} from '../lib/payReview'
import type { Project } from '../lib/types'

/**
 * One application for payment, reviewed.
 *
 * Three things, top to bottom: whether the contractor's figures add up and carry on from the last
 * application; the lines being billed this period, each with how far along it says it is, to set
 * against what was seen on site; and the amount to certify. Certifying writes the amount, the
 * reviewer's signature and the date on the contractor's own PDF.
 */
export function PayReview({ project, contractor, app, sheet, source, before, missingBefore, rates, last, onChanged, onRemoved, onBack, onTrouble, onReplace, onByHand, onSetup, settingUp, prev, next }: {
  /** Show the app where this contractor's form keeps things — offered only when something about the reading looks off. */
  onSetup?: () => void
  settingUp?: boolean
  /** The applications either side of this one, to step through them. */
  prev?: { number: number; go: () => void } | null
  next?: { number: number; go: () => void } | null
  project: Project
  contractor: string | null
  app: Application
  sheet: Sheet
  /** Read from the contractor's PDF, or entered by hand. */
  source: 'pdf' | 'hand'
  /** The application before this one, where CAzen has it. */
  before: Before | null
  /** The number of the application before, when it is not in CAzen. */
  missingBefore: number | null
  rates: Rates
  /** Only the last application can be deleted. */
  last: boolean
  onChanged: () => void
  onRemoved: () => void
  onBack: () => void
  onTrouble: (m: string) => void
  /** Put another PDF in this application's place. */
  onReplace: (f: File) => void
  /** Open the figures to be typed, for an application with no PDF. */
  onByHand?: () => void
}) {
  const { session } = useAuth()
  const certified = app.status !== 'draft'
  const cover = useMemo(() => coverOf(sheet), [sheet])
  const math = useMemo(() => checkMath(sheet, rates), [sheet, rates])
  const carry = useMemo(() => (before ? checkCarry(sheet, before) : []), [sheet, before])
  const changes = useMemo(() => (before ? scheduleChanges(sheet, before.sheet) : null), [sheet, before])
  const billed = useMemo(() => billedLines(sheet, before?.sheet), [sheet, before])
  const found = [...math, ...carry]
  // What needs looking at, and what is only worth knowing (no dollar is wrong).
  const issues = found.filter((i) => i.kind !== 'note')
  const notes = found.filter((i) => i.kind === 'note')
  // Something about the reading looks off: a sum that does not hold, a row or a cover figure not
  // made out, or a layout that did not fit. Only then is showing the app where things are offered.
  const readOff = issues.some((i) => i.kind === 'math' || i.kind === 'read') || !!app.pdf_read?.layoutMissed
    || (source === 'pdf' && (['contractSum', 'completedAndStored', 'due'] as const).some((k) => app.pdf_read?.g702?.[k] == null))
  const inStorage = useMemo(() => storedLines(sheet, before?.sheet), [sheet, before])
  // The sheet's own headings — scopes, change orders — where it has them.
  const sections = useMemo(() => sectionsOf(sheet), [sheet])
  const [openSection, setOpenSection] = useState<number | null>(null)
  // Rows whose scheduled value is new or changed since the application before.
  const changedRows = useMemo(() => new Set([...(changes?.changed.map((c) => c.row) ?? []), ...(changes?.added ?? [])].map((r) => sheet.rows.indexOf(r))), [changes, sheet])

  // What the reviewer has decided so far; kept as it changes.
  // (Read from beside the PDF's figures where the database has no review column yet.)
  // (The column, wherever the database has it — an empty one there means no review, not "look beside the PDF".)
  const stored = app.review ?? app.pdf_read?.review ?? {}
  const [review, setReview] = useState<Review>(stored)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setReview(stored) }, [app.id, app.review, app.pdf_read?.review])
  const [typing, setTyping] = useState<Record<string, string>>({})
  const save = async (next: Review) => {
    setReview(next)
    try { await keepReview(app, next); onChanged() } catch (e) { onTrouble(message(e)) }
  }
  const cert = useMemo(() => certifiedAmount(sheet, review, rates.work[0] ?? 0), [sheet, review, rates])
  const marked = new Map(cert.lines.map((l) => [rowKey(l.row), l]))
  const setObserved = (key: string, text: string, askedPct: number) => {
    setTyping((t) => { const n = { ...t }; delete n[key]; return n })
    const n = Number(text.replace('%', '').trim())
    const observed = { ...(review.observed ?? {}) }
    if (text.trim() === '' || !Number.isFinite(n) || n >= askedPct - 0.005) delete observed[key]
    else observed[key] = Math.max(0, n)
    if (JSON.stringify(observed) !== JSON.stringify(review.observed ?? {})) void save({ ...review, observed, amount: null })
  }

  // The contractor's PDF, beside the review.
  const pdfPath = app.pdf_read?.path
  const [bytes, setBytes] = useState<Uint8Array | null>(null)
  const [showing, setShowing] = useState<{ bytes: Uint8Array; page: number; title: string; marks?: Place[]; ask: number } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  useEffect(() => { setBytes(null); setShowing(null) }, [app.id, pdfPath])
  useEffect(() => {
    document.documentElement.classList.toggle('pdf-docked', !!showing)
    return () => document.documentElement.classList.remove('pdf-docked')
  }, [showing])
  async function pdfBytes(): Promise<Uint8Array | null> {
    if (bytes) return bytes
    if (!pdfPath) return null
    setBusy('Opening the PDF…')
    try { const b = await readFile(project, pdfPath); setBytes(b); return b } catch (e) { onTrouble(message(e)); return null } finally { setBusy(null) }
  }
  async function show(page = 1, marks?: Place[]) {
    const b = await pdfBytes()
    if (b) setShowing((was) => ({ bytes: b, page, title: app.pdf_read?.file ?? `Application ${app.number}`, marks, ask: (was?.ask ?? 0) + 1 }))
  }
  /** The PDF opened where an issue shows, with what it is about highlighted. */
  const showIssue = (i: Issue) => { const at = placesOf(i, sheet); void show(at[0]?.page ?? i.page ?? 1, at) }
  async function showSigned() {
    if (!review.signedPath) return
    setBusy('Opening the PDF…')
    try { const b = await readFile(project, review.signedPath); setShowing((was) => ({ bytes: b, page: 1, title: signedName, ask: (was?.ask ?? 0) + 1 })) } catch (e) { onTrouble(message(e)) } finally { setBusy(null) }
  }

  // Certifying.
  const [signing, setSigning] = useState<Uint8Array | null>(null)
  const signedName = `${(app.pdf_read?.file ?? `${project.name} - Pay App ${app.number}`).replace(/\.pdf$/i, '')} - Signed.pdf`
  const download = downloadPdf
  const who = (session?.user.user_metadata?.full_name as string | undefined) || session?.user.email || ''
  async function record(amount: number, signedPath?: string, then: () => void = () => {}) {
    const today = new Date()
    const signedOn = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    const next: Review = { ...review, amount, ...(signedPath ? { signedPath } : {}), signedBy: who, signedOn }
    await withRetry(() => keepReview(app, next, { status: 'certified', certified_sum: amount }))
    setReview(next)
    then()
    onChanged()
  }
  async function startCertify() {
    if (source !== 'pdf' || !pdfPath) { try { await record(cert.amount) } catch (e) { onTrouble(message(e)) } return }
    const b = await pdfBytes()
    if (b) { setShowing(null); setSigning(b) }
  }
  async function certify(signed: Uint8Array, amount: number) {
    // Kept with the project and recorded first, downloaded after: on an iPhone a download starting
    // cuts off whatever requests are under way, and the certificate was left unrecorded. The
    // download still happens whatever becomes of the rest, so the signed PDF is always in hand.
    let handed = false
    const hand = () => { if (!handed) { handed = true; download(signed, signedName) } }
    try {
      let path: string | undefined
      try {
        path = await withRetry(() => putFile(project, signed, `${project.id}/payapps/${app.id}-signed-${Date.now().toString(36)}.pdf`, {
          dirs: [SECTIONS.payApps, `Application ${app.number}`], name: safeName(signedName.replace(/\.pdf$/i, '')) + '.pdf',
        }))
      } catch (e) { onTrouble(`The signed PDF was downloaded but couldn’t be kept with the project: ${message(e)}`) }
      await record(amount, path, hand)
      setSigning(null)
    } finally { hand() }
  }
  const [undoing, setUndoing] = useState(false)
  async function uncertify() {
    try {
      const next: Review = { ...review }
      delete next.signedPath; delete next.signedBy; delete next.signedOn
      await keepReview(app, next, { status: 'draft', certified_sum: null })
      // The signed copy kept with the project is of a certificate that no longer stands.
      if (review.signedPath) await deleteStoredFiles(project, [review.signedPath]).catch(() => { /* left in storage */ })
      setReview(next); setUndoing(false); onChanged()
    } catch (e) { onTrouble(message(e)) }
  }
  const [deleting, setDeleting] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const [all, setAll] = useState(false)
  const [coverOpen, setCoverOpen] = useState(false)
  // Left and right arrows step between applications, when nothing is being typed.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || signing || (e.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable]')) return
      if (e.key === 'ArrowLeft' && prev) prev.go()
      if (e.key === 'ArrowRight' && next) next.go()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [prev, next, signing])

  const pctDone = cover.contractSum > 0 ? (cover.completedAndStored / cover.contractSum) * 100 : 0
  // What is billed this period: the lines that moved, as work and as newly stored material.
  const billedNow = billed.reduce((n, p) => n + p.asked, 0)
  const storedNow = billed.reduce((n, p) => n + Math.max(0, p.asked - p.row.E), 0)
  const workNow = billedNow - storedNow
  const flagged = new Set(found.flatMap((i) => i.rows ?? []))
  const sectionHead = new Set(sections.map((x) => x.heading).filter((x): x is number => x != null))
  const asked = (app.pdf_read?.appliedOn ?? app.applied_on) || app.period_to

  return (
    <div className="payrev">
      <div className="payrev-top">
        <span className="payrev-nav">
          <button className="link" onClick={onBack}>← All applications</button>
          <button className="link" disabled={!prev} onClick={prev?.go} title={prev ? `Application ${prev.number}` : 'This is the first application'}>‹ Previous pay app</button>
          <button className="link" disabled={!next} onClick={next?.go} title={next ? `Application ${next.number}` : 'This is the latest application'}>Next pay app ›</button>
        </span>
        <span className="payrev-tools">
          {busy && <span className="muted small" role="status">{busy}</span>}
          {pdfPath && <button className="link" onClick={() => void show(1)}>View the PDF</button>}
          {!certified && <button className="link desk-only" onClick={() => file.current?.click()}>{pdfPath ? 'Replace the PDF' : 'Read it from a PDF'}</button>}
          {source === 'hand' && onByHand && <button className="link desk-only" onClick={onByHand}>{certified ? 'See the full sheet' : 'Edit the figures'}</button>}
          <button className="link danger-link" disabled={!last} onClick={() => setDeleting(true)}
            title={last ? 'Delete this application' : 'Only the last application can be deleted'}>Delete</button>
          <input ref={file} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onReplace(f) }} />
        </span>
      </div>

      {deleting && (
        <ConfirmDelete what={`Application ${app.number}`}
          detail={`${certified ? 'Certified. ' : ''}Its figures and its review go with it${pdfPath || review.signedPath ? `, and so ${pdfPath && review.signedPath ? 'do its PDFs (the contractor’s and the signed one)' : 'does its PDF'} in CAzen’s file storage` : ''}.`}
          folderOption={!!(pdfPath || review.signedPath)} projectId={project.id}
          onCancel={() => setDeleting(false)}
          onConfirm={async (alsoFolder) => {
            await removeApplication(app.id)
            // The application is gone; its PDFs are only taking up room. A file that won't go is said, not fatal.
            const paths = [pdfPath, review.signedPath].filter((x): x is string => !!x)
            if (paths.length) await deleteStoredFiles(project, paths, alsoFolder).catch((e) => onTrouble(`Application ${app.number} was deleted, but its PDF couldn’t be removed from file storage: ${message(e)}`))
            setDeleting(false); onRemoved()
          }} />
      )}

      <div className="card payrev-head">
        <div className="payrev-title">
          <h2>Application {app.number}</h2>
          <span className="muted">{[contractor, asked ? `dated ${usDate(asked)}` : null, source === 'hand' ? 'entered by hand' : null].filter(Boolean).join(' · ')}</span>
          {certified && <span className="tag">Certified</span>}
          {source === 'pdf' && <button className="link payrev-cover-toggle" aria-expanded={coverOpen} onClick={() => setCoverOpen(!coverOpen)}>{coverOpen ? 'Hide the cover sheet' : 'Show the cover sheet'}</button>}
        </div>
        {coverOpen && source === 'pdf' && <CoverSheet sheet={sheet} onShow={pdfPath ? () => void show(app.pdf_read?.certAt?.page ?? 1) : undefined} />}
        <div className="payrev-figures">
          <div className="payrev-ask">
            <span className="pay-figure-label">Contractor asks</span>
            <strong>{money(cover.due)}</strong>
            {billedNow > 0 && Math.abs(billedNow - cover.due) >= 0.005 && billedNow > cover.due && (
              <span className="muted small">{money(billedNow)} billed less {money(billedNow - cover.due)} retainage</span>
            )}
          </div>
          <div className="pay-figure">
            <span className="pay-figure-label">Billed this period</span>
            <strong className="pay-figure-value">{money(billedNow)}</strong>
            <span className="muted small">{storedNow >= 0.005 ? `${money(workNow)} work + ${money(storedNow)} stored material` : 'work in place'}</span>
          </div>
          <div className="pay-figure">
            <span className="pay-figure-label">Retainage held</span>
            <strong className="pay-figure-value">{money(cover.retainageTotal)}</strong>
            <span className="muted small">{cover.completedAndStored > 0 ? `${percent((cover.retainageTotal / cover.completedAndStored) * 100)} of the work to date` : ' '}</span>
          </div>
          <div className="pay-figure">
            <span className="pay-figure-label">Job to date</span>
            <strong className="pay-figure-value">{percent(pctDone)}</strong>
            <span className="pay-bar small" role="img" aria-label={`${percent(pctDone)} complete`}><span style={{ width: `${Math.min(100, pctDone)}%` }} /></span>
            <span className="muted small">{money(cover.completedAndStored)} of {money(cover.contractSum)}</span>
          </div>
        </div>
      </div>

      {/* 1 — the math */}
      <div className={`card payrev-step ${issues.length ? 'look' : 'ok'}`} data-help="pay-math">
        <div className="payrev-step-head">
          <span className="payrev-n">1</span>
          <h3>The math</h3>
          <span className={`payrev-verdict ${issues.length ? 'look' : 'ok'}`}>
            {source === 'hand' ? 'Worked out by CAzen' : issues.length ? `${issues.length} to look at` : '✓ Adds up'}
          </span>
          <span className="muted small">
            {source === 'pdf' && notes.length > 0 && (notes.length === 1 ? '1 note' : `${notes.length} notes`)}
          </span>
        </div>
        {source === 'pdf' && !issues.length && (
          <p className="muted small">{notes.length ? 'The money adds up on every row and on the cover sheet' : 'Every row, the column totals and the cover sheet agree'}{before ? `, and it carries on from Application ${before.number}` : ''}.</p>
        )}
        {found.length > 0 && (
          <ul className="payrev-issues">
            {[...issues, ...notes].map((i, k) => (
              <li key={k} className={i.kind}>
                <span>{i.text}{i.detail && <span className="payrev-detail">{i.detail}</span>}</span>
                {pdfPath && <button className="link" onClick={() => showIssue(i)}>Show on the PDF</button>}
              </li>
            ))}
          </ul>
        )}
        {source === 'pdf' && pdfPath && onSetup && !certified && readOff && (
          <p className="payrev-setup">
            <span className="muted small">{app.pdf_read?.layoutMissed ? 'The layout shown on an earlier application didn’t fit this PDF, so it was read without it.' : 'The contractor’s sums, or the form read wrong?'}</span>
            <button className="link" disabled={settingUp} onClick={onSetup}>{settingUp ? 'Opening the PDF…' : 'Show where things are on this form'}</button>
          </p>
        )}
        {missingBefore != null && (
          <p className="muted small">Application {missingBefore} isn’t in CAzen, so “from previous” and line 7 weren’t checked against it. Add its PDF on the Pay applications page and they will be.</p>
        )}
        {changes && before && (
          <details className="payrev-changes">
            <summary>
              Schedule of values changed since Application {before.number}
              {Math.abs(changes.total - changes.totalWas) >= 0.005 ? ` — total ${money(changes.totalWas)} → ${money(changes.total)}` : ' — same total'}
            </summary>
            <table className="payrev-table">
              <tbody>
                {changes.changed.map(({ row, was }) => (
                  <tr key={`c${rowKey(row)}`}><td className="mono payrev-item">{row.item}</td><td>{row.name}</td><td className="right mono">{money(was)} → {money(row.C)}</td></tr>
                ))}
                {changes.added.map((row) => (
                  <tr key={`a${rowKey(row)}`}><td className="mono payrev-item">{row.item}</td><td>{row.name} <span className="tag">new</span></td><td className="right mono">{money(row.C)}</td></tr>
                ))}
                {changes.removed.map((row) => (
                  <tr key={`r${rowKey(row)}`}><td className="mono payrev-item">{row.item}</td><td>{row.name} <span className="tag muted">gone</span></td><td className="right mono">was {money(row.C)}</td></tr>
                ))}
              </tbody>
            </table>
          </details>
        )}
      </div>

      {/* 2 — what is being billed */}
      <div className="card payrev-step" data-help="pay-progress">
        <div className="payrev-step-head">
          <span className="payrev-n">2</span>
          <h3>Billed this period</h3>
          <span className="muted small">{billed.length ? `${billed.length} of ${sheet.rows.length} lines` : 'nothing billed'}</span>
        </div>
        {billed.length > 0 && (
          <>
            {!certified && <p className="muted small">Is each line as far along as it says? Type a lower % to certify less on a line.</p>}
            <table className="payrev-table payrev-billed">
              <thead><tr>
                <th>Item</th><th>Description</th><th className="right">Scheduled</th><th className="right">This period</th>
                <th>Progress</th><th className="right">Says</th><th className="right">Certify at</th>
              </tr></thead>
              <tbody>
                {billed.map((p) => {
                  const key = rowKey(p.row)
                  const cut = marked.get(key)
                  const shown = typing[key] ?? (review.observed?.[key] != null ? String(review.observed[key]) : '')
                  return (
                    <tr key={key} className={`${cut ? 'cut' : ''}${flagged.has(p.index) ? ' flagged' : ''}`}>
                      <td className="mono payrev-item">{p.row.item}</td>
                      <td className="payrev-name">{p.row.name}{p.row.F > 0 && <span className="tag payrev-stored-tag" title="Stored material, not yet in the work">{money(p.row.F)} stored</span>}</td>
                      <td className="right mono" data-label="Scheduled"><Money n={p.row.C} /></td>
                      <td className="right mono" data-label="This period"><Money n={p.asked} strong /></td>
                      <td className="payrev-progress" data-label="Progress">
                        <span className="payrev-bar" role="img" aria-label={`${percent(p.before)} before, ${percent(p.now)} with this application`}>
                          <span className="was" style={{ width: `${Math.max(0, Math.min(100, p.before))}%` }} />
                          <span className="now" style={{ left: `${Math.max(0, Math.min(100, p.before))}%`, width: `${Math.max(0, Math.min(100, p.now) - Math.max(0, Math.min(100, p.before)))}%` }} />
                        </span>
                      </td>
                      <td className="right mono payrev-says" data-label="Says">{percent(p.before) === '—' ? '0%' : percent(p.before)} → <strong>{percent(p.now)}</strong></td>
                      <td className="right payrev-at" data-label="Certify at">
                        {certified
                          ? <span className="mono">{cut ? percent(cut.pct) : percent(p.now)}</span>
                          : <input className="cell mono right" inputMode="decimal" value={shown} placeholder={percent(p.now)}
                              aria-label={`Percent complete to certify for ${p.row.name}`}
                              onChange={(e) => setTyping((t) => ({ ...t, [key]: e.target.value }))}
                              onBlur={(e) => setObserved(key, e.target.value, p.now)}
                              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />}
                        {cut && <span className="payrev-cut">−{money(cut.cut)}</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </>
        )}
        {inStorage.length > 0 && (
          <div className="payrev-stored" data-help="pay-stored">
            <h4>Stored materials <span className="muted small">{(() => { const n = inStorage.filter((x) => x.now > 0); return n.length ? `${money(n.reduce((a, x) => a + x.now, 0))} in storage on ${n.length === 1 ? 'one line' : `${n.length} lines`}` : 'none in storage now' })()}</span></h4>
            <table className="payrev-table">
              <thead><tr><th>Item</th><th>Description</th>{before && <th className="right">Stored on {before.number}</th>}<th className="right">Stored now</th><th>Since the last application</th>{pdfPath && <th />}</tr></thead>
              <tbody>
                {inStorage.map((x) => (
                  <tr key={x.index} className={x.now > 0 ? 'in' : 'out'}>
                    <td className="mono payrev-item">{x.row.item}</td>
                    <td>{x.row.name}</td>
                    {before && <td className="right mono"><Money n={x.was} /></td>}
                    <td className="right mono"><Money n={x.now} strong={x.now > 0} /></td>
                    <td>{!before ? 'In storage'
                      : x.change === 'new' ? <span className="payrev-stored-new">Newly stored</span>
                        : x.change === 'more' ? <span className="payrev-stored-new">{money(x.now - x.was)} more stored</span>
                          : x.change === 'same' ? 'Still in storage'
                            : x.change === 'less' ? `${money(x.was - x.now)} out of storage`
                              : 'No longer stored — now counted as work completed'}</td>
                    {pdfPath && <td className="payrev-show">{x.row.at && x.row.page && <button className="link" onClick={() => void show(x.row.page!, [{ page: x.row.page!, x: Math.max(0, x.row.at!.x - 0.008), y: Math.max(0, x.row.at!.y - 0.008), w: x.row.at!.w + 0.016, h: x.row.at!.h + 0.016 }])}>Show on the PDF</button>}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {sections.length > 0 && (
          <div className="payrev-sections" data-help="pay-sections">
            {sections.map((sec, k) => {
              const pct = sec.scheduled > 0 ? (sec.toDate / sec.scheduled) * 100 : 0
              const now = billed.filter((p) => sec.rows.includes(p.index)).reduce((n, p) => n + p.asked, 0)
              const was = sec.scheduled > 0 ? ((sec.toDate - now) / sec.scheduled) * 100 : 0
              const isOpen = openSection === k
              return (
                <div key={k} className={`payrev-section${isOpen ? ' open' : ''}`}>
                  <button className="payrev-section-head" aria-expanded={isOpen} onClick={() => setOpenSection(isOpen ? null : k)}
                    title={isOpen ? 'Close' : 'Show its lines'}>
                    <span className="payrev-section-arrow" aria-hidden="true">{isOpen ? '▴' : '▾'}</span>
                    <span className="payrev-section-name">{sec.name || 'Other lines'}</span>
                    <span className="payrev-section-pct">{percent(pct) === '—' ? '0%' : percent(Math.round(pct * 10) / 10)}</span>
                    <span className="payrev-bar"><span className="was" style={{ width: `${Math.max(0, Math.min(100, was))}%` }} /><span className="now" style={{ left: `${Math.max(0, Math.min(100, was))}%`, width: `${Math.max(0, Math.min(100, pct) - Math.max(0, Math.min(100, was)))}%` }} /></span>
                    <span className="muted small">{money(sec.toDate)} of {money(sec.scheduled)}{now ? ` · ${money(now)} this period` : ''}</span>
                  </button>
                  {isOpen && (
                    <table className="payrev-table payrev-section-lines">
                      <tbody>
                        {sec.rows.map((i) => { const r = sheet.rows[i]; return (
                          <tr key={i} className={r.E || r.F ? 'moved' : ''}>
                            <td className="mono payrev-item">{r.item}</td><td>{r.name}</td>
                            <td className="right mono"><Money n={r.G} /> <span className="muted">of</span> <Money n={r.C} /></td>
                            <td className="right mono">{r.C > 0 ? percent((r.G / r.C) * 100) === '—' ? '0%' : percent((r.G / r.C) * 100) : '—'}</td>
                          </tr>
                        ) })}
                      </tbody>
                    </table>
                  )}
                </div>
              )
            })}
          </div>
        )}
        <button className="link payrev-all" onClick={() => setAll(!all)}>{all ? 'Hide the full sheet' : `Show all ${sheet.rows.length} lines`}</button>
        {all && (
          <div className="payrev-sheet">
            {changedRows.size > 0 && before && <p className="muted small"><span className="payrev-key changed" /> scheduled value new or changed since Application {before.number}</p>}
            <table className="payrev-table">
              <thead><tr>
                <th>Item</th><th>Description</th><th className="right">Scheduled</th><th className="right">Previous</th><th className="right">This period</th>
                <th className="right">Stored</th><th className="right">To date</th><th className="right">%</th><th className="right">Balance</th><th className="right">Retainage</th>
              </tr></thead>
              <tbody>
                {sheet.rows.map((r, i) => sectionHead.has(i) ? (
                  <tr key={i} className="payrev-sheet-head">
                    <td className="mono payrev-item">{r.item}</td>
                    <td colSpan={9}>{r.name}{(() => { const sec = sections.find((x) => x.heading === i); return sec && sec.scheduled > 0 ? <span className="muted"> — {money(sec.toDate)} of {money(sec.scheduled)}, {percent(Math.round((sec.toDate / sec.scheduled) * 1000) / 10)}</span> : null })()}</td>
                  </tr>
                ) : (
                  <tr key={i} className={`${flagged.has(i) ? 'flagged' : ''}${r.E || r.F ? ' moved' : ''}${changedRows.has(i) ? ' changed' : ''}`}
                    title={changedRows.has(i) && before ? `Scheduled value new or changed since Application ${before.number}` : undefined}>
                    <td className="mono payrev-item">{r.item}</td><td className="payrev-name">{r.name}</td>
                    <td className="right mono"><Money n={r.C} /></td><td className="right mono"><Money n={r.D} /></td>
                    <td className="right mono"><Money n={r.E} /></td><td className="right mono"><Money n={r.F} /></td>
                    <td className="right mono"><Money n={r.G} /></td><td className="right mono">{r.C > 0 ? percent((r.G / r.C) * 100) : '—'}</td>
                    <td className="right mono"><Money n={r.H} /></td><td className="right mono"><Money n={r.I ?? 0} /></td>
                  </tr>
                ))}
              </tbody>
              {sheet.total && (
                <tfoot><tr>
                  <td /><td>Grand total, as printed</td>
                  {(['C', 'D', 'E', 'F', 'G'] as const).map((k) => <td key={k} className="right mono"><Money n={sheet.total![k] ?? 0} /></td>)}
                  <td className="right mono">{percent(pctDone)}</td>
                  <td className="right mono"><Money n={sheet.total.H ?? 0} /></td><td className="right mono"><Money n={sheet.total.I ?? cover.retainageTotal} /></td>
                </tr></tfoot>
              )}
            </table>
          </div>
        )}
      </div>

      {/* 3 — certify */}
      <div className="card payrev-step" data-help="pay-certify">
        <div className="payrev-step-head">
          <span className="payrev-n">3</span>
          <h3>Certify</h3>
        </div>
        {certified ? (
          <>
            <div className="payrev-certify">
              <div className="payrev-ask">
                <span className="pay-figure-label">Amount certified</span>
                <strong>{money(app.certified_sum ?? cert.amount)}</strong>
              </div>
              <span className="muted small">
                {review.signedBy ? `${review.signedPath ? 'Signed' : 'Certified'} by ${review.signedBy}` : 'Certified'}{review.signedOn ? ` on ${usDate(review.signedOn)}` : ''}.
                {app.certified_sum != null && Math.abs(app.certified_sum - cover.due) >= 0.005 && ` The contractor asked ${money(cover.due)}.`}
              </span>
              <span className="payrev-certify-go">
                {review.signedPath && <button className="primary-lite" onClick={() => void showSigned()}>Open the signed PDF</button>}
                <button className="link" onClick={() => setUndoing(true)}>Uncertify</button>
              </span>
            </div>
            {undoing && (
              <div className="notice warn">
                <span><strong>Take back the certificate for Application {app.number}?</strong> It goes back to review. A signed PDF already downloaded or sent isn’t changed.</span>
                <div className="notice-actions">
                  <button className="primary" onClick={() => void uncertify()}>Uncertify</button>
                  <button className="link" onClick={() => setUndoing(false)}>Cancel</button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="payrev-certify">
              <div className="payrev-ask">
                <span className="pay-figure-label">Amount to certify</span>
                <strong>{money(cert.amount)}</strong>
              </div>
              <span className="muted small">
                {cert.lines.length
                  ? <>The {money(cert.asked)} asked, less {money(cert.cut)} of work on {cert.lines.length === 1 ? 'one line' : `${cert.lines.length} lines`} marked down above (net of retainage).</>
                  : 'The amount the contractor asks. Mark a line down above to certify less.'}
              </span>
              <span className="payrev-certify-go">
                <button className="primary-lite" data-help="pay-certify-go" disabled={!!busy} onClick={() => void startCertify()}>
                  {source === 'pdf' && pdfPath ? 'Certify and sign…' : 'Certify'}
                </button>
              </span>
            </div>
            {issues.length > 0 && <p className="muted small">{issues.length === 1 ? 'One item' : `${issues.length} items`} above {issues.length === 1 ? 'is' : 'are'} still to look at.</p>}
          </>
        )}
      </div>

      {showing && <PdfPreview key={`${showing.title}:${showing.ask}`} bytes={showing.bytes} title={showing.title} flow docked startPage={showing.page} marks={showing.marks} onDownload={() => downloadPdf(showing.bytes, showing.title)}
        actions={onSetup && !certified && source === 'pdf' && showing.title !== signedName ? [{ label: settingUp ? 'Opening…' : 'Reading setup', title: 'Show where this form keeps its columns and cover figures', disabled: settingUp, onClick: () => { setShowing(null); onSetup() } }] : undefined}
        onClose={() => setShowing(null)} />}
      {signing && (
        <CertifyPdf bytes={signing} at={app.pdf_read?.certAt} amount={cert.amount} asked={cert.asked} explain={explanation(cert)}
          title={`Certify Application ${app.number}`} onCertify={certify} onClose={() => setSigning(null)} />
      )}
    </div>
  )
}

/**
 * The cover sheet as it was read, laid out as the form lays it out, to set beside the PDF. A figure
 * the reader did not get is shown worked out from the others and marked so; one that does not agree
 * with the lines it is made from is marked too.
 */
function CoverSheet({ sheet, onShow }: { sheet: Sheet; onShow?: () => void }) {
  const read = sheet.cover ?? {}
  const c = coverOf(sheet)
  const near = (a: number, b: number) => Math.abs(a - b) <= 1.005
  const off = {
    contractSum: read.originalSum != null && read.changeOrders != null && read.contractSum != null && !near(read.originalSum + read.changeOrders, read.contractSum),
    earnedLessRetainage: read.completedAndStored != null && read.retainageTotal != null && read.earnedLessRetainage != null && !near(read.completedAndStored - read.retainageTotal, read.earnedLessRetainage),
    due: read.earnedLessRetainage != null && read.previousCertificates != null && read.due != null && !near(read.earnedLessRetainage - read.previousCertificates, read.due),
    balanceToFinish: read.contractSum != null && read.earnedLessRetainage != null && read.balanceToFinish != null && !near(read.contractSum - read.earnedLessRetainage, read.balanceToFinish),
    retainageTotal: read.retainageWork != null && read.retainageStored != null && read.retainageTotal != null && !near(read.retainageWork + read.retainageStored, read.retainageTotal),
  } as Record<string, boolean>
  const usd = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
  const fig = (key: keyof typeof read, worked?: number) => {
    const v = read[key]
    if (v != null) return <span className={off[key as string] ? 'payrev-cover-off' : undefined} title={off[key as string] ? 'Doesn’t agree with the lines it is made from' : undefined}>{usd(v)}</span>
    if (worked != null) return <span className="payrev-cover-worked" title="Not read from the PDF — worked out from the other lines">{usd(worked)}</span>
    return <span className="muted" title="Not read from the PDF">—</span>
  }
  const rate = (n: number | undefined) => (n == null ? '' : `${n.toFixed(2)}% `)
  const line = (n: string, label: string, value: React.ReactNode, cls = '') => (
    <tr className={cls}><td className="payrev-cover-n">{n}</td><td>{label}</td><td /><td className="right mono">{value}</td></tr>
  )
  const anyWorked = (['originalSum', 'changeOrders', 'contractSum', 'completedAndStored', 'retainageTotal', 'earnedLessRetainage', 'previousCertificates', 'due', 'balanceToFinish'] as const).some((k) => read[k] == null)
  return (
    <div className="payrev-cover">
      <table className="payrev-cover-lines">
        <tbody>
          {line('1.', 'Original Contract Sum', fig('originalSum', read.contractSum != null && read.changeOrders != null ? read.contractSum - read.changeOrders : undefined))}
          {line('2.', 'Net Change By Change Order', fig('changeOrders', read.contractSum != null && read.originalSum != null ? read.contractSum - read.originalSum : undefined))}
          {line('3.', 'Contract Sum To Date', fig('contractSum', c.contractSum))}
          {line('4.', 'Total Completed and Stored To Date', fig('completedAndStored', c.completedAndStored), 'gap')}
          <tr className="gap"><td className="payrev-cover-n">5.</td><td>Retainage:</td><td /><td /></tr>
          <tr className="sub"><td /><td>a. {rate(read.rateWork)}of Completed Work</td><td className="right mono">{fig('retainageWork')}</td><td /></tr>
          <tr className="sub"><td /><td>b. {rate(read.rateStored)}of Stored Material</td><td className="right mono">{fig('retainageStored')}</td><td /></tr>
          {line('', 'Total Retainage', fig('retainageTotal', c.retainageTotal), 'sub gap')}
          {line('6.', 'Total Earned Less Retainage', fig('earnedLessRetainage', c.earnedLessRetainage), 'gap')}
          {line('7.', 'Less Previous Certificates For Payments', fig('previousCertificates', c.previousCertificates), 'gap')}
          {line('8.', 'Current Payment Due', fig('due', c.due))}
          {line('9.', 'Balance To Finish, Plus Retainage', fig('balanceToFinish', c.contractSum - c.earnedLessRetainage), 'gap')}
        </tbody>
      </table>
      <table className="payrev-cover-co">
        <thead><tr><th>Change Order Summary</th><th className="right">Additions</th><th className="right">Deductions</th></tr></thead>
        <tbody>
          <tr><td>Total changes approved in previous months by Owner</td><td className="right mono">{fig('coPreviousAdditions')}</td><td className="right mono">{fig('coPreviousDeductions')}</td></tr>
          <tr><td>Total approved this month</td><td className="right mono">{fig('coThisAdditions')}</td><td className="right mono">{fig('coThisDeductions')}</td></tr>
          <tr><td className="right">Totals</td>
            <td className="right mono">{read.coPreviousAdditions != null && read.coThisAdditions != null ? usd(read.coPreviousAdditions + read.coThisAdditions) : <span className="muted">—</span>}</td>
            <td className="right mono">{read.coPreviousDeductions != null && read.coThisDeductions != null ? usd(read.coPreviousDeductions + read.coThisDeductions) : <span className="muted">—</span>}</td></tr>
          <tr><td className="right">Net Changes By Change Order</td><td className="right mono"><strong>{fig('changeOrders')}</strong></td><td /></tr>
        </tbody>
      </table>
      <p className="muted small payrev-cover-foot">
        As read from the PDF{anyWorked ? '; a figure in italics wasn’t read and is worked out from the others' : ''}.
        {onShow && <> <button className="link" onClick={onShow}>Show the PDF beside it</button></>}
      </p>
    </div>
  )
}
