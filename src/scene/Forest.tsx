// Forest of stylised pines built from individual drooping boughs — the same organic
// frond language as the main Christmas trees, at a lower detail level and instanced
// across the whole forest (one InstancedMesh for boughs, one for snow pads, one merged
// mesh for trunks and snow mounds).
//
// Nine archetypes keep the forest varied: classic fir, broad wide fir, bushy pine, stocky
// rounded spruce (the wide, full ~30 % of the forest), layered spruce with visible gaps,
// slim spire, young sapling, blue spruce and a wind-leaning tree. Every tree also gets
// per-tree random tiers, branch counts, droop, taper, lean, missing boughs, upturned or
// sagging tips and irregular snow patches.
import { useMemo } from 'react'
import * as THREE from 'three'
import { G, MeshBuilder } from '../lib/geo'
import { rngFor, clamp, lerp } from '../lib/rng'
import { snowSurfaceY } from '../lib/terrain'
import { makeFrondGeometry } from './foliage'
import { PINE_SPOTS } from '../data/props'

type Archetype = 'fir' | 'broad' | 'bushy' | 'stocky' | 'layered' | 'slim' | 'sapling' | 'blue' | 'leaning'
type PaletteKey = 'emerald' | 'deep' | 'blue'

interface ArchSpec {
  tiers: [number, number]
  /** Bough reach at the foot for a height-8 tree (scaled by H/8). */
  baseR: number
  /** Rim radius falloff from foot to crown (smaller = fuller / rounder crown). */
  taper: number
  /** Branches per tier = branchBase + (rim radius in H/8 units) · branchScale. */
  branchBase: number
  branchScale: number
  branchMul: number
  /** Vertical drop of the bough tips as a multiple of the tier spacing (>1 makes tiers overlap). */
  droopK: number
  trunkFrac: number
  filler: number
  side: number
  /** Side sprays per lower bough. */
  sprays: number
  snowChance: number
  palette: PaletteKey | 'mix'
  /** Lateral lean of the axis (H/8 units). > 0.5 also skews bough lengths (wind-swept). */
  lean: number
  wave?: boolean
  tierPow?: number
  height: [number, number]
  /** Frond width multiplier. */
  wMul?: number
  /** Wide, full-bodied archetype (no extra widening needed). */
  wide?: boolean
  /** Chance that a bough turns gently upward instead of drooping. */
  lift?: number
  /** Chance that a branch is skipped altogether (breaks up the silhouette). */
  skip?: number
}

const ARCH: Record<Archetype, ArchSpec> = {
  fir: { tiers: [7, 9], baseR: 2.35, taper: 0.88, branchBase: 4.6, branchScale: 3.4, branchMul: 1.0, droopK: 1.26, trunkFrac: 0.1, filler: 0.5, side: 0.82, sprays: 2, snowChance: 0.52, palette: 'emerald', lean: 0.1, height: [8.5, 13], wMul: 1.04 },
  broad: { tiers: [6, 8], baseR: 3.15, taper: 0.78, branchBase: 5.0, branchScale: 3.5, branchMul: 1.05, droopK: 1.14, trunkFrac: 0.08, filler: 0.58, side: 0.86, sprays: 3, snowChance: 0.56, palette: 'mix', lean: 0.1, height: [7.5, 11.5], wMul: 1.12, wide: true },
  bushy: { tiers: [5, 7], baseR: 3.0, taper: 0.92, branchBase: 4.8, branchScale: 3.4, branchMul: 1.0, droopK: 1.14, trunkFrac: 0.07, filler: 0.58, side: 0.86, sprays: 2, snowChance: 0.56, palette: 'mix', lean: 0.12, height: [6.5, 9.5], wMul: 1.12, wide: true },
  stocky: { tiers: [6, 8], baseR: 2.72, taper: 0.7, branchBase: 4.8, branchScale: 3.4, branchMul: 1.02, droopK: 1.2, trunkFrac: 0.1, filler: 0.56, side: 0.84, sprays: 2, snowChance: 0.54, palette: 'mix', lean: 0.1, height: [8, 11], wMul: 1.1, wide: true },
  layered: { tiers: [6, 8], baseR: 2.2, taper: 0.85, branchBase: 4.6, branchScale: 3.2, branchMul: 0.88, droopK: 0.98, trunkFrac: 0.16, filler: 0.18, side: 0.72, sprays: 2, snowChance: 0.6, palette: 'mix', lean: 0.1, wave: true, lift: 0.22, skip: 0.08, height: [8, 12] },
  slim: { tiers: [9, 11], baseR: 1.62, taper: 0.82, branchBase: 4.2, branchScale: 3.3, branchMul: 1.0, droopK: 1.2, trunkFrac: 0.12, filler: 0.42, side: 0.74, sprays: 2, snowChance: 0.48, palette: 'deep', lean: 0.08, height: [9.5, 14], wMul: 0.94 },
  sapling: { tiers: [6, 7], baseR: 1.68, taper: 0.86, branchBase: 4.4, branchScale: 3.5, branchMul: 1.0, droopK: 1.18, trunkFrac: 0.1, filler: 0.48, side: 0.78, sprays: 2, snowChance: 0.44, palette: 'emerald', lean: 0.08, height: [4.5, 6.5] },
  blue: { tiers: [8, 10], baseR: 2.12, taper: 0.86, branchBase: 4.5, branchScale: 3.4, branchMul: 1.0, droopK: 1.26, trunkFrac: 0.1, filler: 0.5, side: 0.82, sprays: 2, snowChance: 0.62, palette: 'blue', lean: 0.1, height: [8, 13], wMul: 1.03 },
  leaning: { tiers: [6, 8], baseR: 2.0, taper: 0.9, branchBase: 4.4, branchScale: 3.3, branchMul: 0.95, droopK: 1.24, trunkFrac: 0.12, filler: 0.44, side: 0.76, sprays: 2, snowChance: 0.52, palette: 'mix', lean: 0.75, height: [7.5, 11] },
}

