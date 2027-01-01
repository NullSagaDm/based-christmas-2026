import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ANCHORS } from '../lib/anchors'
import { G, MeshBuilder } from '../lib/geo'
import { rngFor } from '../lib/rng'
import { glowTexture, lampPoolTexture, plaqueTexture } from '../lib/textures'
import { snowSurfaceY } from '../lib/terrain'
import { useApp } from '../state/store'
import { BENCHES, EXTRA_SNOWMEN, type SnowmanVariant } from '../data/props'
import { Mountains } from './Mountains'
import { Forest } from './Forest'

// ── Warm lantern posts along the paths ──────────────────────────────────────────
export const LAMPS: Array<{ pos: [number, number]; yaw: number }> = [
  { pos: [-3.9, 17.6], yaw: 1.1 },
  { pos: [3.6, 18.0], yaw: -1.2 },
  { pos: [-7.4, 13.0], yaw: 0.75 },
  { pos: [12.4, 18.2], yaw: -2.1 },
  { pos: [-11.8, 11.6], yaw: 0.95 },
  { pos: [7.6, 18.3], yaw: -1.35 },
]

const lampMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.08, envMapIntensity: 0.45 })
const lampGlassMat = new THREE.MeshStandardMaterial({ color: '#ffe3a6', emissive: '#ff9a2e', emissiveIntensity: 2.1, roughness: 0.45 })

function LampPost({ pos, yaw }: { pos: [number, number]; yaw: number }) {
  const quality = useApp((s) => s.quality)
  const frameGeo = useMemo(() => {
    const mb = new MeshBuilder()
    mb.add(G.cyl(0.085, 0.13, 2.8, 8), '#3b2b33', { pos: [0, 1.4, 0] })
    mb.add(G.cyl(0.2, 0.24, 0.3, 8), '#3b2b33', { pos: [0, 0.15, 0] })
    // snow banked up around the foot of the post, with a couple of smaller lumps beside it
    mb.add(G.sphere(0.34, 10, 8), '#eef4ff', { pos: [0, 0.2, 0], scale: [1.35, 0.5, 1.2] })
    mb.add(G.sphere(0.21, 8, 6), '#e4edfc', { pos: [-0.27, 0.12, 0.1], scale: [1.3, 0.52, 1.1] })
    mb.add(G.sphere(0.18, 8, 6), '#eef4ff', { pos: [0.24, 0.11, -0.17], scale: [1.3, 0.55, 1.15] })
    mb.add(G.sphere(0.15, 8, 6), '#e4edfc', { pos: [0.1, 0.1, 0.3], scale: [1.2, 0.55, 1.1] })
    // curved arm
    mb.add(G.cyl(0.045, 0.045, 0.62, 6), '#3b2b33', { pos: [0.28, 2.7, 0], rot: [0, 0, Math.PI / 2] })
    mb.add(G.sphere(0.09, 8, 6), '#eef4ff', { pos: [0.26, 2.745, 0], scale: [2.4, 0.4, 0.85] })
    mb.add(G.cyl(0.03, 0.03, 0.22, 6), '#3b2b33', { pos: [0.56, 2.62, 0] })
    mb.add(G.cone(0.24, 0.2, 8), '#2e2733', { pos: [0.56, 2.5, 0] })
    mb.add(G.sphere(0.17, 8, 6), '#eef4ff', { pos: [0.56, 2.62, 0], scale: [1, 0.45, 1] })
    mb.add(G.sphere(0.12, 8, 6), '#eef4ff', { pos: [0.56, 2.7, 0], scale: [1, 0.5, 1] })
    mb.add(G.cyl(0.03, 0.03, 0.42, 5), '#2e2733', { pos: [0.56, 2.44, 0] })
    return mb.build()
  }, [])
  const glow = useMemo(() => glowTexture('#ffb85c', '#ffe2a6', 'lamp-glow-v3'), [])
  const pool = useMemo(() => lampPoolTexture(), [])
  const g = useRef<THREE.Sprite>(null)
  const poolMat = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    if (g.current) {
      const s = 1.22 + Math.sin(clock.elapsedTime * 1.7 + pos[0]) * 0.05
      g.current.scale.set(s, s, 1)
      g.current.material.opacity = 0.46 + Math.sin(clock.elapsedTime * 2.3 + pos[1]) * 0.04
    }
    if (poolMat.current) poolMat.current.opacity = 0.8 + Math.sin(clock.elapsedTime * 2.3 + pos[1] + 1.1) * 0.05
  })
  // the lantern hangs at local x = 0.56, so its warm pool sits on the snow right below it
  const headX = pos[0] + Math.cos(yaw) * 0.56
  const headZ = pos[1] - Math.sin(yaw) * 0.56
  const baseY = snowSurfaceY(pos[0], pos[1]) - 0.02
  const poolY = snowSurfaceY(headX, headZ) + 0.048 - baseY
  return (
    <group position={[pos[0], baseY, pos[1]]} rotation={[0, yaw, 0]}>
      <mesh geometry={frameGeo} material={lampMat} castShadow userData={{ occluder: true }} />
      <mesh position={[0.56, 2.18, 0]} material={lampGlassMat}>
        <cylinderGeometry args={[0.15, 0.19, 0.34, 8]} />
      </mesh>
      <sprite ref={g} position={[0.56, 2.18, 0]} scale={[1.22, 1.22, 1]}>
        <spriteMaterial map={glow} transparent opacity={0.46} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      {/* real warm light so the snow, props and benches around each lantern pick up its glow */}
      {quality === 'high' && <pointLight position={[0.56, 2.12, 0]} color="#ffa64a" intensity={13} distance={8.5} decay={2} />}
      {/* warm natural light pool cast on the snow under the lantern (local coords: the group carries pos + yaw) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.56, poolY, 0]} scale={[8.4, 8.4, 1]} renderOrder={2}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial ref={poolMat} map={pool} color="#ff9a3c" transparent opacity={0.8} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      {/* small hot core right beneath the lantern */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.56, poolY + 0.004, 0]} scale={[2.9, 2.9, 1]} renderOrder={2}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={pool} color="#ffd898" transparent opacity={0.52} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} />
      </mesh>
    </group>
  )
}

