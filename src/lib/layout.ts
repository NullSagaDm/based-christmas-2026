// Ornament placement planner (Phase 1.2) — geometry-aware, surface-anchored slots.
//
// Phase 1.1 placed ornaments on mathematical rings derived from the tier cone
// (`rimR * 0.94`, `rimY - drop`). The organic foliage, however, is built from
// hundreds of drooping bough pads that reach past the cone, so many ornaments
// ended up buried inside the branches (only a ribbon or half a picture showed).
//
// This planner uses the *actual* foliage plan (the same `planFoliage` output the
// renderer instances) as a collision proxy:
//   • every slot is tested against every bough pad (tapered ellipse bodies),
//     the ribbon wraps, the bead garland and the fairy-light strands,
//   • a slot is only accepted when the ornament's whole sphere clears the
//     foliage and the boughs, and when it has a clear line of sight outward
//     along (and ±14° either side of, and 12° above) its radial direction —
//     i.e. the profile picture is visually accessible from outside the tree,
//   • the ring sits at each tier just below the rim where the bough pads droop,
//     pushed outward to the first free radius, so ornaments hang at the bough
//     tips just like on a real tree,
//   • slot k is ALWAYS the same spot (the table only depends on the geometry),
//     so adding ornaments never moves an existing one,
//   • the table is filled round-robin across tiers, each tier ordered by a
//     golden-ratio sequence, so partially filled trees still look evenly
//     decorated.
// Tree capacity = length of the table. A village planner fills tree 1, then
// tree 2, then tree 3 … so new community trees appear automatically.

import { TREE_GARLAND, TREE_RIBBONS, TIERS, TREE_LIGHTS_RIG, envelopeRadiusAt } from './tree'
import { planFoliage, type FrondInstance } from '../scene/foliage'

export interface OrnamentSlot {
  id: number
  tier: number
  /** Azimuth around the tree (0 = +Z, the default camera side). */
  angle: number
  /** Distance from the tree axis. */
  radius: number
  /** Final centre height of the ornament. */
  y: number
  /** Where the hook / string of the ornament ends on the bough. */
  attachY: number
  attachRadius: number
  /** Ornament radius (world units at tree scale 1). */
  size: number
  /** Kept for save-data compatibility: 0 = outer surface ring. */
  layer: number
}

/** Radius of a community ornament in tree-local units (same for every ornament → stable). */
export const COMMUNITY_ORNAMENT_SIZE = 0.37
/** Minimum centre spacing of two ornaments on the same ring, in ornament radii. */
const MIN_GAP_FACTOR = 2.18
/** Extra air kept between the ornament surface and any bough / garland / light. */
const SURFACE_PAD = 0.075
/** Ring height below the tier rim (where that tier's bough pads droop). */
const RING_DROP = 0.16
const RADIUS_STEP = 0.03
/** Tiers whose rings are skipped (tier 0 hangs behind the gift ring / tree signs). */
const DEFAULT_SKIP_TIERS = [0]

// ── foliage collision proxy ─────────────────────────────────────────────────────
interface FrondProxy {
  sx: number; sy: number; sz: number
  ax: number; ay: number; az: number // along the bough (start → tip)
  bx: number; by: number; bz: number // width axis
  ux: number; uy: number; uz: number // thickness axis ("up" of the pad)
  len: number; width: number; thickness: number
  yMin: number; yMax: number
}

const BUCKET = 0.5

interface FrondField {
  fronds: FrondProxy[]
  /** coarse Y buckets → frond indices that can touch that height band */
  buckets: number[][]
  yBase: number
}

const fieldCache = new Map<string, FrondField>()

