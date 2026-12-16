// node --experimental-strip-types paytable.test.ts — the continuation sheet read as a table.
import assert from 'node:assert/strict'
import { coverBroken, coverShort, figure, g702From, g702Near, mendCover, mendMoney, isoOf, isoOfScan, layoutOf, mergeCover, moneyOn, printedOver, withLayout, readTable, settle, type PlacedWord } from '../src/lib/payTable.ts'
import { matchTable } from '../src/lib/payRead.ts'

let n = 0
const ok = (what: string, f: () => void) => { f(); n++; void what }

// figures as a scan leaves them
ok('figures', () => {
  assert.equal(figure('1,500.00')!.n, 1500)
  assert.equal(figure('0.00]')!.n, 0)
  assert.equal(figure('$ !00, 127.75')!.n, 100127.75)
  assert.equal(figure('1861800]')!.n, 18618)         // point lost: the column prints cents
  assert.equal(figure('1861800]')!.dotless, true)
  assert.equal(figure('(2,000.00)')!.n, -2000)
  assert.equal(figure('49.66%')!.pct, true)
  assert.equal(figure('ooo')!.n, 0)
  assert.equal(figure('Roofing'), null)
})

// a row's arithmetic mends one bad figure, and says which
ok('settle', () => {
  const s = settle({ C: 1783, D: 0, E: 0, F: 0, G: 0, H: 1793 }, { C: 1793 })
  assert.deepEqual(s.mended, ['C']); assert.equal(s.value.C, 1793)
  // Three single mendings would each make it add up; what the app holds for "from previous" decides.
  const t = settle({ C: 60000, D: 0, E: 850, F: 42607.43, G: 51107.43, H: 8892.57 }, { D: 0 })
  assert.deepEqual(t.mended, ['E']); assert.equal(t.value.E, 8500)
  assert.match(settle({ C: 60000, D: 0, E: 850, F: 42607.43, G: 51107.43, H: 8892.57 }).doubt ?? '', /more than one way/)
  const u = settle({ C: 100, D: 0, E: 0, F: 0, G: 0, H: 100 })
  assert.deepEqual(u.mended, [])
})

// A made-up sheet, laid out as words with positions the way a reader returns them.
const H = 10
const COLS = { C: 300, D: 380, E: 460, F: 540, G: 620, pct: 680, H: 760, I: 840 }
function row(y: number, item: string | null, name: string, f: (string | null)[]): PlacedWord[] {
  const out: PlacedWord[] = []
  if (item) out.push({ text: item, x: 20, y, w: item.length * 6, h: H })
  let x = 60
  for (const w of name.split(' ').filter(Boolean)) { out.push({ text: w, x, y, w: w.length * 6, h: H }); x += w.length * 6 + 5 }
  Object.values(COLS).forEach((r, i) => {
    const t = f[i]
    if (t == null) return
    out.push({ text: t, x: r - t.length * 6, y, w: t.length * 6, h: H })
  })
  return out
}
const header = [
  { text: 'APPLICATION', x: 600, y: 10, w: 60, h: H }, { text: 'NO:', x: 665, y: 10, w: 18, h: H }, { text: '8', x: 700, y: 10, w: 6, h: H },
  { text: 'ITEM', x: 20, y: 40, w: 24, h: H }, { text: 'DESCRIPTION', x: 60, y: 40, w: 66, h: H }, { text: 'SCHEDULED', x: 250, y: 40, w: 54, h: H },
]
const page1: PlacedWord[] = [
  ...header,
  // the total misread; the row's other figures put it right
  ...row(70, '1', 'General Conditions', ['124,000.00', '96,000.00', '12,000.00', '0.00', '108,600.00', '87.10%', '16,000.00', '5,400.00']),
  { text: 'Performance/Payment', x: 60, y: 84, w: 110, h: H },
  ...row(98, '2', 'Bond', ['47,000.00', '47,000.00', '0.00', '0.00', '47,000.00', '100.00%', '0.00', '2,350.00']),
  // the point lost from this period, and the item number read as "3I"
  ...row(112, '3I', 'Roofing', ['148,385.00', '0.00', '11128800', '0.00', '111,288.00', '75.00%', '37,097.00', '5,564.40']),
  ...row(126, '4', 'Hardware', ['36,665.00', '0.00', '0.00', '30,313.00', '30,313.00', '82.68%', '6,352.00', '0.00']),
  // 5 not on the sheet at all; 6 follows
  ...row(140, '6', 'Toilet Accessories', ['6,138.00', '0.00', '0.00', '0.00', '0.00', '0.00%', '6,138.00', '0.00']),
  ...row(154, null, 'Change Order 002', ['12,500.00', '0.00', '2,500.00', '0.00', '2,500.00', '20.00%', '10,000.00', '125.00']),
  ...row(168, null, 'GRAND TOTAL', ['$374,688.00', '$143,000.00', '$125,788.00', '$30,313.00', '$299,101.00', '79.83%', '$75,587.00', '$13,439.40']),
  { text: 'AIA', x: 20, y: 200, w: 18, h: H }, { text: 'Document', x: 42, y: 200, w: 48, h: H }, { text: '1963,', x: 300, y: 200, w: 30, h: H }, { text: '1965,', x: 335, y: 200, w: 30, h: H }, { text: '1970', x: 370, y: 200, w: 24, h: H },
]

