// The application's number from a file's name, for a PDF that does not give it.
import assert from 'node:assert/strict'
import { applicationFromName } from '../src/lib/payTable.ts'
for (const [n, v] of [['CAW Westrock Landing Pay App #001-approved.pdf', '1'], ['UCA CW Loop Pay App 09 - October 2026r2.pdf', '9'], ['PayApp_3.pdf', '3'], ['Application 12 signed.pdf', '12'], ['2026-10 invoice 20451.pdf', undefined], ['Draw 4.pdf', '4'], ['scan0001.pdf', undefined]] as const) assert.equal(applicationFromName(n), v, n)
console.log('payname: ok')
