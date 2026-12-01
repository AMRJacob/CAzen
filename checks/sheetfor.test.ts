// node --experimental-strip-types sheetfor.test.ts — a field report's photographs keep up with captions on the page (12/1).
import { sheetFor } from '../src/lib/sheetState.ts'
let bad = 0
const eq = (name: string, got: unknown, want: unknown) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`}`) }
const labels = (s: ReturnType<typeof sheetFor>) => s.items.map((i) => i.label)
const first = sheetFor([{ path: 'a', label: '' }, { path: 'b', label: 'North wall' }], null)
eq('made: the page captions', labels(first), ['', 'North wall'])
const later = sheetFor([{ path: 'a', label: 'Ramp forms' }, { path: 'b', label: 'North wall' }], first)
eq('a caption written on the page later prints', labels(later), ['Ramp forms', 'North wall'])
const edited = { ...later, items: later.items.map((i) => i.path === 'b' ? { ...i, label: 'North wall, from the drive', use: false } : i) }
const again = sheetFor([{ path: 'a', label: 'Ramp forms' }, { path: 'b', label: 'North wall' }], edited)
eq('one changed in the report stays, with what was decided', [labels(again), again.items[1].use], [['Ramp forms', 'North wall, from the drive'], false])
const pageChanged = sheetFor([{ path: 'a', label: 'Ramp forms' }, { path: 'b', label: 'North wall at grid 3' }], again)
eq('until the page caption changes', labels(pageChanged), ['Ramp forms', 'North wall at grid 3'])
const old = { on: true, perRow: 2, items: [{ path: 'a', label: '', use: true }, { path: 'b', label: 'Kept', use: true }] }
eq('kept before captions were tracked: an empty one takes the page caption', labels(sheetFor([{ path: 'a', label: 'Ramp' }, { path: 'b', label: 'Other' }], old)), ['Ramp', 'Other'])
if (bad) process.exit(1)