// Instance-colour multipliers applied over the frond's built-in green gradient:
// bright emerald, deeper pine green and a cool blue-green spruce (kept a touch lighter so the
// forest reads as snow-dusted pines in moonlight rather than a dark mass).
const FOREST_PALETTES: Record<PaletteKey, string[]> = {
  emerald: ['#f2fff2', '#e3fae0', '#f7ffec', '#ecf9dd'],
  deep: ['#d2e3d6', '#c6dbd0', '#dcebe0', '#bcd6c9'],
  blue: ['#b4e2ff', '#bfeaf8', '#cdf3fb', '#aee0f6'],
}

const ARCH_WEIGHTS: Array<[Archetype, number]> = [
  ['fir', 0.2],
  ['broad', 0.1],
  ['bushy', 0.1],
  ['stocky', 0.1],
  ['layered', 0.11],
  ['slim', 0.09],
  ['sapling', 0.1],
  ['blue', 0.11],
  ['leaning', 0.09],
]

// Lighter greens than the default frond palette so the forest is less dark.
const FROND = makeFrondGeometry(3, 4, { base: '#1e6042', mid: '#33905c', tip: '#5cc682', top: '#9ae3ae' })
const SNOW_PAD = makeFrondGeometry(2, 4, { base: '#e9f1ff', mid: '#f4f8ff', tip: '#ffffff', top: '#ffffff' })
// Cool blue-tinted materials: the forest sits in the cold night light, contrasting with the golden village.
const frondMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: '#d2e4ff', roughness: 0.86, metalness: 0, envMapIntensity: 0.26 })
const snowPadMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: '#d9e7ff', roughness: 0.88, metalness: 0, envMapIntensity: 0.22 })

interface FrondInst {
  m: THREE.Matrix4
  c: THREE.Color
}

const UP = new THREE.Vector3(0, 1, 0)
const ALT = new THREE.Vector3(1, 0, 0)
const _x = new THREE.Vector3()
const _y = new THREE.Vector3()
const _z = new THREE.Vector3()
const SNOW_TINT = new THREE.Color()

function pushFrond(list: FrondInst[], start: number[], end: number[], width: number, thickness: number, color: THREE.Color) {
  _z.set(end[0] - start[0], end[1] - start[1], end[2] - start[2])
  const len = Math.max(0.01, _z.length())
  _z.multiplyScalar(1 / len)
  _x.crossVectors(UP, _z)
  if (_x.lengthSq() < 1e-4) _x.copy(ALT)
  _x.normalize()
  _y.crossVectors(_z, _x).normalize()
  const m = new THREE.Matrix4().makeBasis(_x.clone().multiplyScalar(width), _y.clone().multiplyScalar(thickness), _z.clone().multiplyScalar(len))
  m.setPosition(start[0], start[1], start[2])
  list.push({ m, c: color })
}

