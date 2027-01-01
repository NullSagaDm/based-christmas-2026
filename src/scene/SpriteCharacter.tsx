// Camera-facing billboard with trim-aware alpha picking and animated idle poses.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { useApp } from '../state/store'
import { hashString } from '../lib/rng'
import { ringTexture } from '../lib/textures'
import { characterFocusPose } from '../lib/focusCamera'
import type { CharacterConfig } from '../lib/characterTypes'
import type { SpriteCharacterAsset } from '../data/spriteCharacters'
import type { CharacterPlacement } from '../lib/characterTypes'
import { warmTintAt, warmTintColor } from './warmSources'

const planeGeo = new THREE.PlaneGeometry(1, 1)

// ── cached procedural textures ─────────────────────────────────────────────────────────────
let shadowTex: THREE.CanvasTexture | null = null
function contactShadowTexture(): THREE.CanvasTexture {
  if (shadowTex) return shadowTex
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')!
  // soft feathered shadow: densest right at the feet, fading gently outward
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62)
  g.addColorStop(0, 'rgba(12, 20, 48, 0.78)')
  g.addColorStop(0.28, 'rgba(12, 20, 48, 0.52)')
  g.addColorStop(0.6, 'rgba(12, 20, 48, 0.24)')
  g.addColorStop(0.84, 'rgba(12, 20, 48, 0.07)')
  g.addColorStop(1, 'rgba(12, 20, 48, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  shadowTex = new THREE.CanvasTexture(c)
  shadowTex.colorSpace = THREE.SRGBColorSpace
  return shadowTex
}

interface AlphaGrid {
  w: number
  h: number
  data: Uint8Array
}

/** Low-resolution alpha mask of the trimmed sprite, used to reject clicks on transparent pixels. */
function buildAlphaGrid(img: HTMLImageElement, trim: SpriteCharacterAsset['trim']): AlphaGrid | null {
  const gw = 72
  const gh = Math.max(1, Math.round((gw * trim.h) / trim.w))
  const c = document.createElement('canvas')
  c.width = gw
  c.height = gh
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) return null
  ctx.drawImage(img, trim.x, trim.y, trim.w, trim.h, 0, 0, gw, gh)
  const d = ctx.getImageData(0, 0, gw, gh).data
  const out = new Uint8Array(gw * gh)
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4 + 3]
  return { w: gw, h: gh, data: out }
}

const _v = new THREE.Vector3()
const _c = new THREE.Vector3()

