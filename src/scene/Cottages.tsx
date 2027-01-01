import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ANCHORS } from '../lib/anchors'
import { G, MeshBuilder } from '../lib/geo'
import { glowTexture, lampPoolTexture, softDotTexture } from '../lib/textures'
import { snowSurfaceY } from '../lib/terrain'
import { rngFor } from '../lib/rng'
import { useApp } from '../state/store'
import { FairyBulbs } from './TreeLights'

const W = 3.8
const D = 3.1
const WALL_H = 2.05
const GABLE_H = 1.25
const YC = WALL_H + 0.42
const SLOPE = Math.atan2(GABLE_H, GABLE_H + 0.45)
const SLOPE_LEN = Math.hypot(GABLE_H + 0.45, GABLE_H + 0.1) + 0.15
// rounded snow roll resting on the roof edge (hides the eave line, sits above the windows/door)
const LIP_R = W * 0.56
const LIP_Y = YC - 0.41
const LIP_Z = GABLE_H + 0.77
const LIP_SY = 0.16
const LIP_SZ = 0.3

const VARIANTS = [
  { wall: '#f4e7d0', wall2: '#e6d3b4', roof: '#9b2f2b', trim: '#5f3a24', door: '#6e4126' },
  { wall: '#f1e3c8', wall2: '#dfc9a8', roof: '#2f6350', trim: '#4d3524', door: '#7a4a2a' },
  { wall: '#efe0cf', wall2: '#d9c4ad', roof: '#7a3d8a', trim: '#523726', door: '#5e3a22' },
]

