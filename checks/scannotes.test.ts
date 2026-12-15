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

// The sign-in sheet (12/15): asked for if not attached; a reply's SIGN-IN part into the attendees.
{
  const { splitScan, mergePeople, forScan: ask, countScan: count, mergeScan: merge } = await import('../src/lib/scanNotes.ts')
  const assert = (await import('node:assert/strict')).default
  const q = ask({ kind: 'meeting', project: 'UCA', date: '2026-12-15' })
  assert.ok(q.includes('Is there a sign-in sheet for this meeting? If so, attach it.'), 'asks for it when missing')
  assert.ok(q.includes('Name | Company | Email') && q.includes('SIGN-IN') && q.includes('NOTES'), 'says how to write it')
  const reply = [
    'SIGN-IN',
    'Kennedy Stockton | Kinco Constructors | kstockton@kinco.com',
    'Jacob Smith | AMR Architects |',
    'Dana Wu [?] | University of Central Arkansas | dwu@uca.edu',
    '',
    'NOTES',
    '1. Schedule',
    '  a. Steel arrives Friday.',
  ].join('\n')
  const sp = splitScan(reply)
  assert.equal(sp.people.length, 3)
  assert.equal(sp.people[1], 'Jacob Smith | AMR Architects', 'an empty email is left off the end')
  assert.ok(!sp.notes.includes('Kinco') && sp.notes.includes('Steel arrives'), 'the notes alone')
  assert.deepEqual(count(reply), { headings: 1, notes: 1, unsure: 0 }, 'the sign-in is not counted as notes')
  assert.ok(!merge('', reply, 'replace').includes('SIGN-IN'), 'nor brought in as notes')
  // Markdown dressing and a table header are passed over.
  const md = splitScan('**Sign-in:**\n| Name | Company | Email |\n|---|---|---|\n| Ann Lee | Kinco | |\n\n## Notes\n1. Site\n  a. Mud.')
  assert.deepEqual(md.people, ['Ann Lee | Kinco'])
  assert.ok(md.notes.includes('1. Site'))
  // No sign-in: all of it is notes.
  assert.deepEqual(splitScan('1. Site\n  a. Mud.').people, [])
  // Into the page: new people added; one already there keeps their line, with a missing email filled in.
  const m = mergePeople('Jacob Smith | AMR Architects | jsmith@amr-architects.com\nKennedy Stockton | Kinco Constructors', sp.people)
  assert.equal(m.added, 1); assert.equal(m.filled, 1)
  assert.deepEqual(m.names.split('\n'), [
    'Jacob Smith | AMR Architects | jsmith@amr-architects.com',
    'Kennedy Stockton | Kinco Constructors | kstockton@kinco.com',
    'Dana Wu [?] | University of Central Arkansas | dwu@uca.edu',
  ])
  console.log('scan sign-in ok')
}
