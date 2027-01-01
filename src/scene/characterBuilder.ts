// Bespoke cartoon character builder (Phase 1.1).
//
// Every community member gets a hand-assembled 3D figure:
//   • body built from the reference (human, goat-person, duck, dog, penguin,
//     chubby cat, pixel owl, horse, cube-headed pixel avatars, mannequin),
//   • an illustrated face decal (see lib/facePainter) wrapped on the head,
//   • hair / hat / glasses / beard / accessories modelled in 3D,
//   • outfit with collar, prints, scarf, chain, overalls, toga drape…
//   • a prop (lantern, gift, basket, snow globe, pixel hammer…) and a pose.
// All static parts are merged into ONE vertex-coloured mesh; faces and prints are
// transparent decal patches; only waving arms / glowing lanterns are separate.

import * as THREE from 'three'
import { G, MeshBuilder, starShape } from '../lib/geo'
import { facePatchGeometry, faceTexture, printTexture, heart, star } from '../lib/facePainter'
import type { CharacterConfig, PoseKind, PrintKind, HairSpec, HatSpec, GlassesSpec, PropSpec } from '../lib/characterTypes'

type V3 = [number, number, number]

export interface PrintLayer {
  tex: THREE.CanvasTexture
  geo: THREE.BufferGeometry
  basic?: boolean
  toneMapped?: boolean
}

export interface BuiltCharacter {
  geo: THREE.BufferGeometry
  face?: { tex: THREE.CanvasTexture; geo: THREE.BufferGeometry } | null
  prints: PrintLayer[]
  waveArm?: { geo: THREE.BufferGeometry; pivot: V3; base: V3 } | null
  glow?: { pos: V3; color: string; size: number } | null
  height: number
  ringRadius: number
}

const _a = new THREE.Vector3()
const _b = new THREE.Vector3()
const _y = new THREE.Vector3(0, 1, 0)

function add(a: V3, b: V3): V3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
function addS(a: V3, b: V3, s: number | V3): V3 {
  if (typeof s === 'number') return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]
  return [a[0] + b[0] * s[0], a[1] + b[1] * s[1], a[2] + b[2] * s[2]]
}

/** Cylinder (or tapered limb) between two points. */
function beam(mb: MeshBuilder, p: V3, q: V3, r: number, color: string, r2?: number, color2?: string) {
  _a.set(p[0], p[1], p[2])
  _b.set(q[0], q[1], q[2])
  const dir = _b.clone().sub(_a)
  const len = Math.max(0.02, dir.length())
  const quat = new THREE.Quaternion().setFromUnitVectors(_y, dir.multiplyScalar(1 / len))
  const e = new THREE.Euler().setFromQuaternion(quat)
  const mid = _a.clone().add(_b).multiplyScalar(0.5)
  mb.add(G.cyl(r2 ?? r, r, len, 10), color, { pos: [mid.x, mid.y, mid.z], rot: [e.x, e.y, e.z], color2 })
}

// ── Layout ──────────────────────────────────────────────────────────────────────
interface Layout {
  legTop: number
  legX: number
  torsoY: number
  torsoW: number
  torsoH: number
  torsoD: number
  shoulderX: number
  shoulderY: number
  neckY: number
  limb: number
  armR: number
  headY: number
  headZ: number
  rx: number
  ry: number
  rz: number
  block?: number
}

function layoutFor(cfg: CharacterConfig): Layout {
  const h = cfg.head ?? {}
  switch (cfg.body) {
    case 'chibi':
      return { legTop: 0.5, legX: 0.15, torsoY: 0.86, torsoW: 0.6, torsoH: 0.6, torsoD: 0.42, shoulderX: 0.35, shoulderY: 1.04, neckY: 1.2, limb: 0.72, armR: 0.1, headY: h.y ?? 1.5, headZ: 0.02, rx: h.rx ?? 0.5, ry: h.ry ?? 0.44, rz: h.rz ?? 0.44 }
    case 'block':
      return { legTop: 0.76, legX: 0.16, torsoY: 1.08, torsoW: 0.64, torsoH: 0.7, torsoD: 0.42, shoulderX: 0.4, shoulderY: 1.34, neckY: 1.47, limb: 0.96, armR: 0.11, headY: h.y ?? 1.86, headZ: 0, rx: 0.33, ry: 0.32, rz: 0.3, block: h.block ?? 0.64 }
    case 'penguin':
      return { legTop: 0.4, legX: 0.2, torsoY: 0.92, torsoW: 0.9, torsoH: 1.1, torsoD: 0.8, shoulderX: 0.47, shoulderY: 1.26, neckY: 1.5, limb: 0.8, armR: 0.13, headY: h.y ?? 1.86, headZ: 0.02, rx: h.rx ?? 0.44, ry: h.ry ?? 0.42, rz: h.rz ?? 0.42 }
    case 'owl':
      return { legTop: 0.4, legX: 0.18, torsoY: 0.86, torsoW: 0.6, torsoH: 0.66, torsoD: 0.42, shoulderX: 0.36, shoulderY: 1.08, neckY: 1.22, limb: 0.78, armR: 0.11, headY: h.y ?? 1.6, headZ: 0, rx: 0.33, ry: 0.32, rz: 0.3, block: h.block ?? 0.62 }
    case 'cat':
      return { legTop: 0.4, legX: 0.2, torsoY: 0.78, torsoW: 0.82, torsoH: 0.82, torsoD: 0.66, shoulderX: 0.43, shoulderY: 1.06, neckY: 1.26, limb: 0.78, armR: 0.14, headY: h.y ?? 1.52, headZ: 0.03, rx: h.rx ?? 0.5, ry: h.ry ?? 0.44, rz: h.rz ?? 0.44 }
    case 'goat':
      return { legTop: 0.86, legX: 0.2, torsoY: 1.26, torsoW: 0.8, torsoH: 0.84, torsoD: 0.5, shoulderX: 0.47, shoulderY: 1.58, neckY: 1.74, limb: 1.04, armR: 0.14, headY: h.y ?? 2.12, headZ: 0.03, rx: h.rx ?? 0.36, ry: h.ry ?? 0.38, rz: h.rz ?? 0.38 }
    case 'mannequin':
      return { legTop: 0.82, legX: 0.16, torsoY: 1.12, torsoW: 0.62, torsoH: 0.74, torsoD: 0.4, shoulderX: 0.38, shoulderY: 1.38, neckY: 1.53, limb: 0.98, armR: 0.115, headY: h.y ?? 1.94, headZ: 0.01, rx: h.rx ?? 0.34, ry: h.ry ?? 0.4, rz: h.rz ?? 0.35 }
    default:
      return { legTop: 0.82, legX: 0.16, torsoY: 1.12, torsoW: 0.68, torsoH: 0.74, torsoD: 0.44, shoulderX: 0.4, shoulderY: 1.37, neckY: 1.52, limb: 1.0, armR: 0.115, headY: h.y ?? 1.9, headZ: h.y ? 0.02 : 0.01, rx: h.rx ?? 0.4, ry: h.ry ?? 0.39, rz: h.rz ?? 0.385 }
  }
}

// ── Arms ────────────────────────────────────────────────────────────────────────
function armChain(L: Layout, side: 1 | -1, pose: PoseKind): { S: V3; E: V3; H: V3 } {
  const S: V3 = [side * L.shoulderX, L.shoulderY, 0]
  const u = L.limb
  const off = (x: number, y: number, z: number): V3 => [S[0] + x * u, S[1] + y * u, S[2] + z * u]
  let E: V3 = off(side * 0.08, -0.4, 0.02)
  let H: V3 = off(side * 0.1, -0.76, 0.1)
  switch (pose) {
    case 'hold':
      if (side === 1) {
        E = off(0.04, -0.3, 0.14)
        H = off(-0.1, -0.36, 0.42)
      } else {
        E = off(-0.04, -0.32, 0.12)
        H = off(0.08, -0.38, 0.36)
      }
      break
    case 'hip':
      E = off(side * 0.26, -0.26, -0.02)
      H = off(side * 0.05, -0.47, 0.03)
      break
    case 'salute':
      if (side === 1) {
        E = off(0.26, 0.05, 0.1)
        H = off(0.03, 0.4, 0.3)
      }
      break
    case 'chin':
      if (side === 1) {
        E = off(0.03, -0.4, 0.2)
        H = off(-0.26, 0.14, 0.4)
      }
      break
    case 'raiseR':
      if (side === 1) {
        E = off(0.22, 0.28, 0.08)
        H = off(0.16, 0.68, 0.16)
      }
      break
    case 'cheer':
      E = off(side * 0.24, 0.22, 0.04)
      H = off(side * 0.3, 0.58, 0.08)
      break
    case 'point':
      if (side === 1) {
        E = off(0.16, -0.08, 0.2)
        H = off(0.22, -0.14, 0.56)
      }
      break
    default:
      break
  }
  return { S, E, H }
}

function addArm(mb: MeshBuilder, L: Layout, side: 1 | -1, pose: PoseKind, cfg: CharacterConfig) {
  const { S, E, H } = armChain(L, side, pose)
  const sleeve = cfg.outfit.main
  const sleeve2 = cfg.outfit.secondary ?? cfg.outfit.main
  const hand = cfg.outfit.hands ?? (cfg.body === 'human' || cfg.body === 'mannequin' || cfg.body === 'goat' || cfg.body === 'horse' ? cfg.outfit.hands ?? (cfg.body === 'goat' || cfg.body === 'horse' ? cfg.skin : cfg.skin) : cfg.skin)
  beam(mb, S, E, L.armR * 1.08, sleeve, L.armR, sleeve2)
  beam(mb, E, H, L.armR * 0.98, sleeve, L.armR * 0.86, sleeve2)
  if (cfg.outfit.kind === 'leather' || cfg.outfit.kind === 'jacket') {
    // cuff
    const d = new THREE.Vector3(H[0] - E[0], H[1] - E[1], H[2] - E[2]).normalize()
    const c = addS(H, [d.x, d.y, d.z], -0.04)
    _a.set(d.x, d.y, d.z)
    const q = new THREE.Quaternion().setFromUnitVectors(_y, _a)
    const e = new THREE.Euler().setFromQuaternion(q)
    mb.add(G.cyl(L.armR * 1.04, L.armR * 1.04, 0.08, 10), cfg.outfit.trim ?? sleeve2, { pos: c, rot: [e.x, e.y, e.z] })
  }
  mb.add(G.sphere(L.armR * 1.08, 12, 10), hand, { pos: H })
  return H
}

