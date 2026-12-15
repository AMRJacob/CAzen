import { readOutline, writeOutline, type Line } from './aiRevise.ts'

/**
 * Notes taken on paper, scanned, read by an AI, and brought into a page (Jacob, 12/2: "take a
 * prompt from the app – upload the scanned notes and paste the prompt, and then copy the response
 * and paste it back into the app with notes and categories nested as Claude suggests").
 *
 * The request asks for the page's own outline (1. headings, a. notes, i. under those), so the reply
 * is read by the same reader as Check with AI. It is told what the page already has — its
 * headings, who was there — so its categories line up with them.
 *
 * No imports that need a browser (checks/scannotes.test.ts).
 */

export interface ScanContext {
  kind: 'meeting' | 'visit'
  project?: string
  date?: string
  /** Who was there, for names written as initials. */
  people?: string[]
  /** The headings the page's notes already have. */
  headings?: string[]
}

/** What goes on the clipboard, to paste into an AI chat with the scanned pages. */
export function forScan(c: ScanContext): string {
  const what = c.kind === 'meeting' ? 'meeting notes' : 'site visit notes'
  return [
    `The attached scan is my handwritten ${what}${c.project ? ` for ${c.project}` : ''}${c.date ? ` from ${c.date}` : ''}. I am an architect doing construction administration.`,
    'Please transcribe them into draft notes I can paste into my notes app.',
    '',
    'How to write them:',
    '- Reply with only the notes, as a numbered outline: 1. for a category heading, a. for a note under it, i. for detail under a note — two spaces in per level. No other text before or after.',
    c.headings?.length
      ? `- Put each note under the category it belongs to. Use these categories where they fit, worded exactly so: ${c.headings.join('; ')}. Add another only when nothing fits.`
      : '- Group the notes under short category headings (for example: Site, Structure, Envelope, Interiors, MEP, Schedule, Submittals, Payment and changes, Owner items) — only the ones the notes need.',
    '- Keep my facts and meaning; write each note as a clear, complete sentence. Fix spelling and abbreviations, but do not add anything I did not write.',
    '- Keep the order I wrote things in within each category.',
    c.people?.length ? `- People there (for initials or first names): ${c.people.join(', ')}.` : '',
    '- Where a word cannot be read, give your best guess followed by [?]. Keep numbers, dimensions, room numbers and dates exactly as written; mark any you are unsure of with [?].',
    '- Action items: start the note with "Action:" and the name of who is to do it, if written.',
    '- Ignore doodles, crossed-out words and page numbers.',
    '',
    // The sign-in sheet (Jacob, 12/15): usually scanned on its own, so asked for if it isn't there.
    'Sign-in sheet:',
    '- A sign-in sheet (the list people signed at the meeting) may be attached as well, often as a separate scan.',
    '- If none is attached, before writing anything else ask me: "Is there a sign-in sheet for this meeting? If so, attach it." Wait for my answer. If I say there isn\'t one, write the notes without it.',
    '- When there is one, reply in two parts, each starting with its label on a line by itself:',
    '  SIGN-IN',
    '  one person to a line, as: Name | Company | Email',
    '  NOTES',
    '  the outline, as above.',
    '- In the sign-in lines: the person\'s full name as signed (Capitalized normally, not all capitals); the company written out as signed, without abbreviating; the email in lower case. Leave a part empty when it wasn\'t written — keep the | marks (for example: Jane Doe | Kinco Constructors |). Leave out phone numbers, titles and signatures. Put [?] after any name, company or email you are unsure of.',
    '- Without a sign-in sheet, reply with the outline alone, as above.',
  ].filter((l) => l !== '').join('\n')
}

/**
 * A reply in its two parts: the sign-in (one "Name | Company | Email" to a line) and the notes.
 * A reply with no SIGN-IN label is all notes. The labels may come as "SIGN-IN:", "**Sign-in**" or
 * "## Notes"; lines of the sign-in that are not people (a table's header or rule) are passed over.
 */