const t = readTable([[], page1])
ok('table', () => {
  assert.equal(t.pages, 1)
  assert.equal(t.application, '8')
  const lines = t.rows.filter((r) => r.kind === 'line')
  assert.deepEqual(lines.map((r) => r.item), ['1', '2', '3', '4', '6', null])
  assert.equal(lines[2].value.E, 111288)                 // point put back
  assert.deepEqual(t.missing, ['5'])                     // the run of numbers says 5 is missing
  assert.ok(t.totals.length === 6 && t.totals.every((x) => x.agree), JSON.stringify(t.totals))
  assert.ok(t.wraps.some((w) => w.text === 'Performance/Payment'))
  assert.ok(!t.rows.some((r) => /AIA/.test(r.name)))    // a footer's years are not a row
})

const known = [
  { id: 'a', item_no: '1', description: 'General Conditions', scheduled: 124000, previous: 96000 },
  { id: 'b', item_no: '2', description: 'Performance and Payment Bond', scheduled: 47000, previous: 47000 },
  { id: 'c', item_no: '3', description: 'Roofing', scheduled: 148385, previous: 0 },
  { id: 'd', item_no: '4', description: 'Hardware', scheduled: 36665, previous: 0 },
  { id: 'e', item_no: '5', description: 'Hollow Metal', scheduled: 9000, previous: 0 },
  { id: 'f', item_no: '6', description: 'Toilet Accessories', scheduled: 6138, previous: 1000 },
]
const m = matchTable(t, known)
ok('match', () => {
  const by = Object.fromEntries(m.rows.map((r) => [r.id, r]))
  assert.equal(by.a.this_period, 12000)
  assert.equal(by.c.this_period, 111288)
  assert.equal(by.c.unsure, undefined)
  assert.match(by.c.note ?? '', /item number was read wrong/)
  assert.equal(by.a.unsure, undefined)
  assert.match(by.a.note ?? '', /completed and stored was read as 108,600.00; .* make it 108,000.00/)
  assert.equal(by.d.stored, 30313)
  assert.equal(by.e.found, false)
  assert.match(by.f.unsure ?? '', /from previous/i)       // the PDF and the record disagree
  assert.deepEqual(m.missing, ['5'])
  assert.equal(m.extra.length, 1); assert.equal(m.extra[0].name, 'Change Order 002')
})

// A total that counts a row's figure in a different column than the row does.
ok('totals', () => {
  const p = [
    ...header,
    ...row(70, '1', 'Controls', ['500.00', '0.00', '0.00', '100.00', '100.00', '20.00%', '400.00', '0.00']),
    ...row(84, '2', 'Electrical', ['300.00', '0.00', '50.00', '0.00', '50.00', '16.67%', '250.00', '0.00']),
    ...row(98, null, 'Grand Totals', ['800.00', '0.00', '150.00', '0.00', '150.00', '18.75%', '650.00', '0.00']),
  ]
  const r = matchTable(readTable([p]), [
    { id: 'x', item_no: '1', description: 'Controls', scheduled: 500, previous: 0 },
    { id: 'y', item_no: '2', description: 'Electrical', scheduled: 300, previous: 0 },
  ])
  assert.equal(r.totalNotes.length, 1)
  assert.match(r.totalNotes[0], /Line 1 accounts for it/)
})

// stray letters a scan put before an item number, on a sheet numbered in plain numbers (UCA Pay App 7: "RN1")
ok('letters before an item number', () => {
  const f = (c: string, g: string) => [c, '0.00', g, '0.00', g, '50.00%', g, '0.00']
  // Item numbers are printed right-aligned, so the longer word ends where the others do.
  const first = row(70, 'RN1', 'Tie-in', f('100.00', '50.00')).map((w) => (w.text === 'RN1' ? { ...w, x: 8 } : w))
  const p = [...header, ...first, ...row(84, '2', 'General Conditions', f('200.00', '100.00')), ...row(98, '3', 'Concrete', f('300.00', '150.00')),
    ...row(112, '4', 'Steel', f('400.00', '200.00')), ...row(126, '5', 'Roofing', f('500.00', '250.00')), ...row(140, '6', 'Paint', f('600.00', '300.00'))]
  assert.deepEqual(readTable([p]).rows.map((r) => r.item), ['1', '2', '3', '4', '5', '6'])
})

// the cover sheet's figures as a scan leaves them (UCA Pay Apps 6 and 7, 12/3)
ok('cover sheet from a scan', () => {
  const g = g702From([
    '1. Original Contract Sum... ....... ....c.cviuuan, $8 000,000.00',
    '2. Net Change By Change Order ........ $1.682.671.00',
    '3. Contract Sum To Date ......... $9,682,671.00',
    '8. Current Payment Due ............ $854,226.00 is entitled to payment of the AMOUNT CERTIFIED.',
    '9. Balance To Finish, Plus Retainage 2 ............... 3 7.295,431.00 $854,226',
  ])
  assert.deepEqual([g.originalSum, g.changeOrders, g.contractSum, g.due, g.balanceToFinish], [8000000, 1682671, 9682671, 854226, 7295431])
  // Lines 5a and 5b, with the rates printed before the words.
  const r = g702From(['a. 5.00% of Completed Work $80,688.00', 'b. 0.00% of Stored Material $0.00 State of:', 'Total Retainage ......... $80,688.00'])
  assert.deepEqual([r.rateWork, r.retainageWork, r.rateStored, r.retainageStored, r.retainageTotal], [5, 80688, 0, 0, 80688])
  // A figure with no cents is whole dollars; a small sum is not joined to what follows it.
  assert.equal(g702From(['9. Balance To Finish ...... $854,226 12/3/26']).balanceToFinish, 854226)
  assert.equal(g702From(['8. Current Payment Due ...... $8 500 copies']).due, 8)
})

