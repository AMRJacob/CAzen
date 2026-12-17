import { useState } from 'react'
import { SHEET_STORE, type Markup, type MarkupStore } from './markups'

/**
 * Undo and redo for markups (12/17), shared by every place that draws them — drawings and the
 * project manual. Each step is what each markup it touched was before and after; undo writes the
 * before back through the place's store, redo the after. Changes arriving from other people are
 * not steps: only what goes through `commit` or `record` is.
 */
export type MarkStep = { id: string; was: Markup | null; now: Markup | null }[]

const sameMark = (a: Markup, b: Markup) =>
  JSON.stringify([a.geometry, a.style, a.body]) === JSON.stringify([b.geometry, b.style, b.body])

export function stepBetween(before: Markup[], after: Markup[]): MarkStep {
  const was = new Map(before.map((m) => [m.id, m])), now = new Map(after.map((m) => [m.id, m]))
  const out: MarkStep = []
  for (const [id, m] of was) {
    const n = now.get(id)
    if (!n) out.push({ id, was: m, now: null })
    else if (n !== m && !sameMark(m, n)) out.push({ id, was: m, now: n })
  }
  for (const [id, n] of now) if (!was.has(id)) out.push({ id, was: null, now: n })
  return out
}

export function useMarkupHistory({ markups, setMarkups, store = SHEET_STORE, storeFor, onError, onGone }: {
  markups: Markup[]
  setMarkups: (f: (all: Markup[]) => Markup[]) => void
  store?: MarkupStore
  /** A store per markup, where they differ (a manual section's pages). */
  storeFor?: (m: Markup) => MarkupStore
  onError: (message: string) => void
  /** Told the ids that an undo or redo took away, so a selection can let go of them. */
  onGone?: (ids: string[]) => void
}) {
  const [undos, setUndos] = useState<MarkStep[]>([])
  const [redos, setRedos] = useState<MarkStep[]>([])
  const where = (m: Markup) => (storeFor ? storeFor(m) : store)

  function record(step: MarkStep) {
    if (!step.length) return
    setUndos((u) => [...u.slice(-99), step])
    setRedos([])
  }
  /** A change made here, to be kept and able to be undone. The place still writes it itself. */
  function commit(next: Markup[]) {
    record(stepBetween(markups, next))
    setMarkups(() => next)
  }
  function replay(step: MarkStep, back: boolean) {
    setMarkups((all) => {
      let out = all
      for (const s of step) {
        const want = back ? s.was : s.now
        if (!want) out = out.filter((m) => m.id !== s.id)
        else if (out.some((m) => m.id === s.id)) out = out.map((m) => (m.id === s.id ? want : m))
        else out = [...out, want]
      }
      return out
    })
    const gone: string[] = []
    for (const s of step) {
      const want = back ? s.was : s.now, had = back ? s.now : s.was
      if (!want) gone.push(s.id)
      if (s.id.startsWith('scratch:')) continue
      const st = where((want ?? had)!)
      const done = !want ? st.remove(s.id)
        : !had ? st.save(want)
        : st.edit(s.id, { geometry: want.geometry, style: want.style, body: want.body })
      done.catch((e: unknown) => onError(e instanceof Error ? e.message : String(e)))
    }
    if (gone.length) onGone?.(gone)
  }
  function undo() {
    const step = undos[undos.length - 1]
    if (!step) return
    setUndos((u) => u.slice(0, -1)); setRedos((r) => [...r, step])
    replay(step, true)
  }
  function redo() {
    const step = redos[redos.length - 1]
    if (!step) return
    setRedos((r) => r.slice(0, -1)); setUndos((u) => [...u, step])
    replay(step, false)
  }
  return { commit, record, undo, redo, canUndo: undos.length > 0, canRedo: redos.length > 0 }
}
