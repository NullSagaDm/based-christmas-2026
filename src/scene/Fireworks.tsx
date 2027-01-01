import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import * as THREE from 'three'
import { G, MeshBuilder } from '../lib/geo'
import { rngFor } from '../lib/rng'
import { glowTexture, plaqueTexture } from '../lib/textures'
import { FIREWORK_PACK } from '../lib/villageLayout'
import { snowSurfaceY } from '../lib/terrain'
import { useApp } from '../state/store'

/**
 * Interactive firework pack.
 *  • A festive crate of rockets sits on the plaza; hover shows a label, click lights the sky.
 *  • Each click launches a salvo of eight rockets from the crate to the far ridge above the mountains.
 *  • The rockets burst one after another and their sparks fly together into ONE shared blue rounded
 *    square — the Base logo mark (same corner ratio 14/240 as the Base flag crop). Every rocket owns a
 *    slice of the outline and the fill, so the single square assembles piece by piece, then holds,
 *    twinkles and fades as a whole. Extra sparks from each burst scatter and die out on their own.
 *  • All sparks live in one Points buffer with a fully analytic simulation (no per-particle state),
 *    so the show costs a single draw call and goes idle (draw range 0) when nothing is burning.
 */

// Base logo geometry: the blue square inside public/assets/base-logo.jpg (240 px side, ~14 px corner radius)
const LOGO_CORNER_RATIO = 14 / 240

// ── particle capacities ─────────────────────────────────────────────────────────
const ROCKETS_PER_SALVO = 8
const N_EDGE = 360 // sparks tracing the rounded-square outline (45 per rocket)
const N_FILL = 144 // sparks filling the square (18 per rocket)
const EDGE_PER_ROCKET = N_EDGE / ROCKETS_PER_SALVO
const FILL_PER_ROCKET = N_FILL / ROCKETS_PER_SALVO
const LOGO_PER_ROCKET = EDGE_PER_ROCKET + FILL_PER_ROCKET // 63
const N_SPARK = 64 // free burst sparks per rocket (scatter and fade, not part of the square)
const N_FLASH = 4 // soft bloom at the moment of each burst
const TRAIL = 30 // trail samples per rocket
const TRAIL_DU = 0.006 // spacing of trail samples in rocket progress (0..1)
const MAX_SALVOS = 4
const MAX_BURSTS = MAX_SALVOS * ROCKETS_PER_SALVO
const PER_ROCKET = LOGO_PER_ROCKET + N_SPARK + N_FLASH
const MAX_POINTS = MAX_BURSTS * PER_ROCKET + MAX_BURSTS * TRAIL

// ── timing (seconds) ────────────────────────────────────────────────────────────
const T_BURST = 0.5 // radial expansion of a burst
const T_CONVERGE = 0.56 // sparks fly back together into their place on the square
const SPARK_LIFE = 1.05 // free burst sparks fade out
const HOLD_AFTER_FORMED = 3.1 // once the last slice has landed, the square holds this long
const T_FADE = 1.0 // then the whole square fades out together

// The one shared square, far behind the village in the open sky gap between the main tree and the
// right-hand range (clear of the mountain ridge in the default view and of the top-bar UI)
const LOGO = { x: 17, y: 41, z: -123, s: 23 }

interface BurstPlan {
  nLogo: number // first nLogo entries are the rocket's slice of the square
  nSpark: number // the rest are free burst sparks
  tx: Float32Array
  ty: Float32Array
  bx: Float32Array
  by: Float32Array
  bz: Float32Array
  sz: Float32Array
  al: Float32Array
  ph: Float32Array
}

interface RocketPlan {
  delay: number
  dur: number
  lift: number
  from: [number, number, number]
  to: [number, number, number] // burst point (slightly jittered around the shared square)
  data: BurstPlan
}

interface Salvo {
  t0: number
  holdEnd: number // time since launch when the finished square starts to fade
  end: number // time since launch when everything is gone
  rot: number
  logo: [number, number, number]
  logoSize: number
  rockets: RocketPlan[]
}