// A figure the picture misread is put right from the file's own words; one typed over is left as seen.
{
  // The file's words, in points on a 792 x 612 page; the picture's, in pixels at 4x.
  const own: PlacedWord[] = [
    { text: '46', x: 55.9, y: 344.3, w: 10, h: 10 },
    { text: '71,393.00', x: 534.9, y: 344.3, w: 40.4, h: 10 },
    { text: '3,570.00', x: 719.7, y: 344.3, w: 35.3, h: 10 },
    // Line 23: 12,606.00 typed over a 0.00 that is still in the file.
    { text: '0.00', x: 489.4, y: 445.4, w: 17.6, h: 10 },
    { text: '12,606.00', x: 467.3, y: 444.9, w: 40, h: 12.3 },
    { text: '630.00', x: 727.3, y: 445.4, w: 27.7, h: 10 },
  ]
  const px = (text: string, x: number, y: number, w: number): PlacedWord => ({ text, x: x * 4, y: y * 4, w: w * 4, h: 40 })
  const seen = [px('46', 55.9, 344.3, 10), px('71,393.00', 535, 344, 40), px('3,670.00', 720, 344.5, 35), px('12,608.00', 467.5, 445, 40), px('680.00', 727, 445.4, 28), px('Liability', 180, 344, 40)]
  const out = printedOver(seen, { w: 792 * 4, h: 612 * 4 }, own, { w: 792, h: 612 })
  assert.deepEqual(out.map((w) => w.text), ['46', '71,393.00', '3,570.00', '12,608.00', '630.00', 'Liability'])
  // A page with no words of its own changes nothing.
  assert.deepEqual(printedOver(seen, { w: 3168, h: 2448 }, [], { w: 792, h: 612 }), seen)
}

// The application number off a scan: "oo I" is 1; a 0 is not a number and the next page's is used.
{
  const line = (text: string, y: number): PlacedWord[] => text.split(' ').map((t, i) => ({ text: t, x: 40 + i * 60, y, w: 50, h: 10 }))
  const table = [...line('ITEM DESCRIPTION SCHEDULED PREVIOUS PERIOD STORED TOTAL BALANCE', 100), ...line('1 Mobilization 53,000.00 0.00 53,000.00 0.00 53,000.00 0.00', 120), ...line('2 Bond 47,000.00 0.00 47,000.00 0.00 47,000.00 0.00', 140)]
  assert.equal(readTable([[...line('APPLICATION NO: oo I', 40), ...table]]).application, '1')
  assert.equal(readTable([[...line('APPLICATION NO: oo', 40), ...table], [...line('APPLICATION NO: 001', 40), ...table]]).application, '1')
  assert.equal(readTable([[...line('APPLICATION NO: 12 PERIOD TO: 3/1/26', 40), ...table]]).application, '12')
  assert.equal(readTable([[...line('APPLICATION NO: 1 Invoice', 40), ...table]]).application, '1')
}

// The AIA form: line 9's figure is a line below its words, and the amount certified is on the words' line.
{
  const g = g702From([
    '1. ORIGINAL CONTRACT SUM ......... $4,469,000.00 payments received from the Owner',
    '2. NET CHANGE BY CHANGE ORDERS ......... $0.00',
    '3. CONTRACT SUM TO DATE (Line 1 ± 2) ......... $4,469,000.00',
    '4. TOTAL COMPLETED & STORED TO DATE (Column G on G703) ......... $190,450.00 State of: Arkansas',
    'Total Retainage (Lines 5a + 5b or Total in Column I of G703) ......... $9,522.50',
    '6. TOTAL EARNED LESS RETAINAGE ......... $180,927.50',
    '7. LESS PREVIOUS CERTIFICATES FOR PAYMENT ......... $0.00',
    '8. CURRENT PAYMENT DUE ......... $180,927.50 entitled to payment of the AMOUNT CERTIFIED.',
    '9. BALANCE TO FINISH, INCLUDING RETAINAGE AMOUNT CERTIFIED ......... $ 180,927.50',
    '(Line 3 less Line 6) $4,288,072.50 (Attach explanation if amount certified differs)',
  ])
  assert.equal(g.balanceToFinish, 4288072.5)
  assert.deepEqual([g.contractSum, g.earnedLessRetainage, g.due], [4469000, 180927.5, 180927.5])
  // A cover that really does not add up is left as printed.
  const bad = g702From(['3. CONTRACT SUM TO DATE $1,000,000.00', '6. TOTAL EARNED LESS RETAINAGE $400,000.00', '9. BALANCE TO FINISH, INCLUDING RETAINAGE $650,000.00', '(Line 3 less Line 6)'])
  assert.equal(bad.balanceToFinish, 650000)
}