function makeProxy(f: FrondInstance): FrondProxy {
  let zx = f.end[0] - f.start[0], zy = f.end[1] - f.start[1], zz = f.end[2] - f.start[2]
  const len = Math.max(0.01, Math.hypot(zx, zy, zz))
  zx /= len; zy /= len; zz /= len
  // x = UP × z, y = z × x  (identical to applyFoliagePlan in scene/foliage.ts)
  let xx = zz, xy = 0, xz = -zx
  const xl = Math.hypot(xx, xy, xz)
  if (xl < 0.01) { xx = 1; xy = 0; xz = 0 } else { xx /= xl; xy /= xl; xz /= xl }
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx
  const padY = f.width * 0.42 + 0.25
  return {
    sx: f.start[0], sy: f.start[1], sz: f.start[2],
    ax: zx, ay: zy, az: zz,
    bx: xx, by: xy, bz: xz,
    ux: yx, uy: yy, uz: yz,
    len, width: f.width, thickness: f.thickness,
    yMin: Math.min(f.start[1], f.end[1]) - padY,
    yMax: Math.max(f.start[1], f.end[1]) + padY,
  }
}

function frondField(foliageSeed: string): FrondField {
  let ff = fieldCache.get(foliageSeed)
  if (ff) return ff
  const plan = planFoliage(foliageSeed)
  const fronds = plan.fronds.map(makeProxy)
  let lo = Infinity, hi = -Infinity
  for (const f of fronds) { lo = Math.min(lo, f.yMin); hi = Math.max(hi, f.yMax) }
  const yBase = Math.floor(lo / BUCKET) * BUCKET - BUCKET
  const n = Math.ceil((hi - yBase) / BUCKET) + 2
  const buckets: number[][] = Array.from({ length: n }, () => [])
  fronds.forEach((f, i) => {
    const b0 = Math.max(0, Math.floor((f.yMin - yBase) / BUCKET))
    const b1 = Math.min(n - 1, Math.floor((f.yMax - yBase) / BUCKET))
    for (let b = b0; b <= b1; b++) buckets[b].push(i)
  })
  ff = { fronds, buckets, yBase }
  fieldCache.set(foliageSeed, ff)
  return ff
}

/**
 * Signed distance (negative = inside) from a point to one bough pad.
 * The pad is the exact tapered ellipse body the renderer instances:
 * profile(t) = sin(π·t^0.62)^0.8 · (1 − 0.16t) + 0.035, half-width = 0.5·prof·width,
 * half-thickness = 0.25·prof·thickness, centreline droop = −0.24·t²·thickness.
 */
function frondSdf(f: FrondProxy, x: number, y: number, z: number): number {
  const dx = x - f.sx, dy = y - f.sy, dz = z - f.sz
  const lz = dx * f.ax + dy * f.ay + dz * f.az
  if (lz <= 0) return Math.sqrt(dx * dx + dy * dy + dz * dz)
  if (lz >= f.len) {
    const k = 0.24 * f.thickness
    const tx = dx - f.ax * f.len + f.ux * k
    const ty = dy - f.ay * f.len + f.uy * k
    const tz = dz - f.az * f.len + f.uz * k
    return Math.sqrt(tx * tx + ty * ty + tz * tz)
  }
  const t = lz / f.len
  const prof = profAt(t)
  const halfW = 0.5 * prof * f.width
  const halfT = 0.25 * prof * f.thickness
  const lx = dx * f.bx + dy * f.by + dz * f.bz
  const ly = dx * f.ux + dy * f.uy + dz * f.uz + 0.24 * t * t * f.thickness
  const ex = lx / halfW, ey = ly / halfT
  const g2 = (ex / halfW) * (ex / halfW) + (ey / halfT) * (ey / halfT)
  const rho = Math.sqrt(ex * ex + ey * ey)
  if (g2 < 1e-12) return -halfT
  // first-order distance to the ellipse surface: (rho − 1) / |∇rho|, with |∇rho| = g / rho
  return ((rho - 1) * rho) / Math.sqrt(g2)
}

