// Village layout catalog (Phase 1.2) — collision boundaries and reserved zones.
//
// One shared description of everything solid in the clearing, used by
// scripts/layout-audit.ts to validate character placements with bounding
// circles / boxes / segments instead of hand-checked coordinates. Keep in sync
// with the scene sources named next to each block (anchors.ts, Props.tsx,
// Gifts.tsx, Cottages.tsx, SantaScene.tsx, Trees.tsx, Ground.tsx).

import { ANCHORS } from './anchors'
import { GIFT_SPECS, SCATTER_GIFTS, snowMoundY } from '../data/gifts'
import { BENCHES, CAMPFIRE, CAMPFIRE_SEATS, CHRISTMAS_STALL, EXTRA_SNOWMEN, PINE_SPOTS, VILLAGE_GATE_POSTS } from '../data/props'
import { TREES } from '../data/trees'

export interface CircleObstacle { x: number; z: number; r: number; label: string }
export interface BoxObstacle { x: number; z: number; hx: number; hz: number; yaw: number; label: string }
export interface SegmentObstacle { x0: number; z0: number; x1: number; z1: number; r: number; label: string }
export interface PathObstacle { name: string; half: number; pts: Array<[number, number]> }

/** Radius of flat ground around a tree (outside it the snow mound height is zero). */
export const TREE_FLAT_RADIUS = 7.45 * 1.0

function treeFootprint(scale: number) {
  // foliage bough tips reach 1.12 × the tier rim; keep a little air beyond them
  return 5.7 * 1.12 * scale + 0.35
}

// ── lamps, snowman, signpost, candy canes, bushes (scene/Props.tsx) ────────────
const LAMPS: Array<[number, number]> = [[-3.9, 17.6], [3.6, 18.0], [-7.4, 13.0], [12.4, 18.2], [-11.8, 11.6], [7.6, 18.3]]
const CANES: Array<[number, number]> = [[2.9, 19.2], [-2.3, 19.6], [-6.6, 10.4], [-8.7, 14.5]]
const BUSHES: Array<[number, number, number]> = [
  [-11.4, 11.4, 0.85], [-13.0, 9.6, 0.65], [12.2, 10.6, 0.8], [15.4, 10.0, 0.7], [-7.9, 9.4, 0.6], [-9.2, 15.4, 0.72],
  [-16.8, 12.6, 0.9], [17.4, 12.8, 0.86], [-6.2, -8.0, 0.8], [6.8, -8.2, 0.84], [15.8, -1.0, 0.7], [-16.4, -6.4, 0.74],
  [1.8, 19.8, 0.62], [-5.2, 20.4, 0.7], [10.4, 19.4, 0.66], [-18.8, 5.2, 0.8],
]
const FENCES: Array<[[number, number], [number, number]]> = [
  [[-11.8, 15.8], [-20.6, 11.2]], [[12.6, 16.0], [21.6, 11.4]], [[-22.8, 9.2], [-25.6, 1.6]], [[23.6, 9.4], [26.4, 2.2]],
]

/** Base flag (scene/BaseFlag.tsx). Stands at the right edge of the clearing beside cottage 2, where the cloth never covers the main trees or characters in the hero views; the pole + pedestal stand here. */
export const BASE_FLAG = { pos: [20.0, 0, 2.5] as [number, number, number], yaw: 0.3, poleR: 0.6 }

/** Firework pack (scene/Fireworks.tsx). Sits on the open snow just west of the main path, directly across from David Tso (p24) — close enough to read as his neighbour, with the path and clear snow keeping them apart, and clear of every character and prop. */
export const FIREWORK_PACK = { pos: [-4.55, 0, 9.75] as [number, number, number], yaw: 0.45, r: 0.7 }

// ── Santa's corner: santa + sleigh + three reindeer (scene/SantaScene.tsx) ─────
const SANTA_YAW = ANCHORS.santa.yaw
function santaLocal(lx: number, lz: number): [number, number] {
  const c = Math.cos(SANTA_YAW), s = Math.sin(SANTA_YAW)
  return [ANCHORS.santa.pos[0] + lx * c + lz * s, ANCHORS.santa.pos[2] - lx * s + lz * c]
}
const SLEIGH = santaLocal(-2.15, 2.25)
const REINDEER = [santaLocal(-0.86, 3.9), santaLocal(0.0, 4.32), santaLocal(0.86, 3.86)]

