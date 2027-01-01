// Small geometry toolkit: merged, vertex-coloured "toon" meshes built from
// primitives. Merging keeps every character to a handful of draw calls while
// still letting each one have bespoke hair, hats, glasses, outfits and props.

import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export interface Placement {
  pos?: [number, number, number]
  rot?: [number, number, number]
  scale?: [number, number, number] | number
  /** Optional second colour for a bottom→top gradient across the piece. */
  color2?: string
}

type Euler = [number, number, number]
type Vec = [number, number, number]

const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _p = new THREE.Vector3()
const _s = new THREE.Vector3()

export class MeshBuilder {
  private parts: THREE.BufferGeometry[] = []

  add(geometry: THREE.BufferGeometry, color: string, place: Placement = {}): this {
    let g = geometry.index ? geometry.toNonIndexed() : geometry.clone()
    // keep only attributes every primitive shares
    for (const name of Object.keys(g.attributes)) {
      if (name !== 'position' && name !== 'normal') g.deleteAttribute(name)
    }
    if (!g.attributes.normal) g.computeVertexNormals()
    const { pos = [0, 0, 0], rot = [0, 0, 0], scale = 1 } = place
    _p.set(pos[0], pos[1], pos[2])
    _e.set(rot[0], rot[1], rot[2], 'XYZ')
    _q.setFromEuler(_e)
    if (typeof scale === 'number') _s.set(scale, scale, scale)
    else _s.set(scale[0], scale[1], scale[2])
    _m.compose(_p, _q, _s)
    g.applyMatrix4(_m)
    g.morphAttributes = {}

    const count = g.attributes.position.count
    const colors = new Float32Array(count * 3)
    const c1 = new THREE.Color(color)
    if (place.color2) {
      const c2 = new THREE.Color(place.color2)
      // determine vertical range of the transformed piece
      let lo = Infinity
      let hi = -Infinity
      const arr = g.attributes.position.array as ArrayLike<number>
      for (let i = 1; i < arr.length; i += 3) {
        const y = arr[i]
        if (y < lo) lo = y
        if (y > hi) hi = y
      }
      const span = Math.max(1e-4, hi - lo)
      for (let i = 0; i < count; i++) {
        const t = (arr[i * 3 + 1] - lo) / span
        colors[i * 3] = c1.r + (c2.r - c1.r) * t
        colors[i * 3 + 1] = c1.g + (c2.g - c1.g) * t
        colors[i * 3 + 2] = c1.b + (c2.b - c1.b) * t
      }
    } else {
      for (let i = 0; i < count; i++) {
        colors[i * 3] = c1.r
        colors[i * 3 + 1] = c1.g
        colors[i * 3 + 2] = c1.b
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    this.parts.push(g)
    return this
  }

  get empty(): boolean {
    return this.parts.length === 0
  }

  build(): THREE.BufferGeometry {
    if (this.parts.length === 0) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3))
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(0), 3))
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(0), 3))
      return g
    }
    const merged = mergeGeometries(this.parts, false)
    if (!merged) {
      // Extremely defensive fallback: return the largest piece rather than crashing the scene.
      return this.parts[0]
    }
    merged.computeBoundingSphere()
    merged.computeBoundingBox()
    this.parts.forEach((p) => p.dispose())
    this.parts = []
    return merged
  }
}

// ── Primitive factories (fresh geometry; MeshBuilder clones/safely consumes) ──

export const G = {
  sphere(r: number, ws = 16, hs = 12, phiStart = 0, phiLength = Math.PI * 2, thetaStart = 0, thetaLength = Math.PI) {
    return new THREE.SphereGeometry(r, ws, hs, phiStart, phiLength, thetaStart, thetaLength)
  },
  box(w: number, h: number, d: number) {
    return new THREE.BoxGeometry(w, h, d)
  },
  rbox(w: number, h: number, d: number, radius = 0.06, seg = 3) {
    const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg)
    // cheap rounded look: push vertices toward a sphere using the classic box-to-round formula
    const pos = g.attributes.position
    const v = new THREE.Vector3()
    const half = new THREE.Vector3(w / 2 - radius, h / 2 - radius, d / 2 - radius)
    const r = Math.min(radius, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001)
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      const inner = new THREE.Vector3(
        Math.max(-half.x, Math.min(half.x, v.x)),
        Math.max(-half.y, Math.min(half.y, v.y)),
        Math.max(-half.z, Math.min(half.z, v.z)),
      )
      const dir = v.clone().sub(inner)
      const len = dir.length()
      if (len > 1e-6) dir.multiplyScalar(r / len)
      v.copy(inner).add(dir)
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    g.computeVertexNormals()
    return g
  },
  cyl(rTop: number, rBottom: number, h: number, seg = 14, open = false) {
    return new THREE.CylinderGeometry(rTop, rBottom, h, seg, 1, open)
  },
  cone(r: number, h: number, seg = 14) {
    return new THREE.ConeGeometry(r, h, seg)
  },
  torus(r: number, tube: number, rs = 8, ts = 18, arc = Math.PI * 2) {
    return new THREE.TorusGeometry(r, tube, rs, ts, arc)
  },
  capsule(r: number, len: number, cs = 6, rs = 12) {
    return new THREE.CapsuleGeometry(r, len, cs, rs)
  },
  circle(r: number, seg = 20) {
    return new THREE.CircleGeometry(r, seg)
  },
  disc(rTop: number, rBottom: number, h: number, seg = 16) {
    return new THREE.CylinderGeometry(rTop, rBottom, h, seg)
  },
}

export function starShape(outer: number, inner: number, points = 5): THREE.Shape {
  const shape = new THREE.Shape()
  const n = points * 2
  for (let i = 0; i < n; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / points
    const r = i % 2 === 0 ? outer : inner
    const x = Math.cos(a) * r
    const y = Math.sin(a) * r
    if (i === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  shape.closePath()
  return shape
}

export function starGeometry(outer: number, inner: number, depth: number, bevel = 0.04, points = 5): THREE.ExtrudeGeometry {
  const shape = starShape(outer, inner, points)
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 1,
  })
  g.center()
  return g
}

/** Rotate a vector-ish tuple for placement math. */
export function polar(angle: number, radius: number, y = 0): Vec {
  return [Math.sin(angle) * radius, y, Math.cos(angle) * radius]
}

export type { Euler, Vec }
