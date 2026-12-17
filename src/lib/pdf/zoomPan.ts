import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PDFPageProxy } from 'pdfjs-dist'

/**
 * How far a sheet can be zoomed. The ceiling is high on purpose (Jacob, 11/30: the limit made
 * pinching fight the edges): 4000% of the fitted sheet is past anything a drawing holds, and the
 * detail layer draws only what is on screen, so a deep zoom costs no more than a shallow one.
 */
const MIN_ZOOM = 0.1
export const MAX_ZOOM = 40
export const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z))

/** How much of the sheet must stay on screen, so it can't be flung out of sight. */
const KEEP_ON_SCREEN = 0.12

export interface View {
  x: number; y: number; zoom: number
  /** Called the moment the sheet starts to move, so work that would fight the movement can stop. */
  onMove?: () => void
}

/**
 * Moving a drawing around: one finger or the mouse drags it, two fingers or the wheel zoom it.
 *
 * The sheet is moved by a transform rather than by scrolling it. Scrolling was the obvious way and
 * it was the wrong one for three reasons, all of which this fixes at once:
 *
 *  - It was not smooth. Changing the drawn size of a very large canvas every frame makes the
 *    browser lay out and repaint it each time; a transform is handed to the compositor and costs
 *    the main thread nothing.
 *  - There was nothing to pan once the sheet fit the screen, because a scroller with no overflow
 *    does not scroll. A transform has no such edge: the sheet can be moved wherever is useful,
 *    zoomed in or out.
 *  - Zooming out past the fit was impossible for the same reason. It is often what you want on a
 *    phone — the whole sheet, small, to find your place on it.
 *
 * The canvas is redrawn at the new scale once the movement settles. Until it does, the browser
 * scales the pixels it already has, which is why a pinch looks continuous.
 */
