import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Mark } from './Logo'
import { useScreen } from './PageGrid'

/**
 * The markup tools: one module for every place something is drawn on (Jacob, 12/17) — drawings,
 * the project manual, sketch pads and photographs. What the tools are, what they look like, their
 * colours and weights, undo and redo and Done are all here, so a change made here is made
 * everywhere.
 *
 * On a phone it is the circle menu: the CA mark at the bottom left that opens into a bar, with
 * colour and weight behind the ink dot. On a computer or a tablet it is the floating palette:
 * picked up by its grip and put down anywhere, tools in two columns, colours and weights in view.
 * (Jacob's choice, 12/17: circle menu on phones, palette on computers.)
 *
 * Each place says which tools it has (a sketch pad has a pencil; a drawing has boxes, clouds and
 * measuring) and does the drawing itself; the menu only says what is chosen.
 */

export type ToolId =
  | 'select' | 'pen' | 'pencil' | 'highlight' | 'line' | 'arrow' | 'rect' | 'cloud' | 'text'
  | 'dimension' | 'area' | 'erase'

export type Weight = 'fine' | 'medium' | 'broad'
export const WEIGHTS: Weight[] = ['fine', 'medium', 'broad']
const WEIGHT_NAME: Record<Weight, string> = { fine: 'Fine line', medium: 'Medium line', broad: 'Broad line' }
/** How thick each weight looks on its button — the same picture everywhere, whatever it draws at. */
const PREVIEW: Record<Weight, number> = { fine: 1.5, medium: 3, broad: 9 }
const PREVIEW_HL: Record<Weight, number> = { fine: 5, medium: 8, broad: 12 }

const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
)