// bough profile lookup (prof(t) for t ∈ [0,1], 64 linear segments) — avoids Math.pow in the hot loop
const PROF_N = 64
const PROF = new Float64Array(PROF_N + 1)
for (let i = 0; i <= PROF_N; i++) {
  const t = i / PROF_N
  PROF[i] = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.8) * (1 - 0.16 * t) + 0.035
}
function profAt(t: number): number {
  const f = t * PROF_N
  const i = f | 0
  const a = PROF[i]
  return a + (PROF[Math.min(PROF_N, i + 1)] - a) * (f - i)
}

/** Smallest signed distance from a point to a list of frond indices. */
function sdfList(ff: FrondField, list: number[], x: number, y: number, z: number): number {
  let best = Infinity
  for (let i = 0; i < list.length; i++) {
    const d = frondSdf(ff.fronds[list[i]], x, y, z)
    if (d < best) best = d
  }
  return best
}

// scratch buffers reused per query
const stamp = new Int32Array(4096)
let stampId = 0
const nearIdx: number[] = []

function collectNear(ff: FrondField, y: number, reach: number) {
  stampId++
  nearIdx.length = 0
  const b0 = Math.max(0, Math.floor((y - reach - ff.yBase) / BUCKET))
  const b1 = Math.min(ff.buckets.length - 1, Math.floor((y + reach - ff.yBase) / BUCKET))
  for (let b = b0; b <= b1; b++) {
    const list = ff.buckets[b]
    for (let i = 0; i < list.length; i++) {
      const idx = list[i]
      if (stamp[idx] === stampId) continue
      stamp[idx] = stampId
      const f = ff.fronds[idx]
      if (y + reach < f.yMin || y - reach > f.yMax) continue
      nearIdx.push(idx)
    }
  }
}

/** Smallest signed distance from the point to any bough pad near height y. */
function foliageSdfNear(ff: FrondField, x: number, y: number, z: number, reach: number): number {
  collectNear(ff, y, reach)
  let best = Infinity
  for (let i = 0; i < nearIdx.length; i++) {
    const d = frondSdf(ff.fronds[nearIdx[i]], x, y, z)
    if (d < best) best = d
  }
  return best
}

// ── ribbon / garland / light obstacle model ────────────────────────────────────
interface RibbonSample { y: number; a: number; r: number; half: number }
interface DecorObstacles {
  ribbons: RibbonSample[]
  points: Array<{ x: number; y: number; z: number; r: number }>
}

let decorObstaclesCache: DecorObstacles | null = null
function decorObstacles(): DecorObstacles {
  if (decorObstaclesCache) return decorObstaclesCache
  const ribbons: RibbonSample[] = []
  for (const rb of TREE_RIBBONS) {
    const n = 460
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const y = rb.yFrom + (rb.yTo - rb.yFrom) * u
      const a = rb.phase + u * rb.turns * Math.PI * 2
      const r = envelopeRadiusAt(y) + 0.16
      const half = rb.width * (0.82 + 0.18 * Math.sin(u * 34))
      ribbons.push({ y, a, r, half })
    }
  }
  const points: DecorObstacles['points'] = []
  // golden bead garland (same formula as BeadGarland in scene/Trees.tsx)
  const gn = 240
  for (let i = 0; i < gn; i++) {
    const u = i / (gn - 1)
    const y = TREE_GARLAND.yFrom + (TREE_GARLAND.yTo - TREE_GARLAND.yFrom) * u
    const a = TREE_GARLAND.phase + u * TREE_GARLAND.turns * Math.PI * 2
    const swag = Math.abs(Math.sin(u * Math.PI * 12)) * 0.28
    const r = envelopeRadiusAt(y) + 0.24 + swag * 0.25
    points.push({ x: Math.sin(a) * r, y: y - swag * 0.5, z: Math.cos(a) * r, r: 0.095 })
  }
  // fairy-light strands (TreeLights): four spirals just above the envelope
  const strands = TREE_LIGHTS_RIG.strands
  const per = 60
  for (let s = 0; s < strands; s++) {
    for (let i = 0; i < per; i++) {
      const t = i / (per - 1)
      const y = TREE_LIGHTS_RIG.yMin + t * (TREE_LIGHTS_RIG.yMax - TREE_LIGHTS_RIG.yMin)
      const a = t * TREE_LIGHTS_RIG.turns * Math.PI * 2 + (s * Math.PI * 2) / strands + 0.4
      const r = envelopeRadiusAt(y) + 0.2
      points.push({ x: Math.sin(a) * r, y, z: Math.cos(a) * r, r: 0.06 })
    }
  }
  decorObstaclesCache = { ribbons, points }
  return decorObstaclesCache
}