export function usePageZoom(
  viewport: React.RefObject<HTMLDivElement | null>,
  page: React.RefObject<HTMLDivElement | null>,
  aspect: number,
) {
  const [fitWidth, setFitWidth] = useState(1000)
  const [zoom, setZoom] = useState(1)
  /** Where the sheet sits, in pixels, before this render has been committed. */
  const view = useRef<View>({ x: 0, y: 0, zoom: 1 })
  const frame = useRef(0)

  const width = fitWidth
  const height = fitWidth / aspect
  // The size as last rendered, for a paint or settle queued before it changed: a frame asked
  // for by fit() would otherwise lay the sheet out at the size before the fit (12/7: a landscape
  // sheet shown at the width of a letter page).
  const size = useRef({ width, height })
  useLayoutEffect(() => { size.current = { width, height } }, [width, height])

  /**
   * The sheet at rest is laid out at its zoomed size; while it moves it is a picture, scaled.
   *
   * Scaling the whole page as one layer is what keeps a pinch smooth: the compositor stretches
   * pixels it already has. But a phone keeps that layer at the size it was laid out at, however
   * far it is stretched — so on an iPhone the sharp redraw of the part in view was painted into
   * a layer the size of the fitted sheet and magnified with it, and nothing ever sharpened
   * (Jacob, 12/1: A104 at full zoom, "it doesn't sharpen"; the tagging screen had the same fault
   * on 11/20 and this is its fix). So a moment after the sheet stops moving it is laid out at
   * the size it is shown — width and height times the zoom, no scale, no will-change — and the
   * phone paints it, and the detail over it, at the screen's own resolution. The first touch
   * turns it back into a picture.
   *
   * Everything on the page is placed in percentages, so it lands in the same place either way;
   * `--sv-k` carries the zoom for what should keep growing with the sheet (the observation dots).
   */
  const settleTimer = useRef(0)
  const laid = useRef(false)
  const layOut = useCallback(() => {
    const el = page.current
    if (!el) return
    const v = view.current
    el.style.willChange = 'auto'
    el.style.transform = `translate3d(${v.x}px, ${v.y}px, 0)`
    el.style.width = `${size.current.width * v.zoom}px`
    el.style.height = `${size.current.height * v.zoom}px`
    el.style.setProperty('--sv-k', String(v.zoom))
    el.classList.add('laid')
    laid.current = true
  }, [page])

  /** Put the transform on the element now, without waiting for React. */
  const paint = useCallback(() => {
    const el = page.current
    if (!el) return
    const v = view.current
    if (laid.current) {
      el.classList.remove('laid')
      el.style.width = `${size.current.width}px`
      el.style.height = `${size.current.height}px`
      el.style.willChange = 'transform'
      laid.current = false
    }
    el.style.transform = `translate3d(${v.x}px, ${v.y}px, 0) scale(${v.zoom})`
    window.clearTimeout(settleTimer.current)
    settleTimer.current = window.setTimeout(layOut, 160)
  }, [page, layOut])
  useEffect(() => () => window.clearTimeout(settleTimer.current), [])

  const schedule = useCallback(() => {
    view.current.onMove?.()
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      paint()
    })
  }, [paint])

  /**
   * Where the viewport is, measured when it changes rather than on every event. Asking the
   * browser for it during a drag makes it lay the page out again each time — once per pointer
   * event, straight after the transform was written — and that is frames.
   */
  const boxNow = useRef<DOMRect | null>(null)
  const measure = useCallback(() => {
    boxNow.current = viewport.current?.getBoundingClientRect() ?? null
    return boxNow.current
  }, [viewport])
  useEffect(() => {
    const el = viewport.current
    if (!el) return
    measure()
    const ro = new ResizeObserver(() => { measure() })
    ro.observe(el)
    window.addEventListener('scroll', measure, true)
    return () => { ro.disconnect(); window.removeEventListener('scroll', measure, true) }
  }, [viewport, measure])

  /** The zoom the rest of the app is told about — once the movement settles, not every frame. */
  const zoomTimer = useRef(0)
  const tellZoom = useCallback((z: number) => {
    window.clearTimeout(zoomTimer.current)
    zoomTimer.current = window.setTimeout(() => setZoom(z), 140)
  }, [])
  useEffect(() => () => window.clearTimeout(zoomTimer.current), [])

  /** Keep enough of the sheet on screen to grab hold of. */
  const contain = useCallback(() => {
    const box = boxNow.current ?? measure()
    if (!box) return
    const v = view.current
    const w = width * v.zoom
    const h = (width / aspect) * v.zoom
    const slackX = box.width - w * KEEP_ON_SCREEN
    const slackY = box.height - h * KEEP_ON_SCREEN
    v.x = Math.min(slackX, Math.max(-w + box.width * KEEP_ON_SCREEN, v.x))
    v.y = Math.min(slackY, Math.max(-h + box.height * KEEP_ON_SCREEN, v.y))
  }, [measure, width, aspect])

  /** Centre the sheet at its current zoom. */
  const centre = useCallback(() => {
    const box = viewport.current?.getBoundingClientRect()
    if (!box) return
    const v = view.current
    v.x = (box.width - width * v.zoom) / 2
    v.y = (box.height - (width / aspect) * v.zoom) / 2
    paint()
  }, [viewport, width, aspect, paint])

  /**
   * While two fingers are on the glass, the sheet is not pushed back inside its edges: doing so
   * moved it out from under the fingers, which is what made a pinch near a border jump. It is
   * contained once the fingers lift.
   */
  const free = useRef(false)

  /** Zoom about a point on the screen, so whatever is under it stays under it. */
  const zoomAbout = useCallback((factor: number, clientX?: number, clientY?: number) => {
    const box = boxNow.current ?? measure()
    if (!box) return
    const v = view.current
    const next = clampZoom(v.zoom * factor)
    const applied = next / v.zoom
    const px = (clientX ?? box.left + box.width / 2) - box.left
    const py = (clientY ?? box.top + box.height / 2) - box.top
    v.x = px - (px - v.x) * applied
    v.y = py - (py - v.y) * applied
    v.zoom = next
    if (!free.current) contain()
    schedule()
    // Re-rendering the whole viewer for every notch of the wheel was most of the dropped frames:
    // the transform above is the picture, and the number in the toolbar can wait a moment.
    tellZoom(next)
  }, [measure, contain, schedule, tellZoom])

  const moveBy = useCallback((dx: number, dy: number) => {
    view.current.x += dx
    view.current.y += dy
    if (!free.current) contain()
    schedule()
  }, [contain, schedule])

  /** Fit the sheet to the room there is, and put it in the middle. */
  const fit = useCallback(() => {
    const box = viewport.current?.getBoundingClientRect()
    if (!box) return
    view.current.zoom = 1
    setZoom(1)
    const w = Math.max(240, Math.min(box.width - 24, (box.height - 24) * aspect))
    setFitWidth(w)
    // Centre against the size about to be applied, not the one on screen.
    view.current.x = (box.width - w) / 2
    view.current.y = (box.height - w / aspect) / 2
    schedule()
  }, [viewport, aspect, schedule])

  // Re-fit when the window changes shape — which is also what a folding phone does, with no
  // reload and no event to say so.
  useEffect(() => {
    fit()
    const onResize = () => fit()
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [fit])

  useEffect(() => { paint() }, [paint, width, height])

  // Drag to pan, wheel to zoom, two fingers to pinch. All on the viewport, all by hand, because
  // these have to be able to stop the browser doing its own thing with the same gesture.
  useEffect(() => {
    const el = viewport.current
    if (!el) return
    let dragging: { x: number; y: number; id: number; held?: boolean } | null = null
    let pinch: { gap: number; zoom: number } | null = null

    /**
     * Somewhere a drag means something other than moving the sheet.
     *
     * Marking up is two different jobs sharing a screen. A drawing tool is drawing, so a drag
     * over the sheet is a stroke; Select is not, so a drag over the sheet is the sheet moving —
     * which is what makes the drawing still feel like a drawing while the tools are out. The
     * things Select can take hold of are listed too, so dragging a handle resizes rather than
     * pans.
     */
    const drawingHere = (target: EventTarget | null) =>
      (target as HTMLElement | null)?.closest(
        '.mk-layer.on:not(.picking), .mk-pickable, .mk-handle, .mk-group, .sv-page.linking, .sv-link, .sv-pop, .mk-note, .mk-palette')

    // Holding space turns any tool into a hand for as long as it's held, as drawing apps do.
    let spaceHeld = false
    const keyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || (e.target as HTMLElement)?.closest('input, textarea, select')) return
      spaceHeld = true
      el.classList.add('hand')
    }
    const keyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return
      spaceHeld = false
      el.classList.remove('hand')
    }

    const down = (e: PointerEvent) => {
      if (e.button !== 0 && e.button !== 1) return
      // The middle button is never drawing, and space says to move the sheet whatever is in hand.
      if (e.button !== 1 && !spaceHeld && drawingHere(e.target)) return
      // Shift-dragging over the sheet with Select sweeps a box round markups to pick them up (12/17).
      if (e.button === 0 && e.shiftKey && (e.target as HTMLElement | null)?.closest('.mk-layer.picking')) return
      dragging = { x: e.clientX, y: e.clientY, id: e.pointerId }
      el.classList.add('dragging')
    }
    const move = (e: PointerEvent) => {
      if (!dragging || e.pointerId !== dragging.id || pinch) return
      moveBy(e.clientX - dragging.x, e.clientY - dragging.y)
      if (!dragging.held) { el.setPointerCapture?.(e.pointerId); dragging.held = true }
      dragging.x = e.clientX
      dragging.y = e.clientY
    }
    const up = () => { dragging = null; el.classList.remove('dragging') }

    const wheel = (e: WheelEvent) => {
      if (!e.deltaY) return
      e.preventDefault()
      const step = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY
      zoomAbout(Math.exp(-step / 400), e.clientX, e.clientY)
    }

    const gap = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)
    const mid = (t: TouchList) => ({ x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 })
    let lastMid = { x: 0, y: 0 }
    let lastTap = 0

    const touchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        if (drawingHere(e.target)) return
        e.preventDefault()
        dragging = null
        free.current = true
        pinch = { gap: gap(e.touches), zoom: view.current.zoom }
        lastMid = mid(e.touches)
        return
      }
      if (e.touches.length !== 1 || drawingHere(e.target)) return
      const now = Date.now()
      if (now - lastTap < 300) {
        lastTap = 0
        e.preventDefault()
        const t = e.touches[0]
        zoomAbout(view.current.zoom > 1.2 ? 1 / view.current.zoom : 2.5, t.clientX, t.clientY)
      } else {
        lastTap = now
      }
    }
    const touchMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || !pinch) return
      e.preventDefault()
      const m = mid(e.touches)
      // Two fingers move the sheet as well as scale it, which is what makes it feel attached.
      moveBy(m.x - lastMid.x, m.y - lastMid.y)
      lastMid = m
      zoomAbout((gap(e.touches) / pinch.gap) * (pinch.zoom / view.current.zoom), m.x, m.y)
    }
    const touchEnd = (e: TouchEvent) => {
      if (e.touches.length >= 2 || !pinch) return
      pinch = null
      free.current = false
      contain()
      schedule()
    }

    // A double-click zooms in on the point clicked, as a double tap does; with Alt or Shift held it
    // zooms out. Not where a drag would be drawing.
    const dblclick = (e: MouseEvent) => {
      if (drawingHere(e.target)) return
      e.preventDefault()
      zoomAbout(e.altKey || e.shiftKey ? 1 / 2 : 2, e.clientX, e.clientY)
    }

    // Safari handles pinch above touch events; preventing these is what stops it zooming the page.
    const gesture = (e: Event) => e.preventDefault()

    window.addEventListener('keydown', keyDown)
    window.addEventListener('keyup', keyUp)
    el.addEventListener('pointerdown', down)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('touchstart', touchStart, { passive: false })
    el.addEventListener('touchmove', touchMove, { passive: false })
    el.addEventListener('touchend', touchEnd)
    el.addEventListener('touchcancel', touchEnd)
    el.addEventListener('dblclick', dblclick)
    el.addEventListener('gesturestart', gesture, { passive: false })
    el.addEventListener('gesturechange', gesture, { passive: false })
    return () => {
      window.removeEventListener('keydown', keyDown)
      window.removeEventListener('keyup', keyUp)
      el.removeEventListener('pointerdown', down)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('touchstart', touchStart)
      el.removeEventListener('touchmove', touchMove)
      el.removeEventListener('touchend', touchEnd)
      el.removeEventListener('touchcancel', touchEnd)
      el.removeEventListener('dblclick', dblclick)
      el.removeEventListener('gesturestart', gesture)
      el.removeEventListener('gesturechange', gesture)
    }
  }, [viewport, moveBy, zoomAbout, contain, schedule])

  /** Put a point on the sheet (0–1) in the middle of the view, at a given zoom. */
  const showPoint = useCallback((fx: number, fy: number, atZoom?: number) => {
    const box = viewport.current?.getBoundingClientRect()
    if (!box) return
    const v = view.current
    if (atZoom) { v.zoom = clampZoom(atZoom); setZoom(v.zoom) }
    v.x = box.width / 2 - fx * width * v.zoom
    v.y = box.height / 2 - fy * (width / aspect) * v.zoom
    contain()
    paint()
  }, [viewport, width, aspect, contain, paint])

  return { zoom, width, height, fit, centre, zoomAbout, showPoint, view }
}