// ── Torso & legs ────────────────────────────────────────────────────────────────
function addLegsAndTorso(mb: MeshBuilder, L: Layout, cfg: CharacterConfig) {
  const o = cfg.outfit
  // legs
  for (const side of [-1, 1] as const) {
    if (cfg.body === 'penguin') {
      // little webbed feet
      mb.add(G.sphere(0.2, 12, 8), cfg.skin === '#f6f2ea' ? '#ff9a2a' : '#ff9a2a', { pos: [side * 0.2, 0.07, 0.12], scale: [1, 0.36, 1.45] })
      continue
    }
    if (cfg.body === 'cat') {
      mb.add(G.sphere(0.17, 12, 8), cfg.skin, { pos: [side * 0.2, 0.1, 0.08], scale: [1, 0.5, 1.3] })
      continue
    }
    const legR = cfg.body === 'goat' || cfg.body === 'horse' ? 0.14 : 0.125
    beam(mb, [side * L.legX, 0.2, 0], [side * L.legX, L.legTop, 0], legR * 1.05, o.pants, legR * 1.15)
    if (o.kind === 'toga' || cfg.body === 'owl' || o.kind === 'robe') {
      // bare legs / talons
    }
    // shoes or hooves
    if (cfg.body === 'goat' || cfg.body === 'horse') {
      mb.add(G.cyl(0.15, 0.17, 0.2, 10), '#2a2224', { pos: [side * L.legX, 0.1, 0.02] })
    } else if (cfg.body === 'owl') {
      mb.add(G.rbox(0.2, 0.1, 0.3, 0.04), '#e8a23a', { pos: [side * 0.18, 0.05, 0.08] })
    } else {
      mb.add(G.rbox(0.27, 0.2, 0.42, 0.09, 2), o.shoes, { pos: [side * L.legX, 0.1, 0.06] })
    }
  }
  if (cfg.body === 'penguin' || cfg.body === 'cat') {
    // single rounded body, no separate legs (handled below)
  } else if (o.kind === 'robe' || o.kind === 'toga') {
    // long skirt of the robe
    mb.add(G.cyl(L.torsoW * 0.42, L.torsoW * 0.62, L.torsoY + 0.1, 16), o.main, { pos: [0, (L.torsoY + 0.1) / 2 + 0.08, 0], color2: o.secondary ?? o.main })
  } else if (o.kind === 'coat' && L.limb > 0.9) {
    mb.add(G.cyl(L.torsoW * 0.44, L.torsoW * 0.52, 0.5, 16), o.main, { pos: [0, L.legTop + 0.1, 0], color2: o.secondary ?? o.main })
  }
  // torso
  if (cfg.body === 'penguin' || cfg.body === 'cat') {
    mb.add(G.sphere(0.5, 20, 16), cfg.body === 'cat' ? cfg.skin : o.main, { pos: [0, L.torsoY, 0], scale: [L.torsoW * 0.96, L.torsoH * 0.62, L.torsoD * 0.62], color2: cfg.body === 'cat' ? '#f09a48' : o.secondary ?? o.main })
    // belly patch
    mb.add(G.sphere(0.4, 16, 12), cfg.body === 'cat' ? '#ffe9cf' : '#fbfaf6', { pos: [0, L.torsoY - 0.04, L.torsoD * 0.26], scale: [L.torsoW * 0.66, L.torsoH * 0.52, L.torsoD * 0.42] })
  } else {
    const blocky = cfg.body === 'block' || cfg.body === 'owl'
    if (blocky) {
      mb.add(G.rbox(L.torsoW, L.torsoH, L.torsoD, 0.09, 2), o.main, { pos: [0, L.torsoY, 0], color2: o.secondary ?? o.main })
    } else {
      mb.add(G.rbox(L.torsoW, L.torsoH, L.torsoD, 0.2, 3), o.main, { pos: [0, L.torsoY, 0], color2: o.secondary ?? o.main })
    }
    // hem / waistband
    if (o.kind === 'hoodie' || o.kind === 'sweater' || o.kind === 'tshirt' || o.kind === 'shirt') {
      mb.add(G.rbox(L.torsoW * 1.02, 0.12, L.torsoD * 1.04, 0.05), o.secondary ?? o.main, { pos: [0, L.torsoY - L.torsoH * 0.5 + 0.04, 0] })
    }
    if (o.kind === 'polo') mb.add(G.box(L.torsoW * 0.9, 0.05, 0.05), o.trim ?? o.main, { pos: [0, L.torsoY - 0.02, L.torsoD * 0.5 + 0.005] })
  }
  // shoulders / collar
  const topY = L.torsoY + L.torsoH * 0.5
  if (o.kind === 'leather' || o.kind === 'jacket' || o.kind === 'blazer' || o.kind === 'coat') {
    // open front: lapels
    const trim = o.trim ?? o.secondary ?? o.main
    for (const side of [-1, 1] as const) {
      mb.add(G.rbox(0.2, L.torsoH * 0.56, 0.06, 0.04), trim, { pos: [side * L.torsoW * 0.2, L.torsoY + L.torsoH * 0.14, L.torsoD * 0.5 + 0.02], rot: [0, 0, side * 0.22] })
    }
    if (o.openFront) mb.add(G.rbox(L.torsoW * 0.42, L.torsoH * 0.86, 0.05, 0.03), o.openFront, { pos: [0, L.torsoY + 0.02, L.torsoD * 0.5 + 0.008] })
    if (o.zipper) mb.add(G.box(0.045, L.torsoH * 0.86, 0.04), o.zipper, { pos: [0, L.torsoY, L.torsoD * 0.5 + 0.03] })
  }
  if (o.kind === 'hoodie') {
    // kangaroo pocket + zipper / drawstrings
    mb.add(G.rbox(L.torsoW * 0.5, 0.2, 0.06, 0.05), o.secondary ?? o.main, { pos: [0, L.torsoY - L.torsoH * 0.22, L.torsoD * 0.5 + 0.02] })
    if (o.zipper) mb.add(G.box(0.045, L.torsoH * 0.8, 0.04), o.zipper, { pos: [0, L.torsoY + 0.02, L.torsoD * 0.5 + 0.035] })
    if (o.hood) {
      mb.add(G.sphere(0.3, 14, 10), o.secondary ?? o.main, { pos: [0, topY - 0.02, -L.torsoD * 0.38], scale: [1.25, 0.72, 0.9] })
      for (const side of [-1, 1] as const) mb.add(G.cyl(0.022, 0.022, 0.26, 5), '#f2ead8', { pos: [side * 0.09, L.torsoY + L.torsoH * 0.34, L.torsoD * 0.5 + 0.04], rot: [0.12, 0, 0] })
    }
    if (o.collar) mb.add(G.torus(0.24, 0.085, 8, 18), o.collar, { pos: [0, topY - 0.02, 0.02], rot: [Math.PI / 2 - 0.15, 0, 0] })
  }
  if (o.kind === 'shirt' || o.kind === 'polo' || o.kind === 'tshirt') {
    // collar wings
    const col = o.collar ?? o.trim ?? o.main
    for (const side of [-1, 1] as const) {
      mb.add(G.rbox(0.2, 0.16, 0.07, 0.04), col, { pos: [side * 0.15, topY + 0.02, L.torsoD * 0.36], rot: [0.5, 0, side * -0.55] })
    }
    if (o.kind === 'polo') mb.add(G.box(0.05, 0.2, 0.04), o.trim ?? '#d8d0c0', { pos: [0, L.torsoY + L.torsoH * 0.36, L.torsoD * 0.5 + 0.02] })
  }
  if (o.kind === 'sweater' || o.kind === 'sweaterVest') {
    mb.add(G.torus(0.27, 0.075, 8, 20), o.trim ?? o.secondary ?? o.main, { pos: [0, topY + 0.01, 0.01], rot: [Math.PI / 2 - 0.1, 0, 0] })
  }
  if (o.kind === 'blazer' || o.kind === 'coat') {
    for (const side of [-1, 1] as const) mb.add(G.rbox(0.26, 0.14, 0.1, 0.05), o.trim ?? o.main, { pos: [side * 0.2, topY + 0.02, L.torsoD * 0.22], rot: [0.35, 0, side * -0.5] })
  }
  if (o.kind === 'overalls') {
    const col = o.overalls ?? '#2f5fd0'
    mb.add(G.rbox(L.torsoW * 0.62, L.torsoH * 0.62, 0.07, 0.05), col, { pos: [0, L.torsoY - 0.02, L.torsoD * 0.5 + 0.02] })
    for (const side of [-1, 1] as const) {
      mb.add(G.box(0.09, L.torsoH * 0.62, 0.06), col, { pos: [side * 0.17, L.torsoY + L.torsoH * 0.24, L.torsoD * 0.5 + 0.02], rot: [0.12, 0, 0] })
      mb.add(G.sphere(0.045, 8, 6), '#f2c14e', { pos: [side * 0.17, L.torsoY + L.torsoH * 0.14, L.torsoD * 0.5 + 0.06] })
    }
  }
  if (o.kind === 'leather') {
    // zip + collar
    mb.add(G.box(0.04, L.torsoH * 0.84, 0.04), '#cfd3dc', { pos: [0, L.torsoY, L.torsoD * 0.5 + 0.035] })
    for (const side of [-1, 1] as const) mb.add(G.rbox(0.2, 0.1, 0.1, 0.04), o.main, { pos: [side * 0.17, topY + 0.02, L.torsoD * 0.28], rot: [0.4, 0, side * -0.5] })
  }
  if (o.kind === 'toga') {
    const drape = o.togaDrape ?? '#2f5bff'
    mb.add(G.rbox(0.34, L.torsoH * 0.95, 0.1, 0.08), drape, { pos: [-0.16, L.torsoY + 0.02, L.torsoD * 0.5 + 0.025], rot: [0, 0, 0.62] })
    mb.add(G.rbox(0.34, L.torsoH * 0.95, 0.1, 0.08), drape, { pos: [-0.16, L.torsoY + 0.02, -L.torsoD * 0.5 - 0.02], rot: [0, 0, 0.62] })
  }
  if (o.kind === 'sweaterVest') {
    mb.add(G.rbox(0.2, L.torsoH * 0.8, 0.06, 0.04), o.openFront ?? '#2f6bff', { pos: [0, L.torsoY, L.torsoD * 0.5 + 0.015] })
  }
  if (o.belt) {
    mb.add(G.torus(L.torsoW * 0.56, 0.075, 8, 22), o.belt, { pos: [0, L.torsoY - L.torsoH * 0.2, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.78] })
    mb.add(G.rbox(0.18, 0.16, 0.06, 0.03), '#f2c14e', { pos: [0, L.torsoY - L.torsoH * 0.2, L.torsoD * 0.5 + 0.04] })
  }
  if (o.pockets) {
    for (const side of [-1, 1] as const) mb.add(G.rbox(0.18, 0.14, 0.05, 0.03), o.secondary ?? o.main, { pos: [side * L.torsoW * 0.26, L.torsoY - L.torsoH * 0.3, L.torsoD * 0.5 + 0.02] })
  }
  // scarf
  if (o.scarf) {
    const sc = o.scarf
    mb.add(G.torus(0.27, 0.115, 10, 22), sc.color, { pos: [0, L.neckY - 0.04, 0.01], rot: [Math.PI / 2 - 0.08, 0, 0] })
    mb.add(G.sphere(0.14, 10, 8), sc.color, { pos: [0.2, L.neckY - 0.12, 0.26] })
    mb.add(G.rbox(0.24, 0.52, 0.11, 0.06), sc.color, { pos: [0.3, L.neckY - 0.42, 0.34], rot: [0.16, 0, -0.16], color2: sc.color2 ?? sc.color })
    if (sc.pattern) {
      for (let i = 0; i < 3; i++) mb.add(G.box(0.245, 0.05, 0.12), sc.color2 ?? '#f4e9d2', { pos: [0.33, L.neckY - 0.26 - i * 0.15, 0.37 + i * 0.024], rot: [0.16, 0, -0.16] })
    }
  }
  // chains & pendants
  if (o.chain) {
    mb.add(G.torus(0.24, 0.05, 8, 22), '#f2c14e', { pos: [0, topY - 0.08, L.torsoD * 0.34], rot: [Math.PI / 2 - 0.5, 0, 0], scale: [1.05, 1, 0.7] })
    if (o.chain === 'crown') {
      const py = topY - 0.34
      const pz = L.torsoD * 0.5 + 0.09
      mb.add(G.box(0.24, 0.07, 0.06), '#f2c14e', { pos: [0, py, pz] })
      for (const dx of [-0.09, 0, 0.09]) mb.add(G.cone(0.04, 0.1, 6), '#f2c14e', { pos: [dx, py + 0.08, pz] })
      mb.add(G.rbox(0.1, 0.2, 0.06, 0.02), '#f2c14e', { pos: [0, py - 0.14, pz], rot: [0, 0, 0.2] })
    } else {
      mb.add(G.sphere(0.075, 10, 8), '#f2c14e', { pos: [0, topY - 0.3, L.torsoD * 0.5 + 0.07] })
    }
  }
}

