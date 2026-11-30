/**
 * Punch lists: how a list of observations is sorted, headed, filtered and offered back.
 *
 * Dependency-free, so the same order is used by the punch list on screen, by its exported PDF and
 * by the checks. A punch list's headings are whatever it is sorted by (Jacob, 11/30): sorted by
 * room, a heading per room; by trade, a heading per trade; by number or date, no headings.
 */

export interface Punchable {
  id: string
  title: string
  status: string
  trade: string | null
  area: string | null
  observed_on: string
  created_at: string
  ref?: number | null
  room?: string | null
  tags?: string[]
}

export type SortBy = 'room' | 'building' | 'trade' | 'number' | 'date'
export const SORTS: { key: SortBy; label: string }[] = [
  { key: 'room', label: 'Room / location' },
  { key: 'building', label: 'Building' },
  { key: 'trade', label: 'Trade' },
  { key: 'number', label: 'Number' },
  { key: 'date', label: 'Date' },
]

/** "Room 2" before "Room 10". */
const natural = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
const tidy = (s: string | null | undefined) => (s ?? '').trim().replace(/\s+/g, ' ')
const key = (s: string | null | undefined) => tidy(s).toLowerCase()

/** What heads an item when sorted this way; null when the sort has no headings. */
export function headingOf(o: Punchable, by: SortBy): string | null {
  if (by === 'room') return tidy(o.room) || 'No room given'
  if (by === 'building') return tidy(o.area) || 'No building'
  if (by === 'trade') return tidy(o.trade) || 'No trade'
  return null
}
const EMPTY = new Set(['no room given', 'no building', 'no trade'])

/** The order within a heading, and across the list when there are none: by number, then when made. */
const byNumber = (a: Punchable, b: Punchable) =>
  (a.ref ?? Number.MAX_SAFE_INTEGER) - (b.ref ?? Number.MAX_SAFE_INTEGER) || a.created_at.localeCompare(b.created_at)

export function sortPunch<T extends Punchable>(list: readonly T[], by: SortBy): T[] {
  const out = [...list]
  if (by === 'date') return out.sort((a, b) => a.observed_on.localeCompare(b.observed_on) || byNumber(a, b))
  if (by === 'number') return out.sort(byNumber)
  return out.sort((a, b) => {
    const ha = headingOf(a, by)!, hb = headingOf(b, by)!
    // An item with nothing to head it under goes last, not first.
    const ea = EMPTY.has(ha.toLowerCase()), eb = EMPTY.has(hb.toLowerCase())
    if (ea !== eb) return ea ? 1 : -1
    return natural.compare(ha, hb) || byNumber(a, b)
  })
}

/** The list under its headings, in order. One group with a null name when the sort has none. */
export function groupPunch<T extends Punchable>(list: readonly T[], by: SortBy): { name: string | null; items: T[] }[] {
  const sorted = sortPunch(list, by)
  if (headingOf(sorted[0] ?? ({} as T), by) === null || !sorted.length) return [{ name: null, items: sorted }]
  const out: { name: string | null; items: T[] }[] = []
  for (const o of sorted) {
    const h = headingOf(o, by)!
    const last = out[out.length - 1]
    if (last && key(last.name) === key(h)) last.items.push(o)
    else out.push({ name: h, items: [o] })
  }
  return out
}

export interface PunchFilter {
  /** Open items only. */
  open: boolean
  /** Only items carrying every one of these tags. */
  tags: string[]
  /** Only items in this building (by key); null for any. */
  building: string | null
}
export const NO_FILTER: PunchFilter = { open: false, tags: [], building: null }

export function filterPunch<T extends Punchable>(list: readonly T[], f: PunchFilter): T[] {
  const want = f.tags.map(key)
  return list.filter((o) =>
    (!f.open || o.status !== 'closed') &&
    (f.building === null || key(o.area) === f.building) &&
    want.every((t) => (o.tags ?? []).some((x) => key(x) === t)))
}

/** Every tag used on a project, each once, the most used first. */
export function tagsOf(list: readonly Punchable[]): string[] {
  const seen = new Map<string, { name: string; n: number }>()
  for (const o of list) for (const t of o.tags ?? []) {
    const k = key(t)
    if (!k) continue
    const was = seen.get(k)
    seen.set(k, { name: was?.name ?? tidy(t), n: (was?.n ?? 0) + 1 })
  }
  return [...seen.values()].sort((a, b) => b.n - a.n || natural.compare(a.name, b.name)).map((x) => x.name)
}

/** Tags offered before a project has any of its own: the kinds the old observation types named. */
export const STARTER_TAGS = ['Non-conforming', 'Needs clarification', 'Progress', 'Owner item', 'Safety']

/** Rooms used on a project, each once, in natural order — offered when typing one. */
export function roomsOf(list: readonly Punchable[]): string[] {
  const seen = new Map<string, string>()
  for (const o of list) { const k = key(o.room); if (k && !seen.has(k)) seen.set(k, tidy(o.room)) }
  return [...seen.values()].sort(natural.compare)
}

/**
 * Titles typed before that match what is being typed (Jacob, 11/30: autofill from previous
 * titles). Each title once; those starting with the words typed first, then those containing
 * them; the most used before the rest. Nothing is offered for fewer than two letters, or for a
 * title that is already exactly what is typed.
 */
export function titleSuggestions(typed: string, list: readonly { title: string }[], max = 6): string[] {
  const q = key(typed)
  if (q.length < 2) return []
  const count = new Map<string, { name: string; n: number }>()
  for (const o of list) {
    const k = key(o.title)
    if (!k || k === q) continue
    const was = count.get(k)
    count.set(k, { name: was?.name ?? tidy(o.title), n: (was?.n ?? 0) + 1 })
  }
  const words = q.split(' ')
  const scored = [...count.entries()].flatMap(([k, v]) => {
    if (k.startsWith(q)) return [{ v, rank: 0 }]
    if (words.every((w) => k.includes(w))) return [{ v, rank: 1 }]
    return []
  })
  return scored.sort((a, b) => a.rank - b.rank || b.v.n - a.v.n || natural.compare(a.v.name, b.v.name)).slice(0, max).map((x) => x.v.name)
}

/** A tag as typed, joined to the spelling already in use. */
export function settleTag(typed: string, known: readonly string[]): string | null {
  const k = key(typed)
  if (!k) return null
  return known.find((t) => key(t) === k) ?? tidy(typed)
}
