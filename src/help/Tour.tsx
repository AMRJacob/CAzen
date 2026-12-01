import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation, useNavigate } from 'react-router-dom'
import { TOPICS } from './topics'
import type { HelpAct, HelpStep, HelpTopic } from './types'
import './help.css'

/**
 * "Show me": a topic's steps run over the real screen. The page is dimmed except for the thing a
 * step is about, with a card beside it saying what to do; Next, Back, the arrow keys and Escape
 * move through it. Nothing is clicked for the person except what opens a view (a sheet, a menu) —
 * nothing is saved.
 *
 * The build runs the same tours over a made-up project to take the manual's pictures
 * (checks/help_shots.py). It drives them through `window.__cazenHelp`, with the card left out and
 * an arrow in its place, since the manual prints the step's words beside the picture.
 */

interface Running { topic: HelpTopic; i: number; shot: boolean }
interface Found { rect: DOMRect | null; looked: boolean }

const TourCtx = createContext<{ start: (id: string) => void }>({ start: () => {} })
export const useTour = () => useContext(TourCtx)

const visible = (el: Element) => {
  const r = el.getBoundingClientRect()
  if (r.width < 2 || r.height < 2) return false
  const s = getComputedStyle(el)
  return s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05
}
/** The first visible element a selector matches; null for a selector the browser can't read. */
function findVisible(selector: string): HTMLElement | null {
  try {
    for (const el of document.querySelectorAll<HTMLElement>(selector)) if (visible(el)) return el
  } catch { /* a bad selector is a missing target */ }
  return null
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
async function waitFor(selector: string, ms: number) {
  const until = Date.now() + ms
  for (;;) {
    const el = findVisible(selector)
    if (el || Date.now() > until) return el
    await sleep(100)
  }
}
async function act(a: HelpAct, shot: boolean) {
  if ('wait' in a) return sleep(a.wait)
  if ('file' in a) {
    if (!shot) return
    const input = document.querySelector<HTMLInputElement>(a.file)
    if (!input) return
    const blob = await (await fetch(a.url)).blob()
    const box = new DataTransfer()
    box.items.add(new File([blob], a.url.split('/').pop() ?? 'file.pdf', { type: blob.type || 'application/pdf' }))
    input.files = box.files
    input.dispatchEvent(new Event('change', { bubbles: true }))
    return sleep(600)
  }
  if ('key' in a) {
    const target = document.activeElement ?? document.body
    target.dispatchEvent(new KeyboardEvent('keydown', { key: a.key, bubbles: true }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: a.key, bubbles: true }))
    return sleep(250)
  }
  const el = await waitFor(a.click, 4000)
  if (el) { el.click(); await sleep(450) }
}
const here = (path: string, loc: { pathname: string; search: string }) => {
  const [p, q] = path.split('?')
  return loc.pathname === p && (!q || loc.search.includes(q))
}

export function TourHost({ children }: { children: React.ReactNode }) {
  const [run, setRun] = useState<Running | null>(null)
  const [found, setFound] = useState<Found>({ rect: null, looked: false })
  const navigate = useNavigate()
  const loc = useLocation()
  const locRef = useRef(loc)
  useEffect(() => { locRef.current = loc }, [loc])
  const target = useRef<HTMLElement | null>(null)
  // Each step gets a number; a step still looking when the next one starts gives up quietly.
  const seq = useRef(0)
  const settled = useRef<((ok: boolean) => void) | null>(null)

  const show = useCallback(async (step: HelpStep, shot: boolean) => {
    const mine = ++seq.current
    target.current = null
    setFound({ rect: null, looked: false })
    if (step.route && !here(step.route, locRef.current)) { navigate(step.route); await sleep(700) }
    for (const a of step.setup ?? []) { if (seq.current !== mine) return; await act(a, shot) }
    const el = step.target ? await waitFor(step.target, shot ? 30000 : 5000) : null
    if (seq.current !== mine) return
    if (el) {
      const r = el.getBoundingClientRect()
      if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth) {
        el.scrollIntoView({ block: 'center', inline: 'nearest' })
        await sleep(350)
      }
    }
    target.current = el
    setFound({ rect: el?.getBoundingClientRect() ?? null, looked: true })
    await sleep(250)
    settled.current?.(!!el || !step.target); settled.current = null
  }, [navigate])

  // Kept on its target while the page moves under it.
  useEffect(() => {
    if (!run) return
    const again = () => { if (target.current) setFound({ rect: target.current.getBoundingClientRect(), looked: true }) }
    addEventListener('resize', again); addEventListener('scroll', again, true)
    const t = setInterval(again, 400)
    return () => { removeEventListener('resize', again); removeEventListener('scroll', again, true); clearInterval(t) }
  }, [run])

  useEffect(() => { if (run) void show(run.topic.steps[run.i], run.shot) }, [run, show])

  const start = useCallback((id: string) => {
    const topic = TOPICS.find((t) => t.id === id)
    if (topic) setRun({ topic, i: 0, shot: false })
  }, [])
  const close = useCallback(() => { seq.current++; target.current = null; setRun(null) }, [])
  const go = useCallback((d: number) => setRun((r) => {
    if (!r) return r
    const i = r.i + d
    return i < 0 || i >= r.topic.steps.length ? (d > 0 ? null : r) : { ...r, i }
  }), [])

  useEffect(() => {
    if (!run || run.shot) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close() }
      else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); go(1) }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); go(-1) }
    }
    addEventListener('keydown', key, true)
    return () => removeEventListener('keydown', key, true)
  }, [run, close, go])

  // For the build's pictures. Harmless in use: it only runs tours, which only open views.
  useEffect(() => {
    const w = window as unknown as { __cazenHelp?: unknown }
    w.__cazenHelp = {
      topics: TOPICS,
      /** Shows step i of a topic (from the start when i is 0) and resolves once it is on screen;
       *  false when its target was not found. */
      step: (id: string, i: number) => new Promise<boolean>((resolve) => {
        const topic = TOPICS.find((t) => t.id === id)
        if (!topic || !topic.steps[i]) return resolve(false)
        settled.current = resolve
        setRun({ topic, i, shot: true })
      }),
      end: () => close(),
    }
  }, [close])

  return (
    <TourCtx.Provider value={{ start }}>
      {children}
      {run && createPortal(<Overlay run={run} found={found} go={go} close={close} />, document.body)}
    </TourCtx.Provider>
  )
}

