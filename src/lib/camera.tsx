import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'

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

function CameraScreen({ onShot, onClose, onFallback }: { onShot: (f: FileList) => void; onClose: () => void; onFallback: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [ready, setReady] = useState(false)
  const [trouble, setTrouble] = useState<string | null>(null)
  const [flash, setFlash] = useState(false)

  useEffect(() => {
    let live = true
    rearStream().then((s) => {
      if (!live) { s.getTracks().forEach((t) => t.stop()); return }
      stream.current = s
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
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      live = false
      stream.current?.getTracks().forEach((t) => t.stop())
      window.removeEventListener('keydown', key)
      document.body.style.overflow = prev
    }
  }, [onClose])

  const shoot = () => {
    const v = video.current
    if (!v || !v.videoWidth) return
    const c = document.createElement('canvas')
    c.width = v.videoWidth; c.height = v.videoHeight
    c.getContext('2d')!.drawImage(v, 0, 0)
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

  return (
    <div className="cam" role="dialog" aria-label="Camera">
      <video ref={video} className="cam-video" playsInline muted autoPlay onPlaying={() => setReady(true)} />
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
