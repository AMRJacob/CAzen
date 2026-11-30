/**
 * Buildings on a project, for observations.
 *
 * An observation's building is its `area` column — the field that was "Area" until 11/20 and was
 * empty on every observation when it became the building (Jacob, 11/30). There is no list to set
 * up: a building typed once on a project is offered on every observation after it, so the list is
 * simply the buildings the project's observations already name.
 */

type Named = { area: string | null; created_at?: string }

/** Two spellings of one building are one building: "Bldg A", "bldg a ", "Bldg  A". */
export const buildingKey = (s: string | null | undefined) => (s ?? '').trim().replace(/\s+/g, ' ').toLowerCase()

/** "Bldg 2" before "Bldg 10". */
const natural = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })

/**
 * The buildings named on a project, each once, in natural order. Where one has been spelt two
 * ways, the spelling used most is the one offered; on a tie, the one used first.
 */
export function buildingsOf(list: readonly Named[]): string[] {
  const seen = new Map<string, Map<string, { n: number; first: string }>>()
  list.forEach((o, i) => {
    const key = buildingKey(o.area)
    if (!key) return
    const spelt = (o.area ?? '').trim().replace(/\s+/g, ' ')
    // Without a time, place in the list stands in for it (later in the list = later made).
    const at = o.created_at ?? String(i).padStart(9, '0')
    const ways = seen.get(key) ?? new Map<string, { n: number; first: string }>()
    const w = ways.get(spelt)
    ways.set(spelt, { n: (w?.n ?? 0) + 1, first: w && w.first < at ? w.first : at })
    seen.set(key, ways)
  })
  return [...seen.values()]
    .map((ways) => [...ways.entries()].reduce((a, b) => (b[1].n > a[1].n || (b[1].n === a[1].n && b[1].first < a[1].first) ? b : a))[0])
    .sort(natural.compare)
}

/** What the list is narrowed to: every building, one building (by key), or those with none. */
export type BuildingFilter = { kind: 'all' } | { kind: 'none' } | { kind: 'one'; key: string }

export function inBuilding<T extends Named>(list: readonly T[], f: BuildingFilter): T[] {
  if (f.kind === 'all') return [...list]
  if (f.kind === 'none') return list.filter((o) => !buildingKey(o.area))
  return list.filter((o) => buildingKey(o.area) === f.key)
}

/**
 * The list under a heading per building, buildings in natural order and "No building" last.
 * Within a heading the list keeps the order it came in.
 */
export function byBuilding<T extends Named>(list: readonly T[]): { name: string | null; items: T[] }[] {
  const names = buildingsOf(list)
  const out = names.map((name) => ({ name: name as string | null, items: list.filter((o) => buildingKey(o.area) === buildingKey(name)) }))
  const none = list.filter((o) => !buildingKey(o.area))
  if (none.length) out.push({ name: null, items: none })
  return out
}

/** The spelling already in use for what was typed, so "bldg a" joins "Bldg A" rather than starting another. */
export function settle(typed: string, known: readonly string[]): string | null {
  const key = buildingKey(typed)
  if (!key) return null
  return known.find((k) => buildingKey(k) === key) ?? typed.trim().replace(/\s+/g, ' ')
}