function wrapAngle(a: number): number {
  let x = a % (Math.PI * 2)
  if (x > Math.PI) x -= Math.PI * 2
  if (x < -Math.PI) x += Math.PI * 2
  return x
}

function clearOfDecor(d: DecorObstacles, angle: number, y: number, r: number, size: number): boolean {
  for (const s of d.ribbons) {
    const dy = y - s.y
    if (dy > size + 0.25 || dy < -size - 0.25) continue
    const arc = Math.abs(wrapAngle(angle - s.a)) * s.r
    const lat = Math.max(0, arc - s.half)
    const dr = r - s.r
    if (dr * dr + lat * lat + dy * dy < (size + 0.14) * (size + 0.14)) return false
  }
  const x = Math.sin(angle) * r, z = Math.cos(angle) * r
  for (const p of d.points) {
    const dy = y - p.y
    const rr = size + p.r + 0.07
    if (dy > rr || dy < -rr) continue
    const dx = x - p.x, dz = z - p.z
    if (dx * dx + dy * dy + dz * dz < rr * rr) return false
  }
  return true
}

// ── slot search ─────────────────────────────────────────────────────────────────
const SIGHT_STEP = 0.08
const SIGHT_REACH = 1.75

/** The ornament sphere must clear every bough pad in the local frond list. */
function clearanceOK(ff: FrondField, near: number[], x: number, y: number, z: number, size: number): boolean {
  return sdfList(ff, near, x, y, z) >= size + SURFACE_PAD
}

/**
 * Unobstructed line of sight from outside the tree to the ornament (several rays).
 * Only fronds in `near` (the neighbourhood of the slot) can be hit.
 */
function sightOK(ff: FrondField, near: number[], angle: number, y: number, r: number, size: number): boolean {
  const c = Math.cos(0.24), sn = Math.sin(0.24)
  const sa = Math.sin(angle), ca = Math.cos(angle)
  const ce = Math.cos(0.2), se = Math.sin(0.2)
  const dirs: Array<[number, number, number]> = [
    [sa, 0, ca],
    [sa * c + ca * sn, 0, ca * c - sa * sn],
    [sa * c - ca * sn, 0, ca * c + sa * sn],
    [sa * ce, se, ca * ce],
  ]
  const sx = sa * r, sz = ca * r
  for (const [dx, dy, dz] of dirs) {
    for (let d = size + SURFACE_PAD + 0.05; d <= SIGHT_REACH; d += SIGHT_STEP) {
      if (sdfList(ff, near, sx + dx * d, y + dy * d, sz + dz * d) < 0.025) return false
    }
  }
  return true
}