// ── Snowman ─────────────────────────────────────────────────────────────────────
function Snowman() {
  const geo = useMemo(() => {
    const mb = new MeshBuilder()
    const snow = '#f5f9ff'
    const snowShade = '#dce8fb'
    mb.add(G.sphere(1.02, 22, 16), snow, { pos: [0, 0.9, 0], scale: [1, 0.96, 1], color2: snowShade })
    mb.add(G.sphere(0.76, 20, 14), snow, { pos: [0, 2.1, 0] })
    mb.add(G.sphere(0.56, 20, 14), snow, { pos: [0, 3.05, 0] })
    // top hat
    mb.add(G.cyl(0.46, 0.48, 0.6, 16), '#1c1e26', { pos: [0, 3.82, 0] })
    mb.add(G.cyl(0.72, 0.72, 0.08, 18), '#1c1e26', { pos: [0, 3.52, 0] })
    mb.add(G.cyl(0.475, 0.485, 0.16, 16), '#d62839', { pos: [0, 3.63, 0] })
    mb.add(G.box(0.16, 0.16, 0.05), '#ffd166', { pos: [0.3, 3.63, 0.4], rot: [0, 0.6, 0] })
    mb.add(G.sphere(0.09, 8, 6), '#2f9a62', { pos: [-0.2, 3.74, 0.42] })
    mb.add(G.sphere(0.09, 8, 6), '#2f9a62', { pos: [-0.32, 3.68, 0.38] })
    mb.add(G.sphere(0.055, 8, 6), '#e04444', { pos: [-0.26, 3.66, 0.45] })
    // scarf
    mb.add(G.torus(0.42, 0.115, 10, 20), '#d62839', { pos: [0, 2.62, 0], rot: [Math.PI / 2, 0, 0] })
    mb.add(G.box(0.22, 0.72, 0.1), '#d62839', { pos: [0.38, 2.24, 0.36], rot: [0.15, 0, -0.22] })
    mb.add(G.box(0.22, 0.16, 0.11), '#f4d35e', { pos: [0.47, 1.9, 0.4], rot: [0.15, 0, -0.22] })
    // face
    mb.add(G.sphere(0.075, 10, 8), '#17181c', { pos: [-0.2, 3.14, 0.5] })
    mb.add(G.sphere(0.075, 10, 8), '#17181c', { pos: [0.2, 3.14, 0.5] })
    mb.add(G.cone(0.095, 0.46, 10), '#ff8c1a', { pos: [0, 3.0, 0.76], rot: [Math.PI / 2, 0, 0] })
    for (let i = 0; i < 5; i++) {
      const a = -0.6 + (i / 4) * 1.2
      mb.add(G.sphere(0.04, 8, 6), '#17181c', { pos: [Math.sin(a) * 0.3, 2.82 - Math.cos(a) * 0.12 + 0.03, 0.5 + Math.cos(a) * 0.06] })
    }
    for (const y of [1.62, 1.98, 2.32]) mb.add(G.sphere(0.085, 10, 8), '#17181c', { pos: [0, y, 0.74] })
    // twig arms (one waving hello)
    mb.add(G.cyl(0.045, 0.05, 1.6, 6), '#5a3d2b', { pos: [-0.9, 2.42, 0], rot: [0, 0, 1.15] })
    mb.add(G.cyl(0.045, 0.05, 1.6, 6), '#5a3d2b', { pos: [0.95, 2.72, 0], rot: [0, 0, -0.72] })
    mb.add(G.cyl(0.03, 0.03, 0.45, 5), '#5a3d2b', { pos: [-1.56, 2.95, 0], rot: [0, 0, 0.5] })
    mb.add(G.cyl(0.03, 0.03, 0.45, 5), '#5a3d2b', { pos: [1.62, 3.16, 0], rot: [0, 0, -0.2] })
    return mb.build()
  }, [])
  return (
    <group position={ANCHORS.snowman.pos} rotation={[0, 0.35, 0]} scale={0.74}>
      <mesh geometry={geo} castShadow receiveShadow userData={{ occluder: true }}>
        <meshStandardMaterial vertexColors roughness={0.82} metalness={0} envMapIntensity={0.45} />
      </mesh>
    </group>
  )
}