// ── Hair ────────────────────────────────────────────────────────────────────────
function addHair(mb: MeshBuilder, L: Layout, cfg: CharacterConfig, hair: HairSpec) {
  const c: V3 = [0, L.headY, L.headZ]
  const { rx, ry, rz } = L
  const col = hair.color
  const col2 = hair.color2 ?? hair.color
  const len = hair.length ?? 1
  // hair pieces are authored for a 0.5-radius head; scale them to this character's head size
  const hs = rx / 0.5
  const put = (geo: THREE.BufferGeometry, color: string, pos: V3, opts: { rot?: V3; scale?: V3 | number; color2?: string } = {}) => {
    geo.scale(hs, hs, hs)
    mb.add(geo, color, { pos: addS(c, pos, [rx, ry, rz]), rot: opts.rot, scale: opts.scale as V3 | number | undefined, color2: opts.color2 })
  }
  if (hair.kind === 'none') return
  if (hair.kind === 'spiky') {
    // crown of pointed tufts + fringe
    const n = 14
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const ring = i % 3
      const rad = ring === 0 ? 0.52 : ring === 1 ? 0.72 : 0.34
      const h = (ring === 1 ? 0.56 : 0.46) * len
      const x = Math.sin(a) * rad * rx * 0.95
      const z = Math.cos(a) * rad * rz * 0.95
      const y = (ring === 2 ? 0.92 : ring === 1 ? 0.42 : 0.7) * ry
      const tiltX = ring === 1 ? 0.95 : 0.45
      put(G.cone(0.15, h, 7), col, [x * 0.8, y, z * 0.8], { rot: [tiltX * (ring === 1 ? 1 : 0.6) * (z >= 0 ? 1 : -1) * 0 + (ring === 1 ? -0.95 * (z < 0 ? -1 : 1) : -0.3), a, 0], scale: [1, 1, 1], color2: col2 })
    }
    // fringe over the forehead
    for (let i = -2; i <= 2; i++) {
      put(G.cone(0.13, 0.4 * len, 6), col, [i * 0.26, 0.62, 0.56], { rot: [2.55, 0, i * -0.22], color2: col2 })
    }
    // sideburn tufts
    for (const sx of [-1, 1]) put(G.cone(0.11, 0.34 * len, 6), col, [sx * 0.88, 0.05, 0.1], { rot: [0, 0, sx * 2.7], color2: col2 })
  } else if (hair.kind === 'messy' || hair.kind === 'short') {
    const n = hair.kind === 'short' ? 9 : 15
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3
      const rr = i % 2 === 0 ? 0.5 : 0.74
      const x = Math.sin(a) * rr * rx
      const z = Math.cos(a) * rr * rz
      const y = (i % 2 === 0 ? 0.78 : 0.4) * ry + 0.05
      put(G.sphere(0.24 * len, 10, 8), col, [x * 0.86, y, z * 0.86], { rot: [a * 0.3, a, 0.3], scale: [1.35, 0.72, 1.1], color2: col2 })
      if (i % 3 === 0) put(G.cone(0.13, 0.34 * len, 6), col2, [x * 0.95, y + 0.16, z * 0.95], { rot: [z > 0 ? 0.9 : -0.9, a, 0] })
    }
    // fringe strands falling over the forehead
    for (let i = -2; i <= 2; i++) put(G.sphere(0.16 * len, 8, 6), col, [i * 0.23, 0.58, 0.62], { rot: [0.2, 0, i * 0.25], scale: [0.8, 1.5, 0.6], color2: col2 })
  } else if (hair.kind === 'swept') {
    // cap + sweeping bangs to one side + side tufts
    put(G.sphere(0.47, 16, 12), col, [0, 0.32, -0.14], { scale: [1.06, 1.0, 1.06], color2: col2 })
    put(G.sphere(0.3, 12, 10), col, [-0.22, 0.5, 0.52], { rot: [0, 0, 0.5], scale: [1.5, 0.7, 0.62], color2: col2 })
    put(G.sphere(0.26, 12, 10), col, [0.26, 0.42, 0.56], { rot: [0, 0, -0.4], scale: [1.1, 0.7, 0.6], color2: col2 })
    for (let i = 0; i < 4; i++) put(G.cone(0.13, 0.4 * len, 6), col2, [-0.5 + i * 0.1, 0.3 - i * 0.04, 0.44 + i * 0.04], { rot: [2.7, 0.3, 0.5 + i * 0.1] })
    for (const sx of [-1, 1]) put(G.sphere(0.2, 10, 8), col, [sx * 0.86, -0.12, 0.12], { scale: [0.7, 1.5, 0.9], rot: [0, 0, sx * 0.25], color2: col2 })
    put(G.sphere(0.3, 12, 10), col, [0, -0.05, -0.62], { scale: [1.2, 1.15, 0.75], color2: col2 })
  } else if (hair.kind === 'ponytail') {
    put(G.sphere(0.47, 16, 12), col, [0, 0.32, -0.14], { scale: [1.06, 1.0, 1.06], color2: col2 })
    put(G.sphere(0.3, 12, 10), col, [-0.14, 0.52, 0.54], { rot: [0, 0, 0.35], scale: [1.5, 0.7, 0.62], color2: col2 })
    put(G.sphere(0.26, 12, 10), col, [0.26, 0.46, 0.54], { rot: [0, 0, -0.4], scale: [1.1, 0.72, 0.6], color2: col2 })
    for (const sx of [-1, 1]) put(G.sphere(0.2, 10, 8), col, [sx * 0.86, -0.12, 0.12], { scale: [0.7, 1.5, 0.9], rot: [0, 0, sx * 0.25], color2: col2 })
    // high ponytail: bun + sweeping tail at the back
    put(G.sphere(0.24, 12, 10), col, [0.04, 0.92, -0.42], { scale: [1, 0.95, 1], color2: col2 })
    for (let i = 0; i < 4; i++) {
      put(G.cone(0.18 - i * 0.025, 0.52, 7), col, [0.1 + i * 0.05, 0.72 - i * 0.3, -0.72 - i * 0.08], { rot: [2.55 - i * 0.12, 0, 0.1 + i * 0.1], color2: col2 })
    }
  } else if (hair.kind === 'mohawk') {
    for (let i = 0; i < 7; i++) {
      const t = i / 6
      put(G.cone(0.13, 0.46 * len, 6), col, [0, 0.98 - t * 0.22, 0.62 - t * 1.3], { rot: [-0.35 - t * 0.6, 0, 0], color2: col2 })
    }
  } else if (hair.kind === 'tuft') {
    for (let i = 0; i < 5; i++) put(G.cone(0.1, 0.32 * len, 6), col, [(-0.2 + i * 0.1), 0.96, 0.02 + (i % 2) * 0.08], { rot: [-0.25, 0, (i - 2) * -0.25], color2: col2 })
  }
}