function buildCottageGeometry(variant: (typeof VARIANTS)[number]) {
  const mb = new MeshBuilder()
  const { wall, wall2, roof, trim, door } = variant
  const snow = '#f3f8ff'
  // stone footing + walls
  mb.add(G.rbox(W + 0.24, 0.32, D + 0.24, 0.08), '#7d7a86', { pos: [0, 0.16, 0] })
  mb.add(G.rbox(W, WALL_H, D, 0.1, 2), wall, { pos: [0, 0.32 + WALL_H / 2, 0], color2: wall2 })
  // gable prism (rotated box)
  mb.add(G.box(W, GABLE_H * 1.42, GABLE_H * 1.42), wall2, { pos: [0, YC, 0], rot: [Math.PI / 4, 0, 0] })
  // timber framing
  for (const sx of [-1, 1]) {
    mb.add(G.box(0.16, WALL_H, 0.16), trim, { pos: [sx * (W / 2 - 0.02), 0.32 + WALL_H / 2, D / 2 - 0.02] })
    mb.add(G.box(0.16, WALL_H, 0.16), trim, { pos: [sx * (W / 2 - 0.02), 0.32 + WALL_H / 2, -D / 2 + 0.02] })
    mb.add(G.box(0.16, 0.16, D), trim, { pos: [sx * (W / 2 - 0.02), 0.32 + WALL_H - 0.04, 0] })
  }
  mb.add(G.box(W, 0.15, 0.15), trim, { pos: [0, 0.32 + WALL_H - 0.04, D / 2 - 0.02] })
  // roof slopes + thick snow blankets
  for (const s of [1, -1]) {
    mb.add(G.box(W + 0.85, 0.17, SLOPE_LEN), roof, { pos: [0, YC + 0.02, s * (GABLE_H + 0.42) * 0.5], rot: [s * SLOPE, 0, 0] })
    mb.add(G.rbox(W + 1.0, 0.24, SLOPE_LEN + 0.06, 0.1, 2), snow, { pos: [0, YC + 0.2, s * (GABLE_H + 0.46) * 0.5], rot: [s * SLOPE, 0, 0] })
    // rounded snow roll resting on the eave
    mb.add(G.sphere(LIP_R, 14, 8), snow, { pos: [0, LIP_Y, s * LIP_Z], scale: [1, LIP_SY, LIP_SZ] })
    // icicles hanging from the underside of the snow roll
    const rng = rngFor(`icicles-${s}-${roof}`)
    for (let i = 0; i < 9; i++) {
      const ix = -W / 2 - 0.2 + (i / 8) * (W + 0.4) + (rng() - 0.5) * 0.15
      const len = 0.18 + rng() * 0.3
      const q = Math.max(0, 1 - (ix / LIP_R) ** 2 - (0.16 / (LIP_R * LIP_SZ)) ** 2)
      const topY = LIP_Y - LIP_R * LIP_SY * Math.sqrt(q) - 0.02
      mb.add(G.cone(0.055, len, 6), '#d9ecff', { pos: [ix, topY - len / 2, s * (LIP_Z + 0.16)], rot: [Math.PI, 0, 0] })
    }
  }
  // ridge snow
  mb.add(G.sphere(W * 0.57, 14, 8), snow, { pos: [0, YC + GABLE_H + 0.34, 0], scale: [1, 0.22, 0.28] })
  // chimney + snow cap
  mb.add(G.box(0.5, 1.5, 0.5), '#8a4a3a', { pos: [1.15, YC + GABLE_H + 0.2, -0.45] })
  mb.add(G.rbox(0.62, 0.14, 0.62, 0.05), '#6f3a2d', { pos: [1.15, YC + GABLE_H + 0.98, -0.45] })
  mb.add(G.sphere(0.34, 10, 8), snow, { pos: [1.15, YC + GABLE_H + 1.12, -0.45], scale: [1, 0.5, 1] })
  // door, frame, step
  mb.add(G.rbox(1.0, 1.5, 0.14, 0.3), trim, { pos: [0, 0.32 + 0.75, D / 2 + 0.01] })
  mb.add(G.rbox(0.8, 1.32, 0.16, 0.26), door, { pos: [0, 0.32 + 0.68, D / 2 + 0.04] })
  mb.add(G.sphere(0.055, 8, 6), '#ffd166', { pos: [0.26, 1.0, D / 2 + 0.14] })
  mb.add(G.rbox(1.25, 0.14, 0.55, 0.05), '#9a8f8a', { pos: [0, 0.1, D / 2 + 0.3] })
  mb.add(G.sphere(0.55, 10, 6), snow, { pos: [-0.5, 0.2, D / 2 + 0.38], scale: [1, 0.4, 0.7] })
  // snow banked against the walls and corners
  mb.add(G.sphere(0.44, 10, 7), snow, { pos: [-(W / 2 + 0.2), 0.12, -0.75], scale: [0.85, 0.45, 1.5], rot: [0, 0.3, 0] })
  mb.add(G.sphere(0.34, 10, 7), snow, { pos: [-(W / 2 + 0.16), 0.1, 0.55], scale: [0.85, 0.42, 1.4], rot: [0, -0.2, 0] })
  mb.add(G.sphere(0.38, 10, 7), snow, { pos: [W / 2 + 0.2, 0.11, -0.45], scale: [0.85, 0.44, 1.5], rot: [0, 0.2, 0] })
  mb.add(G.sphere(0.42, 10, 7), snow, { pos: [W / 2 + 0.16, 0.12, 0.85], scale: [0.85, 0.44, 1.4], rot: [0, -0.3, 0] })
  mb.add(G.sphere(0.36, 10, 7), snow, { pos: [-0.95, 0.1, -(D / 2 + 0.2)], scale: [1.5, 0.42, 0.85], rot: [0, 0.15, 0] })
  mb.add(G.sphere(0.42, 10, 7), snow, { pos: [0.35, 0.12, -(D / 2 + 0.22)], scale: [1.55, 0.45, 0.85], rot: [0, -0.1, 0] })
  mb.add(G.sphere(0.34, 10, 7), snow, { pos: [W / 2 + 0.04, 0.1, D / 2 + 0.04], scale: [1.1, 0.42, 1.1] })
  mb.add(G.sphere(0.3, 10, 7), snow, { pos: [-(W / 2 + 0.02), 0.1, D / 2 + 0.02], scale: [1.1, 0.42, 1.1] })
  // festive wreath on the door: layered green ring, red bow, berries and tiny warm lights
  mb.add(G.torus(0.3, 0.095, 8, 22), '#2f8a55', { pos: [0, 1.16, D / 2 + 0.14] })
  mb.add(G.torus(0.31, 0.055, 6, 22), '#1f6b41', { pos: [0, 1.16, D / 2 + 0.18], rot: [0, 0, 0.35] })
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2
    mb.add(G.sphere(0.075, 6, 5), i % 2 ? '#3aa56a' : '#257a4b', { pos: [Math.cos(a) * 0.33, 1.16 + Math.sin(a) * 0.33, D / 2 + 0.19], scale: [1, 1, 0.6] })
  }
  // bow at the top
  mb.add(G.sphere(0.11, 10, 8), '#d62839', { pos: [-0.13, 1.49, D / 2 + 0.21], scale: [1.2, 0.8, 0.5], rot: [0, 0, 0.5] })
  mb.add(G.sphere(0.11, 10, 8), '#d62839', { pos: [0.13, 1.49, D / 2 + 0.21], scale: [1.2, 0.8, 0.5], rot: [0, 0, -0.5] })
  mb.add(G.sphere(0.07, 8, 6), '#b3262e', { pos: [0, 1.47, D / 2 + 0.23] })
  mb.add(G.box(0.08, 0.26, 0.04), '#d62839', { pos: [-0.07, 1.32, D / 2 + 0.21], rot: [0, 0, 0.3] })
  mb.add(G.box(0.08, 0.26, 0.04), '#d62839', { pos: [0.07, 1.32, D / 2 + 0.21], rot: [0, 0, -0.3] })
  // berries + warm fairy lights woven in
  for (const [bx, by] of [[-0.2, 0.98], [0.22, 1.02], [0.05, 1.38], [-0.27, 1.26], [0.28, 1.22]] as const) mb.add(G.sphere(0.05, 8, 6), '#e23b3b', { pos: [bx, by, D / 2 + 0.23] })
  for (const [bx, by] of [[0.18, 0.93], [-0.24, 1.12], [0.3, 1.34], [-0.05, 1.26]] as const) mb.add(G.sphere(0.04, 8, 6), '#ffe9a8', { pos: [bx, by, D / 2 + 0.24] })
  // window frames (front pair + side pair) — the glowing panes are a separate emissive mesh
  const frameWin = (x: number, y: number, z: number, rotY: number) => {
    const grp = (dx: number, dy: number, dz: number, w: number, h: number, d: number) => {
      const px = x + dx * Math.cos(rotY) + dz * Math.sin(rotY)
      const pz = z - dx * Math.sin(rotY) + dz * Math.cos(rotY)
      mb.add(G.box(w, h, d), trim, { pos: [px, y + dy, pz], rot: [0, rotY, 0] })
    }
    grp(0, 0.46, 0, 1.06, 0.12, 0.14)
    grp(0, -0.46, 0, 1.06, 0.12, 0.14)
    grp(-0.47, 0, 0, 0.12, 0.92, 0.14)
    grp(0.47, 0, 0, 0.12, 0.92, 0.14)
    grp(0, 0, 0.02, 0.07, 0.84, 0.1)
    grp(0, 0, 0.02, 0.86, 0.07, 0.1)
    // little sill with snow
    mb.add(G.rbox(1.12, 0.1, 0.28, 0.04), snow, { pos: [x + Math.sin(rotY) * 0.1, y - 0.52, z + Math.cos(rotY) * 0.1], rot: [0, rotY, 0] })
  }
  frameWin(-1.25, 1.25, D / 2 + 0.02, 0)
  frameWin(1.25, 1.25, D / 2 + 0.02, 0)
  frameWin(W / 2 + 0.02, 1.25, 0.15, Math.PI / 2)
  frameWin(-W / 2 - 0.02, 1.25, 0.15, -Math.PI / 2)
  return mb.build()
}