// ── Sign post ───────────────────────────────────────────────────────────────────
const signMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.03, envMapIntensity: 0.45 })

function SignPost({ pos, yaw, title, subtitle }: { pos: [number, number, number]; yaw: number; title: string; subtitle: string }) {
  const tex = useMemo(() => plaqueTexture(title, subtitle, { icon: true }), [title, subtitle])
  const geo = useMemo(() => {
    const mb = new MeshBuilder()
    mb.add(G.sphere(0.55, 12, 8), '#e7efff', { pos: [0, 0.12, 0], scale: [1, 0.42, 1] })
    mb.add(G.cyl(0.07, 0.09, 2.5, 8), '#4a3122', { pos: [0, 1.25, 0] })
    mb.add(G.box(1.78, 0.66, 0.1), '#22305e', { pos: [0, 2.35, 0.02] })
    mb.add(G.sphere(0.82, 12, 8), '#eef4ff', { pos: [0, 2.72, 0], scale: [0.95, 0.22, 0.35] })
    return mb.build()
  }, [])
  return (
    <group position={[pos[0], snowSurfaceY(pos[0], pos[2]) - 0.02, pos[2]]} rotation={[0, yaw, 0]}>
      <mesh geometry={geo} material={signMat} castShadow userData={{ occluder: true }} />
      <mesh position={[0, 2.35, 0.08]}>
        <planeGeometry args={[1.72, 0.58]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

// ── Giant candy canes ───────────────────────────────────────────────────────────
const candyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.06, envMapIntensity: 0.8 })

function CandyCane({ position, yaw, scale = 1.1 }: { position: [number, number, number]; yaw: number; scale?: number }) {
  const geo = useMemo(() => {
    const mb = new MeshBuilder()
    mb.add(G.cyl(0.085, 0.085, 1.55, 10), '#f6f2ea', { pos: [0, 0.78, 0] })
    mb.add(G.torus(0.27, 0.085, 8, 16, Math.PI), '#d62839', { pos: [0.27, 1.55, 0] })
    for (const y of [0.35, 0.85, 1.3]) mb.add(G.torus(0.092, 0.035, 6, 14), '#d62839', { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0] })
    mb.add(G.sphere(0.05, 8, 6), '#f6f2ea', { pos: [0.54, 1.54, 0] })
    return mb.build()
  }, [])
  return (
    <group position={[position[0], snowSurfaceY(position[0], position[2]) - 0.02, position[2]]} rotation={[0, yaw, 0.06]} scale={scale}>
      <mesh geometry={geo} material={candyMat} castShadow />
    </group>
  )
}