// The file's own cover figures over the picture's, except one the cover's sums show to be wrong; dates in words.
{
  const own = { contractSum: 4469000, balanceToFinish: 180927.5, previousCertificates: 0 }
  const picture = { contractSum: 4469000, earnedLessRetainage: 180927.5, due: 180927.5, balanceToFinish: 4288072.5 }
  assert.deepEqual(mergeCover(own, picture), { contractSum: 4469000, earnedLessRetainage: 180927.5, due: 180927.5, balanceToFinish: 4288072.5, previousCertificates: 0 })
  assert.equal(mergeCover({ contractSum: 1000, earnedLessRetainage: 400, balanceToFinish: 650 }, { balanceToFinish: 660 }).balanceToFinish, 650)
  assert.equal(isoOf('February 24, 2026'), '2026-02-24')
  assert.equal(isoOf('Sept. 3 2026'), '2026-09-03')
  assert.equal(isoOf('6/30/26'), '2026-06-30')
  assert.equal(isoOf('Arkansas 72202'), undefined)
}

// Other forms' wording for the cover, the number and the dates.
{
  const g = g702From([
    'Original Contract Amount $1,000,000.00', 'Net Change Orders $50,000.00', 'Revised Contract Amount $1,050,000.00',
    'Total Work Completed to Date $400,000.00', 'Less Retainage (5%) $20,000.00', 'Total Completed Less Retainage $380,000.00',
    'Less Previous Payments $300,000.00', 'Amount Due This Application $80,000.00', 'Balance to Complete $670,000.00',
  ])
  assert.deepEqual([g.originalSum, g.changeOrders, g.contractSum, g.completedAndStored, g.retainageTotal, g.earnedLessRetainage, g.previousCertificates, g.due, g.balanceToFinish],
    [1000000, 50000, 1050000, 400000, 20000, 380000, 300000, 80000, 670000])
  for (const [t, iso] of [['24-Feb-26', '2026-02-24'], ['24 February 2026', '2026-02-24'], ['2026-02-24', '2026-02-24'], ['March 3rd, 2026', '2026-03-03'], ['02/24/2026', '2026-02-24']]) assert.equal(isoOf(t), iso, t)
  const line = (text: string, y: number): PlacedWord[] => text.split(' ').map((t, i) => ({ text: t, x: 40 + i * 60, y, w: 50, h: 10 }))
  const table = [...line('ITEM DESCRIPTION SCHEDULED PREVIOUS PERIOD STORED TOTAL BALANCE', 100), ...line('1 Mobilization 53,000.00 0.00 53,000.00 0.00 53,000.00 0.00', 120), ...line('2 Bond 47,000.00 0.00 47,000.00 0.00 47,000.00 0.00', 140)]
  const head = (t: string) => readTable([[...line(t, 40), ...table]])
  assert.equal(head('PAY APP # 7 PERIOD ENDING: 30-Jun-26').application, '7')
  assert.equal(head('PAY APP # 7 PERIOD ENDING: 30-Jun-26').periodTo, '2026-06-30')
  assert.equal(head('Pay Request No. 12 Work Through 2026-06-30').application, '12')
  assert.equal(head('Pay Request No. 12 Period Through June 30, 2026').periodTo, '2026-06-30')
  assert.equal(head('REQUISITION NUMBER: 3 INVOICE NO: 20451').application, '3')
  assert.equal(head('INVOICE NO: 20451').application, undefined)
}
// Subtotals and page totals are not lines, and not the grand total.
{
  const line = (text: string, y: number): PlacedWord[] => { const t = text.split(' '); const figs = t.slice(-6); const name = t.slice(0, -6); return [...name.map((w, i) => ({ text: w, x: 40 + i * 45, y, w: 40, h: 10 })), ...figs.map((w, i) => ({ text: w, x: 300 + i * 80 + (70 - w.length * 6), y, w: w.length * 6, h: 10 }))] }
  const page1 = [
    ...line('1 Mobilization 50,000.00 0.00 50,000.00 0.00 50,000.00 0.00', 100), ...line('2 Bond 40,000.00 0.00 40,000.00 0.00 40,000.00 0.00', 115),
    ...line('3 Sitework 110,000.00 10,000.00 20,000.00 0.00 30,000.00 80,000.00', 130), ...line('Subtotal 200,000.00 10,000.00 110,000.00 0.00 120,000.00 80,000.00', 145),
  ]
  const page2 = [
    ...line('4 Concrete 300,000.00 0.00 0.00 0.00 0.00 300,000.00', 100), ...line('5 Steel 250,000.00 0.00 0.00 0.00 0.00 250,000.00', 115),
    ...line('6 Roofing 250,000.00 0.00 0.00 0.00 0.00 250,000.00', 130), ...line('800,000.00 0.00 0.00 0.00 0.00 800,000.00', 145),
    ...line('TOTAL 1,000,000.00 10,000.00 110,000.00 0.00 120,000.00 880,000.00', 160),
  ]
  const t = readTable([page1, page2])
  assert.deepEqual(t.rows.map((r) => r.kind), ['line', 'line', 'line', 'subtotal', 'line', 'line', 'line', 'subtotal', 'total'])
  assert.ok(t.totals.length >= 5 && t.totals.every((x) => x.agree), 'the grand total agrees with the six lines')
  // Each page totalled on its own, with no grand total: nothing is taken for one.
  const pages = readTable([[...page1.slice(0, -7), ...line('TOTAL 200,000.00 10,000.00 110,000.00 0.00 120,000.00 80,000.00', 145)], [...page2.slice(0, -13), ...line('TOTAL 800,000.00 0.00 0.00 0.00 0.00 800,000.00', 145)]])
  assert.deepEqual(pages.rows.map((r) => r.kind), ['line', 'line', 'line', 'total', 'line', 'line', 'line', 'subtotal'])
}