function buildCottageWindows() {
  const mb = new MeshBuilder()
  const pane = '#fff1cf'
  mb.add(G.box(0.84, 0.84, 0.05), pane, { pos: [-1.25, 1.25, D / 2 + 0.03] })
  mb.add(G.box(0.84, 0.84, 0.05), pane, { pos: [1.25, 1.25, D / 2 + 0.03] })
  mb.add(G.box(0.05, 0.84, 0.84), pane, { pos: [W / 2 + 0.03, 1.25, 0.15] })
  mb.add(G.box(0.05, 0.84, 0.84), pane, { pos: [-W / 2 - 0.03, 1.25, 0.15] })
  return mb.build()
}

// ── String lights hanging along the cottage walls under the eaves ──────────────
const HOUSE_PALETTE: Array<{ c: string; w: number }> = [
  { c: '#ffd27a', w: 0.46 }, // warm gold
  { c: '#ffb04a', w: 0.18 }, // amber
  { c: '#fff0c2', w: 0.14 }, // warm white
  { c: '#ff6a5c', w: 0.08 }, // festive red
  { c: '#6db3ff', w: 0.07 }, // Base blue
  { c: '#6fe0a0', w: 0.04 }, // emerald
  { c: '#ff9ad2', w: 0.03 }, // pink
]
function pickHouseBulb(rng: () => number): string {
  const r = rng()
  let acc = 0
  for (const p of HOUSE_PALETTE) {
    acc += p.w
    if (r <= acc) return p.c
  }
  return HOUSE_PALETTE[0].c
}

