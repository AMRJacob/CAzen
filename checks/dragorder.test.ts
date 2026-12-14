// Dragging into order (12/14): an item placed before another, wherever it came from.
// Run: npx esbuild checks/dragorder.test.ts --bundle --platform=node --format=esm --outfile=checks/.d.mjs --external:react && node checks/.d.mjs
import assert from 'node:assert/strict'
import { placedAt } from '../src/components/DragOrder.tsx'
const L = ['a', 'b', 'c', 'd']
assert.deepEqual(placedAt(L, 'a', 3), ['b', 'c', 'a', 'd'], 'forward: before d')
assert.deepEqual(placedAt(L, 'a', 4), ['b', 'c', 'd', 'a'], 'to the end')
assert.deepEqual(placedAt(L, 'd', 0), ['d', 'a', 'b', 'c'], 'back to the start')
assert.deepEqual(placedAt(L, 'b', 1), L, 'before itself: no change')
assert.deepEqual(placedAt(L, 'b', 2), L, 'after itself: no change')
console.log('dragorder ok')
