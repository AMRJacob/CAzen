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
  ].filter((l) => l !== '').join('\n')
}

const key = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()

/**
 * The reply into the page's notes.
 *  - replace: the notes become the reply.
 *  - add: each category in the reply joins the page's category of the same name (its notes after
 *    the ones already there); a category the page does not have is added at the end.
 */
export function mergeScan(notes: string, reply: string, mode: 'replace' | 'add'): string {
  const got = readOutline(reply)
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
  const got = readOutline(reply)
  return {
    headings: got.filter((l) => l.level === 0).length,
    notes: got.filter((l) => l.level > 0).length,
    unsure: got.filter((l) => /\[\?\]/.test(l.text)).length,
  }
}
