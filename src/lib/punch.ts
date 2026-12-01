/**
 * Punch lists: how a list of observations is sorted, headed, filtered and offered back.
 *
 * Dependency-free, so the same order is used by the punch list on screen, by its exported PDF and
 * by the checks. A punch list's headings are whatever it is sorted by (Jacob, 11/30): sorted by
 * room, a heading per room; by trade, a heading per trade; by number or date, no headings.
 */

import { divisionHeading } from './tradeDivisions.ts'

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
  /** Who made it (their account). */
  created_by?: string | null
}

export type SortBy = 'room' | 'building' | 'trade' | 'number' | 'date'
export const SORTS: { key: SortBy; label: string }[] = [
  { key: 'room', label: 'Room / location' },
  { key: 'building', label: 'Building' },
  { key: 'trade', label: 'Trade (CSI division)' },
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
  // By CSI division, as architects think of scope (Jacob, 12/1).
  if (by === 'trade') return tidy(o.trade) ? divisionHeading(o.trade) : 'No trade'
  return null
}
const EMPTY = new Set(['no room given', 'no building', 'no trade'])

/** An item's number for ordering: its number on this punch list when given, else the project's. */
export type NumberOf = (o: Punchable) => number | null | undefined

/** The order within a heading, and across the list when there are none: by number, then when made. */
const numbered = (numberOf: NumberOf) => (a: Punchable, b: Punchable) =>
  (numberOf(a) ?? Number.MAX_SAFE_INTEGER) - (numberOf(b) ?? Number.MAX_SAFE_INTEGER) || a.created_at.localeCompare(b.created_at)

