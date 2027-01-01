import { useMemo, useRef, useState } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { ANCHORS } from '../lib/anchors'
import { G, MeshBuilder, starGeometry } from '../lib/geo'
import { glowTexture } from '../lib/textures'
import { useApp } from '../state/store'

const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
const mailboxMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.1, envMapIntensity: 1.0 })

function useMailboxGeometry() {
  return useMemo(() => {
    const mb = new MeshBuilder()
    const W = 1.5
    const HS = 0.55
    const R = W / 2
    const y0 = 1.5
    const blue = '#2357e6'
    const blueLight = '#3f7bff'
    const snow = '#eef4ff'
    const wood = '#6b4a2f'
    const gold = '#ffd166'

    // post + cross plank
    mb.add(G.cyl(0.13, 0.17, 1.55, 10), wood, { pos: [0, 0.9, 0] })
    mb.add(G.cyl(0.17, 0.2, 0.14, 10), '#4a3122', { pos: [0, 0.28, 0] })
    mb.add(G.rbox(1.62, 0.13, 0.3, 0.04), '#553a26', { pos: [0, 1.46, 0] })

    // classic rounded-top mailbox body (extruded profile)
    const profile = new THREE.Shape()
    profile.moveTo(-R, 0)
    profile.lineTo(R, 0)
    profile.lineTo(R, HS)
    profile.absarc(0, HS, R, 0, Math.PI, false)
    profile.lineTo(-R, 0)
    const body = new THREE.ExtrudeGeometry(profile, { depth: 1.68, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 18 })
    body.translate(0, 0, -0.84)
    mb.add(body, blue, { pos: [0, y0, 0] })

    // lighter front door panel
    const R2 = 0.62
    const HS2 = 0.46
    const door = new THREE.Shape()
    door.moveTo(-R2, 0)
    door.lineTo(R2, 0)
    door.lineTo(R2, HS2)
    door.absarc(0, HS2, R2, 0, Math.PI, false)
    door.lineTo(-R2, 0)
    const doorGeo = new THREE.ExtrudeGeometry(door, { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 16 })
    mb.add(doorGeo, blueLight, { pos: [0, y0 + 0.09, 0.84] })

    // gold trim ring around the door edge
    mb.add(G.torus(R2 + 0.07, 0.035, 8, 22, Math.PI), gold, { pos: [0, y0 + 0.09 + HS2, 0.9] })
    mb.add(G.box(R2 * 2 + 0.16, 0.07, 0.07), gold, { pos: [0, y0 + 0.09, 0.9] })
    mb.add(G.box(0.07, HS2 + 0.02, 0.07), gold, { pos: [-R2 - 0.04, y0 + 0.09 + HS2 / 2, 0.9] })
    mb.add(G.box(0.07, HS2 + 0.02, 0.07), gold, { pos: [R2 + 0.04, y0 + 0.09 + HS2 / 2, 0.9] })

    // mail slot + gold frame
    mb.add(G.rbox(0.86, 0.22, 0.05, 0.03), gold, { pos: [0, y0 + 0.95, 0.9] })
    mb.add(G.box(0.72, 0.1, 0.06), '#0c1430', { pos: [0, y0 + 0.95, 0.93] })

    // a letter peeking out of the slot
    mb.add(G.box(0.58, 0.34, 0.03), '#f8f1e2', { pos: [0.04, y0 + 1.06, 0.98], rot: [-0.28, 0.05, 0.12] })
    mb.add(G.sphere(0.055, 10, 8), '#d62839', { pos: [0.09, y0 + 1.09, 1.0], scale: [1, 1, 0.4] })

    // golden star emblem + door handle
    const star = starGeometry(0.17, 0.075, 0.04, 0.012)
    mb.add(star, gold, { pos: [0, y0 + 0.52, 0.94] })
    mb.add(G.sphere(0.065, 10, 8), gold, { pos: [0.46, y0 + 0.3, 0.95] })

    // snow blanket on the roof
    mb.add(G.sphere(0.88, 16, 10), snow, { pos: [0, y0 + 1.31, 0.02], scale: [1, 0.26, 0.8] })
    mb.add(G.sphere(0.42, 12, 8), snow, { pos: [-0.36, y0 + 1.2, 0.5], scale: [1, 0.32, 0.8] })
    mb.add(G.sphere(0.38, 12, 8), snow, { pos: [0.42, y0 + 1.22, -0.3], scale: [1, 0.3, 0.9] })
    // icicles under the door lip
    for (let i = 0; i < 5; i++) {
      mb.add(G.cone(0.035, 0.18, 5), '#d7ecff', { pos: [-0.42 + i * 0.21, y0 + 0.02, 0.93], rot: [Math.PI, 0, 0] })
    }

    // letters leaning against the post
    mb.add(G.rbox(0.62, 0.44, 0.035, 0.02), '#f8f1e2', { pos: [0.52, 0.58, 0.32], rot: [-0.35, 0.32, 0.12] })
    mb.add(G.sphere(0.06, 10, 8), '#2f6fff', { pos: [0.52, 0.62, 0.37], scale: [1, 1, 0.4] })
    mb.add(G.rbox(0.56, 0.4, 0.035, 0.02), '#f3e7d2', { pos: [-0.46, 0.52, 0.36], rot: [-0.3, -0.4, -0.1] })
    mb.add(G.sphere(0.055, 10, 8), '#d62839', { pos: [-0.44, 0.56, 0.42], scale: [1, 1, 0.4] })

    // festive bulbs strung over the top
    for (let i = 0; i < 7; i++) {
      const a = 0.35 + (i / 6) * (Math.PI - 0.7)
      const bx = Math.cos(a) * (R + 0.1)
      const by = y0 + HS + Math.sin(a) * (R + 0.1)
      mb.add(G.sphere(0.055, 8, 6), i % 3 === 0 ? '#fff1c9' : i % 3 === 1 ? '#ffd27a' : '#5aa8ff', { pos: [bx, by, 0.88] })
    }

    // flag is separate & animated; remember its pivot
    return mb.build()
  }, [])
}

