// node --experimental-strip-types punch.test.ts — punch lists: sort, headings, filters, tags, title suggestions.
import { arrange, moveGroup, parsePasted, readNumbers, sortPunch, groupPunch, filterPunch, tagsOf, roomsOf, titleSuggestions, settleTag, NO_FILTER } from '../src/lib/punch.ts'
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
eq('by trade: under CSI divisions (12/1)', groupPunch(L, 'trade').map((g) => [g.name, g.items.map((o) => o.id)]), [['09 Finishes', ['b', 'c', 'a']], ['No trade', ['d']]])
eq('divisions in CSI order; a firm\'s own trade under Other trades', groupPunch([{ ...L[0], id: 'x', trade: 'Concrete' }, { ...L[1], id: 'y', trade: 'Owner punch' }, { ...L[2], id: 'z', trade: 'Glazing' }], 'trade').map((g) => g.name), ['03 Concrete', '08 Openings', 'Other trades'])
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
eq('read: junk ignored, last never below the highest', readNumbers({ numbers: { a: 4, b: 'x' }, last: 2 }), { numbers: { a: 4 }, last: 4 })
eq('sorted by the list\'s numbers when given', sortPunch(L, 'number', (o) => ({ a: 1, b: 3, c: 2, d: 4 } as Record<string, number>)[o.id]).map((o) => o.id), ['a', 'c', 'b', 'd'])

// The list's own order (12/1): locations as put, numbers top to bottom, nothing stored twice.
const P = (id: string, room: string | null, at: string) => ({ id, room, title: id, status: 'open', trade: null, area: null, observed_on: '2026-12-01', created_at: `2026-12-01T${at}` })
const items = [P('r224', 'Room 224', '01'), P('ext', 'Exterior', '02'), P('roof1', 'Roof', '03'), P('roof2', 'Roof', '04')]
const a1 = arrange(items, null)
eq('first: locations as they were first used, numbered down the page', [a1.groups.map((g) => g.name), a1.numbers], [['Room 224', 'Exterior', 'Roof'], { r224: 1, ext: 2, roof1: 3, roof2: 4 }])
const a2 = arrange([...items, P('ext2', 'exterior', '05')], a1.seq)
eq('a new item goes to the end of its location; the ones below move down', [a2.seq, a2.numbers.roof1, a2.changed], [['r224', 'ext', 'ext2', 'roof1', 'roof2'], 4, true])
const a3 = arrange(items, ['roof2', 'ext', 'r224', 'roof1'])
eq('kept order: items of a location together, at its first place', a3.seq, ['roof2', 'roof1', 'ext', 'r224'])
eq('earlier numbers order the ones not yet placed', arrange(items, null, { roof2: 1, roof1: 2 }).seq, ['roof2', 'roof1', 'r224', 'ext'])
eq('a location moved, with its items', moveGroup(a1.groups, 'Roof'.toLowerCase(), 'room 224'), ['roof1', 'roof2', 'r224', 'ext'])
eq('to the end', moveGroup(a1.groups, 'room 224', null), ['ext', 'roof1', 'roof2', 'r224'])
eq('two phones each add one offline: both kept, no shared number', Object.values(arrange([...items, P('x', 'Roof', '06'), P('y', 'Roof', '06')], a1.seq).numbers).sort((p, q) => p - q), [1, 2, 3, 4, 5, 6])

// Pasted from Word / Google Docs (12/1).
eq('bullets, numbers and headings', parsePasted('EXTERIOR:\n\u2022 Clean brick faces\n2. Touch up paint\n\nROOF\n- Clean up seams\n\u2610 Repair fascia'), [
  { room: 'EXTERIOR', title: 'Clean brick faces' }, { room: 'EXTERIOR', title: 'Touch up paint' }, { room: 'ROOF', title: 'Clean up seams' }, { room: 'ROOF', title: 'Repair fascia' }])
eq('a table: number, location, item; its header row left out', parsePasted('No.\tLocation\tItem\n1\tRoom 224\tClean window sill\n2\tLobby\tAdjust closer'), [
  { room: 'Room 224', title: 'Clean window sill' }, { room: 'Lobby', title: 'Adjust closer' }])
eq('colon splits only when asked; a starting room', [parsePasted('Room 104: patch wall', { colon: true }), parsePasted('Patch wall at door', { room: 'Corridor' })], [[{ room: 'Room 104', title: 'patch wall' }], [{ room: 'Corridor', title: 'Patch wall at door' }]])
eq('a sentence in capitals stays an item', parsePasted('REPLACE CRACKED TILE AT ENTRY VESTIBULE FLOOR NEAR DOOR.'), [{ room: null, title: 'REPLACE CRACKED TILE AT ENTRY VESTIBULE FLOOR NEAR DOOR.' }])

if (bad) { console.log(`${bad} failed`); process.exit(1) }