const smooth01 = (x: number) => {
  const t = Math.max(0, Math.min(1, x))
  return t * t * (3 - 2 * t)
}

function randomUnit(rng: () => number): [number, number, number] {
  const u = rng() * 2 - 1
  const th = rng() * Math.PI * 2
  const s = Math.sqrt(1 - u * u)
  return [s * Math.cos(th), s * Math.sin(th), u]
}

/** Point on a rounded square (half-side `a`, corner radius `rc`) at arc length `s` along its perimeter. */
function roundedSquarePoint(s: number, a: number, rc: number): [number, number] {
  const c = a - rc
  const L = 2 * c
  const A = (Math.PI * rc) / 2
  const steps: Array<[number, (u: number) => [number, number]]> = [
    [L, (u) => [-c + 2 * c * u, a]],
    [A, (u) => { const th = Math.PI / 2 - u * Math.PI / 2; return [c + Math.cos(th) * rc, c + Math.sin(th) * rc] }],
    [L, (u) => [a, c - 2 * c * u]],
    [A, (u) => { const th = -u * Math.PI / 2; return [c + Math.cos(th) * rc, -c + Math.sin(th) * rc] }],
    [L, (u) => [c - 2 * c * u, -a]],
    [A, (u) => { const th = -Math.PI / 2 - u * Math.PI / 2; return [-c + Math.cos(th) * rc, -c + Math.sin(th) * rc] }],
    [L, (u) => [-a, -c + 2 * c * u]],
    [A, (u) => { const th = Math.PI + u * Math.PI / 2; return [-c + Math.cos(th) * rc, c + Math.sin(th) * rc] }],
  ]
  const P = 4 * L + 4 * A
  s = ((s % P) + P) % P
  for (const [len, at] of steps) {
    if (s <= len) return at(s / len)
    s -= len
  }
  return [a, a]
}

function insideRoundedSquare(x: number, y: number, a: number, rc: number) {
  const c = a - rc
  const ox = Math.abs(x) - c
  const oy = Math.abs(y) - c
  if (Math.abs(x) > a || Math.abs(y) > a) return false
  if (ox <= 0 || oy <= 0) return true
  return ox * ox + oy * oy <= rc * rc
}

interface LogoPoints {
  x: Float32Array
  y: Float32Array
  sz: Float32Array
  al: Float32Array
  ph: Float32Array
}

/** The full shared square: evenly spaced outline + sparse interior fill (normalised to [-1, 1]). */
function makeLogoPoints(rng: () => number): LogoPoints {
  const N = N_EDGE + N_FILL
  const x = new Float32Array(N)
  const y = new Float32Array(N)
  const sz = new Float32Array(N)
  const al = new Float32Array(N)
  const ph = new Float32Array(N)
  const a = 1
  const rc = 2 * a * LOGO_CORNER_RATIO
  const P = 4 * 2 * (a - rc) + 2 * Math.PI * rc
  for (let i = 0; i < N_EDGE; i++) {
    const s = ((i + 0.5 + (rng() - 0.5) * 0.4) / N_EDGE) * P
    const [px, py] = roundedSquarePoint(s, a, rc)
    x[i] = px
    y[i] = py
    sz[i] = 0.78 + rng() * 0.36
    al[i] = 1
    ph[i] = rng()
  }
  let k = N_EDGE
  let guard = 0
  while (k < N && guard++ < 4000) {
    const px = rng() * 2 - 1
    const py = rng() * 2 - 1
    if (!insideRoundedSquare(px, py, a, rc)) continue
    x[k] = px
    y[k] = py
    sz[k] = 0.56 + rng() * 0.32
    al[k] = 0.46 + rng() * 0.2
    ph[k] = rng()
    k++
  }
  return { x, y, sz, al, ph }
}

