// Warm light sources already drawn in the scene, mirrored as soft points so the
// unlit 2.5D character sprites can pick up a gentle amber tint when they stand
// close to a fire, lantern, window or tree glow (the same way the snow does).
// Values follow the real light positions defined in Props / VillageExtras /
// Cottages / Trees / Scene so the tint stays consistent with nearby lights.
import * as THREE from 'three'
import { ANCHORS } from '../lib/anchors'
import { CAMPFIRE, CHRISTMAS_STALL, VILLAGE_GATE } from '../data/props'
import { TREES } from '../data/trees'
import { LAMPS } from './Props'

interface WarmSource {
  x: number
  z: number
  radius: number
  strength: number
  /** 0 = steady glow, 1 = full campfire flicker */
  flicker: number
  seed: number
}

const sources: WarmSource[] = [
  // the fire itself, plus a faint wider halo that reaches the characters standing nearest to it
  { x: CAMPFIRE.x, z: CAMPFIRE.z, radius: 5.8, strength: 1.0, flicker: 1, seed: 0.7 },
  { x: CAMPFIRE.x, z: CAMPFIRE.z, radius: 12, strength: 0.5, flicker: 1, seed: 1.1 },
]

let seed = 1.3
const add = (x: number, z: number, radius: number, strength: number, flicker = 0.08) => {
  sources.push({ x, z, radius, strength, flicker, seed: seed++ * 1.37 })
}

// entrance arch lanterns + the amber pool beneath it
add(VILLAGE_GATE.x, VILLAGE_GATE.z + 0.5, 4.8, 0.82, 0.12)
// market stall: under the roof and around the counter
add(CHRISTMAS_STALL.x + Math.sin(CHRISTMAS_STALL.yaw) * 0.8, CHRISTMAS_STALL.z + Math.cos(CHRISTMAS_STALL.yaw) * 0.8, 4.6, 0.86, 0.1)
// lantern posts along the paths (their heads sit 0.56 units along yaw)
for (const l of LAMPS) add(l.pos[0] + Math.cos(l.yaw) * 0.56, l.pos[1] - Math.sin(l.yaw) * 0.56, 4.4, 0.78, 0.14)
// cottage windows and doors (front light sits ~2.8 units out along the cottage's +z)
for (const c of ANCHORS.cottages) add(c.pos[0] + Math.sin(c.yaw) * 2.8, c.pos[2] + Math.cos(c.yaw) * 2.8, 5.6, 0.8, 0.05)
// main + community trees: the warm glow around the lower branches
for (const t of TREES) add(t.position[0], t.position[2], t.main ? 13 : 8.5, t.main ? 0.85 : 0.85, 0.06)
// Santa's sleigh lanterns
add(ANCHORS.santa.pos[0] + 0.4, ANCHORS.santa.pos[2] + 2.2, 4.8, 0.72, 0.1)
// broad warm pools over the clearing (Scene.tsx)
add(0, 8.8, 12, 0.42, 0)
add(5.5, 13.5, 9.5, 0.55, 0)

function smooth01(u: number): number {
  const t = u < 0 ? 0 : u > 1 ? 1 : u
  return t * t * (3 - 2 * t)
}

/** 0..1 warm light factor at a ground position (x, z) at time t. */
export function warmTintAt(x: number, z: number, t: number): number {
  let k = 0
  for (let i = 0; i < sources.length; i++) {
    const s = sources[i]
    const dx = x - s.x
    const dz = z - s.z
    const d2 = dx * dx + dz * dz
    if (d2 >= s.radius * s.radius) continue
    const d = Math.sqrt(d2)
    // full strength in the inner part, falling off smoothly to the rim (like a soft light pool)
    const f = 1 - smooth01((d - s.radius * 0.28) / (s.radius * 0.72))
    let w = s.strength * f
    if (s.flicker > 0) {
      w *= 1 + s.flicker * (Math.sin(t * 9.7 + s.seed) * 0.3 + Math.sin(t * 14.3 + s.seed * 2.1) * 0.18 + Math.sin(t * 2.3 + s.seed * 0.7) * 0.22)
    }
    if (w > k) k = w
  }
  return k > 1 ? 1 : k
}

/**
 * Multiplies a base sprite tint toward warm amber for a 0..1 light factor k.
 * Sprite textures are multiplied by the material colour, so this gently warms
 * the unlit artwork near the warm lights without altering the original art.
 */
export function warmTintColor(out: THREE.Color, base: THREE.Color, k: number): void {
  out.setRGB(base.r * (1 + 0.05 * k), base.g * (1 - 0.09 * k), base.b * (1 - 0.24 * k))
}
