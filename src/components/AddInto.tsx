import { useState } from 'react'

/**
 * A note typed straight into a category (Jacob, 12/2: "an add note to each of the category /
 * subcategory headings … +c and +n"). Enter adds it and leaves the box open for the next; Escape,
 * or leaving it empty, closes it.
 */
export function AddInto({ into, onAdd, onClose }: { into: string; onAdd: (text: string) => void; onClose: () => void }) {
  const [text, setText] = useState('')
  return (
    <form className="nbd-add-in" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { onAdd(text); setText('') } }}
      onPointerDown={(e) => e.stopPropagation()}>
      <input autoFocus value={text} placeholder={`A note in ${into}`} aria-label={`A note in ${into}`} enterKeyHint="done"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); onClose() } }}
        onBlur={() => { if (text.trim()) onAdd(text); onClose() }} />
    </form>
  )
}
