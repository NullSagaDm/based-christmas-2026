// Santa Claus, his red-and-gold sleigh and three charming reindeer (Phase 1.1).
// Everything is built from vertex-coloured primitives merged into a handful of
// meshes. Idle animations: Santa waves, heads bob, reindeer nod & sway, sleigh
// bulbs twinkle.

import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ANCHORS } from '../lib/anchors'
import { G, MeshBuilder } from '../lib/geo'
import { glowTexture } from '../lib/textures'

const _v1 = new THREE.Vector3()
const _v2 = new THREE.Vector3()
const _yAxis = new THREE.Vector3(0, 1, 0)

/** Add a cylinder beam between two points to a MeshBuilder. */
function beam(mb: MeshBuilder, a: [number, number, number], b: [number, number, number], r: number, color: string) {
  _v1.set(a[0], a[1], a[2])
  _v2.set(b[0], b[1], b[2])
  const dir = _v2.clone().sub(_v1)
  const len = Math.max(0.02, dir.length())
  const q = new THREE.Quaternion().setFromUnitVectors(_yAxis, dir.clone().multiplyScalar(1 / len))
  const e = new THREE.Euler().setFromQuaternion(q)
  const mid = _v1.clone().add(_v2).multiplyScalar(0.5)
  mb.add(G.cyl(r, r, len, 7), color, { pos: [mid.x, mid.y, mid.z], rot: [e.x, e.y, e.z] })
}

const sharedMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.12, envMapIntensity: 0.75 })
const sleighMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.35, envMapIntensity: 1.2 })
const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff1c4', emissive: '#ffb347', emissiveIntensity: 2.0, roughness: 0.4 })
const rudolphMat = new THREE.MeshStandardMaterial({ color: '#ff4a3d', emissive: '#ff2a1d', emissiveIntensity: 1.6, roughness: 0.35 })

function addGift(mb: MeshBuilder, x: number, y: number, z: number, w: number, h: number, d: number, box: string, ribbon: string, rotY: number) {
  const cs = Math.cos(rotY)
  const sn = Math.sin(rotY)
  const P = (dx: number, dz: number): [number, number] => [x + dx * cs + dz * sn, z - dx * sn + dz * cs]
  const [px, pz] = P(0, 0)
  mb.add(G.rbox(w, h, d, 0.06, 2), box, { pos: [px, y + h / 2, pz], rot: [0, rotY, 0] })
  mb.add(G.rbox(w * 1.07, h * 0.24, d * 1.07, 0.05, 2), box, { pos: [px, y + h * 0.94, pz], rot: [0, rotY, 0] })
  mb.add(G.box(w * 0.2, h * 1.02, d * 1.05), ribbon, { pos: [px, y + h / 2, pz], rot: [0, rotY, 0] })
  mb.add(G.box(w * 1.06, h * 1.02, d * 0.2), ribbon, { pos: [px, y + h / 2, pz], rot: [0, rotY, 0] })
  const [bx, bz] = P(-w * 0.16, 0)
  const [cx, cz] = P(w * 0.16, 0)
  mb.add(G.sphere(0.1, 8, 6), ribbon, { pos: [bx, y + h * 1.1, bz], scale: [1, 0.7, 0.6], rot: [0, rotY, 0.5] })
  mb.add(G.sphere(0.1, 8, 6), ribbon, { pos: [cx, y + h * 1.1, cz], scale: [1, 0.7, 0.6], rot: [0, rotY, -0.5] })
}

