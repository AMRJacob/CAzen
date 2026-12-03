import { useEffect, useMemo, useRef, useState } from 'react'
import { ConfirmDelete } from './ConfirmDelete'
import { CertifyPdf } from './CertifyPdf'
import { Money } from './Money'
import { PdfPreview } from './PdfPreview'
import { useAuth } from '../lib/auth'
import { usDate } from '../lib/dates'
import { message } from '../lib/errors'
import { deleteStoredFiles, putFile, readFile, safeName, SECTIONS } from '../lib/files'
import { money, percent } from '../lib/money'
import type { Application } from '../lib/payapps'
import { removeApplication, setReview as keepReview } from '../lib/payappsDb'
import {
  billedLines, certifiedAmount, checkCarry, checkMath, coverOf, explanation, rowKey, scheduleChanges,
  type Before, type Rates, type Review, type Sheet,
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
export function PayReview({ project, contractor, app, sheet, source, before, missingBefore, rates, last, onChanged, onRemoved, onBack, onTrouble, onReplace, onByHand }: {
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
  const issues = [...math, ...carry]

  // What the reviewer has decided so far; kept as it changes.
  // (Read from beside the PDF's figures where the database has no review column yet.)
  const stored = app.review && Object.keys(app.review).length ? app.review : app.pdf_read?.review ?? app.review ?? {}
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
  const [showing, setShowing] = useState<{ bytes: Uint8Array; page: number; title: string } | null>(null)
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
  async function show(page = 1) {
    const b = await pdfBytes()
    if (b) setShowing({ bytes: b, page, title: app.pdf_read?.file ?? `Application ${app.number}` })
  }
  async function showSigned() {
    if (!review.signedPath) return
    setBusy('Opening the PDF…')
    try { const b = await readFile(project, review.signedPath); setShowing({ bytes: b, page: 1, title: signedName }) } catch (e) { onTrouble(message(e)) } finally { setBusy(null) }
  }

  // Certifying.
  const [signing, setSigning] = useState<Uint8Array | null>(null)
  const signedName = `${(app.pdf_read?.file ?? `${project.name} - Pay App ${app.number}`).replace(/\.pdf$/i, '')} - Signed.pdf`
  const download = (b: Uint8Array, name: string) => {
    const url = URL.createObjectURL(new Blob([b as BlobPart], { type: 'application/pdf' }))
    const a = document.createElement('a'); a.href = url; a.download = name
    document.body.appendChild(a); a.click(); a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }
  const who = (session?.user.user_metadata?.full_name as string | undefined) || session?.user.email || ''
  async function record(amount: number, signedPath?: string) {
    const today = new Date()
    const signedOn = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
    const next: Review = { ...review, amount, ...(signedPath ? { signedPath } : {}), signedBy: who, signedOn }
    await keepReview(app, next, { status: 'certified', certified_sum: amount })
    setReview(next)
    onChanged()
  }
  async function startCertify() {
    if (source !== 'pdf' || !pdfPath) { try { await record(cert.amount) } catch (e) { onTrouble(message(e)) } return }
    const b = await pdfBytes()
    if (b) { setShowing(null); setSigning(b) }
  }
  async function certify(signed: Uint8Array, amount: number) {
    // Downloaded first: it is in hand whatever happens to the copy kept with the project.
    download(signed, signedName)
    let path: string | undefined
    try {
      path = await putFile(project, signed, `${project.id}/payapps/${app.id}-signed-${Date.now().toString(36)}.pdf`, {
        dirs: [SECTIONS.payApps, `Application ${app.number}`], name: safeName(signedName.replace(/\.pdf$/i, '')) + '.pdf',
      })
    } catch (e) { onTrouble(`The signed PDF was downloaded but couldn’t be kept with the project: ${message(e)}`) }
    await record(amount, path)
    setSigning(null)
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

  const pctDone = cover.contractSum > 0 ? (cover.completedAndStored / cover.contractSum) * 100 : 0
  // What is billed this period: the lines that moved, as work and as newly stored material.
  const billedNow = billed.reduce((n, p) => n + p.asked, 0)
  const storedNow = billed.reduce((n, p) => n + Math.max(0, p.asked - p.row.E), 0)
  const workNow = billedNow - storedNow
  const flagged = new Set(issues.flatMap((i) => i.rows ?? []))
  const asked = (app.pdf_read?.appliedOn ?? app.applied_on) || app.period_to

  return (
    <div className="payrev">
      <div className="payrev-top">
        <button className="link" onClick={onBack}>← All applications</button>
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
        </div>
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
        </div>
        {source === 'pdf' && !issues.length && (
          <p className="muted small">Every row, the column totals and the cover sheet agree{before ? `, and it carries on from Application ${before.number}` : ''}.</p>
        )}
        {issues.length > 0 && (
          <ul className="payrev-issues">
            {issues.map((i, k) => (
              <li key={k} className={i.kind}>
                <span>{i.text}{i.detail && <span className="payrev-detail">{i.detail}</span>}</span>
                {pdfPath && <button className="link" onClick={() => void show(i.page ?? 1)}>Show on the PDF</button>}
              </li>
            ))}
          </ul>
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
                      <td className="payrev-name">{p.row.name}{p.row.F > 0 && <span className="tag muted" title={`${money(p.row.F)} of it is stored material`}>stored</span>}</td>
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
        <button className="link payrev-all" onClick={() => setAll(!all)}>{all ? 'Hide the full sheet' : `Show all ${sheet.rows.length} lines`}</button>
        {all && (
          <div className="payrev-sheet">
            <table className="payrev-table">
              <thead><tr>
                <th>Item</th><th>Description</th><th className="right">Scheduled</th><th className="right">Previous</th><th className="right">This period</th>
                <th className="right">Stored</th><th className="right">To date</th><th className="right">%</th><th className="right">Balance</th><th className="right">Retainage</th>
              </tr></thead>
              <tbody>
                {sheet.rows.map((r, i) => (
                  <tr key={i} className={`${flagged.has(i) ? 'flagged' : ''}${r.E || r.F ? ' moved' : ''}`}>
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

      {showing && <PdfPreview key={`${showing.title}:${showing.page}`} bytes={showing.bytes} title={showing.title} flow docked startPage={showing.page} onClose={() => setShowing(null)} />}
      {signing && (
        <CertifyPdf bytes={signing} at={app.pdf_read?.certAt} amount={cert.amount} asked={cert.asked} explain={explanation(cert)}
          title={`Certify Application ${app.number}`} onCertify={certify} onClose={() => setSigning(null)} />
      )}
    </div>
  )
}
