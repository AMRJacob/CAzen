// The Arkansas DBA "Periodic Pay Estimate" (State Parks work): read by its own form, and its change
// orders' "to date" amounts divided between previous and this period by the estimate before.
import assert from 'node:assert/strict'
import { isDba, readDba } from '../src/lib/payDba.ts'
import { checkCarry, checkMath, sheetFromTable, splitToDate, zonesOf } from '../src/lib/payReview.ts'
import { readTable, type PlacedWord } from '../src/lib/payTable.ts'

const W = (text: string, x: number, y: number): PlacedWord => ({ text, x, y, w: text.length * 5, h: 10 })
const left = (text: string, x: number, y: number) => text.split(' ').map((t, i, a) => W(t, x + a.slice(0, i).join(' ').length * 5 + (i ? 5 : 0), y))
const right = (text: string, x: number, y: number) => W(text, x - text.length * 5, y)
const f = (n: number) => (n < 0 ? `(${Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2 })})` : n.toLocaleString('en-US', { minimumFractionDigits: 2 }))
/** A cell: its dollar sign at the column's left, and the amount (or the form's dash) at its right. */
const cell = (n: number, x0: number, x1: number, y: number) => [W('$', x0, y), n === 0 ? W('-', x1 - 20, y) : right(f(n), x1, y)]

interface Est { no: number; date: string; lines: [string, number, number, number][]; cos: [number, string, string, number, number][]; stored: number; previous: number }
function form(e: Est, typed = true): PlacedWord[][] {
  const p1: PlacedWord[] = [...left('CONSTRUCTION CONTRACT', 250, 20), ...left('PERIODIC PAY ESTIMATE', 250, 36), ...left('PAY ESTIMATE NO.', 300, 70), W(String(e.no), 440, 70),
    ...left('1424 Main St', 40, 110), ...left(`DATE : ${e.date}`, 330, 110), ...left('CONTRACT DATE : November 18, 2024', 300, 126), ...left('SCHEDULE OF VALUES', 260, 170),
    ...left('COMPLETED AT', 380, 186), ...left('COMPLETED SINCE', 480, 186), ...left('CONTRACT QUANTITIES', 250, 200), ...left('LAST PAY ESTIMATE', 370, 200), ...left('LAST PAY ESTIMATE', 475, 200),
    ...left('DESCRIPTION OF ITEM', 60, 214), ...left('QNTY UNTS', 240, 214), ...left('TOTAL COST', 290, 214), W('%', 370, 214), ...left('$ EARNED', 395, 214), W('%', 475, 214), ...left('$ EARNED', 500, 214)]
  const pct = (a: number, b: number) => `${Math.round((a / b) * 100)}%`
  e.lines.forEach(([name, c, d, s], i) => {
    const y = 240 + i * 16
    p1.push(...left(name, 40, y), ...(typed ? [W('1', 245, y), W('LS', 262, y)] : []), ...cell(c, 285, 350, y), right(pct(d, c), 380, y), ...cell(d, 390, 460, y), right(pct(s, c), 485, y), ...cell(s, 495, 560, y))
  })
  const C = e.lines.reduce((a, l) => a + l[1], 0), D = e.lines.reduce((a, l) => a + l[2], 0), S = e.lines.reduce((a, l) => a + l[3], 0)
  const yT = 240 + e.lines.length * 16 + 16
  p1.push(...left('TOTALS', 100, yT), ...cell(C, 285, 350, yT), right(pct(D, C), 380, yT), ...cell(D, 390, 460, yT), right(pct(S, C), 485, yT), ...cell(S, 495, 560, yT),
    ...left('TOTAL COMPLETION TO DATE', 290, yT + 16), right(pct(D + S, C), 485, yT + 16), ...cell(D + S, 495, 560, yT + 16))
  const p2: PlacedWord[] = [...left('SCHEDULE OF CONTRACT CHANGE ORDERS', 200, 30), ...left('CONTRACT CHANGE ORDER', 40, 60), ...left('NET CHANGE IN', 330, 60), ...left("C.O.'s COMPLETED TO DATE", 440, 60),
    ...left('NO. DATE DESCRIPTION', 40, 74), ...left('CONTRACT PRICE', 330, 74), W('%', 440, 74), W('AMOUNT', 520, 74)]
  e.cos.forEach(([no, date, desc, net, done], i) => {
    const y = 90 + i * 14
    p2.push(right(String(no), 55, y), W(date, 62, y), ...left(desc, 120, y), ...cell(net, 330, 410, y), right(net ? pct(done, net) : '0%', 450, y), ...cell(done, 460, 560, y))
  })
  const net = e.cos.reduce((a, c) => a + c[3], 0), done = e.cos.reduce((a, c) => a + c[4], 0)
  let y = 90 + e.cos.length * 14 + 14
  p2.push(...left('TOTAL FOR CHANGE ORDERS', 60, y), ...cell(net, 330, 410, y), right('97%', 450, y), ...cell(done, 460, 560, y))
  y += 40
  p2.push(...left('SCHEDULE OF MATERIALS STORED', 220, y), ...left('TOTAL FOR MATERIAL STORED', 40, y + 40), right(`$${f(e.stored)}`, 560, y + 40))
  y += 80
  const earned = D + S + done, ret = Math.round(earned * 5) / 100, due = Math.round((earned - ret + e.stored) * 100) / 100
  const sum: [string, number][] = [['ORIGINAL CONTRACT AMOUNT', C], ['TOTAL APPROVED CHANGE ORDERS', net], ['ADJUSTED CONTRACT AMOUNT', C + net], ['TOTAL COMPLETED TO DATE ORIGINAL CONTRACT', D + S],
    ['TOTAL EARNED TO DATE ON CHANGE ORDERS', done], ['TOTAL AMOUNT EARNED TO DATE', earned], ['LESS 5% RETAINAGE', ret], ['TOTAL FOR MATERIAL STORED', e.stored], ['TOTAL DUE TO DATE', due],
    ['LESS PREVIOUS PAYMENTS APPROVED', e.previous], ['TOTAL AMOUNT PAYABLE THIS ESTIMATE', Math.round((due - e.previous) * 100) / 100]]
  sum.forEach(([label, n], i) => p2.push(...left(label, 40, y + i * 14), W('$', 470, y + i * 14), n === 0 ? W('-', 540, y + i * 14) : right(f(n), 560, y + i * 14)))
  y += sum.length * 14 + 40
  p2.push(...left('SUBMITTED:', 40, y), ...left('DATE', 400, y), ...left('APPROVED:', 40, y + 50), ...left('DATE', 400, y + 50), ...left('AMR Architects, Inc.', 130, y + 62))
  return [p1, p2]
}
const sizes = [{ w: 612, h: 792 }, { w: 612, h: 792 }]

