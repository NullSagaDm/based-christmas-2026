import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { rngFor } from '../lib/rng'
import { softDotTexture, snowflakeTexture } from '../lib/textures'
import { useApp } from '../state/store'

// Mix: ~70 % small fine flakes, ~25 % medium six-armed flakes, ~5 % large soft ones.
// Every particle has its own size, fall speed and sway so the snow drifts unevenly.
// The shader fades particles that fall behind the top bar / bottom dock, so snow
// never draws over the interface, and fades anything passing right by the camera.

interface CloudSpec {
  seed: string
  count: number
  size: [number, number]
  speed: [number, number]
  sway: number
  opacity: number
  flake: boolean
  area: [number, number, number]
  center: [number, number, number]
}

const gSlant = (v: number, a: number, b: number) => a + v * (b - a)

// Shared, throttled measurement of the UI bands (top bar and bottom dock) in CSS pixels.
const BANDS = { top: 72, bottom: 84, at: -1 }
function measureBands() {
  const now = typeof performance !== 'undefined' ? performance.now() : 0
  if (BANDS.at >= 0 && now - BANDS.at < 400) return BANDS
  BANDS.at = now
  if (typeof document === 'undefined') return BANDS
  const vh = window.innerHeight
  const topEl = document.querySelector('.topbar') as HTMLElement | null
  const dockEl = document.querySelector('.dock') as HTMLElement | null
  const top = topEl ? topEl.getBoundingClientRect().bottom : 72
  const bottom = dockEl ? vh - dockEl.getBoundingClientRect().top : 84
  BANDS.top = Math.max(0, Math.min(vh, top))
  BANDS.bottom = Math.max(0, Math.min(vh, bottom))
  return BANDS
}

const snowVert = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aOpacity;
  uniform float uScale;
  uniform vec2 uViewport;
  uniform float uTopBand;
  uniform float uBottomBand;
  uniform float uFeather;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vec4 clip = projectionMatrix * mv;
    gl_Position = clip;
    float dist = max(0.1, -mv.z);
    gl_PointSize = aSize * uScale / dist;
    vec2 ndc = clip.xy / clip.w;
    float sy = (ndc.y * 0.5 + 0.5) * uViewport.y;
    // fade out inside the interface bands (pixels from the bottom of the drawing buffer)
    float topCut = uViewport.y - uTopBand;
    float fadeTop = smoothstep(topCut, topCut - uFeather, sy);
    float fadeBottom = smoothstep(uBottomBand, uBottomBand + uFeather, sy);
    // fade particles that drift right in front of the lens
    float nearFade = smoothstep(2.4, 6.2, dist);
    vAlpha = aOpacity * fadeTop * fadeBottom * nearFade;
  }
`
const snowFrag = /* glsl */ `
  precision highp float;
  uniform sampler2D uMap;
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    vec4 t = texture2D(uMap, gl_PointCoord);
    float a = t.a * vAlpha;
    if (a < 0.012) discard;
    gl_FragColor = vec4(uColor * t.rgb, a);
  }
