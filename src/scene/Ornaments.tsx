import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { BASE_ITEMS, COMMUNITY_ITEMS, ornamentAnchor, userOrnamentItems, type UserOrnamentItem } from './ornamentModel'
import { getAtlasCanvas, getAtlasTexture, ATLAS_COLS, ATLAS_ROWS, MEMBER_TILES, TILE_COUNT, tileOffset } from '../lib/avatarAtlas'
import { glowTexture, ringTexture } from '../lib/textures'
import { G, MeshBuilder } from '../lib/geo'
import { useApp } from '../state/store'

const GOLD = '#f2c14e'
const SILVER = '#d9e4f6'

// ── Shared materials ────────────────────────────────────────────────────────────
const hardwareMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.45, envMapIntensity: 1.3 })
const goldMat = new THREE.MeshStandardMaterial({ color: GOLD, roughness: 0.3, metalness: 0.78, envMapIntensity: 1.5 })
const stringMat = new THREE.MeshStandardMaterial({ color: '#e8d5a6', roughness: 0.6, metalness: 0.3 })
const bowMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, metalness: 0.02, vertexColors: true, envMapIntensity: 0.5 })
const hollyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.02, envMapIntensity: 0.5 })
const baseGlassMat = new THREE.MeshPhysicalMaterial({
  color: '#d6e8ff',
  transparent: true,
  opacity: 0.17,
  roughness: 0.03,
  metalness: 0,
  clearcoat: 1,
  clearcoatRoughness: 0.04,
  envMapIntensity: 2.8,
  ior: 1.45,
  depthWrite: false,
})
const warmGlassMat = new THREE.MeshPhysicalMaterial({
  color: '#fff3de',
  transparent: true,
  opacity: 0.1,
  roughness: 0.04,
  metalness: 0,
  clearcoat: 1,
  clearcoatRoughness: 0.05,
  envMapIntensity: 2.6,
  ior: 1.45,
  depthWrite: false,
})
const sparkleMat = new THREE.SpriteMaterial({ map: glowTexture('#fff3d0', '#ffffff', 'ornament-sparkle'), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })

// ── Community ornament geometry pieces (local units: ornament radius = 1) ───────
let communityGeos: {
  ring: THREE.BufferGeometry
  holly: THREE.BufferGeometry
  capHook: THREE.BufferGeometry
  string: THREE.BufferGeometry
  bow: THREE.BufferGeometry
  photo: THREE.CircleGeometry
  glassHi: THREE.SphereGeometry
  glassLo: THREE.SphereGeometry
} | null = null

function getCommunityGeos() {
  if (communityGeos) return communityGeos
  const holly = new MeshBuilder()
  holly.add(G.sphere(0.09, 6, 4), '#2f9a62', { pos: [-0.16, -0.68, 0.12], scale: [1.3, 0.6, 0.45], rot: [0, 0, 0.5] })
  holly.add(G.sphere(0.09, 6, 4), '#39b072', { pos: [0.15, -0.68, 0.12], scale: [1.3, 0.6, 0.45], rot: [0, 0, -0.5] })
  holly.add(G.sphere(0.065, 6, 4), '#e8384a', { pos: [0, -0.72, 0.15] })
  const capHook = new MeshBuilder()
  capHook.add(G.cyl(0.2, 0.34, 0.26, 8), '#ffffff', { pos: [0, 0.99, 0] })
  capHook.add(G.torus(0.1, 0.032, 4, 8), '#ffffff', { pos: [0, 1.15, 0], rot: [Math.PI / 2, 0, 0] })
  const bow = new MeshBuilder()
  for (const sx of [-1, 1]) bow.add(G.sphere(0.42, 7, 4), '#ffffff', { pos: [sx * 0.25, 0.95, 0.33], scale: [1.05, 0.62, 0.42], rot: [0.3, 0, sx * -0.55] })
  bow.add(G.sphere(0.14, 7, 4), '#ffffff', { pos: [0, 0.9, 0.34] })
  communityGeos = {
    ring: new THREE.TorusGeometry(0.64, 0.055, 6, 18),
    holly: holly.build(),
    capHook: capHook.build(),
    string: new THREE.CylinderGeometry(0.028, 0.028, 1, 4),
    bow: bow.build(),
    photo: new THREE.CircleGeometry(0.63, 24),
    glassHi: new THREE.SphereGeometry(1, 12, 8),
    glassLo: new THREE.SphereGeometry(1, 8, 6),
  }
  return communityGeos
}

