import { PhotoViewer, InkedThumb, usePhotoPads } from './PhotoViewer'
import { takePhoto } from '../lib/camera'
import { useRef, useState } from 'react'
import { keepPhoto } from '../lib/photos'
import { message } from '../lib/errors'
import type { ProjectStore } from '../lib/files'

/**
 * The photographs on an observation.
 *
 * On a phone the button opens the camera; on a laptop it opens the file picker. Either way
 * what is kept is a resized JPEG, because thirty full-resolution photographs of sealant joints
 * is a morning of uploading for no gain in what anybody can see.
 */
export function Photos({ project, paths, about, editable, onChange, onTrouble, cover, onCover, labels, onLabels, day }: {
  project: ProjectStore
  paths: string[]
  /** What the photographs are of, used to name the files. */
  about: string
  editable: boolean
  onChange: (paths: string[]) => void
  onTrouble: (m: string) => void
  /** The photograph that stands for the set, and the way to choose another. */
  cover?: string | null
  onCover?: (path: string) => void
  /** What each photograph shows, by path, and the way to change it (12/1). */
  labels?: Record<string, string>
  onLabels?: (labels: Record<string, string>) => void
  /** The day a drawing on one of them is dated. */
  day?: string
}) {
  // The same viewer as a field-notes page's documentation photographs (Jacob, 12/1).
  const [viewing, setViewing] = useState<{ path: string; fresh: boolean } | null>(null)
  const pads = usePhotoPads(project.id)
  const label = (p: string) => labels?.[p] ?? ''
  const setLabel = (p: string, text: string) => {
    if (!onLabels) return
    const next = { ...(labels ?? {}) }
    if (text.trim()) next[p] = text.trim(); else delete next[p]
    onLabels(next)
  }
  const input = useRef<HTMLInputElement | null>(null)
  const library = useRef<HTMLInputElement | null>(null)
  const [busy, setBusy] = useState(0)

  async function take(files: FileList | null) {
    if (!files?.length) return
    setBusy(files.length)
    const kept: string[] = []
    for (const file of Array.from(files)) {
      try {
        kept.push(await keepPhoto(project, file, about, paths.length + kept.length + 1))
      } catch (e) { onTrouble(message(e)) }
      setBusy((n) => n - 1)
    }
    if (kept.length) onChange([...paths, ...kept])
    // The photo tools open as soon as a photograph is taken or brought in (Jacob, 12/1), on the
    // first of them, asking what it shows; ‹ › go through the rest.
    if (kept.length && onLabels) setViewing({ path: kept[0], fresh: true })
    if (input.current) input.current.value = ''
    if (library.current) library.current.value = ''
  }

  return (
    <div className="photos">
      <div className="photo-strip">
        {paths.map((p) => (
          <div key={p} className="photo" title={label(p) || undefined}>
            <button type="button" className="photo-open" onClick={() => setViewing({ path: p, fresh: false })} aria-label={label(p) || 'Open this photo'}>
              <InkedThumb project={project} path={p} pads={pads} />
            </button>
            {label(p) && <span className="photo-label">{label(p)}</span>}
            {editable && <button type="button" className="photo-drop" onClick={() => onChange(paths.filter((x) => x !== p))} aria-label="Remove this photo">×</button>}
            {onCover && (
              <button type="button" className={`photo-cover${cover === p ? ' on' : ''}`} onClick={() => onCover(p)}
                aria-pressed={cover === p}>{cover === p ? 'Cover' : 'Make cover'}</button>
            )}
          </div>
        ))}
        {busy > 0 && <div className="photo photo-waiting"><span className="muted small">{busy}…</span></div>}
        {editable && (
          <button type="button" className="photo photo-add" onClick={() => takePhoto(input.current, (f) => void take(f))}>
            <span aria-hidden="true">+</span>
            <span className="small">Camera</span>
          </button>
        )}
        {/* A phone's camera button opens the camera and nothing else, so photographs already
            taken — with the phone's own camera, on the walk — need their own way in. */}
        {editable && (
          <button type="button" className="photo photo-add" onClick={() => library.current?.click()}>
            <span aria-hidden="true">▦</span>
            <span className="small">Library</span>
          </button>
        )}
      </div>
      {viewing && paths.includes(viewing.path) && (
        <PhotoViewer project={project} paths={paths} path={viewing.path} fresh={viewing.fresh} day={day ?? new Date().toISOString().slice(0, 10)}
          label={label} onLabel={onLabels ? setLabel : () => {}} onGo={(p) => setViewing({ path: p, fresh: false })} onClose={() => setViewing(null)}
          onRemove={editable ? (p) => { onChange(paths.filter((x) => x !== p)); if (labels?.[p] && onLabels) { const n = { ...labels }; delete n[p]; onLabels(n) } } : undefined} />
      )}
      <input ref={input} type="file" accept="image/*" capture="environment" hidden
        onChange={(e) => void take(e.target.files)} />
      <input ref={library} type="file" accept="image/*" multiple hidden
        onChange={(e) => void take(e.target.files)} />
    </div>
  )
}