`

function SnowCloud({ spec }: { spec: CloudSpec }) {
  const { count, size, speed, sway, opacity, flake, area, center } = spec
  const matRef = useRef<THREE.ShaderMaterial>(null)
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const dotTex = useMemo(() => softDotTexture(), [])
  const flakeTex = useMemo(() => snowflakeTexture(), [])
  const state = useMemo(() => {
    const rng = rngFor(`snow-${spec.seed}-${count}`)
    const pos = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const phases = new Float32Array(count)
    const opacities = new Float32Array(count)
    const speeds = new Float32Array(count)
    const swayAmp = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos[i * 3] = center[0] + (rng() - 0.5) * area[0]
      pos[i * 3 + 1] = center[1] + (rng() - 0.5) * area[1]
      pos[i * 3 + 2] = center[2] + (rng() - 0.5) * area[2]
      sizes[i] = gSlant(rng(), size[0], size[1])
      // varied fall speeds: the base range widened by a per-flake factor
      speeds[i] = gSlant(rng(), speed[0], speed[1]) * (0.72 + rng() * 0.62)
      phases[i] = rng() * Math.PI * 2
      swayAmp[i] = sway * (0.55 + rng() * 0.95)
      opacities[i] = Math.min(1, opacity * (0.82 + rng() * 0.3))
    }
    return { pos, sizes, phases, opacities, speeds, swayAmp }
  }, [count, spec.seed, size, speed, sway, opacity, area, center])
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(state.pos, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(state.sizes, 1))
    g.setAttribute('aPhase', new THREE.BufferAttribute(state.phases, 1))
    g.setAttribute('aOpacity', new THREE.BufferAttribute(state.opacities, 1))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(center[0], center[1], center[2]), Math.max(...area))
    return g
  }, [state, center, area])
  const uniforms = useMemo(
    () => ({
      uMap: { value: flake ? flakeTex : dotTex },
      uColor: { value: new THREE.Color('#f7faff') },
      uScale: { value: 700 },
      uViewport: { value: new THREE.Vector2(1280, 720) },
      uTopBand: { value: 72 },
      uBottomBand: { value: 84 },
      uFeather: { value: 28 },
    }),
    [flake, flakeTex, dotTex],
  )
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = performance.now() * 0.001
    const { pos, speeds, phases, swayAmp } = state
    const wind = Math.sin(t * 0.21) * 0.42 + Math.sin(t * 0.57 + 1.3) * 0.2
    const yMin = center[1] - area[1] / 2
    const yMax = center[1] + area[1] / 2
    for (let i = 0; i < count; i++) {
      const i3 = i * 3
      pos[i3 + 1] -= speeds[i] * dt
      pos[i3] += (wind * 0.5 + Math.sin(t * 0.55 + phases[i] * 3.1) * swayAmp[i] + Math.sin(t * 1.3 + phases[i]) * swayAmp[i] * 0.35) * dt
      pos[i3 + 2] += Math.cos(t * 0.37 + phases[i] * 2.3) * swayAmp[i] * 0.4 * dt
      if (pos[i3 + 1] < yMin) {
        pos[i3 + 1] = yMax
        pos[i3] = center[0] + ((Math.sin(i * 12.9898 + t) * 43758.5453) % 1) * area[0]
      }
      if (pos[i3] < center[0] - area[0] / 2) pos[i3] += area[0]
      if (pos[i3] > center[0] + area[0] / 2) pos[i3] -= area[0]
    }
    geo.attributes.position.needsUpdate = true

    // screen-space sizing + interface bands (R3F shallow-copies uniform objects, so mutate the live material)
    const live = matRef.current?.uniforms
    if (!live) return
    const h = gl.domElement.height
    const w = gl.domElement.width
    const dpr = h / Math.max(1, window.innerHeight)
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 40
    live.uScale.value = h / (2 * Math.tan((fov * Math.PI) / 360))
    live.uViewport.value.set(w, h)
    const bands = measureBands()
    live.uTopBand.value = (bands.top + 3) * dpr
    live.uBottomBand.value = (bands.bottom + 3) * dpr
    live.uFeather.value = 26 * dpr
  })
  return (
    <points geometry={geo} frustumCulled={false} renderOrder={8}>
      <shaderMaterial ref={matRef} vertexShader={snowVert} fragmentShader={snowFrag} uniforms={uniforms} transparent depthWrite={false} toneMapped={false} />
    </points>
  )
}

export function Snowfall() {
  const quality = useApp((s) => s.quality)
  const hi = quality === 'high'
  const specs = useMemo<CloudSpec[]>(() => {
    const small = hi ? 1400 : 560 // 70 %
    const medium = hi ? 500 : 200 // 25 %
    const large = hi ? 72 : 28 // 5 %
    return [
      // fine powdery dots: slow, barely noticeable, fill the air
      { seed: 'dot', count: small, size: [0.045, 0.085], speed: [0.22, 0.62], sway: 0.5, opacity: 0.9, flake: false, area: [78, 28, 66], center: [0, 12, 2] },
      // medium six-armed flakes, a little faster
      { seed: 'flake', count: medium, size: [0.11, 0.18], speed: [0.38, 0.95], sway: 0.62, opacity: 0.85, flake: true, area: [76, 26, 62], center: [0, 12, 3] },
      // only a few large, soft and very translucent so decorations stay clear
      { seed: 'soft', count: large, size: [0.24, 0.34], speed: [0.42, 1.0], sway: 0.5, opacity: 0.22, flake: false, area: [60, 22, 46], center: [0, 11, -2] },
    ]
  }, [hi])
  return (
    <group>
      {specs.map((sp) => (
        <SnowCloud key={sp.seed} spec={sp} />
      ))}
    </group>
  )
}