// A form the reader cannot make out, read by a layout someone showed it: columns out of the usual
// order, with no balance, stored or retainage column; a cover with none of the usual wording.
{
  const size = { w: 612, h: 792 }
  const right = (text: string, x: number, y: number): PlacedWord => ({ text, x: x - text.length * 5, y, w: text.length * 5, h: 10 })
  const left = (text: string, x: number, y: number): PlacedWord[] => text.split(' ').map((t, i) => ({ text: t, x: x + i * 40, y, w: t.length * 5, h: 10 }))
  const X = [330, 380, 450, 520, 590] // scheduled, %, this period, previous, total to date
  const row = (code: string, name: string, c: string, pct: string, e: string, d: string, g: string, y: number) => [...left(code, 40, y), ...left(name, 80, y), ...[c, pct, e, d, g].map((t, i) => right(t, X[i], y))]
  const page = [
    ...left('Pay Request No. 2', 40, 60),
    ...left('Contract value', 40, 120), right('$600,000.00', 330, 120), ...left('Billed to date', 40, 140), right('$234,000.00', 330, 140),
    ...left('Held back', 40, 160), right('$23,400.00', 330, 160), ...left('Net billed', 40, 180), right('$210,600.00', 330, 180),
    ...left('Paid to date', 40, 200), right('$79,200.00', 330, 200), ...left('This invoice', 40, 220), right('$131,400.00', 330, 220),
    ...row('100', 'Mobilization', '40,000.00', '100.0%', '0.00', '40,000.00', '40,000.00', 300),
    ...row('200', 'Demolition', '60,000.00', '100.0%', '30,000.00', '30,000.00', '60,000.00', 316),
    ...row('300', 'Framing', '180,000.00', '50.0%', '72,000.00', '18,000.00', '90,000.00', 332),
    ...row('400', 'Mechanical', '220,000.00', '20.0%', '44,000.00', '0.00', '44,000.00', 348),
    ...row('500', 'Finishes', '100,000.00', '0.0%', '0.00', '0.00', '0.00', 364),
    ...left('Totals', 80, 380), ...['600,000.00', '39.0%', '146,000.00', '88,000.00', '234,000.00'].map((t, i) => right(t, X[i], 380)),
  ]
  const auto = readTable([page], [size])
  assert.equal(auto.rows.filter((r) => r.kind === 'line').length, 0, 'the reader makes out no sheet on its own')
  assert.equal(auto.application, '2')
  const f = (x: number) => x / size.w
  const layout = {
    cols: { C: f(330), pct: f(380), E: f(450), D: f(520), G: f(590) },
    cover: { contractSum: { page: 1, x: f(330), y: 125 / size.h }, completedAndStored: { page: 1, x: f(330), y: 145 / size.h }, retainageTotal: { page: 1, x: f(330), y: 165 / size.h },
      earnedLessRetainage: { page: 1, x: f(330), y: 185 / size.h }, previousCertificates: { page: 1, x: f(330), y: 205 / size.h }, due: { page: 1, x: f(330), y: 225 / size.h } },
  }
  const t = withLayout(auto, [page], [size], layout)
  const lines = t.rows.filter((r) => r.kind === 'line')
  assert.equal(lines.length, 5)
  assert.ok(lines.every((r) => !r.doubt && !r.mended.length), 'every row adds up, with nothing worked out but the columns the form lacks')
  assert.deepEqual(lines[2].value, { C: 180000, D: 18000, E: 72000, F: 0, G: 90000, H: 90000 })
  assert.deepEqual(lines.map((r) => r.item), ['100', '200', '300', '400', '500'])
  assert.ok(t.totals.length === 4 && t.totals.every((x) => x.agree), 'the totals the form prints agree; the ones it lacks are not asked for')
  assert.deepEqual([t.g702?.contractSum, t.g702?.completedAndStored, t.g702?.retainageTotal, t.g702?.earnedLessRetainage, t.g702?.previousCertificates, t.g702?.due], [600000, 234000, 23400, 210600, 79200, 131400])
  assert.equal(t.application, '2', 'what the first reading had stays')
  assert.deepEqual(t.layout, { cols: true, cover: ['contractSum', 'completedAndStored', 'retainageTotal', 'earnedLessRetainage', 'previousCertificates', 'due'] })
  // The layout a reading amounts to is the one it was read by.
  const back = layoutOf(t)
  assert.ok((['C', 'pct', 'E', 'D', 'G'] as const).every((k) => Math.abs(back.cols![k]! - layout.cols[k]) < 0.002) && back.cols!.H == null)
  assert.ok(Math.abs(back.cover!.due!.y - 225 / size.h) < 0.002)
  assert.equal(moneyOn(page, size).filter((m) => m.value === 600000).length, 2)
  // The same layout on a sheet whose columns have moved reads nothing, and the first reading stands.
  const moved = page.map((w) => (w.y >= 300 && w.x > 250 ? { ...w, x: w.x - 150 } : w))
  const miss = withLayout(auto, [moved], [size], { cols: layout.cols })
  assert.equal(miss.rows.filter((r) => r.kind === 'line' && !r.doubt).length, 0)
}

