import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rngFor } from '../lib/rng'
import { glowTexture, starFlareTexture, moonTexture } from '../lib/textures'
import { useApp } from '../state/store'

// ── Sky dome shader: deep indigo zenith melting into a warm dusk horizon ───────
const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const skyFrag = /* glsl */ `
  precision highp float;
  varying vec3 vDir;
  void main() {
    float h = clamp(vDir.y, -0.2, 1.0);
    vec3 zenith = vec3(0.024, 0.047, 0.16);
    vec3 upper = vec3(0.055, 0.11, 0.30);
    vec3 mid = vec3(0.14, 0.21, 0.46);
    vec3 horizon = vec3(0.42, 0.33, 0.52);
    vec3 glow = vec3(0.95, 0.55, 0.36);
    vec3 col = mix(mid, upper, smoothstep(0.12, 0.45, h));
    col = mix(col, zenith, smoothstep(0.4, 0.95, h));
    col = mix(col, horizon, smoothstep(0.16, 0.0, h));
    // warm afterglow low on the horizon, strongest behind the village (-Z)
    float az = atan(vDir.x, -vDir.z);
    float band = exp(-pow((h - 0.035) * 9.0, 2.0));
    float side = 0.55 + 0.45 * cos(az - 0.35);
    col = mix(col, glow, band * side * 0.42);
    gl_FragColor = vec4(col, 1.0);
  }
`

function SkyDome() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVert,
        fragmentShader: skyFrag,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    [],
  )
  return (
    <mesh material={mat} renderOrder={-10} scale={[1, 1, 1]} frustumCulled={false}>
      <sphereGeometry args={[320, 32, 20]} />
    </mesh>
  )
}

// ── Stars ───────────────────────────────────────────────────────────────────────
function Stars({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null)
  const matRef = useRef<THREE.ShaderMaterial>(null)
  const geo = useMemo(() => {
    const rng = rngFor('stars-v2')
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const size = new Float32Array(count)
    const phase = new Float32Array(count)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2
      const y = 0.08 + Math.pow(rng(), 0.7) * 0.92
      const r = Math.sqrt(Math.max(0, 1 - y * y)) * 290
      pos[i * 3] = Math.sin(a) * r
      pos[i * 3 + 1] = y * 290
      pos[i * 3 + 2] = Math.cos(a) * r
      // mostly warm white with a few blue-gold stars
      const t = rng()
      c.set(t < 0.72 ? '#fff6e2' : t < 0.88 ? '#bcd4ff' : '#ffe2a8')
      col[i * 3] = c.r
      col[i * 3 + 1] = c.g
      col[i * 3 + 2] = c.b
      size[i] = (0.85 + Math.pow(rng(), 2.6) * 3.0) * (y > 0.35 ? 1 : 0.75)
      phase[i] = rng() * Math.PI * 2
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    g.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1))
    return g
  }, [count])
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uScale: { value: 700 } }), [])
  useFrame(({ clock, gl, camera }) => {
    // R3F copies uniform objects onto the material, so update the live material's uniforms
    const u = matRef.current?.uniforms
    if (!u) return
    u.uTime.value = clock.elapsedTime
    const fov = (camera as THREE.PerspectiveCamera).fov ?? 40
    u.uScale.value = gl.domElement.height / (2 * Math.tan((fov * Math.PI) / 360))
    void ref
  })
  return (
    <points geometry={geo} frustumCulled={false} renderOrder={-9}>
      <shaderMaterial
        ref={matRef}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
        uniforms={uniforms}
        vertexShader={/* glsl */ `
          attribute float aSize; attribute float aPhase; attribute vec3 aColor;
          uniform float uTime; uniform float uScale;
          varying vec3 vColor; varying float vTw;
          void main() {
            float tw = 0.62 + 0.38 * sin(uTime * (0.8 + fract(aPhase) * 1.1) + aPhase * 7.0);
            vTw = tw; vColor = aColor;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = aSize * uScale * 0.0155 * (0.7 + 0.5 * tw);
          }
        `}
        fragmentShader={/* glsl */ `
          precision highp float;
          varying vec3 vColor; varying float vTw;
          void main() {
            float d = length(gl_PointCoord - vec2(0.5));
            float a = smoothstep(0.5, 0.05, d);
            gl_FragColor = vec4(vColor * (0.72 + 0.78 * vTw), a);
          }
        `}
      />
    </points>
  )
}

// ── Aurora: soft curved curtains drifting very slowly across the sky ──────────
const auroraVert = /* glsl */ `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uSeed;
  void main() {
    vUv = uv;
    vec3 p = position;
    // slow vertical breathing so the whole curtain undulates gently
    p.y += sin(uTime * 0.045 + uv.x * 4.2 + uSeed) * 1.6 + sin(uTime * 0.03 + uv.x * 7.1 + uSeed * 1.7) * 0.7;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`
