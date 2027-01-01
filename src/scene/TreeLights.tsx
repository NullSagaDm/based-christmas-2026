import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { envelopeRadiusAt, TREE } from '../lib/tree'
import { rngFor } from '../lib/rng'
import { useApp } from '../state/store'

const bulbVert = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uScale;
  uniform float uSizeMul;
  varying vec3 vColor;
  varying float vTw;
  void main() {
    float tw = 0.62 + 0.38 * sin(uTime * 1.9 + aPhase);
    vTw = tw;
    vColor = aColor;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = max(1.0, aSize * uSizeMul * (0.78 + 0.35 * tw) * uScale / max(0.1, -mv.z));
  }
`
const bulbFrag = /* glsl */ `
  precision highp float;
  uniform float uHalo;
  varying vec3 vColor;
  varying float vTw;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (uHalo > 0.5) {
      float a = pow(smoothstep(0.5, 0.0, d), 3.0);
      gl_FragColor = vec4(vColor, a * (0.1 + 0.26 * vTw));
    } else {
      float a = smoothstep(0.5, 0.2, d);
      float core = smoothstep(0.24, 0.0, d);
      gl_FragColor = vec4(vColor * (0.8 + 0.7 * vTw) + vec3(core * 0.55), a);
    }
  }
`

// Warm, festive palette — mostly golden bulbs with a few jewel accents.
const PALETTE: Array<{ c: string; w: number }> = [
  { c: '#ffcf6e', w: 0.5 }, // warm gold
  { c: '#ffb04a', w: 0.16 }, // amber
  { c: '#fff0c2', w: 0.1 }, // warm white
  { c: '#ff6a5c', w: 0.09 }, // festive red
  { c: '#6db3ff', w: 0.07 }, // Base blue
  { c: '#6fe0a0', w: 0.04 }, // emerald
  { c: '#ff9ad2', w: 0.04 }, // pink
]

function pickColor(rng: () => number): string {
  const r = rng()
  let acc = 0
  for (const p of PALETTE) {
    acc += p.w
    if (r <= acc) return p.c
  }
  return PALETTE[0].c
}

function buildBulbs(count: number, seed: string): THREE.BufferGeometry {
  const rng = rngFor(seed)
  const strands = 4
  const perStrand = Math.max(12, Math.round(count / strands))
  const total = strands * perStrand
  const pos = new Float32Array(total * 3)
  const col = new Float32Array(total * 3)
  const size = new Float32Array(total)
  const phase = new Float32Array(total)
  const yMin = 2.05
  const yMax = TREE.starY - 1.55
  const turns = 5.6
  let k = 0
  for (let s = 0; s < strands; s++) {
    for (let i = 0; i < perStrand; i++) {
      const t = i / (perStrand - 1)
      const y = yMin + t * (yMax - yMin) + (rng() - 0.5) * 0.16
      const angle = t * turns * Math.PI * 2 + (s * Math.PI * 2) / strands + 0.4 + (rng() - 0.5) * 0.05
      const r = envelopeRadiusAt(y) + 0.16 + rng() * 0.08
      pos[k * 3] = Math.sin(angle) * r
      pos[k * 3 + 1] = y
      pos[k * 3 + 2] = Math.cos(angle) * r
      const c = new THREE.Color(pickColor(rng))
      col[k * 3] = c.r
      col[k * 3 + 1] = c.g
      col[k * 3 + 2] = c.b
      size[k] = 0.26 + rng() * 0.12
      phase[k] = rng() * Math.PI * 2
      k++
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
  g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
  return g
}

/**
 * Generic twinkling fairy-light points (one core pass + one soft halo pass).
 * Shared by the tree light strands (`TreeLights`) and the cottage string lights.
 */
export function FairyBulbs({ geometry, sizeMul = 1, haloMul = 2.6 }: { geometry: THREE.BufferGeometry; sizeMul?: number; haloMul?: number }) {
  const quality = useApp((s) => s.quality)
  const { gl, camera } = useThree()
  const coreRef = useRef<THREE.ShaderMaterial>(null)
  const haloRef = useRef<THREE.ShaderMaterial>(null)
  const uniforms = useMemo(
    () => ({
      core: { uTime: { value: 0 }, uScale: { value: 1000 }, uSizeMul: { value: 0.62 }, uHalo: { value: 0 } },
      halo: { uTime: { value: 0 }, uScale: { value: 1000 }, uSizeMul: { value: haloMul }, uHalo: { value: 1 } },
    }),
    [haloMul],
  )
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 40
    const scale = gl.domElement.height / (2 * Math.tan((fov * Math.PI) / 360))
    // R3F shallow-copies uniform objects, so drive the live materials' uniforms
    const cu = coreRef.current?.uniforms ?? uniforms.core
    const hu = haloRef.current?.uniforms ?? uniforms.halo
    for (const u of [cu, hu]) {
      u.uTime.value = t
      u.uScale.value = scale
    }
    cu.uSizeMul.value = 0.62 * sizeMul * (quality === 'high' ? 1 : 1.25)
    hu.uSizeMul.value = haloMul * sizeMul * (quality === 'high' ? 1 : 1.3)
  })
  return (
    <group>
      <points geometry={geometry} frustumCulled={false}>
        <shaderMaterial ref={coreRef} vertexShader={bulbVert} fragmentShader={bulbFrag} uniforms={uniforms.core} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
      <points geometry={geometry} frustumCulled={false} renderOrder={2}>
        <shaderMaterial ref={haloRef} vertexShader={bulbVert} fragmentShader={bulbFrag} uniforms={uniforms.halo} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </points>
    </group>
  )
}

/**
 * Glowing fairy-light bulbs wrapped around a tree. Drawn as GPU points
 * (one core pass + one soft halo pass). Positions come from `tierPoint`-based
 * envelope math at tree scale 1; the parent group scales for community trees.
 */
export function TreeLights({ count, seed, sizeMul = 1 }: { count: number; seed: string; sizeMul?: number }) {
  const quality = useApp((s) => s.quality)
  const geometry = useMemo(() => buildBulbs(quality === 'high' ? count : Math.round(count * 0.55), seed), [count, seed, quality])
  return <FairyBulbs geometry={geometry} sizeMul={sizeMul} />
}
