// node --experimental-strip-types zip.test.ts — several PDFs as one .zip (12/3); unzip reads it back.
import { zip } from '../src/lib/zip.ts'
import { writeFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
const a = new TextEncoder().encode('%PDF-1.7 first'), b = new TextEncoder().encode('%PDF-1.7 second one')
writeFileSync('/tmp/t.zip', zip([{ name: 'Stand-in - Punch List (Walk) - 2026-12-01.pdf', bytes: a }, { name: 'Stand-in - Punch List (Walk) - 2026-12-01.pdf', bytes: b }]))
const list = execSync('unzip -l /tmp/t.zip').toString(); const test = execSync('unzip -t /tmp/t.zip').toString()
const ok = list.includes('Walk) - 2026-12-01.pdf') && list.includes('2026-12-01 (2).pdf') && test.includes('No errors')
console.log(ok ? 'ok   two files, names kept apart, unzip finds no errors' : 'FAIL\n' + list + test)
if (!ok) process.exit(1)