const auroraFrag = /* glsl */ `
  precision highp float;
  uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB; uniform float uOpacity; uniform float uSeed;
  varying vec2 vUv;
  void main() {
    float x = vUv.x;
    float y = vUv.y;
    // slow curling flow across the curtain
    float flow = uTime * 0.055;
    float bend = sin(x * 5.2 - flow + uSeed) * 0.5 + sin(x * 2.7 + flow * 0.6 + uSeed * 2.1) * 0.5;
    float yy = y + bend * 0.07 * (0.4 + y);
    // soft vertical body: bright through the lower and middle curtain, gently fading at the top
    float body = smoothstep(0.0, 0.14, yy) * smoothstep(1.08, 0.5, yy);
    // gentle curtain rays that drift sideways very slowly
    float rayPhase = x * 30.0 + sin(x * 7.0 + flow * 0.7 + uSeed) * 2.6 + flow * 2.0;
    float rays = 0.68 + 0.32 * sin(rayPhase) * sin(rayPhase * 0.37 + uSeed);
    rays = clamp(rays, 0.0, 1.0);
    // feather both ends, plus a slow travelling brightness wave
    float ends = smoothstep(0.0, 0.15, x) * smoothstep(1.0, 0.85, x);
    float wave = 0.78 + 0.22 * sin(x * 6.0 - flow * 1.2 + uSeed * 3.0);
    vec3 col = mix(uColorA, uColorB, smoothstep(0.06, 0.88, yy + 0.08 * sin(x * 9.0 + uSeed)));
    float a = body * rays * ends * wave * uOpacity;
    gl_FragColor = vec4(col, a);
  }
`

/** Curved ribbon geometry: a wavy band wrapped in an arc around the viewer. */
function buildAuroraGeometry(width: number, height: number, radius: number, arc: number, waveAmp: number, seed: number) {
  const N = 56
  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  for (let i = 0; i <= N; i++) {
    const u = i / N
    const a = (u - 0.5) * arc
    const x = Math.sin(a) * radius
    const z = (1 - Math.cos(a)) * radius
    // wavy centreline: a slow primary swell plus two gentler harmonics give soft rolling S-curves
    const swell = 0.5 + 0.5 * Math.sin(u * Math.PI * 1.7 + seed)
    const yc =
      waveAmp * Math.sin(u * Math.PI * 1.7 + seed) +
      waveAmp * 0.5 * Math.sin(u * Math.PI * 3.4 + seed * 1.9) +
      waveAmp * 0.22 * Math.sin(u * Math.PI * 6.1 + seed * 0.7)
    // the curtain is taller on the crests and thins out in the dips, like real northern lights
    const h = height * (0.32 + 0.68 * swell) * (0.86 + 0.14 * Math.sin(u * 13.0 + seed * 2.3))
    pos.push(x, yc, z, x, yc + h, z)
    uv.push(u * (width / 120), 0, u * (width / 120), 1)
    if (i < N) {
      const k = i * 2
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  return g
}

function Aurora({
  x, y, z, radius, arc, width, height, waveAmp, colorA, colorB, opacity, seed,
}: {
  x: number
  y: number
  z: number
  radius: number
  arc: number
  width: number
  height: number
  waveAmp: number
  colorA: string
  colorB: string
  opacity: number
  seed: number
}) {
  const matRef = useRef<THREE.ShaderMaterial>(null)
  const geo = useMemo(() => buildAuroraGeometry(width, height, radius, arc, waveAmp, seed), [width, height, radius, arc, waveAmp, seed])
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSeed: { value: seed },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uOpacity: { value: opacity },
    }),
    [colorA, colorB, opacity, seed],
  )
  useFrame(({ clock }) => {
    const u = matRef.current?.uniforms
    if (u) u.uTime.value = clock.elapsedTime
  })
  return (
    <mesh geometry={geo} position={[x, y, z]} renderOrder={-8} frustumCulled={false}>
      <shaderMaterial ref={matRef} vertexShader={auroraVert} fragmentShader={auroraFrag} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} fog={false} />
    </mesh>
  )
}