// ── Snowy bushes ────────────────────────────────────────────────────────────────
function Bushes() {
  const geo = useMemo(() => {
    const mb = new MeshBuilder()
    const rng = rngFor('bushes-v2')
    const spots: Array<[number, number, number]> = [
      [-11.4, 11.4, 0.85], [-13.0, 9.6, 0.65], [12.2, 10.6, 0.8], [15.4, 10.0, 0.7], [-7.9, 9.4, 0.6], [-9.2, 15.4, 0.72],
      [-16.8, 12.6, 0.9], [17.4, 12.8, 0.86], [-6.2, -8.0, 0.8], [6.8, -8.2, 0.84], [15.8, -1.0, 0.7], [-16.4, -6.4, 0.74],
      [1.8, 19.8, 0.62], [-5.2, 20.4, 0.7], [10.4, 19.4, 0.66], [-18.8, 5.2, 0.8],
    ]
    for (const [x, z, s] of spots) {
      const g = ['#155a43', '#1a6a4c', '#124d3a'][Math.floor(rng() * 3)]
      mb.add(G.sphere(s, 12, 9), g, { pos: [x, s * 0.62, z], scale: [1.15, 0.9, 1] })
      mb.add(G.sphere(s * 0.72, 10, 6), '#f2f7ff', { pos: [x - s * 0.12, s * 1.08, z + s * 0.05], scale: [1.2, 0.42, 1.05] })
      mb.add(G.sphere(s * 0.5, 10, 6), '#3aa56a', { pos: [x + s * 0.5, s * 0.5, z + s * 0.3], scale: [1, 0.8, 1] })
    }
    return mb.build()
  }, [])
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.88} metalness={0} envMapIntensity={0.3} />
    </mesh>
  )
}

