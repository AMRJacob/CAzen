import { useLayoutEffect, useRef } from 'react'

/**
 * A note's words being changed on the board or the spread (Jacob, 12/2: "I need to be able to see
 * all of the text when I edit it"): a box that wraps and grows to hold every word, rather than a
 * one-line field that scrolls the rest out of sight. Enter keeps the change (a note is one line in
 * the outline, so it takes no line breaks); Escape leaves it as it was.
 */
export function EditWords({ text, className, onDone, onCancel }: {
  text: string
  className: string
  onDone: (words: string) => void
  onCancel: () => void
}) {
  const box = useRef<HTMLTextAreaElement>(null)
  const cancelled = useRef(false)
  const fit = () => { const t = box.current; if (!t) return; t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px` }
  useLayoutEffect(fit, [])
  return (
    <textarea ref={box} className={`${className} nbd-edit`} autoFocus defaultValue={text} aria-label="Change the words" rows={1}
      // The old words are selected, so typing replaces them rather than adding to them.
      onFocus={(e) => { e.currentTarget.select(); fit() }}
      onInput={fit}
      onChange={(e) => { if (/\n/.test(e.target.value)) e.target.value = e.target.value.replace(/\s*\n\s*/g, ' ') }}
      onBlur={(e) => { if (!cancelled.current) onDone(e.target.value.replace(/\s*\n\s*/g, ' ')) }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur() }
        // Escape leaves the words as they were — and only that: not the spread around them too.
        if (e.key === 'Escape') { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); cancelled.current = true; onCancel() }
      }} />
  )
}