function findFreeRadius(ff: FrondField, decor: DecorObstacles, tier: (typeof TIERS)[number], angle: number, y: number, size: number): number | null {
  const r0 = Math.max(tier.topR + 0.25, tier.rimR * 0.9)
  const r1 = tier.rimR * 1.14 + size * 2.4 + 1.2
  const sx = Math.sin(angle), cz = Math.cos(angle)
  // one neighbourhood query per ring point (the rays and spheres stay inside it)
  collectNear(ff, y, size + SURFACE_PAD + 0.8 + SIGHT_REACH * 0.25)
  const near = nearIdx.slice()
  const tries: number[] = []
  for (let r = r0; r <= r1 + 1e-6; r += 0.08) {
    if (clearanceOK(ff, near, sx * r, y, cz * r, size) && clearOfDecor(decor, angle, y, r, size)) { tries.push(r); break }
  }
  // nothing at the first clear band? keep stepping in case only a further-out band is free
  if (tries.length === 0) {
    for (let r = r0; r <= r1 + 1e-6; r += 0.16) {
      if (clearanceOK(ff, near, sx * r, y, cz * r, size) && clearOfDecor(decor, angle, y, r, size)) { tries.push(r); break }
    }
  }
  for (const coarse of tries) {
    // refine inward to hug the foliage
    let best = coarse
    for (let r = coarse - 0.08 + RADIUS_STEP; r < coarse; r += RADIUS_STEP) {
      if (r < r0) break
      if (clearanceOK(ff, near, sx * r, y, cz * r, size) && clearOfDecor(decor, angle, y, r, size)) { best = r; break }
    }
    for (let r = best; r <= Math.min(r1, best + 0.6) + 1e-6; r += RADIUS_STEP) {
      if (!clearanceOK(ff, near, sx * r, y, cz * r, size) || !clearOfDecor(decor, angle, y, r, size)) continue
      if (sightOK(ff, near, angle, y, r, size)) return Math.round(r * 1000) / 1000
      break
    }
  }
  return null
}

/** Nearest bough upper-surface point above the ornament for a believable hook / string. */
function findAttach(ff: FrondField, angle: number, y: number, r: number, size: number): { y: number; r: number } {
  const topX = Math.sin(angle) * r, topY = y + size + 0.02, topZ = Math.cos(angle) * r
  collectNear(ff, y + size + 0.5, 1.0)
  let bestD = 1.1, bx = 0, by = 0, bz = 0, found = false
  for (let i = 0; i < nearIdx.length; i++) {
    const f = ff.fronds[nearIdx[i]]
    for (let t = 0.08; t <= 1.0001; t += 0.06) {
      const prof = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.8) * (1 - 0.16 * t) + 0.035
      const k = t * f.len - 0.24 * t * t * f.thickness
      const lift = 0.25 * prof * f.thickness * 0.85
      const x = f.sx + f.ax * k + f.ux * lift
      const yy = f.sy + f.ay * k + f.uy * lift
      const z = f.sz + f.az * k + f.uz * lift
      if (yy < topY - 0.04) continue
      const dx = x - topX, dy = yy - topY, dz = z - topZ
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
      if (d < bestD) { bestD = d; bx = x; by = yy; bz = z; found = true }
    }
  }
  if (found) return { y: Math.round(by * 1000) / 1000, r: Math.round(Math.hypot(bx, bz) * 1000) / 1000 }
  // no bough within reach: short ribbon strap leaning in toward the tree
  return { y: Math.round((y + size + 0.36) * 1000) / 1000, r: Math.round((r - 0.22) * 1000) / 1000 }
}

/** Golden-ratio ordering: the first m items are spread evenly around the ring. */
function goldenOrder<T>(ring: T[]): T[] {
  const N = ring.length
  if (N <= 2) return ring.slice()
  const used = new Uint8Array(N)
  const out: T[] = []
  const g = 0.6180339887498949
  for (let j = 0; out.length < N && j < N * 6; j++) {
    const idx = Math.floor(((j * g) % 1) * N) % N
    if (used[idx]) continue
    used[idx] = 1
    out.push(ring[idx])
  }
  for (let i = 0; i < N; i++) if (!used[i]) out.push(ring[i])
  return out
}

export interface SlotFieldOptions {
  /** Tiers to leave empty (default: the bottom rim, hidden by gifts / tree signs). */
  skipTiers?: number[]
  /** Restrict slots to an azimuth window (wrapped radians around +Z). */
  arc?: number
  /** Ring height relative to the tier rim (default −RING_DROP: just under the drooping bough tips). */
  ringOffset?: (tier: (typeof TIERS)[number]) => number
  /** Override the angular density multiplier (diagnostics). */
  density?: number
}