export function splitScan(reply: string): { notes: string; people: string[] } {
  const label = (l: string) => l.replace(/[*#_`:]/g, '').trim().toLowerCase()
  const lines = reply.replace(/\r/g, '').split('\n')
  const sign = lines.findIndex((l) => /^sign[- ]?in( sheet)?$/.test(label(l)))
  if (sign < 0) return { notes: reply, people: [] }
  let notesAt = lines.findIndex((l, i) => i > sign && /^(meeting )?notes$/.test(label(l)))
  if (notesAt < 0) notesAt = lines.findIndex((l, i) => i > sign && /^\s*\d+[.)]\s+\S/.test(l))
  const block = lines.slice(sign + 1, notesAt < 0 ? undefined : notesAt)
  const people = block
    .map((l) => l.trim().replace(/^[-*•]\s*/, '').replace(/^\|\s*|\s*\|$/g, ''))
    .filter((l) => l && l.includes('|') && !/^[-:| ]+$/.test(l) && !/^name\s*\|/i.test(l))
    .map((l) => l.split('|').map((x) => x.trim()).slice(0, 3).join(' | ').replace(/(\s\|\s*)+$/, ''))
  const rest = notesAt < 0 ? [] : lines.slice(label(lines[notesAt]).match(/notes$/) ? notesAt + 1 : notesAt)
  return { notes: [...lines.slice(0, sign), ...rest].join('\n'), people }
}

/**
 * The sign-in into the page's attendees ("Name | Company | Email", one to a line): someone not yet
 * there is added at the end; someone there already keeps their line, with a company or email the
 * page didn't have filled in from the sheet.
 */
export function mergePeople(names: string, people: string[]): { names: string; added: number; filled: number } {
  const who = (l: string) => key(l.split('|')[0].replace(/\[\?\]/g, ''))
  const parts = (l: string) => { const [n = '', c = '', e = ''] = l.split('|').map((x) => x.trim()); return [n, c, e] }
  const out = names.split('\n').map((l) => l.trim()).filter(Boolean)
  let added = 0, filled = 0
  for (const p of people) {
    if (!who(p)) continue
    const at = out.findIndex((l) => who(l) === who(p))
    if (at < 0) { out.push(p); added++; continue }
    const [n, c, e] = parts(out[at]), [, c2, e2] = parts(p)
    const next = [n, c || c2, e || e2].join(' | ').replace(/(\s\|\s*)+$/, '')
    if (next !== out[at]) { out[at] = next; filled++ }
  }
  return { names: out.join('\n'), added, filled }
}

const key = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/**
 * The reply into the page's notes.
 *  - replace: the notes become the reply.
 *  - add: each category in the reply joins the page's category of the same name (its notes after
 *    the ones already there); a category the page does not have is added at the end.
 */
export function mergeScan(notes: string, reply: string, mode: 'replace' | 'add'): string {
  const got = readOutline(splitScan(reply).notes)
  if (mode === 'replace' || !notes.trim()) return writeOutline(got)
  const have = readOutline(notes)
  // The reply as blocks: a top line and everything under it.
  const blocks: Line[][] = []
  for (const l of got) { if (l.level === 0 || !blocks.length) blocks.push([l]); else blocks[blocks.length - 1].push(l) }
  const out = [...have]
  for (const b of blocks) {
    const head = b[0]
    const at = head.level === 0 ? out.findIndex((l) => l.level === 0 && key(l.text) === key(head.text)) : -1
    if (at < 0) { out.push(...b); continue }
    // The end of that heading's block in the page.
    let end = at + 1
    while (end < out.length && out[end].level > 0) end++
    out.splice(end, 0, ...b.slice(1))
  }
  return writeOutline(out)
}

/** How many headings and notes a reply holds, to say before it is brought in. */
export function countScan(reply: string): { headings: number; notes: number; unsure: number } {
  const got = readOutline(splitScan(reply).notes)
  return {
    headings: got.filter((l) => l.level === 0).length,
    notes: got.filter((l) => l.level > 0).length,
    unsure: got.filter((l) => /\[\?\]/.test(l.text)).length,
  }
}
