// Camera (12/14): a photograph turned upright by how the phone was held; the lens buttons.
// Run: node --experimental-strip-types checks/cameraturn.test.ts
import assert from 'node:assert/strict'
import { turnFromTilt, turnNeeded, zoomStops } from '../src/lib/cameraTurn.ts'

assert.equal(turnFromTilt(90, 0), 0, 'upright in the hand')
assert.equal(turnFromTilt(75, 5), 0, 'upright, tipped back a little')
assert.equal(turnFromTilt(-90, 0), 180, 'upside down')
// Held sideways, upright (beta near 0): gamma near ±90 says which edge is down.
assert.equal(turnFromTilt(0, 85), 90, 'right edge down: turned a quarter clockwise')
assert.equal(turnFromTilt(0, -85), 270, 'left edge down: a quarter the other way')
assert.equal(turnFromTilt(10, 0), null, 'flat on its back: no way to tell')
assert.equal(turnNeeded(90, 90), 0, 'the page turned with it: nothing left to do')
assert.equal(turnNeeded(270, 270), 0)
assert.equal(turnNeeded(90, 0), 90, 'rotation locked: the picture turned')
assert.deepEqual(zoomStops(0.5, 10), [0.5, 1, 2, 3])
assert.deepEqual(zoomStops(1, 2), [1, 2])
console.log('cameraturn ok')
