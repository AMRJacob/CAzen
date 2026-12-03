// Table columns share the width by need, and smaller type is offered when that is not enough (12/3).
// Run: npx esbuild checks/tablefit.test.ts --bundle --platform=node --format=esm --outfile=/tmp/tablefit.mjs && node /tmp/tablefit.mjs
import assert from 'node:assert/strict'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { fitTable } from '../src/lib/templates/render.ts'

const doc = await PDFDocument.create()
const sans = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold)
const measure = (t: string, s: number, b: boolean) => (b ? bold : sans).widthOfTextAtSize(t, s)
const el = { type: 'table', x: 270, y: 0, w: 312, h: 120, size: 9.5, header: true, field: 'fr.participants',
  columns: [{ label: 'Name', width: 82 }, { label: 'Company', width: 82 }, { label: 'Email', width: 148 }] } as never
const rows = [['Kennedy Stockton', 'Carson & Associates', 'kstockton@carson.com'], ['Jacob', 'AMR Architects', 'j@amr-architects.com']]
const fit = fitTable(el, rows, measure, false)
assert.equal(fit.cut.length, 0, `nothing cut: ${fit.cut}`)
assert.ok(fit.widths[0] >= measure('Kennedy Stockton', 9.5, false), 'the name column is wide enough')
assert.ok(Math.abs(fit.widths.reduce((a, b) => a + b, 0) - 312) < 0.5, 'the table keeps its width')

const long = [['Maximiliana Featherstonehaugh-Worthington', 'Extremely Long Construction Company LLC', 'someone.with.a.long.address@verylongdomain.com']]
const tight = fitTable(el, long, measure, false)
assert.ok(tight.cut.length > 0, 'too much to fit is reported')
const smaller = fitTable(el, long, measure, true)
assert.ok(smaller.size < 9.5 && smaller.size >= 9.5 * 0.75, `type shrinks within limits: ${smaller.size}`)
console.log('tablefit ok', fit.widths.map(Math.round), tight.cut, smaller.size)