const PAD = 6
const CARD_W = 340

function Overlay({ run, found, go, close }: { run: Running; found: Found; go: (d: number) => void; close: () => void }) {
  const step = run.topic.steps[run.i]
  const last = run.i === run.topic.steps.length - 1
  const r = found.rect
  const hole = r && { left: r.left - PAD, top: r.top - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 }
  const phone = innerWidth < 620

  // The card goes beside the target, on whichever side has room; centred when there is none.
  let card: React.CSSProperties = { left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }
  let from: { x: number; y: number } | null = null
  if (hole && !phone) {
    const below = innerHeight - (hole.top + hole.height), above = hole.top
    const right = innerWidth - (hole.left + hole.width), left = hole.left
    const cx = Math.min(Math.max(hole.left + hole.width / 2 - CARD_W / 2, 12), innerWidth - CARD_W - 12)
    const cy = Math.min(Math.max(hole.top + hole.height / 2 - 90, 12), innerHeight - 220)
    if (below > 230) { card = { left: cx, top: hole.top + hole.height + 28 }; from = { x: cx + CARD_W / 2, y: hole.top + hole.height + 28 } }
    else if (above > 230) { card = { left: cx, bottom: innerHeight - hole.top + 28 }; from = { x: cx + CARD_W / 2, y: hole.top - 28 } }
    else if (right > CARD_W + 50) { card = { left: hole.left + hole.width + 36, top: cy }; from = { x: hole.left + hole.width + 36, y: cy + 40 } }
    else if (left > CARD_W + 50) { card = { left: hole.left - CARD_W - 36, top: cy }; from = { x: hole.left - 36, y: cy + 40 } }
  }
  // In a picture there is no card: the arrow comes in from whichever side has room for it.
  if (run.shot && hole) {
    const cx = hole.left + hole.width / 2, cy = hole.top + hole.height / 2
    const right = hole.left + hole.width, bottom = hole.top + hole.height
    const sides = [
      { x: right + 95, y: cy + 55 }, { x: hole.left - 95, y: cy + 55 },
      { x: Math.min(cx + 90, right - 20), y: bottom + 75 }, { x: Math.min(cx + 90, right - 20), y: hole.top - 75 },
    ]
    const room = (q: { x: number; y: number }) => q.x > 30 && q.x < innerWidth - 30 && q.y > 30 && q.y < innerHeight - 30
    from = (hole.width > 320 ? [sides[2], sides[3], sides[0], sides[1]] : sides).find(room) ?? null
  }
  const to = hole && from && edgePoint(hole, from)

  return (
    <div className={`tour${run.shot ? ' tour-shot' : ''}`} role="dialog" aria-label={`How to: ${run.topic.title}`}
      onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
      {hole ? <div className="tour-hole" style={hole} /> : <div className="tour-dim" />}
      {from && to && (
        <svg className="tour-arrow" width="100%" height="100%" aria-hidden="true">
          <defs><marker id="tour-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" /></marker></defs>
          <path d={curve(from, to)} markerEnd="url(#tour-head)" />
          {run.shot && <g><circle cx={from.x} cy={from.y} r="15" /><text x={from.x} y={from.y + 5}>{run.i + 1}</text></g>}
        </svg>
      )}
      {!run.shot && (
        <div className={`tour-card${phone ? ' tour-card-phone' : ''}`} style={phone ? undefined : card}>
          <div className="tour-head">
            <span>{run.topic.title}</span>
            <button className="tour-x" onClick={close} aria-label="Close">×</button>
          </div>
          <div className="tour-count">Step {run.i + 1} of {run.topic.steps.length}</div>
          <p>{step.text}</p>
          {found.looked && step.target && !r && (
            <p className="tour-missing">{step.missing ?? 'This isn’t on the screen for this project yet.'}</p>
          )}
          {!found.looked && step.target && <p className="tour-missing">Finding it…</p>}
          <div className="tour-buttons">
            <button className="link" onClick={() => go(-1)} disabled={run.i === 0}>Back</button>
            <button className="primary" onClick={() => go(1)}>{last ? 'Done' : 'Next'}</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Where a line from `p` towards the middle of box `b` meets its edge, a little outside it. */
function edgePoint(b: { left: number; top: number; width: number; height: number }, p: { x: number; y: number }) {
  const cx = b.left + b.width / 2, cy = b.top + b.height / 2
  const dx = p.x - cx, dy = p.y - cy
  const sx = dx ? (b.width / 2 + 6) / Math.abs(dx) : Infinity
  const sy = dy ? (b.height / 2 + 6) / Math.abs(dy) : Infinity
  const s = Math.min(sx, sy, 1)
  return { x: cx + dx * s, y: cy + dy * s }
}
const curve = (a: { x: number; y: number }, b: { x: number; y: number }) => {
  const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.18, my = (a.y + b.y) / 2 - (b.x - a.x) * 0.18
  return `M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}`
}