// ── paths (scene/Ground.tsx) ────────────────────────────────────────────────────
export const PATHS: PathObstacle[] = [
  { name: 'main path', half: 0.95, pts: [[4.35, 28.3], [3.85, 26.9], [3.35, 25.55], [2.6, 23.5], [1.4, 20.2], [0.2, 17.4], [-0.4, 14.8], [-1.2, 12.3], [-2.4, 10.1], [-1.6, 8.3], [-0.4, 7.4]] },
  { name: 'mailbox branch', half: 0.625, pts: [[-0.4, 14.8], [1.3, 15.2], [3.0, 15.5], [4.6, 15.9], [5.9, 16.5], [7.5, 16.65], [9.0, 16.6], [9.5, 16.0], [9.45, 15.1], [9.8, 14.35], [10.4, 13.85], [11.3, 13.6], [12.1, 13.35], [12.7, 12.85], [13.2, 12.5]] },
  { name: 'sleigh branch', half: 0.65, pts: [[-1.2, 12.3], [0.6, 11.8], [2.2, 11.65], [3.6, 11.9]] },
]

export const VILLAGE = {
  circles: [
    // trees (foliage tips + air) and the ground zone of their snow mounds
    ...TREES.map((t) => ({ x: t.position[0], z: t.position[2], r: treeFootprint(t.scale), label: `${t.shortName} foliage` })),
    // lamp posts
    ...LAMPS.map(([x, z], i) => ({ x, z, r: 0.5, label: `lamp ${i + 1}` })),
    // snowman, signpost, candy canes + the extra snowmen (data/props.ts)
    { x: ANCHORS.snowman.pos[0], z: ANCHORS.snowman.pos[2], r: 0.95, label: 'snowman' },
    ...EXTRA_SNOWMEN.map((s, i) => ({ x: s.x, z: s.z, r: 1.3 * s.scale + 0.08, label: `snowman ${i + 2}` })),
    { x: 11.5, z: 15.6, r: 1.15, label: 'wishes signpost' },
    ...CANES.map(([x, z], i) => ({ x, z, r: 0.38, label: `candy cane ${i + 1}` })),
    // bushes
    ...BUSHES.map(([x, z, s], i) => ({ x, z, r: s * 1.12 + 0.12, label: `bush ${i + 1}` })),
    // framing pines
    ...PINE_SPOTS.map(([x, z, h], i) => ({ x, z, r: 2.35 * (h / 8) + 0.2, label: `pine ${i + 1}` })),
    // mailbox + Base flag pole
    { x: ANCHORS.mailbox.pos[0], z: ANCHORS.mailbox.pos[2], r: 1.05, label: 'mailbox' },
    { x: BASE_FLAG.pos[0], z: BASE_FLAG.pos[2], r: BASE_FLAG.poleR + 0.25, label: 'Base flag' },
    { x: FIREWORK_PACK.pos[0], z: FIREWORK_PACK.pos[2], r: FIREWORK_PACK.r, label: 'firework pack' },
    // village entrance gate posts (scene/VillageExtras.tsx) + the community campfire ring
    ...VILLAGE_GATE_POSTS.map((p, i) => ({ x: p.x, z: p.z, r: 0.4, label: `gate post ${i + 1}` })),
    { x: CAMPFIRE.x, z: CAMPFIRE.z, r: CAMPFIRE.r, label: 'campfire' },
    // Santa and his reindeer
    { x: ANCHORS.santa.pos[0], z: ANCHORS.santa.pos[2], r: 1.0, label: 'Santa' },
    ...REINDEER.map(([x, z], i) => ({ x, z, r: i === 1 ? 0.95 : 0.85, label: `reindeer ${i + 1}` })),
  ] as CircleObstacle[],
  boxes: [
    // cottages (3.8 × 3.1 walls + roof overhang)
    ...ANCHORS.cottages.map((c, i) => ({ x: c.pos[0], z: c.pos[2], hx: 2.35, hz: 2.5, yaw: c.yaw, label: `cottage ${i + 1}` })),
    // sleigh (local 1.5 × 2.6, scaled 0.86, rotated 0.42 inside Santa's group)
    { x: SLEIGH[0], z: SLEIGH[1], hx: 0.85, hz: 1.3, yaw: SANTA_YAW + 0.42, label: 'sleigh' },
    // snow-covered benches (data/props.ts)
    ...BENCHES.map((b, i) => ({ x: b.x, z: b.z, hx: 1.0, hz: 0.42, yaw: b.yaw, label: `bench ${i + 1}` })),
    // Christmas market stall + the benches ringing the campfire (scene/VillageExtras.tsx)
    { x: CHRISTMAS_STALL.x, z: CHRISTMAS_STALL.z, hx: CHRISTMAS_STALL.hx, hz: CHRISTMAS_STALL.hz, yaw: CHRISTMAS_STALL.yaw, label: 'christmas stall' },
    ...CAMPFIRE_SEATS.map((b, i) => ({ x: b.x, z: b.z, hx: 1.0, hz: 0.42, yaw: b.yaw, label: `campfire bench ${i + 1}` })),
    // scattered small gifts (data/gifts.ts)
    ...SCATTER_GIFTS.map((g, i) => {
      const c = Math.abs(Math.cos(g.rotY)), s = Math.abs(Math.sin(g.rotY))
      return {
        x: g.x, z: g.z,
        hx: 0.5 * (g.w * 1.12 * c + g.d * 1.12 * s) + 0.04,
        hz: 0.5 * (g.w * 1.12 * s + g.d * 1.12 * c) + 0.04,
        yaw: g.rotY,
        label: `scatter gift ${i + 1}`,
      }
    }),
    // gifts around the main tree (rotated boxes incl. lid overhang)
    ...GIFT_SPECS.map((g, i) => {
      const x = Math.sin(g.angle) * g.radius, z = Math.cos(g.angle) * g.radius
      const c = Math.abs(Math.cos(g.rotY)), s = Math.abs(Math.sin(g.rotY))
      return {
        x, z,
        hx: 0.5 * (g.w * 1.12 * c + g.d * 1.12 * s) + 0.05,
        hz: 0.5 * (g.w * 1.12 * s + g.d * 1.12 * c) + 0.05,
        yaw: g.rotY,
        label: `gift ${i + 1}`,
      }
    }),
  ] as BoxObstacle[],
  segments: FENCES.map(([a, b], i) => ({ x0: a[0], z0: a[1], x1: b[0], z1: b[1], r: 0.38, label: `fence ${i + 1}` })) as SegmentObstacle[],
}

