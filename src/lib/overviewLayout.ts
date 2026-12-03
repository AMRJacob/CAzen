/**
 * How a person arranges a project's Overview (Jacob, 12/3: right-click a card to add and remove
 * cards, change their size and move them). The cards are fixed kinds; what is arranged is their
 * order, which are hidden, and how wide each is. Height follows what is in a card.
 *
 * Kept per person (with their sign-in, src/lib/personal.ts) and per kind of screen, as notebook
 * page layouts are: a desk, a tablet and a phone each have their own.
 */
export type CardId = 'contract' | 'progress' | 'benchmarks' | 'observations' | 'issued' | 'people'
export type ScreenKind = 'desktop' | 'tablet' | 'phone'

export const CARDS: { id: CardId; label: string; w: number }[] = [
  { id: 'contract', label: 'Contract', w: 6 },
  { id: 'progress', label: 'Progress', w: 6 },
  { id: 'benchmarks', label: 'Schedule benchmarks', w: 12 },
  { id: 'observations', label: 'Observations', w: 12 },
  { id: 'issued', label: 'Last issued', w: 12 },
  { id: 'people', label: 'People', w: 12 },
]
/** Widths a card can be, in twelfths of the row. */
export const WIDTHS: { w: number; label: string; short: string }[] = [
  { w: 4, label: 'A third', short: '⅓' }, { w: 6, label: 'Half', short: '½' }, { w: 8, label: 'Two-thirds', short: '⅔' }, { w: 12, label: 'Full width', short: 'Full' },
]

export interface OvLayout { order: CardId[]; hidden: CardId[]; width: Partial<Record<CardId, number>> }
export type OvLayouts = Partial<Record<ScreenKind, OvLayout>>

const known = new Set(CARDS.map((c) => c.id))
export const labelOf = (id: CardId) => CARDS.find((c) => c.id === id)!.label

/** A stored layout made whole: every card in the order (a card added to CAzen later joins at its usual place), widths in range. */
export function resolve(raw: OvLayout | undefined): OvLayout {
  const order = (raw?.order ?? []).filter((id) => known.has(id))
  for (const [k, c] of CARDS.entries()) {
    if (order.includes(c.id)) continue
    // After the card that comes before it by default, or first.
    const prev = CARDS.slice(0, k).reverse().find((p) => order.includes(p.id))
    order.splice(prev ? order.indexOf(prev.id) + 1 : 0, 0, c.id)
  }
  const width: Partial<Record<CardId, number>> = {}
  for (const c of CARDS) {
    const w = raw?.width?.[c.id]
    width[c.id] = WIDTHS.some((x) => x.w === w) ? w! : c.w
  }
  return { order, hidden: (raw?.hidden ?? []).filter((id) => known.has(id)), width }
}

/** The order with `id` taken out and put before `before` (or last, with null). */
export function moveBefore(order: CardId[], id: CardId, before: CardId | null): CardId[] {
  const rest = order.filter((x) => x !== id)
  const at = before ? rest.indexOf(before) : -1
  return at < 0 ? [...rest, id] : [...rest.slice(0, at), id, ...rest.slice(at)]
}

/** One step earlier or later among the cards that are shown. */
export function step(l: OvLayout, id: CardId, by: -1 | 1, shown: CardId[]): CardId[] {
  const at = shown.indexOf(id), to = shown[at + by]
  if (at < 0 || !to) return l.order
  return by < 0 ? moveBefore(l.order, id, to) : moveBefore(l.order, to, id)
}
