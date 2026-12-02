/**
 * Undo and redo for the work on a notebook page (Jacob, 12/2: "any work in the notebooks needs an
 * undo redo function"). Every change to a page goes through one place (the page's change); each
 * is kept here as what the changed parts were before and after, so undo puts the before back and
 * redo the after. Changes to the same parts a moment apart — typing in a text box, a run of moves —
 * are one step. Other work on the page that is not the page's own row (an observation put on it or
 * taken off) is kept as a step with its own way back.
 *
 * Kept for each page while the app is open, so turning to another page and back keeps its history.
 * Anything new after an undo empties what redo could put back, as in any editor.
 *
 * No imports that need a browser (checks/pagehistory.test.ts).
 */

export type Patch = Record<string, unknown>
export type Step =
  | { kind: 'patch'; before: Patch; after: Patch; at: number; what: string }
  | { kind: 'do'; undo: () => void | Promise<void>; redo: () => void | Promise<void>; at: number; what: string }

interface History { past: Step[]; future: Step[] }
const all = new Map<string, History>()
/** Changes to the same parts this close together are one step. */
export const TOGETHER_MS = 1500
const MAX = 200
const TYPED = new Set(['widgets', 'weather', 'title', 'location'])

const of = (pageId: string): History => { let h = all.get(pageId); if (!h) { h = { past: [], future: [] }; all.set(pageId, h) } return h }
const listeners = new Set<() => void>()
const tell = () => listeners.forEach((l) => l())
export function onHistory(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } }

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

/** A change made to a page: `page` as it was, `patch` what changes. Nothing is kept if nothing changes. */
export function record(pageId: string, page: Patch, patch: Patch, what = 'Change', now = Date.now()) {
  const keys = Object.keys(patch).filter((k) => !same(page[k], patch[k]))
  if (!keys.length) return
  const before: Patch = {}, after: Patch = {}
  for (const k of keys) { before[k] = page[k] ?? null; after[k] = patch[k] }
  const h = of(pageId)
  h.future = []
  const last = h.past[h.past.length - 1]
  // Only what is typed a few letters at a time runs together (a text box, a checklist, the weather):
  // each change to the notes — a note added, moved, renamed — is a step of its own.
  const typed = keys.every((k) => TYPED.has(k))
  if (typed && last?.kind === 'patch' && now - last.at < TOGETHER_MS && same(Object.keys(last.after).sort(), keys.sort())) {
    // The same parts changed again a moment later: one step, from where it began to where it is now.
    last.after = after; last.at = now
  } else {
    h.past.push({ kind: 'patch', before, after, at: now, what })
    if (h.past.length > MAX) h.past.shift()
  }
  tell()
}

/** Other work on the page, with its own way back and forward again. */
export function recordDo(pageId: string, what: string, undo: () => void | Promise<void>, redo: () => void | Promise<void>, now = Date.now()) {
  const h = of(pageId)
  h.future = []
  h.past.push({ kind: 'do', undo, redo, at: now, what })
  if (h.past.length > MAX) h.past.shift()
  tell()
}

export const canUndo = (pageId: string) => of(pageId).past.length > 0
export const canRedo = (pageId: string) => of(pageId).future.length > 0
export const nextUndo = (pageId: string) => of(pageId).past.at(-1)?.what ?? null
export const nextRedo = (pageId: string) => of(pageId).future.at(-1)?.what ?? null

/** Takes the last step back: returns what to put on the page (or runs its own way back). */
export async function undo(pageId: string, apply: (patch: Patch) => void): Promise<string | null> {
  const h = of(pageId)
  const s = h.past.pop()
  if (!s) return null
  if (s.kind === 'patch') apply(s.before); else await s.undo()
  h.future.push({ ...s, at: 0 })
  tell()
  return s.what
}

export async function redo(pageId: string, apply: (patch: Patch) => void): Promise<string | null> {
  const h = of(pageId)
  const s = h.future.pop()
  if (!s) return null
  if (s.kind === 'patch') apply(s.after); else await s.redo()
  // at 0: a change made just after a redo is a step of its own.
  h.past.push({ ...s, at: 0 })
  tell()
  return s.what
}

/** For tests. */
export function forget(pageId?: string) { if (pageId) all.delete(pageId); else all.clear() }