// ── Hats & headgear ─────────────────────────────────────────────────────────────
function addHat(mb: MeshBuilder, L: Layout, cfg: CharacterConfig, hat: HatSpec, prints: PrintLayer[]) {
  const c: V3 = [0, L.headY, L.headZ]
  const { rx, ry, rz } = L
  const P = (dx: number, dy: number, dz: number): V3 => [c[0] + dx * rx, c[1] + dy * ry, c[2] + dz * rz]
  const col = hat.color ?? '#d4262f'
  const col2 = hat.color2 ?? col
  const R = Math.max(rx, rz)
  if (hat.kind === 'wizard') {
    // drooping mint wizard hat with wide brim, dark band and a little star charm
    mb.add(G.cyl(R * 1.36, R * 1.46, 0.08, 20), col, { pos: P(0, 0.62, 0.0), rot: [-0.08, 0, 0.06], color2: col2 })
    mb.add(G.torus(R * 0.86, 0.11, 8, 20), hat.band ?? '#2c6f62', { pos: P(0, 0.72, -0.02), rot: [Math.PI / 2 - 0.1, 0, 0] })
    mb.add(G.cone(R * 0.96, R * 1.5, 18), col, { pos: P(-0.06, 1.22, -0.04), rot: [0.1, 0, 0.34], color2: col2 })
    mb.add(G.cone(R * 0.42, R * 0.86, 14), col2, { pos: P(-0.58, 1.64, -0.04), rot: [0.1, 0, 1.15] })
    mb.add(G.sphere(R * 0.2, 10, 8), col, { pos: P(0.52, 0.82, 0.5) })
    // star charm
    const sg = new THREE.ShapeGeometry(starShape(R * 0.3, R * 0.13, 5))
    const sm = new MeshBuilder()
    sm.add(sg, hat.starColor ?? '#ffd166', { pos: P(0.86, 0.78, 0.5), rot: [0.1, 0.5, -0.2] })
    mb.add(sg, hat.starColor ?? '#ffd166', { pos: P(0.86, 0.78, 0.5), rot: [0.1, 0.5, -0.2] })
  } else if (hat.kind === 'wizardStars') {
    mb.add(G.cyl(R * 1.34, R * 1.46, 0.08, 20), col, { pos: P(0, 0.6, 0), rot: [-0.06, 0, 0.04], color2: col2 })
    mb.add(G.torus(R * 0.86, 0.105, 8, 20), hat.band ?? col, { pos: P(0, 0.7, -0.02), rot: [Math.PI / 2 - 0.08, 0, 0] })
    mb.add(G.cone(R * 0.94, R * 1.42, 18), col, { pos: P(0.02, 1.2, -0.02), rot: [0.06, 0, -0.22], color2: col2 })
    mb.add(G.cone(R * 0.4, R * 0.8, 14), col2, { pos: P(0.42, 1.58, -0.02), rot: [0.06, 0, -1.2] })
    // scatter little flat stars over the cone
    const rng = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647) })()
    for (let i = 0; i < 9; i++) {
      const a = rng() * Math.PI * 2
      const hh = 0.78 + rng() * 0.72
      const rad = R * (0.94 * (1 - (hh - 0.72) / 1.42)) * 1.02
      const sg = new THREE.ShapeGeometry(starShape(R * 0.17, R * 0.075, 5))
      mb.add(sg, hat.starColor ?? '#ffe9a8', { pos: P(Math.sin(a) * rad / rx, hh, Math.cos(a) * rad / rz), rot: [0.1, a, rng() * 0.6] })
    }
  } else if (hat.kind === 'santa' || hat.kind === 'santaLowPoly') {
    const low = hat.kind === 'santaLowPoly'
    const seg = low ? 7 : 20
    mb.add(G.torus(R * 0.94, 0.15, low ? 6 : 10, low ? 7 : 24), '#f6f3ec', { pos: P(0, 0.56, 0), rot: [Math.PI / 2 - 0.14, 0, 0] })
    mb.add(G.cone(R * 0.92, R * 1.5, seg), col, { pos: P(0.14, 1.26, -0.06), rot: [0.22, 0, -0.36], color2: col2 })
    mb.add(G.sphere(R * 0.26, low ? 6 : 12, low ? 4 : 10), '#f6f3ec', { pos: P(0.84, 1.72, -0.1) })
  } else if (hat.kind === 'hardHat') {
    mb.add(G.sphere(R * 1.04, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), col, { pos: P(0, 0.36, 0), scale: [1, 1.05, 1.04], color2: col2 })
    mb.add(G.cyl(R * 1.42, R * 1.5, 0.08, 22), col, { pos: P(0, 0.48, 0.1), rot: [-0.06, 0, 0], color2: col2 })
    mb.add(G.rbox(R * 0.26, 0.1, R * 1.2, 0.04), col2, { pos: P(0, 0.78, 0.06), rot: [-0.06, 0, 0] })
  } else if (hat.kind === 'captain') {
    mb.add(G.cyl(R * 1.02, R * 0.92, 0.34, 20), col, { pos: P(0, 0.82, 0.0), color2: col2 })
    mb.add(G.cyl(R * 1.04, R * 1.04, 0.1, 20), hat.band ?? '#3a3d46', { pos: P(0, 0.68, 0) })
    mb.add(G.cyl(R * 0.92, R * 0.92, 0.07, 20), '#f2f2f0', { pos: P(0, 1.02, 0) })
    mb.add(G.rbox(R * 1.1, 0.07, R * 0.62, 0.05), '#22242a', { pos: P(0, 0.62, 0.78), rot: [0.18, 0, 0] })
    mb.add(G.cyl(R * 0.24, R * 0.24, 0.05, 14), '#f2a63a', { pos: P(0, 0.86, 0.9), rot: [Math.PI / 2 - 0.12, 0, 0] })
  } else if (hat.kind === 'primeCap') {
    // snapback cap: dome + flat brim + front "prime" badge
    mb.add(G.sphere(R * 1.03, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), col, { pos: P(0, 0.36, -0.02), scale: [1.02, 0.94, 1.04], color2: col2 })
    mb.add(G.rbox(R * 1.5, 0.07, R * 0.82, 0.04), hat.brim ?? '#2f5bff', { pos: P(0, 0.58, 0.82), rot: [0.12, 0, 0] })
    mb.add(G.sphere(R * 0.08, 8, 6), col2, { pos: P(0, 1.0, -0.02) })
    if (hat.text) {
      const tex = printTexture(`cap:${hat.text}:${col}`, 256, 128, (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h)
        ctx.fillStyle = '#3f8cff'
        ctx.font = 'italic 900 76px "Nunito Sans Variable", Arial, sans-serif'
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(hat.text!, w / 2, h / 2 - 4, w - 20)
        ctx.strokeStyle = '#3f8cff'
        ctx.lineWidth = 10
        ctx.beginPath()
        ctx.moveTo(w * 0.25, h * 0.8)
        ctx.quadraticCurveTo(w * 0.5, h * 0.92, w * 0.75, h * 0.8)
        ctx.stroke()
      })
      const g = new THREE.PlaneGeometry(R * 0.95, R * 0.5)
      g.rotateX(-0.32)
      g.translate(...P(0, 0.76, 0.84))
      prints.push({ tex, geo: g, basic: true, toneMapped: false })
    }
  } else if (hat.kind === 'headdress') {
    // gold headband with gems + tall fan of feathers
    mb.add(G.torus(R * 1.0, 0.09, 8, 24), '#8a6a2a', { pos: P(0, 0.52, 0), rot: [Math.PI / 2 - 0.1, 0, 0], scale: [1, 1, 0.9] })
    for (const dx of [-0.45, 0, 0.45]) mb.add(G.sphere(0.08, 8, 6), '#f2c14e', { pos: P(dx, 0.58, 0.86) })
    const n = 15
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      const ang = (t - 0.5) * 2.0
      const hgt = 1.3 + Math.sin(t * Math.PI) * 0.6
      const x = Math.sin(ang) * 0.9 * R
      const y = 0.72 + Math.cos(ang) * (hgt * 0.55)
      const z = -0.1 - Math.sin(t * Math.PI) * 0.18
      mb.add(G.sphere(0.2, 8, 6), i % 3 === 0 ? '#3a3028' : '#1d1a1c', { pos: P(x / rx, y, z), rot: [0.15, 0, -ang * 0.85], scale: [0.52, hgt * 1.3, 0.16], color2: '#6b5230' })
    }
    // little feather wisps
    for (const sx of [-1, 1]) mb.add(G.sphere(0.16, 8, 6), '#2c4f7a', { pos: P(sx * 1.2, 0.5, -0.3), rot: [0, 0, sx * 0.9], scale: [0.5, 1.6, 0.2] })
  } else if (hat.kind === 'headband') {
    mb.add(G.torus(R * 1.0, 0.1, 8, 24), col, { pos: P(0, 0.44, 0), rot: [Math.PI / 2 - 0.12, 0, 0], scale: [1, 1, 0.92] })
    mb.add(G.sphere(0.11, 10, 8), '#e23b2e', { pos: P(0.42, 0.5, 0.86), scale: [1, 1, 0.5] })
    // knot tails at the back
    for (const sx of [-1, 1]) mb.add(G.cone(0.1, 0.5, 6), col, { pos: P(-0.7 + sx * 0.14, 0.22, -0.82), rot: [2.6, 0, sx * 0.5] })
    const tex = printTexture('headband-dragon', 256, 96, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      ctx.strokeStyle = '#f4f4f4'
      ctx.lineWidth = 9
      ctx.beginPath()
      ctx.moveTo(20, 60)
      ctx.bezierCurveTo(50, 10, 80, 90, 110, 40)
      ctx.bezierCurveTo(130, 12, 150, 80, 180, 46)
      ctx.lineTo(210, 58)
      ctx.stroke()
      ctx.fillStyle = '#f4f4f4'
      ctx.beginPath()
      ctx.arc(214, 58, 10, 0, Math.PI * 2)
      ctx.fill()
    })
    const g = new THREE.CylinderGeometry(R * 1.01, R * 1.01, 0.3, 16, 1, true, -0.62, 1.24)
    g.rotateZ(0)
    g.translate(...P(0, 0.36, 0))
    // remap uv u along the visible arc
    prints.push({ tex, geo: g, basic: true, toneMapped: false })
  } else if (hat.kind === 'halo') {
    mb.add(G.torus(R * 0.72, 0.07, 8, 26), '#ffd24a', { pos: P(0, 1.86, -0.06), rot: [Math.PI / 2 - 0.26, 0, 0] })
  }
}

