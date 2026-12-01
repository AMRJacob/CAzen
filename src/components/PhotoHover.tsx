import { useEffect, useState } from 'react'
import { photoInfo, type PhotoInfo } from '../lib/photoInfo'

/**
 * When a photograph was taken and who took it, wherever one is shown (Jacob, 12/1). Any image
 * marked `data-photo={path}` gets it: on hover at a desk, under the picture when it is opened full
 * size (a phone has no hover).
 */
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : null)

export function describe(i: PhotoInfo): string {
  const at = when(i.takenAt ?? i.keptAt)
  const said = i.takenAt ? `Taken ${at}` : at ? `Added ${at}` : 'When it was taken is not known'
  return `${said} · ${i.byName ? `by ${i.byName}` : 'taken by — not recorded'}`
}

/** One hover card for the whole app, following whatever photo the pointer is on. */
export function PhotoHover() {
  const [shown, setShown] = useState<{ x: number; y: number; text: string } | null>(null)
  useEffect(() => {
    let on: Element | null = null, timer = 0
    const over = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return
      const el = (e.target as Element | null)?.closest?.('[data-photo]') ?? null
      if (el === on) return
      on = el; window.clearTimeout(timer); setShown(null)
      if (!el) return
      const path = el.getAttribute('data-photo')
      if (!path) return
      // A moment's pause, so passing over a strip of photos doesn't flicker cards.
      timer = window.setTimeout(() => {
        photoInfo(path).then((i) => {
          if (on !== el) return
          const r = el.getBoundingClientRect()
          setShown({ x: Math.min(r.left, window.innerWidth - 300), y: r.bottom + 6 > window.innerHeight - 40 ? r.top - 34 : r.bottom + 6, text: describe(i) })
        }).catch(() => {})
      }, 350)
    }
    const away = () => { on = null; window.clearTimeout(timer); setShown(null) }
    document.addEventListener('pointerover', over)
    window.addEventListener('scroll', away, true)
    document.addEventListener('pointerdown', away)
    return () => { document.removeEventListener('pointerover', over); window.removeEventListener('scroll', away, true); document.removeEventListener('pointerdown', away) }
  }, [])
  return shown ? <div className="photo-hover" role="tooltip" style={{ left: Math.max(8, shown.x), top: shown.y }}>{shown.text}</div> : null
}

/** The same, written under a photo opened full size. */
export function PhotoCaption({ path }: { path: string }) {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => { let gone = false; photoInfo(path).then((i) => { if (!gone) setText(describe(i)) }).catch(() => {}); return () => { gone = true } }, [path])
  return text ? <div className="photo-caption">{text}</div> : null
}

/** The same, as a line of small print beside a photo (the notebook's photo viewer). */
export function PhotoWhen({ path }: { path: string }) {
  const [text, setText] = useState<string | null>(null)
  useEffect(() => { let gone = false; setText(null); photoInfo(path).then((i) => { if (!gone) setText(describe(i)) }).catch(() => {}); return () => { gone = true } }, [path])
  return text ? <span className="photo-when">{text}</span> : null
}