function snowTint(rng: () => number): THREE.Color {
  return SNOW_TINT.setScalar(0.88 + rng() * 0.16).clone()
}

function addForestTree(arch: Archetype, H: number, bx: number, bz: number, rng: () => number, fronds: FrondInst[], snows: FrondInst[], mb: MeshBuilder, far = false) {
  const P = ARCH[arch]
  const s = H / 8
  const nTiers = P.tiers[0] + Math.floor(rng() * (P.tiers[1] - P.tiers[0] + 1))
  const baseR = P.baseR * s * (0.88 + rng() * 0.26)
  const trunkH = Math.max(0.45, P.trunkFrac * H)
  const topY = H * 0.93
  const gy = snowSurfaceY(bx, bz) - 0.04
  const leanAng = rng() * Math.PI * 2
  const leanAmt = P.lean * s * (0.5 + rng() * 0.5) * 0.6
  const lx = Math.cos(leanAng) * leanAmt
  const lz = Math.sin(leanAng) * leanAmt
  const axisAt = (y: number): [number, number] => {
    const f = Math.pow(clamp((y - trunkH) / Math.max(0.1, topY - trunkH), 0, 1), 1.5)
    return [bx + lx * f, bz + lz * f]
  }
  const paletteKey: PaletteKey = P.palette === 'mix' ? (rng() < 0.5 ? 'emerald' : rng() < 0.55 ? 'deep' : 'blue') : P.palette
  const pal = FOREST_PALETTES[paletteKey]
  const pickCol = () => new THREE.Color(pal[Math.floor(rng() * pal.length) % pal.length])
  const tierPow = P.tierPow ?? 0.95
  // per-tree organic variation: taper, droop, branch density and bough width
  const taper = P.taper * (0.9 + rng() * 0.2)
  const droopK = P.droopK * (0.86 + rng() * 0.3)
  const branchMul = P.branchMul * (0.88 + rng() * 0.26) * (far ? 0.86 : 1)
  const wMul = (P.wMul ?? 1) * (0.9 + rng() * 0.22)
  const fillerRate = P.filler * (far ? 0.62 : 1)
  const skipRate = P.skip ?? 0.05
  const liftRate = P.lift ?? 0.12

  // trunk + snow mound at the foot
  const bark = ['#4a3122', '#543826', '#3f2a1d'][Math.floor(rng() * 3)]
  const trunkLen = trunkH + 1.0 * s
  mb.add(G.cyl(0.14 * s, 0.32 * s, trunkLen, 6), bark, {
    pos: [bx + lx * 0.05, gy + trunkLen * 0.5 - 0.1, bz + lz * 0.05],
    rot: [lz * 0.08, 0, -lx * 0.08],
  })
  mb.add(G.sphere((0.95 + rng() * 0.4) * s, 9, 5), '#d3dcf0', { pos: [bx, gy + 0.03, bz], scale: [1, 0.2, 1], rot: [0, rng() * 3, 0] })

  const spacing = (topY - trunkH) / Math.max(1, nTiers - 1)
  const drop = spacing * droopK
  for (let k = 0; k < nTiers; k++) {
    const t = k / Math.max(1, nTiers - 1)
    let yTier = trunkH + (topY - trunkH) * Math.pow(t, tierPow)
    if (P.wave) yTier += Math.sin(k * 2.2 + 1.1) * 0.03 * H
    yTier += (rng() - 0.5) * 0.025 * H
    const wave = P.wave ? 0.72 + 0.36 * (0.5 + 0.5 * Math.sin(k * 2.3 + 1.1)) : 1
    const rimR = Math.max(0.3 * s, baseR * Math.pow(1 - t, taper) * wave * (0.86 + rng() * 0.28))
    const nb = Math.max(3, Math.round((P.branchBase + (rimR / s) * (P.branchScale * (0.88 + rng() * 0.24))) * branchMul * (0.92 + rng() * 0.12)))
    const phase = rng() * Math.PI * 2
    const [ax, az] = axisAt(yTier)
    for (let b = 0; b < nb; b++) {
      // an occasional missing bough breaks up the silhouette
      if (rng() < skipRate) continue
      const ang = phase + ((b + (rng() - 0.5) * 0.52) / nb) * Math.PI * 2
      const startR = (0.1 + rng() * 0.1) * s + rimR * 0.06
      // wind-swept trees grow longer boughs downwind
      const asym = P.lean > 0.5 ? 1 + 0.35 * Math.cos(ang - leanAng) : 1
      const endR = Math.max(0.15 * s, rimR * (0.74 + rng() * 0.46)) * asym
      const startY = yTier + spacing * 0.06 + (rng() - 0.5) * 0.08 * s
      // boughs vary from gently lifted (for a few trees) to heavily drooping
      const lift = rng() < liftRate
      const endY = lift ? yTier - drop * (0.1 + rng() * 0.24) + spacing * (0.04 + rng() * 0.08) : yTier - drop * (0.6 + rng() * 0.74)
      const sx = ax + Math.sin(ang) * startR
      const sz = az + Math.cos(ang) * startR
      const ex = ax + Math.sin(ang) * endR
      const ez = az + Math.cos(ang) * endR
      const len = Math.hypot(endR - startR, endY - startY)
      const width = Math.min(rimR * 1.15, Math.max(0.34 * s, len * (0.6 + rng() * 0.26))) * (0.84 + rng() * 0.3) * wMul
      const thickness = width * (0.34 + rng() * 0.14)
      const col = pickCol().multiplyScalar(0.9 + rng() * 0.26 + t * 0.1)
      pushFrond(fronds, [sx, gy + startY, sz], [ex, gy + endY, ez], width, thickness, col)

      // side sprays feather the bough (more on the lower tiers, fewer higher up)
      const sprays = t < 0.6 ? P.sprays : Math.max(1, P.sprays - 1)
      for (let j = 0; j < sprays; j++) {
        if (rng() > P.side) continue
        const sgn = j === 0 ? (rng() < 0.5 ? -1 : 1) : -(rng() < 0.5 ? -1 : 1)
        const a2 = ang + sgn * (0.18 + rng() * 0.28)
        const f = 0.3 + rng() * 0.26
        const r0 = lerp(startR, endR, f)
        const y0 = lerp(startY, endY, f) + 0.06 * s
        const r1 = endR * (0.78 + rng() * 0.24)
        const y1 = endY + (0.05 + rng() * 0.16) * s
        const spWidth = width * (0.56 + rng() * 0.2)
        const spThick = thickness * 0.86
        pushFrond(
          fronds,
          [ax + Math.sin(ang) * r0, gy + y0, az + Math.cos(ang) * r0],
          [ax + Math.sin(a2) * r1, gy + y1, az + Math.cos(a2) * r1],
          spWidth,
          spThick,
          col.clone().multiplyScalar(0.9 + rng() * 0.18),
        )
        // uneven snow dusting also catches some side sprays
        if (rng() < P.snowChance * 0.3) {
          const f0 = 0.3 + rng() * 0.22
          const f1 = Math.min(0.96, f0 + 0.24 + rng() * 0.32)
          pushFrond(
            snows,
            [ax + Math.sin(ang) * lerp(r0, r1, f0), gy + lerp(y0, y1, f0) + spThick * 0.42 + 0.03 * s, az + Math.cos(ang) * lerp(r0, r1, f0)],
            [ax + Math.sin(a2) * lerp(r0, r1, f1), gy + lerp(y0, y1, f1) + spThick * 0.4 + 0.05 * s, az + Math.cos(a2) * lerp(r0, r1, f1)],
            spWidth * (0.5 + rng() * 0.26),
            spThick * (0.5 + rng() * 0.14),
            snowTint(rng),
          )
        }
      }

      // tucking some long, sagging boughs below the tier adds a ragged, natural outline
      if (rng() < 0.14) {
        const a4 = ang + (rng() - 0.5) * 0.34
        const r1 = endR * (0.88 + rng() * 0.14)
        const y1 = endY - spacing * (0.22 + rng() * 0.36)
        pushFrond(
          fronds,
          [lerp(sx, ex, 0.45), gy + lerp(startY, endY, 0.45), lerp(sz, ez, 0.45)],
          [ax + Math.sin(a4) * r1, gy + y1, az + Math.cos(a4) * r1],
          width * 0.7,
          thickness * 0.8,
          col.clone().multiplyScalar(0.86 + rng() * 0.12),
        )
      }

      // tucked upper filler so the tier reads as a full, soft bough
      if (k < nTiers - 1 && rng() < fillerRate) {
        const a3 = ang + ((b % 2 === 0 ? 1 : -1) * Math.PI) / nb
        const r1 = rimR * (0.5 + rng() * 0.16)
        const y1 = yTier - drop * (0.45 + rng() * 0.2)
        pushFrond(
          fronds,
          [ax + Math.sin(a3) * startR, gy + yTier + spacing * 0.35, az + Math.cos(a3) * startR],
          [ax + Math.sin(a3) * r1, gy + y1, az + Math.cos(a3) * r1],
          width * 0.64,
          thickness * 0.8,
          pickCol().multiplyScalar(0.74 + rng() * 0.2),
        )
      }

      // irregular snow patches resting on the upper face of the bough (one or two per bough,
      // shifted sideways so the snow never looks evenly painted on)
      if (rng() < P.snowChance) {
        const patches = rng() < (P.wide ? 0.45 : 0.3) ? 2 : 1
        const dx = ex - sx
        const dz = ez - sz
        const dl = Math.hypot(dx, dz) || 1
        const px = -dz / dl
        const pz = dx / dl
        for (let sp = 0; sp < patches; sp++) {
          const f0 = sp === 0 ? 0.16 + rng() * 0.26 : 0.5 + rng() * 0.24
          const f1 = Math.min(0.985, f0 + 0.24 + rng() * 0.42)
          const sideOff = (rng() - 0.5) * width * 0.42
          const lift0 = thickness * (0.4 + rng() * 0.08) + 0.03 * s
          const lift1 = thickness * (0.38 + rng() * 0.08) + 0.05 * s
          pushFrond(
            snows,
            [lerp(sx, ex, f0) + px * sideOff, gy + lerp(startY, endY, f0) + lift0, lerp(sz, ez, f0) + pz * sideOff],
            [lerp(sx, ex, f1) + px * sideOff * 0.55, gy + lerp(startY, endY, f1) + lift1, lerp(sz, ez, f1) + pz * sideOff * 0.55],
            width * (0.42 + rng() * 0.34),
            thickness * (0.5 + rng() * 0.14),
            snowTint(rng),
          )
        }
      }
    }
  }
  // crown tip: a few short fronds pointing up (wider and lower on the full, rounded trees,
  // so they close the crown softly instead of ending in a needle)
  const [tx, tz] = axisAt(topY)
  const tipCount = P.wide ? 3 + Math.floor(rng() * 2) : 2 + Math.floor(rng() * 2)
  for (let i = 0; i < tipCount; i++) {
    const a = (i / tipCount) * Math.PI * 2 + rng() * 0.9
    const r0 = 0.06 * s
    const r1 = (P.wide ? 0.34 + rng() * 0.22 : 0.22 + rng() * 0.2) * s
    const topH = P.wide ? H * (0.958 + rng() * 0.036) : H * (0.985 + rng() * 0.045)
    pushFrond(
      fronds,
      [tx + Math.sin(a) * r0, gy + topY - 0.14 * s, tz + Math.cos(a) * r0],
      [tx + Math.sin(a) * r1, gy + topH, tz + Math.cos(a) * r1],
      0.34 * s * (0.8 + rng() * 0.3),
      0.13 * s,
      pickCol().multiplyScalar(0.95 + rng() * 0.15),
    )
  }
}

