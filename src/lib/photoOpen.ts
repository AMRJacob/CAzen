import { readPref, usePref } from './prefs'

/**
 * Whether the photo window (caption and sketch) opens by itself after a photograph is taken
 * (Jacob, 12/3: it slows a punch walk; let each person turn it off, for punch lists and field
 * notes separately). Kept on this device. On by default, as it was.
 */
export type PhotoPlace = 'punch' | 'field'
const KEY = (p: PhotoPlace) => `cazen.pref.photoOpens.${p}`
export const photoOpens = (p: PhotoPlace) => readPref<boolean>(KEY(p), true)
export const usePhotoOpens = (p: PhotoPlace) => usePref<boolean>(KEY(p), true)

/**
 * Whether the person has moved on since a photo came back from the camera: typed, tapped or
 * moved into a box (12/3: the window opened late, over the punch item title being typed). Start
 * it when the photo arrives; ask it when the photo is kept; then stop it.
 */
export function watchMovedOn(): { moved: () => boolean; stop: () => void } {
  let moved = false
  // Focus counts only into a box to type in: returning from the phone's camera can put focus back
  // on the button that opened it, which is not moving on.
  const on = (e: Event) => {
    if (e.type === 'focusin' && !(e.target as HTMLElement | null)?.matches?.('input:not([type=file]), textarea, [contenteditable]')) return
    moved = true
  }
  const kinds = ['keydown', 'pointerdown', 'focusin'] as const
  kinds.forEach((k) => window.addEventListener(k, on, true))
  return { moved: () => moved, stop: () => kinds.forEach((k) => window.removeEventListener(k, on, true)) }
}