/** One rocket's share: a contiguous slice of the outline + the fill, plus its own free burst sparks. */
function makeSlice(rng: () => number, pts: LogoPoints, rocketIndex: number): BurstPlan {
  const nLogo = LOGO_PER_ROCKET
  const total = nLogo + N_SPARK
  const tx = new Float32Array(nLogo)
  const ty = new Float32Array(nLogo)
  const bx = new Float32Array(total)
  const by = new Float32Array(total)
  const bz = new Float32Array(total)
  const sz = new Float32Array(total)
  const al = new Float32Array(total)
  const ph = new Float32Array(total)
  const e0 = rocketIndex * EDGE_PER_ROCKET
  const f0 = N_EDGE + rocketIndex * FILL_PER_ROCKET
  for (let i = 0; i < nLogo; i++) {
    const src = i < EDGE_PER_ROCKET ? e0 + i : f0 + (i - EDGE_PER_ROCKET)
    tx[i] = pts.x[src]
    ty[i] = pts.y[src]
    sz[i] = pts.sz[src]
    al[i] = pts.al[src]
    ph[i] = pts.ph[src]
    const [dx, dy, dz] = randomUnit(rng)
    const r = 5 + rng() * 8
    bx[i] = dx * r
    by[i] = dy * r * 0.85
    bz[i] = dz * r * 0.6
  }
  for (let j = 0; j < N_SPARK; j++) {
    const i = nLogo + j
    const [dx, dy, dz] = randomUnit(rng)
    const r = 6 + rng() * 10
    bx[i] = dx * r
    by[i] = dy * r * 1.1 + 1.5
    bz[i] = dz * r * 0.5
    sz[i] = 0.85 + rng() * 0.6
    al[i] = 0.85 + rng() * 0.15
    ph[i] = rng()
  }
  return { nLogo, nSpark: N_SPARK, tx, ty, bx, by, bz, sz, al, ph }
}

function createSalvo(rng: () => number, aspect: number): Salvo {
  const narrow = aspect < 0.86
  const logo: [number, number, number] = [LOGO.x * (narrow ? 0.5 : 1), LOGO.y, LOGO.z]
  const logoSize = LOGO.s * (narrow ? 0.72 : 1)
  const pts = makeLogoPoints(rng)
  const rockets: RocketPlan[] = []
  let formedAt = 0
  for (let i = 0; i < ROCKETS_PER_SALVO; i++) {
    const delay = i * 0.11 + rng() * 0.1
    const dur = 0.95 + rng() * 0.25
    formedAt = Math.max(formedAt, delay + dur + T_BURST + T_CONVERGE)
    rockets.push({
      delay,
      dur,
      lift: 8 + rng() * 4,
      from: [FIREWORK_PACK.pos[0] + (rng() - 0.5) * 0.45, 1.25, FIREWORK_PACK.pos[2] + (rng() - 0.5) * 0.25],
      // burst point: jittered a little around the shared square so the eight pops stay around it
      to: [logo[0] + (rng() - 0.5) * 5, logo[1] + (rng() - 0.5) * 4, logo[2] + (rng() - 0.5) * 5],
      data: makeSlice(rng, pts, i),
    })
  }
  const holdEnd = formedAt + HOLD_AFTER_FORMED
  return { t0: -1, holdEnd, end: holdEnd + T_FADE, rot: (rng() - 0.5) * 0.08, logo, logoSize, rockets }
}

// ── the pack on the plaza ───────────────────────────────────────────────────────
const packMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08, envMapIntensity: 0.9 })
const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })

