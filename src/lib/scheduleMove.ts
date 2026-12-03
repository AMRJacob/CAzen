/**
 * Putting a line somewhere in the schedule: a new one between two others, or one that is there
 * (with whatever is under it) taken to another place and another category.
 *
 * Nothing here draws anything or talks to the database: it is given the lines in order and says
 * what the order becomes and which lines have to be saved again for it.
 */

export interface Placed { id: string; is_heading: boolean; level?: number; sort: number }

/** True where the schedule is an outline (levels), not a flat list broken up by headings. */
export const isOutline = (rows: { level?: number }[]) => rows.some((r) => (r.level ?? 0) > 0)

/**
 * Where what is under row `i` ends (the index after its last line). In an outline, every row
 * deeper than it; in a flat schedule, every activity up to the next heading. An activity has
 * nothing under it.
 */
export function blockEnd(rows: Placed[], i: number, outlined = isOutline(rows)): number {
  const a = rows[i]
  let j = i + 1
  if (!a.is_heading) return j
  while (j < rows.length && (outlined ? (rows[j].level ?? 0) > (a.level ?? 0) : !rows[j].is_heading)) j++
  return j
}

/**
 * The levels a line may take between two others. No deeper than one under the heading above it
 * (or beside the activity above it); no shallower than the line after it, which would otherwise
 * be cut off from the heading it is under. `folded` is a heading shown shut: a line put after it
 * goes after everything in it, beside it.
 */
export function slotLevels(
  prev: { level?: number; is_heading: boolean; folded?: boolean } | null,
  next: { level?: number } | null,
  outlined: boolean,
): { min: number; max: number } {
  if (!outlined) return { min: 0, max: 0 }
  const max = prev ? (prev.level ?? 0) + (prev.is_heading && !prev.folded ? 1 : 0) : 0
  const min = Math.min(next ? next.level ?? 0 : 0, max)
  return { min, max }
}

/**
 * Sort numbers for `n` lines going in before `rows[at]`. They are whole numbers, so there is
 * room only while the lines either side are far enough apart; where there is not (or the order
 * as stored is not strictly climbing), every line is numbered again in tens and `renumbered`
 * says which of the ones already there changed.
 */
export function makeRoom(rows: Placed[], at: number, n: number): { sorts: number[]; renumbered: Map<string, number> } {
  const climbing = rows.every((r, i) => i === 0 || r.sort > rows[i - 1].sort)
  const before = rows[at - 1]?.sort, after = rows[at]?.sort
  const lo = before ?? (after != null ? after - (n + 1) * 10 : 0)
  const hi = after ?? lo + (n + 1) * 10
  if (climbing && hi - lo >= n + 1) {
    return { sorts: Array.from({ length: n }, (_, k) => lo + Math.floor(((k + 1) * (hi - lo)) / (n + 1))), renumbered: new Map() }
  }
  const renumbered = new Map<string, number>()
  const sorts: number[] = []
  let k = 1
  for (let i = 0; i <= rows.length; i++) {
    if (i === at) for (let m = 0; m < n; m++) sorts.push(k++ * 10)
    if (i < rows.length) { const s = k++ * 10; if (rows[i].sort !== s) renumbered.set(rows[i].id, s) }
  }
  return { sorts, renumbered }
}

export interface Moved<T> { rows: T[]; patches: Map<string, { sort?: number; level?: number }> }

/**
 * Take row `i` and what is under it to before `rows[at]`, its top line at `level`; what is under
 * it keeps its depth below it. Dropped inside itself it stays where it is (its level may still
 * change). Returns the lines in their new order and what changed on each.
 */
export function moveBlock<T extends Placed>(rows: T[], i: number, at: number, level: number): Moved<T> {
  const j = blockEnd(rows, i)
  const n = j - i
  const delta = level - (rows[i].level ?? 0)
  const rest = [...rows.slice(0, i), ...rows.slice(j)]
  const to = at <= i ? at : at < j ? i : at - n
  const patches = new Map<string, { sort?: number; level?: number }>()
  const stays = to === i
  const room = stays ? null : makeRoom(rest, to, n)
  const block = rows.slice(i, j).map((r, k) => {
    const next = { ...r }
    const p: { sort?: number; level?: number } = {}
    if (delta) { next.level = Math.max(0, Math.min(20, (r.level ?? 0) + delta)); if (next.level !== (r.level ?? 0)) p.level = next.level }
    if (room && room.sorts[k] !== r.sort) { next.sort = room.sorts[k]; p.sort = next.sort }
    if (p.sort != null || p.level != null) patches.set(r.id, p)
    return next
  })
  const others = rest.map((r) => {
    const s = room?.renumbered.get(r.id)
    if (s == null) return r
    patches.set(r.id, { sort: s })
    return { ...r, sort: s }
  })
  return { rows: [...others.slice(0, to), ...block, ...others.slice(to)], patches }
}

/**
 * The heading a line at `level` before `rows[at]` falls under — the category it is being put
 * in — or null at the top of the schedule.
 */
export function parentAt<T extends Placed>(rows: T[], at: number, level: number, outlined = isOutline(rows)): T | null {
  for (let k = at - 1; k >= 0; k--) {
    const r = rows[k]
    if (r.is_heading && (!outlined || (r.level ?? 0) < level)) return r
    if (outlined && (r.level ?? 0) < level) return null
  }
  return null
}

type Token = { id: string } | { add: number }

/**
 * The order of the schedule once a new issue of it is read in. The issue's lines take the order
 * it prints them in. A line the issue does not have — one added by hand from a meeting, or one
 * the contractor dropped — stays behind the line it followed, so it keeps its place and its
 * category instead of falling to the bottom.
 */
export function issueOrder(current: string[], issue: Token[]): Token[] {
  const out: Token[] = [...issue]
  const where = new Map<string, number>()
  const index = () => { where.clear(); out.forEach((t, i) => { if ('id' in t) where.set(t.id, i) }) }
  index()
  current.forEach((id, i) => {
    if (where.has(id)) return
    const pred = i > 0 ? where.get(current[i - 1]) : undefined
    out.splice(pred == null ? 0 : pred + 1, 0, { id })
    index()
  })
  return out
}
