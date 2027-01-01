import { useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { G, MeshBuilder } from '../lib/geo'
import { snowSurfaceY } from '../lib/terrain'
import { BASE_FLAG } from '../lib/villageLayout'

// ── The Base flag (redesigned after owner review) ────────────────────────────────
// A white cloth with the verified Base logo in the centre — the blue rounded square is
// cropped straight from /assets/base-logo.jpg (the owner's original, never redrawn or
// recoloured) — framed by a thin gold border. It flies from a gold pole whose base is
// buried in snow, at the right edge of the clearing where it never covers the main
// trees or the characters. The cloth is a subdivided sheet displaced by slow travelling
// waves (hoist edge pinned to the pole) with soft fold shading.

const FLAG_S = 2.2 // square flag side (world units) — 24 % smaller than the old 2.9
const POLE_H = 8.8
const POLE_BASE_Y = 0.86
/** Blue rounded square inside the 400×400 logo JPEG (measured: x/y 80..319). */
const LOGO_CROP = { x: 80, y: 80, s: 240 }
/** Corner radius measured on the logo mark (14 px of the 240 px square ≈ 5.8 %). */
const CORNER_RATIO = 14 / 240

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function paintFlag(logo: HTMLImageElement): HTMLCanvasElement {
  const S = 512
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  // white cloth with a very subtle woven texture
  const base = ctx.createLinearGradient(0, 0, 0, S)
  base.addColorStop(0, '#fbfaf7')
  base.addColorStop(0.55, '#f6f4ee')
  base.addColorStop(1, '#efede5')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, S, S)
  for (let i = 0; i < S; i += 6) {
    ctx.fillStyle = i % 12 === 0 ? 'rgba(60, 70, 100, 0.028)' : 'rgba(255, 255, 255, 0.05)'
    ctx.fillRect(0, i, S, 1)
    ctx.fillRect(i, 0, 1, S)
  }
  // thin gold border following the cloth's rounded-square shape
  const r0 = S * CORNER_RATIO
  ctx.strokeStyle = '#c48e26'
  ctx.lineWidth = 11
  roundedRectPath(ctx, 15, 15, S - 30, S - 30, r0 - 15)
  ctx.stroke()
  ctx.strokeStyle = '#f1c965'
  ctx.lineWidth = 3
  roundedRectPath(ctx, 28, 28, S - 56, S - 56, Math.max(4, r0 - 28))
  ctx.stroke()
  // the EXACT verified Base logo centred on the cloth — cropped 1:1 from the original
  // image, drawn unmodified in its original colours
  const LS = 280
  ctx.drawImage(logo, LOGO_CROP.x, LOGO_CROP.y, LOGO_CROP.s, LOGO_CROP.s, (S - LS) / 2, (S - LS) / 2, LS, LS)
  return c
}

