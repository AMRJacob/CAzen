// The phone's corner menu rises above the keyboard and for nothing else (Jacob, 12/3).
import { liftFor } from '../src/lib/phoneActions.ts'
let bad = 0, n = 0
const eq = (a: unknown, b: unknown, name: string) => { n++; if (a !== b) { bad++; console.log('FAIL', name, a, '!=', b) } }
const base = { innerHeight: 874, height: 874, offsetTop: 0, scale: 1, typing: false }
eq(liftFor(base), 0, 'nothing open')
eq(liftFor({ ...base, height: 540, typing: true }), 334, 'keyboard up while typing')
eq(liftFor({ ...base, height: 540, typing: false }), 0, 'smaller view but nothing being typed in')
eq(liftFor({ ...base, height: 437, offsetTop: 210, scale: 2, typing: true }), 0, 'page zoomed in, scrolled')
eq(liftFor({ ...base, innerHeight: 1600, height: 600, typing: true }), 0, 'stale height after the screen changed size')
eq(liftFor({ ...base, height: 900, typing: true }), 0, 'view bigger than the layout')
console.log(bad ? `${bad} of ${n} failed` : `${n} passed`)
process.exit(bad ? 1 : 0)
