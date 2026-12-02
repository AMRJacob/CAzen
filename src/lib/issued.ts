import { db } from './supabase'
import { deleteStoredFiles, openFile, putFile, SECTIONS, type ProjectStore } from './files'
import type { FormKind } from './templates/types'
import type { IssuanceKind } from './types'

export interface IssuedForm {
  id: string
  project_id: string
  kind: FormKind
  number: string | null
  title: string | null
  values: Record<string, string>
  file_path: string | null
  /** The upload that brought the sheets this document issued, where it came from one. */
  issuance_id?: string | null
  issued_by: string | null
  issued_at: string
}

export async function listIssued(projectId: string, kind: FormKind): Promise<IssuedForm[]> {
  const { data, error } = await db()
    .from('issued_forms').select('*').eq('project_id', projectId).eq('kind', kind)
    .order('issued_at', { ascending: false }).limit(200)
  if (error) throw error
  return (data ?? []) as IssuedForm[]
}

/** Keep an issued form with the project: the PDF in storage, the values for the log and autofill. */
const SECTION_FOR: Record<FormKind, string> = {
  submittal_cover: SECTIONS.submittals, asi: SECTIONS.asis, rfi_response: SECTIONS.rfis,
  pr: SECTIONS.prs, ccd: SECTIONS.ccds, field_report: SECTIONS.fieldReports,
  meeting_notes: SECTIONS.meetings,
  change_order: SECTIONS.changeOrders,
  addendum: SECTIONS.addenda,
}