// ── Sleigh ──────────────────────────────────────────────────────────────────────
function buildSleigh() {
  const mb = new MeshBuilder()
  const red = '#c8202e'
  const redDark = '#9b1822'
  const gold = '#f2c14e'
  // runners
  for (const sx of [-0.68, 0.68]) {
    mb.add(G.box(0.08, 0.08, 2.25), gold, { pos: [sx, 0.14, -0.32] })
    mb.add(G.torus(0.42, 0.05, 8, 20, Math.PI * 1.05), gold, { pos: [sx, 0.54, 0.8], rot: [0, Math.PI / 2, 1.55] })
    mb.add(G.sphere(0.085, 8, 6), gold, { pos: [sx, 0.99, 1.08] })
    for (const z of [-1.1, -0.2, 0.6]) mb.add(G.cyl(0.035, 0.035, 0.5, 6), gold, { pos: [sx, 0.38, z] })
  }
  // hull
  mb.add(G.rbox(1.42, 0.72, 2.55, 0.3, 3), red, { pos: [0, 0.95, -0.05], color2: redDark })
  mb.add(G.sphere(0.5, 16, 10), redDark, { pos: [0, 0.72, -0.05], scale: [1.42, 0.62, 2.5] })
  // tall scrolling back
  mb.add(G.rbox(1.46, 1.28, 0.26, 0.13, 3), red, { pos: [0, 1.56, -1.22], rot: [-0.16, 0, 0], color2: redDark })
  for (const sx of [-0.74, 0.74]) {
    mb.add(G.torus(0.17, 0.055, 8, 18), gold, { pos: [sx, 2.22, -1.32], rot: [0, Math.PI / 2, 0] })
    mb.add(G.sphere(0.09, 8, 6), gold, { pos: [sx, 2.24, -1.32] })
  }
  mb.add(G.rbox(1.3, 0.5, 0.2, 0.1), red, { pos: [0, 1.48, 1.16], rot: [0.42, 0, 0] })
  mb.add(G.sphere(0.1, 8, 6), gold, { pos: [0, 1.72, 1.24] })
  // gold trims
  for (const sx of [-0.72, 0.72]) mb.add(G.box(0.08, 0.09, 2.5), gold, { pos: [sx, 1.3, -0.05] })
  for (const z of [-0.82, 0.05, 0.86]) mb.add(G.rbox(1.47, 0.58, 0.08, 0.04), gold, { pos: [0, 0.95, z] })
  mb.add(G.box(1.46, 0.09, 2.56), gold, { pos: [0, 0.62, -0.05] })
  // seat
  mb.add(G.rbox(1.16, 0.17, 0.86, 0.08, 2), '#f6e7cf', { pos: [0, 1.36, -0.42] })
  // plaid-ish blanket on the back
  mb.add(G.rbox(1.2, 0.5, 0.08, 0.08, 2), '#1f8a55', { pos: [0, 1.42, -1.05], rot: [-0.1, 0, 0] })
  mb.add(G.box(1.22, 0.08, 0.1), '#f2c14e', { pos: [0, 1.42, -1.04], rot: [-0.1, 0, 0] })
  // presents piled in the sleigh
  addGift(mb, -0.32, 1.46, -0.5, 0.58, 0.46, 0.52, '#2f6bff', '#ffd166', 0.25)
  addGift(mb, 0.34, 1.46, -0.32, 0.46, 0.4, 0.46, '#1f8a55', '#e23b3b', -0.3)
  addGift(mb, 0.06, 1.95, -0.58, 0.42, 0.36, 0.4, '#f2b632', '#f7f1e3', 0.45)
  addGift(mb, -0.5, 1.9, -0.72, 0.3, 0.28, 0.3, '#e23b3b', '#f7f1e3', 0.1)
  // lantern at the dash
  mb.add(G.cyl(0.07, 0.07, 0.36, 8), gold, { pos: [0, 1.86, 1.3] })
  mb.add(G.sphere(0.11, 10, 8), '#ffe2a6', { pos: [0, 2.08, 1.3] })
  mb.add(G.cone(0.14, 0.12, 8), gold, { pos: [0, 2.22, 1.3] })

  // festive bulbs along both sides
  const bmb = new MeshBuilder()
  const bulbs: Array<[number, number, number]> = []
  for (const sx of [-0.735, 0.735]) {
    for (let i = 0; i < 6; i++) {
      const z = -1.02 + i * 0.41
      bulbs.push([sx, 1.2 + (i % 2) * 0.03, z])
    }
  }
  for (const b of bulbs) bmb.add(G.sphere(0.06, 8, 6), '#ffffff', { pos: b })
  return { hull: mb.build(), bulbs: bmb.build(), bulbsPos: bulbs }
}

function Sleigh({ hull, bulbs }: { hull: THREE.BufferGeometry; bulbs: THREE.BufferGeometry }) {
  const g1 = useRef<THREE.Sprite>(null)
  const g2 = useRef<THREE.Sprite>(null)
  const glow = useMemo(() => glowTexture('#ffb85c', '#fff0cc', 'sleigh-glow'), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    ;[g1, g2].forEach((r, i) => {
      if (!r.current) return
      const tw = 0.3 + 0.1 * Math.sin(t * 2.6 + i * 1.9)
      r.current.material.opacity = tw
    })
  })
  return (
    <group>
      <mesh geometry={hull} material={sleighMat} castShadow receiveShadow userData={{ occluder: true }} />
      <mesh geometry={bulbs} material={bulbMat} />
      <sprite ref={g1} position={[-0.78, 1.2, 0.2]} scale={[1.9, 1.9, 1]}>
        <spriteMaterial map={glow} transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite ref={g2} position={[0.78, 1.2, 0.2]} scale={[1.9, 1.9, 1]}>
        <spriteMaterial map={glow} transparent opacity={0.3} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  )
}

