import { personal } from './personal'

/**
 * Whether the photo window (caption and sketch) opens by itself after a photograph is taken.
 * It does, unless the person has turned on Photo caption bypass (Settings → Personal preferences,
 * 12/3) for punch lists, or for field notes and observations — separately, both off by default.
 */
export type PhotoPlace = 'punch' | 'field'
export const photoOpens = (p: PhotoPlace) => { const me = personal(); return !(p === 'punch' ? me.photoBypassPunch : me.photoBypassField) }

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