interface TreeSpot {
  x: number
  z: number
  h: number
  arch?: Archetype
  seed: number
  /** Far from the camera: lighter per-tree detail, denser planting. */
  far?: boolean
}

function pickArch(rng: () => number, h: number): Archetype {
  // small trees lean toward saplings / low full trees, tall ones toward fir, blue spruce and leaning pines
  const r = rng()
  let acc = 0
  for (const [arch, w] of ARCH_WEIGHTS) {
    let weight = w
    if (arch === 'sapling') weight *= h < 7 ? 2.4 : 0.2
    if (arch === 'slim') weight *= h > 10 ? 1.3 : 0.7
    if (arch === 'bushy' || arch === 'broad' || arch === 'stocky') weight *= h < 11 ? 1.3 : 0.7
    if (arch === 'fir') weight *= h > 7 ? 1.25 : 0.6
    if (arch === 'leaning') weight *= h > 8 ? 1.2 : 0.7
    acc += weight
    if (r <= acc) return arch
  }
  return 'fir'
}

const PINE_ARCHS: Archetype[] = ['fir', 'fir', 'blue', 'layered', 'slim', 'leaning', 'sapling']

function planForest(): TreeSpot[] {
  const rng = rngFor('forest-plan-v3')
  const spots: TreeSpot[] = []
  // far forest ring — starts well outside the clearing so a broad snowfield separates forest and village
  const nRing = 64
  for (let i = 0; i < nRing; i++) {
    const a = (i / nRing) * Math.PI * 2 + (rng() - 0.5) * 0.14
    const r = 54 + Math.pow(rng(), 0.85) * 24
    const x = Math.sin(a) * r
    const z = Math.cos(a) * r
    // keep the front viewing gate open
    if (z > 20 && Math.abs(x) < 28) continue
    const far = r > 64
    spots.push({ x, z, h: (far ? 8 : 6.5) + rng() * (far ? 8.5 : 5.5), arch: rng() < 0.14 ? 'blue' : undefined, seed: Math.floor(rng() * 1e9), far })
  }
  // dense outer belt — a thick wall of taller pines deep in the forest, well away from the village
  const nOuter = 84
  for (let i = 0; i < nOuter; i++) {
    const a = (i / nOuter) * Math.PI * 2 + (rng() - 0.5) * 0.24
    const r = 76 + Math.pow(rng(), 0.8) * 32
    const x = Math.sin(a) * r
    const z = Math.cos(a) * r
    // keep the front approach corridor open as well
    if (z > 30 && Math.abs(x) < 38) continue
    spots.push({ x, z, h: 9 + rng() * 8.5, arch: rng() < 0.16 ? 'blue' : rng() < 0.14 ? 'broad' : undefined, seed: Math.floor(rng() * 1e9), far: true })
  }
  // sparse forest edge — smaller trees on the back and sides, still leaving the gap open
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + (rng() - 0.5) * 0.22
    const r = 45 + rng() * 8
    const x = Math.sin(a) * r
    const z = Math.cos(a) * r
    if (z > 12 && Math.abs(x) < 30) continue
    spots.push({ x, z, h: 4.5 + rng() * 2.6, arch: rng() < 0.5 ? 'sapling' : rng() < 0.55 ? 'slim' : 'fir', seed: Math.floor(rng() * 1e9) })
  }
  // near/mid framing pines around the village (catalogued as obstacles; kept to the slender types)
  for (const [x, z, h] of PINE_SPOTS) spots.push({ x, z, h, arch: PINE_ARCHS[Math.floor(rng() * PINE_ARCHS.length)], seed: Math.floor(rng() * 1e9) })
  return spots
}