export async function saveIssued(project: ProjectStore, kind: FormKind, values: Record<string, string>, pdf: Uint8Array, fileName?: string) {
  const client = db()
  const projectId = project.id
  const { data: u } = await client.auth.getUser()
  const id = crypto.randomUUID()
  const number = Object.entries(values).find(([k]) => k.endsWith('.number') && !k.startsWith('project.'))?.[1] ?? null
  const title = titleOf(values)
  // In a project folder: "06 ASIs\ASI-003 Revised Storefront.pdf". Dates use dashes, which Windows allows.
  const label = [number, title].filter(Boolean).join(' ').replace(/\//g, '-') || id
  // Saved in the project's folders under the same name it was downloaded with (12/1).
  const path = await putFile(project, pdf, `${projectId}/forms/${kind}/${id}.pdf`, { dirs: [SECTION_FOR[kind]], name: fileName ?? `${label}.pdf` })
  const { error } = await client.from('issued_forms').insert({
    id, project_id: projectId, kind, number, title, values, file_path: path, issued_by: u.user?.id,
  })
  if (error) throw error
}

const titleOf = (values: Record<string, string>) =>
  ['sub.title', 'addendum.title', 'asi.title', 'rfi.subject', 'pr.title', 'ccd.title', 'fr.date'].map((k) => values[k]).find(Boolean) ?? null

/**
 * Issue a document again in place of one issued before (Jacob, 12/1: "I need to be able to replace
 * a previously issued document"): the same entry in the log, with its number, now pointing at the
 * new PDF and holding what it says now. The earlier PDF is not deleted — files never are — it is
 * just no longer the one the log opens. When it was first issued and when it was replaced are kept.
 */
export async function replaceIssued(project: ProjectStore, row: IssuedForm, values: Record<string, string>, pdf: Uint8Array, fileName: string): Promise<void> {
  const path = await putFile(project, pdf, `${project.id}/forms/${row.kind}/${row.id}-${Date.now().toString(36)}.pdf`, { dirs: [SECTION_FOR[row.kind]], name: fileName })
  const number = Object.entries(values).find(([k]) => k.endsWith('.number') && !k.startsWith('project.'))?.[1] || row.number
  const kept = {
    ...values,
    'doc.first_issued_at': row.values?.['doc.first_issued_at'] || row.issued_at,
    'doc.replaced_at': new Date().toISOString(),
  }
  await updateEntry(row.id, { values: kept, title: titleOf(values), number, file_path: path })
}

/**
 * A change order started before its document exists: a heading in the register for the proposal
 * requests going into it, with no file. Its document is added later (attachIssuedFile), or it is
 * written on the form. Numbered after the project's last change order.
 */
export async function startChangeOrder(projectId: string, prIds: string[], lastNumber: string | null): Promise<IssuedForm> {
  const client = db()
  const { data: u } = await client.auth.getSession()
  const number = nextNumber('change_order', lastNumber)
  const row = {
    id: crypto.randomUUID(), project_id: projectId, kind: 'change_order' as FormKind,
    number, title: null, values: { 'co.number': number }, file_path: null,
    issued_by: u.session?.user.id ?? null,
  }
  const { data, error } = await client.from('issued_forms').insert(row).select('*').single()
  if (error) throw error
  await coverWith(projectId, row.id, prIds)
  return data as IssuedForm
}

/**
 * A document received rather than written here — a contractor's change order, say — put on the
 * register with no cover sheet made for it: its number, date and subject as given, its PDF if there
 * is one, an own cost if it has one, and (for a change order) the proposal requests it takes in.
 */
export async function logReceived(project: ProjectStore & { id: string }, o: {
  kind: FormKind; number: string; issuedOn: string; title: string | null; cost: number | null; pdf: Uint8Array | null; prIds: string[]
}): Promise<IssuedForm> {
  const client = db()
  const { data: u } = await client.auth.getSession()
  const prefix = o.kind.split('_')[0] === 'change' ? 'co' : o.kind.split('_')[0]
  const values: Record<string, string> = { [`${prefix}.number`]: o.number }
  if (o.title) values[`${prefix}.title`] = o.title
  if (o.cost != null) values['chg.cost'] = String(o.cost)
  const row = {
    id: crypto.randomUUID(), project_id: project.id, kind: o.kind, number: o.number, title: o.title,
    values, file_path: null as string | null, issued_by: u.session?.user.id ?? null,
    // Noon in Arkansas, as the register's other dates are kept, so the day never slips.
    issued_at: `${o.issuedOn}T18:00:00Z`,
  }
  const { data, error } = await client.from('issued_forms').insert(row).select('*').single()
  if (error) throw error
  const saved = data as IssuedForm
  if (o.pdf) saved.file_path = await attachIssuedFile(project, saved, o.pdf)
  if (o.prIds.length) await coverWith(project.id, saved.id, o.prIds)
  return saved
}

/**
 * Take a document off the change register. Its links to other documents go with it (a PR leaves
 * the change order it was in; a change order's PRs become loose again), and its own PDF is deleted
 * unless another entry points at the same file. The drawings and manual sections that came with it
 * stay where they are: they belong to their set, which is deleted from Drawings → Sets and revisions.
 * Only a project admin may delete; anyone else is told so rather than seeing nothing happen.
 */
export async function deleteIssued(project: ProjectStore, row: IssuedForm): Promise<void> {
  const client = db()
  const { error: le } = await client.from('issued_form_links').delete().or(`parent_id.eq.${row.id},child_id.eq.${row.id}`)
  if (le) throw le
  const { data, error } = await client.from('issued_forms').delete().eq('id', row.id).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('Only a project admin can delete a document from the register.')
  if (row.file_path) {
    const { data: same } = await client.from('issued_forms').select('id').eq('project_id', row.project_id).eq('file_path', row.file_path).limit(1)
    if (!same?.length) await deleteStoredFiles(project, [row.file_path]).catch(() => { /* the entry is gone either way */ })
  }
}

/** Tie a set of sheets uploaded from the register to the entry it was uploaded for (and its cover, when the entry had no PDF). */
export async function fileUnderEntry(entryId: string, issuanceId: string, coverPath: string | null): Promise<void> {
  await updateEntry(entryId, coverPath ? { issuance_id: issuanceId, file_path: coverPath } : { issuance_id: issuanceId })
}

/** Put a document's PDF on an entry that was logged without one (a change order started early). */
export async function attachIssuedFile(project: ProjectStore, row: IssuedForm, pdf: Uint8Array): Promise<string> {
  const label = [row.number, row.title].filter(Boolean).join(' ').replace(/\//g, '-') || row.id
  const path = await putFile(project, pdf, `${project.id}/forms/${row.kind}/${row.id}.pdf`, { dirs: [SECTION_FOR[row.kind]], name: `${label}.pdf` })
  await updateEntry(row.id, { file_path: path })
  return path
}

/**
 * Correct what the register says about a document: its number, its subject, the day it went
 * out. The register's record only — the PDF that was issued is what was issued, and is not
 * rewritten.
 */
export async function setIssuedDetails(id: string, patch: { number: string | null; title: string | null; issued_at: string; values?: Record<string, string> }): Promise<void> {
  await updateEntry(id, patch)
}

export const openIssued = (project: ProjectStore, path: string) => openFile(project, path)

const PREFIX: Record<FormKind, string> = {
  submittal_cover: '', asi: 'ASI-', rfi_response: 'RFI-', pr: 'PR-', ccd: 'CCD-', field_report: 'FR-',
  meeting_notes: 'MN-',
  change_order: 'CO-',
  addendum: 'Addendum ',
}

/** Next number after the last one used: "ASI-003" → "ASI-004", "09 30 00 - 001" → "09 30 00 - 002". */
export function nextNumber(kind: FormKind, last: string | null | undefined): string {
  if (!last) return kind === 'addendum' ? 'Addendum 1' : `${PREFIX[kind]}001`
  const m = last.match(/^(.*?)(\d+)(\D*)$/)
  if (!m) return last
  const n = String(Number(m[2]) + 1).padStart(m[2].length, '0')
  return `${m[1]}${n}${m[3]}`
}

// ---------- The register of clarifications and changes ----------

/** The documents that change or clarify the Contract, in the order the story happened. */
/** Addenda first: they come before the contract, and are kept here as a record of what was bid. */
export const CHANGE_KINDS: FormKind[] = ['addendum', 'asi', 'rfi_response', 'pr', 'ccd', 'change_order']

export interface RegisterRow extends IssuedForm {
  /** For a change order: the proposal requests it was issued with. */
  covers?: IssuedForm[]
  /** For a proposal request: the change order that took it up, if one has. */
  rolledInto?: { id: string; number: string | null } | null
}

/** Everything issued on a project, newest first, with change orders and their PRs joined up. */
export async function listRegister(projectId: string, kinds?: FormKind[]): Promise<RegisterRow[]> {
  const client = db()
  let q = client.from('issued_forms').select('*').eq('project_id', projectId)
  if (kinds?.length) q = q.in('kind', kinds)
  const { data, error } = await q.order('issued_at', { ascending: false }).limit(500)
  if (error) throw error
  const rows = (data ?? []) as RegisterRow[]

  const { data: links, error: linkError } = await client
    .from('issued_form_links').select('parent_id, child_id').eq('project_id', projectId)
  // The links are an enrichment: a register that can't read them is still a register.
  if (linkError) return rows

  const byId = new Map(rows.map((r) => [r.id, r]))
  for (const l of links ?? []) {
    const parent = byId.get(l.parent_id), child = byId.get(l.child_id)
    if (parent) (parent.covers ??= []).push(child ?? ({ id: l.child_id } as IssuedForm))
    if (child) child.rolledInto = parent ? { id: parent.id, number: parent.number } : { id: l.parent_id, number: null }
  }
  for (const r of rows) r.covers?.sort((a, b) => (a.number ?? '').localeCompare(b.number ?? ''))
  return rows
}

/**
 * Say that a change order covers a proposal request.
 *
 * A PR belongs to one change order — that is what makes the money add up — so attaching one that
 * is already in another change order moves it rather than quietly doing nothing.
 */
export async function coverWith(projectId: string, changeOrderId: string, prIds: string[]): Promise<void> {
  if (!prIds.length) return
  const client = db()
  await client.from('issued_form_links').delete().in('child_id', prIds)
  const { error } = await client.from('issued_form_links')
    .insert(prIds.map((child_id) => ({ parent_id: changeOrderId, child_id, project_id: projectId })))
  if (error) throw error
}

export async function uncover(childIds: string[]): Promise<void> {
  if (!childIds.length) return
  const { error } = await db().from('issued_form_links').delete().in('child_id', childIds)
  if (error) throw error
}

// ---------- A change document that arrived with its drawings ----------

/**
 * Which upload categories are also change documents.
 *
 * The ones an architect issues as a cover sheet plus revised sheets. A bid set or a conformed set
 * is drawings and nothing else. An addendum belongs to bidding rather than to construction, but
 * it is kept in the register too, as the record of what the work was bid on.
 */
export const DOCUMENT_FOR: Partial<Record<IssuanceKind, FormKind>> = {
  addendum: 'addendum',
  asi: 'asi',
  pr: 'pr',
  ccd: 'ccd',
  change_order: 'change_order',
}

/** The kind of set a register entry's sheets are uploaded as. */
export const ISSUANCE_FOR: Partial<Record<FormKind, IssuanceKind>> = Object.fromEntries(
  Object.entries(DOCUMENT_FOR).map(([k, v]) => [v, k as IssuanceKind])) as Partial<Record<FormKind, IssuanceKind>>


/**
 * Uploads that should be in the register and aren't.
 *
 * An ASI uploaded as drawings is an ASI that was issued, but until CAzen filed it here that
 * only happened when a page in the upload had been ticked as the cover — so a job loaded
 * retroactively, which is most of them, came out with ten ASIs in the drawings and an empty
 * register. Rather than leave that to be typed back in by hand, the uploads are matched against
 * the register and the gap is offered as one action.
 */
export interface MissingChangeDocument {
  issuanceId: string
  kind: IssuanceKind
  name: string
  issuedOn: string
  coverPath: string | null
  sheets: number
}

export async function missingChangeDocuments(projectId: string): Promise<MissingChangeDocument[]> {
  const client = db()
  const kinds = Object.keys(DOCUMENT_FOR) as IssuanceKind[]
  const { data: issuances, error } = await client
    .from('issuances').select('id, kind, number, issued_on, cover_path')
    .eq('project_id', projectId).in('kind', kinds)
  if (error) throw error
  if (!issuances?.length) return []

  const { data: filed, error: filedError } = await client
    .from('issued_forms').select('issuance_id').eq('project_id', projectId).not('issuance_id', 'is', null)
  if (filedError) throw filedError
  const already = new Set((filed ?? []).map((f) => (f as { issuance_id: string }).issuance_id))

  type Row = { id: string; kind: IssuanceKind; number: string | null; issued_on: string; cover_path: string | null }
  const want = (issuances as unknown as Row[]).filter((i) => !already.has(i.id))
  if (!want.length) return []

  // How many sheets came with each, which is what makes the offer worth reading.
  const counts = new Map<string, number>()
  const { data: revs } = await client
    .from('sheet_revisions').select('issuance_id').in('issuance_id', want.map((i) => i.id))
  for (const r of (revs ?? []) as { issuance_id: string }[]) {
    counts.set(r.issuance_id, (counts.get(r.issuance_id) ?? 0) + 1)
  }

  return want
    .map((i) => ({
      issuanceId: i.id, kind: i.kind, name: i.number || ISSUANCE_WORD[i.kind],
      issuedOn: i.issued_on, coverPath: i.cover_path, sheets: counts.get(i.id) ?? 0,
    }))
    .sort((a, b) => a.issuedOn.localeCompare(b.issuedOn))
}

/** File every upload that should be in the register. Returns how many entries were made. */
export async function fileMissingChangeDocuments(projectId: string): Promise<number> {
  const missing = await missingChangeDocuments(projectId)
  let made = 0
  for (const m of missing) {
    await documentForIssuance({
      projectId, issuanceId: m.issuanceId, kind: m.kind,
      name: m.name, issuedOn: m.issuedOn, filePath: m.coverPath,
    })
    made++
  }
  return made
}

const ISSUANCE_WORD: Record<IssuanceKind, string> = {
  bid_set: 'Bid set', conformed_set: 'Conformed set', addendum: 'Addendum', asi: 'ASI',
  bulletin: 'Bulletin', ccd: 'CCD', change_order: 'Change Order', pr: 'PR', other: 'Revision',
}

/**
 * File the change document an upload came with.
 *
 * Uploading sheets as an ASI or a PR *is* issuing that ASI or PR, so the entry in the change
 * register is made by the upload rather than typed again afterwards. A cover sheet is welcome
 * and not required: a sketch issued with no narrative is still an ASI, and an entry with no
 * file attached is still the record that it went out — the cover can be added later.
 *
 * The number is the set's own name, because they are the same thing said twice: a package called
 * "ASI 003" is ASI-003. The two rows point at each other, so the register can say how many
 * sheets came with the document and the drawings can say which document brought them.
 */
export async function documentForIssuance(args: {
  projectId: string
  issuanceId: string
  kind: IssuanceKind
  name: string
  issuedOn: string
  filePath?: string | null
  /** The subject, where the cover gave one. */
  title?: string | null
}): Promise<void> {
  const formKind = DOCUMENT_FOR[args.kind]
  const title = args.title?.trim() || null
  const subjectKey: Partial<Record<string, string>> = { asi: 'asi.title', pr: 'pr.title', ccd: 'ccd.title', change_order: 'co.title' }
  const values: Record<string, string> = {}
  const key = formKind ? subjectKey[formKind] : undefined
  if (title && key) values[key] = title
  if (!formKind) return
  const { data: u } = await db().auth.getUser()
  const { error } = await db().from('issued_forms').insert({
    project_id: args.projectId,
    issuance_id: args.issuanceId,
    kind: formKind,
    number: args.name || null,
    title,
    values,
    file_path: args.filePath ?? null,
    issued_by: u.user?.id ?? null,
    issued_at: new Date(`${args.issuedOn}T12:00:00`).toISOString(),
  })
  if (error) throw error
}

// ---------- A proposal request, after it comes back ----------

/**
 * What the owner said to a priced proposal request. With no price yet it is simply waiting on
 * the contractor; "pending" with a price is waiting on the owner.
 */
export type PrDecision = 'pending' | 'approved' | 'rejected'

/**
 * The price and the decision live with the proposal request's own values, beside what it was
 * issued with, so a PR filed from an upload and one written here are answered the same way.
 */
export const prPrice = (row: IssuedForm): number | null => {
  const raw = row.values?.['pr.price']
  if (raw == null || raw === '') return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}
export const prDecision = (row: IssuedForm): PrDecision => {
  const v = row.values?.['pr.decision']
  return v === 'approved' || v === 'rejected' ? v : 'pending'
}

/**
 * A proposal request is approved or not; an ASI is accepted or not. Both are kept the same way,
 * in the document's own values, under its kind ('pr.decision', 'asi.decision'). 'approved' is
 * stored for an accepted ASI too; only the word shown differs.
 */
export const DECIDED_KINDS = ['pr', 'asi'] as const
export const decisionOf = (row: IssuedForm): PrDecision | null => {
  if (!(DECIDED_KINDS as readonly string[]).includes(row.kind)) return null
  const v = row.values?.[`${row.kind}.decision`]
  return v === 'approved' || v === 'rejected' ? v : 'pending'
}
export const decisionLabel = (kind: string, d: PrDecision) =>
  d === 'pending' ? 'Pending' : d === 'rejected' ? 'Rejected' : kind === 'asi' ? 'Accepted' : 'Approved'
export async function setDecision(row: IssuedForm, d: PrDecision): Promise<Record<string, string>> {
  const values = { ...(row.values ?? {}), [`${row.kind}.decision`]: d }
  await updateEntry(row.id, { values })
  return values
}

export async function setPrResponse(row: IssuedForm, patch: { price?: number | null; decision?: PrDecision }): Promise<Record<string, string>> {
  const values = { ...(row.values ?? {}) }
  if ('price' in patch) { if (patch.price == null) delete values['pr.price']; else values['pr.price'] = String(patch.price) }
  if (patch.decision) values['pr.decision'] = patch.decision
  await updateEntry(row.id, { values })
  return values
}

/** Where the project's proposal requests stand, in money. */
export function prStanding(rows: RegisterRow[]) {
  const out = { unpriced: 0, deciding: 0, approvedLoose: 0, inOrders: 0, rejected: 0, count: 0 }
  for (const r of rows) {
    if (r.kind !== 'pr') continue
    out.count++
    const price = prPrice(r), decision = prDecision(r)
    if (decision === 'rejected') { out.rejected += price ?? 0; continue }
    if (r.rolledInto) { out.inOrders += price ?? 0; continue }
    if (price == null) { out.unpriced++; continue }
    if (decision === 'approved') out.approvedLoose += price; else out.deciding += price
  }
  return out
}

/**
 * What a document changes in the contract: dollars and days.
 *
 * Kept with the document's own values, so no new columns. A proposal request's cost is its
 * price — one figure, not two. A change order with no figure of its own is worth what the
 * proposal requests it covers are worth, since that is what it rolls up.
 */
export function changeCost(row: RegisterRow | IssuedForm): number | null {
  if (row.kind === 'pr') return prPrice(row)
  const own = Number(row.values?.['chg.cost'])
  if (row.values?.['chg.cost'] != null && row.values['chg.cost'] !== '' && Number.isFinite(own)) return own
  const covers = (row as RegisterRow).covers?.map((c) => prPrice(c)).filter((n): n is number => n != null) ?? []
  return row.kind === 'change_order' && covers.length ? covers.reduce((a, b) => a + b, 0) : null
}
export function changeDays(row: RegisterRow | IssuedForm): number | null {
  const own = row.values?.['chg.days']
  if (own != null && own !== '' && Number.isFinite(Number(own))) return Number(own)
  const covers = (row as RegisterRow).covers?.map((c) => changeDays(c)).filter((n): n is number => n != null) ?? []
  return row.kind === 'change_order' && covers.length ? covers.reduce((a, b) => a + b, 0) : null
}
/** Whether a change order's figure is its own or added up from what it covers. */
export const costIsOwn = (row: IssuedForm) => row.kind === 'pr' || (row.values?.['chg.cost'] ?? '') !== ''
export const daysAreOwn = (row: IssuedForm) => (row.values?.['chg.days'] ?? '') !== ''

/** The values of a row with new change figures written in. */
export function withChange(row: IssuedForm, cost: number | null, days: number | null): Record<string, string> {
  const values = { ...(row.values ?? {}) }
  const key = row.kind === 'pr' ? 'pr.price' : 'chg.cost'
  if (cost == null) delete values[key]; else values[key] = String(cost)
  if (days == null) delete values['chg.days']; else values['chg.days'] = String(days)
  return values
}

/**
 * The foot of the register. Change orders are what change the contract, so they are the total;
 * proposal requests not yet in one are shown apart, because adding both would count a PR twice
 * once it is rolled in.
 */
export function changeTotals(rows: RegisterRow[]) {
  const sum = (list: RegisterRow[]) => ({
    cost: list.reduce((n, r) => n + (changeCost(r) ?? 0), 0),
    days: list.reduce((n, r) => n + (changeDays(r) ?? 0), 0),
    count: list.length,
  })
  return {
    orders: sum(rows.filter((r) => r.kind === 'change_order')),
    loose: sum(rows.filter((r) => r.kind === 'pr' && !r.rolledInto && prDecision(r) !== 'rejected')),
  }
}

/**
 * Change one register entry, and say so when nothing changed. The database answers an update it
 * won't allow with no error and no row, which the page used to take for success — a typed cost then
 * "disappeared" on the next reload. The row's id is asked back, so a refusal is told.
 */
async function updateEntry(id: string, patch: Record<string, unknown>): Promise<void> {
  const { data, error } = await db().from('issued_forms').update(patch).eq('id', id).select('id')
  if (error) throw error
  if (!data?.length) throw new Error('This change could not be saved: the database did not allow it. Nothing was changed.')
}

/* ---------- Submittals that have come in and not gone back yet ---------- */

/** Log a submittal as received: an entry with no file, which the register reads as still out. */
export async function logSubmittal(projectId: string, values: Record<string, string>): Promise<IssuedForm> {
  const client = db()
  const { data: u } = await client.auth.getSession()
  const row = {
    id: crypto.randomUUID(), project_id: projectId, kind: 'submittal_cover' as FormKind,
    number: values['sub.number'] || null, title: values['sub.title'] || null, values, file_path: null,
    issued_by: u.session?.user.id ?? null,
  }
  const { data, error } = await client.from('issued_forms').insert(row).select('*').single()
  if (error) throw error
  return data as IssuedForm
}

/** Change what a logged submittal says — who has it, when it went, when it came back. */
export async function setSubmittalValues(row: Pick<IssuedForm, "id" | "number" | "title" | "values">, patch: Record<string, string>): Promise<Record<string, string>> {
  const values = { ...(row.values ?? {}), ...patch }
  for (const k of Object.keys(patch)) if (patch[k] === '') delete values[k]
  const { error } = await db().from('issued_forms')
    .update({ values, number: values['sub.number'] ?? row.number, title: values['sub.title'] ?? row.title }).eq('id', row.id)
  if (error) throw error
  return values
}

/** Take a logged submittal off the register. Only ever an entry with no file: a returned package stays. */
export async function removeLoggedSubmittal(id: string): Promise<void> {
  const { error } = await db().from('issued_forms').delete().eq('id', id).eq('kind', 'submittal_cover').is('file_path', null)
  if (error) throw error
}