export interface Hit { label: string; depth: number }

function distToBox(px: number, pz: number, b: BoxObstacle): number {
  const dx = px - b.x, dz = pz - b.z
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw)
  // inverse of three.js rotation.y: local = R(−yaw) · d
  const lx = dx * c - dz * s
  const lz = dx * s + dz * c
  const ox = Math.max(0, Math.abs(lx) - b.hx)
  const oz = Math.max(0, Math.abs(lz) - b.hz)
  return Math.hypot(ox, oz)
}

function distToSegment(px: number, pz: number, s: SegmentObstacle): number {
  const vx = s.x1 - s.x0, vz = s.z1 - s.z0
  const t = Math.max(0, Math.min(1, ((px - s.x0) * vx + (pz - s.z0) * vz) / (vx * vx + vz * vz)))
  return Math.hypot(px - (s.x0 + vx * t), pz - (s.z0 + vz * t))
}

export function distToPath(px: number, pz: number, path: PathObstacle): number {
  let best = Infinity
  for (let i = 0; i < path.pts.length - 1; i++) {
    const [x0, z0] = path.pts[i], [x1, z1] = path.pts[i + 1]
    best = Math.min(best, distToSegment(px, pz, { x0, z0, x1, z1, r: 0, label: path.name }))
  }
  return best
}

/**
 * Everything a character of footprint radius `r` at (x, z) would overlap.
 * `depth` > 0 means penetration (world units).
 */
export function overlapsAt(x: number, z: number, r: number, pathSlack = 0.4): Hit[] {
  const hits: Hit[] = []
  for (const c of VILLAGE.circles) {
    const depth = r + c.r - Math.hypot(x - c.x, z - c.z)
    if (depth > 0) hits.push({ label: c.label, depth })
  }
  for (const b of VILLAGE.boxes) {
    const depth = r - distToBox(x, z, b)
    if (depth > 0) hits.push({ label: b.label, depth })
  }
  for (const s of VILLAGE.segments) {
    const depth = r + s.r - distToSegment(x, z, s)
    if (depth > 0) hits.push({ label: s.label, depth })
  }
  for (const p of PATHS) {
    const depth = p.half + r * pathSlack - distToPath(x, z, p)
    if (depth > 0) hits.push({ label: p.name, depth })
  }
  return hits.sort((a, b) => b.depth - a.depth)
}

/** Ground height under a point (main-tree snow mound + community-tree mounds). */
export function groundHeightAt(x: number, z: number): number {
  let y = snowMoundY(Math.hypot(x, z))
  for (const t of TREES) {
    if (t.main) continue
    const R = 8 * t.scale
    const d = Math.hypot(x - t.position[0], z - t.position[2])
    if (d < R) y = Math.max(y, -0.5 * t.scale + 0.15 * Math.sqrt(R * R - d * d))
  }
  return Math.max(0, y)
}