// ── Reindeer ────────────────────────────────────────────────────────────────────
function buildReindeer(rudolph: boolean) {
  const brown = '#9c6238'
  const brownDark = '#7c4a2a'
  const cream = '#e9c9a4'
  const antler = '#f0dfbc'
  const body = new MeshBuilder()
  // torso
  body.add(G.sphere(0.5, 16, 12), brown, { pos: [0, 1.04, 0], scale: [0.92, 0.96, 1.72], color2: brownDark })
  body.add(G.sphere(0.36, 12, 10), cream, { pos: [0, 0.88, 0.06], scale: [1, 1, 1.72] })
  // legs + hooves
  for (const sx of [-0.24, 0.24]) {
    for (const sz of [-0.5, 0.46]) {
      body.add(G.cyl(0.085, 0.075, 0.78, 8), brownDark, { pos: [sx, 0.44, sz] })
      body.add(G.cyl(0.09, 0.1, 0.12, 8), '#3a2a22', { pos: [sx, 0.06, sz] })
    }
  }
  // fluffy tail
  body.add(G.sphere(0.13, 8, 6), '#f6ecdc', { pos: [0, 1.24, -0.86] })

  // neck + head (separate group so it can nod)
  const neck = new MeshBuilder()
  neck.add(G.cyl(0.2, 0.25, 0.78, 10), brown, { pos: [0, 0.32, 0.16], rot: [0.55, 0, 0] })
  neck.add(G.sphere(0.22, 12, 10), brown, { pos: [0, 0.64, 0.4], scale: [1.08, 0.92, 1.2] })
  neck.add(G.sphere(0.17, 12, 10), cream, { pos: [0, 0.53, 0.72], scale: [1.05, 0.85, 1.3] })
  const noseCol = rudolph ? '#ff4a3d' : '#3a2a22'
  if (!rudolph) neck.add(G.sphere(0.085, 10, 8), noseCol, { pos: [0, 0.57, 0.98] })
  // eyes
  for (const sx of [-0.155, 0.155]) {
    neck.add(G.sphere(0.052, 8, 6), '#1b1410', { pos: [sx, 0.69, 0.68] })
    neck.add(G.sphere(0.018, 6, 6), '#ffffff', { pos: [sx * 0.92, 0.71, 0.72] })
  }
  // ears
  for (const sx of [-1, 1]) neck.add(G.sphere(0.11, 8, 6), brownDark, { pos: [sx * 0.24, 0.86, 0.32], scale: [0.55, 1.25, 0.75], rot: [0, 0, sx * -0.65] })
  // antlers: main beams + tines
  for (const sx of [-1, 1]) {
    beam(neck, [sx * 0.12, 0.88, 0.34], [sx * 0.26, 1.42, 0.26], 0.045, antler)
    beam(neck, [sx * 0.26, 1.42, 0.26], [sx * 0.54, 1.68, 0.12], 0.04, antler)
    beam(neck, [sx * 0.2, 1.2, 0.3], [sx * 0.52, 1.26, 0.36], 0.036, antler)
    beam(neck, [sx * 0.34, 1.52, 0.22], [sx * 0.24, 1.76, 0.42], 0.034, antler)
    neck.add(G.sphere(0.05, 6, 6), antler, { pos: [sx * 0.54, 1.68, 0.12] })
  }
  // red collar + golden bell
  neck.add(G.torus(0.25, 0.075, 8, 18), '#d62839', { pos: [0, 0.08, 0.06], rot: [Math.PI / 2 - 0.5, 0, 0] })
  neck.add(G.sphere(0.085, 8, 6), '#f2c14e', { pos: [0, -0.02, 0.3] })
  return { body: body.build(), neck: neck.build() }
}