/**
 * All valid, surface-anchored hanging slots for one tree (foliage seed) and ornament size,
 * in fill order (round-robin across tiers, golden-ratio spread inside each tier).
 */
export function planSlotField(foliageSeed: string, size = COMMUNITY_ORNAMENT_SIZE, opts: SlotFieldOptions = {}): OrnamentSlot[] {
  const ff = frondField(foliageSeed)
  const decor = decorObstacles()
  const skip = new Set(opts.skipTiers ?? DEFAULT_SKIP_TIERS)
  const minArc = size * MIN_GAP_FACTOR
  const perTier: OrnamentSlot[][] = []
  for (const tier of TIERS) {
    if (skip.has(tier.index)) { perTier.push([]); continue }
    // spacing is laid out on the ring where the ornaments actually hang (outside the bough tips)
    const refR = Math.max(tier.rimR * 1.08 + size * 0.9, 0.42)
    const N = Math.max(3, Math.floor((Math.PI * 2 * refR * 0.96 * (opts.density ?? 1)) / minArc))
    const phase = tier.index * 0.83 + 0.37
    const y = tier.rimY + (opts.ringOffset ? opts.ringOffset(tier) : -RING_DROP)
    const ring: OrnamentSlot[] = []
    for (let j = 0; j < N; j++) {
      const angle = phase + (j / N) * Math.PI * 2
      if (opts.arc !== undefined && Math.abs(wrapAngle(angle)) > opts.arc) continue
      const radius = findFreeRadius(ff, decor, tier, angle, y, size)
      if (radius == null) continue
      // belt and braces: the rounded radius must still clear the foliage
      if (foliageSdfNear(ff, Math.sin(angle) * radius, y, Math.cos(angle) * radius, size + SURFACE_PAD + 0.6) < size + SURFACE_PAD) continue
      const att = findAttach(ff, angle, y, radius, size)
      ring.push({ id: -1, tier: tier.index, angle, radius, y, attachY: att.y, attachRadius: att.r, size, layer: 0 })
    }
    perTier.push(goldenOrder(ring))
  }
  const out: OrnamentSlot[] = []
  const maxRing = perTier.reduce((m, r) => Math.max(m, r.length), 0)
  for (let k = 0; k < maxRing; k++) {
    for (const ring of perTier) {
      const s = ring[k]
      if (!s) continue
      s.id = out.length
      out.push(s)
    }
  }
  return out
}

/** Centre-to-centre distance between two slots in 3D (tree-local units). */
export function slotDistance(a: { angle: number; radius: number; y: number }, b: { angle: number; radius: number; y: number }): number {
  const dx = Math.sin(a.angle) * a.radius - Math.sin(b.angle) * b.radius
  const dz = Math.cos(a.angle) * a.radius - Math.cos(b.angle) * b.radius
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}

/** True when two ornaments would touch or overlap (margin = extra air between surfaces). */
export function slotsClash(a: OrnamentSlot, b: OrnamentSlot, margin = 0.14): boolean {
  return slotDistance(a, b) < a.size + b.size + margin
}

/** Nearest bough-pad clearance for a slot (diagnostics / verification report). */
export function slotClearance(foliageSeed: string, slot: OrnamentSlot): number {
  const ff = frondField(foliageSeed)
  const x = Math.sin(slot.angle) * slot.radius, z = Math.cos(slot.angle) * slot.radius
  return foliageSdfNear(ff, x, slot.y, z, slot.size + SURFACE_PAD + 0.6) - slot.size
}

/** True when the slot has a clear radial line of sight in the collision model. */
export function slotSightClear(foliageSeed: string, slot: OrnamentSlot): boolean {
  const ff = frondField(foliageSeed)
  collectNear(ff, slot.y, slot.size + SURFACE_PAD + 0.8 + SIGHT_REACH * 0.25)
  return sightOK(ff, nearIdx.slice(), slot.angle, slot.y, slot.radius, slot.size)
}