// ── Wooden post-and-rail fences framing the clearing ────────────────────────────
function Fences() {
  const geo = useMemo(() => {
    const mb = new MeshBuilder()
    const wood = '#6b4a30'
    const woodDark = '#553a26'
    const snow = '#f2f7ff'
    const runs: Array<[[number, number], [number, number]]> = [
      [[-11.8, 15.8], [-20.6, 11.2]],
      [[12.6, 16.0], [21.6, 11.4]],
      [[-22.8, 9.2], [-25.6, 1.6]],
      [[23.6, 9.4], [26.4, 2.2]],
    ]
    const rng = rngFor('fences-v2')
    for (const [[x0, z0], [x1, z1]] of runs) {
      const len = Math.hypot(x1 - x0, z1 - z0)
      const n = Math.max(2, Math.round(len / 1.5))
      const ang = Math.atan2(x1 - x0, z1 - z0)
      const ux = (x1 - x0) / len, uz = (z1 - z0) / len
      for (let i = 0; i <= n; i++) {
        const t = i / n
        const x = x0 + (x1 - x0) * t
        const z = z0 + (z1 - z0) * t
        // posts reach below the rolling snow surface and carry a small snow cap
        mb.add(G.rbox(0.16, 1.3, 0.16, 0.04), wood, { pos: [x, 0.5, z], rot: [0, ang + (i % 2 ? 0.04 : -0.03), 0] })
        mb.add(G.sphere(0.15, 8, 6), snow, { pos: [x, 1.18, z], scale: [1.1, 0.55, 1.1] })
        // snow drifted against the foot of the post
        const side = (i % 2 ? 1 : -1) * (0.2 + rng() * 0.1)
        const fx = x - uz * side, fz = z + ux * side
        const fr = 0.28 + rng() * 0.12
        mb.add(G.sphere(fr, 9, 6), snow, { pos: [fx, snowSurfaceY(fx, fz) + 0.06, fz], scale: [1.3, 0.5, 1.0], rot: [0, rng() * 3, 0] })
      }
      for (const y of [0.42, 0.82]) {
        const mx = (x0 + x1) / 2
        const mz = (z0 + z1) / 2
        mb.add(G.box(0.07, 0.1, len + 0.1), woodDark, { pos: [mx, y, mz], rot: [0, ang, 0] })
        if (y > 0.6) mb.add(G.box(0.1, 0.06, len + 0.1), snow, { pos: [mx, y + 0.08, mz], rot: [0, ang, 0] })
      }
      // a few small piles along the run between the posts
      let s = 0.7 + rng() * 0.4
      let side = rng() < 0.5 ? 1 : -1
      while (s < len - 0.4) {
        const off = side * (0.24 + rng() * 0.12)
        const px = x0 + ux * s - uz * off
        const pz = z0 + uz * s + ux * off
        const r = 0.2 + rng() * 0.12
        mb.add(G.sphere(r, 8, 6), snow, { pos: [px, snowSurfaceY(px, pz) + 0.05, pz], scale: [1.4, 0.5, 1.0], rot: [0, rng() * 3, 0] })
        s += 0.9 + rng() * 0.7
        if (rng() < 0.6) side = -side
      }
    }
    return mb.build()
  }, [])
  return (
    <mesh geometry={geo} castShadow receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.86} metalness={0} envMapIntensity={0.3} />
    </mesh>
  )
}