function Reindeer({ index, position, yaw, scale, rudolph, phase }: { index: number; position: [number, number, number]; yaw: number; scale: number; rudolph: boolean; phase: number }) {
  const geos = useMemo(() => buildReindeer(rudolph), [rudolph])
  const neckRef = useRef<THREE.Group>(null)
  const bodyRef = useRef<THREE.Group>(null)
  const noseRef = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (neckRef.current) {
      neckRef.current.rotation.x = -0.06 + Math.sin(t * 1.25 + phase) * 0.13
      neckRef.current.rotation.y = Math.sin(t * 0.7 + phase * 1.7) * 0.22
      neckRef.current.rotation.z = Math.sin(t * 0.9 + phase) * 0.05
    }
    if (bodyRef.current) {
      bodyRef.current.position.y = Math.abs(Math.sin(t * 1.25 + phase)) * 0.035
      bodyRef.current.rotation.z = Math.sin(t * 0.8 + phase * 0.6) * 0.018
    }
    if (noseRef.current && rudolph) {
      const m = noseRef.current.material as THREE.MeshStandardMaterial
      m.emissiveIntensity = 1.3 + Math.sin(t * 3.1 + phase) * 0.5
    }
  })
  return (
    <group position={position} rotation={[0, yaw, 0]} scale={scale}>
      <group ref={bodyRef}>
        <mesh geometry={geos.body} material={sharedMat} castShadow userData={{ occluder: true }} />
        <group ref={neckRef} position={[0, 1.22, 0.58]}>
          <mesh geometry={geos.neck} material={sharedMat} castShadow userData={{ occluder: true }} />
          {rudolph && (
            <mesh ref={noseRef} position={[0, 0.57, 0.99]} material={rudolphMat}>
              <sphereGeometry args={[0.095, 12, 10]} />
            </mesh>
          )}
        </group>
      </group>
    </group>
  )
}

// ── Santa ───────────────────────────────────────────────────────────────────────
function buildSanta() {
  const mb = new MeshBuilder()
  const red = '#d4262f'
  const redDark = '#a81a24'
  const white = '#f8f6f2'
  const skin = '#ffd6bd'
  const black = '#231f26'
  const gold = '#f2c14e'
  // boots & legs
  for (const sx of [-0.17, 0.17]) {
    mb.add(G.rbox(0.27, 0.24, 0.44, 0.09, 2), black, { pos: [sx, 0.12, 0.06] })
    mb.add(G.cyl(0.13, 0.14, 0.42, 10), '#2a2630', { pos: [sx, 0.42, 0] })
  }
  // coat
  mb.add(G.cyl(0.47, 0.6, 0.62, 18), red, { pos: [0, 0.86, 0], color2: redDark })
  mb.add(G.sphere(0.52, 18, 14), red, { pos: [0, 1.28, 0], scale: [1, 0.86, 0.82] })
  mb.add(G.torus(0.55, 0.105, 10, 26), white, { pos: [0, 0.58, 0], rot: [Math.PI / 2, 0, 0] })
  mb.add(G.torus(0.5, 0.075, 10, 24), black, { pos: [0, 1.0, 0.02], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.9] })
  mb.add(G.rbox(0.22, 0.22, 0.07, 0.04), gold, { pos: [0, 1.0, 0.52] })
  mb.add(G.rbox(0.11, 0.11, 0.085, 0.03), black, { pos: [0, 1.0, 0.53] })
  for (const y of [1.16, 1.36]) mb.add(G.sphere(0.05, 8, 6), gold, { pos: [0, y, 0.5] })
  // left arm (static, resting on belt / holding a candy cane)
  beam(mb, [-0.48, 1.46, 0.02], [-0.74, 1.02, 0.16], 0.155, red)
  mb.add(G.torus(0.15, 0.06, 8, 16), white, { pos: [-0.76, 0.99, 0.17], rot: [0.3, 0, 0.35] })
  mb.add(G.sphere(0.16, 12, 10), '#1f8a55', { pos: [-0.8, 0.82, 0.2] })
  // head
  mb.add(G.sphere(0.43, 20, 16), skin, { pos: [0, 2.04, 0.02], scale: [1, 0.95, 0.95] })
  for (const sx of [-1, 1]) {
    mb.add(G.sphere(0.105, 10, 8), '#ff9a8f', { pos: [sx * 0.25, 1.97, 0.33], scale: [1, 0.8, 0.5] })
    mb.add(G.sphere(0.058, 10, 8), '#1b1714', { pos: [sx * 0.15, 2.12, 0.385] })
    mb.add(G.sphere(0.021, 8, 6), '#ffffff', { pos: [sx * 0.135, 2.14, 0.425] })
    mb.add(G.rbox(0.17, 0.065, 0.06, 0.025), white, { pos: [sx * 0.15, 2.235, 0.39], rot: [0, 0, sx * -0.2] })
    mb.add(G.sphere(0.17, 12, 10), white, { pos: [sx * 0.135, 1.895, 0.42], scale: [1.08, 0.62, 0.66], rot: [0, 0, sx * 0.38] })
    // side hair
    mb.add(G.sphere(0.16, 10, 8), white, { pos: [sx * 0.37, 1.95, 0.06], scale: [0.8, 1.15, 1] })
  }
  mb.add(G.sphere(0.12, 12, 10), '#ff7f78', { pos: [0, 2.0, 0.44] })
  // fluffy beard
  mb.add(G.sphere(0.36, 16, 12), white, { pos: [0, 1.66, 0.25], scale: [1, 1.08, 0.78] })
  mb.add(G.sphere(0.28, 14, 10), white, { pos: [0, 1.42, 0.28], scale: [1, 1, 0.8] })
  mb.add(G.sphere(0.18, 12, 10), white, { pos: [0, 1.22, 0.3], scale: [1, 1.05, 0.8] })
  // hat
  mb.add(G.torus(0.43, 0.115, 10, 24), white, { pos: [0, 2.4, 0.01], rot: [Math.PI / 2, 0, 0] })
  mb.add(G.cone(0.42, 0.82, 16), red, { pos: [0.1, 2.84, 0.01], rot: [0, 0, -0.28], color2: redDark })
  mb.add(G.sphere(0.14, 12, 10), white, { pos: [0.38, 3.08, 0.01] })

  // waving right arm (separate, pivoted at the shoulder)
  const arm = new MeshBuilder()
  arm.add(G.cyl(0.15, 0.17, 0.62, 12), red, { pos: [0, -0.32, 0], color2: redDark })
  arm.add(G.torus(0.155, 0.06, 8, 16), white, { pos: [0, -0.64, 0], rot: [Math.PI / 2, 0, 0] })
  arm.add(G.sphere(0.165, 12, 10), '#1f8a55', { pos: [0, -0.82, 0] })
  mb.add(G.sphere(0.2, 12, 10), red, { pos: [0.47, 1.46, 0.02] })
  return { body: mb.build(), arm: arm.build() }
}

