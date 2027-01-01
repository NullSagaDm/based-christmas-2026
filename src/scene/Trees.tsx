import { useCallback, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Sparkles } from '@react-three/drei'
import { TREE, TREE_GARLAND, TREE_RIBBONS, TIERS, envelopeRadiusAt } from '../lib/tree'
import { applyFoliagePlan, buildRibbonGeometry, makeFrondGeometry, planFoliage } from './foliage'
import { TreeLights } from './TreeLights'
import { ANCHORS, treeViewPose } from '../lib/anchors'
import { useApp } from '../state/store'
import { TREE_GROUPS, communitySlotsForTree, decorSlotsForTree } from '../data/registry'
import { plaqueTexture, glowTexture, lightPoolTexture, ornamentTintTexture } from '../lib/textures'
import { G, MeshBuilder } from '../lib/geo'
import type { OrnamentSlot } from '../lib/layout'
import type { TreeConfig } from '../data/trees'

// ── Shared geometry / materials ────────────────────────────────────────────────
const FROND_GEO = makeFrondGeometry(5, 5)
const SNOW_GEO = new THREE.SphereGeometry(1, 8, 5)
const BEAD_GEO = new THREE.SphereGeometry(1, 6, 4)

const foliageMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.8,
  metalness: 0.0,
  envMapIntensity: 0.45,
  emissive: new THREE.Color('#0a2a1a'),
  emissiveIntensity: 0.22,
  side: THREE.DoubleSide,
})
const snowMat = new THREE.MeshStandardMaterial({ color: '#f1f6ff', roughness: 0.93, metalness: 0, envMapIntensity: 0.3 })
const ribbonMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52, metalness: 0.12, envMapIntensity: 0.7, side: THREE.DoubleSide })
const beadMat = new THREE.MeshStandardMaterial({ color: '#ffcf5e', roughness: 0.24, metalness: 0.82, envMapIntensity: 1.6, emissive: '#6a4a0c', emissiveIntensity: 0.5 })
const decorBallMat = new THREE.MeshStandardMaterial({
  color: '#ffffff',
  roughness: 0.18,
  metalness: 0.28,
  envMapIntensity: 1.9,
  emissive: '#ffffff',
  emissiveIntensity: 0.015,
})
const decorCapMat = new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 0.78, roughness: 0.3, envMapIntensity: 1.2 })
const decorStringMat = new THREE.MeshStandardMaterial({ color: '#e6cf9a', roughness: 0.7, metalness: 0.1 })
const trunkMat = new THREE.MeshStandardMaterial({ color: '#55351f', roughness: 0.92, metalness: 0, envMapIntensity: 0.2 })
const moundMat = new THREE.MeshStandardMaterial({ color: '#e8dfd2', roughness: 0.95, metalness: 0, envMapIntensity: 0.15 })

const DECOR_PALETTE = ['#d62839', '#f2b632', '#1f8a55', '#2f6bff', '#e04444', '#d64b93', '#f4e9d2', '#f08a2e', '#7b5ae0', '#ffd166', '#2f9bf0']

// ── Instanced decor baubles (glossy balls, caps, strings) ──────────────────────
// Every unoccupied community / placeholder slot is dressed with one of these
// decorative baubles. They are purely decorative: they represent no user, are not
// clickable and are not counted in the community capacity or statistics. As soon as
// a real member's ornament is allocated to a slot, the bauble is replaced by it.
function decorColor(seed: string, slotId: number): string {
  // stable per-slot colour (removing another slot's bauble never recolours its neighbours)
  let h = 2166136261
  const key = `${seed}:${slotId}`
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619)
  return DECOR_PALETTE[(h >>> 0) % DECOR_PALETTE.length]
}

