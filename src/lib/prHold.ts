import { db } from './supabase'
import { all as localAll } from './offline/store'
import type { IssuanceKind } from './types'

/**
 * Proposal request drawings and manual sections are preliminary until the PR is approved
 * (Jacob, 11/24 and 12/01). A PR uploaded with its sheets is one issuance, tied to its register
 * entry (`issued_forms.issuance_id`); that entry's status says what its revisions are:
 *
 *  - **Approved**: an ordinary revision, current as any other.
 *  - **Pending**: held back — the sheet shows its revision from before the PR — unless the
 *    "Pending PRs" switch is on, when the PR's revision is shown, marked pending.
 *  - **Rejected**: never current. A sheet that exists only in a rejected PR is not listed.
 *
 * Nothing stored changes: the PR's revisions stay in its set and in each sheet's history, and
 * changing the PR's status puts them in or takes them out of the current set at once.
 */
export type HoldStatus = 'pending' | 'rejected'
export interface Hold { status: HoldStatus; number: string | null }
/** Issuance id → why its revisions are held. Approved PRs are not in it. */
export type Holds = Map<string, Hold>

const KEPT = (projectId: string) => `cazen.kept.prHolds.${projectId}`

/** The project's PRs that came with drawings or sections and aren't approved. Kept on the device for when there's no signal. */
export async function prHolds(projectId: string): Promise<Holds> {
  try {
    const { data, error } = await db().from('issued_forms').select('issuance_id, number, values')
      .eq('project_id', projectId).eq('kind', 'pr').not('issuance_id', 'is', null)
    if (error) throw error
    const out: [string, Hold][] = []
    for (const r of (data ?? []) as { issuance_id: string; number: string | null; values: Record<string, string> | null }[]) {
      const d = r.values?.['pr.decision']
      if (d === 'approved') continue
      out.push([r.issuance_id, { status: d === 'rejected' ? 'rejected' : 'pending', number: r.number }])
    }
    try { localStorage.setItem(KEPT(projectId), JSON.stringify(out)) } catch { /* private mode */ }
    return new Map(out)
  } catch (e) {
    try {
      const kept = localStorage.getItem(KEPT(projectId))
      if (kept) return new Map(JSON.parse(kept) as [string, Hold][])
    } catch { /* nothing kept */ }
    throw e
  }
}

/** The fields a current-set row carries for the revision it shows. */
interface CurrentRow {
  revision_id: string
  revision_index: number
  revision_label: string | null
  title: string | null
  file_path: string
  issuance_kind: IssuanceKind
  issuance_number: string | null
  issued_on: string
}
export type Held<T> = T & { held?: Hold }

interface Rev {
  id: string; owner: string; revision_index: number; revision_label: string | null; title_at_rev: string | null
  file_path: string; pages?: number | null; issuance_id: string; issuances: { kind: IssuanceKind; number: string | null; issued_on: string } | null
}

const TABLE = {
  sheet: { table: 'sheet_revisions', owner: 'sheet_id', local: 'revisions' },
  spec: { table: 'spec_revisions', owner: 'section_id', local: 'specRevisions' },
} as const

/** Revisions of these sheets (or sections), newest first — from the server, or the device's copy with no signal. */
async function revisionsOf(kind: keyof typeof TABLE, projectId: string, owners: string[]): Promise<Rev[]> {
  const t = TABLE[kind]
  try {
    const extra = kind === 'spec' ? ', pages' : ''
    const { data, error } = await db().from(t.table)
      .select(`id, ${t.owner}, revision_index, revision_label, title_at_rev, file_path, issuance_id${extra}, issuances(kind, number, issued_on)`)
      .in(t.owner, owners).order('revision_index', { ascending: false })
    if (error) throw error
    return ((data ?? []) as unknown as Record<string, unknown>[]).map((r) => ({ ...(r as unknown as Rev), owner: r[t.owner] as string }))
  } catch (e) {
    const issued = new Map((await localAll<Record<string, unknown>>('issuances', projectId)).map((i) => [i.id as string, i]))
    const local = (await localAll<Record<string, unknown>>(t.local as 'revisions', projectId).catch(() => []))
      .filter((r) => owners.includes(r[t.owner] as string))
    if (!local.length) throw e
    return local.map((r) => {
      const i = issued.get(r.issuance_id as string)
      return {
        id: r.id as string, owner: r[t.owner] as string, revision_index: r.revision_index as number,
        revision_label: (r.revision_label as string | null) ?? null, title_at_rev: (r.title_at_rev as string | null) ?? null,
        file_path: r.file_path as string, pages: (r.pages as number | null) ?? null, issuance_id: r.issuance_id as string,
        issuances: i ? { kind: i.kind as IssuanceKind, number: (i.number as string | null) ?? null, issued_on: i.issued_on as string } : null,
      }
    }).sort((a, b) => b.revision_index - a.revision_index)
  }
}

/**
 * The current set with PR revisions held back as their PRs' status says. `ownerOf` gives a row's
 * sheet (or section) id. Rows untouched by any unapproved PR come back as they were.
 */
export async function applyHolds<T extends CurrentRow>(
  kind: keyof typeof TABLE,
  projectId: string,
  rows: T[],
  holds: Holds,
  showPending: boolean,
  ownerOf: (row: T) => string,
): Promise<Held<T>[]> {
  if (!holds.size || !rows.length) return rows
  const t = TABLE[kind]
  // Which current revisions came in an unapproved PR. Only those rows can change.
  let inHeld: Set<string>
  try {
    const { data, error } = await db().from(t.table).select('id').in('issuance_id', [...holds.keys()])
    if (error) throw error
    inHeld = new Set(((data ?? []) as { id: string }[]).map((r) => r.id))
  } catch {
    const local = await localAll<Record<string, unknown>>(t.local as 'revisions', projectId).catch(() => [])
    inHeld = new Set(local.filter((r) => holds.has(r.issuance_id as string)).map((r) => r.id as string))
  }
  const touched = rows.filter((r) => inHeld.has(r.revision_id))
  if (!touched.length) return rows
  const revs = await revisionsOf(kind, projectId, touched.map(ownerOf))
  const hidden = (issuance: string) => { const h = holds.get(issuance); return !!h && (h.status === 'rejected' || !showPending) }
  const out: Held<T>[] = []
  for (const row of rows) {
    if (!inHeld.has(row.revision_id)) { out.push(row); continue }
    const mine = revs.filter((r) => r.owner === ownerOf(row))
    const pick = mine.find((r) => !hidden(r.issuance_id))
    if (!pick) continue                    // only ever issued in a PR not (yet) approved
    const hold = holds.get(pick.issuance_id)
    if (pick.id === row.revision_id) { out.push(hold ? { ...row, held: hold } : row); continue }
    out.push({
      ...row,
      revision_id: pick.id, revision_index: pick.revision_index, revision_label: pick.revision_label,
      title: pick.title_at_rev ?? row.title, file_path: pick.file_path,
      ...(pick.pages !== undefined ? { pages: pick.pages } : {}),
      issuance_kind: pick.issuances?.kind ?? row.issuance_kind,
      issuance_number: pick.issuances?.number ?? null,
      issued_on: pick.issuances?.issued_on ?? row.issued_on,
      ...(hold ? { held: hold } : {}),
    })
  }
  return out
}