export function sortPunch<T extends Punchable>(list: readonly T[], by: SortBy, numberOf: NumberOf = (o) => o.ref): T[] {
  const byNumber = numbered(numberOf)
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
export function groupPunch<T extends Punchable>(list: readonly T[], by: SortBy, numberOf?: NumberOf): { name: string | null; items: T[] }[] {
  const sorted = sortPunch(list, by, numberOf)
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
  /** Only items made by this person (account id), so each can work on their own (Jacob, 12/1); null for anyone. */
  by?: string | null
}
export const NO_FILTER: PunchFilter = { open: false, tags: [], building: null, by: null }

export function filterPunch<T extends Punchable>(list: readonly T[], f: PunchFilter): T[] {
  const want = f.tags.map(key)
  return list.filter((o) =>
    (!f.open || o.status !== 'closed') &&
    (f.building === null || key(o.area) === f.building) &&
    (!f.by || o.created_by === f.by) &&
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

/**
 * Item numbers on one punch list (Jacob, 12/1): each list counts its own items from 1, so a
 * contractor's "number 7" means one thing on that list. The project-wide observation number stays
 * internal. Kept on the list's page (`widgets._punch.numbers`, by observation id) so an item keeps
 * its number when others are added, sorted or taken off, and a number is never handed out twice
 * (`last`). An item on two lists has a number on each.
 */
export interface PunchNumbers { numbers: Record<string, number>; last: number }

export function readNumbers(w: { numbers?: unknown; last?: unknown } | undefined | null): PunchNumbers {
  const numbers: Record<string, number> = {}
  const raw = w?.numbers
  if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (typeof v === 'number' && v > 0) numbers[k] = Math.floor(v)
  const top = Math.max(0, ...Object.values(numbers))
  return { numbers, last: Math.max(top, typeof w?.last === 'number' ? w.last : 0) }
}


/** Rows a punch list adds to its PDF header (its settings window), kept with its own settings on the page. */
export function headerFieldsOf(p: { widgets?: Record<string, unknown> | null }): { label: string; value: string }[] {
  const w = p.widgets?._punch as { fields?: unknown } | undefined
  if (!w || !Array.isArray(w.fields)) return []
  return w.fields.filter((f): f is { label: string; value: string } => !!f && typeof f === 'object' && typeof (f as { label?: unknown }).label === 'string' && typeof (f as { value?: unknown }).value === 'string')
}

/**
 * A punch list's own order (Jacob, 12/1): its locations in the order they are put in, and the
 * items under each; numbers run 1, 2, 3 from the top of the page to the bottom. Kept on the list's
 * page as the order of item ids (`widgets._punch.seq`). Numbers are not stored, so two people can
 * never be given the same one: an item the kept order does not have yet (added on another phone,
 * or just now) goes to the end of its location, or a new location at the bottom.
 */
export interface Arranged<T> { groups: { name: string; key: string; items: T[] }[]; seq: string[]; numbers: Record<string, number>; changed: boolean }

const roomKey = (o: Punchable) => key(o.room)

export function arrange<T extends Punchable>(items: readonly T[], seq: readonly string[] | null | undefined, earlier?: Record<string, number>): Arranged<T> {
  const byId = new Map(items.map((o) => [o.id, o]))
  const order: T[] = []
  const seen = new Set<string>()
  for (const id of seq ?? []) { const o = byId.get(id); if (o && !seen.has(id)) { order.push(o); seen.add(id) } }
  // Not in the kept order: as numbered before this (if they were), then oldest first.
  const rest = items.filter((o) => !seen.has(o.id)).sort((a, b) =>
    (earlier?.[a.id] ?? Number.MAX_SAFE_INTEGER) - (earlier?.[b.id] ?? Number.MAX_SAFE_INTEGER) || a.created_at.localeCompare(b.created_at) || (a.id < b.id ? -1 : 1))
  for (const o of rest) {
    let at = -1
    for (let k = order.length - 1; k >= 0; k--) if (roomKey(order[k]) === roomKey(o)) { at = k; break }
    if (at < 0) order.push(o); else order.splice(at + 1, 0, o)
  }
  // Under headings by location, in the order each location first comes.
  const groups: Arranged<T>['groups'] = []
  const index = new Map<string, number>()
  for (const o of order) {
    const k = roomKey(o)
    if (!index.has(k)) { index.set(k, groups.length); groups.push({ name: tidy(o.room) || 'No room given', key: k, items: [] }) }
    groups[index.get(k)!].items.push(o)
  }
  const flat = groups.flatMap((g) => g.items.map((o) => o.id))
  const numbers: Record<string, number> = {}
  flat.forEach((id, k) => { numbers[id] = k + 1 })
  return { groups, seq: flat, numbers, changed: flat.join() !== (seq ?? []).join() }
}

/** The kept order with one location moved to before another (or to the end, `before` null). */
export function moveGroup(groups: { key: string; items: { id: string }[] }[], from: string, before: string | null): string[] {
  const g = groups.find((x) => x.key === from)
  if (!g) return groups.flatMap((x) => x.items.map((o) => o.id))
  const others = groups.filter((x) => x.key !== from)
  const at = before === null ? others.length : Math.max(0, others.findIndex((x) => x.key === before))
  return [...others.slice(0, at), g, ...others.slice(at)].flatMap((x) => x.items.map((o) => o.id))
}

/**
 * Punch list items pasted from a Word or Google document (Jacob, 12/1): each line an item. Bullets,
 * checkboxes and list numbers are taken off the front. A short line ending in a colon, or a short
 * line in capitals, is a location heading for the lines under it. A table row pasted as cells
 * (tabs) is location then item, with a leading number cell dropped. With `colon` on, "Room 104:
 * patch wall" is location and item too.
 */
export interface Pasted { room: string | null; title: string }
const LEAD = /^\s*(?:[\u2022\u00b7\u25aa\u25e6\u2023\u2043\u25cf\u25cb\u25a1\u2610\u2611\u2612\u2713\u2714\-\u2013\u2014*>]|\[\s?[xX]?\s?\]|\(?\d{1,3}[.)\]]|\(?[a-zA-Z][.)](?=\s)|#\s*\d+[.):]?|\d{1,3}\s+-)\s*/

export function parsePasted(text: string, opts: { colon?: boolean; room?: string | null } = {}): Pasted[] {
  const out: Pasted[] = []
  let room: string | null = opts.room?.trim() || null
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    let line = raw.replace(/\u00a0/g, ' ')
    if (!line.trim()) continue
    let cells = line.split('\t').map((c) => c.trim()).filter(Boolean)
    if (cells.length > 1) {
      if (/^(?:#?\d{1,4}[.)]?|item|no\.?|#)$/i.test(cells[0])) cells = cells.slice(1)
      if (cells.length > 1) {
        // A header row of a table (Location / Item / Description) is not an item.
        if (/^(room|location|area)$/i.test(cells[0]) && /^(item|description|deficiency|work|note)/i.test(cells[1])) continue
        out.push({ room: cells[0].replace(/:$/, ''), title: cells.slice(1).join(' \u2014 ') })
        continue
      }
      line = cells[0]
    }
    for (let k = 0; k < 3 && LEAD.test(line); k++) line = line.replace(LEAD, '')
    line = line.replace(/\s+/g, ' ').trim()
    if (!line) continue
    const heading = (/:$/.test(line) && line.length <= 60) || (line.length <= 40 && /[A-Z]/.test(line) && !/[a-z]/.test(line) && !/[.!?]$/.test(line))
    if (heading) { room = line.replace(/:$/, '').trim(); continue }
    const m = opts.colon ? /^([^:]{1,30}):\s+(.+)$/.exec(line) : null
    if (m) { out.push({ room: m[1].trim(), title: m[2].trim() }); continue }
    out.push({ room, title: line })
  }
  return out
}
