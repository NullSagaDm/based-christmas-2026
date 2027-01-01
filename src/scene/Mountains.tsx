// Three layers of stylised low-poly mountains behind the village.
// Every peak is a hand-built irregular polar mesh (asymmetric summit, ridge crest, lumpy
// silhouette) with flat-shaded facets; snow is painted per facet above a wavy snow line
// that pours down the ridge crests and gullies. Far layers are pre-hazed toward a pale
// blue mist (fog is off, so they read as soft silhouettes) and soft drifting mist bands
// sit between the ranges.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rngFor } from '../lib/rng'
import { mistTexture } from '../lib/textures'

interface LayerSpec {
  key: string
  seed: string
  perSide: number
  radius: [number, number]
  height: [number, number]
  baseR: [number, number]
  rock: [string, string]
  snow: string
  snowLine: [number, number]
  shoulders: [number, number]
  sectors: [number, number]
  rings: [number, number]
}

const LAYERS: LayerSpec[] = [
  {
    // nearest range — lowest, darkest, most facets
    key: 'near',
    seed: 'mountains-near-v1',
    perSide: 5,
    radius: [104, 132],
    height: [12, 26],
    baseR: [20, 34],
    rock: ['#21304f', '#33456b'],
    snow: '#bcc8de',
    snowLine: [0.6, 0.78],
    shoulders: [1, 2],
    sectors: [11, 15],
    rings: [4, 5],
  },
  {
    // middle range — taller, slightly hazier
    key: 'mid',
    seed: 'mountains-mid-v1',
    perSide: 5,
    radius: [152, 190],
    height: [26, 48],
    baseR: [34, 58],
    rock: ['#2d3f66', '#46587f'],
    snow: '#b6c3da',
    snowLine: [0.52, 0.7],
    shoulders: [1, 2],
    sectors: [13, 17],
    rings: [4, 6],
  },
  {
    // farthest range — big pale silhouettes fading into blue mist
    key: 'far',
    seed: 'mountains-far-v1',
    perSide: 5,
    radius: [202, 246],
    height: [48, 84],
    baseR: [54, 86],
    rock: ['#4f6189', '#7c8cb4'],
    snow: '#b0bdd3',
    snowLine: [0.45, 0.62],
    shoulders: [1, 2],
    sectors: [15, 19],
    rings: [5, 6],
  },
]

const KEY_LIGHT = new THREE.Vector3(0.42, 0.62, 0.66).normalize()

interface Buffers {
  pos: number[]
  nrm: number[]
  col: number[]
}

const _a = new THREE.Vector3()
const _b = new THREE.Vector3()
const _c = new THREE.Vector3()
const _e1 = new THREE.Vector3()
const _e2 = new THREE.Vector3()
const _n = new THREE.Vector3()
const _col = new THREE.Color()

