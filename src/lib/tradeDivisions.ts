import { CSI_DIVISIONS } from './csi.ts'

/**
 * Where each built-in trade falls in CSI MasterFormat, and the trades under their divisions —
 * how architects think about scope (Jacob, 12/1). The trades' section numbers are from memory, as
 * before; only the division matters for grouping, and division titles come from `csi.ts`.
 */
/** Division titles, from the project's CSI list (`csi.ts`). */
export const DIVISIONS: Record<string, string> = Object.fromEntries(CSI_DIVISIONS)

type Shape = 'circle' | 'square' | 'diamond' | 'triangle' | 'hexagon' | 'flag'
/** One element of the work under its division: what an observation's trade names (Jacob, 12/1). */
export interface Element { name: string; div: string; shape: Shape; text: string; colour: string }

/*
 * The elements, division by division, in the order they come on a job. Those that were trades
 * before 12/1 keep their name, letters, shape and colour (marked *), so earlier observations and
 * their pins look as they did. New ones take the colour and shape of their division's first.
 */
const D = (div: string, shape: Shape, colour: string, items: [string, string, string?, Shape?][]): Element[] =>
  items.map(([name, text, own, ownShape]) => ({ name, div, shape: ownShape ?? shape, text, colour: own ?? colour }))
export const ELEMENTS: Element[] = [
  ...D('01', 'triangle', '#555b57', [['General', 'Ge'], ['Temporary facilities', 'Tf'], ['Cleaning', 'Cl']]),
  ...D('02', 'triangle', '#6b4f3a', [['Demolition / Abatement', 'De'], ['Existing construction', 'Ex']]),
  ...D('03', 'square', '#6f757b', [['Concrete', 'Co'], ['Foundations', 'Fd'], ['Slabs', 'Sb'], ['Concrete walls', 'Cn'], ['Precast', 'Pc']]),
  ...D('04', 'square', '#a0522d', [['Masonry', 'Ma'], ['Brick', 'Br'], ['CMU', 'Cm'], ['Stone', 'Sn']]),
  ...D('05', 'square', '#4a5a6a', [['Steel', 'St'], ['Metal deck', 'Dk'], ['Misc. metals', 'Mm', '#56636f'], ['Railings', 'Rl']]),
  ...D('06', 'diamond', '#9a6b2f', [['Carpentry', 'Ca'], ['Casework / Millwork', 'Mw', '#8c5a2b', 'circle'], ['Countertops', 'Ct'], ['Wood trim', 'Wt']]),
  ...D('07', 'diamond', '#2c5d8a', [['Roofing', 'Ro', '#2f6f6f'], ['Waterproofing / Air barrier', 'Wp'], ['Insulation', 'In', '#c27c2c'], ['Siding / Metal panels', 'Pn', '#4f6d7a'],
    ['Flashing / Sheet metal', 'Sm'], ['Gutters / Downspouts', 'Gd'], ['Firestopping', 'Fs', '#a8322d'], ['Sealants', 'Jt', '#3a7d8c']]),
  ...D('08', 'diamond', '#5b6b2f', [['Doors / Hardware', 'Dr'], ['Door frames', 'Df'], ['Windows', 'Wn', '#1f6fa8'], ['Glazing', 'Gl', '#1f6fa8'], ['Storefront / Curtain wall', 'Cw', '#1d5d8f'],
    ['Overhead / Coiling doors', 'Oh', '#66733a'], ['Skylights', 'Sk', '#1f6fa8'], ['Louvers', 'Lo']]),
  ...D('09', 'circle', '#b07a00', [['Drywall', 'Dw'], ['Ceilings', 'Ce', '#3f7f9f'], ['Flooring', 'Fl', '#a83a5b'], ['Tile', 'Ti', '#a2496b'], ['Base', 'Ba', '#a83a5b'],
    ['Paint', 'Pa', '#7b4fa3'], ['Wall coverings / Acoustic', 'Wc', '#8a4f9e']]),
  ...D('10', 'circle', '#6a5a8c', [['Specialties', 'Sp'], ['Signage', 'Sg'], ['Toilet accessories', 'Ta'], ['Toilet partitions', 'Tp'], ['Fire extinguishers / Cabinets', 'Fx']]),
  ...D('11', 'triangle', '#5a6b60', [['Equipment', 'Eq'], ['Kitchen equipment', 'Ke']]),
  ...D('12', 'circle', '#94653f', [['Furnishings', 'Fu'], ['Window shades', 'Ws']]),
  ...D('14', 'hexagon', '#4c4f8a', [['Elevators', 'Ev']]),
  ...D('21', 'hexagon', '#b3261e', [['Fire protection', 'Fp']]),
  ...D('22', 'hexagon', '#1f4e79', [['Plumbing', 'Pl'], ['Plumbing fixtures', 'Px'], ['Piping', 'Pi']]),
  ...D('23', 'hexagon', '#c0392b', [['Mechanical', 'Me'], ['Ductwork', 'Du'], ['Grilles / Diffusers', 'Gr'], ['HVAC equipment', 'Hv']]),
  ...D('25', 'hexagon', '#d0642a', [['Controls / BAS', 'Bs']]),
  ...D('26', 'hexagon', '#d98200', [['Electrical', 'El'], ['Lighting', 'Lt'], ['Devices / Receptacles', 'Dv'], ['Panels / Switchgear', 'Pg']]),
  ...D('27', 'hexagon', '#2f7fa0', [['Low voltage / Data / AV', 'Lv']]),
  ...D('28', 'hexagon', '#c2185b', [['Fire alarm / Security', 'Fa']]),
  ...D('31', 'square', '#8a6d3b', [['Sitework', 'Si'], ['Earthwork', 'Ew', '#7a5c2e'], ['Erosion control', 'Ec']]),
  ...D('32', 'square', '#5c5f66', [['Paving / Striping', 'Pv'], ['Sidewalks / Curbs', 'Sw'], ['Fencing', 'Fe', '#6d6a4b'], ['Landscaping / Irrigation', 'La', '#3c7a32'], ['Site furnishings', 'Sh']]),
  ...D('33', 'square', '#2d6e5e', [['Site utilities', 'Ut'], ['Storm drainage', 'Sd']]),
]
/** An element's division, kept as "dd 00" for the order within a division (the catalogue's order). */
export const CSI: Record<string, string> = Object.fromEntries(ELEMENTS.map((e, i) => [e.name, `${e.div} ${String(i).padStart(3, '0')}`]))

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