// ── Snow-covered wooden benches ─────────────────────────────────────────────────
function Benches() {
  const geo = useMemo(() => {
    const mb = new MeshBuilder()
    const wood = '#7a5233'
    const woodDark = '#5f3f27'
    const iron = '#2f2b33'
    const snow = '#f3f8ff'
    const L = 1.9
    const seatY = 0.48
    for (const sx of [-0.74, 0.74]) {
      mb.add(G.box(0.09, seatY, 0.09), iron, { pos: [sx, seatY / 2, 0.2] })
      mb.add(G.box(0.09, 1.02, 0.09), iron, { pos: [sx, 0.51, -0.24] })
      mb.add(G.box(0.09, 0.07, 0.52), iron, { pos: [sx, 0.44, 0.0] })
      mb.add(G.box(0.09, 0.07, 0.5), iron, { pos: [sx, 0.74, -0.02] })
      mb.add(G.box(0.06, 0.28, 0.06), iron, { pos: [sx, 0.6, 0.22] })
    }
    for (const dz of [-0.17, 0, 0.17]) mb.add(G.rbox(L, 0.06, 0.14, 0.02), wood, { pos: [0, seatY, dz] })
    for (const yy of [0.8, 1.0]) mb.add(G.rbox(L, 0.14, 0.05, 0.02), woodDark, { pos: [0, yy, -0.27], rot: [-0.16, 0, 0] })
    // snow blanket on the seat, the top rail, the armrests and around the feet
    mb.add(G.sphere(0.72, 12, 8), snow, { pos: [0, seatY + 0.11, 0.02], scale: [1.36, 0.2, 0.4] })
    mb.add(G.sphere(0.86, 12, 8), snow, { pos: [0, 1.1, -0.3], scale: [1.1, 0.15, 0.13], rot: [-0.16, 0, 0] })
    mb.add(G.sphere(0.12, 8, 6), snow, { pos: [-0.74, 0.81, 0.0], scale: [1.2, 0.45, 1.5] })
    mb.add(G.sphere(0.12, 8, 6), snow, { pos: [0.74, 0.81, 0.0], scale: [1.2, 0.45, 1.5] })
    mb.add(G.sphere(0.95, 12, 6), snow, { pos: [0, 0.02, 0.02], scale: [1.18, 0.14, 0.5] })
    // small drifts banked around the four feet
    mb.add(G.sphere(0.2, 8, 6), snow, { pos: [-0.8, 0.08, 0.24], scale: [1.3, 0.5, 1.2] })
    mb.add(G.sphere(0.17, 8, 6), snow, { pos: [0.72, 0.07, 0.27], scale: [1.3, 0.5, 1.1] })
    mb.add(G.sphere(0.19, 8, 6), snow, { pos: [0.83, 0.08, -0.27], scale: [1.2, 0.5, 1.2] })
    mb.add(G.sphere(0.16, 8, 6), snow, { pos: [-0.68, 0.07, -0.28], scale: [1.3, 0.5, 1.1] })
    return mb.build()
  }, [])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84, metalness: 0.03, envMapIntensity: 0.4 }), [])
  return (
    <group>
      {BENCHES.map((b, i) => (
        <mesh
          key={i}
          geometry={geo}
          material={mat}
          position={[b.x, snowSurfaceY(b.x, b.z) - 0.02, b.z]}
          rotation={[0, b.yaw, 0]}
          castShadow
          receiveShadow
          userData={{ occluder: true }}
        />
      ))}
    </group>
  )
}

// ── Extra snowmen — four different characters ──────────────────────────────────
interface SnowmanStyle {
  hat: 'beanie' | 'bucket' | 'earmuffs' | 'knit'
  hatColor: string
  hatColor2: string
  scarf: string
  scarf2: string
  arms: 'wave' | 'both-up' | 'open'
  buttons: number
}
const SNOWMAN_STYLES: Record<SnowmanVariant, SnowmanStyle> = {
  0: { hat: 'beanie', hatColor: '#2f9a62', hatColor2: '#f4f8ff', scarf: '#2f9a62', scarf2: '#ffd166', arms: 'both-up', buttons: 3 },
  1: { hat: 'bucket', hatColor: '#9aa6b8', hatColor2: '#7f8a9c', scarf: '#3f7bff', scarf2: '#f4f8ff', arms: 'open', buttons: 3 },
  2: { hat: 'earmuffs', hatColor: '#d62839', hatColor2: '#d62839', scarf: '#ff9a4a', scarf2: '#f4f8ff', arms: 'wave', buttons: 2 },
  3: { hat: 'knit', hatColor: '#7b4fd6', hatColor2: '#ffd166', scarf: '#ffd166', scarf2: '#7b4fd6', arms: 'wave', buttons: 4 },
}

