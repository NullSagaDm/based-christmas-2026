// Scenery props placed on the clearing snow (rendered by scene/Props.tsx and
// registered as collision obstacles in lib/villageLayout.ts).

/**
 * Near/mid pines that frame the village (rendered by scene/Forest.tsx and registered as
 * obstacles). Kept to the back and the far outer corners so the snowfield between the
 * village and the forest ring stays open.
 */
export const PINE_SPOTS: Array<[number, number, number]> = [
  // behind the village, between and beyond the community trees
  [-8.4, -17.5, 7.8], [4.8, -19.0, 8.6], [16.5, -16.0, 7.0], [-18.0, -14.0, 7.4],
  [-6.5, -25.5, 8.2], [9.5, -26.5, 8.0], [-1.5, -27.5, 7.4], [20.5, -21.0, 7.4], [-23.5, -20.5, 7.0],
  // smaller trees filling the gaps right behind the trees
  [-7.0, -12.0, 6.0], [7.5, -12.2, 6.4], [-3.5, -12.4, 7.2], [-14.5, -11.5, 5.8], [17.3, -12.2, 6.6],
  // two modest framing trees at the far front corners (outside the camera gate)
  [-23.5, 21.5, 5.8], [23.6, 20.6, 6.2],
]

export interface BenchSpec {
  x: number
  z: number
  /** Rotation about Y — the bench front (where you sit facing) points along (sin yaw, cos yaw). */
  yaw: number
}

/** Snow-covered wooden benches beside the paths and along the clearing edge. */
export const BENCHES: BenchSpec[] = [
  { x: -18.8, z: 15.2, yaw: 2.25 },
  { x: 18.2, z: 15.8, yaw: -2.28 },
  { x: 16.6, z: 21.6, yaw: -1.5 },
  { x: -15.4, z: 23.6, yaw: 1.67 },
]

export type SnowmanVariant = 0 | 1 | 2 | 3
export interface SnowmanSpec {
  x: number
  z: number
  yaw: number
  scale: number
  variant: SnowmanVariant
}

/** Extra snowmen around the village (the big top-hat one stays at ANCHORS.snowman). */
export const EXTRA_SNOWMEN: SnowmanSpec[] = [
  { x: -18.2, z: 9.6, yaw: 0.55, scale: 0.56, variant: 0 }, // green beanie
  { x: 20.4, z: 9.0, yaw: -0.6, scale: 0.62, variant: 1 }, // bucket hat
  { x: 15.6, z: 21.4, yaw: -0.25, scale: 0.48, variant: 2 }, // little one with earmuffs
  { x: -17.8, z: 17.6, yaw: 0.4, scale: 0.64, variant: 3 }, // purple knit hat, waving
]

/**
 * Village entrance gate — a wooden arch spanning the main path where it enters the clearing
 * from the front. Rendered by scene/VillageExtras.tsx and registered as obstacles in
 * lib/villageLayout.ts.
 */
export const VILLAGE_GATE = { x: 3.32, z: 25.5, yaw: 0.35, halfSpan: 1.95 }

/** Gate post positions in world coordinates (the gate's local ±x axis). */
export const VILLAGE_GATE_POSTS: Array<{ x: number; z: number }> = [-1, 1].map((s) => ({
  x: VILLAGE_GATE.x + Math.cos(VILLAGE_GATE.yaw) * VILLAGE_GATE.halfSpan * s,
  z: VILLAGE_GATE.z - Math.sin(VILLAGE_GATE.yaw) * VILLAGE_GATE.halfSpan * s,
}))

/** Christmas market stall — the open snow at the front-left of the clearing, beside the entrance. */
export const CHRISTMAS_STALL = { x: -10.5, z: 25.9, yaw: 0.22, hx: 1.6, hz: 1.0 }

/** Community campfire — the open snow at the front-right of the clearing, clear of the sleigh track. */
export const CAMPFIRE = { x: 20.0, z: 26.6, r: 0.95 }

/** Benches placed in a ring around the campfire, each facing the flames. */
const CAMPFIRE_SEAT_ANGLES = [35, 125, 215, 305]
const CAMPFIRE_SEAT_RADIUS = 2.15
export const CAMPFIRE_SEATS: BenchSpec[] = CAMPFIRE_SEAT_ANGLES.map((deg) => {
  const a = (deg * Math.PI) / 180
  return {
    x: CAMPFIRE.x + Math.sin(a) * CAMPFIRE_SEAT_RADIUS,
    z: CAMPFIRE.z + Math.cos(a) * CAMPFIRE_SEAT_RADIUS,
    yaw: a + Math.PI,
  }
})