// ── Glasses ─────────────────────────────────────────────────────────────────────
function addGlasses(mb: MeshBuilder, L: Layout, cfg: CharacterConfig, gs: GlassesSpec, prints: PrintLayer[]) {
  const c: V3 = [0, L.headY, L.headZ]
  const { rx, ry, rz } = L
  if (gs.kind === 'none') return
  const frame = gs.frame ?? gs.color ?? '#1c1a1e'
  const lens = gs.lens ?? '#2a2420'
  const eyeY = c[1] + ry * 0.1
  const zf = c[2] + rz * 0.9
  const gap = rx * 0.46
  if (gs.kind === 'round' || gs.kind === 'shadesBlack') {
    const r = gs.kind === 'round' ? rx * 0.34 : rx * 0.38
    for (const sx of [-1, 1] as const) {
      mb.add(G.torus(r, r * 0.19, 8, 20), frame, { pos: [sx * gap, eyeY, zf], rot: [0, sx * 0.12, 0] })
      mb.add(G.circle(r * 0.96, 18), lens, { pos: [sx * gap + sx * 0.008, eyeY, zf + 0.008], rot: [0, sx * 0.12, 0] })
      mb.add(G.box(0.04, 0.04, rz * 0.9), frame, { pos: [sx * (rx * 0.86), eyeY + 0.02, c[2] + rz * 0.1], rot: [0, 0, 0] })
    }
    if (gs.kind === 'shadesBlack') {
      // wide single dark visor style
      mb.add(G.rbox(gap * 2 + r * 1.6, r * 0.55, 0.08, 0.06), '#151418', { pos: [0, eyeY + r * 0.36, zf + 0.01] })
    }
    mb.add(G.box(gap * 0.42, 0.05, 0.05), frame, { pos: [0, eyeY + 0.02, zf + 0.02] })
  } else if (gs.kind === 'square') {
    const w = rx * 0.62
    const h = ry * 0.46
    for (const sx of [-1, 1] as const) {
      mb.add(G.rbox(w, h, 0.1, 0.03), frame, { pos: [sx * (gap + 0.02), eyeY, zf], rot: [0, sx * 0.1, 0] })
      mb.add(G.rbox(w * 0.8, h * 0.74, 0.12, 0.02), lens, { pos: [sx * (gap + 0.02) + sx * 0.01, eyeY, zf + 0.02], rot: [0, sx * 0.1, 0] })
    }
    mb.add(G.box(gap * 0.5, 0.08, 0.08), frame, { pos: [0, eyeY + h * 0.12, zf + 0.02] })
  } else if (gs.kind === 'rectBlack') {
    const w = rx * 0.7
    const h = ry * 0.42
    for (const sx of [-1, 1] as const) {
      mb.add(G.rbox(w, 0.055, 0.07, 0.02), frame, { pos: [sx * (gap + 0.02), eyeY + h * 0.5, zf] })
      mb.add(G.rbox(w, 0.055, 0.07, 0.02), frame, { pos: [sx * (gap + 0.02), eyeY - h * 0.5, zf] })
      mb.add(G.rbox(0.05, h, 0.07, 0.02), frame, { pos: [sx * (gap + 0.02) - sx * w * 0.5, eyeY, zf] })
      mb.add(G.rbox(0.05, h, 0.07, 0.02), frame, { pos: [sx * (gap + 0.02) + sx * w * 0.5, eyeY, zf] })
      mb.add(G.box(0.04, 0.04, rz * 0.9), frame, { pos: [sx * (rx * 0.9), eyeY + 0.02, c[2] + rz * 0.1] })
    }
    mb.add(G.box(gap * 0.36, 0.05, 0.06), frame, { pos: [0, eyeY + h * 0.2, zf + 0.02] })
  } else if (gs.kind === 'pixel') {
    const w = rx * 0.62
    const h = ry * 0.46
    for (const sx of [-1, 1] as const) {
      mb.add(G.box(w, h, 0.08), frame, { pos: [sx * (gap + 0.02), eyeY, zf] })
      if (lens !== 'clear') mb.add(G.box(w * 0.74, h * 0.68, 0.1), lens, { pos: [sx * (gap + 0.02), eyeY, zf + 0.02] })
    }
    mb.add(G.box(gap * 0.5, 0.07, 0.08), frame, { pos: [0, eyeY + h * 0.14, zf + 0.02] })
    for (const sx of [-1, 1] as const) mb.add(G.box(0.05, 0.05, rz * 0.95), frame, { pos: [sx * (rx * 0.94), eyeY + 0.02, c[2] + rz * 0.06] })
  } else if (gs.kind === 'visor') {
    mb.add(G.rbox(rx * 1.5, ry * 0.5, 0.16, 0.08), frame, { pos: [0, eyeY, zf - 0.02] })
    mb.add(G.rbox(rx * 1.3, ry * 0.36, 0.14, 0.06), lens, { pos: [0, eyeY + 0.01, zf + 0.06], rot: [-0.1, 0, 0] })
    mb.add(G.torus(rx * 1.0, 0.08, 8, 22, Math.PI * 1.1), '#1f1d22', { pos: [c[0], eyeY + 0.02, c[2] - 0.02], rot: [Math.PI / 2, 0, Math.PI * 0.95], scale: [1, 1, 0.85] })
  } else if (gs.kind === 'vr') {
    // chunky white VR headset with a dark lens panel and pink strap
    mb.add(G.rbox(rx * 1.55, ry * 0.78, 0.34, 0.14), gs.color ?? '#f6f4ef', { pos: [0, eyeY + 0.02, zf + 0.04] })
    mb.add(G.rbox(rx * 1.32, ry * 0.58, 0.12, 0.1), gs.lens ?? '#2a2c33', { pos: [0, eyeY + 0.02, zf + 0.16] })
    mb.add(G.torus(rx * 1.02, 0.09, 8, 22), gs.frame ?? '#f08ab0', { pos: [c[0], eyeY + 0.04, c[2]], rot: [Math.PI / 2, 0, 0], scale: [1, 1.02, 0.9] })
    const tex = printTexture('vr-lens', 256, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = '#2a2c33'
      ctx.fillRect(0, 0, w, h)
      // two glowing eyes on the left lens, pink heart on the right
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.ellipse(w * 0.27, h * 0.52, 17, 22, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#2a2c33'
      ctx.beginPath()
      ctx.arc(w * 0.285, h * 0.55, 8, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ff5a8a'
      heart(ctx, w * 0.72, h * 0.5, 16)
      ctx.fill()
    })
    const g = new THREE.PlaneGeometry(rx * 1.24, ry * 0.5)
    g.translate(...[c[0], eyeY + 0.02, zf + 0.223])
    prints.push({ tex, geo: g, basic: true, toneMapped: false })
  }
}

// ── Prints (chest decals) ───────────────────────────────────────────────────────
function chestPrint(kind: PrintKind): THREE.CanvasTexture {
  return printTexture(`chest:${kind}`, 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h)
    if (kind === 'puzzle') {
      // orange jigsaw piece
      const x = 70, y = 70, s = 116
      ctx.fillStyle = '#f08a2a'
      ctx.strokeStyle = '#b85f12'
      ctx.lineWidth = 8
      ctx.beginPath()
      ctx.moveTo(x + 18, y)
      ctx.lineTo(x + s * 0.4, y)
      ctx.bezierCurveTo(x + s * 0.34, y - 30, x + s * 0.66, y - 30, x + s * 0.6, y)
      ctx.lineTo(x + s, y + 18)
      ctx.quadraticCurveTo(x + s + 4, y + 18, x + s, y + 24)
      ctx.lineTo(x + s, y + s * 0.4)
      ctx.bezierCurveTo(x + s + 30, y + s * 0.34, x + s + 30, y + s * 0.66, x + s, y + s * 0.6)
      ctx.lineTo(x + s - 18, y + s)
      ctx.lineTo(x + s * 0.6, y + s)
      ctx.bezierCurveTo(x + s * 0.66, y + s + 30, x + s * 0.34, y + s + 30, x + s * 0.4, y + s)
      ctx.lineTo(x + 18, y + s)
      ctx.quadraticCurveTo(x, y + s - 4, x, y + s - 20)
      ctx.lineTo(x, y + s * 0.6)
      ctx.bezierCurveTo(x - 30, y + s * 0.66, x - 30, y + s * 0.34, x, y + s * 0.4)
      ctx.lineTo(x, y + 20)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    } else if (kind === 'curio') {
      ctx.font = '900 84px "Nunito Sans Variable", Arial, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = 16
      ctx.strokeStyle = '#1c3f9e'
      ctx.strokeText('CURIO', w / 2, h / 2, w - 24)
      ctx.fillStyle = '#ffffff'
      ctx.fillText('CURIO', w / 2, h / 2, w - 24)
    } else if (kind === 'baseGod') {
      ctx.fillStyle = '#d93a3a'
      // up arrow
      ctx.beginPath()
      ctx.moveTo(w * 0.5, 14)
      ctx.lineTo(w * 0.74, 56)
      ctx.lineTo(w * 0.58, 56)
      ctx.lineTo(w * 0.58, 86)
      ctx.lineTo(w * 0.42, 86)
      ctx.lineTo(w * 0.42, 56)
      ctx.lineTo(w * 0.26, 56)
      ctx.closePath()
      ctx.fill()
      ctx.font = '900 44px "Nunito Sans Variable", Arial, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText("I'M WITH", w / 2, 136, w - 16)
      ctx.fillText('BASE GOD', w / 2, 184, w - 16)
    } else if (kind === 'plaid') {
      ctx.fillStyle = '#5a4632'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = 'rgba(30,22,14,0.6)'
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(i * 64 + 14, 0, 22, h)
        ctx.fillRect(0, i * 64 + 14, w, 22)
      }
      ctx.fillStyle = 'rgba(210,180,120,0.45)'
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(i * 64 + 50, 0, 5, h)
        ctx.fillRect(0, i * 64 + 50, w, 5)
      }
    } else if (kind === 'sweaterPattern') {
      const cols = ['#e8782e', '#f2a03a', '#d95a6a', '#f4c14e']
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        ctx.fillStyle = cols[(x + y * 2 + (x % 2)) % cols.length]
        ctx.fillRect(x * 32, y * 32, 32, 32)
        ctx.fillStyle = 'rgba(255,240,220,0.35)'
        ctx.fillRect(x * 32 + 12, y * 32 + 12, 8, 8)
      }
    } else if (kind === 'bluePattern') {
      ctx.fillStyle = '#2f4fa8'
      ctx.fillRect(0, 0, w, h)
      ctx.strokeStyle = '#14245c'
      ctx.lineWidth = 7
      for (let i = -8; i < 12; i++) {
        ctx.beginPath()
        ctx.moveTo(i * 32, 0)
        ctx.lineTo(i * 32 + 180, h)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(i * 32, h)
        ctx.lineTo(i * 32 + 180, 0)
        ctx.stroke()
      }
    } else if (kind === 'robeSwirl') {
      ctx.strokeStyle = '#b9bdc2'
      ctx.lineWidth = 14
      for (let k = 0; k < 3; k++) {
        ctx.beginPath()
        ctx.arc(w * 0.5, h * 0.55, 30 + k * 34, k * 1.4, k * 1.4 + 4.2)
        ctx.stroke()
      }
    } else if (kind === 'stripeTie') {
      ctx.fillStyle = '#e8b23a'
      ctx.fillRect(96, 0, 64, h)
      ctx.fillStyle = '#2a1f1a'
      for (let i = 0; i < 6; i++) ctx.fillRect(96, i * 46 + 10, 64, 14)
    }
  })
}