const flagVert = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  varying vec2 vUv;
  varying float vShade;
  void main() {
    vUv = uv;
    vec3 p = position;
    float t = clamp(p.x / uSize, 0.0, 1.0);
    float k = pow(t, 1.12);                                  // 0 at the hoist (on the pole) → 1 at the fly edge
    float gust = 0.9 + 0.1 * sin(uTime * 0.38 + 0.6);        // slow breathing of the breeze
    float ph1 = p.x * 2.2 - uTime * 1.5 + p.y * 0.5 + 0.3;   // main billow drifting to the fly edge
    float ph2 = p.x * 4.2 - uTime * 2.3 + p.y * 1.1 + 1.1;   // ripple
    float ph3 = p.x * 7.2 - uTime * 3.1 - p.y * 0.6 + 0.5;   // small flutter near the fly edge
    float w = 0.3 * sin(ph1) + 0.085 * sin(ph2) + 0.025 * sin(ph3);
    p.z += w * k * gust;
    p.y += (0.06 * sin(ph1 + 1.3) + 0.025 * sin(ph2 + 0.4)) * k;   // gentle top and bottom edge waves
    p.x -= 0.12 * k * k * (0.5 + 0.5 * sin(ph1 + 0.6));            // the cloth foreshortens as it bends
    // soft fold shading from the slope of the travelling wave + the bright crest of the billow
    float dzdx = (0.3 * 2.2 * cos(ph1) + 0.085 * 4.2 * cos(ph2) + 0.025 * 7.2 * cos(ph3)) * k * gust
               + w * gust * 1.12 * pow(max(t, 0.02), 0.12) / uSize;
    float crest = pow(max(0.0, cos(ph1 + 1.25)), 6.0) * k;
    vShade = 0.96 + 0.2 * cos(ph1 + 0.5) * mix(0.3, 1.0, k) + 0.06 * cos(ph2) - dzdx * 0.42 + 0.07 * crest;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`
const flagFrag = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uSize;
  uniform float uRadius;
  varying vec2 vUv;
  varying float vShade;
  void main() {
    // rounded-square cloth — the same corner radius as the Base logo mark
    vec2 q = abs(vUv - 0.5) * uSize - (uSize * 0.5 - uRadius);
    float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uRadius;
    float aa = fwidth(sd) * 0.9 + 1e-4;
    if (sd > aa) discard;
    float edge = 1.0 - smoothstep(-aa, aa, sd);
    vec3 c = texture2D(uMap, vUv).rgb;
    gl_FragColor = vec4(c * clamp(vShade, 0.55, 1.18), edge);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function useFlagPole() {
  return useMemo(() => {
    const mb = new MeshBuilder()
    const gold = '#e2b24a', goldDark = '#b98a2a', goldLight = '#f3d27a', snow = '#f1f6ff'
    // gold pedestal with a snow mound drifted around it and a snow cap on top
    mb.add(G.cyl(0.46, 0.6, 0.42, 14), gold, { pos: [0, 0.21, 0] })
    mb.add(G.torus(0.47, 0.045, 8, 24), goldLight, { pos: [0, 0.42, 0] })
    mb.add(G.cyl(0.26, 0.36, 0.4, 12), gold, { pos: [0, 0.62, 0] })
    mb.add(G.sphere(0.95, 18, 10), snow, { pos: [0, 0.02, 0], scale: [1, 0.42, 1] })
    mb.add(G.sphere(0.3, 14, 8), snow, { pos: [0.5, 0.06, 0.28], scale: [1.2, 0.5, 0.9] })
    mb.add(G.sphere(0.42, 14, 8), snow, { pos: [0, 0.8, 0], scale: [1, 0.36, 1] })
    // gold pole
    mb.add(G.cyl(0.06, 0.09, POLE_H, 10), gold, { pos: [0, POLE_BASE_Y + POLE_H / 2, 0] })
    mb.add(G.cyl(0.105, 0.105, 0.12, 10), goldDark, { pos: [0, POLE_BASE_Y + POLE_H - 0.5, 0] })
    mb.add(G.cyl(0.105, 0.105, 0.12, 10), goldDark, { pos: [0, POLE_BASE_Y + 0.35, 0] })
    // finial: gold ball with a small gold cap
    const top = POLE_BASE_Y + POLE_H
    mb.add(G.sphere(0.19, 14, 10), gold, { pos: [0, top + 0.14, 0] })
    mb.add(G.cone(0.09, 0.26, 10), goldLight, { pos: [0, top + 0.42, 0] })
    return mb.build()
  }, [])
}

export function BaseFlag() {
  const logo = useLoader(THREE.TextureLoader, '/assets/base-logo.jpg')
  const poleGeo = useFlagPole()
  const meshRef = useRef<THREE.Mesh>(null)
  const matRef = useRef<THREE.ShaderMaterial>(null)
  const canvas = useMemo(() => {
    const img = logo.image as HTMLImageElement | undefined
    if (!img) return null
    const tex = new THREE.CanvasTexture(paintFlag(img))
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    tex.needsUpdate = true
    return tex
  }, [logo])
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(FLAG_S, FLAG_S, 30, 30)
    g.translate(FLAG_S / 2, 0, 0) // hoist edge at x = 0 (on the pole), cloth flies along +X
    return g
  }, [])
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSize: { value: FLAG_S },
      uRadius: { value: FLAG_S * CORNER_RATIO },
      uMap: { value: canvas },
    }),
    [canvas],
  )
  useFrame(({ clock }) => {
    // R3F shallow-copies uniform objects, so drive the live material's uniforms
    const u = matRef.current?.uniforms
    if (u) u.uTime.value = clock.elapsedTime
  })
  const topY = POLE_BASE_Y + POLE_H - 0.35
  const gy = snowSurfaceY(BASE_FLAG.pos[0], BASE_FLAG.pos[2])
  return (
    <group name="base-flag" position={[BASE_FLAG.pos[0], gy, BASE_FLAG.pos[2]]} rotation={[0, BASE_FLAG.yaw, 0]}>
      <mesh geometry={poleGeo} castShadow>
        <meshStandardMaterial vertexColors roughness={0.42} metalness={0.35} envMapIntensity={0.9} />
      </mesh>
      {canvas && (
        <mesh ref={meshRef} geometry={geo} position={[0.06, topY - FLAG_S / 2 - 0.05, 0]} castShadow>
          <shaderMaterial ref={matRef} vertexShader={flagVert} fragmentShader={flagFrag} uniforms={uniforms} side={THREE.DoubleSide} transparent depthWrite />
        </mesh>
      )}
    </group>
  )
}