function addPeak(out: Buffers, ox0: number, oz0: number, baseR: number, h: number, rng: () => number, spec: LayerSpec) {
  const SEC = spec.sectors[0] + Math.floor(rng() * (spec.sectors[1] - spec.sectors[0] + 1))
  const RINGS = spec.rings[0] + Math.floor(rng() * (spec.rings[1] - spec.rings[0] + 1))
  const p = [rng() * 6.283, rng() * 6.283, rng() * 6.283, rng() * 6.283]
  // summit pushed sideways so no two peaks are symmetric
  const skewAmt = (0.16 + rng() * 0.36) * baseR
  const skewAng = rng() * Math.PI * 2
  const sx = Math.cos(skewAng) * skewAmt
  const sz = Math.sin(skewAng) * skewAmt
  const ridgeAngle = rng() * Math.PI * 2
  const snowLine = spec.snowLine[0] + rng() * (spec.snowLine[1] - spec.snowLine[0])
  const q = [rng() * 6.283, rng() * 6.283, rng() * 6.283, rng() * 6.283]
  const rockLow = new THREE.Color(spec.rock[0])
  const rockHigh = new THREE.Color(spec.rock[1])
  const snowCol = new THREE.Color(spec.snow)
  const seedJ = rng() * 100

  // vertex rings from the buried skirt (k=0) up to the summit ring (k=RINGS)
  const rings: number[][][] = []
  for (let k = 0; k <= RINGS; k++) {
    const ring: number[][] = []
    const tt = k / RINGS
    for (let s = 0; s < SEC; s++) {
      const th = (s / SEC) * Math.PI * 2
      if (k === 0) {
        const rr = baseR * (1.02 + (rng() - 0.5) * 0.18)
        ring.push([ox0 + Math.sin(th) * rr, -6, oz0 + Math.cos(th) * rr])
        continue
      }
      const ridge = Math.max(0, Math.cos(th - ridgeAngle))
      const wob =
        1 +
        (0.2 * Math.sin(th * 2 + p[0]) + 0.13 * Math.sin(th * 3 + p[1]) + 0.08 * Math.sin(th * 5 + p[2])) * (0.25 + 0.75 * tt) +
        (rng() - 0.5) * 0.18
      const r = k === RINGS ? baseR * 0.035 : baseR * Math.pow(1 - tt, 0.86) * wob
      const yy = h * Math.pow(tt, 0.92) * (1 + 0.1 * ridge * (1 - tt * 0.6)) * (1 + (rng() - 0.5) * 0.1)
      const cx = ox0 + sx * Math.pow(tt, 1.45)
      const cz = oz0 + sz * Math.pow(tt, 1.45)
      ring.push([cx + Math.sin(th) * r, k === RINGS ? h * (0.96 + rng() * 0.08) : yy, cz + Math.cos(th) * r])
    }
    rings.push(ring)
  }

  const pushTri = (A: number[], B: number[], C: number[]) => {
    _a.set(A[0], A[1], A[2])
    _b.set(B[0], B[1], B[2])
    _c.set(C[0], C[1], C[2])
    _e1.subVectors(_b, _a)
    _e2.subVectors(_c, _a)
    _n.crossVectors(_e1, _e2)
    if (_n.lengthSq() < 1e-10) return
    _n.normalize()
    let P1 = A, P2 = B, P3 = C
    if (_n.y < 0) {
      // keep the winding facing up / outward so the facet is never back-face culled
      _n.negate()
      P2 = C
      P3 = B
    }
    const cx = (A[0] + B[0] + C[0]) / 3
    const cy = (A[1] + B[1] + C[1]) / 3
    const cz = (A[2] + B[2] + C[2]) / 3
    const t = THREE.MathUtils.clamp(cy / h, 0, 1.1)
    const ang = Math.atan2(cx - ox0, cz - oz0)
    const edge =
      snowLine +
      0.085 * Math.sin(ang * 2 + q[0]) +
      0.055 * Math.sin(ang * 5 + q[1]) +
      0.03 * Math.sin(ang * 11 + q[2]) -
      0.13 * Math.pow(Math.max(0, Math.cos(ang - ridgeAngle)), 3) -
      0.09 * Math.pow(Math.max(0, Math.sin(ang * 3 + q[3])), 2)
    const shade = 0.82 + 0.26 * Math.max(0, _n.dot(KEY_LIGHT))
    const isSnow = cy > h * 0.14 && t > edge
    if (isSnow) {
      _col.copy(snowCol).multiplyScalar(shade * (0.97 + 0.06 * Math.sin(cx * 0.37 + cz * 0.23 + seedJ)))
    } else {
      _col.copy(rockLow).lerp(rockHigh, Math.min(1, t * 1.15)).multiplyScalar(shade * (0.94 + 0.12 * Math.abs(Math.sin(cx * 0.31 + cz * 0.27 + seedJ))))
    }
    for (const v of [P1, P2, P3]) {
      out.pos.push(v[0], v[1], v[2])
      out.nrm.push(_n.x, _n.y, _n.z)
      out.col.push(_col.r, _col.g, _col.b)
    }
  }

  for (let k = 0; k < RINGS; k++) {
    for (let s = 0; s < SEC; s++) {
      const s1 = (s + 1) % SEC
      const A = rings[k][s]
      const B = rings[k][s1]
      const C = rings[k + 1][s1]
      const D = rings[k + 1][s]
      if ((k + s) % 2 === 0) {
        pushTri(A, B, C)
        pushTri(A, C, D)
      } else {
        pushTri(A, B, D)
        pushTri(B, C, D)
      }
    }
  }
}