/** How many pixels a canvas may have. Past this, Safari on a phone quietly gives up and draws nothing. */
const MAX_CANVAS_PIXELS = 16_000_000

/**
 * The whole page is drawn once, as fine as a phone will reliably hold — about 12 megapixels,
 * kept under the 16 MP cap so the detail canvas has room beside it — and at least 1.5× what the
 * screen needs at 100%. A D-size sheet on a phone is then sharp to several hundred percent with
 * nothing redrawn at all, so a slow or interrupted redraw of a dense sheet (Jacob, 11/30: A104,
 * the reflected ceiling plan, pixelated on site) no longer leaves it soft. It used to be 1.5× the
 * fitted size and no more, which went soft at the first step of zooming.
 */
const BASE_PIXELS = 12_000_000
const BASE_OVERSAMPLE = 1.5

/** What each page's whole-page canvas was actually drawn at, when a phone made it draw smaller. */
const drawnAt = new WeakMap<PDFPageProxy, number>()
/** The first, quick picture of a large page: about this many pixels. */
const QUICK_PIXELS = 1_200_000

/** Device pixels per PDF point the whole-page canvas is drawn at. */
function baseScaleOf(page: PDFPageProxy, cssWidth: number): number {
  const base = page.getViewport({ scale: 1 })
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  const budget = Math.sqrt(BASE_PIXELS / (base.width * base.height))
  return Math.max(Math.min((cssWidth * ratio * BASE_OVERSAMPLE) / base.width, Math.sqrt(MAX_CANVAS_PIXELS / (base.width * base.height))), budget)
}