function Santa() {
  const geos = useMemo(buildSanta, [])
  const armRef = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (armRef.current) {
      armRef.current.rotation.z = 2.25 + Math.sin(t * 2.6) * 0.42
      armRef.current.rotation.x = 0.1 + Math.sin(t * 1.3) * 0.08
    }
  })
  return (
    <group position={[-2.15, 0, 2.25]} rotation={[0, 0.42, 0]} scale={0.86}>
      <mesh geometry={geos.body} material={sharedMat} castShadow receiveShadow userData={{ occluder: true }} />
      <group ref={armRef} position={[0.5, 1.46, 0.02]} rotation={[0, 0, 2.25]}>
        <mesh geometry={geos.arm} material={sharedMat} castShadow />
      </group>
    </group>
  )
}

// ── Whole scene ─────────────────────────────────────────────────────────────────
export function SantaScene() {
  const sleigh = useMemo(buildSleigh, [])
  const ropes = useMemo(() => {
    const mb = new MeshBuilder()
    const hitch: [number, number, number] = [0, 1.42, 1.24]
    const targets: Array<[number, number, number]> = [
      [-0.85, 1.28, 4.42],
      [0.0, 1.3, 4.9],
      [0.85, 1.28, 4.4],
    ]
    for (const t of targets) beam(mb, hitch, t, 0.028, '#d62839')
    return mb.build()
  }, [])
  return (
    <group position={ANCHORS.santa.pos} rotation={[0, ANCHORS.santa.yaw, 0]}>
      <Sleigh hull={sleigh.hull} bulbs={sleigh.bulbs} />
      {/* three reindeer in front of the sleigh */}
      <Reindeer index={0} position={[-0.86, 0, 3.9]} yaw={0.16} scale={0.9} rudolph={false} phase={0.4} />
      <Reindeer index={1} position={[0.0, 0, 4.32]} yaw={0.0} scale={1.0} rudolph phase={2.1} />
      <Reindeer index={2} position={[0.86, 0, 3.86]} yaw={-0.16} scale={0.88} rudolph={false} phase={4.0} />
      <mesh geometry={ropes} material={sharedMat} />
      <Santa />
    </group>
  )
}
