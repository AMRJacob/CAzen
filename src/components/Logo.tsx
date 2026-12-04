import { EMBED, EMBED_LOOK } from '../lib/embed'

/**
 * CAzen logo: a brush-stroke "CA" inside a dark gray ensō ring, followed by "zen".
 * The CA is ONE continuous flat-brush stroke — the C's bowl rises into the A's left leg,
 * peaks, drops down the right leg and hooks back as the crossbar — built by stamping a tilted
 * elliptical nib along a smooth centreline, so thick and thin come from the brush angle.
 * Computed once at load; identical on every render.
 */
type Pt = [number, number]

const CENTRELINE: [Pt, Pt, Pt, Pt][] = [
  [[33, 15], [27, 6], [8, 7], [6, 30]],     // C: top, over and down the left
  [[6, 30], [4, 50], [20, 60], [34, 50]],   // C: bowl, swinging up into…
  [[34, 50], [40, 38], [46, 20], [51, 7]],  // A: left leg, rising to the apex
  [[51, 7], [56, 22], [61, 42], [67, 57]],  // A: right leg, the heavy down-stroke
  [[67, 57], [69, 62], [58, 44], [41, 39]], // A: hook back as the crossbar, brush lifting
]

function brushPath(segments: [Pt, Pt, Pt, Pt][], nib = 8, nibRatio = 0.32, angle = -38, spacing = 0.35): string {
  const pts: Pt[] = []
  for (const [p0, p1, p2, p3] of segments) {
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, u = 1 - t
      pts.push([
        u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
        u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
      ])
    }
  }
  // Resample at even spacing so the nib leaves a smooth, even mark.
  const even: Pt[] = [pts[0]]
  let acc = 0
  for (let i = 1; i < pts.length; i++) {
    let [x0, y0] = even[even.length - 1]
    const [x1, y1] = pts[i]
    let d = Math.hypot(x1 - x0, y1 - y0)
    while (acc + d >= spacing) {
      const f = (spacing - acc) / d
      x0 += (x1 - x0) * f
      y0 += (y1 - y0) * f
      even.push([x0, y0])
      d = Math.hypot(x1 - x0, y1 - y0)
      acc = 0
    }
    acc += d
  }
  const ease = (x: number) => x * x * (3 - 2 * x)
  const th = (angle * Math.PI) / 180
  let out = ''
  even.forEach(([x, y], i) => {
    const t = i / (even.length - 1)
    const press = 0.25 + 0.75 * ease(Math.min(1, t / 0.06)) * ease(Math.min(1, (1 - t) / 0.14))
    const rx = (nib / 2) * press
    const ry = rx * nibRatio + 0.35
    const px = rx * Math.cos(th), py = rx * Math.sin(th)
    out += `M${(x - px).toFixed(2)} ${(y - py).toFixed(2)}a${rx.toFixed(2)} ${ry.toFixed(2)} ${angle} 1 0 ${(2 * px).toFixed(2)} ${(2 * py).toFixed(2)}a${rx.toFixed(2)} ${ry.toFixed(2)} ${angle} 1 0 ${(-2 * px).toFixed(2)} ${(-2 * py).toFixed(2)}`
  })
  return out
}

const CA_PATH = brushPath(CENTRELINE, 8.5)

/**
 * The ensō: one open brush circle that presses in, swells, and thins as the brush lifts,
 * leaving its opening at the upper right. Drawn as a filled outline.
 */