/**
 * Draw a PDF page into a canvas, once, at the size it is shown at 100%.
 *
 * It is not drawn again when the zoom changes. It used to be, and that was the blink on a dense
 * sheet: resizing a canvas empties it, so every zoom step wiped the drawing white and then spent
 * a second or two — longer the more hatching there was — drawing all of it again, most of it off
 * screen. The page drawn here is what is always underneath; sharpness when zoomed in is the
 * detail layer's job, which draws only what is on screen and never takes the old picture away
 * before the new one is ready.
 *
 * When the size does change (the window, the fold of a phone), the new picture is made off screen
 * and swapped in whole. Only the very first drawing of a page goes straight to the screen, so a
 * heavy sheet can be seen arriving rather than waited for.
 */
export function usePageRender(
  canvas: React.RefObject<HTMLCanvasElement | null>,
  page: PDFPageProxy | null,
  cssWidth: number,
  ready: boolean,
) {
  const shown = useRef<PDFPageProxy | null>(null)
  useEffect(() => {
    if (!page || !ready || !canvas.current) return
    let task: { cancel: () => void } | null = null
    let gone = false
    const first = shown.current !== page
    const timer = window.setTimeout(() => {
      const vp = page.getViewport({ scale: baseScaleOf(page, cssWidth) })
      const c = canvas.current
      if (!c) return
      const w = Math.floor(vp.width), h = Math.floor(vp.height)
      if (!first && c.width === w && c.height === h) return
      if (first) {
        c.width = w
        c.height = h
        let ctx = c.getContext('2d')
        let fvp = vp
        // A phone short of canvas memory may refuse this size: try a quarter of the pixels, then less.
        for (let k = 0.5; !ctx && k >= 0.125; k /= 2) {
          fvp = page.getViewport({ scale: baseScaleOf(page, cssWidth) * k })
          c.width = Math.floor(fvp.width); c.height = Math.floor(fvp.height)
          ctx = c.getContext('2d')
        }
        if (!ctx) return
        if (fvp !== vp) drawnAt.set(page, fvp.scale); else drawnAt.delete(page)
        shown.current = page
        // A large sheet takes seconds to draw at full size, and the canvas stays white until it
        // is done (Jacob, 12/7: the upload preview "only showed a blank page"). So a small picture
        // first, in a fraction of the time, then the sharp one drawn aside and swapped in whole.
        const full = fvp.width * fvp.height
        if (full > QUICK_PIXELS * 2) {
          const qvp = page.getViewport({ scale: fvp.scale * Math.sqrt(QUICK_PIXELS / full) })
          const fw = c.width, fh = c.height
          c.width = Math.floor(qvp.width); c.height = Math.floor(qvp.height)
          drawnAt.set(page, qvp.scale)
          const q = page.render({ canvas: c, canvasContext: c.getContext('2d')!, viewport: qvp })
          task = q
          q.promise.then(() => {
            if (gone) return
            const off = document.createElement('canvas')
            off.width = fw; off.height = fh
            const octx = off.getContext('2d')
            if (!octx) return
            const t = page.render({ canvas: off, canvasContext: octx, viewport: fvp })
            task = t
            return t.promise.then(() => {
              if (gone || !canvas.current || shown.current !== page) return
              canvas.current.width = fw
              canvas.current.height = fh
              canvas.current.getContext('2d')!.drawImage(off, 0, 0)
              off.width = off.height = 0
              if (fvp !== vp) drawnAt.set(page, fvp.scale); else drawnAt.delete(page)
            })
          }).catch(() => { if (shown.current === page) shown.current = null })
          return
        }
        const t = page.render({ canvas: c, canvasContext: ctx, viewport: fvp })
        task = t
        t.promise.catch(() => { if (shown.current === page) shown.current = null })
        return
      }
      const off = document.createElement('canvas')
      off.width = w
      off.height = h
      const t = page.render({ canvas: off, canvasContext: off.getContext('2d')!, viewport: vp })
      task = t
      t.promise.then(() => {
        if (gone || !canvas.current) return
        // Resizing and drawing happen in the same task, so no frame ever shows it empty.
        canvas.current.width = w
        canvas.current.height = h
        canvas.current.getContext('2d')!.drawImage(off, 0, 0)
        off.width = off.height = 0
      }).catch(() => {})
    }, first ? 0 : 140)
    return () => { gone = true; window.clearTimeout(timer); task?.cancel() }
  }, [page, ready, cssWidth, canvas])
}

