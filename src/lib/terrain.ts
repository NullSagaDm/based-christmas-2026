// Snow ground surface (hills outside the village + very gentle rolling drifts across the clearing).
// Shared by the ground mesh (scene/Ground.tsx) and every prop that sits on the snow.
import { smoothstep } from './rng'
import { PLACEMENTS } from '../data/characterPlacements'

// Where the characters stand the snow is packed flat so sprite feet and their contact shadows sit cleanly.
const FLAT_SPOTS: Array<[number, number]> = Object.values(PLACEMENTS).map((p) => [p.position[0], p.position[2]])

function packedMask(x: number, z: number): number {
  let m = 1
  for (const [cx, cz] of FLAT_SPOTS) {
    const d = Math.hypot(x - cx, z - cz)
    if (d < 1.7) {
      const k = smoothstep(0.55, 1.6, d)
      if (k < m) m = k
    }
  }
  return m
}

/** Very gentle roll of the snow blanket across the clearing (zero under the main tree and the outer hills). */
export function snowRollY(x: number, z: number): number {
  const r = Math.hypot(x, z)
  const mask = smoothstep(9, 13.5, r) * (1 - smoothstep(26, 64, r) * 0.7)
  if (mask <= 0) return 0
  const roll =
    Math.sin(x * 0.43 + 0.7) * Math.cos(z * 0.37 - 0.4) * 0.05 +
    Math.sin(x * 0.19 + z * 0.23 + 1.6) * 0.055 +
    Math.sin(x * 0.77 - z * 0.69 + 0.2) * 0.016
  return roll * mask * packedMask(x, z)
}

/** Height of the snow ground mesh at (x, z) — excluding tree mounds / drifts. */
export function snowSurfaceY(x: number, z: number): number {
  const r = Math.hypot(x, z)
  const outer = smoothstep(26, 64, r)
  const ridge = Math.sin(x * 0.105 + 1.3) * Math.cos(z * 0.09 - 0.7) * 1.6 + Math.sin(x * 0.045 + z * 0.06) * 2.6 + 1.8
  const hill = outer * Math.max(0, ridge) * 1.05
  const micro = (Math.sin(x * 0.55) * Math.cos(z * 0.5) * 0.1 + Math.sin(x * 1.3 + z * 0.9) * 0.035) * smoothstep(9, 16, r) * (1 - outer * 0.5)
  return hill + micro + snowRollY(x, z)
}
