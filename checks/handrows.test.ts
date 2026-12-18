// Photo table rows arranged by hand (12/3): a photograph moved within and between rows, into a row
// of its own; a row's height set by hand, no higher than fills the width; the rest laid out after.
// Run: node --experimental-strip-types checks/handrows.test.ts
import assert from 'node:assert/strict'
import { layOut, placed, LOWEST } from '../src/lib/photoSheet.ts'

const o = { width: 532, height: 678, perRow: 2, pad: 5, line: 9.5, lines: () => 1 }
const P = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, ratio: 4 / 3 }))
const auto = layOut(P, o)
assert.deepEqual(auto.rows.map((r) => r.ids), [['a', 'b'], ['c', 'd', 'e']], 'by shape, with no photograph left alone at the end')

const rows0 = auto.rows.map((r) => ({ ids: r.ids, high: r.high }))
// Same rows by hand: the same boxes.
assert.deepEqual(layOut(P, { ...o, rows: rows0 }).boxes, auto.boxes, 'kept as drawn')
// "c" into a row of its own, at the top.
let r = placed(rows0, 'c', { before: 0 })
assert.deepEqual(r.map((x) => x.ids), [['c'], ['a', 'b'], ['d', 'e']])
const one = layOut(P, { ...o, rows: r })
assert.ok(one.rows[0].high > auto.rows[0].high * 1.8, `alone, it stands larger: ${one.rows[0].high} vs ${auto.rows[0].high}`)
assert.equal(one.boxes[0].id, 'c'); assert.equal(one.boxes[0].n, 1, 'numbered where it now stands')
// "e" into the first row after "c"; the emptied row goes.
r = placed(r, 'e', { into: 0, at: 1 })
assert.deepEqual(r.map((x) => x.ids), [['c', 'e'], ['a', 'b'], ['d']])
// Within its own row.
assert.deepEqual(placed(r, 'a', { into: 1, at: 2 }).map((x) => x.ids)[1], ['b', 'a'])
// Height: taller is held to filling the width, shorter to the least.
const big = layOut(P, { ...o, rows: [{ ids: ['a'], high: 5000 }] })
assert.ok(Math.abs(big.boxes[0].pw - (532 - 10)) < 0.5, 'as high as fills the width, no higher')
const small = layOut(P, { ...o, rows: [{ ids: ['a', 'b'], high: 1 }] })
assert.equal(Math.round(small.rows[0].high), LOWEST)
// Photographs not in a hand row are laid out after, by shape.
assert.deepEqual(layOut(P, { ...o, rows: [{ ids: ['e'] }] }).rows.map((x) => x.ids), [['e'], ['a', 'b'], ['c', 'd']])
// A photograph left out drops from its row.
assert.deepEqual(layOut(P.filter((p) => p.id !== 'a'), { ...o, rows: [{ ids: ['a', 'b'] }] }).rows[0].ids, ['b'])
// Every row spans the table from margin to margin (12/3), however few photographs are in it.
const spans = (L: ReturnType<typeof layOut>) => L.rows.every((r) => {
  const cells = L.boxes.filter((b) => r.ids.includes(b.id))
  return Math.abs(cells[0].x) < 0.01 && Math.abs(cells.reduce((t, b) => t + b.w, 0) - o.width) < 0.01
})
const mixed = [...P, { id: 'f', ratio: 3 / 4 }, { id: 'g', ratio: 3 / 4 }, { id: 'h', ratio: 3 / 4 }, { id: 'i', ratio: 3 / 4 }]
for (const perRow of [1, 2, 3, 4]) assert.ok(spans(layOut(mixed, { ...o, perRow })), `rows span at ${perRow} across`)
assert.ok(spans(one) && spans(small), 'hand rows span too')
// A row set lower than its shapes: each photograph covers its cell, trimmed evenly top and bottom.
const sb = small.boxes[0]
assert.ok(Math.abs(sb.fw - sb.pw) < 0.01 && sb.fh > sb.ph && Math.abs(sb.fy + (sb.fh - sb.ph) / 2) < 0.01, 'trimmed evenly')
// At its own height nothing is trimmed.
const nb = auto.boxes[0]
assert.ok(Math.abs(nb.fw - nb.pw) < 0.01 && Math.abs(nb.fh - nb.ph) < 0.01, 'whole at its own height')
console.log('handrows ok')

// A row whose photographs change goes back to showing them whole (12/18); − and + per row.
{
  const { placed: put, fewerIn, moreIn } = await import('../src/lib/photoSheet.ts')
  const R = [{ ids: ['a', 'b'], high: 80 }, { ids: ['c', 'd', 'e'], high: 120 }]
  const out = put(R, 'b', { before: 2 })
  assert.equal(out[0].high, undefined, 'a left alone: its old height dropped, so it isn\'t a thin strip')
  assert.equal(out[1].high, 120, 'a row not touched keeps its height')
  assert.equal(put(R, 'a', { into: 0, at: 2 })[0].high, 80, 'moved within its own row: kept')
  assert.deepEqual(fewerIn(R, 0).map((r) => r.ids), [['a'], ['b', 'c', 'd', 'e']])
  assert.deepEqual(fewerIn(R, 1).map((r) => r.ids), [['a', 'b'], ['c', 'd'], ['e']], 'the last row: into a row of its own')
  assert.deepEqual(moreIn(R, 0).map((r) => r.ids), [['a', 'b', 'c'], ['d', 'e']])
  assert.deepEqual(moreIn([{ ids: ['a'] }, { ids: ['b'] }], 0).map((r) => r.ids), [['a', 'b']], 'an emptied row goes')
  assert.equal(moreIn(R, 1), R, 'the last row has nothing to take')
  assert.ok(fewerIn(R, 0).every((r) => r.high === undefined), 'both rows changed: both whole again')
  console.log('row counts ok')
}
