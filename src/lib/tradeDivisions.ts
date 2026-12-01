import { CSI_DIVISIONS } from './csi.ts'

/**
 * Where each built-in trade falls in CSI MasterFormat, and the trades under their divisions —
 * how architects think about scope (Jacob, 12/1). The trades' section numbers are from memory, as
 * before; only the division matters for grouping, and division titles come from `csi.ts`.
 */
/** Division titles, from the project's CSI list (`csi.ts`). */
export const DIVISIONS: Record<string, string> = Object.fromEntries(CSI_DIVISIONS)

export const CSI: Record<string, string> = {
  General: '01 00', Concrete: '03 00', Masonry: '04 00', Steel: '05 00', Carpentry: '06 00', Roofing: '07 50',
  'Doors / Hardware': '08 10', Glazing: '08 80', Drywall: '09 20', Ceilings: '09 50', Flooring: '09 60', Paint: '09 90',
  'Fire protection': '21 00', Plumbing: '22 00', Mechanical: '23 00', Electrical: '26 00', Sitework: '31 00',
  'Demolition / Abatement': '02 41', 'Misc. metals': '05 50', 'Casework / Millwork': '06 40',
  'Waterproofing / Air barrier': '07 10', Insulation: '07 21', 'Siding / Metal panels': '07 42', Firestopping: '07 84', Sealants: '07 92',
  'Overhead / Coiling doors': '08 33', 'Storefront / Curtain wall': '08 41', Tile: '09 30', 'Wall coverings / Acoustic': '09 72',
  Specialties: '10 00', Equipment: '11 00', Furnishings: '12 00', Elevators: '14 20', 'Controls / BAS': '25 00',
  'Low voltage / Data / AV': '27 00', 'Fire alarm / Security': '28 00', Earthwork: '31 20', 'Paving / Striping': '32 10',
  Fencing: '32 31', 'Landscaping / Irrigation': '32 80', 'Site utilities': '33 00',
}

const byLower = new Map(Object.entries(CSI).map(([k, v]) => [k.toLowerCase(), v]))
/** A trade's CSI division, as two digits, where it is one of the built-in trades. */
export const divisionOf = (trade: string | null | undefined): string | null => byLower.get((trade ?? '').trim().toLowerCase())?.slice(0, 2) ?? null
/** "08 Openings": how a division is headed. */
export const tradeDivisionLabel = (code: string) => `${code} ${DIVISIONS[code] ?? ''}`.trim()
/** The heading a trade comes under: its division, or "Other trades" for a firm's own. */
export const divisionHeading = (trade: string | null | undefined) => { const d = divisionOf(trade); return d ? tradeDivisionLabel(d) : 'Other trades' }

/** Trades under their divisions, in division order; a firm's own trades last, under Other trades. */
export function byDivision<T extends { trade: string }>(groups: T[]): { code: string | null; title: string; groups: T[] }[] {
  const out = new Map<string, { code: string | null; title: string; groups: T[] }>()
  for (const g of groups) {
    const d = divisionOf(g.trade)
    const k = d ?? 'zz'
    if (!out.has(k)) out.set(k, { code: d, title: d ? DIVISIONS[d] ?? d : 'Other trades', groups: [] })
    out.get(k)!.groups.push(g)
  }
  return [...out.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v)
}
