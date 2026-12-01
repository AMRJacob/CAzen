// node --experimental-strip-types exportname.test.ts — exports saved as "Project name - Report type - date" (12/1).
import { exportName, isoDay } from '../src/lib/exportName.ts'
let bad = 0
const eq = (name: string, got: unknown, want: unknown) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`}`) }
eq('field report', exportName('CAW Westrock Landing', 'Field Report', '12/01/2026'), 'CAW Westrock Landing - Field Report - 2026-12-01.pdf')
eq('numbered form', exportName('UCA North Chiller Plant', 'RFI Response 003', '2026-11-30'), 'UCA North Chiller Plant - RFI Response 003 - 2026-11-30.pdf')
eq('characters Windows refuses', exportName('A/B: "Phase" 2', 'Punch List (Level 1/2)', '2026-12-01'), 'A-B- -Phase- 2 - Punch List (Level 1-2) - 2026-12-01.pdf')
eq('short year', isoDay('12/1/26'), '2026-12-01')
eq('written out', isoDay('December 1, 2026'), '2026-12-01')
eq('no project name', exportName(null, 'Agenda', '2026-12-01'), 'Agenda - 2026-12-01.pdf')
if (bad) process.exit(1)