export function Mailbox() {
  const [hovered, setHovered] = useState(false)
  const camera = useThree((s) => s.camera)
  const scaleRef = useRef<THREE.Group>(null)
  const flagRef = useRef<THREE.Group>(null)
  const glowRef = useRef<THREE.Sprite>(null)
  const geo = useMailboxGeometry()
  const glowWarm = glowTexture('#ffcf78', '#fff6dc', 'mailbox-glow')
  const glow = useApp((s) => s.quality)
  const y0 = 1.5

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const d = Math.min(dt, 0.05)
    if (scaleRef.current) {
      const target = hovered ? 1.06 : 1
      const s = THREE.MathUtils.damp(scaleRef.current.scale.x, target, 10, d)
      scaleRef.current.scale.setScalar(s)
    }
    if (flagRef.current) flagRef.current.rotation.z = Math.sin(t * 1.4) * 0.07
    if (glowRef.current) {
      const m = glowRef.current.material as THREE.SpriteMaterial
      m.opacity = THREE.MathUtils.damp(m.opacity, hovered ? 0.6 : 0.26, 8, d)
      const gs = (hovered ? 3.1 : 2.1) + Math.sin(t * 2.0) * 0.16
      glowRef.current.scale.set(gs, gs, 1)
    }
  })

  const open = () => {
    const st = useApp.getState()
    st.clearPanels()
    st.requestPreset('mailbox')
    st.openModal('mailbox', 'write')
  }

  return (
    <group position={ANCHORS.mailbox.pos} rotation={[0, ANCHORS.mailbox.yaw, 0]} scale={1.16}>
      <group ref={scaleRef}>
        <mesh geometry={geo} material={mailboxMat} castShadow receiveShadow userData={{ occluder: true }} />
        {/* waving red flag */}
        <group ref={flagRef} position={[0.84, y0 + 0.3, 0.25]}>
          <mesh position={[0, 0.38, 0]} castShadow>
            <cylinderGeometry args={[0.035, 0.035, 0.78, 8]} />
            <meshStandardMaterial color="#e04444" roughness={0.45} metalness={0.1} envMapIntensity={0.8} />
          </mesh>
          <mesh position={[0.22, 0.66, 0]} castShadow>
            <boxGeometry args={[0.44, 0.26, 0.055]} />
            <meshStandardMaterial color="#e04444" roughness={0.45} metalness={0.1} envMapIntensity={0.8} />
          </mesh>
          <mesh position={[0.22, 0.82, 0]} scale={[0.2, 0.06, 0.04]}>
            <sphereGeometry args={[1, 8, 6]} />
            <meshStandardMaterial color="#eef4ff" roughness={0.9} />
          </mesh>
        </group>
        {/* warm magical glow */}
        <sprite ref={glowRef} position={[0, y0 + 1.25, 0.9]} scale={[2.1, 2.1, 1]}>
          <spriteMaterial map={glowWarm} transparent opacity={0.26} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
        {glow === 'high' && (
          <Sparkles count={22} scale={[2.2, 1.6, 1.8]} position={[0, y0 + 1.9, 0.55]} size={3.4} speed={0.35} opacity={0.85} color="#ffe1a6" />
        )}
      </group>
      {/* generous tap target */}
      <mesh
        position={[0, 1.95, 0]}
        onPointerOver={(e) => {
          e.stopPropagation()
          if (useApp.getState().modal !== null) return
          setHovered(true)
          document.body.style.cursor = 'pointer'
          useApp.getState().setHover({ kind: 'mailbox', id: 'mailbox', label: 'Wishing Mailbox', pos: [ANCHORS.mailbox.pos[0], 4.25, ANCHORS.mailbox.pos[2]] })
        }}
        onPointerOut={() => {
          setHovered(false)
          document.body.style.cursor = ''
          const h = useApp.getState().hover
          if (h && h.kind === 'mailbox') useApp.getState().setHover(null)
        }}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation()
          if (e.delta > 6) return
          useApp.getState().setHover(null)
          open()
        }}
      >
        <boxGeometry args={[2.4, 3.2, 2.6]} />
        <primitive object={hitMat} attach="material" />
      </mesh>
    </group>
  )
}
