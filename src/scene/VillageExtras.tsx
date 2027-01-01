import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Sparkles } from '@react-three/drei'
import { G, MeshBuilder } from '../lib/geo'
import { rngFor } from '../lib/rng'
import { gateSignTexture, glowTexture, lampPoolTexture, plaqueTexture } from '../lib/textures'
import { snowSurfaceY } from '../lib/terrain'
import { CAMPFIRE, CAMPFIRE_SEATS, CHRISTMAS_STALL, VILLAGE_GATE } from '../data/props'
import { useApp } from '../state/store'
import { FairyBulbs } from './TreeLights'

// Targeted details for the snowy apron around the village:
//   • the wooden entrance gate over the main path (front centre),
//   • a Christmas market stall (front-left),
//   • a small community campfire ringed by log benches (front-right).

const solidMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.03, envMapIntensity: 0.4 })
const lanternGlassMat = new THREE.MeshStandardMaterial({ color: '#ffe2a8', emissive: '#ff9f3a', emissiveIntensity: 2.3, roughness: 0.4 })
const darkIron = '#2e2733'
// tiny dark frame material for lantern caps / small fittings
const solidMatSolid = new THREE.MeshStandardMaterial({ color: darkIron, roughness: 0.6, metalness: 0.25, envMapIntensity: 0.4 })

const BULB_PALETTE = ['#ffcf6e', '#ffb04a', '#fff0c2', '#ff6a5c', '#6db3ff', '#6fe0a0', '#ff9ad2']
/** Warm golden string-light palette used on the entrance arch and the market stall. */
const WARM_BULB_PALETTE = ['#ffd27a', '#ffbe55', '#ffe6a8', '#ffc45e', '#fff1cc', '#ffb347']

/** Twinkling bulb geometry for `FairyBulbs` from a list of local-space points. */
function buildBulbPoints(points: Array<[number, number, number]>, seed: string, palette: string[] = BULB_PALETTE, sizeMin = 0.3, sizeVar = 0.12): THREE.BufferGeometry {
  const rng = rngFor(seed)
  const n = points.length
  const pos = new Float32Array(n * 3)
  const col = new Float32Array(n * 3)
  const size = new Float32Array(n)
  const phase = new Float32Array(n)
  const c = new THREE.Color()
  for (let i = 0; i < n; i++) {
    pos[i * 3] = points[i][0]
    pos[i * 3 + 1] = points[i][1]
    pos[i * 3 + 2] = points[i][2]
    c.set(palette[Math.floor(rng() * palette.length)])
    col[i * 3] = c.r
    col[i * 3 + 1] = c.g
    col[i * 3 + 2] = c.b
    size[i] = sizeMin + rng() * sizeVar
    phase[i] = rng() * Math.PI * 2
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
  g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
  return g
}

/** Line segments connecting consecutive points (the dark wire the bulbs hang from). */
function buildWire(points: Array<[number, number, number]>): THREE.BufferGeometry {
  const out: number[] = []
  for (let i = 0; i < points.length - 1; i++) out.push(...points[i], ...points[i + 1])
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3))
  return g
}

/** Concatenates several polylines into one wire geometry. */
function concatWires(parts: Array<Array<[number, number, number]>>): THREE.BufferGeometry {
  const out: number[] = []
  for (const pts of parts) for (let i = 0; i < pts.length - 1; i++) out.push(...pts[i], ...pts[i + 1])
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3))
  return g
}

/** Small warm lantern (wooden/iron frame + glowing glass + halo sprite). */
function Lantern({ position, glow }: { position: [number, number, number]; glow: THREE.Texture }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.22, 0]} material={solidMatSolid}>
        <coneGeometry args={[0.17, 0.14, 8]} />
      </mesh>
      <mesh position={[0, 0, 0]} material={lanternGlassMat}>
        <boxGeometry args={[0.17, 0.26, 0.17]} />
      </mesh>
      <mesh position={[0, -0.15, 0]} material={solidMatSolid}>
        <boxGeometry args={[0.23, 0.05, 0.23]} />
      </mesh>
      <sprite position={[0, 0, 0]} scale={[1.14, 1.14, 1]}>
        <spriteMaterial map={glow} transparent opacity={0.54} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  )
}

// ── Village entrance gate ────────────────────────────────────────────────────────
function archY(x: number): number {
  return 3.62 + 1.15 * Math.cos((x / VILLAGE_GATE.halfSpan) * (Math.PI / 2))
}