/** MeshBasicMaterial sampling an ATLAS_COLS×ATLAS_ROWS tile atlas (8×10) via per-instance UV offset. */
function makeAtlasMaterial(atlas: THREE.Texture) {
  const mat = new THREE.MeshBasicMaterial({ map: atlas, toneMapped: false })
  const tileU = (1 / ATLAS_COLS).toFixed(6)
  const tileV = (1 / ATLAS_ROWS).toFixed(6)
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = 'attribute vec2 aTile;\nvarying vec2 vTile;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTile = aTile;')
    shader.fragmentShader =
      'varying vec2 vTile;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        /* glsl */ `
        #ifdef USE_MAP
          // vTile is already the tile's UV origin (col/COLS, row/ROWS); the disc's own UV (0..1)
          // spans one tile, inset slightly so filtering never bleeds into a neighbour tile
          vec4 sampledDiffuseColor = texture2D( map, vTile + ( 0.02 + vMapUv * 0.96 ) * vec2(${tileU}, ${tileV}) );
          diffuseColor *= sampledDiffuseColor;
        #endif
        `,
      )
  }
  mat.customProgramCacheKey = () => 'bc-atlas-photo-v3'
  return mat
}

const _m = new THREE.Matrix4()
const _q = new THREE.Quaternion()
const _p = new THREE.Vector3()
const _s = new THREE.Vector3()
const _e = new THREE.Euler()
const _top = new THREE.Vector3()
const _attach = new THREE.Vector3()
const _dir = new THREE.Vector3()
const Y = new THREE.Vector3(0, 1, 0)

/** All community ornaments of the village in instanced batches (one draw call per piece). */
function CommunityOrnaments({ atlas, quality }: { atlas: THREE.Texture; quality: 'high' | 'low' }) {
  const geos = useMemo(getCommunityGeos, [])
  const photoMat = useMemo(() => makeAtlasMaterial(atlas), [atlas])
  const count = COMMUNITY_ITEMS.length
  const glassMat = useMemo(() => {
    const m = warmGlassMat.clone()
    m.opacity = quality === 'high' ? 0.1 : 0.05
    return m
  }, [quality])

  const setStatic = (mesh: THREE.InstancedMesh | null, which: 'glass' | 'photo' | 'ring' | 'holly' | 'cap' | 'bow') => {
    if (!mesh) return
    const cGlass = new THREE.Color('#fff6e8')
    const cBow = new THREE.Color()
    COMMUNITY_ITEMS.forEach((item, i) => {
      const { position, radius, angle, o, slot, treeScale } = item
      _p.copy(position)
      _q.setFromEuler(_e.set(0, angle, 0))
      _s.set(radius, radius, radius)
      _m.compose(_p, _q, _s)
      mesh.setMatrixAt(i, _m)
      if (which === 'glass') mesh.setColorAt(i, cGlass)
      if (which === 'bow') mesh.setColorAt(i, cBow.set(o.bow))
      void slot
      void treeScale
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }

  const setStrings = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return
    COMMUNITY_ITEMS.forEach((item, i) => {
      const { position, radius, angle, slot, treeScale } = item
      _top.set(0, 1.17 * radius, 0.02 * radius)
      // attach point relative to the ornament centre, in the ornament's outward-facing frame (+Z = away from trunk)
      _attach.set(0, (slot.attachY - slot.y) * treeScale, (slot.attachRadius - slot.radius) * treeScale)
      _dir.copy(_attach).sub(_top)
      const len = Math.max(0.03, _dir.length())
      _q.setFromUnitVectors(Y, _dir.multiplyScalar(1 / len))
      _e.set(0, angle, 0)
      _p.copy(_top).add(_attach).multiplyScalar(0.5).applyEuler(_e).add(position)
      _q.premultiply(new THREE.Quaternion().setFromEuler(_e))
      _s.set(radius, len, radius)
      _m.compose(_p, _q, _s)
      mesh.setMatrixAt(i, _m)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }

  // per-instance atlas tile offsets for the photo disc
  const photoGeo = useMemo(() => {
    const g = geos.photo.clone()
    const tiles = new Float32Array(count * 2)
    COMMUNITY_ITEMS.forEach((item, i) => {
      const tile = Math.min(TILE_COUNT - 1, Math.max(0, item.o.tile))
      const [u, v] = tileOffset(tile)
      tiles[i * 2] = u
      tiles[i * 2 + 1] = v
    })
    g.setAttribute('aTile', new THREE.InstancedBufferAttribute(tiles, 2))
    return g
  }, [geos, count])

  return (
    <group>
      <instancedMesh ref={(m) => setStatic(m, 'photo')} args={[photoGeo, photoMat, count]} frustumCulled={false} renderOrder={3} />
      <instancedMesh ref={(m) => setStatic(m, 'ring')} args={[geos.ring, goldMat, count]} frustumCulled={false} />
      <instancedMesh ref={(m) => setStatic(m, 'holly')} args={[geos.holly, hollyMat, count]} frustumCulled={false} />
      <instancedMesh ref={(m) => setStatic(m, 'cap')} args={[geos.capHook, goldMat, count]} frustumCulled={false} />
      <instancedMesh ref={(m) => setStatic(m, 'bow')} args={[geos.bow, bowMat, count]} frustumCulled={false} />
      <instancedMesh ref={setStrings} args={[geos.string, stringMat, count]} frustumCulled={false} />
      <instancedMesh
        ref={(m) => setStatic(m, 'glass')}
        args={[quality === 'high' ? geos.glassHi : geos.glassLo, glassMat, count]}
        frustumCulled={false}
        renderOrder={6}
      />
    </group>
  )
}

// ── Official Base ornaments (hero pieces on the main tree) ──────────────────────
function buildBaseHardware(slot: (typeof BASE_ITEMS)[number], s: number): THREE.BufferGeometry {
  const mb = new MeshBuilder()
  // string to the branch
  _top.set(0, s * 1.17, 0.02)
  _attach.set(0, slot.slot.attachY - slot.slot.y, slot.slot.attachRadius - slot.slot.radius)
  _dir.copy(_attach).sub(_top)
  const len = Math.max(0.05, _dir.length())
  _q.setFromUnitVectors(Y, _dir.clone().multiplyScalar(1 / len))
  _e.setFromQuaternion(_q)
  const mid = _top.clone().add(_attach).multiplyScalar(0.5)
  mb.add(G.cyl(0.028, 0.028, 1, 5), SILVER, { pos: [mid.x, mid.y, mid.z], rot: [_e.x, _e.y, _e.z], scale: [s, len, s] })
  // cap + hook
  mb.add(G.cyl(s * 0.2, s * 0.34, s * 0.26, 12), GOLD, { pos: [0, s * 0.99, 0] })
  mb.add(G.torus(s * 0.1, s * 0.032, 6, 14), GOLD, { pos: [0, s * 1.15, 0], rot: [Math.PI / 2, 0, 0] })
  // blue-and-white bow
  for (const sx of [-1, 1]) {
    mb.add(G.sphere(s * 0.4, 10, 8), '#eaf3ff', { pos: [sx * s * 0.25, s * 0.95, s * 0.31], scale: [1.05, 0.62, 0.42], rot: [0.3, 0, sx * -0.55] })
    // (ribbon tails removed in Phase 1.2 review: they hung in front of the Base logo)
  }
  mb.add(G.sphere(s * 0.13, 10, 8), '#eaf3ff', { pos: [0, s * 0.9, s * 0.3] })
  // slim silver frame around the square logo tile
  const fw = s * 0.06
  const fz = s * 0.035
  mb.add(G.box(s * 1.14, fw, fw), SILVER, { pos: [0, s * 0.57, fz] })
  mb.add(G.box(s * 1.14, fw, fw), SILVER, { pos: [0, -s * 0.57, fz] })
  mb.add(G.box(fw, s * 1.14, fw), SILVER, { pos: [-s * 0.57, 0, fz] })
  mb.add(G.box(fw, s * 1.14, fw), SILVER, { pos: [s * 0.57, 0, fz] })
  return mb.build()
}

function BaseOrnament({ item, logo, sparkles, quality }: { item: (typeof BASE_ITEMS)[number]; logo: THREE.Texture; sparkles: boolean; quality: 'high' | 'low' }) {
  const s = item.radius
  const hardware = useMemo(() => buildBaseHardware(item, s), [item, s])
  return (
    <group name={`base-ornament-${item.id}`} position={[item.position.x, item.position.y, item.position.z]} rotation={[0, item.angle, 0]}>
      <mesh geometry={hardware} material={hardwareMat} />
      {/* EXACT original Base logo (solid blue square, photo_32), unmodified, inside the glass */}
      <mesh position={[0, 0, 0.015]}>
        <planeGeometry args={[s * 1.12, s * 1.12]} />
        <meshBasicMaterial map={logo} toneMapped={false} />
      </mesh>
      <mesh renderOrder={6}>
        <sphereGeometry args={[s, quality === 'high' ? 26 : 14, quality === 'high' ? 18 : 10]} />
        <primitive object={baseGlassMat} attach="material" />
      </mesh>
      {sparkles && <sprite position={[s * 0.52, s * 0.56, s * 0.5]} scale={[s * 0.9, s * 0.9, 1]} material={sparkleMat} />}
    </group>
  )
}

// ── Real community-member ornaments (persisted in the database) ────────────────
/**
 * Load a profile picture for a community ornament without suspending the scene: the
 * member's avatar comes from our same-origin cache (/api/avatar/:id), and if it is
 * ever unavailable the glass bauble still hangs (gold ring, bow, glass) instead
 * of throwing inside the Canvas.
 */
function useSafeTexture(url: string): THREE.Texture | null {
  const [texture, setTexture] = useState<THREE.Texture | null>(null)
  useEffect(() => {
    let alive = true
    let loaded: THREE.Texture | null = null
    setTexture(null)
    new THREE.TextureLoader().load(
      url,
      (t) => {
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = 4
        t.needsUpdate = true
        loaded = t
        if (alive) setTexture(t)
        else t.dispose()
      },
      undefined,
      () => {
        if (alive) setTexture(null)
      },
    )
    return () => {
      alive = false
      if (loaded) loaded.dispose()
    }
  }, [url])
  return texture
}

function UserOrnamentMesh({ item, sparkles }: { item: UserOrnamentItem; sparkles: boolean }) {
  const texture = useSafeTexture(item.o.avatarUrl)
  const s = item.radius
  const hardware = useMemo(() => {
    const mb = new MeshBuilder()
    _top.set(0, s * 1.17, 0.02)
    // hook / string attach point relative to the ornament centre, fixed by the slot registry
    _attach.set(0, item.attachDy, item.attachDr)
    _dir.copy(_attach).sub(_top)
    const len = Math.max(0.05, _dir.length())
    _q.setFromUnitVectors(Y, _dir.clone().multiplyScalar(1 / len))
    _e.setFromQuaternion(_q)
    const mid = _top.clone().add(_attach).multiplyScalar(0.5)
    mb.add(G.cyl(0.028, 0.028, 1, 5), '#e8d5a6', { pos: [mid.x, mid.y, mid.z], rot: [_e.x, _e.y, _e.z], scale: [s, len, s] })
    mb.add(G.cyl(s * 0.2, s * 0.34, s * 0.26, 12), GOLD, { pos: [0, s * 0.99, 0] })
    mb.add(G.torus(s * 0.1, s * 0.032, 6, 14), GOLD, { pos: [0, s * 1.15, 0], rot: [Math.PI / 2, 0, 0] })
    for (const sx of [-1, 1]) {
      mb.add(G.sphere(s * 0.42, 10, 8), item.o.bow, { pos: [sx * s * 0.25, s * 0.95, s * 0.33], scale: [1.05, 0.62, 0.42], rot: [0.3, 0, sx * -0.55] })
    }
    mb.add(G.sphere(s * 0.14, 10, 8), item.o.bow, { pos: [0, s * 0.9, s * 0.34] })
    mb.add(G.torus(s * 0.64, s * 0.055, 8, 26), GOLD, { pos: [0, 0, s * 0.02] })
    mb.add(G.sphere(s * 0.09, 8, 6), '#2f9a62', { pos: [-s * 0.16, -s * 0.68, s * 0.12] })
    mb.add(G.sphere(s * 0.09, 8, 6), '#39b072', { pos: [s * 0.15, -s * 0.68, s * 0.12] })
    mb.add(G.sphere(s * 0.065, 8, 6), '#e8384a', { pos: [0, -s * 0.72, s * 0.15] })
    return mb.build()
  }, [item, s])
  return (
    <group name={`community-ornament-${item.o.id}`} position={[item.position.x, item.position.y, item.position.z]} rotation={[0, item.angle, 0]}>
      <mesh geometry={hardware} material={hardwareMat} />
      {texture && (
        <mesh position={[0, 0, 0.01]}>
          <circleGeometry args={[s * 0.63, 28]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
      )}
      <mesh renderOrder={6}>
        <sphereGeometry args={[s, 18, 14]} />
        <primitive object={warmGlassMat} attach="material" />
      </mesh>
      {sparkles && <sprite position={[-s * 0.52, s * 0.56, s * 0.5]} scale={[s * 0.9, s * 0.9, 1]} material={sparkleMat} />}
    </group>
  )
}

function UserOrnaments({ items, sparkles }: { items: UserOrnamentItem[]; sparkles: boolean }) {
  return (
    <>
      {items.map((item) => (
        <UserOrnamentMesh key={item.o.id} item={item} sparkles={sparkles} />
      ))}
    </>
  )
}

// ── Hover / selection highlight (Phase 1.2: subtle ring + whisper of glow) ──────
// Phase 1.1 drew large additive rings (5–5.6× the ornament radius, no depth test) that
// swamped close-ups. The feedback is now a slim ring just outside the glass plus a
// faint halo, depth-tested so it never bleeds through branches.
export function OrnamentHighlights() {
  const hover = useApp((s) => s.hover)
  const selected = useApp((s) => s.selectedOrnament)
  const communityOrnaments = useApp((s) => s.communityOrnaments)
  const users = useMemo(() => userOrnamentItems(communityOrnaments), [communityOrnaments])
  const hoverRing = useRef<THREE.Sprite>(null)
  const hoverHalo = useRef<THREE.Sprite>(null)
  const selRing = useRef<THREE.Sprite>(null)
  const selHalo = useRef<THREE.Sprite>(null)
  const hoverTex = useMemo(() => ringTexture('#ffe2a0'), [])
  const selTex = useMemo(() => ringTexture('#9cc8ff'), [])
  const hoverHaloTex = useMemo(() => glowTexture('#ffd98a', '#fff6dc', 'highlight-hover-halo'), [])
  const selHaloTex = useMemo(() => glowTexture('#7fb2ff', '#eaf3ff', 'highlight-sel-halo'), [])

  const hoverAnchor = hover && (hover.kind === 'ornament' || hover.kind === 'base') ? ornamentAnchor(hover.kind, hover.id, users) : null
  const selAnchor = selected ? ornamentAnchor(selected.kind, selected.id, users) : null
  const hoverVisible = hoverAnchor && !(selAnchor && selected && hover && (selected.kind === hover.kind) && selected.id === hover.id)

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (hoverRing.current && hoverAnchor) {
      hoverRing.current.position.copy(hoverAnchor.position)
      const s = hoverAnchor.radius * (2.62 + Math.sin(t * 5) * 0.05)
      hoverRing.current.scale.set(s, s, 1)
      ;(hoverRing.current.material as THREE.SpriteMaterial).opacity = 0.5 + Math.sin(t * 5) * 0.05
    }
    if (hoverHalo.current && hoverAnchor) {
      hoverHalo.current.position.copy(hoverAnchor.position)
      const s = hoverAnchor.radius * 3.5
      hoverHalo.current.scale.set(s, s, 1)
      ;(hoverHalo.current.material as THREE.SpriteMaterial).opacity = 0.12
    }
    if (selRing.current && selAnchor) {
      selRing.current.position.copy(selAnchor.position)
      const s = selAnchor.radius * (2.95 + Math.sin(t * 2.6) * 0.06)
      selRing.current.scale.set(s, s, 1)
      ;(selRing.current.material as THREE.SpriteMaterial).opacity = 0.58 + Math.sin(t * 2.6) * 0.06
    }
    if (selHalo.current && selAnchor) {
      selHalo.current.position.copy(selAnchor.position)
      const s = selAnchor.radius * (4.1 + Math.sin(t * 2.6) * 0.1)
      selHalo.current.scale.set(s, s, 1)
      ;(selHalo.current.material as THREE.SpriteMaterial).opacity = 0.14 + Math.sin(t * 2.6) * 0.02
    }
  })

  return (
    <group>
      <sprite ref={hoverHalo} visible={!!hoverVisible} renderOrder={7}>
        <spriteMaterial map={hoverHaloTex} transparent opacity={0.16} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite ref={hoverRing} visible={!!hoverVisible} renderOrder={8}>
        <spriteMaterial map={hoverTex} transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite ref={selHalo} visible={!!selAnchor} renderOrder={7}>
        <spriteMaterial map={selHaloTex} transparent opacity={0.2} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite ref={selRing} visible={!!selAnchor} renderOrder={8}>
        <spriteMaterial map={selTex} transparent opacity={0.66} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  )
}

// ── Root component ──────────────────────────────────────────────────────────────
export function TreeOrnaments() {
  const communityOrnaments = useApp((s) => s.communityOrnaments)
  const quality = useApp((s) => s.quality)
  const sparkles = quality === 'high'
  const [atlas, setAtlas] = useState<THREE.Texture | null>(null)
  const baseLogo = useLoader(THREE.TextureLoader, '/assets/base-logo.jpg')
  useMemo(() => {
    baseLogo.colorSpace = THREE.SRGBColorSpace
    baseLogo.anisotropy = 8
    baseLogo.needsUpdate = true
  }, [baseLogo])
  useEffect(() => {
    let alive = true
    getAtlasCanvas().then((canvas) => {
      if (alive) setAtlas(getAtlasTexture(canvas))
    })
    return () => {
      alive = false
    }
  }, [])
  const userItems = useMemo(() => userOrnamentItems(communityOrnaments), [communityOrnaments])

  return (
    <group>
      {atlas && <CommunityOrnaments atlas={atlas} quality={quality} />}
      {BASE_ITEMS.map((item) => (
        <BaseOrnament key={item.id} item={item} logo={baseLogo} sparkles={sparkles} quality={quality} />
      ))}
      <UserOrnaments items={userItems} sparkles={sparkles} />
      <OrnamentHighlights />
    </group>
  )
}
