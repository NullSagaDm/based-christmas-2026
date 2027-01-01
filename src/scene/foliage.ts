// Organic, hand-crafted looking Christmas tree geometry (Phase 1.1).
//
// Instead of stacked cones every branch tier is built from many individual
// "bough pads" (a drooping, leaf-shaped frond mesh) whose length, droop, width,
// tint and angle vary per branch. Side sprays and tucked filler fronds give the
// silhouette a feathery, detailed edge; snow pads rest on a third of the boughs.
// Everything is rendered with InstancedMesh (one frond geometry → one draw call
// per tree for the whole foliage).

import * as THREE from 'three'
import { TIERS, type TreeTier } from '../lib/tree'
import { hashString, mulberry32 } from '../lib/rng'

export interface FrondPalette {
  base: string
  mid: string
  tip: string
  top?: string
}

/** One drooping bough pad: grows along +Z (0..1), width along X, thickness along Y. */
export function makeFrondGeometry(segL = 6, segR = 6, palette?: FrondPalette): THREE.BufferGeometry {
  const pos: number[] = []
  const col: number[] = []
  const idx: number[] = []
  const cBase = new THREE.Color(palette?.base ?? '#0f4731')
  const cMid = new THREE.Color(palette?.mid ?? '#1e784c')
  const cTip = new THREE.Color(palette?.tip ?? '#46b56e')
  const cTop = new THREE.Color(palette?.top ?? '#86d89a')
  const c = new THREE.Color()
  for (let i = 0; i <= segL; i++) {
    const t = i / segL
    const prof = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.62)), 0.8) * (1 - 0.16 * t) + 0.035
    const halfW = 0.5 * prof
    const halfT = 0.5 * prof * 0.5
    const yc = -0.24 * t * t
    for (let j = 0; j < segR; j++) {
      const a = (j / segR) * Math.PI * 2
      const top = Math.sin(a)
      pos.push(Math.cos(a) * halfW, yc + top * halfT, t)
      if (t < 0.45) c.copy(cBase).lerp(cMid, t / 0.45)
      else c.copy(cMid).lerp(cTip, (t - 0.45) / 0.55)
      if (top > 0) c.lerp(cTop, top * 0.26)
      col.push(c.r, c.g, c.b)
    }
  }
  for (let i = 0; i < segL; i++) {
    for (let j = 0; j < segR; j++) {
      const a = i * segR + j
      const b = i * segR + ((j + 1) % segR)
      const c2 = a + segR
      const d = b + segR
      idx.push(a, c2, b, b, c2, d)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

export interface FrondInstance {
  start: [number, number, number]
  end: [number, number, number]
  width: number
  thickness: number
  color: THREE.Color
}

export interface SnowPadInstance {
  pos: [number, number, number]
  rotY: number
  rotX: number
  scale: [number, number, number]
}

export interface FoliagePlan {
  fronds: FrondInstance[]
  snow: SnowPadInstance[]
}

// Phase 1.2 art direction: richer, brighter greens — deep pine in the shade, sunlit
// emerald on the upper faces — so the foliage reads as a lush tree instead of a dark mass.
const GREENS = ['#1d7449', '#237d4f', '#288a59', '#1b6c46', '#2e935c', '#196342', '#33905a', '#24764e'].map((c) => new THREE.Color(c))
const GREENS_WARM = ['#3a9052', '#419a56', '#4b9a4e', '#35905a', '#52a65f'].map((c) => new THREE.Color(c))
const GREENS_DARK = ['#15563c', '#175d40', '#195f3e', '#13513a'].map((c) => new THREE.Color(c))

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

/** Build the deterministic foliage plan for one tree. */
export function planFoliage(seed: string, tiers: TreeTier[] = TIERS): FoliagePlan {
  const rng = mulberry32(hashString(seed))
  const fronds: FrondInstance[] = []
  const snow: SnowPadInstance[] = []
  const nTiers = tiers.length

  for (const tier of tiers) {
    const k = tier.index / Math.max(1, nTiers - 1)
    const N = tier.branches
    const span = tier.rimR - tier.topR
    for (let b = 0; b < N; b++) {
      const angle = tier.phase + ((b + (rng() - 0.5) * 0.22) / N) * Math.PI * 2
      const lenK = 0.9 + rng() * 0.22
      const startR = tier.topR + span * (0.04 + rng() * 0.05)
      const startY = tier.topY - (tier.topY - tier.rimY) * (0.08 + rng() * 0.07)
      const endR = Math.max(tier.topR + 0.2, tier.rimR * lenK)
      const endY = tier.rimY - 0.14 - rng() * 0.3
      const len = Math.hypot(endR - startR, endY - startY)
      // Narrower pads toward the crown so the top tiers stay a delicate, feathery spire
      // instead of a fat clump — ornaments and the star then sit snugly on the crown.
      const crownCap = Math.max(0.3, tier.rimR * 0.6 + 0.1)
      const width = Math.min(2.3, Math.max(0.22, len * 0.5), crownCap) * (0.86 + rng() * 0.3)
      const thickness = width * 0.4

      const pick = (arr: THREE.Color[]) => arr[Math.floor(rng() * arr.length) % arr.length]
      // lower / middle tiers: rich deep greens; crown catches a little more light
      const baseCol = k > 0.72 && rng() < 0.55 ? pick(GREENS_WARM) : pick(GREENS)
      const col = baseCol.clone().multiplyScalar(0.9 + rng() * 0.22 + k * 0.12)

      const sx = Math.sin(angle) * startR
      const sz = Math.cos(angle) * startR
      const ex = Math.sin(angle) * endR
      const ez = Math.cos(angle) * endR
      fronds.push({ start: [sx, startY, sz], end: [ex, endY, ez], width, thickness, color: col })

      // two side sprays make the branch tip feathered
      for (const sgn of [-1, 1]) {
        const a2 = angle + sgn * (0.2 + rng() * 0.14)
        const f = 0.42 + rng() * 0.1
        const r0 = lerp(startR, endR, f)
        const y0 = lerp(startY, endY, f) + 0.05
        const r1 = endR * (0.92 + rng() * 0.1)
        const y1 = endY + 0.05 + rng() * 0.14
        fronds.push({
          start: [Math.sin(angle) * r0, y0, Math.cos(angle) * r0],
          end: [Math.sin(a2) * r1, y1, Math.cos(a2) * r1],
          width: width * (0.55 + rng() * 0.12),
          thickness: thickness * 0.86,
          color: col.clone().multiplyScalar(0.92 + rng() * 0.14),
        })
      }

      // tucked upper filler so the tier reads as a full, soft bough
      if (span > 0.5) {
        const a3 = angle + ((b % 2 === 0 ? 1 : -1) * Math.PI) / N
        const r0 = tier.topR * 0.7
        const r1 = lerp(tier.topR, tier.rimR, 0.58 + rng() * 0.1)
        const y0 = tier.topY - 0.25
        const y1 = tier.topY - (tier.topY - tier.rimY) * (0.62 + rng() * 0.1)
        fronds.push({
          start: [Math.sin(a3) * r0, y0, Math.cos(a3) * r0],
          end: [Math.sin(a3) * r1, y1, Math.cos(a3) * r1],
          width: width * 0.58,
          thickness: thickness * 0.8,
          color: pick(GREENS_DARK).clone().multiplyScalar(0.9 + rng() * 0.2),
        })
      }

      // stylised snow dusting resting on some upper boughs (kept subtle and small)
      if (tier.index >= 2 && rng() < 0.2) {
        const f = 0.58 + rng() * 0.2
        // follow the bough: pitch matches the droop, height sits on the bough's upper surface
        const pitch = Math.atan2(startY - endY, Math.hypot(ex - sx, ez - sz))
        const prof = Math.pow(Math.sin(Math.PI * Math.pow(f, 0.62)), 0.8) * (1 - 0.16 * f) + 0.035
        const surface = 0.25 * prof * thickness - 0.24 * f * f * thickness * Math.cos(pitch)
        snow.push({
          pos: [lerp(sx, ex, f), lerp(startY, endY, f) + surface + 0.035, lerp(sz, ez, f)],
          rotY: angle,
          rotX: pitch * (0.8 + rng() * 0.15),
          scale: [width * (0.15 + rng() * 0.06), 0.045 + rng() * 0.02, Math.max(0.18, len * (0.15 + rng() * 0.05))],
        })
      }
    }
  }
  return { fronds, snow }
}

const _m = new THREE.Matrix4()
const _x = new THREE.Vector3()
const _y = new THREE.Vector3()
const _z = new THREE.Vector3()
const _s = new THREE.Vector3()
const _p = new THREE.Vector3()
const UP = new THREE.Vector3(0, 1, 0)
const ALT = new THREE.Vector3(1, 0, 0)

/** Compose the instance matrices for a foliage plan (origin = trunk base). */
export function applyFoliagePlan(plan: FoliagePlan, frondMesh: THREE.InstancedMesh, snowMesh: THREE.InstancedMesh | null) {
  plan.fronds.forEach((f, i) => {
    _p.set(f.start[0], f.start[1], f.start[2])
    _z.set(f.end[0] - f.start[0], f.end[1] - f.start[1], f.end[2] - f.start[2])
    const len = Math.max(0.01, _z.length())
    _z.multiplyScalar(1 / len)
    _x.crossVectors(UP, _z)
    if (_x.lengthSq() < 1e-4) _x.copy(ALT)
    _x.normalize()
    _y.crossVectors(_z, _x).normalize()
    _m.makeBasis(_x.multiplyScalar(f.width), _y.multiplyScalar(f.thickness), _z.multiplyScalar(len))
    _m.setPosition(_p)
    frondMesh.setMatrixAt(i, _m)
    frondMesh.setColorAt(i, f.color)
  })
  frondMesh.instanceMatrix.needsUpdate = true
  if (frondMesh.instanceColor) frondMesh.instanceColor.needsUpdate = true
  frondMesh.computeBoundingSphere()

  if (snowMesh) {
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    plan.snow.forEach((s, i) => {
      e.set(s.rotX, s.rotY, 0, 'YXZ')
      q.setFromEuler(e)
      _p.set(s.pos[0], s.pos[1], s.pos[2])
      _s.set(s.scale[0], s.scale[1], s.scale[2])
      _m.compose(_p, q, _s)
      snowMesh.setMatrixAt(i, _m)
    })
    snowMesh.instanceMatrix.needsUpdate = true
    snowMesh.computeBoundingSphere()
  }
}

/** A twisting ribbon band wrapped around the tree silhouette. */
export function buildRibbonGeometry(
  radiusAt: (y: number) => number,
  yFrom: number,
  yTo: number,
  turns: number,
  width: number,
  phase: number,
  segs = 240,
  colors: [string, string, string] = ['#c8202e', '#ffd166', '#c8202e'],
): THREE.BufferGeometry {
  const cols = colors.map((c) => new THREE.Color(c))
  const pos: number[] = []
  const col: number[] = []
  const idx: number[] = []
  const nAcross = 4
  for (let i = 0; i <= segs; i++) {
    const u = i / segs
    const y = yFrom + (yTo - yFrom) * u
    const a = phase + u * turns * Math.PI * 2
    const r = radiusAt(y) + 0.16
    const cx = Math.sin(a) * r
    const cz = Math.cos(a) * r
    // tangent direction (azimuthal), tilt the band slightly
    const tx = Math.cos(a)
    const tz = -Math.sin(a)
    const w = width * (0.82 + 0.18 * Math.sin(u * 34))
    for (let j = 0; j < nAcross; j++) {
      const f = j / (nAcross - 1) - 0.5
      pos.push(cx + tx * f * 2 * w, y + f * 0.05, cz + tz * f * 2 * w)
      const c = j === 0 || j === nAcross - 1 ? cols[0] : cols[1]
      col.push(c.r, c.g, c.b)
    }
    if (i < segs) {
      for (let j = 0; j < nAcross - 1; j++) {
        const a0 = i * nAcross + j
        const b0 = (i + 1) * nAcross + j
        idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