// ── Extras ──────────────────────────────────────────────────────────────────────
function addExtras(mb: MeshBuilder, L: Layout, cfg: CharacterConfig, prints: PrintLayer[]) {
  const c: V3 = [0, L.headY, L.headZ]
  const { rx, ry, rz } = L
  for (const ex of cfg.extras ?? []) {
    if (ex === 'shoulderCat') {
      // ginger kitten in a blue hard hat riding the left shoulder
      const sx = -L.shoulderX - 0.02
      const sy = L.shoulderY + 0.14
      const sz = 0.04
      mb.add(G.sphere(0.2, 14, 10), '#f0a04a', { pos: [sx, sy + 0.14, sz], scale: [1.05, 1.15, 1.3], color2: '#d97b2a' })
      mb.add(G.sphere(0.19, 14, 10), '#f4ad55', { pos: [sx, sy + 0.42, sz + 0.16] })
      for (const ex2 of [-1, 1]) mb.add(G.cone(0.07, 0.14, 6), '#f0a04a', { pos: [sx + ex2 * 0.12, sy + 0.58, sz + 0.14], rot: [0, 0, ex2 * -0.3] })
      mb.add(G.sphere(0.05, 8, 6), '#ffe2b8', { pos: [sx, sy + 0.38, sz + 0.32], scale: [1.5, 0.9, 0.8] })
      for (const ex2 of [-1, 1]) mb.add(G.sphere(0.024, 6, 6), '#1c1614', { pos: [sx + ex2 * 0.075, sy + 0.46, sz + 0.33] })
      mb.add(G.sphere(0.028, 6, 6), '#ff8f8f', { pos: [sx, sy + 0.4, sz + 0.355] })
      // blue hard hat
      mb.add(G.sphere(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), '#2f6bff', { pos: [sx, sy + 0.55, sz + 0.15], scale: [1.05, 0.9, 1.05], color2: '#1c48c8' })
      mb.add(G.cyl(0.24, 0.25, 0.04, 14), '#2f6bff', { pos: [sx, sy + 0.57, sz + 0.18], rot: [-0.1, 0, 0] })
      // tail curling up behind
      mb.add(G.torus(0.14, 0.045, 6, 12, Math.PI * 1.2), '#f0a04a', { pos: [sx - 0.1, sy + 0.2, sz - 0.24], rot: [0.3, 0.5, 0.6] })
    } else if (ex === 'headPom') {
      // fluffy purple pom-pom creature with eyes and a little orange beak
      const py = c[1] + ry * 0.98
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        mb.add(G.sphere(0.12, 8, 6), i % 2 ? '#9a55e0' : '#7b3fc8', { pos: [Math.sin(a) * 0.14, py + 0.16 + Math.cos(a * 2) * 0.03, c[2] + Math.cos(a) * 0.14] })
      }
      mb.add(G.sphere(0.17, 12, 10), '#8a48d8', { pos: [0, py + 0.16, c[2]] })
      for (const sx of [-1, 1]) {
        mb.add(G.sphere(0.065, 10, 8), '#ffffff', { pos: [sx * 0.07, py + 0.19, c[2] + 0.14] })
        mb.add(G.sphere(0.032, 8, 6), '#1a1418', { pos: [sx * 0.07, py + 0.19, c[2] + 0.19] })
        mb.add(G.sphere(0.016, 6, 6), '#ffffff', { pos: [sx * 0.07 + 0.012, py + 0.205, c[2] + 0.215] })
      }
      mb.add(G.cone(0.045, 0.08, 8), '#ff9a2a', { pos: [0, py + 0.145, c[2] + 0.19], rot: [Math.PI / 2, 0, 0] })
    } else if (ex === 'catPin') {
      mb.add(G.sphere(0.11, 10, 8), '#8a5ad8', { pos: [L.shoulderX - 0.12, L.shoulderY + 0.08, L.torsoD * 0.5 + 0.06], scale: [1, 1, 0.5] })
      mb.add(G.sphere(0.1, 10, 8), '#f4f0fa', { pos: [L.shoulderX - 0.12, L.shoulderY + 0.04, L.torsoD * 0.5 + 0.09], scale: [1, 0.8, 0.4] })
      for (const sx of [-1, 1]) mb.add(G.cone(0.04, 0.08, 6), '#8a5ad8', { pos: [L.shoulderX - 0.12 + sx * 0.06, L.shoulderY + 0.13, L.torsoD * 0.5 + 0.07] })
    } else if (ex === 'earring') {
      for (const sx of [-1, 1]) mb.add(G.torus(0.06, 0.022, 6, 12), '#f2c14e', { pos: [sx * rx * 0.96, c[1] - ry * 0.42, c[2] + 0.08] })
    } else if (ex === 'beardFluff') {
      const col = '#a9d4f2'
      mb.add(G.sphere(0.3, 14, 10), col, { pos: [0, c[1] - ry * 0.62, c[2] + rz * 0.34], scale: [1.25, 0.9, 0.72] })
      mb.add(G.sphere(0.24, 12, 8), col, { pos: [0, c[1] - ry * 0.95, c[2] + rz * 0.4], scale: [1, 0.95, 0.7] })
      mb.add(G.sphere(0.15, 10, 8), col, { pos: [0, c[1] - ry * 1.25, c[2] + rz * 0.42], scale: [1, 0.95, 0.7] })
      for (const sx of [-1, 1]) mb.add(G.sphere(0.13, 10, 8), col, { pos: [sx * 0.26, c[1] - ry * 0.52, c[2] + rz * 0.3], scale: [0.9, 1, 0.7] })
    } else if (ex === 'faceGoldHalf') {
      // metallic gold half-mask covering the character's right side (viewer's left is tattooed)
      mb.add(G.sphere(rx * 1.008, 18, 14, Math.PI * 0.02, Math.PI * 0.98, Math.PI * 0.34, Math.PI * 0.52), '#f2c14e', { pos: [0, c[1] + ry * 0.04, c[2]], rot: [0, -0.06, 0] })
      mb.add(G.sphere(0.085, 10, 8), '#2f6bff', { pos: [rx * 0.42, c[1] + ry * 0.1, c[2] + rz * 0.86] })
      mb.add(G.sphere(0.035, 8, 6), '#bfe0ff', { pos: [rx * 0.42, c[1] + ry * 0.1, c[2] + rz * 0.92] })
    } else if (ex === 'bunnyEars') {
      for (const sx of [-1, 1]) mb.add(G.sphere(0.1, 10, 8), cfg.skin, { pos: [sx * 0.2, c[1] + ry * 1.22, c[2] - 0.02], scale: [0.62, 1.7, 0.55], rot: [0, 0, sx * -0.22] })
    } else if (ex === 'collarBell') {
      mb.add(G.sphere(0.08, 10, 8), '#f2c14e', { pos: [0, L.neckY - 0.1, L.torsoD * 0.42] })
    }
  }
  void prints
}

// ── Props ───────────────────────────────────────────────────────────────────────
function addProp(mb: MeshBuilder, L: Layout, cfg: CharacterConfig, prop: PropSpec, handHint: V3, prints: PrintLayer[]): { pos: V3; color: string; size: number } | null {
  const p = handHint
  let glow: { pos: V3; color: string; size: number } | null = null
  switch (prop.kind) {
    case 'lantern': {
      const base: V3 = [p[0] - 0.02, p[1] - 0.52, p[2] + 0.08]
      mb.add(G.torus(0.08, 0.022, 6, 12), '#f2c14e', { pos: [base[0], base[1] + 0.36, base[2]], rot: [Math.PI / 2, 0, 0] })
      mb.add(G.cone(0.18, 0.14, 8), '#3a2d24', { pos: [base[0], base[1] + 0.26, base[2]] })
      mb.add(G.cyl(0.15, 0.17, 0.32, 8), '#ffcf7a', { pos: [base[0], base[1] + 0.04, base[2]] })
      mb.add(G.cyl(0.19, 0.2, 0.07, 8), '#3a2d24', { pos: [base[0], base[1] - 0.15, base[2]] })
      for (const a of [0, Math.PI / 2]) mb.add(G.box(0.03, 0.34, 0.03), '#3a2d24', { pos: [base[0], base[1] + 0.04, base[2]], rot: [0, a, 0] })
      glow = { pos: [base[0], base[1] + 0.04, base[2] + 0.1], color: '#ffb85c', size: 1.7 }
      break
    }
    case 'giftBlue':
    case 'giftRed':
    case 'giftGold': {
      const c = prop.kind === 'giftBlue' ? '#2f6bff' : prop.kind === 'giftRed' ? '#e23b3b' : '#f2b632'
      const rib = prop.kind === 'giftGold' ? '#e23b3b' : '#ffd166'
      const x = p[0] - 0.04, y = p[1] - 0.12, z = p[2] + 0.12
      const w = 0.42, h = 0.36, d = 0.38
      mb.add(G.rbox(w, h, d, 0.05, 2), c, { pos: [x, y, z], rot: [0, 0.2, 0] })
      mb.add(G.rbox(w * 1.08, h * 0.26, d * 1.08, 0.04, 2), c, { pos: [x, y + h * 0.44, z], rot: [0, 0.2, 0] })
      mb.add(G.box(w * 0.2, h * 1.03, d * 1.05), rib, { pos: [x, y, z], rot: [0, 0.2, 0] })
      mb.add(G.box(w * 1.06, h * 1.03, d * 0.2), rib, { pos: [x, y, z], rot: [0, 0.2, 0] })
      mb.add(G.sphere(0.08, 8, 6), rib, { pos: [x - 0.07, y + h * 0.62, z + 0.02], scale: [1, 0.7, 0.6], rot: [0, 0.2, 0.5] })
      mb.add(G.sphere(0.08, 8, 6), rib, { pos: [x + 0.09, y + h * 0.62, z - 0.03], scale: [1, 0.7, 0.6], rot: [0, 0.2, -0.5] })
      break
    }
    case 'basket': {
      const x = p[0] - 0.06, y = p[1] - 0.18, z = p[2] + 0.14
      mb.add(G.cyl(0.27, 0.22, 0.28, 14), '#c98a3e', { pos: [x, y, z], color2: '#9a6228' })
      mb.add(G.torus(0.27, 0.035, 6, 18), '#e2a955', { pos: [x, y + 0.15, z], rot: [Math.PI / 2, 0, 0] })
      mb.add(G.torus(0.24, 0.03, 6, 16, Math.PI), '#a86c2c', { pos: [x, y + 0.15, z], rot: [0, 0, 0] })
      // cute steamed bun with a tiny face
      mb.add(G.sphere(0.16, 14, 10), '#fff2d8', { pos: [x, y + 0.26, z], scale: [1, 0.9, 1] })
      for (const sx of [-1, 1]) mb.add(G.sphere(0.02, 6, 6), '#2a1c16', { pos: [x + sx * 0.055, y + 0.28, z + 0.14] })
      mb.add(G.sphere(0.018, 6, 6), '#e88a8a', { pos: [x + 0.02, y + 0.25, z + 0.152] })
      break
    }
    case 'snowglobe': {
      const x = p[0] - 0.02, y = p[1] - 0.02, z = p[2] + 0.16
      mb.add(G.cyl(0.16, 0.2, 0.12, 16), '#7b3fc8', { pos: [x, y + 0.02, z] })
      mb.add(G.sphere(0.21, 18, 14), '#cfe6ff', { pos: [x, y + 0.24, z] })
      mb.add(G.sphere(0.085, 10, 8), '#8a48d8', { pos: [x, y + 0.18, z + 0.12] })
      for (const sx of [-1, 1]) mb.add(G.sphere(0.02, 6, 6), '#ffffff', { pos: [x + sx * 0.035, y + 0.2, z + 0.19] })
      break
    }
    case 'hammer': {
      // blue pixel/glitch hammer held aloft
      const x = p[0] + 0.04, y = p[1], z = p[2] + 0.04
      beam(mb, [x - 0.16, y - 0.62, z - 0.14], [x + 0.12, y + 0.3, z + 0.08], 0.05, '#8fb6ff')
      const hx = x + 0.2, hy = y + 0.4, hz = z + 0.12
      const blue = '#2f5bff'
      const blue2 = '#6b93ff'
      const blk: Array<[number, number, number, number, number, number, string]> = [
        [0.62, 0.2, 0.22, 0, 0.1, 0, blue],
        [0.2, 0.24, 0.22, -0.36, 0.0, 0, blue2],
        [0.24, 0.22, 0.22, 0.34, 0.02, 0, blue],
        [0.2, 0.2, 0.22, -0.6, -0.06, 0, blue],
        [0.5, 0.2, 0.22, 0.08, -0.22, 0, blue2],
        [0.3, 0.2, 0.22, 0.3, -0.2, 0, blue],
      ]
      for (const [w, h, d, dx, dy, dz, c] of blk) mb.add(G.box(w, h, d), c, { pos: [hx + dx, hy + dy, hz + dz], rot: [0, 0.3, 0.42] })
      break
    }
    case 'plate': {
      const x = p[0] - 0.06, y = p[1] - 0.08, z = p[2] + 0.14
      mb.add(G.cyl(0.28, 0.24, 0.04, 18), '#f6f4ee', { pos: [x, y, z] })
      for (const [dx, dz, rot] of [[-0.1, 0.04, 0.4], [0.06, 0.06, -0.3], [0.0, -0.08, 0.1]] as Array<[number, number, number]>) {
        mb.add(G.sphere(0.1, 10, 8), '#6f9a3a', { pos: [x + dx, y + 0.07, z + dz], scale: [0.62, 0.58, 1.55], rot: [0, rot, 0], color2: '#4d7a28' })
      }
      break
    }
    case 'letter': {
      const x = p[0] + 0.02, y = p[1] + 0.1, z = p[2] + 0.2
      mb.add(G.rbox(0.4, 0.28, 0.04, 0.02), '#fffaf0', { pos: [x, y, z], rot: [0.2, -0.2, 0.15] })
      mb.add(G.sphere(0.06, 8, 6), '#d62839', { pos: [x, y, z + 0.035], scale: [1, 1, 0.4] })
      break
    }
    case 'cane': {
      const x = p[0] + 0.06, y = p[1] - 0.3, z = p[2] + 0.16
      mb.add(G.cyl(0.045, 0.045, 1.1, 8), '#f4d35e', { pos: [x, y, z] })
      mb.add(G.torus(0.13, 0.05, 8, 14, Math.PI), '#f4d35e', { pos: [x + 0.13, y + 0.55, z] })
      mb.add(G.sphere(0.09, 10, 8), '#f2c14e', { pos: [x, y + 0.62, z] })
      break
    }
    case 'star': {
      const x = p[0] + 0.02, y = p[1] + 0.14, z = p[2] + 0.18
      mb.add(G.cyl(0.035, 0.035, 0.7, 6), '#f2ead8', { pos: [x, y, z], rot: [0.3, 0, -0.25] })
      mb.add(G.cone(0.16, 0.16, 5), '#ffd24a', { pos: [x + 0.05, y + 0.42, z + 0.08], rot: [Math.PI / 2, 0, 0] })
      break
    }
    case 'mask': {
      // the pixel-art mask is a textured plane added in buildCharacter(); here only a short handle
      const x = p[0] + 0.04, y = p[1] + 0.02, z = p[2] + 0.06
      mb.add(G.cyl(0.035, 0.035, 0.5, 6), '#2a2024', { pos: [x, y - 0.1, z - 0.04], rot: [0.2, 0, -0.15] })
      break
    }
    default:
      break
  }
  return glow
}