// Dates as a scanner's own text gives them: slashes read as 1, t or l.
{
  for (const [t, iso] of [['212812026', '2026-02-28'], ['113112026', '2026-01-31'], ['03101126', '2026-03-01'], ['04t01t26', '2026-04-01'], ['o2t18126', '2026-02-18'], ["313'112026", '2026-03-31'], ['6/30/2026', '2026-06-30']]) assert.equal(isoOfScan(t), iso, t)
  for (const t of ['24052', '174946', '1234567890', '2026']) assert.equal(isoOfScan(t), undefined, t)
  const line = (text: string, y: number): PlacedWord[] => text.split(' ').map((t, i) => ({ text: t, x: 40 + i * 60, y, w: 50, h: 10 }))
  const table = [...line('ITEM DESCRIPTION SCHEDULED PREVIOUS PERIOD STORED TOTAL BALANCE', 100), ...line('1 Mobilization 53,000.00 0.00 53,000.00 0.00 53,000.00 0.00', 120), ...line('2 Bond 47,000.00 0.00 47,000.00 0.00 47,000.00 0.00', 140)]
  const t = readTable([[...line('Application No. 2 Period To: 212812026', 40), ...line('Application Date: 03101126', 60), ...table]])
  assert.deepEqual([t.periodTo, t.appliedOn], ['2026-02-28', '2026-03-01'])
}

// A sheet with some columns in whole dollars and some with cents, a percent column with no sign, a
// scheduled value before and after change orders, a numbered heading with no figures, and the
// application's number written out.
{
  const X = [330, 400, 480, 550, 620, 690, 770, 815, 890, 960] // scheduled, change order, revised, previous, this period, stored, total, %, balance, retainage
  const right = (text: string, x: number, y: number): PlacedWord => ({ text, x: x - text.length * 5, y, w: text.length * 5, h: 10 })
  const left = (text: string, x: number, y: number): PlacedWord[] => text.split(' ').map((t, i) => ({ text: t, x: x + i * 44, y, w: t.length * 5, h: 10 }))
  const row = (item: string, name: string, figs: string[], y: number) => [...(item ? left(item, 30, y) : []), ...left(name, 60, y), ...figs.map((t, i) => right(t, X[i], y))]
  const page = [
    ...left('APPLICATION NO: One (1)', 600, 40), ...left('Period to: 9/30/2026', 600, 56),
    ...row('1', 'General Conditions', ['882,036', '0.00', '882,036.00', '0.00', '28,932', '0.00', '28,932.00', '3', '853,104', '0.00'], 100),
    ...row('2', 'Pre-Construction', ['15,000', '0.00', '15,000.00', '0.00', '15,000', '0.00', '15,000.00', '100', '0', '0.00'], 116),
    ...row('3', 'Demolition', ['216,396', '0.00', '216,396.00', '0.00', '30,562', '0.00', '30,562.00', '14', '185,834', '1,528.10'], 132),
    ...row('4', 'Sitework', ['755,174', '0.00', '755,174.00', '0.00', '2,500', '0.00', '2,500.00', '0', '752,674', '125.00'], 148),
    ...row('5', 'Structural Steel', ['1,247,335', '0.00', '1,247,335.00', '0.00', '0', '474,688.00', '474,688.00', '38', '772,647', '0.00'], 164),
    ...left('6 Allowances', 30, 180), right('0', X[4], 180),
    ...row('7', 'Owners Allowance', ['225,000', '0.00', '225,000.00', '0.00', '0', '0.00', '0.00', '0', '225,000', '0.00'], 196),
    ...row('', 'Signage Allowance', ['75,000', '0.00', '75,000.00', '0.00', '0', '0.00', '0.00', '0', '75,000', '0.00'], 212),
    ...row('', 'TOTAL', ['3,415,941.00', '0.00', '3,415,941.00', '0.00', '76,994.00', '474,688.00', '551,682.00', '16', '2,864,259.00', '1,653.10'], 240),
  ]
  const t = readTable([page], [{ w: 1000, h: 300 }])
  assert.equal(t.application, '1'); assert.equal(t.periodTo, '2026-09-30')
  const lines = t.rows.filter((r) => r.kind === 'line')
  assert.deepEqual(lines.map((r) => r.item), ['1', '2', '3', '4', '5', '6', '7', null])
  assert.ok(lines.every((r) => !r.doubt && !r.mended.length), 'every row adds up as printed')
  assert.deepEqual(lines[0].read, { C: 882036, D: 0, E: 28932, F: 0, G: 28932, H: 853104, I: 0, pct: 3 })
  assert.deepEqual([lines[4].read.F, lines[4].read.pct, lines[2].read.I], [474688, 38, 1528.1])
  assert.equal(lines[5].name, 'Allowances'); assert.deepEqual(t.missing, [])
  assert.ok(t.totals.length >= 6 && t.totals.every((x) => x.agree))
  // The number in words alone, and a whole-dollar column whose figures are rounded.
  assert.equal(readTable([[...left('Application No. Twelve', 600, 40), ...page.slice(8)]], [{ w: 1000, h: 300 }]).application, '12')
  const rounded = page.map((w) => (w.text === '853,104' ? { ...w, text: '853,105' } : w))
  assert.ok(readTable([rounded], [{ w: 1000, h: 300 }]).rows.filter((r) => r.kind === 'line').every((r) => !r.doubt && !r.mended.length), 'a dollar of rounding in a whole-dollar column is not an error')
}

