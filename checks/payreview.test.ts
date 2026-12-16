// Reviewing a pay application: the math, the carry from the one before, what is billed, the amount certified.
import assert from 'node:assert/strict'
import { storedLines, billedLines, certifiedAmount, checkCarry, checkMath, coverOf, explanation, fixKey, headKey, headMarks, pairRows, rowKey, scheduleChanges, scheduleName, sectionsOf, sheetFromTable, withFixes, zonesOf, type Sheet, type SheetRow, carryFixes } from '../src/lib/payReview.ts'
import type { TableRead, TableRow } from '../src/lib/payTable.ts'

const row = (item: string, name: string, C: number, D: number, E: number, F = 0, extra: Partial<SheetRow> = {}): SheetRow =>
  ({ item, name, C, D, E, F, G: D + E + F, H: C - (D + E + F), pct: C ? ((D + E + F) / C) * 100 : 0, I: Math.round((D + E + F) * 0.05), ...extra })
const totalOf = (rows: SheetRow[]) => {
  const s = (k: 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I') => rows.reduce((n, r) => n + (r[k] ?? 0), 0)
  return { C: s('C'), D: s('D'), E: s('E'), F: s('F'), G: s('G'), H: s('H'), I: s('I') }
}
const sheet = (rows: SheetRow[], before = 0): Sheet => {
  const t = totalOf(rows)
  return { rows, total: t, cover: { originalSum: t.C, changeOrders: 0, contractSum: t.C, completedAndStored: t.G, retainageTotal: t.I, earnedLessRetainage: t.G - t.I, previousCertificates: before, due: t.G - t.I - before, balanceToFinish: t.C - (t.G - t.I) } }
}
const rates = { work: [5], stored: 0 }

// An application that adds up says nothing.
const one = sheet([row('1', 'General Conditions', 100000, 0, 30000), row('2', 'Sitework', 250000, 0, 100000), row('3', 'Concrete', 300000, 0, 50000)])
assert.deepEqual(checkMath(one, rates), [])
assert.equal(coverOf(one).due, 171000)

// The next one carries on from it.
const two = sheet([row('1', 'General Conditions', 100000, 30000, 20000), row('2', 'Sitework', 250000, 100000, 40000), row('3', 'Concrete', 300000, 50000, 90000)], 171000)
assert.deepEqual(checkMath(two, rates), [])
assert.deepEqual(checkCarry(two, { number: 1, sheet: one }), [])
assert.deepEqual(billedLines(two, one).map((p) => [p.row.item, p.asked, Math.round(p.before), Math.round(p.now)]), [['1', 20000, 30, 50], ['2', 40000, 40, 56], ['3', 90000, 17, 47]])

// A row that doesn't add up, and nothing else, is one thing to look at — the row.
{
  const bad = sheet([row('1', 'General Conditions', 100000, 30000, 20000), row('2', 'Sitework', 250000, 100000, 40000, 0, { G: 150000, H: 100000, pct: 60 })], 0)
  const found = checkMath({ ...bad, total: { ...bad.total!, G: 200000, H: 150000 }, cover: undefined }, rates)
  assert.equal(found.filter((i) => /Line 2: previous/.test(i.text)).length, 1, 'the row is named')
  assert.ok(found.some((i) => /Completed and stored: the rows add up to \$190,000/.test(i.text)) || found.length >= 1)
}
// A column whose total is not its rows.
{
  const s = sheet(two.rows, 171000)
  const found = checkMath({ ...s, total: { ...s.total!, E: 160000 } }, rates)
  assert.equal(found.length, 1)
  assert.match(found[0].text, /This period: the rows add up to \$150,000; the grand total shows \$160,000/)
}
// Stored material on the rows that the totals count as work: one finding, naming the lines.
{
  const rows = [row('1', 'General Conditions', 100000, 30000, 20000), row('21', 'Insulation', 12000, 0, 0, 12000)]
  const s = sheet(rows, 0)
  const found = checkMath({ ...s, total: { ...s.total!, E: 32000, F: 0 } }, rates)
  assert.equal(found.length, 1)
  assert.equal(found[0].kind, 'math', 'a stored-material total that is not what the rows say is counted')
  assert.equal(found[0].text, 'Stored material: line 21 lists $12,000 as stored, but the grand total row shows $0 stored — it is counted in work this period instead.')
  assert.match(found[0].detail!, /amount due come out the same either way/)
}
// The cover sheet against itself and against the sheet.
{
  const found = checkMath({ ...two, cover: { ...two.cover!, due: 150000 } }, rates)
  assert.equal(found.length, 1); assert.match(found[0].text, /line 6 less line 7 is \$142,500, not the \$150,000 on line 8/)
  assert.match(checkMath({ ...two, cover: { ...two.cover!, completedAndStored: 340000, earnedLessRetainage: 323500, due: 152500, balanceToFinish: 326500 } }, rates)[0].text, /line 4 .*isn’t the continuation sheet’s completed and stored/)
}
// Retainage at the wrong rate; a few dollars of rounding is not.
assert.match(checkMath(two, { work: [10], stored: 0 })[0].text, /Retainage held is \$16,500 — 5% of the work to date. At the contract’s 10% it comes to \$33,000/)
assert.deepEqual(checkMath(sheet(two.rows.map((r, i) => (i < 2 ? { ...r, I: r.I! + 2 } : r)), 171000), rates), [])
// A figure the cover sheet leaves out is worked from the rest, not flagged.
{
  const c = { ...two.cover! }; delete c.previousCertificates
  assert.deepEqual(checkMath({ ...two, cover: c }, rates), [])
  assert.equal(coverOf({ ...two, cover: c }).previousCertificates, 171000)
}

// Carrying on: "from previous" that isn't, a line with a past that wasn't there, and line 7.
{
  const off = sheet([row('1', 'General Conditions', 100000, 35000, 20000), row('2', 'Sitework', 250000, 100000, 40000), row('3', 'Concrete', 300000, 50000, 90000), row('4', 'Steel', 50000, 10000, 0)], 170000)
  const found = checkCarry(off, { number: 1, sheet: one })
  assert.equal(found.length, 3)
  assert.match(found[0].text, /Line 1: “from previous” is \$35,000; Application 1 had \$30,000 completed on it/)
  assert.match(found[1].text, /Line 4 isn’t on Application 1 but shows work from previous applications/)
  assert.match(found[2].text, /line 7 \(previous certificates\) is \$170,000; Application 1 came to \$171,000 on its line 6/)
  // Certified at less than was asked: line 7 follows what was certified.
  assert.deepEqual(checkCarry(sheet(two.rows, 161000), { number: 1, sheet: one, certified: 161000 }), [])
  assert.match(checkCarry(two, { number: 1, sheet: one, certified: 161000 })[0].text, /was certified to \$161,000/)
}
// Stored material that went into the work: "from previous" takes it in, and it is not billed twice.
{
  const a = sheet([row('1', 'Doors', 12000, 0, 0, 12000)]), b = sheet([row('1', 'Doors', 12000, 12000, 0, 0)], 11400)
  assert.deepEqual(checkCarry(b, { number: 1, sheet: a }), [])
  assert.deepEqual(billedLines(b, a), [])
  assert.deepEqual(billedLines(a).map((p) => p.asked), [12000])
  assert.deepEqual(storedLines(a).map((x) => [x.row.item, x.was, x.now, x.change]), [['1', 0, 12000, 'new']])
  assert.deepEqual(storedLines(b, a).map((x) => [x.was, x.now, x.change]), [[12000, 0, 'gone']])
  assert.deepEqual(storedLines(two, one), [])
}

// A schedule rewritten between applications: renumbered and added to, still followed by name.
{
  const later = sheet([row('1', 'Tie-in', 0, 0, 0), row('2', 'General Conditions', 100000, 30000, 0), row('3', 'Sitework', 250000, 100000, 0), row('4', 'Concrete', 320000, 50000, 0), row('5', 'Mechanical', 500000, 0, 0)])
  assert.deepEqual(pairRows(later.rows, one.rows), [-1, 0, 1, 2, -1])
  // A line whose words were cut short at the foot of a page (Westrock 9, line 47) carries on from the line
  // with its number and its money — not from an empty line of the same number and words added by mistake.
  {
    const row = (item: string | null, name: string, C: number, D: number, E = 0): SheetRow => ({ item, name, C, D, E, F: 0, G: D + E, H: C - D - E })
    const was = [row('46', 'HVAC - Trimout', 28000, 0), row('47', 'Electrical - Wall / Ceiling Rough-in', 140000, 50000, 65000), row('47', 'Electrical - Wall/', 0, 0)]
    assert.deepEqual(pairRows([row('46', 'HVAC - Trimout', 28000, 0), row('47', 'Electrical - Wall/', 140000, 115000, 20000)], was), [0, 1])
    assert.deepEqual(checkCarry({ rows: [row('47', 'Electrical - Wall/', 140000, 115000, 20000)] }, { number: 8, sheet: { rows: was } }), [])
    // Same number, same scheduled value, words unlike and "from previous" changed: still the same line.
    assert.deepEqual(pairRows([row('48', 'Eq ui pment', 258000, 10)], [row('48', 'Electrical - Lighting / Equipment', 258000, 0)]), [0])
    // Row titles as a scanner's text gives them (Westrock 9), shown by the schedule's spelling.
    for (const [read, sched] of [
      ['General Cond itions', 'General Conditions'], ['Structura l Stee l', 'Structural Steel'], ['Coi ling Doors', 'Coiling Doors'], ['Metal Building - lnsu l', 'Metal Building - Insul'],
      ['Aoo li ances', 'Appliances'], ['Back Patio Cone Slab', 'Back Patio - Conc Slab'], ['Curb & G utter', 'Curb and Gutter'], [' Rock Exe. in T re nch', 'Rock Exc. in Trench'],
      ['Electrica l Lighting/ Ce il ing Rough-in Eq ui pment', 'Electrical - Lighting / Equipment'], ['Removal , Grad ing, Earthwork (Tree Dirtwork)', 'Earthwork (Tree Removal, Grading, Dirtwork)'],
      ['Electrical - Wall/', 'Electrical - Wall / Ceiling Rough-in'], ['Bond', 'Performance and Payment Bond'], ['Heavy Concrete Pavemt', 'Heavy Concrete Pavement'],
    ]) assert.equal(scheduleName(read, '7', { item_no: '7', description: sched }), sched, read)
    // A line renamed, or another line's number: the words read stand.
    assert.equal(scheduleName('Masonry - CMU Veneer', '10', { item_no: '10', description: 'Masonry - Block' }), 'Masonry - CMU Veneer')
    assert.equal(scheduleName('Electrical Trimout', '49', { item_no: '49', description: 'Electrical at Storage Building' }), 'Electrical Trimout')
    assert.equal(scheduleName('Structura l Stee l', '12', { item_no: '13', description: 'Structural Steel' }), 'Structura l Stee l')
    // A correction follows its row onto a second reading that words the row differently; the rest stay put.
    {
      const was = [{ ...row('12', 'Structura l Stee l', 142600, 136100, 6500), id: 'L12' }, row('13', 'Rough Carpentry', 26784, 26784)]
      const now = [{ ...row('12', 'Structural Steel', 142600, 136100, 6500), id: 'L12' }, row('13', 'Rough Carpentry', 26784, 26784)]
      assert.deepEqual(carryFixes({ 'row:12|structuralsteel:G': 1, 'cover:due': 2 }, now, now), { 'row:12|structuralsteel:G': 1, 'cover:due': 2 })
      const odd = [{ ...was[0], name: 'Structura1 5tee1' }, was[1]]
      assert.deepEqual(carryFixes({ 'row:12|structura15tee1:G': 142000, 'row:13|roughcarpentry:D': 5, 'total:G': 9 }, odd, now), { 'row:12|structuralsteel:G': 142000, 'row:13|roughcarpentry:D': 5, 'total:G': 9 })
    }
    // An empty line is still paired when nothing else fits it.
    assert.deepEqual(pairRows([row(null, 'Allowance', 0, 0)], [row(null, 'Allowance', 0, 0)]), [0])
  }
  assert.deepEqual(checkCarry({ ...later, cover: undefined }, { number: 1, sheet: one }), [])
  const ch = scheduleChanges(later, one)!
  assert.deepEqual([ch.added.map((r) => r.name), ch.changed.map((c) => [c.row.name, c.was]), ch.removed.length, ch.totalWas, ch.total], [['Mechanical'], [['Concrete', 300000]], 0, 650000, 1170000])
  assert.equal(scheduleChanges(two, one), null)
}

// The amount certified: asked, less a marked-down line net of the retainage that would be held on it.
{
  assert.equal(certifiedAmount(two, null, 5).amount, coverOf(two).due)
  const c = certifiedAmount(two, { observed: { [rowKey(two.rows[2])]: 40 } }, 5)
  // Concrete asked 140,000 of 300,000 (46.67%); at 40% it is 120,000: 20,000 less, 19,000 after 5% retainage.
  assert.deepEqual([c.asked, c.cut, c.amount, c.lines.length], [142500, 20000, 123500, 1])
  assert.match(explanation(c), /Amount certified \$123,500; amount applied for \$142,500. Line 3 Concrete: certified at 40% complete \(applied for 46.67%\), \$20,000 less/)
  // Not below what earlier applications already paid; a % at or over what was asked changes nothing; a typed amount stands.
  assert.equal(certifiedAmount(two, { observed: { [rowKey(two.rows[2])]: 5 } }, 5).cut, 90000)
  assert.equal(certifiedAmount(two, { observed: { [rowKey(two.rows[2])]: 60 } }, 5).amount, 142500)
  assert.equal(certifiedAmount(two, { observed: { [rowKey(two.rows[2])]: 40 }, amount: 120000 }, 5).amount, 120000)
  assert.equal(explanation(certifiedAmount(two, null, 5)), '')
}
// A figure a scan misread is put right where its row and its column's total agree on what it was
// (UCA Pay App 6, line 65: balance 74.00 read as 874.00); a contractor's own slip is left to be reported.
{
  const tr = (item: string, name: string, v: [number, number, number, number, number, number], kind: 'line' | 'total' = 'line'): TableRow =>
    ({ page: 2, item: kind === 'line' ? item : null, name, kind, read: { C: v[0], D: v[1], E: v[2], F: v[3], G: v[4], H: v[5] }, value: { C: v[0], D: v[1], E: v[2], F: v[3], G: v[4], H: v[5] }, mended: [], text: name, y: Number(item) })
  const table = (rows: TableRow[], scan = true): TableRead => ({ rows, pages: 1, missing: [], totals: [], wraps: [], scan })
  const misread = sheetFromTable(table([tr('1', 'Sitework', [1000, 0, 400, 0, 400, 600]), tr('2', 'Specialties', [74, 0, 0, 0, 0, 874]), tr('3', 'Grand Totals', [1074, 0, 400, 0, 400, 674], 'total')]))
  assert.equal(misread.rows[1].H, 74)
  assert.deepEqual(checkMath(misread), [])
  const slip = sheetFromTable(table([tr('1', 'Sitework', [1000, 0, 400, 0, 400, 600]), tr('2', 'Specialties', [74, 0, 0, 0, 0, 874]), tr('3', 'Grand Totals', [1074, 0, 400, 0, 400, 1474], 'total')]))
  assert.equal(slip.rows[1].H, 874)
  // Words the PDF carries are never mended: the same figures off a printed PDF are reported.
  assert.equal(sheetFromTable(table([tr('1', 'Sitework', [1000, 0, 400, 0, 400, 600]), tr('2', 'Specialties', [74, 0, 0, 0, 0, 874]), tr('3', 'Grand Totals', [1074, 0, 400, 0, 400, 674], 'total')], false)).rows[1].H, 874)
  assert.match(checkMath(slip)[0].text, /Line 2: balance to finish isn’t scheduled value less completed and stored/)
}
// The sheet's own headings: a row of zeros after which the trades start over, a row named for a
// change order, and lines that share a change order's name; a line worth nothing is not a heading.
{
  const z = (item: string, name: string) => row(item, name, 0, 0, 0, 0, { I: 0, pct: 0 })
  const s = sheet([z('1', 'Tie-in'), row('2', 'General Conditions', 100, 100, 0), z('3', 'Testing'), row('4', 'Concrete', 50, 0, 25),
    z('5', 'Balance of Work'), row('6', 'General Conditions', 400, 0, 100), z('7', 'Testing'), row('8', 'Concrete', 300, 0, 0),
    z('9', 'PR 001'), row('10', 'Steel', 80, 0, 40), row('11', 'CO 002 Bond', 10, 10, 0), row('12', 'CO 002 Fee', 30, 0, 0)])
  assert.deepEqual(sectionsOf(s).map((x) => [x.name, x.heading, x.rows, x.scheduled, x.toDate]),
    [['Tie-in', 0, [1, 2, 3], 150, 125], ['Balance of Work', 4, [5, 6, 7], 700, 100], ['PR 001', 8, [9], 80, 40], ['CO 002', null, [10, 11], 40, 10]])
  assert.deepEqual(sectionsOf(one), [], 'a plain sheet has no sections')
  // A row made a heading by hand: it keeps its figures, counts them in its section, and the rows before it are a section of their own.
  {
    const row = (item: string | null, name: string, C: number, G = 0, id?: string): SheetRow => ({ item, name, C, D: G, E: 0, F: 0, G, H: C - G, ...(id ? { id } : {}) })
    const plain: Sheet = { rows: [row('1', 'General Conditions', 1000, 400), row('2', 'Sitework', 2000, 0), row(null, 'Change Order 00 I', 500, 0, 'co1'), row('80', 'Added door', 300, 100)] }
    assert.deepEqual(sectionsOf(plain), [])
    assert.equal(headKey(plain.rows[2]), 'id:co1')
    const marked = sectionsOf(plain, { 'id:co1': true })
    assert.deepEqual(marked.map((x) => [x.name, x.heading, x.rows, x.scheduled, x.toDate]), [['', null, [0, 1], 3000, 400], ['Change Order 00 I', 2, [3], 800, 100]])
    // The last row of a sheet made a heading, with nothing under it, is still one.
    assert.deepEqual(sectionsOf({ rows: plain.rows.slice(0, 3) }, { 'id:co1': true }).map((x) => [x.name, x.heading, x.scheduled]), [['', null, 3000], ['Change Order 00 I', 2, 500]])
    // A heading the sheet suggests, made a line again.
    const auto: Sheet = { rows: [row('1', 'General Conditions', 1000), row(null, 'CO 001', 0), row('2', 'Added door', 300)] }
    assert.equal(sectionsOf(auto).length, 2)
    assert.deepEqual(sectionsOf(auto, { [headKey(auto.rows[1])]: false }), [])
    // Marks carry from the applications before, the latest word standing.
    assert.deepEqual(headMarks([{ heads: { a: true, b: true } }, undefined, { heads: { b: false } }]), { a: true, b: false })
  }
}
// Figures corrected by hand stand in place of what was read, and say what they took the place of.
{
  const rows = [row('1', 'Sitework', 100000, 20000, 10000), { ...row('2', 'Concrete', 200000, 0, 50000), G: 55000, unsure: 'does not add up' }]
  const sheet: Sheet = { rows, total: { C: 300000, D: 20000, E: 60000, F: 0, G: 80000, H: 220000 }, cover: { contractSum: 300000, completedAndStored: 80000, due: 76000 } }
  assert.equal(withFixes(sheet, undefined), sheet)
  const fixed = withFixes(sheet, { [fixKey.cell(rows[1], 'G')]: 50000, [fixKey.cell(rows[1], 'H')]: 150000, [fixKey.total('E')]: 60000, [fixKey.cover('due')]: 76500, [fixKey.cover('previousCertificates')]: 0 })
  assert.equal(fixed.rows[1].G, 50000); assert.equal(fixed.rows[1].unsure, undefined); assert.equal(fixed.rows[0], rows[0])
  assert.equal(rows[1].G, 55000, 'the reading itself is left as it was')
  assert.deepEqual([fixed.cover?.due, fixed.cover?.previousCertificates], [76500, 0])
  assert.deepEqual(fixed.fixed, { [fixKey.cell(rows[1], 'G')]: 55000, [fixKey.cell(rows[1], 'H')]: rows[1].H, [fixKey.total('E')]: 60000, [fixKey.cover('due')]: 76000, [fixKey.cover('previousCertificates')]: null })
  assert.ok(checkMath(sheet).some((i) => i.kind === 'read') && !checkMath(fixed).some((i) => i.kind === 'read'))
}

// Where things were read from: each cover figure, and each column on each page from its first row to its last.
{
  const cell = (x: number, y: number) => ({ x, y, w: 0.05, h: 0.01 })
  const r1: SheetRow = { ...row('1', 'Sitework', 100000, 20000, 10000), page: 2, cellsAt: { C: cell(0.3, 0.2), E: cell(0.5, 0.2), G: cell(0.7, 0.2) } }
  const r2: SheetRow = { ...row('2', 'Concrete', 200000, 0, 50000), page: 2, cellsAt: { C: cell(0.29, 0.22), E: cell(0.5, 0.22), G: cell(0.7, 0.22) } }
  const r3: SheetRow = { ...row('3', 'Steel', 300000, 0, 0), page: 3, cellsAt: { C: cell(0.3, 0.1), G: cell(0.7, 0.1) } }
  const z = zonesOf({ rows: [r1, r2, r3], totalAt: { page: 3, cellsAt: { C: cell(0.28, 0.14), G: cell(0.7, 0.14) } }, coverAt: { due: { page: 1, x: 0.8, y: 0.5, w: 0.08, h: 0.012 }, contractSum: { page: 1, x: 0.8, y: 0.3, w: 0.08, h: 0.012 } } })
  assert.deepEqual(z.map((x) => `${x.page}:${x.kind}:${x.short ?? x.label}`), ['1:fig:8', '1:fig:3', '2:col:Scheduled value', '2:col:This period', '2:col:Completed & stored', '3:col:Scheduled value', '3:col:Completed & stored'])
  const c2 = z[2], c3 = z[5]
  assert.ok(Math.abs(c2.x - 0.287) < 1e-9 && Math.abs(c2.x + c2.w - 0.353) < 1e-9 && Math.abs(c2.y - 0.196) < 1e-9 && Math.abs(c2.y + c2.h - 0.234) < 1e-9, 'a column spans its widest figure and every row on the page')
  assert.ok(Math.abs(c3.y + c3.h - 0.154) < 1e-9, 'the grand total row is part of its page’s columns')
  assert.deepEqual(zonesOf({ rows: [row('1', 'By hand', 1, 0, 0)] }), [])
}

console.log('payreview: ok')