function usePackGeometry() {
  return useMemo(() => {
    const mb = new MeshBuilder()
    // snow drift under the crate
    mb.add(G.sphere(0.62, 14, 8), '#e6eeff', { pos: [0, 0.03, 0.02], scale: [1.5, 0.26, 1.25] })
    // wooden pallet + festive red crate
    mb.add(G.rbox(1.1, 0.16, 0.86, 0.04), '#4a3122', { pos: [0, 0.16, 0] })
    mb.add(G.rbox(1.0, 0.6, 0.76, 0.06), '#c22f36', { pos: [0, 0.54, 0] })
    // gold bands
    mb.add(G.box(1.03, 0.06, 0.79), '#ffcf5c', { pos: [0, 0.26, 0] })
    mb.add(G.box(1.03, 0.06, 0.79), '#ffcf5c', { pos: [0, 0.8, 0] })
    // Base-blue rounded square emblem on the front face (cream frame + logo blue)
    mb.add(G.rbox(0.44, 0.44, 0.05, 0.06), '#fff1d6', { pos: [0, 0.54, 0.385] })
    mb.add(G.rbox(0.37, 0.37, 0.07, 0.05), '#0b22e6', { pos: [0, 0.54, 0.39] })
    // rockets poking out of the top (alternating Base blue / festive red / gold)
    const rockets: Array<[number, number, number, string]> = [
      [-0.32, 0.14, 0.82, '#2448e8'],
      [-0.02, 0.17, 0.86, '#e23a44'],
      [0.28, 0.12, 0.84, '#ffcf5c'],
      [-0.18, -0.16, 0.8, '#e23a44'],
      [0.14, -0.15, 0.82, '#2f6bff'],
    ]
    for (const [x, z, h, col] of rockets) {
      const top = 0.84 + h - 0.05
      mb.add(G.cyl(0.095, 0.095, h, 10), col, { pos: [x, 0.84 + h / 2 - 0.05, z] })
      mb.add(G.torus(0.1, 0.028, 6, 12), '#ffcf5c', { pos: [x, 0.84 + h * 0.62, z], rot: [Math.PI / 2, 0, 0] })
      mb.add(G.cone(0.1, 0.26, 10), '#fff1d6', { pos: [x, top + 0.13, z] })
    }
    // small "FIREWORKS" board on a post behind the crate
    mb.add(G.sphere(0.3, 10, 6), '#e6eeff', { pos: [0, 0.04, -0.46], scale: [1.1, 0.4, 1] })
    mb.add(G.cyl(0.04, 0.05, 2.2, 8), '#4a3122', { pos: [0, 1.1, -0.46] })
    mb.add(G.box(1.24, 0.46, 0.07), '#22305e', { pos: [0, 2.18, -0.44] })
    return mb.build()
  }, [])
}

// ── particle shaders ────────────────────────────────────────────────────────────
const SPARK_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSoft;
  uniform float uScale;
  varying vec3 vColor;
  varying float vSoft;
  void main() {
    vColor = aColor;
    vSoft = aSoft;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(-mv.z, 1.0);
    gl_PointSize = max(aSize * uScale / dist, 1.5);
  }
`
const SPARK_FRAG = /* glsl */ `
  precision highp float;
  varying vec3 vColor;
  varying float vSoft;
  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    float halo = smoothstep(0.5, 0.0, d);
    float sharp = smoothstep(0.5, 0.04, d);
    float g = mix(sharp, halo * halo * halo, vSoft);
    float core = smoothstep(0.2, 0.0, d) * (1.0 - vSoft);
    float lum = clamp(max(vColor.b, max(vColor.r, vColor.g)), 0.0, 1.0);
    vec3 c = vColor * g + vec3(0.42, 0.64, 1.0) * core * 0.38 * lum;
    gl_FragColor = vec4(c, 1.0);
  }