// A scanner's own reading written into the file (Westrock Pay App 9): figures broken in pieces, on several lines at once.
{
  assert.equal(mendMoney('$2,556,6 15. 13'), '$2,556,615.13')
  assert.equal(mendMoney('$ 124.7 14.30'), '$124.714.30')
  assert.equal(mendMoney('$43 1.369.45 1'), '$431.369.45')   // the box round line 8, read as a 1
  assert.equal(mendMoney('$8 500 copies'), '$8 500 copies')
  assert.equal(mendMoney('$1,200.00'), '$1,200.00')
  // As the file's words give the cover, with the broken figures closed up:
  const ownLines = [
    '1. ORIGINAL CONTRACT SUM. ..... $4.469.000.00', '2. NET CHANGE BY CHANGE ORDERS ..... $69,554.87', '3. CONTRACT SUM TO DATE (Line I ± 2) ..... $4,538.554.87',
    '4. TOTAL COMPLETED & STORED TO DATE (Column G on G703) $2.681.329.43', 'Tota l Retainage (Lines Sa + 5b or Total in Column I ofG703) ' + mendMoney('$ 124.7 14.30'),
    '6. TOTAL EARNED LESS RETAINAGE ' + mendMoney('$2,556,6 15. 13'), '(L ine 4 Less Line 5 Total)', '7. LESS PREVIOUS CERTIFICATES FOR PAYMENT $2, l 25_,_245 .68', '(Line 6 from prior Ce rti ficate)',
    '8. CURRENT PAYMENT DUE ..... 1 ' + mendMoney('$43 1.369.45 1'), '9. BALANCE TO FINISH, INCLUDING RET AINAGE AMOUNT CERTIFIED', '(L ine 3 less Linc 6) 1!.,28 1,939.74',
  ]
  // As the picture gives it: line 6 unreadable, line 8 lost in its box, the amount certified on line 9's row.
  const seenLines = [
    '1. ORIGINAL CONTRACT SUM $4,469,000.00', '2. NET CHANGE BY CHANGE ORDERS $69,554.87', '3. CONTRACT SUM TO DATE (Line 1 + 2) $4,538,554.87',
    '4. TOTAL COMPLETED & STORED TO DATE (Column G on G703) $2.681.329.43', 'Total Retainage (Lines 5a + 5b or Total in Column I of G703) $124,714.30',
    '6. TOTAL EARNED LESS RETAINAGE 52.556.61513', '(Line 4 Less Line 5 Total)', '7. LESS PREVIOUS CERTIFICATES FOR PAYMENT $2.125.245.68', '(Line 6 from prior Certificate)',
    '8. CURRENT PAYMENT DUE Sian)', '9. BALANCE TO FINISH, INCLUDING RETAINAGE AMOUNT CERTIFIED $431,369.45', '(Line 3 less Line 6) $1.981.939.74',
  ]
  const own = g702From(ownLines), seen = g702From(seenLines)
  assert.ok(coverShort(own), 'the cover as the file words it does not hold its sums')
  const both = mergeCover(own, seen, [g702Near(ownLines), g702Near(seenLines)])
  assert.deepEqual(
    [both.contractSum, both.completedAndStored, both.retainageTotal, both.earnedLessRetainage, both.previousCertificates, both.due, both.balanceToFinish],
    [4538554.87, 2681329.43, 124714.3, 2556615.13, 2125245.68, 431369.45, 1981939.74])
  assert.ok(!coverShort(both) && !coverBroken(both))
  assert.ok(coverBroken({ earnedLessRetainage: 25566, previousCertificates: 2, due: 43 }))
  assert.ok(!coverBroken({ earnedLessRetainage: 3038478, due: 651238 }), 'a line not read is not a sum that fails')
  // A cover that holds is left alone whatever stands beside its labels.
  const sound = { contractSum: 1000, earnedLessRetainage: 400, balanceToFinish: 600 }
  assert.deepEqual(mergeCover(sound, { balanceToFinish: 650 }, [{ balanceToFinish: [650, 700] }]), sound)
  n++
}

