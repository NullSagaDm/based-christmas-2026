import { useMemo, useRef, useState } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { buildCharacter } from './characterBuilder'
import { glowTexture, ringTexture, toonGradientMap } from '../lib/textures'
import { hashString } from '../lib/rng'
import { characterFocusPose } from '../lib/focusCamera'
import { useApp } from '../state/store'
import type { CharacterConfig, CharacterPlacement } from '../lib/characterTypes'

export type { CharacterPlacement }

const toonMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonGradientMap() })

export function CartoonCharacter({ cfg, placement, index }: { cfg: CharacterConfig; placement: CharacterPlacement; index: number }) {
  const built = useMemo(() => buildCharacter(cfg), [cfg])
  const [hovered, setHovered] = useState(false)
  const selected = useApp((s) => s.personPanel !== null && s.personPanel.avatar === cfg.avatar)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const scene = useThree((s) => s.scene)
  const rootRef = useRef<THREE.Group>(null)
  const modalOpen = useApp((s) => s.modal !== null)

  const innerRef = useRef<THREE.Group>(null)
  const waveRef = useRef<THREE.Group>(null)
  const ringMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const glowRef = useRef<THREE.Sprite>(null)
  const phase = useMemo(() => ((hashString(cfg.id) % 1000) / 1000) * Math.PI * 2, [cfg.id])
  const speed = useMemo(() => 0.9 + ((hashString(cfg.id + 's') % 100) / 100) * 0.35, [cfg.id])
  const baseScale = placement.scale ?? 1
  const ringTex = useMemo(() => ringTexture(cfg.accent), [cfg.accent])
  // subtle ground highlight instead of an oversized ring (Phase 1.2 §17)
  const ringSize = 1.55 + (index % 5) * 0.05
  const glowTex = useMemo(() => (built.glow ? glowTexture(built.glow.color, '#fff1d6', `char-glow-${built.glow.color}`) : null), [built.glow])

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const d = Math.min(dt, 0.05)
    const active = hovered || selected

    if (innerRef.current) {
      const targetS = baseScale * (active ? 1.06 : 1)
      const s = THREE.MathUtils.damp(innerRef.current.scale.x, targetS, 9, d)
      innerRef.current.scale.setScalar(s)
      innerRef.current.position.y = Math.sin(t * 1.5 * speed + phase) * 0.03 + (active ? 0.03 : 0)
      innerRef.current.rotation.z = Math.sin(t * 0.8 * speed + phase * 1.3) * 0.022
      innerRef.current.rotation.y = Math.sin(t * 0.45 * speed + phase * 2.3) * 0.05
    }
    if (waveRef.current && built.waveArm) {
      waveRef.current.rotation.z = built.waveArm.base[2] + Math.sin(t * 2.7 * speed + phase) * 0.26
      waveRef.current.rotation.x = Math.sin(t * 1.5 + phase) * 0.06
    }
    if (glowRef.current) {
      const k = 1 + Math.sin(t * 3.1 + phase) * 0.06
      glowRef.current.scale.setScalar((built.glow?.size ?? 1.6) * k)
    }
    if (ringMatRef.current) {
      const target = active ? 0.7 : 0
      ringMatRef.current.opacity = THREE.MathUtils.damp(ringMatRef.current.opacity, target, 10, d)
    }
  })

  const topY = built.height + 0.35
  const hoverPos = (): [number, number, number] => [placement.position[0], topY * baseScale, placement.position[2]]

  const clearHover = () => {
    const h = useApp.getState().hover
    if (h && h.kind === 'char' && h.id === cfg.id) useApp.getState().setHover(null)
    document.body.style.cursor = ''
  }

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.delta > 6) return
    if (useApp.getState().modal !== null) return
    // ONLY the original profile picture, name and X username are passed to the panel.
    useApp.getState().selectPerson({ avatar: cfg.avatar, name: cfg.name, handle: cfg.handle })
    useApp.getState().setSelectedOrnament(null)
    const st = useApp.getState()
    const H = (built.height + 0.1) * baseScale
    const pose = characterFocusPose({
      self: rootRef.current,
      scene,
      camera: camera as THREE.PerspectiveCamera,
      x: placement.position[0],
      z: placement.position[2],
      height: H,
      width: H * 0.72,
      viewW: size.width,
      viewH: size.height,
      // the figure's face points along its local +Z rotated by the placement yaw
      referenceAz: placement.yaw ?? 0,
    })
    st.flyTo(pose.pos, pose.target)
  }

  return (
    <group
      ref={rootRef}
      name={`char-${cfg.id}`}
      position={placement.position}
      rotation={[0, placement.yaw ?? 0, 0]}
      onPointerOver={(e) => {
        e.stopPropagation()
        if (useApp.getState().modal !== null) return
        setHovered(true)
        document.body.style.cursor = 'pointer'
        useApp.getState().setHover({ kind: 'char', id: cfg.id, label: cfg.name, pos: hoverPos() })
      }}
      onPointerOut={() => {
        setHovered(false)
        clearHover()
      }}
      onClick={onClick}
    >
      <group ref={innerRef} scale={baseScale}>
        {/* body, hair, hat, glasses, outfit, prop — one merged vertex-coloured mesh */}
        <mesh geometry={built.geo} material={toonMat} castShadow receiveShadow userData={{ occluder: true }} />
        {/* illustrated face decal wrapped on the head */}
        {built.face && (
          <mesh geometry={built.face.geo}>
            <meshBasicMaterial map={built.face.tex} transparent toneMapped={false} depthWrite={false} polygonOffset polygonOffsetFactor={-3} polygonOffsetUnits={-3} alphaTest={0.01} />
          </mesh>
        )}
        {/* chest prints, cap lettering, held pixel mask */}
        {built.prints.map((p, i) => (
          <mesh key={i} geometry={p.geo}>
            <meshBasicMaterial map={p.tex} transparent toneMapped={false} depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} alphaTest={0.01} />
          </mesh>
        ))}
        {/* waving arm (animates around its shoulder pivot) */}
        {built.waveArm && (
          <group ref={waveRef} position={built.waveArm.pivot} rotation={built.waveArm.base}>
            <mesh geometry={built.waveArm.geo} material={toonMat} castShadow />
          </group>
        )}
      </group>
      {/* soft glow for hand-held lanterns */}
      {built.glow && glowTex && (
        <sprite ref={glowRef} position={built.glow.pos} scale={[built.glow.size, built.glow.size, 1]}>
          <spriteMaterial map={glowTex} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      )}
      {/* hover / selection ring on the snow */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}>
        <planeGeometry args={[ringSize, ringSize]} />
        <meshBasicMaterial ref={ringMatRef} map={ringTex} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
    </group>
  )
}
