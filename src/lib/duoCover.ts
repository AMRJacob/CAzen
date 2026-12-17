/**
 * The iPhone Duo's folded (cover) display, for CAzen added to the Home Screen (Jacob, 12/17:
 * "fill the screen on my iPhone Duo after the latest iOS update").
 *
 * Under iOS 27.2 a home-screen web app on the cover display is laid out 382 pt wide on a 466 pt
 * screen, and the 84 pt status column on the right is reported as no safe-area inset at all, so
 * nothing the page does with CSS reaches it. Asking for a viewport exactly the screen's width
 * gets the whole 466 back (found by others building web apps for the Duo: coder/xum #7976, #8042;
 * Apple has not documented it). Then:
 *
 * - only the band at the top of the column, where the clock and status icons are, is kept clear
 *   (a right-floated spacer at the top of the page; rows and cards beside it make room for it);
 * - iOS may not hit-test inside the column, so a tap that lands there on the page itself, not
 *   on anything in it, is handed to what is drawn under the finger, and a drag there scrolls
 *   what it is over;
 * - unfolding (or any change of size) puts the ordinary viewport back and looks again, so the
 *   inner display is left exactly as it was.
 *
 * Nothing here runs anywhere else: not in Safari, not on other iPhones, not on the inner display.
 */

const COVER = { w: 466, h: 678 }
/** Width of the status column, and the height of the band in it that the clock and icons use. */
const COLUMN = 84
const BAND = 170
const DEFAULT_VIEWPORT = 'width=device-width, initial-scale=1.0, viewport-fit=cover'

const standalone = () =>
  (navigator as unknown as { standalone?: boolean }).standalone === true ||
  window.matchMedia?.('(display-mode: standalone)').matches

const isCover = () => /iPhone/.test(navigator.userAgent) && screen.width === COVER.w && screen.height === COVER.h

/** iOS has given the page a window narrower than the screen by about the column. */
export const shortOfColumn = (inner: number, screenWidth: number) =>
  inner < screenWidth - COLUMN / 2 && inner > screenWidth - COLUMN * 1.5

let on = false
function setViewport(content: string) {
  const m = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')
  if (m && m.content !== content) m.content = content
}
function take() {
  if (on) return
  on = true
  setViewport(`width=${COVER.w}, initial-scale=1.0, viewport-fit=cover`)
  const root = document.documentElement
  root.classList.add('duo-cover')
  root.style.setProperty('--duo-column', `${COLUMN}px`)
  root.style.setProperty('--duo-band', `${BAND}px`)
}
function give() {
  if (!on) return
  on = false
  setViewport(DEFAULT_VIEWPORT)
  const root = document.documentElement
  root.classList.remove('duo-cover')
  root.style.removeProperty('--duo-column')
  root.style.removeProperty('--duo-band')
}

/** iOS is short of the column now: take it. */
function check() { if (isCover() && shortOfColumn(window.innerWidth, screen.width)) take() }

/**
 * After a change of size: if the cover layout still holds (466 wide, unzoomed), leave it — the
 * viewport we set fires a resize of its own. Otherwise (unfolded, or the screen isn't the cover
 * any more) the ordinary viewport goes back and the page is looked at afresh.
 */
let looking = 0
function lookAgain() {
  window.clearTimeout(looking)
  looking = window.setTimeout(() => {
    if (!isCover()) { give(); return }
    if (!on) { check(); return }
    const vv = window.visualViewport
    const holds = Math.abs(window.innerWidth - COVER.w) <= 2 && (!vv || (vv.scale < 1.1 && vv.width <= COVER.w + 4))
    if (holds) return
    give()
    // iOS lays the page out again a frame or two after the viewport changes.
    window.setTimeout(check, 320)
  }, 250)
}

/** A touch iOS didn't place on anything (the page itself) in the column, handed to what is there. */
function bridgeColumnTouches() {
  let start: { x: number; y: number; t: number; scroller: Element | null; lastY: number; lastX: number } | null = null
  const inColumn = (x: number, y: number) => on && x >= window.innerWidth - COLUMN && y >= BAND
  const lost = (t: EventTarget | null) => t === document.documentElement || t === document.body
  const scrollerOf = (el: Element | null): Element | null => {
    for (let e = el; e; e = e.parentElement) {
      const s = getComputedStyle(e)
      if (/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1) return e
    }
    return document.scrollingElement
  }
  document.addEventListener('touchstart', (e) => {
    const p = e.touches[0]
    start = null
    if (e.touches.length !== 1 || !lost(e.target) || !inColumn(p.clientX, p.clientY)) return
    const under = document.elementFromPoint(p.clientX, p.clientY)
    if (!under || lost(under)) return
    start = { x: p.clientX, y: p.clientY, t: Date.now(), scroller: scrollerOf(under), lastY: p.clientY, lastX: p.clientX }
  }, { capture: true, passive: true })
  document.addEventListener('touchmove', (e) => {
    if (!start) return
    const p = e.touches[0]
    start.scroller?.scrollBy(0, start.lastY - p.clientY)
    start.lastY = p.clientY; start.lastX = p.clientX
    e.preventDefault()
  }, { capture: true, passive: false })
  document.addEventListener('touchend', (e) => {
    const s = start; start = null
    if (!s) return
    const p = e.changedTouches[0]
    if (Math.hypot(p.clientX - s.x, p.clientY - s.y) > 10 || Date.now() - s.t > 600) return
    const under = document.elementFromPoint(p.clientX, p.clientY) as HTMLElement | null
    if (!under || lost(under)) return
    e.preventDefault()
    const target = (under.closest('input, textarea, select, [contenteditable="true"]') as HTMLElement | null)
    if (target) target.focus()
    under.click()
  }, { capture: true, passive: false })
  // A sideways nudge in the column must not leave the page scrolled off to one side.
  window.addEventListener('scroll', () => { if (on && window.scrollX !== 0) window.scrollTo(0, window.scrollY) }, { passive: true })
}

export function fitIphoneDuoCover(): void {
  if (!standalone() || !/iPhone/.test(navigator.userAgent)) return
  if (isCover() && shortOfColumn(window.innerWidth, screen.width)) take()
  window.addEventListener('resize', lookAgain)
  window.visualViewport?.addEventListener('resize', lookAgain)
  window.addEventListener('orientationchange', lookAgain)
  bridgeColumnTouches()
}
