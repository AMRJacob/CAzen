/**
 * Which way up a photograph is, from how the phone was held when it was taken (Jacob, 12/14: on
 * site, photographs weren't turned every time).
 *
 * The camera screen's picture is the sensor's view as the page is turned. When the page doesn't
 * turn with the phone (rotation lock, or held sideways for a moment), a photograph taken sideways
 * comes out sideways. So at the shutter the phone's tilt says which edge is down, and the picture
 * is turned that far less whatever the page has turned already.
 *
 * The tilt is DeviceOrientation's beta and gamma, which iOS reports as the standard says (WebKit
 * bug 137134; the raw gravity of DeviceMotion is reversed on iOS). With the standard's rotations,
 * the downward direction in the phone's own frame is (sin γ cos β, −sin β, −cos γ cos β).
 */

/** Degrees clockwise the picture is turned so it stands upright, or null when the phone lies too flat to tell. */
export function turnFromTilt(beta: number, gamma: number): 0 | 90 | 180 | 270 | null {
  const r = Math.PI / 180
  const x = Math.sin(gamma * r) * Math.cos(beta * r)
  const y = -Math.sin(beta * r)
  // Lying (nearly) flat — a photograph of the floor or the ceiling — the edges say nothing.
  if (Math.hypot(x, y) < 0.45) return null
  if (Math.abs(y) >= Math.abs(x)) return y < 0 ? 0 : 180
  // The phone's right edge down (its top turned to the left): the scene's up is the picture's left.
  return x > 0 ? 90 : 270
}

/** The turn still needed once the page's own turn (screen.orientation.angle) is taken off. */
export function turnNeeded(phone: 0 | 90 | 180 | 270, screenAngle: number): 0 | 90 | 180 | 270 {
  return (((phone - screenAngle) % 360) + 360) % 360 as 0 | 90 | 180 | 270
}

/** The lens buttons: 0.5× where the camera reaches the ultra-wide, 1×, and 2× and 3× where it zooms that far. */
export function zoomStops(min: number, max: number): number[] {
  return [0.5, 1, 2, 3].filter((z) => z >= min - 0.01 && z <= max + 0.01)
}