export const TOOL_INFO: Record<ToolId, { name: string; key: string; icon: ReactNode }> = {
  select: { name: 'Select', key: 'S', icon: svg(<path d="M5 3.5 18.5 12l-6 1.4-2.3 5.9L5 3.5Z" />) },
  pen: { name: 'Pen', key: 'P', icon: svg(<><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1Z" /><path d="M14.5 6.5l3 3" /></>) },
  pencil: { name: 'Pencil', key: 'I', icon: svg(<><path d="M3 21l1.2-4.6L15 5.6l3.4 3.4L7.6 19.8 3 21Z" /><path d="M13 7.6l3.4 3.4" /><path d="M4.2 16.4l3.4 3.4" /></>) },
  highlight: { name: 'Highlighter', key: 'H', icon: svg(<><path d="M5 18h5l8.5-8.5a2 2 0 0 0-3-3L7 15v3Z" /><path d="M4 21h9" /></>) },
  line: { name: 'Line', key: 'L', icon: svg(<path d="M4 20 20 4" />) },
  arrow: { name: 'Arrow', key: 'A', icon: svg(<><path d="M5 19 18 6" /><path d="M10 6h8v8" /></>) },
  rect: { name: 'Box', key: 'B', icon: svg(<rect x="3.5" y="5.5" width="17" height="13" rx="1.5" />) },
  cloud: { name: 'Cloud', key: 'C', icon: svg(<path d="M7 18h10a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.6-1.2A3.9 3.9 0 0 0 7 18Z" />) },
  text: { name: 'Text', key: 'T', icon: svg(<><path d="M5 6V4h14v2" /><path d="M12 4v16" /><path d="M9 20h6" /></>) },
  dimension: { name: 'Measure', key: 'M', icon: svg(<><rect x="2.5" y="8.5" width="19" height="7" rx="1" /><path d="M7 8.5v3M12 8.5v4M17 8.5v3" /></>) },
  area: { name: 'Area', key: 'R', icon: svg(<><path d="M4 7.5 10 3.5l10 4.5-3 9-9 3-4-12.5Z" /></>) },
  erase: { name: 'Erase', key: 'E', icon: svg(<><path d="M8 20h11" /><path d="M15.5 4.5 20 9l-9 9H6.5L3.5 15l12-10.5Z" /><path d="M9 9l6 6" /></>) },
}
/** The letter that picks each tool, for a place's own key handler. */
export const toolForKey = (k: string, tools: ToolId[]): ToolId | null =>
  tools.find((t) => TOOL_INFO[t].key.toLowerCase() === k.toLowerCase()) ?? null

export const ICON = {
  undo: svg(<><path d="M4 9h11a5 5 0 0 1 0 10h-5" /><path d="M7.5 5.5 4 9l3.5 3.5" /></>),
  redo: svg(<><path d="M20 9H9a5 5 0 0 0 0 10h5" /><path d="M16.5 5.5 20 9l-3.5 3.5" /></>),
  more: svg(<><circle cx="5.5" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18.5" cy="12" r="1.3" /></>),
  done: svg(<path d="M5 12.5l4.5 4.5L19 7.5" />),
  scale: svg(<><path d="M3 6h18M3 6l2.6-2M3 6l2.6 2M21 6l-2.6-2M21 6l-2.6 2" /><rect x="2.5" y="11.5" width="19" height="7" rx="0.8" /><path d="M6 11.5v3M9 11.5v2M12 11.5v3M15 11.5v2M18 11.5v3" /></>),
  forward: svg(<><path d="M12 19V5" /><path d="M6 11l6-6 6 6" /></>),
}

/** A button of a place's own, beside undo and redo (set the scale, bring marks forward). */
export interface Extra { key: string; label: string; icon: ReactNode; onClick: () => void; on?: boolean; disabled?: boolean }

export interface MarkToolsProps {
  /** The tools this place has, in order. */
  tools: ToolId[]
  tool: ToolId | null
  setTool: (t: ToolId) => void
  /** Tools that can't be used yet, with why ("Set the scale first"). */
  off?: Partial<Record<ToolId, string>>
  colours: readonly string[]
  colour: string
  setColour: (c: string) => void
  highlights: readonly string[]
  highlight: string
  setHighlight: (c: string) => void
  weight: Weight
  setWeight: (w: Weight) => void
  onUndo: () => void
  onRedo: () => void
  canUndo: boolean
  canRedo: boolean
  onDone: () => void
  extras?: Extra[]
  /** What More opens: a place's own settings (paper, pages, a photo to draw over). */
  more?: ReactNode
  /** In place of the tools for a while — the type keys while a text box is being typed in. */
  override?: ReactNode
  /** Phone: the bar's open state, when the place keeps it (the pad closes it after a while). */
  open?: boolean
  setOpen?: (o: boolean) => void
  /** Phone: which pop-up is out, when the place keeps it. */
  popup?: 'ink' | 'more' | null
  setPopup?: (p: 'ink' | 'more' | null) => void
  /** Told when something is chosen (the pad starts its clock to tuck the bar away) and when the menu is touched. */
  onChose?: () => void
  onTouched?: () => void
  /** Phone: lifted above the on-screen keyboard by this much. */
  lift?: number
  /** Where the palette's spot is remembered on this device. */
  spotKey?: string
}

export function MarkTools(p: MarkToolsProps) {
  const screen = useScreen()
  return screen === 'phone' ? <Bar {...p} /> : <Palette {...p} />
}

function Swatches({ list, value, set, hl }: { list: readonly string[]; value: string; set: (c: string) => void; hl?: boolean }) {
  return <>{list.map((c) => (
    <button key={c} className={`pad-swatch mt-swatch${hl ? ' hl' : ''}${value === c ? ' on' : ''}`} style={{ background: c }}
      aria-label={`${hl ? 'Highlight' : 'Colour'} ${c}`} aria-pressed={value === c} onClick={() => set(c)} />
  ))}</>
}
function Weights({ p, after }: { p: MarkToolsProps; after?: () => void }) {
  const hl = p.tool === 'highlight'
  return <>{WEIGHTS.map((w) => (
    <button key={w} role="radio" aria-checked={p.weight === w} className={`pad-nib${p.weight === w ? ' on' : ''}`}
      aria-label={WEIGHT_NAME[w]} title={WEIGHT_NAME[w]} onClick={() => { p.setWeight(w); after?.() }}>
      <span style={{ height: (hl ? PREVIEW_HL : PREVIEW)[w], background: hl ? p.highlight : p.colour }} />
    </button>
  ))}</>
}

/** The circle menu, on a phone. */
function Bar(p: MarkToolsProps) {
  const [openHere, setOpenHere] = useState(false)
  const [popHere, setPopHere] = useState<'ink' | 'more' | null>(null)
  const open = p.open ?? openHere, setOpen = p.setOpen ?? setOpenHere
  const popup = p.popup ?? popHere, setPopup = p.setPopup ?? setPopHere
  const typing = !!p.override
  const chose = () => p.onChose?.()
  const touched = () => p.onTouched?.()
  const hl = p.tool === 'highlight'
  // More tools than one row of a phone holds (a drawing's eleven): colour, undo and the rest go
  // on a second row rather than off the edge.
  const rows = !typing && p.tools.length > 7
  return <>
    <div className={`padmenu${open || typing ? ' open' : ''}${typing ? ' typing' : ''}${rows ? ' two-rows' : ''}`} onPointerDown={(e) => { e.stopPropagation(); touched() }}
      style={p.lift ? { transform: `translateY(${-p.lift}px)` } : undefined}>
      <button className="padmenu-mark" aria-expanded={open} aria-label={open ? 'Hide the tools' : 'Show the tools'}
        onClick={() => { if (open) { setOpen(false); setPopup(null) } else { setOpen(true); touched() } }}>
        <Mark size={30} />
      </button>
      <div className="padbar" {...(open || typing ? {} : { inert: '' as unknown as boolean })}>
        {!rows && <><button className="padbar-out" onClick={p.onDone} aria-label="Done" title="Done">{ICON.done}<span>Done</span></button>
        <span className="padbar-split" /></>}
        {p.override ?? <>
          {p.tools.map((t) => (
            <button key={t} className={`padbar-key${p.tool === t ? ' on' : ''}`} disabled={!!p.off?.[t]}
              aria-pressed={p.tool === t} aria-label={TOOL_INFO[t].name} title={p.off?.[t] ?? TOOL_INFO[t].name}
              onClick={() => { p.setTool(t); setPopup(null); chose() }}>{TOOL_INFO[t].icon}</button>
          ))}
          {rows && <><span className="padbar-break" />
            <button className="padbar-out" onClick={p.onDone} aria-label="Done" title="Done">{ICON.done}<span>Done</span></button>
            <span className="padbar-split" /></>}
          <button className={`padbar-ink${popup === 'ink' ? ' on' : ''}`} aria-label="Colour and weight" title="Colour and weight"
            onClick={() => { setPopup(popup === 'ink' ? null : 'ink'); touched() }}>
            <span style={{ background: hl ? p.highlight : p.colour }} />
          </button>
          {!rows && <span className="padbar-split" />}
          <button className="padbar-key" onClick={() => { p.onUndo(); chose() }} disabled={!p.canUndo} aria-label="Undo" title="Undo">{ICON.undo}</button>
          <button className="padbar-key" onClick={() => { p.onRedo(); chose() }} disabled={!p.canRedo} aria-label="Redo" title="Redo">{ICON.redo}</button>
          {p.extras?.map((x) => (
            <button key={x.key} className={`padbar-key${x.on ? ' on' : ''}`} disabled={x.disabled} aria-label={x.label} title={x.label}
              onClick={() => { x.onClick(); setPopup(null) }}>{x.icon}</button>
          ))}
          {p.more && (
            <button className={`padbar-key${popup === 'more' ? ' on' : ''}`} aria-label="More" title="More"
              onClick={() => { setPopup(popup === 'more' ? null : 'more'); touched() }}>{ICON.more}</button>
          )}
        </>}
      </div>
    </div>
    {open && popup === 'ink' && (
      <div className="padpop" onPointerDown={(e) => { e.stopPropagation(); touched() }}>
        <div className="padpop-row">
          {hl ? <Swatches list={p.highlights} value={p.highlight} set={(c) => { p.setHighlight(c); chose() }} hl />
            : <Swatches list={p.colours} value={p.colour} set={(c) => { p.setColour(c); chose() }} />}
        </div>
        <div className="padpop-row" role="radiogroup" aria-label="Line weight"><Weights p={p} after={chose} /></div>
      </div>
    )}
    {open && popup === 'more' && p.more && (
      <div className="padpop padpop-wide" onPointerDown={(e) => { e.stopPropagation(); touched() }}>{p.more}</div>
    )}
  </>
}

const readSpot = (key: string): { x: number; y: number } | null => {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : null } catch { return null }
}
const writeSpot = (key: string, at: { x: number; y: number }) => { try { localStorage.setItem(key, JSON.stringify(at)) } catch { /* fine */ } }

/** The floating palette, on a computer or a tablet. */
function Palette(p: MarkToolsProps) {
  const key = p.spotKey ?? 'cazen.markTools'
  const ref = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState<{ x: number; y: number }>(() => readSpot(key) ?? { x: 16, y: 16 })
  const [moreOut, setMoreOut] = useState(false)
  const drag = useRef<{ dx: number; dy: number; id: number } | null>(null)
  const clamp = useCallback((q: { x: number; y: number }) => {
    const box = ref.current?.getBoundingClientRect(), area = ref.current?.parentElement?.getBoundingClientRect()
    if (!box || !area) return q
    return { x: Math.max(6, Math.min(q.x, area.width - box.width - 6)), y: Math.max(6, Math.min(q.y, area.height - box.height - 6)) }
  }, [])
  useEffect(() => {
    const onResize = () => setAt((q) => clamp(q))
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [clamp])
  const grab = (e: React.PointerEvent) => {
    const box = ref.current!.getBoundingClientRect()
    drag.current = { dx: e.clientX - box.left, dy: e.clientY - box.top, id: e.pointerId }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    e.preventDefault(); e.stopPropagation()
  }
  const move = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || e.pointerId !== d.id) return
    const area = ref.current!.parentElement!.getBoundingClientRect()
    setAt(clamp({ x: e.clientX - area.left - d.dx, y: e.clientY - area.top - d.dy }))
    e.preventDefault()
  }
  const drop = (e: React.PointerEvent) => {
    if (!drag.current || e.pointerId !== drag.current.id) return
    drag.current = null
    setAt((q) => { writeSpot(key, q); return q })
  }
  const hl = p.tool === 'highlight'
  const width = ref.current?.offsetWidth ?? 90
  return <>
    <div ref={ref} className="mk-palette" style={{ left: at.x, top: at.y }} role="toolbar" aria-label="Markup tools"
      onPointerDown={(e) => { e.stopPropagation(); p.onTouched?.() }}>
      <button className="mk-grip" onPointerDown={grab} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}
        aria-label="Move the markup tools" data-tip="Drag to move">
        <svg viewBox="0 0 24 10" width="22" height="10" aria-hidden="true">
          <circle cx="7" cy="4" r="1.3" /><circle cx="12" cy="4" r="1.3" /><circle cx="17" cy="4" r="1.3" />
          <circle cx="7" cy="8" r="1.3" /><circle cx="12" cy="8" r="1.3" /><circle cx="17" cy="8" r="1.3" />
        </svg>
      </button>
      {p.override ? <div className="mk-override">{p.override}</div> : <>
        <div className="mk-grid">
          {p.tools.map((t) => (
            <button key={t} className={p.tool === t ? 'on' : ''} disabled={!!p.off?.[t]}
              onClick={() => { p.setTool(t); p.onChose?.() }} aria-label={TOOL_INFO[t].name} aria-pressed={p.tool === t}
              data-tip={p.off?.[t] ? `${TOOL_INFO[t].name} — ${p.off[t]}` : `${TOOL_INFO[t].name} (${TOOL_INFO[t].key})`}>
              {TOOL_INFO[t].icon}
            </button>
          ))}
        </div>
        <div className="mk-swatches">
          {hl ? <Swatches list={p.highlights} value={p.highlight} set={p.setHighlight} hl /> : <Swatches list={p.colours} value={p.colour} set={p.setColour} />}
        </div>
        <div className="mk-weights" role="radiogroup" aria-label="Line weight"><Weights p={p} /></div>
      </>}
      <div className="mk-foot">
        <button onClick={p.onUndo} disabled={!p.canUndo} aria-label="Undo" data-tip="Undo (Ctrl+Z)">{ICON.undo}</button>
        <button onClick={p.onRedo} disabled={!p.canRedo} aria-label="Redo" data-tip="Redo (Ctrl+Shift+Z)">{ICON.redo}</button>
        {p.extras?.map((x) => (
          <button key={x.key} className={x.on ? 'on' : ''} disabled={x.disabled} onClick={x.onClick} aria-label={x.label} data-tip={x.label}>{x.icon}</button>
        ))}
        {p.more && <button className={moreOut ? 'on' : ''} onClick={() => setMoreOut((v) => !v)} aria-label="More" data-tip="More">{ICON.more}</button>}
        <button className="mk-done" onClick={p.onDone} aria-label="Done" data-tip="Done (Esc)">{ICON.done}</button>
      </div>
    </div>
    {moreOut && p.more && (
      <div className="padpop padpop-wide mk-more" style={{ left: at.x + width + 10, top: at.y, bottom: 'auto' }}
        onPointerDown={(e) => e.stopPropagation()}>{p.more}</div>
    )}
  </>
}