export function SpriteCharacter({ cfg, placement, asset, index }: { cfg: CharacterConfig; placement: CharacterPlacement; asset: SpriteCharacterAsset; index: number }) {
  const [tex, setTex] = useState<THREE.Texture | null>(null)
  const alphaRef = useRef<AlphaGrid | null>(null)
  const [hovered, setHovered] = useState(false)
  const selected = useApp((s) => s.personPanel !== null && s.personPanel.avatar === cfg.avatar)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)

  const scene = useThree((s) => s.scene)
  const rootRef = useRef<THREE.Group>(null)
  const billboardRef = useRef<THREE.Group>(null)
  const innerRef = useRef<THREE.Group>(null)
  const glowMatRef = useRef<THREE.MeshBasicMaterial>(null)
  const matRef = useRef<THREE.MeshBasicMaterial>(null)
  const shadowRef = useRef<THREE.Mesh>(null)
  const coreRef = useRef<THREE.Mesh>(null)

  const scale = placement.scale ?? 1
  const H = asset.height * scale
  const W = H * (asset.trim.w / asset.trim.h)
  // centre of the mass slightly above mid-height — used for camera focus and hover tag
  const topY = H + 0.3
  const phase = useMemo(() => ((hashString(cfg.id) % 1000) / 1000) * Math.PI * 2, [cfg.id])
  const speed = useMemo(() => 0.85 + ((hashString(cfg.id + 's') % 100) / 100) * 0.3, [cfg.id])
  const glowTex = useMemo(() => ringTexture(cfg.accent), [cfg.accent])
  const baseTint = useMemo(() => new THREE.Color(asset.tint), [asset.tint])

  // cropped UVs (trim box) on the shared 1×1 plane; the mesh is scaled to W × H, bottom at y = 0
  const geometry = useMemo(() => {
    const g = planeGeo.clone()
    const uv = g.getAttribute('uv') as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i)
      const v = uv.getY(i)
      uv.setXY(i, (asset.trim.x + u * asset.trim.w) / asset.imageW, 1 - (asset.trim.y + (1 - v) * asset.trim.h) / asset.imageH)
    }
    uv.needsUpdate = true
    g.computeBoundingBox()
    g.computeBoundingSphere()
    return g
  }, [asset])
  useEffect(() => () => geometry.dispose(), [geometry])

  // load the texture + alpha mask (lazy: only for characters currently rendered as sprites)
  useEffect(() => {
    let alive = true
    const loader = new THREE.TextureLoader()
    loader.load(
      asset.file,
      (t) => {
        if (!alive) {
          t.dispose()
          return
        }
        t.colorSpace = THREE.SRGBColorSpace
        // Trilinear mipmaps (kept: no shimmering at a distance) + linear magnification; raise
        // anisotropic filtering to what the GPU offers (capped at 8) so the artwork stays crisp
        // when a billboard is seen toward the edge of a portrait screen.
        t.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy())
        t.minFilter = THREE.LinearMipmapLinearFilter
        t.magFilter = THREE.LinearFilter
        t.generateMipmaps = true
        const img = t.image as HTMLImageElement
        if (img && img.width) alphaRef.current = buildAlphaGrid(img, asset.trim)
        setTex(t)
      },
      undefined,
      () => undefined,
    )
    return () => {
      alive = false
    }
  }, [asset, gl])

  useEffect(() => () => tex?.dispose(), [tex])

  const depthMat = useMemo(() => {
    if (!tex) return undefined
    return new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.35 })
  }, [tex])
  useEffect(() => () => depthMat?.dispose(), [depthMat])

  // ── animation: billboard yaw + gentle idle ──────────────────────────────────────────────
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    const d = Math.min(dt, 0.05)
    const active = hovered || selected
    const [px, , pz] = placement.position
    if (billboardRef.current) {
      _v.set(camera.position.x, 0, camera.position.z)
      _c.set(px, 0, pz)
      billboardRef.current.rotation.y = Math.atan2(_v.x - _c.x, _v.z - _c.z)
    }
    if (innerRef.current) {
      // breathing bob + tiny sway (no squash/stretch of the artwork), small hover lift
      innerRef.current.position.y = Math.sin(t * 1.5 * speed + phase) * 0.018 + (active ? 0.05 : 0)
      innerRef.current.rotation.z = Math.sin(t * 0.75 * speed + phase * 1.3) * 0.012
      const targetS = active ? 1.035 : 1
      const s = THREE.MathUtils.damp(innerRef.current.scale.x, targetS, 9, d)
      innerRef.current.scale.setScalar(s)
    }
    if (glowMatRef.current) glowMatRef.current.opacity = THREE.MathUtils.damp(glowMatRef.current.opacity, active ? 0.5 : 0, 9, d)
    // subtle warm tint from nearby fires / lanterns / windows / tree glow (matches the snow pools)
    if (matRef.current) warmTintColor(matRef.current.color, baseTint, warmTintAt(px, pz, t))
    if (shadowRef.current) {
      const k = 1 + Math.sin(t * 1.5 * speed + phase) * 0.025 + (active ? 0.06 : 0)
      // the ellipse spins with the billboard so its wide axis always runs across the view
      shadowRef.current.rotation.z = billboardRef.current ? billboardRef.current.rotation.y : 0
      shadowRef.current.scale.set(W * 1.34 * k, W * 0.62 * k, 1)
      shadowRef.current.position.x = (active ? 0.04 : 0)
      if (coreRef.current) {
        coreRef.current.rotation.z = shadowRef.current.rotation.z
        coreRef.current.scale.set(W * 0.66 * k, W * 0.26 * k, 1)
      }
    }
  })

  const alphaHit = (uv?: THREE.Vector2 | null): boolean => {
    const g = alphaRef.current
    if (!uv) return true
    if (!g) return true
    const col = Math.min(g.w - 1, Math.max(0, Math.floor(uv.x * g.w)))
    const row = Math.min(g.h - 1, Math.max(0, Math.floor((1 - uv.y) * g.h)))
    const ok = g.data[row * g.w + col] > 72
    return ok
  }

  const clearHover = () => {
    const h = useApp.getState().hover
    if (h && h.kind === 'char' && h.id === cfg.id) useApp.getState().setHover(null)
    document.body.style.cursor = ''
  }

  const setHover = () => {
    if (useApp.getState().modal !== null) return
    setHovered(true)
    document.body.style.cursor = 'pointer'
    useApp.getState().setHover({ kind: 'char', id: cfg.id, label: cfg.name, pos: [placement.position[0], topY, placement.position[2]] })
  }

  /** Frame the whole silhouette (hats, horns, feet) from an unobstructed direction. */
  const focusCharacter = () => {
    const persp = camera as THREE.PerspectiveCamera
    const pose = characterFocusPose({
      self: rootRef.current,
      scene,
      camera: persp,
      x: placement.position[0],
      z: placement.position[2],
      height: H,
      width: W,
      viewW: size.width,
      viewH: size.height,
      referenceAz: 0,
    })
    const st = useApp.getState()
    st.flyTo(pose.pos, pose.target)
  }

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (!alphaHit(e.uv)) return // transparent pixel: let whatever is behind receive the click
    e.stopPropagation()
    if (e.delta > 6) return
    if (useApp.getState().modal !== null) return
    // ONLY the original profile picture, name and X username are passed to the panel.
    useApp.getState().selectPerson({ avatar: cfg.avatar, name: cfg.name, handle: cfg.handle })
    useApp.getState().setSelectedOrnament(null)
    focusCharacter()
  }

  const [px, , pz] = placement.position
  void index

  return (
    <group ref={rootRef} name={`char-${cfg.id}`} position={[px, 0, pz]}>
      {/* soft contact shadow on the snow (does not rotate with the billboard) */}
      <mesh ref={shadowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.028, 0]} scale={[W * 1.52, W * 0.7, 1]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={contactShadowTexture()} transparent opacity={0.5} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </mesh>
      {/* tighter contact core right under the feet */}
      <mesh ref={coreRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} scale={[W * 0.74, W * 0.3, 1]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={contactShadowTexture()} transparent opacity={0.3} depthWrite={false} toneMapped={false} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-1} />
      </mesh>
      {/* subtle ground highlight (hover = accent ring, selection = brighter) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.036, 0]} scale={[W * 1.55, W * 0.78, 1]} renderOrder={2}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial ref={glowMatRef} map={glowTex} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>

      {/* cylindrical billboard: yaws around Y to face the camera, stays upright */}
      <group ref={billboardRef}>
        <group ref={innerRef}>
          {tex ? (
            <mesh
              geometry={geometry}
              position={[0, H / 2 + 0.012, 0]}
              scale={[W, H, 1]}
              castShadow
              customDepthMaterial={depthMat}
              userData={{ occluder: true, sprite: true }}
              onPointerMove={(e) => {
                if (e.uv && alphaHit(e.uv)) setHover()
                else {
                  setHovered(false)
                  clearHover()
                }
              }}
              onPointerOut={() => {
                setHovered(false)
                clearHover()
              }}
              onClick={onClick}
            >
              <meshBasicMaterial ref={matRef} map={tex} color={asset.tint} transparent alphaTest={0.16} depthWrite toneMapped={false} side={THREE.DoubleSide} fog />
            </mesh>
          ) : null}
        </group>
      </group>
    </group>
  )
}