function VillageGate() {
  const quality = useApp((s) => s.quality)
  const { x, z, yaw, halfSpan } = VILLAGE_GATE
  const baseY = snowSurfaceY(x, z) - 0.02
  const signTex = useMemo(() => gateSignTexture(), [])
  const glow = useMemo(() => glowTexture('#ffc46e', '#fff0c8', 'gate-glow-v1'), [])
  const pool = useMemo(() => lampPoolTexture(), [])

  const frameGeo = useMemo(() => {
    const mb = new MeshBuilder()
    const wood = '#6b4a30'
    const woodDark = '#553a26'
    const woodLight = '#7d5a3a'
    const snow = '#f2f7ff'
    const snowShade = '#e3edfc'
    const stone = '#7d7a86'
    const stoneDark = '#66636f'
    for (const sx of [-1, 1]) {
      const px = sx * halfSpan
      // stone footing, timber post, cap and snow
      mb.add(G.rbox(0.74, 0.52, 0.74, 0.1), stone, { pos: [px, 0.02, 0], color2: stoneDark })
      mb.add(G.rbox(0.52, 0.16, 0.52, 0.05), woodDark, { pos: [px, 0.32, 0] })
      mb.add(G.rbox(0.34, 3.3, 0.34, 0.07), wood, { pos: [px, 1.96, 0], color2: woodDark })
      mb.add(G.rbox(0.46, 0.14, 0.46, 0.05), woodDark, { pos: [px, 3.66, 0] })
      mb.add(G.sphere(0.3, 10, 7), snow, { pos: [px, 3.8, 0], scale: [1.05, 0.55, 1.05] })
      // snow drifted against the foot
      mb.add(G.sphere(0.46, 10, 7), snow, { pos: [px + sx * 0.32, 0.12, 0.1], scale: [1.25, 0.5, 1.1] })
      mb.add(G.sphere(0.32, 10, 7), snowShade, { pos: [px - sx * 0.08, 0.1, 0.38], scale: [1.2, 0.5, 1.05] })
      mb.add(G.sphere(0.3, 9, 6), snow, { pos: [px - sx * 0.1, 0.1, -0.34], scale: [1.2, 0.5, 1.1] })
      // corner brace under the tie beam
      mb.add(G.box(0.13, 0.8, 0.13), woodDark, { pos: [px - sx * 0.32, 3.16, 0], rot: [0, 0, sx * 0.82] })
      // lantern arm + hanging hook on the inner-front of each post
      mb.add(G.box(0.05, 0.05, 0.36), darkIron, { pos: [px - sx * 0.2, 2.72, 0.2] })
    }
    // tie beam with a snow roll on top
    mb.add(G.box(halfSpan * 2 + 0.54, 0.2, 0.2), woodDark, { pos: [0, 3.45, 0] })
    mb.add(G.sphere(halfSpan + 0.2, 12, 6), snow, { pos: [0, 3.6, 0], scale: [1, 0.14, 0.36] })
    // arched top: timber segments + snow blanket + icicles
    const N = 16
    for (let i = 0; i < N; i++) {
      const x0 = -halfSpan + (i / N) * halfSpan * 2
      const x1 = -halfSpan + ((i + 1) / N) * halfSpan * 2
      const y0 = archY(x0)
      const y1 = archY(x1)
      const len = Math.hypot(x1 - x0, y1 - y0) + 0.04
      const ang = Math.atan2(y1 - y0, x1 - x0)
      const mx = (x0 + x1) / 2
      const my = (y0 + y1) / 2
      mb.add(G.rbox(len, 0.24, 0.28, 0.04), i % 2 ? wood : woodLight, { pos: [mx, my, 0], rot: [0, 0, ang] })
      mb.add(G.sphere(0.27, 10, 7), snow, { pos: [mx, my + 0.17, 0], scale: [len * 1.9, 0.62, 1.0], rot: [0, 0, ang] })
      if (i % 2 === 1) {
        const rng = rngFor(`gate-icicle-${i}`)
        const il = 0.16 + rng() * 0.24
        mb.add(G.cone(0.045, il, 6), '#cfe6ff', { pos: [mx + (rng() - 0.5) * 0.12, my - 0.2 - il / 2, 0], rot: [Math.PI, 0, 0] })
      }
    }
    // hanging sign board + its two hangers
    mb.add(G.rbox(2.7, 0.9, 0.1, 0.05), woodDark, { pos: [0, 2.92, 0.06] })
    mb.add(G.sphere(0.95, 12, 6), snow, { pos: [0, 3.39, 0.06], scale: [1.18, 0.13, 0.22] })
    for (const sx of [-0.95, 0.95]) mb.add(G.cyl(0.025, 0.025, 0.2, 6), darkIron, { pos: [sx, 3.34, 0.08] })
    return mb.build()
  }, [halfSpan])

  // warm golden string lights along the front and back faces of the arch, plus strands down both posts
  const strings = useMemo(() => {
    const front: Array<[number, number, number]> = []
    const back: Array<[number, number, number]> = []
    const n = 34
    for (let i = 0; i <= n; i++) {
      const lx = -halfSpan + 0.12 + (i / n) * (halfSpan * 2 - 0.24)
      const ly = archY(lx) - 0.02
      front.push([lx, ly, 0.17])
      back.push([lx, ly, -0.17])
    }
    const posts: Array<Array<[number, number, number]>> = [-1, 1].map((sx) => {
      const pts: Array<[number, number, number]> = []
      const m = 9
      for (let i = 0; i <= m; i++) {
        const t = i / m
        pts.push([sx * halfSpan + (i % 2 ? 0.08 : -0.08), 0.74 + t * 2.68, 0.215])
      }
      return pts
    })
    return { front, back, posts, geo: buildBulbPoints([...front, ...back, ...posts[0], ...posts[1]], 'gate-bulbs-v2', WARM_BULB_PALETTE, 0.31, 0.1), wire: concatWires([front, ...posts]) }
  }, [halfSpan])

  const wireMat = useMemo(() => new THREE.LineBasicMaterial({ color: '#2e211a', transparent: true, opacity: 0.8 }), [])
  const poolY = (lx: number, lz: number) => snowSurfaceY(x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)) + 0.048 - baseY
  const lanternX = halfSpan - 0.42
  return (
    <group position={[x, baseY, z]} rotation={[0, yaw, 0]}>
      <mesh geometry={frameGeo} material={solidMat} castShadow receiveShadow userData={{ occluder: true }} />
      <Lantern position={[-lanternX, 2.44, 0.2]} glow={glow} />
      <Lantern position={[lanternX, 2.44, 0.2]} glow={glow} />
      <mesh position={[0, 2.92, 0.118]}>
        <planeGeometry args={[2.56, 0.86]} />
        <meshBasicMaterial map={signTex} toneMapped={false} />
      </mesh>
      <lineSegments geometry={strings.wire} material={wireMat} />
      <FairyBulbs geometry={strings.geo} sizeMul={1.0} haloMul={2.6} />
      {[-1, 1].map((s) => (
        <mesh key={s} rotation={[-Math.PI / 2, 0, 0]} position={[s * lanternX, poolY(s * lanternX, 0.2), 0.2]} scale={[4.4, 4.4, 1]} renderOrder={2}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={pool} color="#ff9a3c" transparent opacity={0.66} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
        </mesh>
      ))}
      {/* soft amber pool on the snow beneath the arch */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, poolY(0, 0.5), 0.5]} scale={[7.6, 4.6, 1]} renderOrder={2}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={pool} color="#ff9a3c" transparent opacity={0.46} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      {quality === 'high' && <pointLight position={[0, 2.85, 0.55]} color="#ffac52" intensity={20} distance={10} decay={2} />}
    </group>
  )
}

