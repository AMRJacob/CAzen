import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

/**
 * Actions a screen puts on the phone's circle menu while it is showing (Jacob, 12/1: Save and
 * Cancel for a punch item, where the thumb already is). The last screen to ask is shown; when it
 * goes, the one under it (a form under the photo viewer) has its actions back.
 */
export interface PhoneAction { label: string; icon: 'save' | 'cancel' | 'delete' | 'draw' | 'cover'; act: () => void; disabled?: boolean; primary?: boolean }

let current: PhoneAction[] | null = null
const stack: PhoneAction[][] = []
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())

export function usePhoneActionsShown(): PhoneAction[] | null {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => current, () => null)
}

/** Put these on the circle menu while the calling screen is mounted. Handlers are read when tapped, so they may change freely. */
export function usePhoneActions(actions: PhoneAction[] | null) {
  const latest = useRef(actions)
  latest.current = actions
  const shape = actions ? actions.map((a) => `${a.label}|${a.icon}|${a.disabled ? 1 : 0}|${a.primary ? 1 : 0}`).join(',') : ''
  useEffect(() => {
    if (!latest.current) return
    const mine = latest.current.map((a, k) => ({ ...a, act: () => latest.current?.[k]?.act() }))
    stack.push(mine); current = mine; tell()
    return () => {
      const at = stack.indexOf(mine)
      if (at >= 0) stack.splice(at, 1)
      current = stack[stack.length - 1] ?? null; tell()
    }
  }, [shape])
}

/** Something being typed in, so the on-screen keyboard is up (or about to be). */
const typing = () => {
  const el = document.activeElement as HTMLElement | null
  if (!el || el === document.body) return false
  if (el.isContentEditable) return true
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true
  return el.tagName === 'INPUT' && !/^(button|checkbox|radio|range|color|file|submit|reset|image)$/i.test((el as HTMLInputElement).type)
}

/**
 * How far to rise, from what the screen reports. Only the keyboard is a reason: a page that is
 * zoomed, or a screen that has just changed size (unfolding the iPhone Duo, Jacob 12/3: the circle
 * jumped about near the top of the screen while scrolling and could not be used), also makes the
 * visible part smaller than the layout, and scrolling then moved the circle up and down with it.
 */
export function liftFor(s: { innerHeight: number; height: number; offsetTop: number; scale: number; typing: boolean }): number {
  if (!s.typing || s.scale > 1.01) return 0
  const lift = Math.round(s.innerHeight - (s.height + s.offsetTop))
  // A keyboard is never most of the screen; anything bigger is a stale measurement.
  return lift > 0 && lift < s.innerHeight * 0.6 ? lift : 0
}

/**
 * How far a bottom-corner menu must rise to stay above the on-screen keyboard. On an iPhone the
 * keyboard shrinks what is visible without moving "fixed" things (Jacob, 12/1: the circle menu
 * went off screen on a punch item's page).
 */
export function useVisibleLift(): number {
  const [lift, setLift] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    let frame = 0
    const fit = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setLift(liftFor({
        innerHeight: window.innerHeight, height: vv.height, offsetTop: vv.offsetTop, scale: vv.scale, typing: typing(),
      })))
    }
    fit()
    vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit)
    window.addEventListener('resize', fit); window.addEventListener('orientationchange', fit)
    document.addEventListener('focusin', fit); document.addEventListener('focusout', fit)
    return () => {
      cancelAnimationFrame(frame)
      vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit)
      window.removeEventListener('resize', fit); window.removeEventListener('orientationchange', fit)
      document.removeEventListener('focusin', fit); document.removeEventListener('focusout', fit)
    }
  }, [])
  return lift
}