function ensoPath(cx = 50, cy = 50, r = 44, startDeg = -44, sweepDeg = 318, weight = 9): string {
  const start = (startDeg * Math.PI) / 180
  const sweep = (sweepDeg * Math.PI) / 180
  const steps = 160
  const ease = (x: number) => x * x * (3 - 2 * x)
  const outer: string[] = []
  const inner: string[] = []
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const w = 0.5 + weight * ease(Math.min(1, t / 0.16)) * ease(Math.min(1, (1 - t) / 0.32)) * (1 - 0.3 * t)
    const a = start - sweep * t                 // counter-clockwise, like a right-handed brush
    const wobble = 0.6 * Math.sin(t * 9 + 0.4)  // a slightly hand-drawn radius
    const ro = r + wobble + w / 2, ri = r + wobble - w / 2
    outer.push(`${(cx + ro * Math.cos(a)).toFixed(2)} ${(cy + ro * Math.sin(a)).toFixed(2)}`)
    inner.push(`${(cx + ri * Math.cos(a)).toFixed(2)} ${(cy + ri * Math.sin(a)).toFixed(2)}`)
  }
  return `M${outer.join('L')}L${inner.reverse().join('L')}Z`
}

const ENSO_PATH = ensoPath()
// The CA (drawn in a 74 x 66 box) centred inside the ring.
const CA_IN_RING = 'translate(16.5 20) scale(0.9)'

/**
 * Inside archMGMT the corner mark is that app's own logo, cut down to its two capitals (Jacob,
 * 12/4): the A of ARCH and the M of MGMT side by side on the sidebar's colour, as they are in
 * archMGMT's sidebar in the theme it is showing — the A in the sidebar's light lettering, the M
 * heavy and in the theme's colour for MGMT. The A is the outline of "A" in Architects Daughter,
 * in the font's own units (1024 to the em, y upward); the M is set as type in the face archMGMT
 * names. The sizes keep the logo's own proportion (23 to 19). The button round it is a rounded
 * rectangle of the sidebar's colour (index.css).
 */
const ARCH_A = 'M549 366H577Q594 366 609.5 363.0Q625 360 625 341Q632 301 578 302Q563 303 550.5 304.0Q538 305 530.0 304.5Q522 304 523 299Q533 270 544.5 234.0Q556 198 570 162Q606 73 638 34Q621 13 598.5 -1.0Q576 -15 574.5 -15.0Q573 -15 572 -14L431 283L158 216L148 174Q119 59 83 14Q77 4 58 12Q26 24 26 32Q26 34 47.0 90.0Q68 146 89.5 203.5Q111 261 134.5 324.0Q158 387 179.0 444.0Q200 501 217.0 546.5Q234 592 241.0 612.5Q248 633 250.5 648.5Q253 664 258 675Q268 698 308 698Q351 674 374.5 635.5Q398 597 414.5 553.0Q431 509 447.0 464.0Q463 419 490 382Q499 368 517.0 367.0Q535 366 549 366ZM299 582Q291 521 263.0 457.0Q235 393 218.0 357.5Q201 322 189 292Q257 292 356 332Q381 343 404 352Q357 553 299 582Z'

function ArchMark({ size, className }: { size: number; className: string }) {
  return (
    <svg width={Math.round(size * 2.4)} height={Math.round(size * 1.6)} viewBox="0 0 150 100" className={`mark mark-arch ${className}`} aria-hidden="true">
      <path transform="translate(8 80) scale(0.092 -0.092)" d={ARCH_A} fill={EMBED_LOOK.a} />
      <text x="107" y="80" textAnchor="middle" fill={EMBED_LOOK.m} fontWeight="700" fontSize="76"
        fontFamily={`'${EMBED_LOOK.face}', system-ui, -apple-system, 'Segoe UI', sans-serif`}>M</text>
    </svg>
  )
}

/** The mark: the brush-stroke CA inside a dark gray ensō. */
export function Mark({ size = 28, className = '' }: { size?: number; className?: string }) {
  if (EMBED) return <ArchMark size={size} className={className} />
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" className={`mark ${className}`} aria-hidden="true">
      <path d={ENSO_PATH} className="mark-ring" />
      <path transform={CA_IN_RING} d={CA_PATH} fill="currentColor" />
    </svg>
  )
}

export function Logo({ size = 22 }: { size?: number }) {
  return (
    <span className="logo" style={{ fontSize: size }} aria-label="CAzen" role="img">
      <Mark className="logo-mark" />
      <span className="wordmark" aria-hidden="true">zen</span>
    </span>
  )
}
