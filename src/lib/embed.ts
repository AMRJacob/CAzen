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
const colour = (k: string, otherwise: string): string => (/^#[0-9a-f]{6}$/i.test(asked.get(k) ?? '') ? asked.get(k)! : otherwise)
/**
 * archMGMT's logo in the theme it is showing, for the corner mark: the colour of the A, the colour
 * of the M, the sidebar they sit on, and the typeface of the M. Without them, archMGMT's own.
 */
export const EMBED_LOOK = {
  a: colour('a', '#ffffff'),
  m: colour('accent', '#b5502d'),
  bg: colour('bg', '#1f2a2e'),
  face: /^[\w -]{1,40}$/.test(asked.get('mf') ?? '') ? asked.get('mf')! : 'Inter',
}
if (EMBED) {
  // The button the mark sits in takes the sidebar's colour (index.css, "framed in archMGMT").
  document.documentElement.classList.add('in-archmgmt')
  document.documentElement.style.setProperty('--am-bg', EMBED_LOOK.bg)
  // The faces archMGMT's themes set MGMT in, so the M is the same letter here as there.
  if (EMBED_LOOK.face === 'Jost') void import('@fontsource/jost/600.css')
  if (EMBED_LOOK.face === 'Chakra Petch') void import('@fontsource/chakra-petch/600.css')
  if (EMBED_LOOK.face === 'Architects Daughter') void import('@fontsource/architects-daughter/400.css')
}
/** The project the frame is for. */
export const EMBED_PROJECT: string | null = EMBED ? asked.get('project') : null