// ── Christmas market stall ───────────────────────────────────────────────────────
function ChristmasStall() {
  const quality = useApp((s) => s.quality)
  const { x, z, yaw } = CHRISTMAS_STALL
  const baseY = snowSurfaceY(x, z) - 0.02
  const signTex = useMemo(() => plaqueTexture('MARKET', 'gifts · cocoa · cheer', { icon: true }), [])
  const glow = useMemo(() => glowTexture('#ffc46e', '#fff0c8', 'stall-glow-v1'), [])
  const soft = useMemo(() => glowTexture('#ffb347', '#fff2d4', 'window-glow-v2'), [])
  const pool = useMemo(() => lampPoolTexture(), [])

  const bodyGeo = useMemo(() => {
    const mb = new MeshBuilder()
    const wood = '#7a5233'
    const woodDark = '#5f3f27'
    const woodLight = '#8a5f3c'
    const cream = '#f4e7d0'
    const red = '#c8323c'
    const white = '#f6f2ea'
    const snow = '#f3f8ff'
    const snowShade = '#e2ecfb'
    // 4 corner posts (buried below the snow so no gap shows on the rolled ground)
    for (const sx of [-1, 1]) for (const sz of [-0.82, 0.82]) mb.add(G.rbox(0.16, 2.9, 0.16, 0.04), wood, { pos: [sx * 1.52, 1.18, sz], color2: woodDark })
    // back wall planks
    for (let i = 0; i < 7; i++) mb.add(G.rbox(3.0, 0.26, 0.07, 0.02), i % 2 ? wood : woodDark, { pos: [0, 0.16 + i * 0.31, -0.86] })
    // side half-walls
    for (const sx of [-1, 1]) mb.add(G.rbox(0.07, 1.05, 1.6, 0.02), woodDark, { pos: [sx * 1.52, 0.33, 0] })
    // counter front + inset panels + top with a cream cloth runner
    mb.add(G.rbox(3.1, 1.17, 0.5, 0.04), wood, { pos: [0, 0.335, 0.62] })
    for (const px of [-1.02, 0, 1.02]) mb.add(G.rbox(0.86, 0.56, 0.05, 0.02), woodLight, { pos: [px, 0.42, 0.88] })
    mb.add(G.rbox(3.3, 0.09, 0.72, 0.04), woodDark, { pos: [0, 0.96, 0.62] })
    mb.add(G.rbox(3.14, 0.04, 0.58, 0.02), cream, { pos: [0, 1.025, 0.62] })
    // sloped striped awning + scalloped valance
    const backZ = -0.98, frontZ = 1.16, backY = 2.86, frontY = 2.38
    const dz = frontZ - backZ, dy = frontY - backY
    const len = Math.hypot(dz, dy)
    const ang = Math.atan2(-dy, dz)
    const nStripes = 8
    const sw = 3.3 / nStripes
    for (let i = 0; i < nStripes; i++) {
      const sx = -1.65 + sw * (i + 0.5)
      const col = i % 2 ? red : white
      mb.add(G.box(sw + 0.004, 0.07, len), col, { pos: [sx, (backY + frontY) / 2, (backZ + frontZ) / 2], rot: [ang, 0, 0] })
      mb.add(G.rbox(sw - 0.02, 0.24, 0.05, 0.03), col, { pos: [sx, frontY - 0.12, frontZ + 0.03] })
      mb.add(G.sphere(sw * 0.42, 10, 6), col, { pos: [sx, frontY - 0.25, frontZ + 0.03], scale: [1, 0.5, 0.1] })
    }
    mb.add(G.box(3.36, 0.06, 0.08), white, { pos: [0, frontY + 0.03, frontZ + 0.03] })
    // roof snow blanket + snow roll at the front edge + lumps
    mb.add(G.rbox(3.36, 0.16, len * 0.88, 0.07), snow, { pos: [0, (backY + frontY) / 2 + 0.11 * Math.cos(ang), (backZ + frontZ) / 2 + 0.11 * Math.sin(ang) - 0.04], rot: [ang, 0, 0] })
    mb.add(G.sphere(1.72, 14, 8), snow, { pos: [0, frontY + 0.15, frontZ - 0.06], scale: [1, 0.16, 0.22] })
    mb.add(G.sphere(0.34, 9, 6), snowShade, { pos: [-0.85, backY + 0.17, backZ + 0.5], scale: [1.3, 0.4, 0.9] })
    mb.add(G.sphere(0.28, 9, 6), snowShade, { pos: [1.0, (backY + frontY) / 2 + 0.6, (backZ + frontZ) / 2], scale: [1.3, 0.4, 0.9], rot: [ang, 0, 0] })
    // snow drifts around the feet
    mb.add(G.sphere(0.5, 10, 7), snow, { pos: [-1.56, 0.1, 0.94], scale: [1.3, 0.5, 1.1] })
    mb.add(G.sphere(0.42, 10, 7), snow, { pos: [1.5, 0.1, 0.9], scale: [1.25, 0.5, 1.1] })
    mb.add(G.sphere(0.44, 10, 7), snowShade, { pos: [1.62, 0.1, -0.9], scale: [1.2, 0.5, 1.1] })
    mb.add(G.sphere(0.46, 10, 7), snow, { pos: [-1.6, 0.12, -0.92], scale: [1.2, 0.5, 1.1] })
    // hanging sign board + chains
    mb.add(G.rbox(1.72, 0.6, 0.07, 0.04), woodDark, { pos: [0, 1.8, 1.24] })
    mb.add(G.sphere(0.62, 12, 6), snow, { pos: [0, 2.1, 1.24], scale: [1.15, 0.16, 0.2] })
    for (const sx of [-0.6, 0.6]) mb.add(G.cyl(0.02, 0.02, 0.24, 6), darkIron, { pos: [sx, 2.02, 1.24] })
    // Christmas wreath hung on the centre front panel (green ring, berries, red bow, a little snow)
    mb.add(G.torus(0.25, 0.075, 8, 18), '#1f7a4c', { pos: [0, 0.46, 0.95], rot: [0, 0, 0] })
    for (let i = 0; i < 6; i++) {
      const wa = (i / 6) * Math.PI * 2 + 0.4
      mb.add(G.sphere(0.045, 7, 5), i % 2 ? '#e0343f' : '#ffd166', { pos: [Math.cos(wa) * 0.25, 0.46 + Math.sin(wa) * 0.25, 1.01] })
    }
    mb.add(G.sphere(0.075, 8, 6), '#c8202f', { pos: [-0.1, 0.2, 1.02], scale: [1.3, 0.7, 0.45], rot: [0, 0, 0.5] })
    mb.add(G.sphere(0.075, 8, 6), '#c8202f', { pos: [0.1, 0.2, 1.02], scale: [1.3, 0.7, 0.45], rot: [0, 0, -0.5] })
    mb.add(G.sphere(0.06, 8, 6), '#e0343f', { pos: [0, 0.2, 1.04] })
    mb.add(G.sphere(0.085, 8, 5), snow, { pos: [-0.09, 0.73, 0.99], scale: [1.4, 0.45, 0.6] })
    mb.add(G.sphere(0.07, 8, 5), snow, { pos: [0.13, 0.7, 0.99], scale: [1.4, 0.45, 0.6] })
    // goods on the counter: little wrapped gifts and baubles
    const gift = (gx: number, gy: number, gz: number, w: number, h: number, d: number, box: string, ribbon: string, ry: number) => {
      mb.add(G.rbox(w, h, d, 0.04), box, { pos: [gx, gy + h / 2, gz], rot: [0, ry, 0] })
      mb.add(G.box(w * 0.22, h + 0.02, d + 0.03), ribbon, { pos: [gx, gy + h / 2, gz], rot: [0, ry, 0] })
      mb.add(G.box(w + 0.03, h + 0.02, d * 0.22), ribbon, { pos: [gx, gy + h / 2, gz], rot: [0, ry, 0] })
      mb.add(G.sphere(w * 0.2, 8, 6), ribbon, { pos: [gx - w * 0.12, gy + h + 0.04, gz], scale: [1, 0.6, 0.6], rot: [0, ry, 0] })
      mb.add(G.sphere(w * 0.2, 8, 6), ribbon, { pos: [gx + w * 0.12, gy + h + 0.04, gz], scale: [1, 0.6, 0.6], rot: [0, ry, 0] })
    }
    const top = 1.045
    gift(-1.12, top, 0.66, 0.36, 0.3, 0.34, '#d62839', '#ffd166', 0.18)
    gift(-0.66, top, 0.56, 0.27, 0.23, 0.27, '#2f6bff', '#f4f8ff', -0.25)
    gift(-0.22, top, 0.7, 0.22, 0.2, 0.22, '#f2c14e', '#b3262e', 0.4)
    gift(0.94, top, 0.64, 0.4, 0.34, 0.36, '#1f8a55', '#e04444', -0.12)
    // a trio of baubles in a little wooden bowl
    mb.add(G.cyl(0.2, 0.14, 0.1, 12), woodDark, { pos: [0.34, top + 0.05, 0.6] })
    for (const [bx, bz, bc] of [[0.27, 0.6, '#3f7bff'], [0.4, 0.56, '#e04444'], [0.35, 0.68, '#f0a6c2']] as Array<[number, number, string]>) {
      mb.add(G.sphere(0.095, 12, 9), bc, { pos: [bx, top + 0.17, bz] })
      mb.add(G.cyl(0.03, 0.03, 0.045, 8), '#ffd166', { pos: [bx, top + 0.275, bz] })
    }
    // a crate of baubles beside the stall (right side)
    mb.add(G.rbox(0.62, 0.6, 0.62, 0.04), wood, { pos: [1.98, 0.25, 0.42] })
    mb.add(G.rbox(0.68, 0.07, 0.68, 0.02), woodDark, { pos: [1.98, 0.56, 0.42] })
    mb.add(G.sphere(0.34, 10, 6), snow, { pos: [1.98, 0.62, 0.42], scale: [1.1, 0.28, 1.1] })
    for (const [bx, bz, bc] of [[1.86, 0.38, '#ffd166'], [2.1, 0.52, '#6db3ff'], [1.98, 0.22, '#6fe0a0']] as Array<[number, number, string]>) mb.add(G.sphere(0.085, 10, 8), bc, { pos: [bx, 0.7, bz] })
    return mb.build()
  }, [])

  // string lights along the awning front edge (two gentle swags)
  const strings = useMemo(() => {
    const pts: Array<[number, number, number]> = []
    const n = 22
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const lx = -1.55 + t * 3.1
      const sag = Math.sin(t * Math.PI * 2) ** 2 * 0.1
      pts.push([lx, 2.31 - sag, 1.2])
    }
    return { pts, geo: buildBulbPoints(pts, 'stall-bulbs-v2', WARM_BULB_PALETTE, 0.33, 0.1), wire: buildWire(pts) }
  }, [])
  const wireMat = useMemo(() => new THREE.LineBasicMaterial({ color: '#2e211a', transparent: true, opacity: 0.8 }), [])
  const groundAt = (lx: number, lz: number) => snowSurfaceY(x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)) - baseY
  const frontPoolY = Math.max(groundAt(-1.4, 1.8), groundAt(1.4, 1.8), groundAt(0, 2.1), groundAt(0, 1.5)) + 0.05
  const sidePoolY = Math.max(groundAt(2.3, 0.4), groundAt(2.1, 0.9)) + 0.05
  return (
    <group position={[x, baseY, z]} rotation={[0, yaw, 0]}>
      <mesh geometry={bodyGeo} material={solidMat} castShadow receiveShadow userData={{ occluder: true }} />
      <Lantern position={[-1.24, 1.32, 0.56]} glow={glow} />
      <mesh position={[0, 1.55, -0.74]}>
        <planeGeometry args={[2.9, 1.9]} />
        <meshBasicMaterial map={soft} transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      {/* warm glow hanging under the awning: soft bloom on the roof, sign and goods */}
      <sprite position={[0, 1.98, 0.15]} scale={[3.7, 2.4, 1]}>
        <spriteMaterial map={glow} transparent opacity={0.34} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      {/* counter top glow: the goods and cloth catch the warm interior light */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 1.075, 0.62]} scale={[3.2, 1.0, 1]} renderOrder={3}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={pool} color="#ffb24a" transparent opacity={0.48} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      <mesh position={[0, 1.8, 1.282]}>
        <planeGeometry args={[1.62, 0.54]} />
        <meshBasicMaterial map={signTex} toneMapped={false} />
      </mesh>
      <lineSegments geometry={strings.wire} material={wireMat} />
      <FairyBulbs geometry={strings.geo} sizeMul={1.0} haloMul={2.6} />
      {/* warm window-like glow on the snow in front of the counter and beside the crate */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, frontPoolY, 1.8]} scale={[6.8, 4.1, 1]} renderOrder={2}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={pool} color="#ff9a3e" transparent opacity={0.76} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.2, sidePoolY, 0.5]} scale={[3.2, 3.2, 1]} renderOrder={2}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={pool} color="#ff9234" transparent opacity={0.56} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      {quality === 'high' && <pointLight position={[0, 2.05, 0.2]} color="#ffb055" intensity={26} distance={10} decay={2} />}
    </group>
  )
}