function DecorOrnaments({ slots, seed }: { slots: OrnamentSlot[]; seed: string }) {
  const count = slots.length
  const initBall = useCallback(
    (mesh: THREE.InstancedMesh | null) => {
      if (!mesh) return
      const m = new THREE.Matrix4()
      const q = new THREE.Quaternion()
      const p = new THREE.Vector3()
      const s = new THREE.Vector3()
      slots.forEach((slot, i) => {
        const x = Math.sin(slot.angle) * slot.radius
        const z = Math.cos(slot.angle) * slot.radius
        p.set(x, slot.y, z)
        q.setFromEuler(new THREE.Euler(0, slot.angle, 0))
        s.set(slot.size, slot.size, slot.size)
        m.compose(p, q, s)
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, new THREE.Color(decorColor(seed, slot.id)))
      })
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
      mesh.userData.occluder = true
    },
    [slots, seed],
  )
  const initCap = useCallback(
    (mesh: THREE.InstancedMesh | null) => {
      if (!mesh) return
      const m = new THREE.Matrix4()
      const q = new THREE.Quaternion()
      const p = new THREE.Vector3()
      const s = new THREE.Vector3()
      slots.forEach((slot, i) => {
        p.set(Math.sin(slot.angle) * slot.radius, slot.y + slot.size * 0.98, Math.cos(slot.angle) * slot.radius)
        q.setFromEuler(new THREE.Euler(0, slot.angle + 0.3, 0))
        s.set(slot.size, slot.size, slot.size)
        m.compose(p, q, s)
        mesh.setMatrixAt(i, m)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    },
    [slots],
  )
  const initString = useCallback(
    (mesh: THREE.InstancedMesh | null) => {
      if (!mesh) return
      const m = new THREE.Matrix4()
      const q = new THREE.Quaternion()
      const p = new THREE.Vector3()
      const s = new THREE.Vector3()
      const top = new THREE.Vector3()
      const attach = new THREE.Vector3()
      const dir = new THREE.Vector3()
      slots.forEach((slot, i) => {
        top.set(Math.sin(slot.angle) * slot.radius, slot.y + slot.size, Math.cos(slot.angle) * slot.radius)
        attach.set(Math.sin(slot.angle) * slot.attachRadius, slot.attachY, Math.cos(slot.angle) * slot.attachRadius)
        dir.copy(attach).sub(top)
        const len = Math.max(0.05, dir.length())
        q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
        p.copy(top).add(attach).multiplyScalar(0.5)
        s.set(slot.size, len, slot.size)
        m.compose(p, q, s)
        mesh.setMatrixAt(i, m)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    },
    [slots],
  )
  if (count === 0) return null
  return (
    <group>
      <instancedMesh ref={initBall} args={[undefined, undefined, count]} frustumCulled={false}>
        <sphereGeometry args={[1, 14, 10]} />
        <primitive object={decorBallMat} attach="material" />
      </instancedMesh>
      <instancedMesh ref={initCap} args={[undefined, undefined, count]} frustumCulled={false}>
        <cylinderGeometry args={[0.2, 0.34, 0.26, 8]} />
        <primitive object={decorCapMat} attach="material" />
      </instancedMesh>
      <instancedMesh ref={initString} args={[undefined, undefined, count]} frustumCulled={false}>
        <cylinderGeometry args={[0.035, 0.035, 1, 4]} />
        <primitive object={decorStringMat} attach="material" />
      </instancedMesh>
    </group>
  )
}

// ── Golden bead garland ─────────────────────────────────────────────────────────
function BeadGarland({ count, phase, turns, yFrom, yTo }: { count: number; phase: number; turns: number; yFrom: number; yTo: number }) {
  const init = useCallback(
    (mesh: THREE.InstancedMesh | null) => {
      if (!mesh) return
      const m = new THREE.Matrix4()
      const q = new THREE.Quaternion()
      const p = new THREE.Vector3()
      const s = new THREE.Vector3()
      for (let i = 0; i < count; i++) {
        const u = i / (count - 1)
        const y = yFrom + (yTo - yFrom) * u
        const a = phase + u * turns * Math.PI * 2
        // gentle catenary swags so the garland reads as draped, not printed
        const swag = Math.abs(Math.sin(u * Math.PI * 12)) * 0.28
        const r = envelopeRadiusAt(y) + 0.24 + swag * 0.25
        p.set(Math.sin(a) * r, y - swag * 0.5, Math.cos(a) * r)
        const size = 0.075 + 0.02 * Math.sin(i * 1.7)
        s.set(size, size, size)
        m.compose(p, q, s)
        mesh.setMatrixAt(i, m)
      }
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    },
    [count, phase, turns, yFrom, yTo],
  )
  return (
    <instancedMesh ref={init} args={[undefined, undefined, count]} frustumCulled={false} material={beadMat} geometry={BEAD_GEO} />
  )
}

// ── Star topper ─────────────────────────────────────────────────────────────────
let starGeos: { main: THREE.ExtrudeGeometry; back: THREE.ExtrudeGeometry } | null = null
function getStarGeos() {
  if (starGeos) return starGeos
  const make = (outer: number, inner: number, depth: number, bevel: number) => {
    const shape = new THREE.Shape()
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i * Math.PI) / 5
      const r = i % 2 === 0 ? outer : inner
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r
      if (i === 0) shape.moveTo(x, y)
      else shape.lineTo(x, y)
    }
    shape.closePath()
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 1 })
    geo.center()
    return geo
  }
  starGeos = { main: make(1.52, 0.66, 0.3, 0.1), back: make(1.12, 0.48, 0.22, 0.08) }
  return starGeos
}

