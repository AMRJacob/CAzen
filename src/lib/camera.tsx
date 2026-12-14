import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { turnFromTilt, turnNeeded, zoomStops } from './cameraTurn'

/**
 * Taking a photograph with the rear camera (Jacob, 12/3: on an Android phone the photo tool
 * opened the selfie camera).
 *
 * Every camera button asks for the rear camera with `<input capture="environment">`. iOS honours
 * that, but its camera then asks Retake / Use Photo after every shot. On Android, Chrome hands the request to the phone's own camera app, and Android's camera
 * intent has no standard way to say which lens — so the camera app opens on whichever it chooses,
 * often the one used last. On a phone or tablet, then, CAzen opens its own camera screen and asks the
 * browser for the rear lens directly (`getUserMedia`, facingMode environment). Everywhere else the
 * input is clicked as before.
 *
 * The photograph comes back to the same handler the input would have called, as a FileList, so
 * nothing after the shutter changes. If the camera can't be had (permission refused, no rear
 * camera), the screen says so and offers the phone's camera app instead.
 */

const android = () => typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent)
// An iPhone or iPad (iPadOS reports itself as a Mac, with a touch screen).
const apple = () => typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1))
/**
 * Android (12/3: the selfie lens) and iPhone / iPad (12/3: the camera's own Retake / Use Photo step
 * slows a punch walk; one press of CAzen's shutter and the photo is kept, with Retake in the photo
 * window instead). A computer keeps the file chooser.
 */
export const wantsInAppCamera = () =>
  (android() || apple()) && typeof window !== 'undefined' && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia

/** Open the rear camera: CAzen's own screen on Android, the input (the phone's camera) elsewhere. */
export function takePhoto(input: HTMLInputElement | null, onFiles: (files: FileList) => void) {
  if (!wantsInAppCamera()) { input?.click(); return }
  // iOS asks once before a page may read how the phone is held, and only from a tap: this is the tap.
  askForTilt()
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  const close = () => { root.unmount(); host.remove() }
  root.render(
    <CameraScreen
      onShot={(f) => { close(); onFiles(f) }}
      onClose={close}
      onFallback={() => { close(); input?.click() }} />,
  )
}

async function rearStream(): Promise<MediaStream> {
  const size = { width: { ideal: 4096 }, height: { ideal: 3072 } }
  try {
    return await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { exact: 'environment' }, ...size } })
  } catch (e) {
    // A browser that can't satisfy "exact" (or a phone that names its lenses oddly): ask for it
    // as a preference, then look through the cameras for one that says it faces the back.
    if ((e as Error)?.name === 'NotAllowedError') throw e
    const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', ...size } })
    const track = s.getVideoTracks()[0]
    if (track?.getSettings().facingMode === 'user') {
      const cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput')
      const back = cams.find((d) => /back|rear|environment/i.test(d.label))
      if (back) {
        s.getTracks().forEach((t) => t.stop())
        return navigator.mediaDevices.getUserMedia({ audio: false, video: { deviceId: { exact: back.deviceId }, ...size } })
      }
    }
    return s
  }
}

/** Leave to read the phone's tilt (iOS asks; elsewhere it is simply there). */
function askForTilt() {
  const ask = (window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined)?.requestPermission
  if (typeof ask === 'function') void ask.call(window.DeviceOrientationEvent).catch(() => {})
}

/** The page's own turn, in degrees clockwise. */
const screenAngle = () => screen.orientation?.angle ?? ((((window as unknown as { orientation?: number }).orientation ?? 0) + 360) % 360)

/** Zoom by the lens where the camera offers it (iPhone: 0.5× is the ultra-wide), else by cropping. */
interface Zoom { lens: boolean; min: number; max: number }
const DIGITAL: Zoom = { lens: false, min: 1, max: 5 }