// ── Community campfire + log benches ─────────────────────────────────────────────
/** Radial additive light decal that follows the rolling snow surface. */
function fireDecalGeometry(cx: number, cz: number, baseY: number, radius: number, lift: number): THREE.BufferGeometry {
  const seg = 30
  const rings = [0.3, 0.52, 0.74, 0.9, 1]
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  positions.push(0, snowSurfaceY(cx, cz) + lift - baseY, 0)
  uvs.push(0.5, 0.5)
  for (let r = 0; r < rings.length; r++) {
    const rr = rings[r]
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2
      const lx = Math.cos(a) * radius * rr
      const lz = Math.sin(a) * radius * rr
      positions.push(lx, snowSurfaceY(cx + lx, cz + lz) + lift - baseY, lz)
      uvs.push(0.5 + (lx / radius) * 0.5, 0.5 + (lz / radius) * 0.5)
    }
  }
  for (let i = 0; i < seg; i++) {
    const n = (i + 1) % seg
    indices.push(0, 1 + n, 1 + i)
  }
  for (let r = 0; r < rings.length - 1; r++) {
    const a0 = 1 + r * seg
    const b0 = 1 + (r + 1) * seg
    for (let i = 0; i < seg; i++) {
      const n = (i + 1) % seg
      indices.push(a0 + i, a0 + n, b0 + i, a0 + n, b0 + n, b0 + i)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  return g
}

function FireBench({ x, z, yaw }: { x: number; z: number; yaw: number }) {
  const geo = useMemo(() => {
    const mb = new MeshBuilder()
    const wood = '#7a5233'
    const woodDark = '#5f3f27'
    const bark = '#5a3d2b'
    const snow = '#f3f8ff'
    const snowShade = '#e2ecfb'
    // two upright log stumps carry a half-log seat along local x (front, +z, faces the fire)
    for (const sx of [-0.6, 0.6]) {
      mb.add(G.cyl(0.17, 0.19, 0.5, 10), woodDark, { pos: [sx, 0.24, 0], color2: bark })
      mb.add(G.cyl(0.175, 0.175, 0.03, 10), '#a9835a', { pos: [sx, 0.46, 0] })
    }
    mb.add(G.cyl(0.24, 0.26, 1.8, 12), wood, { pos: [0, 0.6, 0], rot: [0, 0, Math.PI / 2], scale: [1, 1, 0.86], color2: woodDark })
    // shallow hollow on the top of the log reads as the worn seat
    mb.add(G.sphere(0.5, 10, 6), '#8a5f3c', { pos: [0, 0.79, 0.02], scale: [1.55, 0.1, 0.3] })
    // a light dusting of snow along the back edge and small drifts at the feet
    mb.add(G.sphere(0.58, 10, 6), snow, { pos: [0, 0.8, -0.2], scale: [1.35, 0.15, 0.2] })
    mb.add(G.sphere(0.3, 9, 6), snow, { pos: [-0.6, 0.03, 0.28], scale: [1.2, 0.45, 1.0] })
    mb.add(G.sphere(0.26, 9, 6), snowShade, { pos: [0.62, 0.03, -0.26], scale: [1.2, 0.45, 1.0] })
    mb.add(G.sphere(0.28, 9, 6), snow, { pos: [0.6, 0.03, 0.24], scale: [1.2, 0.45, 1.0] })
    return mb.build()
  }, [])
  return <mesh geometry={geo} material={solidMat} position={[x, snowSurfaceY(x, z) - 0.02, z]} rotation={[0, yaw, 0]} castShadow receiveShadow userData={{ occluder: true }} />
}

function Campfire() {
  const quality = useApp((s) => s.quality)
  const { x, z } = CAMPFIRE
  const baseY = snowSurfaceY(x, z) - 0.02
  const glow = useMemo(() => glowTexture('#ff9a4a', '#ffe0a0', 'fire-glow-v1'), [])
  const pool = useMemo(() => lampPoolTexture(), [])
  const flameRefs = useRef<Array<THREE.Mesh | null>>([])
  const glowRef = useRef<THREE.Sprite>(null)
  const lightRef = useRef<THREE.PointLight>(null)
  const poolMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const coreMatRef = useRef<THREE.MeshBasicMaterial>(null)

  const built = useMemo(() => {
    const mb = new MeshBuilder()
    const rng = rngFor('campfire-ring-v1')
    const snow = '#f2f7ff'
    const snowShade = '#e3edfc'
    const cy = snowSurfaceY(x, z) - baseY
    // ring of stones, each seated on its own patch of snow
    const n = 11
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (rng() - 0.5) * 0.12
      const r = 0.7 + (rng() - 0.5) * 0.06
      const lx = Math.sin(a) * r
      const lz = Math.cos(a) * r
      const gy = snowSurfaceY(x + lx, z + lz) - baseY
      const sr = 0.17 + rng() * 0.07
      mb.add(G.sphere(sr, 9, 7), rng() < 0.5 ? '#6b6875' : '#7d7a88', { pos: [lx, gy + 0.07, lz], scale: [1.15, 0.72, 1.0], rot: [0, rng() * 3, 0] })
      if (i % 3 === 0) mb.add(G.sphere(sr * 0.72, 8, 5), snow, { pos: [lx * 1.05, gy + sr * 0.74 + 0.04, lz * 1.05], scale: [1.1, 0.36, 1.0], rot: [0, rng() * 3, 0] })
    }
    // small snow bank banked against the outside of the ring (soft edge between snow and cleared ground)
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + rng() * 0.3
      const r = 1.02 + rng() * 0.1
      const lx = Math.sin(a) * r
      const lz = Math.cos(a) * r
      const gy = snowSurfaceY(x + lx, z + lz) - baseY
      mb.add(G.sphere(0.2 + rng() * 0.08, 8, 6), i % 2 ? snow : snowShade, { pos: [lx, gy + 0.03, lz], scale: [1.35, 0.42, 1.1], rot: [0, rng() * 3, 0] })
    }
    // ash bed + charred inner bed
    mb.add(G.cyl(0.6, 0.64, 0.07, 16), '#3a3340', { pos: [0, cy + 0.01, 0] })
    mb.add(G.cyl(0.4, 0.44, 0.05, 14), '#1f1b24', { pos: [0, cy + 0.055, 0] })
    // crossed logs (two on the bottom, two resting across)
    const log = (rotY: number, tilt: number, y: number, len: number, r: number) => {
      mb.add(G.cyl(r * 0.92, r, len, 9), '#6b4a30', { pos: [0, y, 0], rot: [0, rotY, Math.PI / 2 + tilt], color2: '#4a3122' })
      mb.add(G.cyl(r * 1.02, r * 1.02, len * 0.42, 9), '#2b211d', { pos: [0, y, 0], rot: [0, rotY, Math.PI / 2 + tilt] })
    }
    log(0.32, 0.1, cy + 0.17, 1.3, 0.1)
    log(0.32 + Math.PI / 2, -0.08, cy + 0.17, 1.3, 0.1)
    log(0.32 + Math.PI / 4, 0.3, cy + 0.3, 1.15, 0.09)
    log(0.32 - Math.PI / 4, -0.26, cy + 0.32, 1.1, 0.085)
    // a couple of unburnt logs of firewood stacked just outside the ring
    mb.add(G.cyl(0.08, 0.085, 0.8, 8), '#7a5233', { pos: [1.02, snowSurfaceY(x + 1.02, z - 0.5) - baseY + 0.1, -0.5], rot: [0, 0.5, Math.PI / 2] })
    mb.add(G.cyl(0.075, 0.08, 0.78, 8), '#6b4a30', { pos: [1.04, snowSurfaceY(x + 1.04, z - 0.5) - baseY + 0.25, -0.44], rot: [0, 0.62, Math.PI / 2] })
    mb.add(G.cyl(0.07, 0.075, 0.74, 8), '#7a5233', { pos: [1.08, snowSurfaceY(x + 1.08, z - 0.62) - baseY + 0.08, -0.64], rot: [0, 0.2, Math.PI / 2] })
    // embers: glowing chunks in the ash bed (flat emissive geometry, separate material)
    const em = new MeshBuilder()
    for (let i = 0; i < 9; i++) {
      const a = rng() * Math.PI * 2
      const r = rng() * 0.34
      em.add(G.sphere(0.045 + rng() * 0.045, 7, 5), i % 2 ? '#ff8a3a' : '#ffb24a', { pos: [Math.cos(a) * r, cy + 0.09 + rng() * 0.05, Math.sin(a) * r], scale: [1.2, 0.7, 1.1] })
    }
    return { ring: mb.build(), embers: em.build(), cy, decalOuter: fireDecalGeometry(x, z, baseY, 4.4, 0.05), decalCore: fireDecalGeometry(x, z, baseY, 1.7, 0.06) }
  }, [x, z, baseY])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const flick = Math.sin(t * 8.3) * 0.5 + Math.sin(t * 13.1 + 1.3) * 0.5
    flameRefs.current.forEach((m, i) => {
      if (!m) return
      const k = 0.86 + 0.13 * Math.sin(t * (7.4 + i * 2.2) + i * 1.7) + 0.06 * Math.sin(t * (15.3 + i * 1.3) + i * 0.6)
      m.scale.set(0.93 + 0.08 * Math.sin(t * 9.1 + i * 1.1), k, 0.93 + 0.08 * Math.cos(t * 7.7 + i * 0.9))
      m.rotation.y = t * (0.8 + i * 0.3)
      m.rotation.z = Math.sin(t * 5.1 + i * 2.1) * 0.07
    })
    if (glowRef.current) {
      const s = 2.5 + flick * 0.15
      glowRef.current.scale.set(s, s * 1.1, 1)
      ;(glowRef.current.material as THREE.SpriteMaterial).opacity = 0.55 + flick * 0.08
    }
    if (lightRef.current) lightRef.current.intensity = 38 + flick * 7.5
    if (poolMatRef.current) poolMatRef.current.opacity = 0.82 + flick * 0.08
    if (coreMatRef.current) coreMatRef.current.opacity = 0.52 + flick * 0.08
  })

  const cy = built.cy
  return (
    <>
      <group position={[x, baseY, z]}>
      <mesh geometry={built.ring} material={solidMat} castShadow receiveShadow userData={{ occluder: true }} />
      <mesh geometry={built.embers}>
        <meshBasicMaterial color="#ff8a3a" toneMapped={false} />
      </mesh>
      {/* ground light pools following the snow */}
      <mesh geometry={built.decalOuter} renderOrder={2}>
        <meshBasicMaterial ref={poolMatRef} map={pool} color="#ff8a38" transparent opacity={0.82} depthWrite={false} toneMapped={false} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      <mesh geometry={built.decalCore} renderOrder={3}>
        <meshBasicMaterial ref={coreMatRef} map={pool} color="#ffcf86" transparent opacity={0.52} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} side={THREE.DoubleSide} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} />
      </mesh>
      {/* stylised flames: outer / mid / core cones, flickering */}
      {([['#ff5f24', 0.44, 1.32, cy + 0.66, 0.5, 10], ['#ffa03a', 0.31, 0.98, cy + 0.72, 0.66, 10], ['#fff0b0', 0.17, 0.6, cy + 0.6, 0.86, 8]] as Array<[string, number, number, number, number, number]>).map(([col, r, h, y, op, seg], i) => (
        <mesh key={i} ref={(el) => { flameRefs.current[i] = el }} position={[0, y, 0]}>
          <coneGeometry args={[r, h, seg]} />
          <meshBasicMaterial color={col} transparent opacity={op} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      ))}
      <sprite ref={glowRef} position={[0, cy + 0.72, 0]} scale={[2.5, 2.75, 1]}>
        <spriteMaterial map={glow} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      {quality === 'high' && <pointLight ref={lightRef} position={[0, 1.2, 0]} color="#ff9448" intensity={38} distance={14} decay={2} />}
      <Sparkles count={quality === 'high' ? 20 : 12} scale={[0.9, 2.4, 0.9]} position={[0, cy + 1.5, 0]} size={quality === 'high' ? 2.6 : 3.2} speed={1.15} opacity={0.9} color="#ffb35c" />
      </group>
      {CAMPFIRE_SEATS.map((s, i) => (
        <FireBench key={i} x={s.x} z={s.z} yaw={s.yaw} />
      ))}
    </>
  )
}

export function VillageExtras() {
  return (
    <group>
      <VillageGate />
      <ChristmasStall />
      <Campfire />
    </group>
  )
}
