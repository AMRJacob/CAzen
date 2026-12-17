import { useEffect, useState } from 'react'
import { MarkupLayer } from './MarkupLayer'
import { MarkTools, toolForKey, type ToolId, type Weight } from './MarkTools'
import {
  canMarkUpManual, HIGHLIGHT_COLOURS, HIGHLIGHT_WIDTH, listSpecMarkups, MARKUP_COLOURS, PEN_WIDTH, specStore, weightOf,
  type Markup, type MarkupKind, type SpecMarkup,
} from '../lib/markups'
import { useMarkupHistory } from '../lib/markupHistory'
import { storedSession } from '../lib/supabase'
import { message } from '../lib/errors'

/**
 * Markups on the project manual (Jacob, 12/17): the same tools (MarkTools), the same drawing layer
 * (MarkupLayer) and the same undo (useMarkupHistory) as on drawings, laid over each page of a
 * section as it scrolls. Kept per section and page in spec_markups.
 *
 * There is no scale on a manual page, so no Measure or Area; everything else a drawing has.
 */
export interface ManualTarget { projectId: string; sectionId: string; revisionId: string }

const MANUAL_TOOLS: ToolId[] = ['select', 'pen', 'highlight', 'line', 'arrow', 'rect', 'cloud', 'text', 'erase']
type Tool = MarkupKind | 'highlight' | 'erase' | 'select' | null
const fromId = (t: ToolId): Tool => (t === 'pen' || t === 'pencil' ? 'ink' : t)
const toId = (t: Tool): ToolId | null => (t === 'ink' ? 'pen' : t)

export function useManualMarkup(target: ManualTarget | undefined) {
  const [can, setCan] = useState(false)
  const [marks, setMarks] = useState<SpecMarkup[]>([])
  const [tool, setTool] = useState<Tool>(null)
  const [colour, setColour] = useState<string>(MARKUP_COLOURS[0])
  const [hl, setHl] = useState<string>(HIGHLIGHT_COLOURS[0])
  const [weight, setWeight] = useState<Weight>('medium')
  const [selected, setSelected] = useState<string | null>(null)
  const [trouble, setTrouble] = useState<string | null>(null)
  const me = storedSession()?.user.id ?? null

  useEffect(() => {
    if (!target) return
    let live = true
    canMarkUpManual().then((ok) => {
      if (!live) return
      setCan(ok)
      if (ok) listSpecMarkups(target.sectionId).then((m) => { if (live) setMarks(m) }).catch((e) => setTrouble(message(e)))
    }).catch(() => {})
    return () => { live = false }
  }, [target])

  const storeFor = (m: Markup) => specStore(target?.projectId ?? '', (m as SpecMarkup).page ?? 1)
  const hist = useMarkupHistory({
    markups: marks, setMarkups: (f) => setMarks((all) => f(all) as SpecMarkup[]), storeFor, onError: setTrouble,
    onGone: (ids) => setSelected((s) => (s && ids.includes(s) ? null : s)),
  })

  useEffect(() => {
    if (tool === null) return
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, select, textarea')) return
      if ((e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'z' || e.key.toLowerCase() === 'y')) {
        e.preventDefault(); if (e.key.toLowerCase() === 'y' || e.shiftKey) hist.redo(); else hist.undo(); return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const id = toolForKey(e.key, MANUAL_TOOLS)
      if (id) { e.preventDefault(); setTool(fromId(id)) }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selected) {
        e.preventDefault()
        const m = marks.find((x) => x.id === selected)
        if (m) { hist.commit(marks.filter((x) => x.id !== m.id)); void storeFor(m).remove(m.id); setSelected(null) }
      }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })

  const picked = selected ? marks.find((m) => m.id === selected) ?? null : null
  function restyle(change: Partial<Markup['style']>) {
    if (!picked) return
    const style = { ...(picked.style ?? {}), ...change }
    hist.commit(marks.map((x) => (x.id === picked.id ? { ...x, style } : x)))
    void storeFor(picked).edit(picked.id, { style }).catch((e) => setTrouble(message(e)))
  }

  /** What goes over page n of the section. */
  const overlay = (n: number, aspect: number) => target && (tool !== null || marks.some((m) => m.page === n)) ? (
    <MarkupLayer
      store={specStore(target.projectId, n)}
      markups={marks.filter((m) => m.page === n)}
      tool={tool} colour={colour} width={PEN_WIDTH[weight]} highlight={hl} highlightWidth={HIGHLIGHT_WIDTH[weight]}
      projectId={target.projectId} sheetId={target.sectionId} revisionId={target.revisionId}
      scale={null} aspect={aspect} me={me}
      onChange={(next) => {
        const here = next.map((m) => ({ ...m, page: (m as SpecMarkup).page ?? n }) as SpecMarkup)
        hist.commit([...marks.filter((m) => m.page !== n), ...here])
      }}
      selected={selected} onSelect={setSelected} onTrouble={setTrouble}
    />
  ) : null

  const tools = target && tool !== null ? (
    <MarkTools
      tools={MANUAL_TOOLS} spotKey="cazen.manualPalette"
      tool={toId(tool)} setTool={(id) => { const t = fromId(id); setTool(t); if (t !== 'select') setSelected(null) }}
      colours={MARKUP_COLOURS} colour={colour}
      setColour={(c) => { setColour(c); if (picked && !picked.style?.highlight) restyle({ colour: c }) }}
      highlights={HIGHLIGHT_COLOURS} highlight={hl}
      setHighlight={(c) => { setHl(c); if (picked?.style?.highlight) restyle({ colour: c }) }}
      weight={picked ? weightOf(picked) : weight}
      setWeight={(w) => { setWeight(w); if (picked) restyle({ width: picked.style?.highlight ? HIGHLIGHT_WIDTH[w] : PEN_WIDTH[w] }) }}
      onUndo={hist.undo} onRedo={hist.redo} canUndo={hist.canUndo} canRedo={hist.canRedo}
      onDone={() => { setTool(null); setSelected(null) }}
    />
  ) : null

  return {
    can: !!target && can,
    on: tool !== null,
    start: () => setTool('ink'),
    overlay, tools, trouble, clearTrouble: () => setTrouble(null),
    count: marks.length,
  }
}
