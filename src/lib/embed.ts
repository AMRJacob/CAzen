/**
 * CAzen shown inside archMGMT (Jacob, 12/4/2026).
 *
 * The two apps share one database and one sign-in, and archMGMT's Meeting Notes page is this
 * app's meeting-notes book in a frame — the same code and the same pages, so a change made to the
 * book here is a change there. archMGMT opens it as
 *
 *     …/CAzen/?embed=archmgmt&project=<project id>#/field-notes/meetings?page=<page id>
 *
 * Embedded, CAzen shows the page and nothing around it (no sidebar, no phone bar, no way out to
 * the rest of the app), opens the project the address names without changing the one this
 * person has open in CAzen itself, and the book gains what archMGMT's own notes had: a link to a
 * milestone or task, the project's Team among the names offered, and "Make task" on a checklist
 * item (src/components/ArchMgmt.tsx).
 */
const asked = (() => {
  try { return new URLSearchParams(window.location.search) } catch { return new URLSearchParams() }
})()

/** Which app CAzen is framed in, or null when it is itself. */
export const EMBED: 'archmgmt' | null = asked.get('embed') === 'archmgmt' ? 'archmgmt' : null
/**
 * archMGMT's accent colour in the theme it is showing, for the M of the corner mark (a six-digit
 * hex, or archMGMT's own orange when none is given).
 */
export const EMBED_ACCENT: string = /^#[0-9a-f]{6}$/i.test(asked.get('accent') ?? '') ? asked.get('accent')! : '#b5502d'
/** The project the frame is for. */
export const EMBED_PROJECT: string | null = EMBED ? asked.get('project') : null