function StarTopper({ scale = 1, withLight = true, withSparkles = true, phase = 0 }: { scale?: number; withLight?: boolean; withSparkles?: boolean; phase?: number }) {
  const starRef = useRef<THREE.Group>(null)
  const glowRef = useRef<THREE.Sprite>(null)
  const lightRef = useRef<THREE.PointLight>(null)
  const geos = useMemo(getStarGeos, [])
  const glow = glowTexture('#ffbf5a', '#fff0c8', 'star-glow-v2')
  const goldMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffd15c',
        emissive: '#ff9c2a',
        emissiveIntensity: 0.85,
        metalness: 0.62,
        roughness: 0.24,
        envMapIntensity: 1.4,
      }),
    [],
  )
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (starRef.current) {
      // continuous lazy spin around the vertical axis; each tree starts at its own angle
      starRef.current.rotation.y = t * 0.8 + phase
      starRef.current.position.y = Math.sin(t * 1.5 + phase) * 0.05
      const s = 1 + Math.sin(t * 2.0 + phase) * 0.03
      starRef.current.scale.setScalar(s)
    }
    if (glowRef.current) {
      const s = 4.6 + Math.sin(t * 2.0) * 0.35
      glowRef.current.scale.set(s, s, 1)
    }
    if (lightRef.current) lightRef.current.intensity = 44 + Math.sin(t * 2.0) * 7
  })
  return (
    <group position={[0, TREE.starY, 0]} scale={scale}>
      {withLight && <pointLight ref={lightRef} color="#ffb65c" intensity={44} distance={26} decay={2} />}
      <sprite ref={glowRef} scale={[4.6, 4.6, 1]} position={[0, 0.05, -0.2]}>
        <spriteMaterial map={glow} transparent opacity={0.5} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <group ref={starRef}>
        <mesh geometry={geos.main} material={goldMat} castShadow />
        <mesh geometry={geos.back} material={goldMat} rotation={[0, 0, Math.PI / 5]} position={[0, 0, -0.24]} />
      </group>
      {withSparkles && <Sparkles count={34} scale={[4.2, 4.2, 2.4]} position={[0, 0, 0]} size={3.6} speed={0.4} opacity={0.85} color="#ffe2a0" />}
    </group>
  )
}

// ── Small wooden direction sign for community trees ─────────────────────────────
function TreeSign({ config, count }: { config: TreeConfig; count: number }) {
  const tex = useMemo(() => plaqueTexture(config.name, `${count} ornaments · find & add yours`, { icon: true }), [config.name, count])
  const geo = useMemo(() => {
    const mb = new MeshBuilder()
    mb.add(G.cyl(0.07, 0.09, 1.9, 8), '#5a3b26', { pos: [0, 0.95, 0] })
    mb.add(G.rbox(2.3, 0.86, 0.1, 0.06), '#22305e', { pos: [0, 2.1, 0.02] })
    mb.add(G.sphere(0.95, 12, 8), '#eef4ff', { pos: [0, 2.58, 0], scale: [1, 0.2, 0.34] })
    return mb.build()
  }, [])
  const pos: [number, number, number] = [config.position[0], 0, config.position[2] + 3.6 * config.scale]
  const click = (e: { stopPropagation: () => void; delta: number }) => {
    e.stopPropagation()
    if (e.delta > 6) return
    const aspect = window.innerWidth / Math.max(1, window.innerHeight)
    const pose = treeViewPose(config.position, config.scale, aspect, 0)
    useApp.getState().clearPanels()
    useApp.getState().flyTo(pose.pos, pose.target)
  }
  return (
    <group position={pos} rotation={[0, 0.06, 0]} onClick={click}>
      <mesh geometry={geo} castShadow>
        <meshStandardMaterial vertexColors roughness={0.82} metalness={0.02} envMapIntensity={0.4} />
      </mesh>
      <mesh position={[0, 2.1, 0.08]}>
        <planeGeometry args={[2.2, 0.78]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  )
}

// ── Invisible tier-cone occluders for the ornament picker ──────────────────────
const skirtMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
let skirtGeos: THREE.BufferGeometry[] | null = null
function getSkirtGeos() {
  if (skirtGeos) return skirtGeos
  skirtGeos = TIERS.map((tier) => {
    const h = tier.topY - tier.rimY
    const g = new THREE.CylinderGeometry(tier.topR * 0.92, tier.rimR * 0.84, h, 10, 1, true)
    g.translate(0, tier.rimY + h / 2, 0)
    return g
  })
  return skirtGeos
}
function OccluderSkirts() {
  const geos = useMemo(getSkirtGeos, [])
  return (
    <group>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g} material={skirtMat} userData={{ occluder: true }} renderOrder={-1} />
      ))}
    </group>
  )
}