/**
 * The part of the sheet you are actually looking at, drawn again at full resolution.
 *
 * A PDF is vector, but a browser shows it by rasterising it to a canvas, and a canvas has a
 * pixel budget — past about sixteen megapixels Safari stops drawing altogether. A D-size sheet
 * at 800% on a retina screen would want a quarter of a billion pixels, so the whole-page canvas
 * is drawn at the cap and stretched, which is exactly what pixellation at high zoom is.
 *
 * The fix is not a bigger canvas but a smaller piece of paper: once the zoom passes what the
 * whole page can be drawn at, the visible rectangle alone is re-rendered from the original
 * vectors at the resolution of the screen, and laid over the stretched page. What is off screen
 * costs nothing, so the budget is spent entirely on what is being read.
 *
 * It redraws after movement stops rather than during it, so panning stays on the compositor.
 * The stretched page underneath means there is never a blank area while that happens.
 */
export function useDetailRender(
  detail: React.RefObject<HTMLCanvasElement | null>,
  box: React.RefObject<HTMLElement | null>,
  view: React.RefObject<View>,
  page: PDFPageProxy | null,
  cssWidth: number,
  ready: boolean,
) {
  useEffect(() => {
    if (!page || !ready) return
    /** A rectangle of the page, in its CSS pixels at 100%, drawn at a scale (device px per PDF point). */
    interface Piece { left: number; top: number; right: number; bottom: number; scale: number }
    let task: { cancel: () => void } | null = null
    let drawn: Piece | null = null
    /** What is being drawn but isn't on screen yet. */
    let making: Piece | null = null
    let settleAt = 0
    let last = ''
    /** Cut each time the phone refuses a canvas: the share of the usual budget asked for. */
    let shrink = 1

    const hide = () => {
      const c = detail.current
      if (c) c.style.display = 'none'
      drawn = null
      making = null
      task?.cancel()
      task = null
    }
    let size: { width: number; height: number } | null = null
    const ro = new ResizeObserver(() => { size = null })
    if (box.current) ro.observe(box.current)

    /** Does this piece show what is on screen, sharp enough and not absurdly finer? */
    const serves = (p: Piece | null, x0: number, y0: number, x1: number, y1: number, wanted: number) =>
      !!p && p.left <= x0 + 0.5 && p.top <= y0 + 0.5 && p.right >= x1 - 0.5 && p.bottom >= y1 - 0.5 &&
      p.scale >= wanted * 0.92 && p.scale <= wanted * 2.5

    const tick = () => {
      const c = detail.current
      const area = box.current
      const v = view.current
      if (!c || !area || !v) return

      const base = page.getViewport({ scale: 1 })
      const height = cssWidth / (base.width / base.height)
      // The detail is only what is on screen, so it can afford a phone's full 3x density.
      const ratio = Math.min(window.devicePixelRatio || 1, 3)
      const pageScale = cssWidth / base.width            // CSS px per PDF point at 100%
      const wanted = pageScale * v.zoom * ratio          // device px per PDF point now
      const baseScale = drawnAt.get(page) ?? baseScaleOf(page, cssWidth)
      // At or below what the whole page was drawn at, it is already as sharp as the screen shows.
      if (wanted <= baseScale * 1.02) { if (drawn || making) hide(); return }

      const rect = (size ??= { width: area.clientWidth, height: area.clientHeight })
      // What of the page is on screen, in the page's own CSS pixels.
      const x0 = Math.max(0, (0 - v.x) / v.zoom)
      const y0 = Math.max(0, (0 - v.y) / v.zoom)
      const x1 = Math.min(cssWidth, (rect.width - v.x) / v.zoom)
      const y1 = Math.min(height, (rect.height - v.y) / v.zoom)
      if (x1 - x0 < 1 || y1 - y0 < 1) { if (drawn || making) hide(); return }

      // What is on screen, or about to be, is already covered: leave it be. A drawing under way
      // is not thrown away because the sheet moved a little — only once it no longer covers what
      // is on screen. Throwing it away at the first touch was why a dense sheet on a phone often
      // never got sharp at all: every small movement started the long drawing again.
      if (serves(drawn, x0, y0, x1, y1, wanted)) { if (making && !serves(making, x0, y0, x1, y1, wanted)) { task?.cancel(); task = null; making = null } return }
      if (serves(making, x0, y0, x1, y1, wanted)) return

      // Wait for the view to settle a moment before starting a new drawing.
      const key = [x0, y0, x1, y1].map((n) => Math.round(n / Math.max(4, (x1 - x0) / 20))).join(',') + '@' + Math.round(Math.log2(wanted) * 4)
      const now = Date.now()
      if (key !== last) { last = key; settleAt = now; return }
      if (now - settleAt < 120) return

      // Drawn a step finer than needed (on quarter-octave steps), with half the view again on
      // every side, so the next small zoom or pan needs nothing new.
      const step = baseScale * Math.pow(2, Math.ceil(Math.log2(wanted / baseScale) * 4) / 4)
      let scale = step
      let padX = (x1 - x0) * 0.5, padY = (y1 - y0) * 0.5
      const pixels = (px: number, py: number, sc: number) => (((x1 - x0 + 2 * px) / pageScale) * sc) * (((y1 - y0 + 2 * py) / pageScale) * sc)
      // Within the canvas budget: give up margin first, then fineness.
      const budget = (MAX_CANVAS_PIXELS - BASE_PIXELS > 6_000_000 ? MAX_CANVAS_PIXELS - BASE_PIXELS : 8_000_000) * shrink
      while (pixels(padX, padY, scale) > budget && (padX > (x1 - x0) * 0.05 || padY > (y1 - y0) * 0.05)) { padX *= 0.7; padY *= 0.7 }
      if (pixels(padX, padY, scale) > budget) scale = Math.sqrt(budget / pixels(padX, padY, 1))
      const left = Math.max(0, x0 - padX)
      const top = Math.max(0, y0 - padY)
      const right = Math.min(cssWidth, x1 + padX)
      const bottom = Math.min(height, y1 + padY)

      const vp = page.getViewport({ scale })
      const sx = (left / pageScale) * scale
      const sy = (top / pageScale) * scale
      const w = Math.floor(((right - left) / pageScale) * scale)
      const h = Math.floor(((bottom - top) / pageScale) * scale)
      if (w < 1 || h < 1) return

      // Drawn off screen and put in place whole. The detail already showing — or the page
      // beneath it — stays exactly as it is until then, so zooming never blanks anything: the
      // picture is soft for a moment and then it is sharp.
      task?.cancel()
      const piece: Piece = { left, top, right, bottom, scale }
      const off = document.createElement('canvas')
      off.width = w
      off.height = h
      // A phone short of canvas memory hands back no drawing surface. That used to throw here
      // with the piece still marked as being made, so it was never asked for again and the
      // sheet stayed soft for good. Now the next try asks for half as many pixels.
      const ctx = off.getContext('2d')
      if (!ctx) { off.width = off.height = 0; shrink = Math.max(0.125, shrink / 2); last = ''; return }
      making = piece
      let t: ReturnType<PDFPageProxy['render']>
      try {
        t = page.render({
        canvas: off,
        canvasContext: ctx,
        viewport: vp,
        // Slide the page under the canvas so only this rectangle lands on it.
        transform: [1, 0, 0, 1, -sx, -sy],
      })
      } catch { making = null; off.width = off.height = 0; shrink = Math.max(0.125, shrink / 2); last = ''; return }
      task = t
      t.promise.then(() => {
        if (making !== piece || !detail.current) { off.width = off.height = 0; return }
        const d = detail.current
        d.width = w
        d.height = h
        const dc = d.getContext('2d')
        if (!dc) { making = null; task = null; off.width = off.height = 0; shrink = Math.max(0.125, shrink / 2); last = ''; return }
        dc.drawImage(off, 0, 0)
        // In percentages of the page, so it sits right whether the page is laid out at its
        // zoomed size or scaled as a picture.
        d.style.left = `${(left / cssWidth) * 100}%`
        d.style.top = `${(top / height) * 100}%`
        d.style.width = `${((right - left) / cssWidth) * 100}%`
        d.style.height = `${((bottom - top) / height) * 100}%`
        d.style.display = 'block'
        drawn = piece
        making = null
        task = null
        off.width = off.height = 0
      }).catch(() => { if (making === piece) making = null; off.width = off.height = 0 })
    }

    const timer = window.setInterval(tick, 60)
    return () => { window.clearInterval(timer); ro.disconnect(); task?.cancel(); hide() }
  }, [page, ready, cssWidth, detail, box, view])
}