const one: Est = { no: 6, date: 'July 2, 2025', previous: 250000, stored: 0,
  lines: [['Insurances, Bonding & Permit', 100000, 100000, 0], ['General Conditions', 200000, 80000, 20000], ['Conservation Treatment on Masonry', 35000, 0, 0], ['Owner Allowance #3 Gutters and Downspouts', 9280, 0, 500], ['Fee', 140000, 60000, 7000]],
  cos: [[1, '3/27/25', 'COR#: 1,2,3,4&5 Additions & Deducts', -15000, -15000], [2, '5/5/2025', 'COR#: 6,7,8', 40000, 10000]] }
const two: Est = { ...one, no: 7, date: 'August 1, 2025', stored: 4355.5, previous: 249375,
  lines: one.lines.map(([n, c, d, s], i) => [n, c, d + s, i === 2 ? 3500 : 0] as [string, number, number, number]),
  cos: [[1, '3/27/25', 'COR#: 1,2,3,4&5 Additions & Deducts', -15000, -15000], [2, '5/5/2025', 'COR#: 6,7,8', 40000, 25000], [3, '6/16/2025', 'COR#: 26', 866.25, 0]] }

{
  const pages = form(one)
  assert.ok(isDba(pages))
  const r = readDba(pages, sizes)!
  const t = r.table
  assert.deepEqual(r.holes, [], 'typed: every figure read')
  assert.equal(t.application, '6'); assert.equal(t.appliedOn, '2025-07-02')
  const lines = t.rows.filter((x) => x.kind === 'line')
  assert.deepEqual(lines.map((x) => [x.item, x.name, x.value.C, x.value.D, x.value.E, x.value.G]), [
    ['1', 'Insurances, Bonding & Permit', 100000, 100000, 0, 100000], ['2', 'General Conditions', 200000, 80000, 20000, 100000], ['3', 'Conservation Treatment on Masonry', 35000, 0, 0, 0],
    ['4', 'Owner Allowance #3 Gutters and Downspouts', 9280, 0, 500, 500], ['5', 'Fee', 140000, 60000, 7000, 67000],
    ['CO1', 'COR#: 1,2,3,4&5 Additions & Deducts (3/27/25)', -15000, -15000, 0, -15000], ['CO2', 'COR#: 6,7,8 (5/5/2025)', 40000, 10000, 0, 10000]])
  assert.ok(t.totals.length === 4 && t.totals.every((x) => x.agree), 'the lines come to the form\'s totals')
  assert.deepEqual(t.g702, { originalSum: 484280, changeOrders: 25000, contractSum: 509280, retainageTotal: 13125, earnedLessRetainage: 249375, previousCertificates: 250000, due: -625, completedAndStored: 262500, rateWork: 5, rateStored: 0 })
  assert.ok(t.certAt?.by && t.certAt.date, 'where the architect signs and dates')
  // No estimate before it: all of a change order's amount to date is this period's.
  const first = splitToDate(sheetFromTable(t), null)
  assert.deepEqual(first.rows.filter((x) => x.toDate).map((x) => [x.item, x.D, x.E, x.G]), [['CO1', 0, -15000, -15000], ['CO2', 0, 10000, 10000]])
  assert.deepEqual([first.total?.C, first.total?.D, first.total?.E, first.total?.G], [509280, 240000, 22500, 262500])
  assert.deepEqual(checkMath(first, { work: [5], stored: 0 }).filter((i) => i.kind !== 'note'), [])

  // The form prints no line numbers: the ones given are what the overlay shows beside each row, in one column a page.
  const nums = zonesOf(first).filter((z) => z.kind === 'num')
  assert.deepEqual(nums.map((z) => z.short), ['1', '2', '3', '4', '5', 'CO1', 'CO2'])
  assert.equal(new Set(nums.filter((z) => z.page === 1).map((z) => z.x)).size, 1)
  assert.ok(nums.every((z) => z.label.startsWith('Line ')))

  // The estimate after: change order 2 was at $10,000 and is at $25,000 — $15,000 this period; a third is new; material is stored.
  const next = readDba(form(two), sizes)!.table
  const second = splitToDate(sheetFromTable(next), first.rows)
  assert.deepEqual(second.rows.filter((x) => x.toDate).map((x) => [x.item, x.D, x.E, x.G]), [['CO1', -15000, 0, -15000], ['CO2', 10000, 15000, 25000], ['CO3', 0, 0, 0]])
  assert.deepEqual(second.rows.at(-1) && [second.rows.at(-1)!.item, second.rows.at(-1)!.F, second.rows.at(-1)!.G], ['MS', 4355.5, 4355.5])
  assert.equal(next.g702?.completedAndStored, 285355.5)
  assert.deepEqual(checkMath(second, { work: [5], stored: 0 }).filter((i) => i.kind !== 'note').map((i) => i.text), [])
  assert.deepEqual(checkCarry(second, { number: 6, sheet: first }).map((i) => i.text), [])
  assert.deepEqual(splitToDate(second, first.rows), second, 'dividing it again changes nothing')
}