function buildLayer(spec: LayerSpec): THREE.BufferGeometry {
  const rng = rngFor(spec.seed)
  const out: Buffers = { pos: [], nrm: [], col: [] }
  for (const side of [-1, 1]) {
    for (let i = 0; i < spec.perSide; i++) {
      const a = side * (0.98 + ((i + 0.5) / spec.perSide + (rng() - 0.5) * 0.35 / spec.perSide) * (2.84 - 0.98))
      const r = spec.radius[0] + rng() * (spec.radius[1] - spec.radius[0])
      const x = Math.sin(a) * r
      const z = Math.cos(a) * r
      const h = spec.height[0] + Math.pow(rng(), 1.3) * (spec.height[1] - spec.height[0])
      const baseR = spec.baseR[0] + rng() * (spec.baseR[1] - spec.baseR[0])
      addPeak(out, x, z, baseR, h, rng, spec)
      // shoulder peaks make each massif a lopsided multi-summit form
      const extra = spec.shoulders[0] + Math.floor(rng() * (spec.shoulders[1] - spec.shoulders[0] + 1))
      for (let j = 0; j < extra; j++) {
        const sa = rng() * Math.PI * 2
        const sd = baseR * (0.36 + rng() * 0.34)
        addPeak(out, x + Math.cos(sa) * sd, z + Math.sin(sa) * sd, baseR * (0.5 + rng() * 0.26), h * (0.42 + rng() * 0.32), rng, spec)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nrm, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(out.col, 3))
  g.computeBoundingSphere()
  return g
}

// Soft blue mist bands drifting between the ranges.
function Mist() {
  const tex = useMemo(() => mistTexture(), [])
  const specs = useMemo(() => {
    const rng = rngFor('mountain-mist-v1')
    const out: Array<{ x: number; y: number; z: number; sx: number; sy: number; o: number; ph: number; amp: number }> = []
    // broad blue veil drifting in front of the far range
    for (let i = 0; i < 18; i++) {
      const side = i % 2 === 0 ? 1 : -1
      const a = side * (1.0 + rng() * 1.88)
      const r = 150 + rng() * 34
      out.push({ x: Math.sin(a) * r, y: 16 + rng() * 20, z: Math.cos(a) * r, sx: 130 + rng() * 80, sy: 26 + rng() * 18, o: 0.2 + rng() * 0.14, ph: rng() * 6.28, amp: 6 + rng() * 7 })
    }
    // thinner haze hugging the feet of the ranges / the snow hills
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? 1 : -1
      const a = side * (1.05 + rng() * 1.75)
      const r = 104 + rng() * 22
      out.push({ x: Math.sin(a) * r, y: 7 + rng() * 9, z: Math.cos(a) * r, sx: 90 + rng() * 60, sy: 12 + rng() * 10, o: 0.14 + rng() * 0.1, ph: rng() * 6.28, amp: 4 + rng() * 5 })
    }
    return out
  }, [])
  const refs = useRef<Array<THREE.Sprite | null>>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    refs.current.forEach((s, i) => {
      if (!s) return
      s.position.x = specs[i].x + Math.sin(t * 0.03 + specs[i].ph) * specs[i].amp
    })
  })
  return (
    <group>
      {specs.map((sp, i) => (
        <sprite key={i} ref={(el) => { refs.current[i] = el }} position={[sp.x, sp.y, sp.z]} scale={[sp.sx, sp.sy, 1]} renderOrder={-3}>
          <spriteMaterial map={tex} color="#9db6e2" transparent opacity={sp.o} depthWrite={false} fog={false} toneMapped={false} />
        </sprite>
      ))}
    </group>
  )
}

export function Mountains() {
  const geos = useMemo(() => LAYERS.map((l) => buildLayer(l)), [])
  return (
    <group>
      {geos.map((geo, i) => (
        <mesh key={LAYERS[i].key} geometry={geo} frustumCulled={false}>
          <meshStandardMaterial vertexColors color="#c8cedc" roughness={1} metalness={0} envMapIntensity={0.1} fog={false} />
        </mesh>
      ))}
      <Mist />
    </group>
  )
}