// Warm light pool that hugs the snow mound around a tree (the mound is a squashed
// dome: main tree r=8 centred at y=-0.58, community trees r=8·scale centred at y=-0.5·scale).
function buildLightPoolGeometry(main: boolean, scale: number): THREE.BufferGeometry {
  const R = 8.6
  const seg = 56
  const rings = 14
  const moundY = (r: number) => {
    const rad = main ? 8.0 : 8.0 * scale
    const base = main ? -0.58 : -0.5 * scale
    if (r >= rad) return 0
    return Math.max(0, base + 0.15 * Math.sqrt(rad * rad - r * r))
  }
  const pos: number[] = [0, moundY(0) + 0.035, 0]
  const uv: number[] = [0.5, 0.5]
  const idx: number[] = []
  for (let r = 1; r <= rings; r++) {
    const rr = (r / rings) * R
    const y = moundY(rr) + 0.035
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr
      pos.push(x, y, z)
      uv.push(0.5 + x / (2 * R), 0.5 + z / (2 * R))
    }
  }
  for (let s = 0; s < seg; s++) idx.push(0, 1 + ((s + 1) % seg), 1 + s)
  for (let r = 1; r < rings; r++) {
    const a0 = 1 + (r - 1) * seg, b0 = 1 + r * seg
    for (let s = 0; s < seg; s++) {
      const s1 = (s + 1) % seg
      idx.push(a0 + s, a0 + s1, b0 + s1, a0 + s, b0 + s1, b0 + s)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

// ── One complete tree ───────────────────────────────────────────────────────────
export function ChristmasTree({ config, ornamentCount }: { config: TreeConfig; ornamentCount: number }) {
  const quality = useApp((s) => s.quality)
  const plan = useMemo(() => planFoliage(config.seed), [config.seed])
  const rb0 = TREE_RIBBONS[0], rb1 = TREE_RIBBONS[1]
  const ribbonRed = useMemo(() => buildRibbonGeometry(envelopeRadiusAt, rb0.yFrom, rb0.yTo, rb0.turns, rb0.width, rb0.phase, 230, ['#c8202e', '#ffd166', '#c8202e']), [rb0])
  const ribbonGold = useMemo(() => buildRibbonGeometry(envelopeRadiusAt, rb1.yFrom, rb1.yTo, rb1.turns, rb1.width, rb1.phase, 200, ['#e7ad35', '#fff1c0', '#e7ad35']), [rb1])
  const communityOrnaments = useApp((s) => s.communityOrnaments)
  // decorative baubles dress every unoccupied placeholder slot; an ornament allocated to
  // a placeholder slot by the database replaces that bauble
  const decorSlots = useMemo(() => {
    const occupied = new Set(communityOrnaments.filter((o) => o.treeId === config.id).map((o) => o.slotId))
    const out: OrnamentSlot[] = []
    // free validated community slots first (decorative placeholder baubles = available spots)
    communitySlotsForTree(config).forEach((slot, i) => {
      if (!occupied.has(`c:${i}`)) out.push({ ...slot, id: 100000 + i })
    })
    // then the dedicated decor block after the capacity
    decorSlotsForTree(config).forEach((slot, i) => {
      if (!occupied.has(`d:${i}`)) out.push({ ...slot, id: 800000 + i })
    })
    return out
  }, [config, communityOrnaments])
  const lightPool = useMemo(() => lightPoolTexture('#ff9432'), [])
  const poolGeo = useMemo(() => buildLightPoolGeometry(config.main, config.scale), [config.main, config.scale])
  const tintPool = useMemo(() => ornamentTintTexture(['#ff5a6a', '#ffd166', '#5aa8ff', '#ff8fd0', '#7dffb0', '#c49bff', '#ff9a4a'], config.seed), [config.seed])
  const aura = useMemo(() => glowTexture('#ffb860', '#ffe0b0', 'tree-aura-v2'), [])
  const trunkGeo = useMemo(() => {
    const mb = new MeshBuilder()
    mb.add(G.cyl(0.62, 0.95, 3.4, 14), '#5a3a22', { pos: [0, 1.55, 0], color2: '#3d2616' })
    mb.add(G.cyl(1.15, 1.45, 0.5, 16), '#4b2e1b', { pos: [0, 0.2, 0] })
    return mb.build()
  }, [])
  const initFronds = useCallback(
    (mesh: THREE.InstancedMesh | null) => {
      if (!mesh) return
      applyFoliagePlan(plan, mesh, null)
    },
    [plan],
  )
  const initSnow = useCallback(
    (mesh: THREE.InstancedMesh | null) => {
      if (!mesh) return
      const dummy = new THREE.InstancedMesh(FROND_GEO, foliageMat, 1)
      applyFoliagePlan(plan, dummy, mesh)
      dummy.dispose()
    },
    [plan],
  )
  return (
    <group position={config.position}>
      {/* warm golden light pooling on the snow around the tree (tints the snow golden instead of blowing it out) */}
      <mesh geometry={poolGeo} renderOrder={1}>
        <meshBasicMaterial map={lightPool} transparent opacity={0.86} depthWrite={false} toneMapped={false} fog={false} />
      </mesh>
      {/* soft coloured reflections of the baubles and lights on the snow */}
      <mesh geometry={poolGeo} position={[0, 0.012, 0]} renderOrder={2}>
        <meshBasicMaterial map={tintPool} transparent opacity={0.42} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
      </mesh>
      <sprite position={[0, 1.5, 0]} scale={[8.4, 5.6, 1]} renderOrder={2}>
        <spriteMaterial map={aura} transparent opacity={0.28} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      {/* warm golden light around the lower branches, gifts and characters at the foot of the main tree */}
      {config.main && quality === 'high' && <pointLight position={[0, 2.8, 2.7]} color="#ffb058" intensity={34} distance={16} decay={2} />}
      <group scale={config.scale}>
        {!config.main && quality === 'high' && <pointLight position={[0, 2.8, 2.4]} color="#ffb058" intensity={34} distance={20} decay={2} />}
        {/* snow mound + trunk */}
        <mesh position={[0, -0.2, 0]} scale={[2.9, 0.38, 2.9]} material={moundMat} receiveShadow>
          <sphereGeometry args={[1, 20, 10]} />
        </mesh>
        <mesh geometry={trunkGeo} castShadow receiveShadow>
          <meshStandardMaterial vertexColors roughness={0.92} metalness={0} envMapIntensity={0.2} />
        </mesh>
        {/* organic foliage */}
        <instancedMesh
          key={`fronds-${config.seed}`}
          ref={initFronds}
          args={[FROND_GEO, foliageMat, plan.fronds.length]}
          castShadow={quality === 'high'}
          receiveShadow
          frustumCulled={false}
          userData={{ occluder: true }}
        />
        <instancedMesh key={`snow-${config.seed}`} ref={initSnow} args={[SNOW_GEO, snowMat, plan.snow.length]} frustumCulled={false} />
        {/* invisible silhouette occluders (one per tier) so clicks never pass through branches */}
        <OccluderSkirts />
        {/* ribbons + bead garland */}
        <mesh geometry={ribbonRed} material={ribbonMat} />
        <mesh geometry={ribbonGold} material={ribbonMat} />
        <BeadGarland count={config.main ? 240 : 170} phase={TREE_GARLAND.phase} turns={TREE_GARLAND.turns} yFrom={TREE_GARLAND.yFrom} yTo={TREE_GARLAND.yTo} />
        <DecorOrnaments slots={decorSlots} seed={config.seed} />
        <TreeLights count={config.main ? 300 : 190} seed={`${config.seed}-lights`} sizeMul={config.main ? 1 : 0.9} />
        <StarTopper scale={config.main ? 1 : 0.9} withLight={config.main} withSparkles={config.main && quality === 'high'} phase={config.main ? 0 : config.position[0] * 0.4} />
      </group>
      {!config.main && <TreeSign config={config} count={ornamentCount} />}
    </group>
  )
}

export function Trees() {
  const stats = useApp((s) => s.communityStats)
  return (
    <group>
      {TREE_GROUPS.map((g) => {
        // real ornament count from the database statistics (featured members before the API resolves)
        const live = stats?.trees.find((t) => t.id === g.config.id)
        const count = live ? live.members : g.ornaments.length
        return <ChristmasTree key={g.config.id} config={g.config} ornamentCount={count} />
      })}
    </group>
  )
}

export { ANCHORS }