function CameraScreen({ onShot, onClose, onFallback }: { onShot: (f: FileList) => void; onClose: () => void; onFallback: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  const [trouble, setTrouble] = useState<string | null>(null)
  const [flash, setFlash] = useState(false)
  // Pinching and the lens buttons (Jacob, 12/14: no pinch to zoom, and no wide-angle lens).
  const [range, setRange] = useState<Zoom>(DIGITAL)
  const [zoom, setZoomNow] = useState(1)
  const zoomRef = useRef(1)
  const applying = useRef<{ busy: boolean; next: number | null }>({ busy: false, next: null })
  // How the phone is held, kept as it changes, read at the shutter (12/14: not turned every time).
  const held = useRef<0 | 90 | 180 | 270>(0)

  useEffect(() => {
    let live = true
    rearStream().then((s) => {
      if (!live) { s.getTracks().forEach((t) => t.stop()); return }
      stream.current = s
      const track = s.getVideoTracks()[0]
      const caps = (track?.getCapabilities?.() ?? {}) as { zoom?: { min: number; max: number } }
      if (caps.zoom && caps.zoom.max > caps.zoom.min) {
        setRange({ lens: true, min: caps.zoom.min, max: Math.min(caps.zoom.max, 10) })
        const now = (track.getSettings() as { zoom?: number }).zoom ?? 1
        zoomRef.current = now; setZoomNow(now)
      }
      const v = video.current
      if (v) { v.srcObject = s; void v.play().catch(() => {}) }
    }).catch((e) => {
      if (!live) return
      const name = (e as Error)?.name
      setTrouble(name === 'NotAllowedError'
        ? 'CAzen isn’t allowed to use the camera. It can be allowed in the browser’s site settings, or the phone’s camera app used instead.'
        : 'The rear camera couldn’t be opened here.')
    })
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', key)
    const tilt = (e: DeviceOrientationEvent) => {
      if (e.beta == null || e.gamma == null) return
      const t = turnFromTilt(e.beta, e.gamma)
      if (t != null) held.current = t
    }
    window.addEventListener('deviceorientation', tilt)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      live = false
      stream.current?.getTracks().forEach((t) => t.stop())
      window.removeEventListener('keydown', key)
      window.removeEventListener('deviceorientation', tilt)
      document.body.style.overflow = prev
    }
  }, [onClose])

  // The lens is asked for one zoom at a time; pinching faster than it answers keeps only the latest.
  function setZoom(z: number) {
    const v = Math.min(range.max, Math.max(range.min, z))
    zoomRef.current = v; setZoomNow(v)
    if (!range.lens) return
    const a = applying.current
    a.next = v
    if (a.busy) return
    const track = stream.current?.getVideoTracks()[0]
    if (!track) return
    const run = () => {
      const want = a.next; a.next = null
      if (want == null) { a.busy = false; return }
      a.busy = true
      track.applyConstraints({ advanced: [{ zoom: want } as MediaTrackConstraintSet] })
        .catch(() => track.applyConstraints({ zoom: want } as MediaTrackConstraints).catch(() => {}))
        .finally(run)
    }
    run()
  }

  // Two fingers apart and together, anywhere on the picture.
  const touches = useRef(new Map<number, { x: number; y: number }>())
  const pinch = useRef<{ gap: number; from: number } | null>(null)
  const gapOf = () => { const [a, b] = [...touches.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
  const down = (e: React.PointerEvent) => {
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (touches.current.size === 2) pinch.current = { gap: gapOf(), from: zoomRef.current }
  }
  const move = (e: React.PointerEvent) => {
    if (!touches.current.has(e.pointerId)) return
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pinch.current && touches.current.size === 2) setZoom(pinch.current.from * gapOf() / Math.max(1, pinch.current.gap))
  }
  const up = (e: React.PointerEvent) => { touches.current.delete(e.pointerId); if (touches.current.size < 2) pinch.current = null }

  const shoot = () => {
    const v = video.current
    if (!v || !v.videoWidth) return
    // Zoomed by cropping: the middle of the picture, as the screen shows it.
    const crop = range.lens ? 1 : zoomRef.current
    const sw = Math.round(v.videoWidth / crop), sh = Math.round(v.videoHeight / crop)
    const sx = Math.round((v.videoWidth - sw) / 2), sy = Math.round((v.videoHeight - sh) / 2)
    // Turned upright by how the phone was held, less what the page had turned already.
    const turn = turnNeeded(held.current, screenAngle())
    const c = document.createElement('canvas')
    const side = turn === 90 || turn === 270
    c.width = side ? sh : sw; c.height = side ? sw : sh
    const g = c.getContext('2d')!
    g.translate(c.width / 2, c.height / 2)
    g.rotate((turn * Math.PI) / 180)
    g.drawImage(v, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh)
    setFlash(true)
    c.toBlob((b) => {
      if (!b) { setTrouble('The photograph couldn’t be kept.'); return }
      const d = new Date()
      const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(2, '0')}`
      const dt = new DataTransfer()
      dt.items.add(new File([b], `Photo ${stamp}.jpg`, { type: 'image/jpeg', lastModified: d.getTime() }))
      onShot(dt.files)
    }, 'image/jpeg', 0.92)
  }

  const stops = range.lens ? zoomStops(range.min, range.max) : [1, 2, 3]
  const shown = (z: number) => (z < 1 ? `.${Math.round(z * 10)}` : `${Math.round(z * 10) / 10}`)

  return (
    <div className="cam" role="dialog" aria-label="Camera">
      <div className="cam-view" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <video ref={video} className="cam-video" playsInline muted autoPlay onPlaying={() => setReady(true)}
          style={range.lens || zoom === 1 ? undefined : { transform: `scale(${zoom})` }} />
      </div>
      {ready && !trouble && (
        <div className="cam-zoom" role="group" aria-label="Zoom">
          {stops.map((z) => {
            // The button for the lens in use carries the zoom as it stands (".7×", "1.4×").
            const near = z === [...stops].reverse().find((t) => t <= zoom + 0.01)
            return (
              <button key={z} type="button" className={near ? 'on' : ''} aria-pressed={near} onClick={() => setZoom(z)}>
                {near ? `${shown(zoom)}×` : shown(z)}
              </button>
            )
          })}
        </div>
      )}
      {flash && <div className="cam-flash" aria-hidden="true" />}
      {trouble && (
        <div className="cam-trouble">
          <p>{trouble}</p>
          <button className="primary" onClick={onFallback}>Use the phone’s camera app</button>
        </div>
      )}
      <div className="cam-bar">
        <button className="cam-close" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" /><path d="M9 9l6 6M15 9l-6 6" />
          </svg>
          <span>Close</span>
        </button>
        <button className="cam-shutter" onClick={shoot} disabled={!ready || !!trouble} aria-label="Take the photograph" />
        <span className="cam-spacer" />
      </div>
    </div>
  )
}