// ── A few bright four-point glints for the most prominent stars ────────────────
function StarGlints({ count }: { count: number }) {
  const flare = useMemo(() => starFlareTexture('#e8f0ff'), [])
  const warmFlare = useMemo(() => starFlareTexture('#ffe6bd'), [])
  const refs = useRef<Array<THREE.Sprite | null>>([])
  const items = useMemo(() => {
    const rng = rngFor('star-glints-v1')
    const out: Array<{ pos: [number, number, number]; scale: number; phase: number; rate: number; warm: boolean }> = []
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.35
      const y = 0.24 + rng() * 0.6
      const r = Math.sqrt(Math.max(0, 1 - y * y)) * 286
      out.push({ pos: [Math.sin(a) * r, y * 286, Math.cos(a) * r], scale: 9 + rng() * 9, phase: rng() * Math.PI * 2, rate: 0.7 + rng() * 1.1, warm: rng() < 0.3 })
    }
    return out
  }, [count])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    items.forEach((it, i) => {
      const sp = refs.current[i]
      if (!sp) return
      const k = 0.72 + 0.28 * Math.sin(t * it.rate + it.phase)
      ;(sp.material as THREE.SpriteMaterial).opacity = 0.55 + 0.45 * k
      const s = it.scale * (0.9 + 0.12 * k)
      sp.scale.set(s, s, 1)
    })
  })
  return (
    <group>
      {items.map((it, i) => (
        <sprite key={i} ref={(el) => { refs.current[i] = el }} position={it.pos} scale={[it.scale, it.scale, 1]} renderOrder={-7}>
          <spriteMaterial map={it.warm ? warmFlare : flare} transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
        </sprite>
      ))}
    </group>
  )
}

// ── Moon: smaller, softly textured surface, gentle natural halo ────────────────
function Moon() {
  const glowRef = useRef<THREE.Sprite>(null)
  const innerRef = useRef<THREE.Sprite>(null)
  const surface = useMemo(() => moonTexture(), [])
  // wide, very soft halo: no hard ring, cool blue outer falloff
  const halo = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 256
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 128)
    g.addColorStop(0, 'rgba(255,247,226,0.5)')
    g.addColorStop(0.18, 'rgba(255,238,200,0.3)')
    g.addColorStop(0.42, 'rgba(226,226,232,0.14)')
    g.addColorStop(0.7, 'rgba(168,190,255,0.05)')
    g.addColorStop(1, 'rgba(130,160,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 256)
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [])
  const inner = useMemo(() => glowTexture('#fff2d0', '#fffdf4', 'moon-inner-halo-v2'), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (glowRef.current) {
      const s = 50 + Math.sin(t * 0.45) * 1.4
      glowRef.current.scale.set(s, s, 1)
    }
    if (innerRef.current) {
      const s = 21 + Math.sin(t * 0.6 + 1.1) * 0.7
      innerRef.current.scale.set(s, s, 1)
    }
  })
  return (
    <group position={[-46, 72, -210]}>
      <sprite ref={glowRef} scale={[50, 50, 1]} renderOrder={-6}>
        <spriteMaterial map={halo} transparent opacity={0.62} depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
      </sprite>
      <sprite ref={innerRef} scale={[21, 21, 1]} position={[0, 0, 1]} renderOrder={-5}>
        <spriteMaterial map={inner} transparent opacity={0.26} depthWrite={false} depthTest={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
      </sprite>
      <mesh>
        <sphereGeometry args={[8.2, 32, 20]} />
        <meshBasicMaterial map={surface} color="#fff7e6" toneMapped={false} fog={false} />
      </mesh>
    </group>
  )
}

/** Distant warm glow dots of a tiny village far behind the trees. */
function DistantVillage() {
  const glow = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(255,225,160,1)')
    g.addColorStop(0.35, 'rgba(255,180,90,0.55)')
    g.addColorStop(1, 'rgba(255,150,60,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  }, [])
  const dots = useMemo(() => {
    const rng = rngFor('distant-village')
    const arr: Array<{ pos: [number, number, number]; z: number }> = []
    for (let i = 0; i < 26; i++) {
      const side = i % 2 === 0 ? -1 : 1
      const x = side * (26 + rng() * 42)
      const z = -30 - rng() * 26
      const y = 1.2 + rng() * 2.8
      arr.push({ pos: [x, y, z], z })
    }
    return arr
  }, [])
  return (
    <group>
      {dots.map((d, i) => (
        <sprite key={i} position={d.pos} scale={[3.4, 3.4, 1]}>
          <spriteMaterial map={glow} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </sprite>
      ))}
    </group>
  )
}

export function Sky() {
  const quality = useApp((s) => s.quality)
  return (
    <group>
      <SkyDome />
      <Stars count={quality === 'high' ? 2600 : 1100} />
      <StarGlints count={quality === 'high' ? 16 : 9} />
      {/* three layered curtains: turquoise → blue → violet, each a curved wavy ribbon drifting slowly */}
      <Aurora x={30} y={58} z={-176} radius={172} arc={1.0} width={230} height={28} waveAmp={8.0} colorA="#3fe3c4" colorB="#4a9dff" opacity={0.5} seed={1.2} />
      <Aurora x={44} y={66} z={-170} radius={168} arc={0.9} width={210} height={26} waveAmp={7.0} colorA="#4a8dff" colorB="#8a6cff" opacity={0.44} seed={3.7} />
      <Aurora x={56} y={48} z={-164} radius={164} arc={1.0} width={180} height={22} waveAmp={6.0} colorA="#58c8ff" colorB="#a67cff" opacity={0.36} seed={5.1} />
      <Moon />
      <DistantVillage />
    </group>
  )
}