// A scan whose own text gives each figure in pieces that stand against each other (Westrock Pay App 9, second scan):
// "108" then ",000.00", "100" then ".00%", "12,5" then "00.00". Two whole figures side by side stay two.
{
  const W = (text: string, x: number, y: number): PlacedWord => ({ text, x, y, w: text.length * 5, h: 10 })
  const row = (y: number, item: string, name: string, cells: [string, number][]) => [W(item, 40, y), W(name, 70, y), ...cells.map(([t, right]) => W(t, right - t.length * 5, y))]
  // Pieces as the file gives them: the second starts where the first ends.
  const split = (a: string, b: string, right: number, y: number) => [W(a, right - (a.length + b.length) * 5, y), W(b, right - b.length * 5, y)]
  const page: PlacedWord[] = [
    ...row(100, '1', 'General Conditions', [['124,000.00', 300], ['12,000.00', 460], ['0.00', 540], ['4,000.00', 780]]), ...split('108', ',000.00', 380, 100), ...split('120', ',000.00', 620, 100), W('96.77%', 670, 100),
    ...row(115, '2', 'Mobilization', [['53,000.00', 300], ['0.00', 460], ['0.00', 540], ['53,000.00', 620], ['0.00', 780]]), ...split('53', ',000.00', 380, 115), ...split('100', '.00%', 700, 115),
    ...row(130, '3', 'Storage Building Slab', [['12,500.00', 300], ['3,690.00', 380], ['8,810.00', 460], ['0.00', 540], ['0.00', 780]]), ...split('12,5', '00.00', 620, 130), W('100.00%', 665, 130),
    ...row(145, '4', 'Masonry', [['23,246.00', 300], ['23,246.00', 380], ['0.00', 460], ['0.00', 540], ['23,246.00', 620], ['0.00', 780]]), W('100.00%', 665, 145),
    ...row(160, '', 'GRAND TOTALS', [['212,746.00', 300], ['187,936.00', 380], ['20,810.00', 460], ['0.00', 540], ['208,746.00', 620], ['4,000.00', 780]]), W('98.12%', 670, 160),
  ]
  const t = readTable([page], [{ w: 800, h: 600 }])
  const got = t.rows.filter((r) => r.kind === 'line').map((r) => [r.item, r.value.C, r.value.D, r.value.E, r.value.G, r.value.H])
  assert.deepEqual(got, [['1', 124000, 108000, 12000, 120000, 4000], ['2', 53000, 53000, 0, 53000, 0], ['3', 12500, 3690, 8810, 12500, 0], ['4', 23246, 23246, 0, 23246, 0]])
  assert.deepEqual(t.rows.filter((r) => r.doubt).map((r) => [r.item, r.doubt, r.why]), [])
  // A boxed figure with the box's stroke read at its end.
  assert.equal(figure('$382,550.24/')?.n, 382550.24)
  // A cover figure only the picture gave, one digit off what every sum it stands in requires.
  const cover = { contractSum: 4538554.87, completedAndStored: 2627835.53, retainageTotal: 120039.61, earnedLessRetainage: 2507795.02, previousCertificates: 2125245.68, due: 382550.24, balanceToFinish: 2030758.95 }
  assert.equal(mendCover(cover, (k) => k !== 'earnedLessRetainage').earnedLessRetainage, 2507795.92)
  assert.equal(mendCover(cover, () => true).earnedLessRetainage, 2507795.02, 'a figure the file words itself is left as printed')
  assert.equal(mendCover({ ...cover, earnedLessRetainage: 2507000 }, () => false).earnedLessRetainage, 2507000, 'more than a digit out is not a misread digit')
  n++
}

// A contractor's sheet with no "from previous" and no "stored" column at all (Devil's Den, Application 1):
// scheduled, this period, completed to date, %, balance, retainage. Read with a "previous" column it does
// not have, this period became previous and the balance became the total.
{
  const right = (text: string, x: number, y: number): PlacedWord => ({ text, x: x - text.length * 5, y, w: text.length * 5, h: 10 })
  const X = [330, 400, 470, 520, 600, 670]
  const f = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const data: [string, string, number, number][] = [
    ['1', 'Insurances, Bonding & Permit', 105956.27, 105956.27], ['2', 'General Conditions', 233554.31, 12000], ['3', 'Selective Demolition', 16200, 8910],
    ['4', 'Conservation Treatment on Masonry', 35000, 0], ['5', 'Railings/Handrails', 24418, 0], ['6', 'Framing', 16200, 0], ['7', 'Wood Shutters', 124950, 0],
    ['8', 'Exterior Siding', 749700, 20682], ['9', 'Patch holes, sand and painting', 114000, 5700], ['10', 'Electrical', 193955, 35202], ['11', 'Fee', 140993.29, 6500],
  ]
  const page: PlacedWord[] = []
  data.forEach(([item, name, c, g], k) => {
    const y = 200 + k * 16
    page.push({ text: item, x: 40, y, w: item.length * 5, h: 10 }, ...name.split(' ').map((t, i) => ({ text: t, x: 70 + i * 34, y, w: t.length * 5, h: 10 })))
    ;[f(c), f(g), f(g), `${Math.round((g / c) * 100)}%`, f(c - g), f(g * 0.05)].forEach((t, i) => page.push(right(t, X[i], y)))
  })
  const C = data.reduce((a, d) => a + d[2], 0), G = data.reduce((a, d) => a + d[3], 0)
  page.push({ text: 'GRAND', x: 70, y: 400, w: 25, h: 10 }, { text: 'TOTALS', x: 104, y: 400, w: 30, h: 10 }, ...[f(C), f(G), f(G), '11%', f(C - G), f(G * 0.05)].map((t, i) => right(t, X[i], 400)))
  const t = readTable([page], [{ w: 720, h: 600 }])
  const lines = t.rows.filter((r) => r.kind === 'line')
  assert.deepEqual(lines.slice(0, 4).map((r) => [r.item, r.value.C, r.value.D, r.value.E, r.value.F, r.value.G, r.value.H, r.read.I]), [
    ['1', 105956.27, 0, 105956.27, 0, 105956.27, 0, 5297.81], ['2', 233554.31, 0, 12000, 0, 12000, 221554.31, 600], ['3', 16200, 0, 8910, 0, 8910, 7290, 445.5], ['4', 35000, 0, 0, 0, 0, 35000, 0]])
  assert.equal(lines.length, 11)
  assert.deepEqual(t.rows.filter((r) => r.doubt).map((r) => [r.item, r.doubt]), [])
  assert.ok(t.totals?.every((x) => x.agree), 'every column adds up to the printed grand total')
  n++
}

console.log(`paytable: ${n} checks pass`)