function buildInstanceMesh(list: FrondInst[], geo: THREE.BufferGeometry, mat: THREE.Material): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, mat, list.length)
  list.forEach((f, i) => {
    mesh.setMatrixAt(i, f.m)
    mesh.setColorAt(i, f.c)
  })
  mesh.instanceMatrix.needsUpdate = true
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  mesh.castShadow = false
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  return mesh
}

export function Forest() {
  const built = useMemo(() => {
    const spots = planForest()
    const fronds: FrondInst[] = []
    const snows: FrondInst[] = []
    const mb = new MeshBuilder()
    spots.forEach((sp, i) => {
      const rng = rngFor(`forest-tree-${i}-${sp.seed}`)
      const arch = sp.arch ?? pickArch(rng, sp.h)
      const spec = ARCH[arch]
      const H = clamp(sp.h * (0.94 + rng() * 0.12), spec.height[0] * 0.85, spec.height[1] * 1.08)
      addForestTree(arch, H, sp.x, sp.z, rng, fronds, snows, mb, sp.far)
    })
    return { fronds, snows, trunkGeo: mb.build() }
  }, [])
  const frondMesh = useMemo(() => buildInstanceMesh(built.fronds, FROND, frondMat), [built])
  const snowMesh = useMemo(() => buildInstanceMesh(built.snows, SNOW_PAD, snowPadMat), [built])
  return (
    <group>
      <primitive object={frondMesh} />
      <primitive object={snowMesh} />
      <mesh geometry={built.trunkGeo} receiveShadow>
        <meshStandardMaterial vertexColors color="#b9c9ea" roughness={0.9} metalness={0} envMapIntensity={0.18} />
      </mesh>
    </group>
  )
}
