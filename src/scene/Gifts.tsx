import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Sparkles } from '@react-three/drei'
import { G, MeshBuilder } from '../lib/geo'
import { rngFor } from '../lib/rng'
import { useApp } from '../state/store'

import { GIFT_SPECS, SCATTER_GIFTS, snowMoundY, type GiftSpec } from '../data/gifts'
import { snowSurfaceY } from '../lib/terrain'

function buildGiftGeometry(spec: GiftSpec): THREE.BufferGeometry {
  const { w, h, d, box, ribbon } = spec
  const mb = new MeshBuilder()
  const t = h * 0.24
  // body
  mb.add(G.rbox(w, h, d, 0.08, 3), box, { pos: [0, h / 2, 0] })
  // lid
  mb.add(G.rbox(w * 1.08, t, d * 1.08, 0.06, 3), box, { pos: [0, h + t / 2 - 0.02, 0] })
  // ribbons across body and lid
  mb.add(G.box(w * 0.2, h + 0.02, d * 1.03), ribbon, { pos: [0, h / 2, 0] })
  mb.add(G.box(w * 1.03, h + 0.02, d * 0.2), ribbon, { pos: [0, h / 2, 0] })
  mb.add(G.box(w * 0.22, t + 0.03, d * 1.12), ribbon, { pos: [0, h + t / 2 - 0.02, 0] })
  mb.add(G.box(w * 1.12, t + 0.03, d * 0.22), ribbon, { pos: [0, h + t / 2 - 0.02, 0] })
  // bow loops (scaled with the box so small gifts keep a dainty bow)
  const bk = 0.15 + 0.85 * Math.min(1, w / 1.1)
  const by = h + t + 0.08 * bk
  mb.add(G.sphere(0.22 * bk, 12, 8), ribbon, { pos: [-w * 0.17, by, 0], scale: [1.0, 0.62, 0.5], rot: [0, 0, 0.5] })
  mb.add(G.sphere(0.22 * bk, 12, 8), ribbon, { pos: [w * 0.17, by, 0], scale: [1.0, 0.62, 0.5], rot: [0, 0, -0.5] })
  mb.add(G.sphere(0.11 * bk, 10, 8), ribbon, { pos: [0, by + 0.04 * bk, 0] })
  return mb.build()
}

function giftPlacement(spec: GiftSpec): [number, number, number] {
  const x = Math.sin(spec.angle) * spec.radius
  const z = Math.cos(spec.angle) * spec.radius
  return [x, snowMoundY(Math.hypot(x, z)) - 0.03, z]
}

const giftMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.06, envMapIntensity: 0.9 })

function StaticGifts({ specs }: { specs: GiftSpec[] }) {
  const geo = useMemo(() => {
    // bake every static gift into one vertex-coloured mesh → a single draw call
    const mb = new MeshBuilder()
    for (const spec of specs) {
      const g = buildGiftGeometry(spec)
      const pos = giftPlacement(spec)
      // absorbed raw geometry (already vertex-coloured); wrap via add-like merge
      g.rotateY(spec.rotY)
      g.translate(pos[0], pos[1], pos[2])
      ;(mb as unknown as { parts: THREE.BufferGeometry[] }).parts.push(g)
    }
    return mb.build()
  }, [specs])
  return <mesh geometry={geo} material={giftMaterial} castShadow receiveShadow userData={{ occluder: true }} />
}

function BobbingGift({ spec, phase }: { spec: GiftSpec; phase: number }) {
  const geo = useMemo(() => buildGiftGeometry(spec), [spec])
  const pos = useMemo(() => giftPlacement(spec), [spec])
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime
    ref.current.position.y = pos[1] + Math.max(0, Math.sin(t * 1.35 + phase)) * 0.16
    ref.current.rotation.z = Math.sin(t * 1.35 + phase) * 0.035
  })
  return <mesh ref={ref} geometry={geo} position={pos} rotation={[0, spec.rotY, 0]} material={giftMaterial} castShadow receiveShadow userData={{ occluder: true }} />
}

/** Small varied gift boxes dotted around the village (tree feet, cottage corners, snow fields). */
function ScatterGifts() {
  const geo = useMemo(() => {
    const mb = new MeshBuilder()
    for (const g of SCATTER_GIFTS) {
      const part = buildGiftGeometry({ angle: 0, radius: 0, w: g.w, h: g.h, d: g.d, box: g.box, ribbon: g.ribbon, rotY: g.rotY, bob: false })
      part.rotateY(g.rotY)
      part.translate(g.x, snowSurfaceY(g.x, g.z) - 0.02, g.z)
      ;(mb as unknown as { parts: THREE.BufferGeometry[] }).parts.push(part)
    }
    return mb.build()
  }, [])
  return <mesh geometry={geo} material={giftMaterial} castShadow receiveShadow userData={{ occluder: true }} />
}

export function Gifts() {
  const quality = useApp((s) => s.quality)
  return (
    <group>
      <StaticGifts specs={GIFT_SPECS.filter((g) => !g.bob)} />
      <ScatterGifts />
      {GIFT_SPECS.filter((g) => g.bob).map((spec, i) => (
        <BobbingGift key={i} spec={spec} phase={i * 1.3} />
      ))}
      {quality === 'high' && (
        <Sparkles count={30} scale={[12.5, 3.2, 12.5]} position={[0, 1.2, 0]} size={2.8} speed={0.3} opacity={0.6} color="#ffe6a8" />
      )}
    </group>
  )
}

export { rngFor }