// ── Heads & special bodies ──────────────────────────────────────────────────────
function addHeadBase(mb: MeshBuilder, L: Layout, cfg: CharacterConfig) {
  const c: V3 = [0, L.headY, L.headZ]
  // neck
  if (cfg.body !== 'penguin' && cfg.body !== 'cat') {
    const neckCol = cfg.body === 'duck' ? '#f8f6f0' : cfg.body === 'goat' ? '#231e20' : cfg.skin
    mb.add(G.cyl(0.12, 0.14, 0.2, 10), neckCol, { pos: [0, L.neckY, 0] })
  }
  if (cfg.body === 'goat') {
    // goat head: grey human-ish face at the front of a dark furry skull, long muzzle
    mb.add(G.sphere(0.4, 18, 14), '#231e20', { pos: [c[0], c[1], c[2] - 0.06], scale: [1.0, 1.0, 0.95] })
    mb.add(G.sphere(0.33, 18, 14), cfg.skin, { pos: [c[0], c[1] - 0.02, c[2] + 0.2], scale: [0.98, 1.04, 0.82] })
    // ears
    for (const sx of [-1, 1]) mb.add(G.sphere(0.12, 10, 8), cfg.skin, { pos: [c[0] + sx * 0.42, c[1] + 0.08, c[2] - 0.04], rot: [0, 0, sx * -0.9], scale: [0.5, 1.4, 0.8] })
    // huge curled ram horns — coiled at the sides of the head like a ram's spiral
    for (const sx of [-1, 1]) {
      const hx = c[0] + sx * 0.36
      const hy = c[1] + 0.2
      const hz = c[2] + 0.02
      mb.add(G.torus(0.24, 0.11, 8, 20, Math.PI * 1.72), '#5a4630', { pos: [hx, hy, hz], rot: [0.18, sx * 0.5, sx * -0.55], color2: '#2c2118' })
      for (let k = 0; k < 3; k++) mb.add(G.torus(0.24, 0.04, 6, 16, Math.PI * 1.72), '#33281c', { pos: [hx + sx * 0.012 * k, hy, hz - 0.022 * k], rot: [0.18, sx * 0.5, sx * -0.55] })
    }
    // fluffy fur collar
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      mb.add(G.sphere(0.17, 8, 6), i % 2 ? '#1c181a' : '#2a2426', { pos: [Math.sin(a) * 0.34, L.neckY - 0.02, Math.cos(a) * 0.26] })
    }
    // muscular fur torso tufts on shoulders
    for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) mb.add(G.sphere(0.14, 8, 6), '#221d1f', { pos: [sx * (L.shoulderX + 0.02 + i * 0.02), L.shoulderY + 0.05 - i * 0.16, -0.04 + i * 0.03], scale: [1.1, 0.9, 1] })
    return
  }
  if (cfg.body === 'block') {
    const b = L.block ?? 0.64
    mb.add(G.rbox(b, b * 0.96, b * 0.92, 0.06, 2), cfg.head?.color ?? cfg.skin, { pos: [c[0], c[1], c[2]] })
    return
  }
  if (cfg.body === 'owl') {
    const b = L.block ?? 0.62
    mb.add(G.rbox(b, b * 0.98, b * 0.9, 0.08, 2), cfg.head?.color ?? cfg.skin, { pos: [c[0], c[1], c[2]] })
    // wings + fluffy chest marking
    for (const sx of [-1, 1]) mb.add(G.rbox(0.14, 0.56, 0.36, 0.06), '#b9bcc4', { pos: [sx * (L.torsoW * 0.5 + 0.04), L.torsoY + 0.06, 0], rot: [0, 0, sx * 0.12] })
    for (let i = 0; i < 3; i++) mb.add(G.sphere(0.09, 8, 6), '#d9dbe0', { pos: [-0.1 + i * 0.1, L.torsoY + 0.1 - (i % 2) * 0.1, L.torsoD * 0.5 + 0.02], scale: [1.3, 0.7, 0.5] })
    return
  }
  if (cfg.body === 'dog') {
    mb.add(G.sphere(L.rx, 20, 16), cfg.skin, { pos: [c[0], c[1], c[2]], scale: [1, L.ry / L.rx, L.rz / L.rx], color2: '#2f5fd0' })
    // long snout + big black nose
    mb.add(G.sphere(0.25, 16, 12), cfg.skin, { pos: [c[0], c[1] - 0.08, c[2] + 0.42], scale: [1.0, 0.78, 1.15], color2: '#2f5fd0' })
    mb.add(G.sphere(0.14, 14, 10), '#17161a', { pos: [c[0], c[1] - 0.03, c[2] + 0.7], scale: [1.08, 0.86, 0.86] })
    mb.add(G.sphere(0.04, 8, 6), '#3c3c44', { pos: [c[0] - 0.04, c[1] + 0.02, c[2] + 0.8], scale: [1.4, 0.6, 0.5] })
    // ears poking through the hat
    for (const sx of [-1, 1]) mb.add(G.sphere(0.16, 10, 8), '#2f5fd0', { pos: [c[0] + sx * 0.3, c[1] + 0.46, c[2] - 0.02], scale: [0.62, 1.25, 0.62], rot: [0, 0, sx * -0.25] })
    return
  }
  if (cfg.body === 'duck') {
    mb.add(G.sphere(L.rx, 20, 16), cfg.skin, { pos: [c[0], c[1], c[2]], scale: [1, L.ry / L.rx, L.rz / L.rx], color2: '#e8e4d8' })
    // bill: flat orange upper + lower
    mb.add(G.sphere(0.24, 16, 10), '#ff9a2a', { pos: [c[0], c[1] - 0.1, c[2] + 0.46], scale: [1.0, 0.36, 1.05], color2: '#f08a1a' })
    mb.add(G.sphere(0.19, 12, 8), '#f08a1a', { pos: [c[0], c[1] - 0.16, c[2] + 0.44], scale: [1.0, 0.22, 0.98] })
    return
  }
  if (cfg.body === 'penguin') {
    const color = cfg.head?.color ?? cfg.skin
    mb.add(G.sphere(L.rx, 20, 16), color, { pos: [c[0], c[1], c[2]], scale: [1, L.ry / L.rx, L.rz / L.rx] })
    // white face mask
    mb.add(G.sphere(L.rx * 0.86, 18, 14), '#fbfaf6', { pos: [c[0], c[1] - 0.04, c[2] + 0.12], scale: [0.86, 0.84, 0.6] })
    // beak
    mb.add(G.sphere(0.12, 12, 8), '#ff9a2a', { pos: [c[0], c[1] - 0.12, c[2] + L.rz + 0.04], scale: [1.25, 0.7, 0.9], color2: '#f08a1a' })
    return
  }
  if (cfg.body === 'cat') {
    mb.add(G.sphere(L.rx, 20, 16), cfg.skin, { pos: [c[0], c[1], c[2]], scale: [1, L.ry / L.rx, L.rz / L.rx], color2: '#e0863a' })
    // chubby cheeks
    for (const sx of [-1, 1]) mb.add(G.sphere(0.24, 14, 10), cfg.skin, { pos: [c[0] + sx * 0.3, c[1] - 0.12, c[2] + 0.16], color2: '#e0863a' })
    // ears
    for (const sx of [-1, 1]) {
      mb.add(G.cone(0.17, 0.3, 8), cfg.skin, { pos: [c[0] + sx * 0.34, c[1] + L.ry * 0.86, c[2] - 0.02], rot: [0, 0, sx * -0.28], color2: '#d0742e' })
      mb.add(G.cone(0.09, 0.18, 8), '#ffc2b8', { pos: [c[0] + sx * 0.33, c[1] + L.ry * 0.84, c[2] + 0.04], rot: [0, 0, sx * -0.28] })
    }
    // white muzzle + pink nose
    mb.add(G.sphere(0.19, 14, 10), '#fff1df', { pos: [c[0], c[1] - 0.14, c[2] + L.rz * 0.86], scale: [1.3, 0.8, 0.72] })
    mb.add(G.sphere(0.06, 10, 8), '#ff8fa0', { pos: [c[0], c[1] - 0.06, c[2] + L.rz + 0.06], scale: [1.3, 0.85, 0.7] })
    // tail
    mb.add(G.cyl(0.09, 0.11, 0.8, 10), '#e8954a', { pos: [0.3, 0.6, -L.torsoD * 0.62], rot: [0.5, 0, -0.5], color2: '#c9762f' })
    for (let i = 0; i < 3; i++) mb.add(G.torus(0.105, 0.035, 6, 12), '#b0622a', { pos: [0.3 - i * 0.05, 0.38 + i * 0.2, -L.torsoD * 0.62 - 0.1 + i * 0.11], rot: [0.5 - Math.PI / 2, 0, -0.5] })
    return
  }
  if (cfg.body === 'horse') {
    // head skull + long down-tilted muzzle + pink nose tip
    mb.add(G.sphere(0.34, 18, 14), cfg.skin, { pos: [c[0], c[1] + 0.04, c[2] - 0.02], scale: [0.92, 1.0, 1.05], color2: '#74482a' })
    mb.add(G.sphere(0.23, 16, 12), cfg.skin, { pos: [c[0], c[1] - 0.2, c[2] + 0.42], rot: [0.55, 0, 0], scale: [0.95, 0.95, 1.75], color2: '#7c4f2e' })
    mb.add(G.sphere(0.15, 14, 10), '#f0a0bc', { pos: [c[0], c[1] - 0.42, c[2] + 0.72], scale: [1.05, 0.95, 0.75] })
    for (const sx of [-1, 1]) mb.add(G.sphere(0.04, 8, 6), '#5a2f24', { pos: [c[0] + sx * 0.07, c[1] - 0.38, c[2] + 0.8], scale: [1, 1.4, 0.6] })
    // ears
    for (const sx of [-1, 1]) mb.add(G.cone(0.1, 0.32, 8), cfg.skin, { pos: [c[0] + sx * 0.17, c[1] + 0.42, c[2] - 0.1], rot: [-0.2, 0, sx * -0.22], color2: '#74482a' })
    return
  }
  if (cfg.body === 'mannequin') {
    mb.add(G.sphere(L.rx, 22, 18), cfg.head?.color ?? cfg.skin, { pos: [c[0], c[1], c[2]], scale: [1, L.ry / L.rx, L.rz / L.rx] })
    // smooth featureless gloss plate
    mb.add(G.sphere(L.rx * 0.86, 18, 14), '#26272e', { pos: [c[0], c[1] - 0.02, c[2] + 0.05], scale: [0.9, 1.08, 0.86] })
    return
  }
  // humans + chibi
  mb.add(G.sphere(L.rx, 22, 18), cfg.head?.color ?? cfg.skin, { pos: [c[0], c[1], c[2]], scale: [1, L.ry / L.rx, L.rz / L.rx], color2: cfg.head?.color ?? cfg.skin })
  for (const sx of [-1, 1]) mb.add(G.sphere(0.075, 10, 8), cfg.skin, { pos: [c[0] + sx * (L.rx - 0.01), c[1] - 0.02, c[2]], scale: [0.55, 1.0, 0.8] })
}