// A scan: the totals row lost in its hatching, an amount and a dash not read — asked for by their boxes, and handed back.
{
  const pages = form(one, false)
  const drop = (t: string) => { const i = pages[0].findIndex((w) => w.text === t); assert.ok(i >= 0, t); pages[0].splice(i, 1) }
  const yT = pages[0].find((w) => w.text === 'TOTALS')!.y
  pages[0] = pages[0].filter((w) => w.y !== yT)
  drop('80,000.00')
  const dash = pages[0].findIndex((w) => w.text === '-' && w.y === 240 + 2 * 16 && w.x > 400); pages[0].splice(dash, 1)
  const r = readDba(pages, sizes)!
  assert.deepEqual(r.holes.map((x) => x.key).sort(), ['s2:D', 's3:D', 't:C', 't:D', 't:E'].sort())
  assert.ok(r.holes.every((x) => x.box.w > 0 && x.box.x > 0.4 && x.box.x < 0.9))
  const filled = { 's2:D': '$ 80,000.00', 's3:D': '$      =', 't:C': '$484,280.00 |', 't:D': '> $ 240,000.00', 't:E': '$ 27,500.00' }
  const t = readDba(pages, sizes, filled)!
  assert.deepEqual(t.holes, [])
  assert.deepEqual(t.table.rows.filter((x) => x.kind === 'line').slice(1, 3).map((x) => [x.item, x.value.D, x.doubt]), [['2', 80000, undefined], ['3', 0, undefined]])
  assert.ok(t.table.totals.every((x) => x.agree))
}

// Any other pay application is not this form, and is read as before.
{
  assert.equal(isDba([[...left('APPLICATION AND CERTIFICATE FOR PAYMENT', 40, 20), ...left('CONTINUATION SHEET', 40, 40)]]), false)
  assert.equal(readDba([[...left('APPLICATION AND CERTIFICATE FOR PAYMENT', 40, 20)]], [{ w: 612, h: 792 }]), null)
  assert.equal(readTable(form(one), sizes).rows.some((x) => x.toDate), false)
}
console.log('paydba: ok')
