// node --experimental-strip-types buildings.test.ts — buildings on observations: the list, filtering, grouping.
import { buildingsOf, inBuilding, byBuilding, settle } from '../src/lib/buildings.ts'
let bad = 0
const eq = (name: string, got: unknown, want: unknown) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`}`) }
const O = (id: string, area: string | null) => ({ id, area })
const list = [O('1', 'Bldg 10'), O('2', 'Bldg 2'), O('3', null), O('4', 'bldg 2'), O('5', ' Bldg  2 '), O('6', ''), O('7', 'Site')]

eq('each building once, natural order, most-used spelling', buildingsOf(list), ['Bldg 2', 'Bldg 10', 'Site'])
eq('tie: the spelling used first', buildingsOf([{ area: 'bldg 2', created_at: '2026-11-25' }, { area: 'Bldg 2', created_at: '2026-11-22' }]), ['Bldg 2'])
eq('none on a project with none', buildingsOf([O('a', null), O('b', '  ')]), [])
eq('filter: one building, any spelling', inBuilding(list, { kind: 'one', key: 'bldg 2' }).map((o) => o.id), ['2', '4', '5'])
eq('filter: no building', inBuilding(list, { kind: 'none' }).map((o) => o.id), ['3', '6'])
eq('filter: all', inBuilding(list, { kind: 'all' }).length, 7)
eq('grouped: headings in order, no building last', byBuilding(list).map((g) => [g.name, g.items.map((o) => o.id)]),
  [['Bldg 2', ['2', '4', '5']], ['Bldg 10', ['1']], ['Site', ['7']], [null, ['3', '6']]])
eq('typed joins the spelling in use', settle(' bldg   10', ['Bldg 2', 'Bldg 10']), 'Bldg 10')
eq('typed new is tidied', settle('  Annex  B ', ['Bldg 2']), 'Annex B')
eq('typed nothing', settle('   ', ['Bldg 2']), null)

if (bad) { console.log(`${bad} failed`); process.exit(1) }