function buildSnowmanGeometry(st: SnowmanStyle): THREE.BufferGeometry {
  const mb = new MeshBuilder()
  const snow = '#f5f9ff'
  const shade = '#dce8fb'
  const coal = '#17181c'
  mb.add(G.sphere(0.86, 20, 14), snow, { pos: [0, 0.76, 0], scale: [1, 0.94, 1], color2: shade })
  mb.add(G.sphere(0.64, 18, 12), snow, { pos: [0, 1.78, 0], color2: shade })
  mb.add(G.sphere(0.47, 18, 12), snow, { pos: [0, 2.56, 0] })
  const hy = 2.56
  // face
  mb.add(G.sphere(0.065, 10, 8), coal, { pos: [-0.17, hy + 0.08, 0.42] })
  mb.add(G.sphere(0.065, 10, 8), coal, { pos: [0.17, hy + 0.08, 0.42] })
  mb.add(G.cone(0.08, 0.42, 10), '#ff8c1a', { pos: [0, hy - 0.03, 0.64], rot: [Math.PI / 2, 0, 0] })
  for (let i = 0; i < 5; i++) {
    const a = -0.6 + (i / 4) * 1.2
    mb.add(G.sphere(0.034, 8, 6), coal, { pos: [Math.sin(a) * 0.25, hy - 0.18 - Math.cos(a) * 0.1 + 0.03, 0.42 + Math.cos(a) * 0.05] })
  }
  mb.add(G.sphere(0.07, 8, 6), '#ffb3c1', { pos: [-0.27, hy - 0.05, 0.36], scale: [1, 0.7, 0.4] })
  mb.add(G.sphere(0.07, 8, 6), '#ffb3c1', { pos: [0.27, hy - 0.05, 0.36], scale: [1, 0.7, 0.4] })
  // scarf with a hanging tail (front) and a short tail at the back
  mb.add(G.torus(0.36, 0.1, 10, 20), st.scarf, { pos: [0, 2.2, 0], rot: [Math.PI / 2, 0, 0] })
  mb.add(G.box(0.18, 0.58, 0.09), st.scarf, { pos: [0.3, 1.88, 0.3], rot: [0.15, 0, -0.22] })
  mb.add(G.box(0.18, 0.14, 0.1), st.scarf2, { pos: [0.37, 1.59, 0.34], rot: [0.15, 0, -0.22] })
  mb.add(G.box(0.08, 0.46, 0.09), st.scarf, { pos: [-0.28, 1.92, 0.26], rot: [0.15, 0, 0.2] })
  // buttons
  for (let i = 0; i < st.buttons; i++) mb.add(G.sphere(0.07, 10, 8), coal, { pos: [0, 1.4 + i * 0.31, 0.6 - i * 0.03] })
  // twig arms: tilt angle from vertical (0 = straight up, PI = down)
  const arm = (side: 1 | -1, angle: number, y: number) => {
    const len = 1.15
    const dx = side * Math.sin(angle)
    const dy = Math.cos(angle)
    const rz = side === -1 ? angle : -angle
    mb.add(G.cyl(0.042, 0.052, len, 6), '#5a3d2b', { pos: [side * 0.58 + dx * len * 0.5, y + dy * len * 0.5, 0], rot: [0, 0, rz] })
    mb.add(G.cyl(0.028, 0.034, 0.42, 5), '#5a3d2b', { pos: [side * 0.58 + dx * len, y + dy * len + 0.05, 0], rot: [0, 0, rz - side * 0.5] })
  }
  if (st.arms === 'wave') {
    arm(-1, 2.0, 1.95)
    arm(1, 0.72, 2.15)
  } else if (st.arms === 'both-up') {
    arm(-1, 0.95, 2.0)
    arm(1, 0.95, 2.0)
  } else {
    arm(-1, 1.38, 1.9)
    arm(1, 1.38, 1.9)
  }
  // hats
  if (st.hat === 'beanie') {
    mb.add(G.sphere(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), st.hatColor, { pos: [0, hy + 0.1, 0], scale: [1, 0.95, 1] })
    mb.add(G.torus(0.5, 0.085, 8, 20), st.hatColor2, { pos: [0, hy + 0.13, 0], rot: [Math.PI / 2, 0, 0] })
    mb.add(G.sphere(0.13, 10, 8), st.hatColor2, { pos: [0, hy + 0.68, 0] })
  } else if (st.hat === 'bucket') {
    mb.add(G.cyl(0.5, 0.4, 0.5, 14), st.hatColor, { pos: [0.06, hy + 0.48, 0], rot: [0, 0, 0.14] })
    mb.add(G.torus(0.5, 0.05, 8, 18), st.hatColor2, { pos: [0.095, hy + 0.235, 0], rot: [Math.PI / 2, 0, 0.14] })
    mb.add(G.torus(0.44, 0.03, 6, 12, Math.PI), st.hatColor2, { pos: [0.02, hy + 0.5, 0], rot: [0, 0, 0.2] })
  } else if (st.hat === 'earmuffs') {
    mb.add(G.torus(0.5, 0.05, 8, 18, Math.PI), st.hatColor, { pos: [0, hy + 0.02, 0] })
    mb.add(G.sphere(0.16, 10, 8), st.hatColor2, { pos: [-0.5, hy - 0.04, 0], scale: [0.6, 1.15, 1.15] })
    mb.add(G.sphere(0.16, 10, 8), st.hatColor2, { pos: [0.5, hy - 0.04, 0], scale: [0.6, 1.15, 1.15] })
    mb.add(G.sphere(0.14, 10, 6), '#f4f8ff', { pos: [0, hy + 0.5, 0], scale: [1.1, 0.55, 1.1] })
  } else {
    mb.add(G.sphere(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), st.hatColor, { pos: [0, hy + 0.08, 0], scale: [1, 1.25, 1] })
    mb.add(G.torus(0.5, 0.09, 8, 20), st.hatColor2, { pos: [0, hy + 0.13, 0], rot: [Math.PI / 2, 0, 0] })
    mb.add(G.cyl(0.05, 0.14, 0.3, 8), st.hatColor, { pos: [0, hy + 0.82, 0] })
    mb.add(G.sphere(0.1, 10, 8), st.hatColor2, { pos: [0, hy + 0.99, 0] })
  }
  return mb.build()
}

