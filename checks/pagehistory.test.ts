// node --experimental-strip-types pagehistory.test.ts — undo and redo on a notebook page (12/2).
import { record, recordDo, undo, redo, canUndo, canRedo, forget, TOGETHER_MS } from '../src/lib/pageHistory.ts'
let bad = 0
const eq = (name: string, got: unknown, want: unknown) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`}`) }
let page: Record<string, unknown> = { notes: '1. A', names: 'Jacob', photos: [] }
const change = (patch: Record<string, unknown>, at: number) => { record('p', page, patch, 'Change', at); page = { ...page, ...patch } }
const apply = (patch: Record<string, unknown>) => { page = { ...page, ...patch } }
change({ widgets: { t: 'x' } }, 900)
change({ widgets: { t: 'xy' } }, 950)                     // typing on in a text box: the same step
await undo('p', apply); eq('a text box typed into: one step', page.widgets ?? null, null)
change({ notes: '1. A\n  a. x' }, 1000)
change({ notes: '1. A\n  a. xy' }, 1000 + 200)          // a second change to the notes: a step of its own
change({ names: 'Jacob\nLauren' }, 1000 + 400)          // a different part: its own step
change({ notes: '1. A\n  a. xyz' }, 1000 + 400 + TOGETHER_MS + 10) // later: its own step
change({ names: 'Jacob\nLauren' }, 9000)                 // nothing changes: no step
eq('steps', [canUndo('p'), canRedo('p')], [true, false])
await undo('p', apply); eq('undo the last', page.notes, '1. A\n  a. xy')
await undo('p', apply); eq('undo names', page.names, 'Jacob')
await undo('p', apply); eq('each change to the notes is a step', page.notes, '1. A\n  a. x')
await undo('p', apply); eq('back to the start', page.notes, '1. A')
eq('nothing more but the text box redo', canUndo('p'), false)
await redo('p', apply); await redo('p', apply); await redo('p', apply); eq('redo three', [page.notes, page.names], ['1. A\n  a. xy', 'Jacob\nLauren'])
change({ photos: ['a.jpg'] }, 20000); eq('anything new empties redo', canRedo('p'), false)
let on = true
recordDo('p', 'Observation', () => { on = false }, () => { on = true })
await undo('p', apply); eq('own way back', on, false); await redo('p', apply); eq('and forward', on, true)
forget('p')
if (bad) process.exit(1)