// ── Main builder ────────────────────────────────────────────────────────────────
export function buildCharacter(cfg: CharacterConfig): BuiltCharacter {
  const L = layoutFor(cfg)
  const mb = new MeshBuilder()
  const prints: PrintLayer[] = []
  const body = cfg.body
  const pose: PoseKind = cfg.pose ?? 'idle'

  addLegsAndTorso(mb, L, cfg)

  // arms
  let waveArm: BuiltCharacter['waveArm'] = null
  let handHint: V3 = [0.3, 1.0, 0.44]
  if (pose === 'waveR' || pose === 'waveL') {
    const side: 1 | -1 = pose === 'waveR' ? 1 : -1
    addArm(mb, L, side === 1 ? -1 : 1, 'idle', cfg)
    // separate waving arm geometry in pivot space (hanging down -Y)
    const am = new MeshBuilder()
    const u = L.limb
    am.add(G.cyl(L.armR * 1.02, L.armR * 1.08, 0.5 * u, 10), cfg.outfit.main, { pos: [0, -0.25 * u, 0], color2: cfg.outfit.secondary ?? cfg.outfit.main })
    am.add(G.cyl(L.armR * 0.9, L.armR * 0.98, 0.44 * u, 10), cfg.outfit.main, { pos: [0, -0.69 * u, 0.03], color2: cfg.outfit.secondary ?? cfg.outfit.main })
    am.add(G.sphere(L.armR * 1.08, 12, 10), cfg.outfit.hands ?? cfg.skin, { pos: [0, -0.95 * u, 0.05] })
    waveArm = { geo: am.build(), pivot: [side * L.shoulderX, L.shoulderY, 0], base: [0, 0, side * 2.35] }
  } else if (pose === 'hold' && cfg.prop) {
    const hL = addArm(mb, L, -1, 'hold', cfg)
    const hR = addArm(mb, L, 1, 'hold', cfg)
    handHint = [(hL[0] + hR[0]) / 2, Math.min(hL[1], hR[1]), Math.max(hL[2], hR[2])]
  } else {
    const hL = addArm(mb, L, -1, pose, cfg)
    const hR = addArm(mb, L, 1, pose, cfg)
    handHint = hR
    if (cfg.prop) handHint = cfg.prop.hand === 'L' ? hL : hR
  }

  addHeadBase(mb, L, cfg)
  if (cfg.hair) addHair(mb, L, cfg, cfg.hair)
  if (cfg.hat) addHat(mb, L, cfg, cfg.hat, prints)
  if (cfg.glasses) addGlasses(mb, L, cfg, cfg.glasses, prints)
  addExtras(mb, L, cfg, prints)

  // glowing lantern etc. (needs hand hint before prop geometry)
  let glow: BuiltCharacter['glow'] = null
  if (cfg.prop && cfg.prop.kind !== 'none') glow = addProp(mb, L, cfg, cfg.prop, handHint, prints)

  // chest print decal
  if (cfg.outfit.print) {
    const tex = chestPrint(cfg.outfit.print)
    const size = cfg.outfit.print === 'puzzle' ? 0.3 : cfg.outfit.print === 'curio' || cfg.outfit.print === 'baseGod' ? 0.46 : 0.5
    const g = facePatchGeometry(L.torsoW * 0.5, L.torsoH * 0.5, L.torsoD * 0.5, cfg.outfit.print === 'baseGod' || cfg.outfit.print === 'curio' ? 0.72 : 0.56, cfg.outfit.print === 'baseGod' ? 0.42 : 0.62, 1.035)
    g.translate(0, L.torsoY, 0)
    void size
    prints.push({ tex, geo: g, basic: true, toneMapped: false })
  }

  // pixel-art mask held aloft (p31)
  if (cfg.prop && cfg.prop.kind === 'mask') {
    const tex = faceTexture({ eyes: 'none', eyeColor: '#000', pixel: 'p31mask' }, 'prop:p31mask')
    const g = new THREE.PlaneGeometry(0.62, 0.62)
    g.rotateY(-0.25)
    g.rotateZ(0.08)
    g.translate(handHint[0] + 0.08, handHint[1] + 0.34, handHint[2] + 0.16)
    prints.push({ tex, geo: g, basic: true, toneMapped: false })
  }

  // face decal
  let face: BuiltCharacter['face'] = null
  if (cfg.face) {
    const tex = faceTexture(cfg.face, `face:${cfg.id}`)
    let geo: THREE.BufferGeometry
    if (cfg.body === 'block' || cfg.body === 'owl') {
      const b = L.block ?? 0.64
      geo = new THREE.PlaneGeometry(b * 0.98, b * 0.96)
      geo.translate(0, L.headY, L.headZ + b * 0.46 + 0.012)
    } else if (cfg.body === 'dog') {
      geo = facePatchGeometry(L.rx, L.ry, L.rz, 0.86, 0.66, 1.016)
      geo.translate(0, L.headY + 0.08, L.headZ + 0.04)
    } else if (cfg.body === 'goat') {
      geo = facePatchGeometry(0.33, 0.34, 0.28, 0.9, 0.8, 1.03)
      geo.translate(0, L.headY - 0.02, L.headZ + 0.2)
    } else if (cfg.body === 'duck') {
      geo = facePatchGeometry(L.rx, L.ry, L.rz, 0.9, 0.62, 1.016)
      geo.translate(0, L.headY + 0.05, L.headZ)
    } else if (cfg.body === 'horse') {
      geo = facePatchGeometry(0.34, 0.34, 0.36, 0.9, 0.62, 1.03)
      geo.translate(0, L.headY + 0.04, L.headZ - 0.02)
    } else {
      geo = facePatchGeometry(L.rx, L.ry, L.rz, 0.98, 0.82, 1.014)
      geo.translate(0, L.headY, L.headZ)
    }
    face = { tex, geo }
  }

  const height = (L.headY + L.ry + (cfg.hat && cfg.hat.kind !== 'none' ? 0.62 : 0.38)) * (cfg.scale ?? 1)
  return {
    geo: mb.build(),
    face,
    prints,
    waveArm,
    glow,
    height,
    ringRadius: 0.62 * (cfg.scale ?? 1),
    // overall scale is applied by the component
  }
}

export function printHelpers() {
  return { heart, star }
}