function SnowmanFamily() {
  const geos = useMemo(() => ([0, 1, 2, 3] as SnowmanVariant[]).map((v) => buildSnowmanGeometry(SNOWMAN_STYLES[v])), [])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, envMapIntensity: 0.45 }), [])
  return (
    <group>
      {EXTRA_SNOWMEN.map((s, i) => (
        <group key={i} position={[s.x, snowSurfaceY(s.x, s.z) - 0.02, s.z]} rotation={[0, s.yaw, 0]} scale={s.scale}>
          <mesh geometry={geos[s.variant]} material={mat} castShadow receiveShadow userData={{ occluder: true }} />
        </group>
      ))}
    </group>
  )
}

/**
 * Two soft warm fills along the lantern-lined front paths (high quality only): they let the
 * snow and props between the individual lanterns pick up their glow without one light per post.
 */
function PathFillLights() {
  const quality = useApp((s) => s.quality)
  if (quality !== 'high') return null
  return (
    <>
      <pointLight position={[-8.0, 2.7, 13.8]} color="#ffa64a" intensity={22} distance={11} decay={2} />
      <pointLight position={[7.8, 2.7, 18.2]} color="#ffa64a" intensity={22} distance={11} decay={2} />
    </>
  )
}

export function Props() {
  return (
    <group>
      <Forest />
      <Mountains />
      {LAMPS.map((l, i) => (
        <LampPost key={i} pos={l.pos} yaw={l.yaw} />
      ))}
      <PathFillLights />
      <Snowman />
      <SnowmanFamily />
      <Benches />
      <SignPost pos={[11.5, 0, 15.6]} yaw={-0.55} title="WISHES" subtitle="for Base in 2027" />
      <CandyCane position={[2.9, 0, 19.2]} yaw={-0.3} />
      <CandyCane position={[-2.3, 0, 19.6]} yaw={0.45} scale={1.0} />
      <CandyCane position={[-6.6, 0, 10.4]} yaw={-0.7} scale={0.95} />
      <CandyCane position={[-8.7, 0, 14.5]} yaw={0.9} scale={1.05} />
      <Bushes />
      <Fences />
    </group>
  )
}