interface Swag { a: [number, number, number]; b: [number, number, number]; sag: number; n: number; bulge?: number; lip?: 1 | -1 }
function buildStringLights() {
  const rng = rngFor('cottage-string-lights-v3')
  const swags: Swag[] = []
  // front and back: two swags each, draped over the face of the eave snow roll
  for (const s of [1, -1] as const) {
    swags.push({ a: [-1.92, 2.1, 0], b: [0, 2.1, 0], sag: 0.16, n: 10, lip: s })
    swags.push({ a: [0, 2.1, 0], b: [1.92, 2.1, 0], sag: 0.16, n: 10, lip: s })
  }
  // side walls: one long swag each
  for (const sx of [1, -1]) {
    const x = sx * (W / 2 + 0.12)
    swags.push({ a: [x, 2.04, -1.36], b: [x, 2.04, 1.36], sag: 0.15, n: 14 })
  }
  const pos: number[] = [], col: number[] = [], size: number[] = [], phase: number[] = []
  const wire: number[] = []
  const c = new THREE.Color()
  // front surface of the eave snow roll at (x, y) on side s
  const lipFrontZ = (x: number, y: number, s: number) => {
    const q = 1 - (x / LIP_R) ** 2 - ((y - LIP_Y) / (LIP_R * LIP_SY)) ** 2
    return s * (LIP_Z + LIP_R * LIP_SZ * Math.sqrt(Math.max(0, q)))
  }
  for (const s of swags) {
    let prev: [number, number, number] | null = null
    for (let i = 0; i <= s.n; i++) {
      const t = i / s.n
      const x = s.a[0] + (s.b[0] - s.a[0]) * t
      const y = s.a[1] + (s.b[1] - s.a[1]) * t - s.sag * Math.sin(Math.PI * t)
      const z = s.lip ? lipFrontZ(x, y, s.lip) + s.lip * 0.04 : s.a[2] + (s.b[2] - s.a[2]) * t + (s.bulge ?? 0) * Math.sin(Math.PI * t)
      if (prev) wire.push(prev[0], prev[1], prev[2], x, y, z)
      prev = [x, y, z]
      if (i === 0 || i === s.n) continue // hooks between swags stay bare
      const by = y - 0.05
      // keep bulbs on the outward face (the roll's widest line) so they stay visible from above
      const bz = s.lip ? lipFrontZ(x, y, s.lip) + s.lip * 0.07 : z
      pos.push(x, by, bz)
      c.set(pickHouseBulb(rng))
      col.push(c.r, c.g, c.b)
      size.push(0.34 + rng() * 0.14)
      phase.push(rng() * Math.PI * 2)
    }
  }
  const bulbs = new THREE.BufferGeometry()
  bulbs.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  bulbs.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3))
  bulbs.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1))
  bulbs.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1))
  const wireGeo = new THREE.BufferGeometry()
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3))
  return { bulbs, wire: wireGeo }
}

const windowMat = new THREE.MeshStandardMaterial({ vertexColors: true, color: '#ffffff', emissive: '#ffb347', emissiveIntensity: 3.3, roughness: 0.4, metalness: 0 })
const cottageMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02, envMapIntensity: 0.35 })
const smokeTex = softDotTexture()

function Smoke({ base }: { base: [number, number, number] }) {
  const refs = useRef<Array<THREE.Sprite | null>>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    refs.current.forEach((s, i) => {
      if (!s) return
      const k = (t * 0.16 + i / 3) % 1
      s.position.set(base[0] + Math.sin(t * 0.5 + i * 2 + k * 4) * 0.22 * k, base[1] + k * 2.4, base[2] + k * 0.5)
      const sc = 0.5 + k * 1.5
      s.scale.set(sc, sc, 1)
      ;(s.material as THREE.SpriteMaterial).opacity = Math.sin(Math.PI * k) * 0.2
    })
  })
  return (
    <group>
      {[0, 1, 2].map((i) => (
        <sprite key={i} ref={(el) => { refs.current[i] = el }} position={base}>
          <spriteMaterial map={smokeTex} color="#cfd8ee" transparent opacity={0} depthWrite={false} />
        </sprite>
      ))}
    </group>
  )
}

