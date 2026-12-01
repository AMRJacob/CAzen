// node --experimental-strip-types punch.test.ts — punch lists: sort, headings, filters, tags, title suggestions.
import { numberItems, readNumbers, sortPunch, groupPunch, filterPunch, tagsOf, roomsOf, titleSuggestions, settleTag, NO_FILTER } from '../src/lib/punch.ts'
let bad = 0
const eq = (name: string, got: unknown, want: unknown) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`}`) }
const O = (id: string, ref: number | null, room: string | null, trade: string | null, area: string | null, day: string, tags: string[] = [], status = 'open', title = id) =>
  ({ id, ref, room, trade, area, observed_on: day, created_at: `${day}T00:00:0${id.length}Z`, tags, status, title })
const L = [
  O('a', 3, 'Room 10', 'Paint', 'Bldg A', '2026-11-20', ['Owner item']),
  O('b', 1, 'Room 2', 'Drywall', 'Bldg B', '2026-11-22', ['Non-conforming']),
  O('c', 2, null, 'Paint', null, '2026-11-21', [], 'closed'),
  O('d', null, 'room 2', null, 'Bldg A', '2026-11-19', ['non-conforming', 'Owner item']),
]
eq('by room: natural order, any spelling together, none last', groupPunch(L, 'room').map((g) => [g.name, g.items.map((o) => o.id)]),
  [['Room 2', ['b', 'd']], ['Room 10', ['a']], ['No room given', ['c']]])
eq('by trade', groupPunch(L, 'trade').map((g) => [g.name, g.items.map((o) => o.id)]), [['Drywall', ['b']], ['Paint', ['c', 'a']], ['No trade', ['d']]])
eq('by number: no headings, unnumbered last', groupPunch(L, 'number').map((g) => [g.name, g.items.map((o) => o.id)]), [[null, ['b', 'c', 'a', 'd']]])
eq('by date', sortPunch(L, 'date').map((o) => o.id), ['d', 'a', 'c', 'b'])
eq('filter: open only', filterPunch(L, { ...NO_FILTER, open: true }).map((o) => o.id), ['a', 'b', 'd'])
eq('filter: every tag, any spelling', filterPunch(L, { ...NO_FILTER, tags: ['Non-Conforming', 'owner item'] }).map((o) => o.id), ['d'])
eq('filter: building', filterPunch(L, { ...NO_FILTER, building: 'bldg a' }).map((o) => o.id), ['a', 'd'])
eq('tags: most used first, first spelling', tagsOf(L), ['Non-conforming', 'Owner item'])
eq('rooms', roomsOf(L), ['Room 2', 'Room 10'])
const T = [{ title: 'Paint touch-up at door frame' }, { title: 'Paint touch-up at door frame' }, { title: 'Ceiling tile stained' }, { title: 'Door closer adjust' }, { title: 'Touch-up paint, corridor' }]
eq('titles: starting first, most used, then containing', titleSuggestions('pai', T), ['Paint touch-up at door frame', 'Touch-up paint, corridor'])
eq('titles: words anywhere', titleSuggestions('door', T), ['Door closer adjust', 'Paint touch-up at door frame'])
eq('titles: nothing under two letters', titleSuggestions('d', T), [])
eq('titles: not the one typed exactly', titleSuggestions('ceiling tile stained', T), [])
eq('tag joins spelling in use', settleTag(' owner  ITEM', ['Owner item']), 'Owner item')
// Numbers on one punch list (12/1): from 1, oldest first, kept, never reissued.
const I = (id: string, at: string) => ({ id, created_at: at })
const n1 = numberItems([I('x', '2026-12-01T02'), I('w', '2026-12-01T01'), I('v', '2026-12-01T03')], readNumbers(undefined))
eq('first numbering: oldest first from 1', [n1.numbers, n1.last, n1.changed], [{ w: 1, x: 2, v: 3 }, 3, true])
const n2 = numberItems([I('w', '2026-12-01T01'), I('v', '2026-12-01T03'), I('u', '2026-12-01T04')], { numbers: n1.numbers, last: n1.last })
eq('one taken off, one added: the rest keep theirs, the new one is 4 not 2', [n2.numbers.w, n2.numbers.v, n2.numbers.u], [1, 3, 4])
eq('nothing new: unchanged', numberItems([I('w', '2026-12-01T01')], { numbers: n2.numbers, last: n2.last }).changed, false)
eq('put back: keeps its old number', numberItems([I('x', '2026-12-01T02')], { numbers: n2.numbers, last: n2.last }).numbers.x, 2)
const clash = numberItems([I('p', '2026-12-01T01'), I('q', '2026-12-01T02')], { numbers: { p: 5, q: 5 }, last: 5 })
eq('two given the same number: the older keeps it', [clash.numbers.p, clash.numbers.q], [5, 6])
eq('read: junk ignored, last never below the highest', readNumbers({ numbers: { a: 4, b: 'x' }, last: 2 }), { numbers: { a: 4 }, last: 4 })
eq('sorted by the list\'s numbers when given', sortPunch(L, 'number', (o) => ({ a: 1, b: 3, c: 2, d: 4 } as Record<string, number>)[o.id]).map((o) => o.id), ['a', 'c', 'b', 'd'])

if (bad) { console.log(`${bad} failed`); process.exit(1) }