`

export function Fireworks() {
  const [hovered, setHovered] = useState(false)
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const quality = useApp((s) => s.quality)
  const aspectRef = useRef(1)
  aspectRef.current = size.width / Math.max(1, size.height)

  const scaleRef = useRef<THREE.Group>(null)
  const glowRef = useRef<THREE.Sprite>(null)
  const matRef = useRef<THREE.ShaderMaterial>(null)
  const signTex = useMemo(() => plaqueTexture('FIREWORKS', 'tap to launch', { icon: true }), [])
  const packGeo = usePackGeometry()
  const glowWarm = glowTexture('#ffcf78', '#fff6dc', 'mailbox-glow')
  const glowBlue = glowTexture('#4d7dff', '#ffffff', 'fw-pack-glow')

  const rng = useMemo(() => rngFor('firework-show'), [])
  const salvosRef = useRef<Salvo[]>([])
  const igniteAtRef = useRef(-1)
  const drawnRef = useRef(0)
  const statsRef = useRef({ particles: 0, bursts: 0, shots: 0, t: 0, t0: -1 })

  // one Points buffer for the whole show
  const { geo, posRef, colRef, sizeRef, softRef, uniforms } = useMemo(() => {
    const pos = new Float32Array(MAX_POINTS * 3)
    const col = new Float32Array(MAX_POINTS * 3)
    const sz = new Float32Array(MAX_POINTS)
    const so = new Float32Array(MAX_POINTS)
    const g = new THREE.BufferGeometry()
    const posAttr = new THREE.BufferAttribute(pos, 3)
    posAttr.setUsage(THREE.DynamicDrawUsage)
    const colAttr = new THREE.BufferAttribute(col, 3)
    colAttr.setUsage(THREE.DynamicDrawUsage)
    const sizeAttr = new THREE.BufferAttribute(sz, 1)
    sizeAttr.setUsage(THREE.DynamicDrawUsage)
    const softAttr = new THREE.BufferAttribute(so, 1)
    softAttr.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', posAttr)
    g.setAttribute('aColor', colAttr)
    g.setAttribute('aSize', sizeAttr)
    g.setAttribute('aSoft', softAttr)
    g.setDrawRange(0, 0)
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 30, -90), 420)
    return { geo: g, posRef: { current: pos }, colRef: { current: col }, sizeRef: { current: sz }, softRef: { current: so }, uniforms: { uScale: { value: 700 } } }
  }, [])

  const ignite = () => {
    const list = salvosRef.current
    if (list.length >= MAX_SALVOS) list.splice(0, list.length - MAX_SALVOS + 1)
    list.push(createSalvo(rng, aspectRef.current))
    igniteAtRef.current = -1
    statsRef.current.shots++
    useApp.getState().setHover(null)
    invalidate()
  }
  const igniteRef = useRef(ignite)
  igniteRef.current = ignite

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime
    const cam = state.camera.position
    const list = salvosRef.current

    // retire finished salvos
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].t0 >= 0 && t - list[i].t0 > list[i].end + 0.1) list.splice(i, 1)
    }

    // pack glow: soft idle pulse, bright flare right after a click
    if (glowRef.current) {
      const m = glowRef.current.material as THREE.SpriteMaterial
      let flare = 0
      if (igniteAtRef.current < 0) igniteAtRef.current = t
      const since = t - igniteAtRef.current
      if (since >= 0 && since < 2) flare = Math.exp(-since * 3.2)
      m.opacity = Math.min(0.9, (hovered ? 0.55 : 0.24) + Math.sin(t * 2.0) * 0.06 + flare * 0.5)
      const gs = (hovered ? 3.0 : 2.0) + Math.sin(t * 2.0) * 0.14 + flare * 1.3
      glowRef.current.scale.set(gs, gs, 1)
    }
    if (scaleRef.current) {
      scaleRef.current.scale.setScalar(THREE.MathUtils.damp(scaleRef.current.scale.x, hovered ? 1.24 : 1.12, 10, Math.min(dt, 0.05)))
    }

    statsRef.current.t = t
    if (list.length === 0) {
      statsRef.current.t0 = -1
      if (drawnRef.current !== 0) {
        geo.setDrawRange(0, 0)
        drawnRef.current = 0
        statsRef.current.particles = 0
        statsRef.current.bursts = 0
      }
      return
    }

    // point-size scale follows the real drawing-buffer height (R3F copies the uniforms onto the
    // material, so the live material — not the memoised source object — must be updated)
    const fov = (state.camera as THREE.PerspectiveCamera).fov ?? 40
    const uScale = state.gl.domElement.height / (2 * Math.tan((fov * Math.PI) / 360))
    uniforms.uScale.value = uScale
    if (matRef.current) matRef.current.uniforms.uScale.value = uScale

    const P = posRef.current
    const C = colRef.current
    const Z = sizeRef.current
    const S = softRef.current
    let n = 0
    const add = (x: number, y: number, z: number, r: number, g: number, b: number, s: number, soft: number) => {
      if (n >= MAX_POINTS) return
      const i3 = n * 3
      P[i3] = x
      P[i3 + 1] = y
      P[i3 + 2] = z
      C[i3] = r
      C[i3 + 1] = g
      C[i3 + 2] = b
      Z[n] = s
      S[n] = soft
      n++
    }
    let bursts = 0

    for (const salvo of list) {
      if (salvo.t0 < 0) salvo.t0 = t
      const tRel = t - salvo.t0
      const cx = salvo.logo[0]
      const cy = salvo.logo[1]
      const cz = salvo.logo[2]

      // camera-facing basis for the shared square: right = normalize(cross(up, toCam)), up2 = cross(toCam, right)
      let dx = cam.x - cx
      let dy = cam.y - cy
      let dz = cam.z - cz
      const dl = Math.hypot(dx, dy, dz) || 1
      dx /= dl
      dy /= dl
      dz /= dl
      const rl = Math.hypot(dz, dx) || 1
      const rx = dz / rl
      const rz = -dx / rl
      const ux = dy * rz
      const uy = dz * rx - dx * rz
      const uz = -dy * rx

      // the whole square fades out together once every slice has landed and held
      const fadeOut = 1 - smooth01((tRel - salvo.holdEnd) / T_FADE)
      if (fadeOut <= 0.001) continue
      const breathe = 1 + 0.022 * Math.sin(Math.max(0, tRel - (salvo.holdEnd - HOLD_AFTER_FORMED - T_BURST - T_CONVERGE)) * 1.9)
      const sc = salvo.logoSize * 0.5 * breathe
      const cr = Math.cos(salvo.rot)
      const sr = Math.sin(salvo.rot)

      for (const r of salvo.rockets) {
        const tr = tRel - r.delay // time since this rocket launched
        if (tr < 0) continue
        const u = tr / r.dur
        const fdx = r.to[0] - r.from[0]
        const fdy = r.to[1] - r.from[1]
        const fdz = r.to[2] - r.from[2]

        if (u <= 1) {
          // ── rocket in flight: bright head + comet trail ──
          const arc = 4 * u * (1 - u)
          const hfade = Math.min(1, u * 14)
          const pulse = 0.85 + 0.15 * Math.sin(t * 38 + r.delay * 31)
          add(r.from[0] + fdx * u, r.from[1] + fdy * u + r.lift * arc, r.from[2] + fdz * u, hfade, 0.93 * hfade, 0.78 * hfade, 2.6 * pulse, 0)
          for (let k = 1; k < TRAIL; k++) {
            const uk = u - k * TRAIL_DU
            if (uk <= 0.01) break
            const f = 1 - k / TRAIL
            const a = f * f * 0.95 * Math.min(1, uk * 20)
            if (a < 0.01) continue
            const jx = Math.sin(k * 2.3 + r.delay * 40) * 0.16
            const jz = Math.cos(k * 1.7 + r.delay * 23) * 0.16
            add(
              r.from[0] + fdx * uk + jx,
              r.from[1] + fdy * uk + r.lift * 4 * uk * (1 - uk),
              r.from[2] + fdz * uk + jz,
              a,
              0.66 * a,
              0.3 * a,
              1.35 - f * 0.75,
              0,
            )
          }
          continue
        }

        // ── burst ──
        const bt = tr - r.dur
        if (bt < 0) continue
        const D = r.data
        bursts++
        const bx0 = r.to[0]
        const by0 = r.to[1]
        const bz0 = r.to[2]

        const fadeIn = Math.min(1, bt / 0.07)
        const alive = fadeIn * fadeOut

        // soft bloom flash at the moment of the burst
        if (bt < 0.55) {
          const ff = 1 - bt / 0.55
          const fs = (salvo.logoSize * 0.4 + bt * salvo.logoSize * 1.6) * Math.min(1, 0.4 + bt * 3)
          const fa = ff * ff * 0.8
          for (let i = 0; i < N_FLASH; i++) add(bx0, by0, bz0, 0.22 * fa, 0.42 * fa, fa, fs * (0.8 + i * 0.1), 1)
        }

        // sparks thrown outward, then drawn back into this rocket's slice of the square
        const e = 1 - Math.pow(1 - Math.min(1, bt / T_BURST), 3) // easeOutCubic
        const wRaw = Math.min(1, Math.max(0, (bt - T_BURST) / T_CONVERGE))
        const w = wRaw * wRaw * (3 - 2 * wRaw)
        const settle = 0.8 + 0.2 * fadeOut
        for (let i = 0; i < D.nLogo; i++) {
          const bxp = bx0 + D.bx[i] * e
          const byp = by0 + D.by[i] * e - 1.2 * e * e
          const bzp = bz0 + D.bz[i] * e
          const lx = (D.tx[i] * cr - D.ty[i] * sr) * sc
          const ly = (D.tx[i] * sr + D.ty[i] * cr) * sc
          const lpx = cx + rx * lx + ux * ly
          const lpy = cy + uy * ly
          const lpz = cz + rz * lx + uz * ly
          const px = bxp + (lpx - bxp) * w
          const py = byp + (lpy - byp) * w
          const pz = bzp + (lpz - bzp) * w
          const tw = 0.7 + 0.3 * Math.sin(bt * (8 + D.ph[i] * 7) + D.ph[i] * 40)
          const edge = i < EDGE_PER_ROCKET
          const a = D.al[i] * alive * (edge ? 0.86 + 0.14 * tw : 0.8 + 0.2 * tw)
          const er = edge ? 0.07 : 0.02
          const eg = edge ? 0.28 : 0.12
          const eb = edge ? 1.0 : 0.9
          const base = edge ? 1.0 : 0.85
          const s = D.sz[i] * (1.35 - 0.35 * w) * (0.85 + 0.3 * tw) * settle
          add(px, py, pz, er * base * a, eg * base * a, eb * base * a, s, 0)
        }

        // free burst sparks: scatter, droop and die out on their own (they never join the square)
        if (bt < SPARK_LIFE) {
          const sp = 1 - Math.pow(1 - Math.min(1, bt / SPARK_LIFE), 2.4)
          const sa = 1 - smooth01(bt / SPARK_LIFE)
          for (let j = 0; j < D.nSpark; j++) {
            const i = D.nLogo + j
            const tw = 0.75 + 0.25 * Math.sin(bt * (15 + D.ph[i] * 10) + D.ph[i] * 30)
            const a = D.al[i] * sa * tw
            if (a < 0.01) continue
            const cool = j % 3 === 0
            add(
              bx0 + D.bx[i] * sp,
              by0 + D.by[i] * sp - 2.6 * bt * bt,
              bz0 + D.bz[i] * sp,
              (cool ? 0.45 : 1.0) * a,
              (cool ? 0.66 : 0.74) * a,
              (cool ? 1.0 : 0.38) * a,
              D.sz[i] * (1.15 - 0.6 * sp),
              0,
            )
          }
        }
      }
    }

    geo.setDrawRange(0, n)
    drawnRef.current = n
    statsRef.current.particles = n
    statsRef.current.bursts = bursts
    statsRef.current.t0 = list[0]?.t0 ?? -1
    const attrs = geo.attributes
    attrs.position.needsUpdate = true
    attrs.aColor.needsUpdate = true
    attrs.aSize.needsUpdate = true
    attrs.aSoft.needsUpdate = true
  })

  // QA / test handle (mirrors window.__bc)
  useEffect(() => {
    const tmp = new THREE.Vector3()
    const handle = {
      pos: FIREWORK_PACK.pos,
      ignite: () => igniteRef.current(),
      project: () => {
        const r = gl.domElement.getBoundingClientRect()
        tmp.set(FIREWORK_PACK.pos[0], 1.1, FIREWORK_PACK.pos[2]).project(camera)
        return [r.left + (tmp.x * 0.5 + 0.5) * r.width, r.top + (-tmp.y * 0.5 + 0.5) * r.height]
      },
      status: () => {
        const latest = salvosRef.current[salvosRef.current.length - 1]
        return {
          ...statsRef.current,
          salvos: salvosRef.current.length,
          formedAt: latest ? latest.holdEnd - HOLD_AFTER_FORMED : -1,
          holdEnd: latest ? latest.holdEnd : -1,
        }
      },
    }
    ;(window as unknown as Record<string, unknown>).__bcFireworks = handle
    return () => {
      delete (window as unknown as Record<string, unknown>).__bcFireworks
    }
  }, [camera, gl])

  return (
    <>
      <group position={[FIREWORK_PACK.pos[0], snowSurfaceY(FIREWORK_PACK.pos[0], FIREWORK_PACK.pos[2]) - 0.02, FIREWORK_PACK.pos[2]]} rotation={[0, FIREWORK_PACK.yaw, 0]}>
        <group ref={scaleRef} scale={1.12}>
          <mesh geometry={packGeo} material={packMat} castShadow receiveShadow userData={{ occluder: true }} />
          <mesh position={[0, 2.18, -0.4]}>
            <planeGeometry args={[1.18, 0.4]} />
            <meshBasicMaterial map={signTex} toneMapped={false} />
          </mesh>
          {/* blue emblem glow + warm hover glow */}
          <sprite position={[0, 0.56, 0.62]} scale={[1.35, 1.35, 1]}>
            <spriteMaterial map={glowBlue} transparent opacity={0.42} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
          <sprite ref={glowRef} position={[0, 1.25, 0.3]} scale={[2.0, 2.0, 1]}>
            <spriteMaterial map={glowWarm} transparent opacity={0.24} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
          </sprite>
          {quality === 'high' && (
            <Sparkles count={14} scale={[2.1, 1.7, 1.6]} position={[0, 1.55, 0.1]} size={3.2} speed={0.35} opacity={0.8} color="#a9c4ff" />
          )}
        </group>
        {/* generous tap target */}
        <mesh
          position={[0, 1.5, 0]}
          onPointerOver={(e) => {
            e.stopPropagation()
            if (useApp.getState().modal !== null) return
            setHovered(true)
            document.body.style.cursor = 'pointer'
            useApp.getState().setHover({ kind: 'fireworks', id: 'fireworks', label: 'Firework pack', pos: [FIREWORK_PACK.pos[0], 3.4, FIREWORK_PACK.pos[2]] })
          }}
          onPointerOut={() => {
            setHovered(false)
            document.body.style.cursor = ''
            const h = useApp.getState().hover
            if (h && h.kind === 'fireworks') useApp.getState().setHover(null)
          }}
          onClick={(e: ThreeEvent<MouseEvent>) => {
            e.stopPropagation()
            if (e.delta > 6) return
            igniteRef.current()
          }}
        >
          <boxGeometry args={[2.5, 3.2, 2.0]} />
          <primitive object={hitMat} attach="material" />
        </mesh>
      </group>

      <points geometry={geo} frustumCulled={false} renderOrder={8}>
        <shaderMaterial
          ref={matRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
          uniforms={uniforms}
          vertexShader={SPARK_VERT}
          fragmentShader={SPARK_FRAG}
        />
      </points>
    </>
  )
}