export function Cottages() {
  const quality = useApp((s) => s.quality)
  const geos = useMemo(() => VARIANTS.map((v) => buildCottageGeometry(v)), [])
  const winGeo = useMemo(buildCottageWindows, [])
  const strings = useMemo(buildStringLights, [])
  const wireMat = useMemo(() => new THREE.LineBasicMaterial({ color: '#2e211a', transparent: true, opacity: 0.8 }), [])
  const windowGlowTex = useMemo(() => glowTexture('#ffb347', '#fff2d4', 'window-glow-v2'), [])
  const glowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: windowGlowTex,
        transparent: true,
        opacity: 0.84,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [windowGlowTex],
  )
  // warm glow leaking from the doorway (a gentler version of the window spill)
  const doorGlowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: windowGlowTex,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [windowGlowTex],
  )
  const poolTex = useMemo(() => lampPoolTexture(), [])
  const poolDoor = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: poolTex,
        color: '#ff9a3c',
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [poolTex],
  )
  const poolWarm = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: poolTex,
        color: '#ff983a',
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [poolTex],
  )
  const poolSoft = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: poolTex,
        color: '#ff9234',
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [poolTex],
  )
  return (
    <group>
      {ANCHORS.cottages.map((c, i) => {
        const vi = i % VARIANTS.length
        // the cottage sits on the rolling snow surface; ground light pools follow it under their world position
        const baseY = snowSurfaceY(c.pos[0], c.pos[2]) - 0.02
        const gy = (lx: number, lz: number) => snowSurfaceY(c.pos[0] + lx * Math.cos(c.yaw) + lz * Math.sin(c.yaw), c.pos[2] - lx * Math.sin(c.yaw) + lz * Math.cos(c.yaw)) + 0.048 - baseY
        const frontY = gy(0, D / 2 + 1.35)
        const sideLy = gy(W / 2 + 0.95, 0.15)
        const sideRy = gy(-W / 2 - 0.95, 0.15)
        return (
          <group key={i} position={[c.pos[0], baseY, c.pos[2]]} rotation={[0, c.yaw, 0]}>
            <mesh geometry={geos[vi]} material={cottageMat} castShadow receiveShadow userData={{ occluder: true }} />
            <mesh geometry={winGeo} material={windowMat} />
            {/* soft warm halos spilling out of the lit windows */}
            <mesh position={[-1.25, 1.25, D / 2 + 0.27]} material={glowMat} renderOrder={3}>
              <planeGeometry args={[2.55, 2.3]} />
            </mesh>
            <mesh position={[1.25, 1.25, D / 2 + 0.27]} material={glowMat} renderOrder={3}>
              <planeGeometry args={[2.55, 2.3]} />
            </mesh>
            <mesh position={[W / 2 + 0.27, 1.25, 0.15]} rotation={[0, Math.PI / 2, 0]} material={glowMat} renderOrder={3}>
              <planeGeometry args={[2.55, 2.3]} />
            </mesh>
            <mesh position={[-W / 2 - 0.27, 1.25, 0.15]} rotation={[0, -Math.PI / 2, 0]} material={glowMat} renderOrder={3}>
              <planeGeometry args={[2.55, 2.3]} />
            </mesh>
            {/* warm golden glow spilling from the doorway */}
            <mesh position={[0, 1.04, D / 2 + 0.16]} material={doorGlowMat} renderOrder={3}>
              <planeGeometry args={[1.6, 1.95]} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, gy(0, D / 2 + 0.78), D / 2 + 0.78]} scale={[2.8, 2.1, 1]} material={poolDoor} renderOrder={2}>
              <planeGeometry args={[1, 1]} />
            </mesh>
            {/* warm window light spilling onto the snow in front of the front windows and side walls */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, frontY, D / 2 + 1.45]} scale={[7.6, 4.2, 1]} material={poolWarm} renderOrder={2}>
              <planeGeometry args={[1, 1]} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[W / 2 + 0.95, sideLy, 0.15]} scale={[3.4, 4.2, 1]} material={poolSoft} renderOrder={2}>
              <planeGeometry args={[1, 1]} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-W / 2 - 0.95, sideRy, 0.15]} scale={[3.4, 4.2, 1]} material={poolSoft} renderOrder={2}>
              <planeGeometry args={[1, 1]} />
            </mesh>
            {/* twinkling string lights along the eaves */}
            <lineSegments geometry={strings.wire} material={wireMat} />
            <FairyBulbs geometry={strings.bulbs} sizeMul={0.95} haloMul={2.4} />
            {quality === 'high' && <pointLight position={[0, 1.8, D / 2 + 1.15]} color="#ffb258" intensity={36} distance={15} decay={2} />}
            <Smoke base={[1.15, YC + GABLE_H + 1.3, -0.45]} />
          </group>
        )
      })}
    </group>
  )
}
