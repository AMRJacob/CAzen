// node --experimental-strip-types scannotes.test.ts — scanned paper notes brought into a page (12/2).
import { forScan, mergeScan, countScan } from '../src/lib/scanNotes.ts'
let bad = 0
const eq = (name: string, got: unknown, want: unknown) => { const ok = JSON.stringify(got) === JSON.stringify(want); if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `\n     got  ${JSON.stringify(got)}\n     want ${JSON.stringify(want)}`}`) }
const p = forScan({ kind: 'visit', project: 'CAW Westrock Landing', date: '12/2/2026', people: ['Jacob Seither', 'Lauren'], headings: ['Site', 'Envelope'] })
eq('prompt names the project, the categories and the outline', [p.includes('CAW Westrock Landing'), p.includes('Site; Envelope'), p.includes('1. for a category heading'), p.includes('Lauren')], [true, true, true, true])
const reply = `Here are your notes:

\`\`\`
1. Site
  a. Silt fence down at the north drive [?].
2. Interiors
  a. Action: Carson — patch drywall in Room 104.
    i. Two holes at the door frame.
\`\`\``
eq('counts', countScan(reply), { headings: 2, notes: 3, unsure: 1 })
eq('replace', mergeScan('1. Old\n  a. gone', reply, 'replace').split('\n'), ['1. Site', '  a. Silt fence down at the north drive [?].', '2. Interiors', '  a. Action: Carson — patch drywall in Room 104.', '    i. Two holes at the door frame.'])
const notes = '1. Site\n  a. Paving complete.\n2. Envelope\n  a. Brick on east wall.'
eq('add: joins the same category, adds a new one at the end', mergeScan(notes, reply, 'add').split('\n'),
  ['1. Site', '  a. Paving complete.', '  b. Silt fence down at the north drive [?].', '2. Envelope', '  a. Brick on east wall.', '3. Interiors', '  a. Action: Carson — patch drywall in Room 104.', '    i. Two holes at the door frame.'])
eq('markdown reply read as an outline', mergeScan('', '## Site\n- Gate locked\n- Dumpster full\n## Schedule\n- Roof next week', 'add').split('\n'),
  ['1. Site', '  a. Gate locked', '  b. Dumpster full', '2. Schedule', '  a. Roof next week'])
if (bad) process.exit(1)
