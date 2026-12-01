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

/**
 * How far a bottom-corner menu must rise to stay in the part of the screen that can be seen. On
 * an iPhone the keyboard shrinks what is visible without moving "fixed" things (Jacob, 12/1: the
 * circle menu went off screen on a punch item's page).
 */
export function useVisibleLift(): number {
  const [lift, setLift] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!vv) return
    const fit = () => setLift(Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop))))
    fit()
    vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit)
    return () => { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit) }
  }, [])
  return lift
}
